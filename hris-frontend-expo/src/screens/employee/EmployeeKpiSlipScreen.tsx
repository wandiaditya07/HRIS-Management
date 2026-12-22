import React, { useState, useCallback, useEffect } from 'react';
import { View, StyleSheet, ScrollView, useWindowDimensions } from 'react-native';
import { Button, Divider, Text, ActivityIndicator, ProgressBar } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../../api/axiosConfig';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/ui/ToastContext';
import { ProcessingOverlay } from '../../components/ui/ProcessingOverlay';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Palette, formatRupiah, softCardShadow } from '../../theme/theme';
import { downloadProtectedFile } from '../../utils/secureDownload';

const EmployeeKpiSlipScreen = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;

  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [slipData, setSlipData] = useState<any>(null);
  const [kpiData, setKpiData] = useState<any>(null);
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [slipRes, kpiRes] = await Promise.all([
        api.get(`/payroll/my-status?month=${selectedMonth}&year=${selectedYear}`),
        api.get(`/kpi/my?month=${selectedMonth}&year=${selectedYear}`),
      ]);
      if (slipRes.data.success) setSlipData(slipRes.data.data);
      if (kpiRes.data.success) setKpiData(kpiRes.data.data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, selectedYear]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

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

  const handleDownload = async () => {
    if (!slipData?.is_final) {
      showToast('Slip gaji periode ini belum difinalisasi Admin.', 'info');
      return;
    }
    setDownloading(true);
    const filename = `SlipGaji_${user?.nik || user?.id || 'karyawan'}_${selectedYear}_${String(selectedMonth).padStart(2, '0')}.pdf`;
    const res = await downloadProtectedFile(
      `/payroll/download-slip?month=${selectedMonth}&year=${selectedYear}`,
      filename,
      'application/pdf'
    );
    setDownloading(false);
    if (res.success) {
      showToast(res.message || 'Slip gaji PDF berhasil diunduh.', 'success');
    } else {
      showToast(res.message || 'Gagal mengunduh PDF slip gaji.', 'error');
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
      <View style={styles.maxWrap}>
        {/* Period Selector */}
        <View style={styles.periodBar}>
          <Button icon="chevron-left" mode="text" compact onPress={() => changeMonth(-1)}>
            Sebelumnya
          </Button>
          <Text style={styles.periodLabel} numberOfLines={1}>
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

        {loading ? (
          <ActivityIndicator size="large" color={Palette.indigo} style={{ marginTop: 40 }} />
        ) : (
          <View style={[styles.grid, isWide && { flexDirection: 'row', alignItems: 'flex-start' }]}>
            {/* KPI SCORECARD */}
            <View style={[styles.card, isWide && { flex: 1 }]}>
              <View style={styles.cardTop}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
                  <View style={styles.iconBox}>
                    <MaterialCommunityIcons name="chart-arc" size={22} color={Palette.indigo} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.cardTitle}>KPI & Insentif Kinerja</Text>
                    <Text style={styles.cardSub}>Otomatis terhubung ke Payroll</Text>
                  </View>
                </View>
                <StatusBadge label={kpiData?.evaluated ? `Grade ${kpiData.grade}` : 'Belum Dinilai'} />
              </View>

              <View style={styles.kpiHero}>
                <View>
                  <Text style={styles.kpiScoreLabel}>Total Skor KPI</Text>
                  <Text style={styles.kpiScoreVal}>{kpiData?.total_score ?? 0} / 100</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.kpiScoreLabel}>Insentif ({kpiData?.incentive_percent ?? 0}%)</Text>
                  <Text style={styles.kpiIncentive}>{formatRupiah(kpiData?.incentive_amount)}</Text>
                </View>
              </View>

              {[
                { label: 'Kehadiran & Disiplin (25% — Otomatis)', val: kpiData?.attendance_score ?? 0, col: Palette.emerald },
                { label: 'Produktivitas & Target (35%)', val: kpiData?.productivity_score ?? 0, col: Palette.primary },
                { label: 'Kualitas Pekerjaan (25%)', val: kpiData?.quality_score ?? 0, col: Palette.indigo },
                { label: 'Kerja Sama Tim (15%)', val: kpiData?.teamwork_score ?? 0, col: Palette.amber },
              ].map((bar) => (
                <View key={bar.label} style={{ marginBottom: 12 }}>
                  <View style={styles.barHeader}>
                    <Text style={styles.barLabel}>{bar.label}</Text>
                    <Text style={styles.barVal}>{bar.val}</Text>
                  </View>
                  <ProgressBar progress={Math.min(1, Math.max(0, Number(bar.val) / 100))} color={bar.col} style={styles.progress} />
                </View>
              ))}

              {kpiData?.notes ? (
                <View style={styles.noteBox}>
                  <Text style={styles.noteText}>Catatan Evaluator: {kpiData.notes}</Text>
                </View>
              ) : null}
            </View>

            {/* SLIP GAJI & RINCIAN */}
            <View style={[styles.card, isWide && { flex: 1 }]}>
              <View style={styles.cardTop}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
                  <View style={[styles.iconBox, { backgroundColor: Palette.emeraldLight }]}>
                    <MaterialCommunityIcons name="receipt" size={22} color={Palette.emerald} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.cardTitle}>Slip Gaji Bulanan</Text>
                    <Text style={styles.cardSub} numberOfLines={1}>{user?.nama_lengkap}</Text>
                  </View>
                </View>
                <StatusBadge label={slipData?.is_final ? 'SIAP DIUNDUH' : 'DRAFT'} />
              </View>

              <View style={styles.thpBox}>
                <Text style={styles.thpLabel}>Gaji Bersih (Take Home Pay)</Text>
                <Text style={styles.thpVal}>{slipData?.is_final ? formatRupiah(slipData.thp) : 'Rp -'}</Text>
                <Text style={styles.thpMeta}>
                  {slipData?.is_final
                    ? `Hadir: ${slipData.total_hadir} hari • Lembur: ${slipData.lembur_hours || 0} jam (${formatRupiah(slipData.lembur)})`
                    : 'Menunggu finalisasi payroll oleh Admin HR.'}
                </Text>
              </View>

              {slipData?.pendapatan?.length > 0 ? (
                <View style={{ marginTop: 14 }}>
                  <Text style={styles.groupHeading}>Komponen Pendapatan</Text>
                  {slipData.pendapatan.map((p: any, idx: number) => (
                    <View key={idx} style={styles.row}>
                      <Text style={styles.rowName}>{p.component_name}</Text>
                      <Text style={styles.rowAmtPlus}>+{formatRupiah(p.amount)}</Text>
                    </View>
                  ))}
                  <Divider style={{ marginVertical: 10 }} />
                  <Text style={styles.groupHeading}>Komponen Potongan</Text>
                  {slipData.potongan.map((p: any, idx: number) => (
                    <View key={idx} style={styles.row}>
                      <Text style={styles.rowName}>{p.component_name}</Text>
                      <Text style={styles.rowAmtMin}>-{formatRupiah(p.amount)}</Text>
                    </View>
                  ))}
                </View>
              ) : null}

              <Button
                mode="contained"
                icon="download"
                buttonColor={Palette.indigo}
                loading={downloading}
                disabled={!slipData?.is_final || downloading}
                onPress={handleDownload}
                contentStyle={{ height: 48 }}
                style={{ borderRadius: 999, marginTop: 18 }}
              >
                Download Slip Gaji PDF
              </Button>
            </View>
          </View>
        )}
      </View>

      <ProcessingOverlay visible={downloading} label="Membuat & mengunduh Slip Gaji PDF..." />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Palette.bg },
  scrollContent: { padding: 18, paddingBottom: 32 },
  maxWrap: { maxWidth: '100%', width: '100%', alignSelf: 'center', gap: 16 },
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
  grid: { gap: 16 },
  card: {
    backgroundColor: Palette.surface,
    borderRadius: 26,
    padding: 20,
    borderWidth: 1,
    borderColor: Palette.border,
    overflow: 'hidden',
    ...softCardShadow,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: Palette.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardTitle: { fontSize: 16, fontWeight: '800', color: Palette.text },
  cardSub: { fontSize: 12, color: Palette.textMuted },
  kpiHero: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: Palette.surfaceAlt,
    borderRadius: 18,
    padding: 16,
    marginVertical: 14,
  },
  kpiScoreLabel: { fontSize: 11, color: Palette.textMuted, fontWeight: '600' },
  kpiScoreVal: { fontSize: 22, fontWeight: '800', color: Palette.indigo, marginTop: 2 },
  kpiIncentive: { fontSize: 18, fontWeight: '800', color: Palette.emerald, marginTop: 2 },
  barHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  barLabel: { fontSize: 12, color: Palette.text, fontWeight: '600' },
  barVal: { fontSize: 12, color: Palette.indigo, fontWeight: '800' },
  progress: { height: 7, borderRadius: 4, backgroundColor: Palette.surfaceAlt },
  noteBox: { marginTop: 8, padding: 10, borderRadius: 10, backgroundColor: Palette.primaryLight },
  noteText: { fontSize: 12, color: Palette.indigo },
  thpBox: {
    marginTop: 14,
    backgroundColor: Palette.navy,
    borderRadius: 22,
    padding: 18,
  },
  thpLabel: { fontSize: 12, color: Palette.onDarkSubtle, fontWeight: '600' },
  thpVal: { fontSize: 24, fontWeight: '900', color: Palette.heroAccent, marginTop: 4 },
  thpMeta: { fontSize: 12, color: Palette.onDarkMuted, marginTop: 6 },
  groupHeading: { fontSize: 12, fontWeight: '800', color: Palette.textMuted, marginBottom: 6, textTransform: 'uppercase' },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 },
  rowName: { fontSize: 13, color: Palette.text },
  rowAmtPlus: { fontSize: 13, fontWeight: '700', color: Palette.emerald },
  rowAmtMin: { fontSize: 13, fontWeight: '700', color: Palette.rose },
});

export default EmployeeKpiSlipScreen;
