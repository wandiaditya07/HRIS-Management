import React, { useState, useCallback, useEffect } from 'react';
import { View, StyleSheet, ScrollView, RefreshControl, useWindowDimensions } from 'react-native';
import { Text, ActivityIndicator, Button, List, Divider, ProgressBar } from 'react-native-paper';
import api from '../../api/axiosConfig';
import { Palette, formatRupiah, softCardShadow, heroShadow } from '../../theme/theme';
import { StatCard } from '../../components/ui/StatCard';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { EmptyState } from '../../components/ui/EmptyState';

type AdminDashboardProps = {
  onNavigate: (tabKey: string) => void;
};

const AdminDashboardScreen: React.FC<AdminDashboardProps> = ({ onNavigate }) => {
  const { width } = useWindowDimensions();
  const isWide = width >= 760;
  const isDesktop = width >= 1020;
  const statStyle = isDesktop
    ? { flex: 1, flexBasis: 0 }
    : { width: '48%' as const, flexGrow: 1, flexBasis: '45%' as const };
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [stats, setStats] = useState<any>(null);

  const fetchDashboard = useCallback(async () => {
    try {
      const res = await api.get('/dashboard/admin-summary');
      if (res.data.success) setStats(res.data.data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            fetchDashboard();
          }}
          colors={[Palette.indigo]}
        />
      }
    >
      <View style={styles.maxWrap}>
        {/* Hero Admin Bar */}
        <View style={[styles.heroCard, isWide && { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroEyebrow}>MYHRIS CONTROL CENTER</Text>
            <Text style={styles.heroTitle}>Ringkasan Operasional HRIS</Text>
            <Text style={styles.heroSub}>
              Kelola jenjang karyawan, approval lintas divisi, evaluasi KPI, dan payroll otomatis.
            </Text>
          </View>
          <Button
            mode="contained"
            icon="calculator-variant"
            buttonColor={Palette.primary}
            onPress={() => onNavigate('payroll')}
            contentStyle={{ height: 48 }}
            style={[{ borderRadius: 999 }, !isWide && { marginTop: 14, width: '100%' }]}
          >
            Buka Payroll Otomatis
          </Button>
        </View>

        {loading ? (
          <ActivityIndicator size="large" color={Palette.indigo} style={{ marginTop: 40 }} />
        ) : (
          <>
            <View style={[styles.grid, isDesktop && { flexWrap: 'nowrap' }]}>
              <StatCard
                style={statStyle}
                title="Total Karyawan"
                value={stats?.totalKaryawan ?? 0}
                subtitle="Aktif non-Admin"
                icon="account-group"
                accentColor={Palette.indigo}
                accentBg={Palette.primaryLight}
                onPress={() => onNavigate('karyawan')}
              />
              <StatCard
                style={statStyle}
                title="Hadir Hari Ini"
                value={stats?.totalHadirHariIni ?? 0}
                subtitle="Clock-in Approved"
                icon="map-marker-check"
                accentColor={Palette.emerald}
                accentBg={Palette.emeraldLight}
                onPress={() => onNavigate('laporan')}
              />
              <StatCard
                style={statStyle}
                title="Antrean Approval"
                value={stats?.totalPendingAll ?? 0}
                subtitle={`${stats?.totalPengajuanPending ?? 0} Pengajuan • ${stats?.totalAbsensiPending ?? 0} Absen`}
                icon="check-decagram"
                accentColor={Palette.amber}
                accentBg={Palette.amberLight}
                onPress={() => onNavigate('approval')}
              />
              <StatCard
                style={statStyle}
                title="KPI Bulan Ini"
                value={`${stats?.kpiEvaluatedCount ?? 0} / ${stats?.totalKaryawan ?? 0}`}
                subtitle={`${stats?.kpiPendingCount ?? 0} belum dinilai`}
                icon="chart-arc"
                accentColor={Palette.primary}
                accentBg={Palette.primaryLight}
                onPress={() => onNavigate('kpi')}
              />
              <StatCard
                style={isDesktop ? statStyle : { flexBasis: '100%', flexGrow: 1 }}
                compactValue
                title="Payroll Final"
                value={stats?.payrollTotalThp > 0 ? formatRupiah(stats.payrollTotalThp) : 'Belum Final'}
                subtitle={`${stats?.payrollFinalCount ?? 0} karyawan difinalisasi`}
                icon="cash-check"
                accentColor={Palette.emerald}
                accentBg={Palette.emeraldLight}
                onPress={() => onNavigate('payroll')}
              />
            </View>

            {/* Ringkasan Visual Operasional */}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Progres Operasional Bulan Ini</Text>
              {(() => {
                const totalEmp = Math.max(1, Number(stats?.totalKaryawan || 0));
                const hadirRatio = Math.min(1, Number(stats?.totalHadirHariIni || 0) / totalEmp);
                const kpiRatio = Math.min(1, Number(stats?.kpiEvaluatedCount || 0) / totalEmp);
                const payrollRatio = Math.min(1, Number(stats?.payrollFinalCount || 0) / totalEmp);
                const bars = [
                  {
                    label: 'Kehadiran Hari Ini',
                    valueText: `${stats?.totalHadirHariIni ?? 0} / ${stats?.totalKaryawan ?? 0} (${Math.round(hadirRatio * 100)}%)`,
                    progress: hadirRatio,
                    color: Palette.emerald,
                  },
                  {
                    label: 'Evaluasi KPI Selesai',
                    valueText: `${stats?.kpiEvaluatedCount ?? 0} / ${stats?.totalKaryawan ?? 0} (${Math.round(kpiRatio * 100)}%)`,
                    progress: kpiRatio,
                    color: Palette.indigo,
                  },
                  {
                    label: 'Slip Gaji Difinalisasi',
                    valueText: `${stats?.payrollFinalCount ?? 0} / ${stats?.totalKaryawan ?? 0} (${Math.round(payrollRatio * 100)}%)`,
                    progress: payrollRatio,
                    color: Palette.primary,
                  },
                ];
                return (
                  <View style={[styles.chartGrid, isWide && { flexDirection: 'row' }]}>
                    {bars.map((b) => (
                      <View key={b.label} style={[styles.chartItem, isWide && { flex: 1 }]}>
                        <View style={styles.chartHeader}>
                          <Text style={styles.chartLabel}>{b.label}</Text>
                          <Text style={[styles.chartVal, { color: b.color }]}>{b.valueText}</Text>
                        </View>
                        <ProgressBar progress={b.progress} color={b.color} style={styles.chartBar} />
                      </View>
                    ))}
                  </View>
                );
              })()}
            </View>

            {/* Reminder Kontrak Berakhir (H-30 / Lewat) */}
            {Array.isArray(stats?.expiringContracts) && stats.expiringContracts.length > 0 && (
              <View style={[styles.sectionCard, { borderColor: '#F0CFA0', backgroundColor: Palette.amberLight }]}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.sectionTitle, { color: Palette.amberText }]}>
                    {`Reminder Kontrak Berakhir (${stats.expiringContracts.length})`}
                  </Text>
                  <Button mode="text" compact textColor={Palette.amberText} onPress={() => onNavigate('karyawan')}>
                    Kelola
                  </Button>
                </View>
                {stats.expiringContracts.map((c: any) => (
                  <View key={c.id} style={[styles.pendingRow, { borderTopColor: '#F0CFA0' }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.pendingName}>{c.nama_lengkap}</Text>
                      <Text style={[styles.pendingMeta, { color: Palette.amberText }]}>
                        {`NIK ${c.nik} • Akhir Kontrak: ${c.akhir_kontrak}`}
                      </Text>
                    </View>
                    <StatusBadge
                      label={Number(c.days_left) < 0 ? `Lewat ${Math.abs(c.days_left)} hr` : `${c.days_left} hr lagi`}
                      tone={Number(c.days_left) <= 7 ? 'danger' : 'warning'}
                    />
                  </View>
                ))}
              </View>
            )}

            {/* Aksi Cepat */}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Akses Cepat Admin</Text>
              <List.Item
                title="Manajemen Karyawan & Jenjang Atasan"
                description="Tambah, edit, atau atur struktur Officer → Manager → Direktur"
                left={(p) => <List.Icon {...p} icon="account-cog-outline" color={Palette.indigo} />}
                right={(p) => <List.Icon {...p} icon="chevron-right" />}
                onPress={() => onNavigate('karyawan')}
                style={{ borderRadius: 10 }}
              />
              <Divider />
              <List.Item
                title="Evaluasi KPI & Insentif Kinerja"
                description="Auto-fill kehadiran & hitung insentif KPI ke Payroll"
                left={(p) => <List.Icon {...p} icon="chart-timeline-variant" color={Palette.emerald} />}
                right={(p) => <List.Icon {...p} icon="chevron-right" />}
                onPress={() => onNavigate('kpi')}
                style={{ borderRadius: 10 }}
              />
              <Divider />
              <List.Item
                title="Master Data (Departemen & Hari Libur)"
                description="Kelola divisi perusahaan dan kalender hari libur nasional"
                left={(p) => <List.Icon {...p} icon="database-cog-outline" color={Palette.amber} />}
                right={(p) => <List.Icon {...p} icon="chevron-right" />}
                onPress={() => onNavigate('master')}
                style={{ borderRadius: 10 }}
              />
              <Divider />
              <List.Item
                title="Laporan Absensi, BPJS, Pajak & Export Excel"
                description="Lihat rekap bulanan dan unduh file .xlsx"
                left={(p) => <List.Icon {...p} icon="file-excel-outline" color={Palette.primary} />}
                right={(p) => <List.Icon {...p} icon="chevron-right" />}
                onPress={() => onNavigate('laporan')}
                style={{ borderRadius: 10 }}
              />
            </View>

            {/* Antrean Pending Terbaru */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Pengajuan Pending Terbaru</Text>
                <Button mode="text" compact onPress={() => onNavigate('approval')}>
                  Kelola Semua
                </Button>
              </View>
              {!stats?.pendingList || stats.pendingList.length === 0 ? (
                (stats?.totalAbsensiPending || 0) > 0 ? (
                  <EmptyState
                    icon="camera-marker-outline"
                    title={`${stats.totalAbsensiPending} Absensi Luar Kantor Menunggu Approval`}
                    subtitle="Tidak ada pengajuan cuti/izin pending, tetapi ada absensi selfie yang perlu diverifikasi."
                    actionLabel="Buka Antrean Approval"
                    onAction={() => onNavigate('approval')}
                  />
                ) : (
                  <EmptyState
                    icon="check-all"
                    title="Tidak ada antrean pending"
                    subtitle="Semua pengajuan dan absensi karyawan sudah diproses."
                  />
                )
              ) : (
                stats.pendingList.slice(0, 5).map((item: any, idx: number) => (
                  <View key={item.id} style={[styles.pendingRow, idx === 0 && { borderTopWidth: 0 }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.pendingName}>{item.karyawan}</Text>
                      <Text style={styles.pendingMeta}>
                        {item.tanggal} • Approver: {item.atasan} • {item.keterangan}
                      </Text>
                    </View>
                    <StatusBadge label={item.tipe} />
                  </View>
                ))
              )}
            </View>
          </>
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Palette.bg },
  scrollContent: { padding: 18, paddingBottom: 32 },
  maxWrap: { maxWidth: '100%', width: '100%', alignSelf: 'center', gap: 16 },
  heroCard: { backgroundColor: Palette.navy, borderRadius: 28, padding: 26, ...heroShadow },
  heroEyebrow: { color: Palette.heroAccent, fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  heroTitle: { color: Palette.white, fontSize: 23, fontWeight: '900', marginTop: 4 },
  heroSub: { color: Palette.onDarkMuted, fontSize: 13, marginTop: 4, lineHeight: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  sectionCard: {
    backgroundColor: Palette.surface,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: Palette.border,
    ...softCardShadow,
  },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: Palette.text, marginBottom: 4 },
  chartGrid: { gap: 14, marginTop: 8 },
  chartItem: {
    backgroundColor: Palette.surfaceAlt,
    padding: 14,
    borderRadius: 18,
    gap: 8,
  },
  chartHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  chartLabel: { fontSize: 12, fontWeight: '700', color: Palette.text },
  chartVal: { fontSize: 12, fontWeight: '800' },
  chartBar: { height: 9, borderRadius: 999, backgroundColor: Palette.sandLine },
  pendingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
    gap: 10,
  },
  pendingName: { fontSize: 14, fontWeight: '700', color: Palette.text },
  pendingMeta: { fontSize: 12, color: Palette.textMuted, marginTop: 2 },
});

export default AdminDashboardScreen;
