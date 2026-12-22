import React, { useState, useCallback, useEffect } from 'react';
import { View, StyleSheet, ScrollView, RefreshControl, useWindowDimensions } from 'react-native';
import { Button, ActivityIndicator, Text, TextInput, Divider } from 'react-native-paper';
import api from '../../api/axiosConfig';
import { useToast } from '../../components/ui/ToastContext';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { ProtectedModal } from '../../components/ui/ProtectedModal';
import { ProcessingOverlay } from '../../components/ui/ProcessingOverlay';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { StatCard } from '../../components/ui/StatCard';
import { Palette, formatRupiah, softCardShadow } from '../../theme/theme';

const PayrollScreen = () => {
  const { showToast } = useToast();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;

  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [payrollData, setPayrollData] = useState<any[]>([]);
  const [isFinal, setIsFinal] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  // Detail & Optional Adjustment Modal
  const [detailItem, setDetailItem] = useState<any>(null);
  const [adjField, setAdjField] = useState('bonus');
  const [adjValue, setAdjValue] = useState('');
  const [adjModal, setAdjModal] = useState(false);
  const [savingAdj, setSavingAdj] = useState(false);

  // Settings Modal (Formula Otomatis)
  const [settingsModal, setSettingsModal] = useState(false);
  const [settings, setSettings] = useState<any>(null);
  const [workdayMeta, setWorkdayMeta] = useState<any>(null);
  const [compliance, setCompliance] = useState<any>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'save' | 'reset' | null>(null);
  const [processingAction, setProcessingAction] = useState(false);

  const handleCalculate = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const response = await api.post('/payroll/calculate', {
        month: selectedMonth,
        year: selectedYear,
      });
      if (response.data.success) {
        setPayrollData(response.data.data);
        setIsFinal(response.data.is_final);
        if (response.data.settings) setSettings(response.data.settings);
        if (response.data.workday_meta) setWorkdayMeta(response.data.workday_meta);
        if (response.data.compliance) setCompliance(response.data.compliance);
      }
    } catch {
      showToast('Gagal menghitung payroll otomatis.', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedMonth, selectedYear, showToast]);

  useEffect(() => {
    handleCalculate();
  }, [handleCalculate]);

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

  const executeConfirmedAction = async () => {
    if (!confirmAction) return;
    setProcessingAction(true);
    try {
      if (confirmAction === 'save') {
        await api.post('/payroll/save', { month: selectedMonth, year: selectedYear });
        showToast('Payroll berhasil difinalisasi! Slip gaji siap diunduh karyawan.', 'success');
      } else {
        await api.delete(`/payroll/reset?month=${selectedMonth}&year=${selectedYear}`);
        showToast('Status final payroll di-reset.', 'info');
      }
      setConfirmAction(null);
      await handleCalculate(true);
    } catch {
      showToast('Operasi payroll gagal.', 'error');
    } finally {
      setProcessingAction(false);
    }
  };

  const handleSaveAdjustment = async () => {
    if (!detailItem) return;
    setSavingAdj(true);
    try {
      await api.post('/payroll/update-deduction', {
        user_id: detailItem.user_id,
        field: adjField,
        value: parseFloat(adjValue) || 0,
        month: selectedMonth,
        year: selectedYear,
      });
      setAdjModal(false);
      setDetailItem(null);
      showToast('Penyesuaian opsional tersimpan.', 'success');
      await handleCalculate(true);
    } catch {
      showToast('Gagal menyimpan penyesuaian.', 'error');
    } finally {
      setSavingAdj(false);
    }
  };

  const handleSaveSettings = async () => {
    if (!settings) return;
    setSavingSettings(true);
    try {
      await api.put('/payroll/settings', settings);
      setSettingsModal(false);
      showToast('Rumus otomatis & radius kantor diperbarui.', 'success');
      await handleCalculate(true);
    } catch {
      showToast('Gagal menyimpan pengaturan.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const totalThp = payrollData.reduce((acc, x) => acc + Number(x.gaji_bersih || 0), 0);
  const totalLembur = payrollData.reduce((acc, x) => acc + Number(x.lembur_amount || 0), 0);
  const totalKpi = payrollData.reduce((acc, x) => acc + Number(x.kpi_incentive || 0), 0);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            handleCalculate(true);
          }}
          colors={[Palette.indigo]}
        />
      }
    >
      <View style={styles.maxWrap}>
        {/* Period & Status Header */}
        <View style={styles.topBar}>
          <View style={[styles.periodGroup, !isWide && { width: '100%', justifyContent: 'space-between' }]}>
            <Button icon="chevron-left" mode="text" compact onPress={() => changeMonth(-1)}>
              Sebelumnya
            </Button>
            <Text style={styles.periodTitle}>
              {String(selectedMonth).padStart(2, '0')} / {selectedYear}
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
          <View style={[styles.actionGroup, !isWide && { width: '100%', justifyContent: 'flex-start' }]}>
            <View style={{ justifyContent: 'center' }}>
              <StatusBadge label={isFinal ? 'FINAL' : 'DRAFT OTOMATIS'} tone={isFinal ? 'success' : 'warning'} />
            </View>
            <Button icon="cog-outline" mode="outlined" compact style={{ borderRadius: 8 }} onPress={() => setSettingsModal(true)}>
              Rumus
            </Button>
            <Button
              mode="outlined"
              icon="refresh"
              compact
              onPress={() => handleCalculate()}
              disabled={loading}
              style={{ borderRadius: 8 }}
            >
              Hitung Ulang
            </Button>
            {isFinal ? (
              <Button
                mode="contained"
                icon="lock-open-outline"
                compact
                buttonColor={Palette.rose}
                onPress={() => setConfirmAction('reset')}
                disabled={loading}
                style={{ borderRadius: 8 }}
              >
                Reset Final
              </Button>
            ) : (
              <Button
                mode="contained"
                icon="check-all"
                compact
                buttonColor={Palette.emerald}
                onPress={() => setConfirmAction('save')}
                disabled={loading || payrollData.length === 0}
                style={{ borderRadius: 8 }}
              >
                Finalisasi Slip
              </Button>
            )}
          </View>
        </View>

        {/* Live Auto-Calculate Formula Scheme Banner */}
        {settings && (
          <View style={[styles.formulaCard, !isWide && styles.formulaCardMobile]}>
            <View style={[isWide ? { flex: 1, minWidth: 0 } : { width: '100%' }, { gap: 4 }]}>
              <Text style={styles.formulaTitle}>Skema Full Auto-Calculate Aktif</Text>
              <Text style={styles.formulaText}>
                {`Lembur: ${compliance?.overtime_mode || 'PP 35/2021 Progresif'}  •  Transport: ${formatRupiah(settings.transport_per_day)}/hari  •  Tunj. Kom: ${formatRupiah(settings.comm_allowance ?? 1000000)}`}
              </Text>
              <Text style={styles.formulaMeta}>
                {`PPh 21: ${compliance?.pph_mode || 'TER Bulanan'}  •  BPJS Cap: Kes ${formatRupiah(compliance?.bpjs_kes_cap || 12000000)} / JP ${formatRupiah(compliance?.bpjs_jp_cap || 11086300)}`}
              </Text>
              <Text style={styles.formulaMeta}>
                {`KPI Insentif: A=${settings.kpi_grade_a_pct}% • B=${settings.kpi_grade_b_pct}% • C=${settings.kpi_grade_c_pct}% • D=${settings.kpi_grade_d_pct ?? 0}%`}
                {workdayMeta
                  ? `   |   Hari Kerja: ${workdayMeta.workdays_in_month} hari (Libur Nasional: ${workdayMeta.holidays_in_month})`
                  : ''}
                {`   |   Masuk: ${String(settings.work_start_time || '08:15:00').slice(0, 5)}`}
              </Text>
            </View>
            <Button
              mode="outlined"
              compact
              icon="tune"
              style={[{ borderRadius: 999 }, !isWide && { alignSelf: 'flex-start' }]}
              onPress={() => setSettingsModal(true)}
            >
              Ubah Skema
            </Button>
          </View>
        )}

        {/* Summary Metrics (Single clean row on desktop, full-width THP on mobile!) */}
        <View style={[styles.summaryGrid, isWide && { flexWrap: 'nowrap' }]}>
          <StatCard
            style={isWide ? { flex: 1, flexBasis: 0 } : { width: '100%', flexBasis: '100%' }}
            compactValue
            title="Total THP Bersih"
            value={formatRupiah(totalThp)}
            subtitle={`${payrollData.length} karyawan aktif`}
            icon="cash-check"
            accentColor={Palette.emerald}
            accentBg={Palette.emeraldLight}
          />
          <StatCard
            style={isWide ? { flex: 1, flexBasis: 0 } : { width: '48%', flexGrow: 1, flexBasis: '45%' }}
            compactValue
            title="Total Uang Lembur"
            value={formatRupiah(totalLembur)}
            subtitle="Otomatis dari Pengajuan"
            icon="clock-fast"
            accentColor={Palette.indigo}
            accentBg={Palette.primaryLight}
          />
          <StatCard
            style={isWide ? { flex: 1, flexBasis: 0 } : { width: '48%', flexGrow: 1, flexBasis: '45%' }}
            compactValue
            title="Total Insentif KPI"
            value={formatRupiah(totalKpi)}
            subtitle="Otomatis dari Evaluasi KPI"
            icon="chart-arc"
            accentColor={Palette.amber}
            accentBg={Palette.amberLight}
          />
        </View>

        {loading ? (
          <ActivityIndicator size="large" color={Palette.indigo} style={{ marginTop: 40 }} />
        ) : (
          payrollData.map((item) => (
            <View key={item.user_id} style={styles.empCard}>
              <View style={styles.empTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.empName}>{item.nama}</Text>
                  <Text style={styles.empSub}>
                    {`NIK ${item.nik} • ${item.role_name} • Hadir:\u00A0${item.total_hadir}\u00A0hari`}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.thpLabel}>THP Bersih</Text>
                  <Text style={styles.thpVal}>{formatRupiah(item.gaji_bersih)}</Text>
                </View>
              </View>

              <View style={styles.breakdownGrid}>
                <View style={styles.bCell}>
                  <Text style={styles.bLabel}>Gaji + Tunjangan</Text>
                  <Text style={styles.bVal}>{formatRupiah(item.gaji_pokok + item.tunjangan_tetap + item.tunjangan_komunikasi + item.tunjangan_transport)}</Text>
                </View>
                <View style={styles.bCell}>
                  <Text style={styles.bLabel}>Lembur ({item.lembur_hours}j)</Text>
                  <Text style={[styles.bVal, { color: Palette.indigo }]}>{formatRupiah(item.lembur_amount)}</Text>
                </View>
                <View style={styles.bCell}>
                  <Text style={styles.bLabel}>KPI (Grade {item.kpi_grade})</Text>
                  <Text style={[styles.bVal, { color: Palette.emerald }]}>{formatRupiah(item.kpi_incentive)}</Text>
                </View>
                <View style={styles.bCell}>
                  <Text style={styles.bLabel}>Potongan (BPJS+PPh21)</Text>
                  <Text style={[styles.bVal, { color: Palette.rose }]}>-{formatRupiah(item.total_pengurang)}</Text>
                </View>
              </View>

              <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                <Button mode="outlined" compact style={{ borderRadius: 8 }} onPress={() => setDetailItem(item)}>
                  Rincian Lengkap
                </Button>
                {!isFinal && (
                  <Button
                    mode="text"
                    compact
                    onPress={() => {
                      setDetailItem(item);
                      setAdjField('bonus');
                      setAdjValue(String(item.bonus || 0));
                      setAdjModal(true);
                    }}
                  >
                    + Penyesuaian Opsional
                  </Button>
                )}
              </View>
            </View>
          ))
        )}
      </View>

      {/* DETAIL MODAL */}
      <ProtectedModal
        visible={!!detailItem && !adjModal}
        title={`Rincian Payroll — ${detailItem?.nama || ''}`}
        maxWidth={520}
        maxHeight={400}
        onClose={() => setDetailItem(null)}
        footer={
          <Button mode="contained" buttonColor={Palette.indigo} onPress={() => setDetailItem(null)}>
            Tutup
          </Button>
        }
      >
        <Text style={styles.groupHdr}>Pendapatan</Text>
        {detailItem?.pendapatan?.map((p: any, i: number) => (
          <View key={i} style={styles.rRow}>
            <Text style={styles.rName}>{p.name}</Text>
            <Text style={{ color: Palette.emerald, fontWeight: '700' }}>+{formatRupiah(p.amount)}</Text>
          </View>
        ))}
        <Divider style={{ marginVertical: 10 }} />
        <Text style={styles.groupHdr}>Potongan</Text>
        {detailItem?.potongan?.map((p: any, i: number) => (
          <View key={i} style={styles.rRow}>
            <Text style={styles.rName}>{p.name}</Text>
            <Text style={{ color: Palette.rose, fontWeight: '700' }}>-{formatRupiah(p.amount)}</Text>
          </View>
        ))}
        <View style={[styles.netBar, { marginBottom: 6 }]}>
          <Text style={{ color: Palette.white, fontWeight: '700' }}>Take Home Pay</Text>
          <Text style={{ color: Palette.emeraldLight, fontWeight: '800', fontSize: 18 }}>
            {formatRupiah(detailItem?.gaji_bersih)}
          </Text>
        </View>
      </ProtectedModal>

      {/* OPTIONAL ADJUSTMENT MODAL */}
      <ProtectedModal
        visible={adjModal}
        title={`Penyesuaian Opsional — ${detailItem?.nama || ''}`}
        busy={savingAdj}
        busyLabel="Menyimpan penyesuaian & menghitung ulang..."
        maxWidth={480}
        onClose={() => setAdjModal(false)}
        footer={
          <>
            <Button disabled={savingAdj} onPress={() => setAdjModal(false)}>
              Batal
            </Button>
            <Button
              mode="contained"
              buttonColor={Palette.indigo}
              loading={savingAdj}
              disabled={savingAdj}
              onPress={handleSaveAdjustment}
            >
              Simpan
            </Button>
          </>
        }
      >
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
          {[
            { key: 'bonus', label: 'Bonus' },
            { key: 'thr', label: 'THR' },
            { key: 'pinjaman', label: 'Pinjaman' },
            { key: 'lain', label: 'Potongan Lain' },
          ].map((f) => (
            <Button
              key={f.key}
              mode={adjField === f.key ? 'contained' : 'outlined'}
              compact
              disabled={savingAdj}
              onPress={() => setAdjField(f.key)}
            >
              {f.label}
            </Button>
          ))}
        </View>
        <TextInput
          label="Nominal (Rp)"
          value={adjValue}
          onChangeText={setAdjValue}
          keyboardType="numeric"
          mode="outlined"
          disabled={savingAdj}
          style={{ backgroundColor: Palette.white, marginBottom: 8 }}
        />
      </ProtectedModal>

      {/* FORMULA SETTINGS MODAL */}
      <ProtectedModal
        visible={settingsModal}
        title="Pengaturan Rumus Otomatis & Kantor"
        busy={savingSettings}
        busyLabel="Menyimpan pengaturan & menghitung ulang payroll..."
        maxWidth={520}
        maxHeight={420}
        onClose={() => setSettingsModal(false)}
        footer={
          <>
            <Button disabled={savingSettings} onPress={() => setSettingsModal(false)}>
              Batal
            </Button>
            <Button
              mode="contained"
              buttonColor={Palette.indigo}
              loading={savingSettings}
              disabled={savingSettings}
              onPress={handleSaveSettings}
            >
              Simpan Pengaturan
            </Button>
          </>
        }
      >
        {settings && (
          <View style={{ gap: 10, paddingBottom: 8 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput
                label="Pembagi Lembur"
                value={String(settings.overtime_divisor)}
                onChangeText={(v) => setSettings({ ...settings, overtime_divisor: v })}
                keyboardType="numeric"
                mode="outlined"
                disabled={savingSettings}
                style={[styles.sInput, { flex: 1 }]}
              />
              <TextInput
                label="Pengali Lembur (x)"
                value={String(settings.overtime_multiplier)}
                onChangeText={(v) => setSettings({ ...settings, overtime_multiplier: v })}
                keyboardType="numeric"
                mode="outlined"
                disabled={savingSettings}
                style={[styles.sInput, { flex: 1 }]}
              />
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput
                label="KPI Grade A (%)"
                value={String(settings.kpi_grade_a_pct)}
                onChangeText={(v) => setSettings({ ...settings, kpi_grade_a_pct: v })}
                keyboardType="numeric"
                mode="outlined"
                disabled={savingSettings}
                style={[styles.sInput, { flex: 1 }]}
              />
              <TextInput
                label="Grade B (%)"
                value={String(settings.kpi_grade_b_pct)}
                onChangeText={(v) => setSettings({ ...settings, kpi_grade_b_pct: v })}
                keyboardType="numeric"
                mode="outlined"
                disabled={savingSettings}
                style={[styles.sInput, { flex: 1 }]}
              />
              <TextInput
                label="Grade C (%)"
                value={String(settings.kpi_grade_c_pct)}
                onChangeText={(v) => setSettings({ ...settings, kpi_grade_c_pct: v })}
                keyboardType="numeric"
                mode="outlined"
                disabled={savingSettings}
                style={[styles.sInput, { flex: 1 }]}
              />
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput
                label="Transport / Hari (Rp)"
                value={String(settings.transport_per_day)}
                onChangeText={(v) => setSettings({ ...settings, transport_per_day: v })}
                keyboardType="numeric"
                mode="outlined"
                disabled={savingSettings}
                style={[styles.sInput, { flex: 1 }]}
              />
              <TextInput
                label="Tunj. Komunikasi (Rp)"
                value={String(settings.comm_allowance ?? 1000000)}
                onChangeText={(v) => setSettings({ ...settings, comm_allowance: v })}
                keyboardType="numeric"
                mode="outlined"
                disabled={savingSettings}
                style={[styles.sInput, { flex: 1 }]}
              />
            </View>
            <Divider style={{ marginVertical: 4 }} />
            <Text style={{ fontSize: 12, fontWeight: '800', color: Palette.indigo }}>
              Lokasi & Jam Kerja Kantor (Geofence Absensi)
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput
                label="Latitude Kantor"
                value={String(settings.office_lat ?? '')}
                onChangeText={(v) => setSettings({ ...settings, office_lat: v })}
                keyboardType="numeric"
                mode="outlined"
                disabled={savingSettings}
                style={[styles.sInput, { flex: 1 }]}
              />
              <TextInput
                label="Longitude Kantor"
                value={String(settings.office_lng ?? '')}
                onChangeText={(v) => setSettings({ ...settings, office_lng: v })}
                keyboardType="numeric"
                mode="outlined"
                disabled={savingSettings}
                style={[styles.sInput, { flex: 1 }]}
              />
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput
                label="Radius Kantor (m)"
                value={String(settings.office_radius_m)}
                onChangeText={(v) => setSettings({ ...settings, office_radius_m: v })}
                keyboardType="numeric"
                mode="outlined"
                disabled={savingSettings}
                style={[styles.sInput, { flex: 1 }]}
              />
              <TextInput
                label="Jam Masuk (HH:MM:SS)"
                value={String(settings.work_start_time ?? '08:15:00')}
                onChangeText={(v) => setSettings({ ...settings, work_start_time: v })}
                mode="outlined"
                disabled={savingSettings}
                style={[styles.sInput, { flex: 1 }]}
              />
            </View>

            {/* Simulasi Live Auto-Calculate */}
            <View style={styles.simBox}>
              <Text style={styles.simTitle}>Simulasi Otomatis (Basis Gaji Rp 6.400.000)</Text>
              <Text style={styles.simLine}>
                {`• Tarif Lembur / jam: ${formatRupiah(Math.round((6400000 / Math.max(1, Number(settings.overtime_divisor) || 173)) * (Number(settings.overtime_multiplier) || 1.5)))}`}
              </Text>
              <Text style={styles.simLine}>
                {`• Insentif KPI Grade A (${Number(settings.kpi_grade_a_pct) || 0}% dari Rp 5.400.000): ${formatRupiah(Math.round(5400000 * ((Number(settings.kpi_grade_a_pct) || 0) / 100)))}`}
              </Text>
              <Text style={styles.simLine}>
                {`• Transport 20 hari hadir: ${formatRupiah(20 * (Number(settings.transport_per_day) || 0))}`}
              </Text>
            </View>
          </View>
        )}
      </ProtectedModal>

      <ConfirmDialog
        visible={!!confirmAction}
        title={confirmAction === 'save' ? 'Finalisasi Payroll' : 'Reset Status Final'}
        message={
          confirmAction === 'save'
            ? `Finalisasi payroll periode ${selectedMonth}/${selectedYear}? Slip gaji akan langsung tersedia untuk semua karyawan.`
            : `Reset status final payroll periode ${selectedMonth}/${selectedYear}?`
        }
        destructive={confirmAction === 'reset'}
        loading={processingAction}
        onConfirm={executeConfirmedAction}
        onCancel={() => setConfirmAction(null)}
      />

      <ProcessingOverlay
        visible={loading && payrollData.length > 0 && !confirmAction && !processingAction && !adjModal && !settingsModal}
        label="Menghitung ulang payroll otomatis..."
      />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Palette.bg },
  scrollContent: { padding: 18, paddingBottom: 32 },
  maxWrap: { maxWidth: '100%', width: '100%', alignSelf: 'center', gap: 14 },
  topBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Palette.surface,
    borderRadius: 22,
    padding: 14,
    borderWidth: 1,
    borderColor: Palette.border,
    gap: 10,
    overflow: 'hidden',
    ...softCardShadow,
  },
  periodGroup: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  actionGroup: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  periodTitle: { fontSize: 15, fontWeight: '800', color: Palette.text, flexShrink: 0 },
  actionBar: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  formulaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: Palette.primaryLight,
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: '#DEC5AD',
  },
  formulaCardMobile: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 10,
  },
  formulaTitle: { fontSize: 13, fontWeight: '800', color: Palette.indigo },
  formulaText: { fontSize: 12, color: Palette.text, lineHeight: 18, fontWeight: '600' },
  formulaMeta: { fontSize: 11.5, color: Palette.textMuted, lineHeight: 17 },
  simBox: {
    backgroundColor: Palette.emeraldLight,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#BBDAC7',
    gap: 3,
    marginTop: 4,
  },
  simTitle: { fontSize: 12, fontWeight: '800', color: Palette.sageText, marginBottom: 2 },
  simLine: { fontSize: 12, color: Palette.sageText },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  empCard: {
    backgroundColor: Palette.surface,
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: Palette.border,
    ...softCardShadow,
  },
  empTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  empName: { fontSize: 16, fontWeight: '800', color: Palette.text },
  empSub: { fontSize: 12, color: Palette.textMuted, marginTop: 2 },
  thpLabel: { fontSize: 11, color: Palette.textMuted, fontWeight: '600' },
  thpVal: { fontSize: 18, fontWeight: '800', color: Palette.emerald },
  breakdownGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    backgroundColor: Palette.surfaceAlt,
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
  },
  bCell: { minWidth: 130, flex: 1 },
  bLabel: { fontSize: 11, color: Palette.textMuted, fontWeight: '600' },
  bVal: { fontSize: 13, fontWeight: '800', color: Palette.text, marginTop: 2 },
  modalCard: {
    backgroundColor: Palette.surface,
    margin: 18,
    padding: 20,
    borderRadius: 16,
    maxWidth: 520,
    alignSelf: 'center',
    width: '94%',
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: Palette.text },
  groupHdr: { fontSize: 12, fontWeight: '800', color: Palette.textMuted, textTransform: 'uppercase', marginBottom: 6 },
  rRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 },
  rName: { fontSize: 13, color: Palette.text },
  netBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Palette.navy,
    padding: 16,
    borderRadius: 18,
    marginTop: 12,
  },
  sInput: { backgroundColor: Palette.white },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 16 },
});

export default PayrollScreen;
