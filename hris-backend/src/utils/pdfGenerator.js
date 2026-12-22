const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

const findSystemBrowser = () => {
    const candidates = [
        'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
        'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'
    ];
    return candidates.find((p) => fs.existsSync(p));
};

exports.createPDF = async (data) => {
    let browser;
    try {
        browser = await puppeteer.launch({
            args: ['--no-sandbox', '--disable-setuid-sandbox']
        });
    } catch (e) {
        const execPath = findSystemBrowser();
        if (!execPath) throw e;
        browser = await puppeteer.launch({
            executablePath: execPath,
            args: ['--no-sandbox', '--disable-setuid-sandbox']
        });
    }
    const page = await browser.newPage();

    // Load Logo as Base64
    const logoPath = path.join(__dirname, '../assets/images/logo.png');
    let logoBase64 = '';
    if (fs.existsSync(logoPath)) {
        const logoData = fs.readFileSync(logoPath);
        logoBase64 = `data:image/png;base64,${logoData.toString('base64')}`;
    }

    const formatCurrency = (num) => {
        return new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            minimumFractionDigits: 0
        }).format(num || 0);
    };
    
    // Generate Rows dynamically
    let pendapatanRows = '';
    if(data.pendapatan) {
        data.pendapatan.forEach(p => {
            pendapatanRows += `<div class="row"><span>${p.component_name}</span> <span>${formatCurrency(p.amount)}</span></div>`;
        });
    }

    let potonganRows = '';
    if(data.potongan) {
        data.potongan.forEach(p => {
            potonganRows += `<div class="row"><span>${p.component_name}</span> <span>${formatCurrency(p.amount)}</span></div>`;
        });
    }

    const htmlContent = `
    <html>
    <head>
        <link href="https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800;900&display=swap" rel="stylesheet" />
        <style>
            body { font-family: 'Nunito', Arial, sans-serif; font-size: 12px; color: #2C1A12; margin: 40px; background: #FFFDF9; }
            .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid #6F442C; padding-bottom: 12px; margin-bottom: 20px; }
            .brand-badge { width: 52px; height: 52px; border-radius: 16px; background: #FAF3EB; border: 1px solid #E5D5C3; display: flex; align-items: center; justify-content: center; }
            .company-info { text-align: right; }
            .company-name { font-size: 20px; font-weight: 900; color: #2C1A12; letter-spacing: 0.3px; }
            .company-sub { font-size: 11px; color: #6F5647; }
            .title { text-align: center; font-size: 18px; font-weight: bold; color: #6F442C; margin-bottom: 20px; letter-spacing: 0.5px; }
            .employee-info { margin-bottom: 20px; display: grid; grid-template-columns: 1fr 1fr; gap: 10px; background: #FAF3EB; border: 1px solid #E5D5C3; border-radius: 14px; padding: 14px; }
            .info-item { display: flex; }
            .info-label { width: 100px; font-weight: bold; color: #6F442C; }
            
            .table-container { display: flex; gap: 18px; }
            .section { flex: 1; border: 1px solid #E5D5C3; border-radius: 14px; overflow: hidden; background: #FFFFFF; }
            .section-title { background: #6F442C; color: #FFFDF9; padding: 10px; font-weight: bold; text-align: center; }
            .section-content { padding: 10px 14px; }
            .row { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid #F2E7DA; }
            .row:last-child { border-bottom: none; }
            
            .total-row { display: flex; justify-content: space-between; padding: 10px 14px; background: #F4E6D8; font-weight: bold; border-top: 1px solid #E5D5C3; color: #2C1A12; }
            .thp { font-size: 18px; color: #23533A; background: #E3F1E8; border: 2px solid #3D7A5A; padding: 16px; margin-top: 20px; text-align: center; border-radius: 16px; }
            
            .attendance-recap { margin-top: 26px; border: 1px solid #E5D5C3; border-radius: 14px; overflow: hidden; }
            .attendance-title { background: #2C1A12; color: #F3C794; padding: 8px; font-size: 11px; font-weight: bold; text-align: center; letter-spacing: 0.5px; }
            .attendance-grid { display: grid; grid-template-columns: repeat(7, 1fr); text-align: center; background: #FAF3EB; }
            .att-item { border-right: 1px solid #E5D5C3; padding: 8px 4px; }
            .att-item:last-child { border-right: none; }
            .att-label { font-size: 10px; color: #6F5647; font-weight: bold; }
            .att-val { font-weight: 800; font-size: 14px; color: #2C1A12; margin-top: 2px; }
            
            .footer { margin-top: 40px; display: flex; justify-content: space-between; }
            .signature { text-align: center; width: 170px; }
            .sig-space { height: 60px; }
        </style>
    </head>
    <body>
        <div class="header">
            <div class="brand-badge">
                <svg width="42" height="42" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M 27 33 A 43 43 0 0 1 93 33" stroke="#B06A3E" stroke-width="5.8" stroke-linecap="round"/>
                    <path d="M 93 87 A 43 43 0 0 1 27 87" stroke="#6F442C" stroke-width="5.8" stroke-linecap="round"/>
                    <path d="M 22 73 V 48 L 42 64 L 62 48 V 73" stroke="#2C1A12" stroke-width="10.6" stroke-linecap="round" stroke-linejoin="round"/>
                    <path d="M 62 60.5 H 95" stroke="#2C1A12" stroke-width="10.2" stroke-linecap="round"/>
                    <path d="M 95 48 V 73" stroke="#2C1A12" stroke-width="10.6" stroke-linecap="round"/>
                </svg>
            </div>
            <div class="company-info">
                <div class="company-name">MyHRIS</div>
                <div class="company-sub">Integrated HR & Payroll System</div>
            </div>
        </div>

        <div class="title">SLIP GAJI KARYAWAN</div>

        <div class="employee-info">
            <div>
                <div class="info-item"><span class="info-label">Nama</span>: ${data.nama}</div>
                <div class="info-item"><span class="info-label">NIK</span>: ${data.nik}</div>
                <div class="info-item"><span class="info-label">Jabatan</span>: ${data.role}</div>
            </div>
            <div>
                <div class="info-item"><span class="info-label">Periode</span>: ${data.periode}</div>
                <div class="info-item"><span class="info-label">Unit Bisnis</span>: ${data.unit_bisnis || '-'}</div>
                <div class="info-item"><span class="info-label">Bank</span>: ${data.nama_bank || '-'}</div>
                <div class="info-item"><span class="info-label">No. Rek</span>: ${data.no_rekening || '-'}</div>
            </div>
        </div>

        <div class="table-container">
            <div class="section">
                <div class="section-title">PENGHASILAN (PENAMBAH)</div>
                <div class="section-content">
                    ${pendapatanRows}
                </div>
                <div class="total-row"><span>TOTAL BRUTO</span> <span>${formatCurrency(data.total_bruto)}</span></div>
            </div>

            <div class="section">
                <div class="section-title">POTONGAN (PENGURANG)</div>
                <div class="section-content">
                    ${potonganRows}
                </div>
                <div class="total-row"><span>TOTAL POTONGAN</span> <span>${formatCurrency(data.total_pengurang)}</span></div>
            </div>
        </div>

        <div class="thp">
            TAKE HOME PAY (GAJI BERSIH): <strong>${formatCurrency(data.gaji_bersih)}</strong>
        </div>

        <div class="attendance-recap">
            <div class="attendance-title">REKAPITULASI KEHADIRAN (HARI)</div>
            <div class="attendance-grid">
                <div class="att-item"><div class="att-label">HADIR</div><div class="att-val">${data.absensi.hadir}</div></div>
                <div class="att-item"><div class="att-label">IZIN</div><div class="att-val">${data.absensi.izin}</div></div>
                <div class="att-item"><div class="att-label">SAKIT</div><div class="att-val">${data.absensi.sakit}</div></div>
                <div class="att-item"><div class="att-label">CUTI</div><div class="att-val">${data.absensi.cuti}</div></div>
                <div class="att-item"><div class="att-label">WFH</div><div class="att-val">${data.absensi.wfh}</div></div>
                <div class="att-item"><div class="att-label">LEMBUR</div><div class="att-val">${data.absensi.lembur}</div></div>
                <div class="att-item"><div class="att-label">ALPA</div><div class="att-val">${data.absensi.alpa}</div></div>
            </div>
        </div>

        <div class="footer">
            <div class="signature">
                <div>Diterima Oleh,</div>
                <div class="sig-space"></div>
                <div>( <strong>${data.nama}</strong> )</div>
            </div>
            <div class="signature">
                <div>HR Manager,</div>
                <div class="sig-space"></div>
                <div>( <strong>${data.atasan_name || 'HR Department'}</strong> )</div>
            </div>
        </div>
    </body>
    </html>
    `;

    await page.setContent(htmlContent);
    const pdfBuffer = await page.pdf({
        format: 'A4',
        printBackground: true,
        margin: { top: '20px', right: '20px', bottom: '20px', left: '20px' }
    });

    await browser.close();
    return pdfBuffer;
};