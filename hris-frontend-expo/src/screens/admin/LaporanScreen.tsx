import React, { useState, useCallback, useEffect } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { Text, ActivityIndicator, Button, Chip, TextInput, DataTable } from 'react-native-paper';
import api from '../../api/axiosConfig';
import { useToast } from '../../components/ui/ToastContext';
import { ProtectedModal } from '../../components/ui/ProtectedModal';
import { ProcessingOverlay } from '../../components/ui/ProcessingOverlay';
import { EmptyState } from '../../components/ui/EmptyState';
import { Palette, formatRupiah, softCardShadow } from '../../theme/theme';
import { downloadProtectedFile } from '../../utils/secureDownload';

const REPORT_TYPES = ['Absensi', 'BPJS', 'Pajak', 'Payroll'] as const;
type ReportType = (typeof REPORT_TYPES)[number];

const LaporanScreen = () => {
  const { showToast } = useToast();

  const [loading, setLoading] = useState(false);
  const [reportType, setReportType] = useState<ReportType>('Absensi');
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [data, setData] = useState<any[]>([]);

  const [editAbsenVisible, setEditAbsenVisible] = useState(false);
  const [editItem, setEditItem] = useState<any>(null);
  const [savingAbsen, setSavingAbsen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [manualHadir, setManualHadir] = useState('');
  const [manualTerlambat, setManualTerlambat] = useState('');
  const [manualSakit, setManualSakit] = useState('');
  const [manualIzin, setManualIzin] = useState('');
  const [manualCuti, setManualCuti] = useState('');
  const [manualAlpha, setManualAlpha] = useState('');

  const changeMonth = (delta: number) => {
    let m = selectedMonth + delta;
    let y = selectedYear;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    setSelectedMonth(m);
    setSelectedYear(y);
  };

  const fetchReport = useCallback(async (type: ReportType, month: number, year: number) => {
    setLoading(true);
    setData([]);
    try {
      const res =
        type === 'Payroll'
          ? await api.post('/payroll/calculate', { month, year })
          : await api.get(
              `${type === 'Absensi' ? '/reports/attendance' : type === 'BPJS' ? '/reports/bpjs' : '/reports/tax'}?month=${month}&year=${year}`
            );
      if (res.data.success) setData(res.data.data || []);
    } catch {
      showToast('Gagal memuat laporan.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchReport(reportType, selectedMonth, selectedYear);
  }, [fetchReport, reportType, selectedMonth, selectedYear]);

  const handleDownload = async () => {
    setDownloading(true);
    const filename = `Laporan_${reportType}_${selectedYear}_${String(selectedMonth).padStart(2, '0')}.xlsx`;
    const res = await downloadProtectedFile(
      `/reports/export/${reportType}?month=${selectedMonth}&year=${selectedYear}`,
      filename,
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    setDownloading(false);
    if (res.success) {
      showToast(res.message || `Export Excel ${reportType} berhasil diunduh.`, 'success');
    } else {
      showToast(res.message || 'Gagal mengunduh Excel.', 'error');
    }
  };

  const openEditAbsen = (item: any) => {
    setEditItem(item);
    setManualHadir(String(item.total_hadir ?? 0));
    setManualTerlambat(String(item.total_terlambat ?? 0));
    setManualSakit(String(item.total_sakit ?? 0));
    setManualIzin(String(item.total_izin ?? 0));
    setManualCuti(String(item.total_cuti ?? 0));
    setManualAlpha(String(item.alpha_days ?? 0));
    setEditAbsenVisible(true);
  };

  const handleSaveAbsen = async () => {
    if (!editItem) return;
    setSavingAbsen(true);
    try {
      await api.post('/reports/attendance/update', {
        user_id: editItem.id,
        month: selectedMonth,
        year: selectedYear,
        hadir: parseInt(manualHadir, 10) || 0,
        terlambat: parseInt(manualTerlambat, 10) || 0,
        sakit: parseInt(manualSakit, 10) || 0,
        izin: parseInt(manualIzin, 10) || 0,
        cuti: parseInt(manualCuti, 10) || 0,
        alpha: parseInt(manualAlpha, 10) || 0,
      });
      setEditAbsenVisible(false);
      showToast('Rekap absensi diperbarui.', 'success');
      fetchReport('Absensi', selectedMonth, selectedYear);
    } catch {
      showToast('Gagal menyimpan perubahan.', 'error');
    } finally {
      setSavingAbsen(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
      <View style={styles.maxWrap}>
        {/* Period Bar */}
        <View style={styles.periodBar}>
          <Button icon="chevron-left" mode="text" compact onPress={() => changeMonth(-1)}>
            Sebelumnya
          </Button>
          <Text style={styles.periodLabel}>
            {`${String(selectedMonth).padStart(2, '0')} / ${selectedYear}`}
          </Text>
          <Button
            icon="chevron-right"
            mode="text"
            compact
            contentStyle={{ flexDirection: 'row-reverse' }}
            onPress={() => changeMonth(1)}
          >
            Berikutnya
          </Button>
        </View>

        <View style={styles.toolbar}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {REPORT_TYPES.map((t) => {
              const active = reportType === t;
              return (
                <Chip
                  key={t}
                  selected={active}
                  onPress={() => setReportType(t)}
                  style={{
                    backgroundColor: active ? Palette.indigo : Palette.surface,
                    borderWidth: 1,
                    borderColor: active ? Palette.indigo : Palette.border,
                  }}
                  textStyle={{ color: active ? Palette.white : Palette.text, fontWeight: '700' }}
                  selectedColor={Palette.white}
                >
                  {t}
                </Chip>
              );
            })}
          </View>
          <Button
            mode="contained"
            icon="microsoft-excel"
            buttonColor={Palette.emerald}
            loading={downloading}
            disabled={downloading}
            onPress={handleDownload}
            style={{ borderRadius: 10 }}
          >
            Export Excel
          </Button>
        </View>

        <View style={styles.card}>
          {(reportType === 'BPJS' || reportType === 'Pajak') && (
            <View style={{ backgroundColor: Palette.primaryLight, borderRadius: 14, padding: 10, marginBottom: 10, borderWidth: 1, borderColor: '#DEC5AD' }}>
              <Text style={{ fontSize: 12, color: Palette.indigo, fontWeight: '700' }}>
                {reportType === 'BPJS'
                  ? `Kepatuhan BPJS 2026: Plafon Kes max Rp 12.000.000 • JP max ${selectedYear > 2026 || (selectedYear === 2026 && selectedMonth >= 3) ? 'Rp 11.086.300' : 'Rp 10.547.400'} (PP 45/2015) • Total mencakup Kes + JHT + JP + JKK + JKM`
                  : `PPh 21 (${selectedMonth === 12 ? 'PMK 168/2023 — Rekonsiliasi Tahunan Desember: Rp 0 jika pajak setahun ≤ potongan Jan–Nov / di bawah PTKP' : 'PP 58/2023 — TER Bulanan'}) • Sinkron 100% dengan Payroll`}
              </Text>
            </View>
          )}
          {loading ? (
            <ActivityIndicator size="large" color={Palette.indigo} style={{ marginVertical: 40 }} />
          ) : data.length === 0 ? (
            <EmptyState icon="file-chart-outline" title="Belum ada data laporan" subtitle="Pilih periode atau kategori laporan lainnya." />
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={{ minWidth: '100%' }}>
              <DataTable style={{ width: '100%', minWidth: reportType === 'BPJS' ? 1040 : reportType === 'Pajak' ? 920 : 820 }}>
                {reportType === 'Absensi' && (
                  <>
                    <DataTable.Header>
                      <DataTable.Title style={{ flex: 2.2 }}>Nama Karyawan</DataTable.Title>
                      <DataTable.Title numeric style={{ flex: 0.9 }}>Hadir</DataTable.Title>
                      <DataTable.Title numeric style={{ flex: 1 }}>Terlambat</DataTable.Title>
                      <DataTable.Title numeric style={{ flex: 0.8 }}>Cuti</DataTable.Title>
                      <DataTable.Title numeric style={{ flex: 0.8 }}>Sakit</DataTable.Title>
                      <DataTable.Title numeric style={{ flex: 0.8 }}>Izin</DataTable.Title>
                      <DataTable.Title numeric style={{ flex: 0.8 }}>Alpha</DataTable.Title>
                      <DataTable.Title numeric style={{ flex: 0.9 }}>Aksi</DataTable.Title>
                    </DataTable.Header>
                    {data.map((row, i) => (
                      <DataTable.Row key={i}>
                        <DataTable.Cell style={{ flex: 2.2 }}>{row.nama_lengkap}</DataTable.Cell>
                        <DataTable.Cell numeric style={{ flex: 0.9 }}>{row.total_hadir}</DataTable.Cell>
                        <DataTable.Cell numeric style={{ flex: 1 }}>{row.total_terlambat}</DataTable.Cell>
                        <DataTable.Cell numeric style={{ flex: 0.8 }}>{row.total_cuti}</DataTable.Cell>
                        <DataTable.Cell numeric style={{ flex: 0.8 }}>{row.total_sakit}</DataTable.Cell>
                        <DataTable.Cell numeric style={{ flex: 0.8 }}>{row.total_izin}</DataTable.Cell>
                        <DataTable.Cell numeric style={{ flex: 0.8 }}>{row.alpha_days}</DataTable.Cell>
                        <DataTable.Cell numeric style={{ flex: 0.9 }}>
                          <Button compact onPress={() => openEditAbsen(row)}>Edit</Button>
                        </DataTable.Cell>
                      </DataTable.Row>
                    ))}
                  </>
                )}

                {reportType === 'BPJS' && (
                  <>
                    <DataTable.Header>
                      <DataTable.Title style={{ flex: 1.8 }}>Nama Karyawan</DataTable.Title>
                      <DataTable.Title numeric style={{ flex: 1.2 }}>Basis Upah</DataTable.Title>
                      <DataTable.Title numeric style={{ flex: 1.0 }}>Kes PT</DataTable.Title>
                      <DataTable.Title numeric style={{ flex: 0.95 }}>Kes Kar</DataTable.Title>
                      <DataTable.Title numeric style={{ flex: 1.0 }}>JHT PT</DataTable.Title>
                      <DataTable.Title numeric style={{ flex: 0.95 }}>JHT Kar</DataTable.Title>
                      <DataTable.Title numeric style={{ flex: 0.85 }}>JKK</DataTable.Title>
                      <DataTable.Title numeric style={{ flex: 0.85 }}>JKM</DataTable.Title>
                      <DataTable.Title numeric style={{ flex: 0.85 }}>JP PT</DataTable.Title>
                      <DataTable.Title numeric style={{ flex: 0.85 }}>JP Kar</DataTable.Title>
                      <DataTable.Title numeric style={{ flex: 1.2 }}>Total</DataTable.Title>
                    </DataTable.Header>
                    {data.map((row, i) => (
                      <DataTable.Row key={i}>
                        <DataTable.Cell style={{ flex: 1.8 }}>{row.nama_lengkap || row.Nama}</DataTable.Cell>
                        <DataTable.Cell numeric style={{ flex: 1.2 }}>{formatRupiah(row.basis_bpjs ?? row['Basis Gaji'])}</DataTable.Cell>
                        <DataTable.Cell numeric style={{ flex: 1.0 }}>{formatRupiah(row.kes_pt ?? row['Kes PT'])}</DataTable.Cell>
                        <DataTable.Cell numeric style={{ flex: 0.95 }}>{formatRupiah(row.kes_kar ?? row['Kes Kar'])}</DataTable.Cell>
                        <DataTable.Cell numeric style={{ flex: 1.0 }}>{formatRupiah(row.jht_pt ?? row['JHT PT'])}</DataTable.Cell>
                        <DataTable.Cell numeric style={{ flex: 0.95 }}>{formatRupiah(row.jht_kar ?? row['JHT Kar'])}</DataTable.Cell>
                        <DataTable.Cell numeric style={{ flex: 0.85 }}>{formatRupiah(row.jkk ?? row.JKK)}</DataTable.Cell>
                        <DataTable.Cell numeric style={{ flex: 0.85 }}>{formatRupiah(row.jkm ?? row.JKM)}</DataTable.Cell>
                        <DataTable.Cell numeric style={{ flex: 0.85 }}>{formatRupiah(row.jp_pt ?? row['JP PT'])}</DataTable.Cell>
                        <DataTable.Cell numeric style={{ flex: 0.85 }}>{formatRupiah(row.jp_kar ?? row['JP Kar'])}</DataTable.Cell>
                        <DataTable.Cell numeric style={{ flex: 1.2 }}>
                          <Text style={{ fontWeight: '800', color: Palette.indigo }}>{formatRupiah(row.total_iuran ?? row.Total)}</Text>
                        </DataTable.Cell>
                      </DataTable.Row>
                    ))}
                    <DataTable.Row style={{ backgroundColor: Palette.surfaceAlt }}>
                      <DataTable.Cell style={{ flex: 1.8 }}><Text style={{ fontWeight: '800' }}>TOTAL</Text></DataTable.Cell>
                      <DataTable.Cell numeric style={{ flex: 1.2 }}><Text style={{ fontWeight: '800' }}>{formatRupiah(data.reduce((s, r) => s + Number(r.basis_bpjs ?? r['Basis Gaji'] ?? 0), 0))}</Text></DataTable.Cell>
                      <DataTable.Cell numeric style={{ flex: 1.0 }}><Text style={{ fontWeight: '800' }}>{formatRupiah(data.reduce((s, r) => s + Number(r.kes_pt ?? r['Kes PT'] ?? 0), 0))}</Text></DataTable.Cell>
                      <DataTable.Cell numeric style={{ flex: 0.95 }}><Text style={{ fontWeight: '800' }}>{formatRupiah(data.reduce((s, r) => s + Number(r.kes_kar ?? r['Kes Kar'] ?? 0), 0))}</Text></DataTable.Cell>
                      <DataTable.Cell numeric style={{ flex: 1.0 }}><Text style={{ fontWeight: '800' }}>{formatRupiah(data.reduce((s, r) => s + Number(r.jht_pt ?? r['JHT PT'] ?? 0), 0))}</Text></DataTable.Cell>
                      <DataTable.Cell numeric style={{ flex: 0.95 }}><Text style={{ fontWeight: '800' }}>{formatRupiah(data.reduce((s, r) => s + Number(r.jht_kar ?? r['JHT Kar'] ?? 0), 0))}</Text></DataTable.Cell>
                      <DataTable.Cell numeric style={{ flex: 0.85 }}><Text style={{ fontWeight: '800' }}>{formatRupiah(data.reduce((s, r) => s + Number(r.jkk ?? r.JKK ?? 0), 0))}</Text></DataTable.Cell>
                      <DataTable.Cell numeric style={{ flex: 0.85 }}><Text style={{ fontWeight: '800' }}>{formatRupiah(data.reduce((s, r) => s + Number(r.jkm ?? r.JKM ?? 0), 0))}</Text></DataTable.Cell>
                      <DataTable.Cell numeric style={{ flex: 0.85 }}><Text style={{ fontWeight: '800' }}>{formatRupiah(data.reduce((s, r) => s + Number(r.jp_pt ?? r['JP PT'] ?? 0), 0))}</Text></DataTable.Cell>
                      <DataTable.Cell numeric style={{ flex: 0.85 }}><Text style={{ fontWeight: '800' }}>{formatRupiah(data.reduce((s, r) => s + Number(r.jp_kar ?? r['JP Kar'] ?? 0), 0))}</Text></DataTable.Cell>
                      <DataTable.Cell numeric style={{ flex: 1.2 }}><Text style={{ fontWeight: '800', color: Palette.indigo }}>{formatRupiah(data.reduce((s, r) => s + Number(r.total_iuran ?? r.Total ?? 0), 0))}</Text></DataTable.Cell>
                    </DataTable.Row>
                  </>
                )}

                {reportType === 'Pajak' && (
                  <>
                    <DataTable.Header>
                      <DataTable.Title style={{ flex: 1.9 }}>Nama Karyawan</DataTable.Title>
                      <DataTable.Title style={{ flex: 0.7 }}>PTKP</DataTable.Title>
                      <DataTable.Title numeric style={{ flex: 1.35, paddingRight: 14 }}>Bruto Pajak</DataTable.Title>
                      <DataTable.Title style={{ flex: 0.85, paddingLeft: 6 }}>TER</DataTable.Title>
                      <DataTable.Title numeric style={{ flex: 0.7, paddingRight: 10 }}>Tarif</DataTable.Title>
                      <DataTable.Title style={{ flex: 1.5, paddingLeft: 6 }}>Metode</DataTable.Title>
                      <DataTable.Title numeric style={{ flex: 1.2 }}>PPh 21</DataTable.Title>
                    </DataTable.Header>
                    {data.map((row, i) => (
                      <DataTable.Row key={i}>
                        <DataTable.Cell style={{ flex: 1.9 }}>{row.nama_lengkap || row.Nama}</DataTable.Cell>
                        <DataTable.Cell style={{ flex: 0.7 }}>{row.status_pernikahan || row.Status}</DataTable.Cell>
                        <DataTable.Cell numeric style={{ flex: 1.35, paddingRight: 14 }}>{formatRupiah(row.bruto ?? row.Bruto)}</DataTable.Cell>
                        <DataTable.Cell style={{ flex: 0.85, paddingLeft: 6 }}>{row.kategori_tarif || row.TER}</DataTable.Cell>
                        <DataTable.Cell numeric style={{ flex: 0.7, paddingRight: 10 }}>{`${row.tarif_pajak ?? row.Tarif ?? 0}%`}</DataTable.Cell>
                        <DataTable.Cell style={{ flex: 1.5, paddingLeft: 6 }}>{row.metode_pajak || 'TER Bulanan'}</DataTable.Cell>
                        <DataTable.Cell numeric style={{ flex: 1.2 }}>
                          <Text style={{ fontWeight: '800', color: Palette.rose }}>{formatRupiah(row.pph21 ?? row['PPh 21'])}</Text>
                        </DataTable.Cell>
                      </DataTable.Row>
                    ))}
                    <DataTable.Row style={{ backgroundColor: Palette.surfaceAlt }}>
                      <DataTable.Cell style={{ flex: 1.9 }}><Text style={{ fontWeight: '800' }}>TOTAL</Text></DataTable.Cell>
                      <DataTable.Cell style={{ flex: 0.7 }}>-</DataTable.Cell>
                      <DataTable.Cell numeric style={{ flex: 1.35, paddingRight: 14 }}><Text style={{ fontWeight: '800' }}>{formatRupiah(data.reduce((s, r) => s + Number(r.bruto ?? r.Bruto ?? 0), 0))}</Text></DataTable.Cell>
                      <DataTable.Cell style={{ flex: 0.85, paddingLeft: 6 }}>-</DataTable.Cell>
                      <DataTable.Cell numeric style={{ flex: 0.7, paddingRight: 10 }}>-</DataTable.Cell>
                      <DataTable.Cell style={{ flex: 1.5, paddingLeft: 6 }}>-</DataTable.Cell>
                      <DataTable.Cell numeric style={{ flex: 1.2 }}><Text style={{ fontWeight: '800', color: Palette.rose }}>{formatRupiah(data.reduce((s, r) => s + Number(r.pph21 ?? r['PPh 21'] ?? 0), 0))}</Text></DataTable.Cell>
                    </DataTable.Row>
                  </>
                )}

                {reportType === 'Payroll' && (
                  <>
                    <DataTable.Header>
                      <DataTable.Title style={{ flex: 1.9 }}>Nama Karyawan</DataTable.Title>
                      <DataTable.Title numeric style={{ flex: 0.7 }}>Hadir</DataTable.Title>
                      <DataTable.Title numeric style={{ flex: 1.1 }}>Lembur</DataTable.Title>
                      <DataTable.Title numeric style={{ flex: 1.1 }}>KPI</DataTable.Title>
                      <DataTable.Title numeric style={{ flex: 1.35 }}>Bruto</DataTable.Title>
                      <DataTable.Title numeric style={{ flex: 1.3 }}>Potongan</DataTable.Title>
                      <DataTable.Title numeric style={{ flex: 1.45 }}>THP Bersih</DataTable.Title>
                    </DataTable.Header>
                    {data.map((row, i) => (
                      <DataTable.Row key={i}>
                        <DataTable.Cell style={{ flex: 1.9 }}>{row.nama}</DataTable.Cell>
                        <DataTable.Cell numeric style={{ flex: 0.7 }}>{row.total_hadir}</DataTable.Cell>
                        <DataTable.Cell numeric style={{ flex: 1.1 }}>{formatRupiah(row.lembur_amount)}</DataTable.Cell>
                        <DataTable.Cell numeric style={{ flex: 1.1 }}>{formatRupiah(row.kpi_incentive)}</DataTable.Cell>
                        <DataTable.Cell numeric style={{ flex: 1.35 }}>{formatRupiah(row.bruto)}</DataTable.Cell>
                        <DataTable.Cell numeric style={{ flex: 1.3 }}>
                          <Text style={{ color: Palette.rose }}>-{formatRupiah(row.total_pengurang)}</Text>
                        </DataTable.Cell>
                        <DataTable.Cell numeric style={{ flex: 1.45 }}>
                          <Text style={{ fontWeight: '800', color: Palette.emerald }}>{formatRupiah(row.gaji_bersih)}</Text>
                        </DataTable.Cell>
                      </DataTable.Row>
                    ))}
                    <DataTable.Row style={{ backgroundColor: Palette.surfaceAlt }}>
                      <DataTable.Cell style={{ flex: 1.9 }}>
                        <Text style={{ fontWeight: '800', color: Palette.text }}>TOTAL</Text>
                      </DataTable.Cell>
                      <DataTable.Cell numeric style={{ flex: 0.7 }}>-</DataTable.Cell>
                      <DataTable.Cell numeric style={{ flex: 1.1 }}>
                        <Text style={{ fontWeight: '800' }}>
                          {formatRupiah(data.reduce((s, r) => s + Number(r.lembur_amount || 0), 0))}
                        </Text>
                      </DataTable.Cell>
                      <DataTable.Cell numeric style={{ flex: 1.1 }}>
                        <Text style={{ fontWeight: '800' }}>
                          {formatRupiah(data.reduce((s, r) => s + Number(r.kpi_incentive || 0), 0))}
                        </Text>
                      </DataTable.Cell>
                      <DataTable.Cell numeric style={{ flex: 1.35 }}>
                        <Text style={{ fontWeight: '800' }}>
                          {formatRupiah(data.reduce((s, r) => s + Number(r.bruto || 0), 0))}
                        </Text>
                      </DataTable.Cell>
                      <DataTable.Cell numeric style={{ flex: 1.3 }}>
                        <Text style={{ fontWeight: '800', color: Palette.rose }}>
                          -{formatRupiah(data.reduce((s, r) => s + Number(r.total_pengurang || 0), 0))}
                        </Text>
                      </DataTable.Cell>
                      <DataTable.Cell numeric style={{ flex: 1.45 }}>
                        <Text style={{ fontWeight: '800', color: Palette.emerald }}>
                          {formatRupiah(data.reduce((s, r) => s + Number(r.gaji_bersih || 0), 0))}
                        </Text>
                      </DataTable.Cell>
                    </DataTable.Row>
                  </>
                )}
              </DataTable>
            </ScrollView>
          )}
        </View>
      </View>

      <ProtectedModal
        visible={editAbsenVisible}
        title={`Edit Manual Absensi — ${editItem?.nama_lengkap || ''}`}
        busy={savingAbsen}
        busyLabel="Menyimpan perubahan rekap absensi..."
        maxWidth={480}
        onClose={() => setEditAbsenVisible(false)}
        footer={
          <>
            <Button disabled={savingAbsen} onPress={() => setEditAbsenVisible(false)}>
              Batal
            </Button>
            <Button
              mode="contained"
              buttonColor={Palette.indigo}
              loading={savingAbsen}
              disabled={savingAbsen}
              onPress={handleSaveAbsen}
            >
              Simpan
            </Button>
          </>
        }
      >
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput label="Hadir" value={manualHadir} onChangeText={setManualHadir} keyboardType="numeric" mode="outlined" disabled={savingAbsen} style={{ flex: 1, backgroundColor: Palette.white }} />
          <TextInput label="Terlambat" value={manualTerlambat} onChangeText={setManualTerlambat} keyboardType="numeric" mode="outlined" disabled={savingAbsen} style={{ flex: 1, backgroundColor: Palette.white }} />
          <TextInput label="Alpha" value={manualAlpha} onChangeText={setManualAlpha} keyboardType="numeric" mode="outlined" disabled={savingAbsen} style={{ flex: 1, backgroundColor: Palette.white }} />
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, marginBottom: 8 }}>
          <TextInput label="Cuti" value={manualCuti} onChangeText={setManualCuti} keyboardType="numeric" mode="outlined" disabled={savingAbsen} style={{ flex: 1, backgroundColor: Palette.white }} />
          <TextInput label="Sakit" value={manualSakit} onChangeText={setManualSakit} keyboardType="numeric" mode="outlined" disabled={savingAbsen} style={{ flex: 1, backgroundColor: Palette.white }} />
          <TextInput label="Izin" value={manualIzin} onChangeText={setManualIzin} keyboardType="numeric" mode="outlined" disabled={savingAbsen} style={{ flex: 1, backgroundColor: Palette.white }} />
        </View>
      </ProtectedModal>

      <ProcessingOverlay visible={downloading} label="Menyiapkan file Excel laporan..." />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Palette.bg },
  scrollContent: { padding: 18, paddingBottom: 32 },
  maxWrap: { maxWidth: '100%', width: '100%', alignSelf: 'center', gap: 14 },
  periodBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Palette.surface,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: Palette.border,
    ...softCardShadow,
  },
  periodLabel: { fontSize: 15, fontWeight: '800', color: Palette.text, flexShrink: 0 },
  toolbar: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  card: {
    backgroundColor: Palette.surface,
    borderRadius: 24,
    padding: 14,
    borderWidth: 1,
    borderColor: Palette.border,
    ...softCardShadow,
  },
  modalCard: {
    backgroundColor: Palette.surface,
    margin: 20,
    padding: 20,
    borderRadius: 16,
    maxWidth: 480,
    alignSelf: 'center',
    width: '92%',
  },
  modalTitle: { fontSize: 16, fontWeight: '800', color: Palette.text },
});

export default LaporanScreen;
