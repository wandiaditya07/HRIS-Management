const pool = require('../config/database');
const XLSX = require('xlsx'); 
const { calculateLogic } = require('./payrollController');
const { getMonthWorkdayMeta, getGlobalSettings } = require('../utils/workdayCalc');
const { computeBpjs } = require('../utils/taxCalculator');

// Helper Modular untuk ambil data absensi — Approved only, jam masuk dari payroll_settings,
// serta auto-calculate alpha berdasarkan hari kerja efektif (skip weekend & libur nasional)
const getDataAbsensi = async (connection, month, year) => {
    const settings = await getGlobalSettings(connection);
    const workdayMeta = await getMonthWorkdayMeta(connection, month, year);
    const workStart = settings.work_start_time || '08:15:00';
    const [users] = await connection.execute("SELECT id, nama_lengkap, nik FROM users WHERE role_id != 1 ORDER BY nama_lengkap ASC");
    const report = [];
    
    for (const user of users) {
      const [att] = await connection.execute(`
        SELECT 
            COUNT(id) as total_hadir, 
            SUM(CASE WHEN TIME(clock_in) > ? THEN 1 ELSE 0 END) as total_terlambat 
        FROM attendances 
        WHERE user_id = ? AND status_approval = 'Approved' AND MONTH(clock_in) = ? AND YEAR(clock_in) = ?
      `, [workStart, user.id, month, year]);

      const [pen] = await connection.execute(`
        SELECT tipe_pengajuan, COUNT(*) as jumlah 
        FROM pengajuan 
        WHERE user_id = ? AND status_approval = 'Approved' AND MONTH(tanggal_mulai) = ? AND YEAR(tanggal_mulai) = ? 
        GROUP BY tipe_pengajuan
      `, [user.id, month, year]);
      
      const penMap = {};
      pen.forEach(r => penMap[r.tipe_pengajuan] = Number(r.jumlah || 0));

      const [ovr] = await connection.execute(`
        SELECT hadir_manual, terlambat_manual, sakit_manual, izin_manual, cuti_manual, alpha_manual 
        FROM payroll_adjustments 
        WHERE user_id = ? AND month = ? AND year = ?
      `, [user.id, month, year]);
      
      const log = ovr.length > 0 ? ovr[0] : {};
      const getVal = (manualVal, originalVal) => (manualVal !== null && manualVal !== undefined && manualVal >= 0) ? Number(manualVal) : Number(originalVal || 0);

      const hadir = getVal(log.hadir_manual, att[0]?.total_hadir);
      const terlambat = getVal(log.terlambat_manual, att[0]?.total_terlambat);
      const cuti = getVal(log.cuti_manual, penMap['Cuti'] || 0);
      const sakit = getVal(log.sakit_manual, penMap['Izin Sakit'] || penMap['Sakit'] || 0);
      const izin = getVal(log.izin_manual, penMap['Izin Biasa'] || penMap['Izin'] || 0);
      const wfh = penMap['WFH'] || 0;
      const autoAlpha = Math.max(0, workdayMeta.workdays_elapsed - (hadir + cuti + sakit + izin + wfh));

      report.push({
        id: user.id,
        Nama: user.nama_lengkap, 
        NIK: user.nik, 
        HadirAsli: Number(att[0]?.total_hadir || 0),
        TerlambatAsli: Number(att[0]?.total_terlambat || 0),
        Hadir: hadir,
        Terlambat: terlambat,
        Cuti: cuti,
        Sakit: sakit,
        Izin: izin,
        Alpha: getVal(log.alpha_manual, autoAlpha),
      });
    }
    return report;
};

const getDataBPJS = async (connection, month, year) => {
    const [users] = await connection.execute("SELECT u.id, u.nama_lengkap, u.nik, r.gaji_pokok, r.tunjangan_tetap, u.status_jp FROM users u LEFT JOIN roles r ON u.role_id = r.id WHERE u.role_id != 1 ORDER BY u.nama_lengkap ASC");
    const report = [];
    for (const user of users) {
        const basis = parseFloat(user.gaji_pokok || 0) + parseFloat(user.tunjangan_tetap || 0);
        const b = computeBpjs(basis, user.status_jp, month, year);

        report.push({
            Nama: user.nama_lengkap,
            NIK: user.nik,
            'Basis Gaji': b.basis_upah,
            'Kes Cap': b.kes_cap,
            'JP Cap': b.jp_cap,
            'Kes PT': b.kes_pt,
            'Kes Kar': b.kes_kar,
            JKK: b.jkk,
            JKM: b.jkm,
            'JHT PT': b.jht_pt,
            'JHT Kar': b.jht_kar,
            'JP PT': b.jp_pt,
            'JP Kar': b.jp_kar,
            'JKP (Info)': b.jkp_info,
            Total: b.total_iuran
        });
    }
    return report;
};

