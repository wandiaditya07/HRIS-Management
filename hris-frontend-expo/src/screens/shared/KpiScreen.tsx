import React, { useState, useCallback, useEffect } from 'react';
import { View, StyleSheet, ScrollView, RefreshControl, useWindowDimensions } from 'react-native';
import {
  Text,
  Button,
  ActivityIndicator,
  TextInput,
  Chip,
} from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../../api/axiosConfig';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/ui/ToastContext';
import { ProtectedModal } from '../../components/ui/ProtectedModal';
import { ProcessingOverlay } from '../../components/ui/ProcessingOverlay';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { EmptyState } from '../../components/ui/EmptyState';
import { Palette, formatRupiah, formatRoleLabel, softCardShadow } from '../../theme/theme';
import { KpiEvaluationItem } from '../../types';

const KpiScreen = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;
  const role = user?.role || user?.role_name || 'Officer';
  const isAdmin = role === 'Admin';

  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [list, setList] = useState<KpiEvaluationItem[]>([]);
  const [kpiSettings, setKpiSettings] = useState<any>(null);
  const [workdayMeta, setWorkdayMeta] = useState<any>(null);

  const [editing, setEditing] = useState<KpiEvaluationItem | null>(null);
  const [prodScore, setProdScore] = useState('85');
  const [qualScore, setQualScore] = useState('85');
  const [teamScore, setTeamScore] = useState('85');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchKpi = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/kpi?month=${selectedMonth}&year=${selectedYear}`);
      if (res.data.success) {
        setList(res.data.data);
        if (res.data.settings) setKpiSettings(res.data.settings);
        if (res.data.workday_meta) setWorkdayMeta(res.data.workday_meta);
      }
    } catch {
      showToast('Gagal memuat daftar KPI.', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedMonth, selectedYear, showToast]);

  useEffect(() => {
    fetchKpi();
  }, [fetchKpi]);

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

  const handleAutoGenerate = async () => {
    setSaving(true);
    try {
      const res = await api.post('/kpi/auto-generate', { month: selectedMonth, year: selectedYear });
      showToast(res.data.message || 'KPI otomatis berhasil dibuat.', 'success');
      fetchKpi();
    } catch {
      showToast('Gagal generate KPI otomatis.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const openEvaluateModal = (item: KpiEvaluationItem) => {
    setEditing(item);
    setProdScore(String(item.productivity_score || 80));
    setQualScore(String(item.quality_score || 80));
    setTeamScore(String(item.teamwork_score || 80));
    setNotes(item.notes || '');
  };

  const computeLivePreview = () => {
    if (!editing) return { total: 0, grade: 'D', pct: 0, incentive: 0 };
    const a = Number(editing.live_attendance_score ?? editing.attendance_score ?? 0);
    const p = Math.min(100, Math.max(0, Number(prodScore) || 0));
    const q = Math.min(100, Math.max(0, Number(qualScore) || 0));
    const t = Math.min(100, Math.max(0, Number(teamScore) || 0));
    const total = Number((a * 0.25 + p * 0.35 + q * 0.25 + t * 0.15).toFixed(2));
    const pctA = Number(kpiSettings?.kpi_grade_a_pct ?? 15);
    const pctB = Number(kpiSettings?.kpi_grade_b_pct ?? 10);
    const pctC = Number(kpiSettings?.kpi_grade_c_pct ?? 5);
    const pctD = Number(kpiSettings?.kpi_grade_d_pct ?? 0);
    const grade = total >= 90 ? 'A' : total >= 80 ? 'B' : total >= 70 ? 'C' : 'D';
    const pct = grade === 'A' ? pctA : grade === 'B' ? pctB : grade === 'C' ? pctC : pctD;
    const incentive = Math.round(Number(editing.gaji_pokok || 0) * (pct / 100));
    return { total, grade, pct, incentive };
  };

  const handleSaveEvaluation = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      await api.post('/kpi/evaluate', {
        user_id: editing.user_id,
        month: selectedMonth,
        year: selectedYear,
        productivity_score: Number(prodScore) || 0,
        quality_score: Number(qualScore) || 0,
        teamwork_score: Number(teamScore) || 0,
        notes,
        status: 'Final',
      });
      showToast(`KPI ${editing.nama_lengkap} disimpan & langsung sinkron ke Payroll!`, 'success');
      setEditing(null);
      fetchKpi();
    } catch (e: any) {
      showToast(e.response?.data?.message || 'Gagal menyimpan KPI.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const preview = computeLivePreview();

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            fetchKpi();
          }}
          colors={[Palette.indigo]}
        />
      }
    >
      <View style={styles.maxWrap}>
        {/* Header Bar */}
        <View style={styles.periodBar}>
          <Button icon="chevron-left" mode="text" compact disabled={saving} onPress={() => changeMonth(-1)}>
            Sebelumnya
          </Button>
          <Text style={styles.periodLabel}>
            {`${String(selectedMonth).padStart(2, '0')} / ${selectedYear}`}
          </Text>
          <Button
            icon="chevron-right"
            mode="text"
            compact
            disabled={saving}
            contentStyle={{ flexDirection: 'row-reverse' }}
            onPress={() => changeMonth(1)}
          >
            Berikutnya
          </Button>
        </View>

        <View style={styles.infoBanner}>
          <MaterialCommunityIcons name="auto-fix" size={20} color={Palette.indigo} />
          <View style={{ flex: 1 }}>
            <Text style={styles.infoTitle}>Skor & Insentif Kinerja Otomatis</Text>
            <Text style={styles.infoSub}>
              Bobot: Kehadiran 25% (otomatis GPS Approved{workdayMeta ? ` • ${workdayMeta.workdays_elapsed}/${workdayMeta.workdays_in_month} hari kerja, ${workdayMeta.holidays_in_month} libur` : ''}), Produktivitas 35%, Kualitas 25%, Teamwork 15%.
            </Text>
          </View>
          {isAdmin && (
            <Button
              mode="contained"
              icon="lightning-bolt"
              buttonColor={Palette.emerald}
              loading={saving}
              disabled={saving}
              onPress={handleAutoGenerate}
              style={{ borderRadius: 10 }}
            >
              Auto-Fill
            </Button>
          )}
        </View>

        {loading ? (
          <ActivityIndicator size="large" color={Palette.indigo} style={{ marginTop: 40 }} />
        ) : list.length === 0 ? (
          <View style={styles.card}>
            <EmptyState
              icon="chart-box-outline"
              title="Belum ada anggota tim"
              subtitle="Tambahkan karyawan atau atur relasi atasan terlebih dahulu."
            />
          </View>
        ) : (
          <View style={[styles.cardsGrid, isWide && styles.cardsGridWide]}>
            {list.map((item) => (
              <View key={item.user_id} style={[styles.card, isWide ? styles.cardWide : styles.cardMobile]}>
                <View style={styles.cardHeader}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <Text style={styles.empName}>{item.nama_lengkap}</Text>
                      {item.is_self && <StatusBadge label="Anda" tone="info" />}
                    </View>
                    <Text style={styles.empMeta}>
                      {formatRoleLabel(item.role_name, item.jabatan)} • Hadir: {item.approved_hadir} hari
                    </Text>
                  </View>
                  <StatusBadge label={item.evaluated ? `Grade ${item.grade}` : 'Belum Dinilai'} />
                </View>

                <View style={styles.metricRow}>
                  <View style={styles.metricCell}>
                    <Text style={styles.mLabel} numberOfLines={1}>Absensi (25%)</Text>
                    <Text style={styles.mVal}>{item.attendance_score}</Text>
                  </View>
                  <View style={styles.metricCell}>
                    <Text style={styles.mLabel} numberOfLines={1}>Total Skor</Text>
                    <Text style={[styles.mVal, { color: item.evaluated ? Palette.indigo : Palette.textSubtle }]}>
                      {item.evaluated ? item.total_score : '-'}
                    </Text>
                  </View>
                  <View style={styles.metricCell}>
                    <Text style={styles.mLabel} numberOfLines={1}>Insentif ({item.incentive_percent}%)</Text>
                    <Text style={[styles.mVal, { color: Palette.emerald }]} numberOfLines={1}>
                      {formatRupiah(item.incentive_amount)}
                    </Text>
                  </View>
                </View>

                {(!item.is_self || isAdmin) ? (
                  <Button
                    mode={item.evaluated ? 'outlined' : 'contained'}
                    icon="pencil-outline"
                    buttonColor={item.evaluated ? undefined : Palette.indigo}
                    onPress={() => openEvaluateModal(item)}
                    style={{ marginTop: 12, borderRadius: 10, alignSelf: 'flex-start' }}
                  >
                    {item.evaluated ? 'Perbarui Nilai KPI' : 'Nilai KPI Sekarang'}
                  </Button>
                ) : (
                  <Text style={styles.selfHint}>Evaluasi dilakukan oleh atasan langsung atau Admin HR.</Text>
                )}
              </View>
            ))}
          </View>
        )}
      </View>

      {/* MODAL EVALUASI KPI */}
      <ProtectedModal
        visible={!!editing}
        title={`Evaluasi KPI — ${editing?.nama_lengkap || ''}`}
        subtitle={`Kehadiran Otomatis (25%): ${editing?.live_attendance_score ?? 0} / 100`}
        busy={saving}
        busyLabel="Menyimpan evaluasi KPI & sinkronisasi ke Payroll..."
        maxWidth={540}
        maxHeight={440}
        onClose={() => setEditing(null)}
        footer={
          <>
            <Button onPress={() => setEditing(null)} disabled={saving}>
              Batal
            </Button>
            <Button
              mode="contained"
              buttonColor={Palette.indigo}
              loading={saving}
              disabled={saving}
              onPress={handleSaveEvaluation}
            >
              Simpan KPI
            </Button>
          </>
        }
      >
        <Text style={styles.quickLabel}>Preset Cepat:</Text>
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
          {[70, 80, 85, 90, 95].map((sc) => (
            <Chip
              key={sc}
              disabled={saving}
              onPress={() => {
                setProdScore(String(sc));
                setQualScore(String(sc));
                setTeamScore(String(sc));
              }}
            >
              {sc}
            </Chip>
          ))}
        </View>

        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput
            label="Produktivitas (35%)"
            value={prodScore}
            onChangeText={setProdScore}
            keyboardType="numeric"
            mode="outlined"
            disabled={saving}
            style={styles.numInput}
          />
          <TextInput
            label="Kualitas (25%)"
            value={qualScore}
            onChangeText={setQualScore}
            keyboardType="numeric"
            mode="outlined"
            disabled={saving}
            style={styles.numInput}
          />
          <TextInput
            label="Teamwork (15%)"
            value={teamScore}
            onChangeText={setTeamScore}
            keyboardType="numeric"
            mode="outlined"
            disabled={saving}
            style={styles.numInput}
          />
        </View>

        <TextInput
          label="Catatan Evaluasi"
          value={notes}
          onChangeText={setNotes}
          mode="outlined"
          multiline
          numberOfLines={2}
          disabled={saving}
          style={{ backgroundColor: Palette.white, marginTop: 10 }}
        />

        <View style={[styles.previewBox, { marginBottom: 8 }]}>
          <Text style={styles.previewText}>
            Estimasi Total: {preview.total} • Grade {preview.grade} ({preview.pct}%)
          </Text>
          <Text style={[styles.previewText, { fontSize: 13, marginTop: 2, color: Palette.emerald }]}>
            Insentif Otomatis ke Payroll: {formatRupiah(preview.incentive)}
          </Text>
        </View>
      </ProtectedModal>

      <ProcessingOverlay
        visible={saving && !editing}
        label="Menghitung & mengisi KPI otomatis..."
      />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Palette.bg },
  scrollContent: { padding: 18, paddingBottom: 32 },
  maxWrap: { maxWidth: '100%', width: '100%', alignSelf: 'center', gap: 14 },
  cardsGrid: { flexDirection: 'column', gap: 14 },
  cardsGridWide: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 14 },
  cardMobile: { width: '100%' },
  cardWide: { width: '48.8%' },
  selfHint: { fontSize: 12, color: Palette.textSubtle, marginTop: 12, fontStyle: 'italic' },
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
  periodLabel: { fontSize: 15, fontWeight: '800', color: Palette.text },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Palette.primaryLight,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#DEC5AD',
  },
  infoTitle: { fontSize: 13, fontWeight: '800', color: Palette.indigo },
  infoSub: { fontSize: 12, color: Palette.textMuted, marginTop: 2 },
  card: {
    backgroundColor: Palette.surface,
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: Palette.border,
    ...softCardShadow,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, minHeight: 50 },
  empName: { fontSize: 16, fontWeight: '800', color: Palette.text },
  empMeta: { fontSize: 12, color: Palette.textMuted, marginTop: 2 },
  metricRow: {
    flexDirection: 'row',
    backgroundColor: Palette.surfaceAlt,
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
    gap: 8,
  },
  metricCell: { flex: 1 },
  mLabel: { fontSize: 11, color: Palette.textMuted, fontWeight: '600' },
  mVal: { fontSize: 15, fontWeight: '800', color: Palette.text, marginTop: 2 },
  modalCard: {
    backgroundColor: Palette.surface,
    margin: 18,
    padding: 20,
    borderRadius: 16,
    maxWidth: 540,
    alignSelf: 'center',
    width: '94%',
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: Palette.text },
  modalSub: { fontSize: 13, color: Palette.emerald, fontWeight: '700', marginTop: 4 },
  quickLabel: { fontSize: 12, color: Palette.textMuted, marginBottom: 6, fontWeight: '600' },
  numInput: { flex: 1, backgroundColor: Palette.white },
  previewBox: {
    marginTop: 12,
    backgroundColor: Palette.emeraldLight,
    padding: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  previewText: { fontSize: 14, fontWeight: '800', color: Palette.sageText },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 16 },
});

export default KpiScreen;