const getDataPajak = async (connection, month, year) => {
    const settings = await getGlobalSettings(connection);
    const [users] = await connection.execute(
      `SELECT u.*, r.name AS role_name, r.gaji_pokok, r.tunjangan_tetap, d.name AS unit_bisnis
       FROM users u
       LEFT JOIN roles r ON u.role_id = r.id
       LEFT JOIN departments d ON u.department_id = d.id
       WHERE u.role_id != 1
       ORDER BY u.nama_lengkap ASC`
    );
    const report = [];

    for (const user of users) {
        // Gunakan calculateLogic agar Laporan Pajak PPh 21 100% identik dengan Payroll (termasuk Lembur, KPI, & settings)
        const calc = await calculateLogic(connection, user, month, year, settings);
        report.push({
            id: user.id,
            Nama: calc.nama, 
            Status: calc.ptkp_status, 
            'Gaji Pokok': calc.gaji_pokok, 
            'Tunj Tetap': calc.tunjangan_tetap,
            'Tunj Kom': calc.tunjangan_komunikasi,
            'Tunj Trans': calc.tunjangan_transport,
            'Lembur': calc.lembur_amount,
            'Insentif KPI': calc.kpi_incentive,
            'Bruto': calc.bruto_pajak,
            'TER': calc.ter_code,
            'Tarif': calc.ter_tarif_pct,
            'Metode': calc.pph_method,
            'PPh 21': calc.pph21, 
            Bonus: calc.bonus,
            THR: calc.thr,
            pph21_manual: calc.pph21_manual
        });
    }
    return report;
};

// --- Main Controllers ---

exports.getAttendanceReport = async (req, res) => {
  let connection;
  try {
    connection = await pool.getConnection();
    const month = req.query.month || (new Date().getMonth() + 1);
    const year = req.query.year || new Date().getFullYear();
    const data = await getDataAbsensi(connection, parseInt(month), parseInt(year));
    res.status(200).json({ success: true, data: data.map(d => ({
        id: d.id,
        nama_lengkap: d.Nama, nik: d.NIK, 
        hadir_sistem: d.HadirAsli,
        terlambat_sistem: d.TerlambatAsli,
        total_hadir: d.Hadir, total_terlambat: d.Terlambat, 
        total_cuti: d.Cuti, total_sakit: d.Sakit, total_izin: d.Izin, alpha_days: d.Alpha
    })) });
  } catch (e) { res.status(500).json({ success: false }); } finally { if (connection) connection.release(); }
};

exports.updateAttendanceManual = async (req, res) => {
    const { user_id, hadir, terlambat, sakit, izin, cuti, alpha } = req.body;
    let connection;
    try {
        connection = await pool.getConnection();
        const month = req.body.month || (new Date().getMonth() + 1);
        const year = req.body.year || new Date().getFullYear();
        const sql = `INSERT INTO payroll_adjustments (user_id, month, year, hadir_manual, terlambat_manual, sakit_manual, izin_manual, cuti_manual, alpha_manual) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE hadir_manual = VALUES(hadir_manual), terlambat_manual = VALUES(terlambat_manual), sakit_manual = VALUES(sakit_manual), izin_manual = VALUES(izin_manual), cuti_manual = VALUES(cuti_manual), alpha_manual = VALUES(alpha_manual)`;
        const p = (val) => (val === '' || val === undefined) ? -1 : parseInt(val);
        await connection.execute(sql, [user_id, month, year, p(hadir), p(terlambat), p(sakit), p(izin), p(cuti), p(alpha)]);
        res.status(200).json({ success: true });
    } catch (error) { res.status(500).json({ success: false }); } finally { if (connection) connection.release(); }
};

exports.getBPJSReport = async (req, res) => {
  let connection;
  try {
    connection = await pool.getConnection();
    const month = req.query.month || (new Date().getMonth() + 1);
    const year = req.query.year || new Date().getFullYear();
    const data = await getDataBPJS(connection, parseInt(month), parseInt(year));
    res.status(200).json({ success: true, data: data.map(d => ({
        nama_lengkap: d.Nama, nik: d.NIK, basis_bpjs: d['Basis Gaji'], kes_pt: d['Kes PT'], kes_kar: d['Kes Kar'], jkk: d.JKK, jkm: d.JKM, jht_pt: d['JHT PT'], jht_kar: d['JHT Kar'], jp_pt: d['JP PT'], jp_kar: d['JP Kar'], total_iuran: d.Total
    })) });
  } catch (e) { res.status(500).json({ success: false }); } finally { if (connection) connection.release(); }
};

exports.getTaxReport = async (req, res) => {
  let connection;
  try {
    connection = await pool.getConnection();
    const month = req.query.month || (new Date().getMonth() + 1);
    const year = req.query.year || new Date().getFullYear();
    const data = await getDataPajak(connection, parseInt(month), parseInt(year));
    res.status(200).json({ success: true, data: data.map(d => ({
        id: d.id,
        nama_lengkap: d.Nama, 
        status_pernikahan: d.Status, 
        gaji_pokok: d['Gaji Pokok'], 
        tunjangan_tetap: d['Tunj Tetap'],
        tunjangan_komunikasi: d['Tunj Kom'],
        tunjangan_transport: d['Tunj Trans'],
        bruto: d.Bruto, 
        kategori_tarif: d.TER, 
        tarif_pajak: d.Tarif,
        metode_pajak: d.Metode || 'TER Bulanan',
        pph21: d['PPh 21'], 
        bonus: d.Bonus, 
        thr: d.THR,
        pph21_manual: d.pph21_manual
    })) });
  } catch (e) { res.status(500).json({ success: false }); } finally { if (connection) connection.release(); }
};

exports.updateTaxLog = async (req, res) => {
    const { user_id, bonus, thr, pph21_manual } = req.body;
    let connection;
    try {
        connection = await pool.getConnection();
        const today = new Date();
        const month = req.body.month || (today.getMonth() + 1);
        const year = req.body.year || today.getFullYear();
        const sql = `INSERT INTO payroll_adjustments (user_id, month, year, bonus, thr, pph21_manual) VALUES (?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE bonus = VALUES(bonus), thr = VALUES(thr), pph21_manual = VALUES(pph21_manual)`;
        
        const p = (v) => (v === '' || v === undefined) ? 0 : parseFloat(v);
        const pm = (v) => (v === '' || v === undefined) ? -1 : parseFloat(v);

        await connection.execute(sql, [user_id, month, year, p(bonus), p(thr), pm(pph21_manual)]);
        res.status(200).json({ success: true });
    } catch (error) { console.error(error); res.status(500).json({ success: false }); } finally { if (connection) connection.release(); }
};

exports.exportExcel = async (req, res) => {
    const { type } = req.params;
    let connection;
    try {
        connection = await pool.getConnection();
        const month = req.query.month || (new Date().getMonth() + 1);
        const year = req.query.year || new Date().getFullYear();
        let data = [];

        console.log(`[DEBUG] Exporting ${type} for ${month}/${year}`);

        if (type === 'Absensi') data = await getDataAbsensi(connection, parseInt(month), parseInt(year));
        else if (type === 'BPJS') data = await getDataBPJS(connection, parseInt(month), parseInt(year));
        else if (type === 'Pajak') data = await getDataPajak(connection, parseInt(month), parseInt(year));
        else if (type === 'Payroll') {
            const [users] = await connection.execute("SELECT u.*, r.gaji_pokok, r.tunjangan_tetap FROM users u LEFT JOIN roles r ON u.role_id = r.id WHERE u.role_id != 1");
            console.log(`[DEBUG] Found ${users.length} users for Payroll export`);
            for (const user of users) {
                const l = await calculateLogic(connection, user, parseInt(month), parseInt(year));
                let obj = {
                    Nama: l.nama, 
                    NIK: l.nik, 
                    Bank: l.nama_bank,
                    'No Rekening': l.no_rekening
                };
                l.pendapatan.forEach(p => { obj[p.name] = p.amount });
                obj['Total Bruto'] = l.bruto;
                l.potongan.forEach(p => { obj[p.name] = p.amount });
                obj['Total Potongan'] = l.total_pengurang;
                obj['Gaji Bersih (THP)'] = l.gaji_bersih;
                data.push(obj);
            }
        }

        console.log(`[DEBUG] Final data length: ${data.length}`);

        if (data.length === 0) return res.status(404).send('Data tidak ditemukan');

        const worksheet = XLSX.utils.json_to_sheet(data);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Report");
        const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename=Laporan_${type}.xlsx`);
        res.send(buffer);

    } catch (e) { console.error(e); res.status(500).send('Error'); } finally { if (connection) connection.release(); }
};
