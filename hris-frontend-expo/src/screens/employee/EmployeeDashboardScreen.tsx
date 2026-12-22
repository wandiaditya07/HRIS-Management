import React, { useEffect, useState, useCallback } from 'react';
import { View, StyleSheet, ScrollView, RefreshControl, useWindowDimensions } from 'react-native';
import { Text, Button, ActivityIndicator } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/axiosConfig';
import { Palette, formatRupiah, formatRoleLabel, softCardShadow, heroShadow } from '../../theme/theme';
import { StatCard } from '../../components/ui/StatCard';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { EmptyState } from '../../components/ui/EmptyState';

type EmployeeDashboardProps = {
  onNavigate: (tabKey: string) => void;
};

const EmployeeDashboardScreen: React.FC<EmployeeDashboardProps> = ({ onNavigate }) => {
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  const isWide = width >= 760;
  const isDesktop = width >= 1020;
  const statCardStyle = isDesktop
    ? { flex: 1, flexBasis: 0 }
    : { width: '48%' as const, flexGrow: 1, flexBasis: '45%' as const };

  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<any>(null);
  const [clockText, setClockText] = useState('');

  useEffect(() => {
    const update = () => {
      const now = new Date();
      setClockText(
        now.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short' }) +
          ' • ' +
          now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
      );
    };
    update();
    const id = setInterval(update, 15000);
    return () => clearInterval(id);
  }, []);

  const fetchSummary = useCallback(async () => {
    try {
      const res = await api.get('/dashboard/summary');
      if (res.data.success) setStats(res.data.data);
    } catch (e) {
      console.error('[DASHBOARD] fetch error:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  const roleName = user?.role || user?.role_name || 'Officer';
  const hasSubordinates = roleName === 'Manager' || roleName === 'Direktur';
  const attStatus = stats?.attendanceStatus || 'Belum Absen';
  const isClockedIn = attStatus === 'Sudah Absen Masuk';
  const isClockedOut = attStatus === 'Sudah Pulang';

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            fetchSummary();
          }}
          colors={[Palette.indigo]}
        />
      }
    >
      <View style={styles.maxWidthWrap}>
        {/* HERO BANNER + QUICK CLOCK-IN/OUT */}
        <View style={styles.heroCard}>
          <View style={[styles.heroRow, !isWide && { flexDirection: 'column', alignItems: 'flex-start' }]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.clockLabel}>{clockText}</Text>
              <Text style={styles.heroGreeting}>Halo, {user?.nama_lengkap || 'Karyawan'}</Text>
              <Text style={styles.heroMeta}>
                {formatRoleLabel(roleName, user?.jabatan)} • Atasan: {stats?.atasanName || user?.atasan_name || 'Admin'}
              </Text>
              <View style={styles.heroBadges}>
                <StatusBadge label={attStatus} />
                {stats?.attendanceTipe ? <StatusBadge label={stats.attendanceTipe} /> : null}
                {stats?.attendanceApproval === 'Pending' ? (
                  <StatusBadge label="Menunggu Approval" tone="warning" />
                ) : null}
              </View>
              <Text style={styles.lastLogText}>{stats?.lastLogText || 'Belum ada catatan absensi hari ini.'}</Text>
            </View>

            <View style={[styles.heroActions, !isWide && { width: '100%', marginTop: 14 }]}>
              <Button
                mode="contained"
                icon={isClockedOut ? 'check-circle-outline' : isClockedIn ? 'logout' : 'map-marker-check'}
                buttonColor={isClockedOut ? Palette.navyLight : isClockedIn ? Palette.amber : Palette.emerald}
                textColor={Palette.white}
                contentStyle={{ height: 48 }}
                style={{ borderRadius: 999 }}
                onPress={() => onNavigate('absensi')}
              >
                {isClockedOut ? 'Lihat Absensi' : isClockedIn ? 'Clock Out Sekarang' : 'Clock In Sekarang'}
              </Button>

              {hasSubordinates && (stats?.pendingApprovalsCount || 0) > 0 ? (
                <Button
                  mode="outlined"
                  icon="check-decagram"
                  textColor={Palette.heroAccent}
                  style={{ borderColor: 'rgba(243,199,148,0.48)', borderRadius: 999, marginTop: 8 }}
                  onPress={() => onNavigate('approval')}
                >
                  {stats.pendingApprovalsCount} Menunggu Approval Anda
                </Button>
              ) : null}
            </View>
          </View>
        </View>

        {loading ? (
          <ActivityIndicator size="large" color={Palette.indigo} style={{ marginTop: 32 }} />
        ) : (
          <>
            {/* METRICS GRID */}
            <View style={[styles.grid, isDesktop && { flexWrap: 'nowrap' }]}>
              <StatCard
                style={statCardStyle}
                compactValue
                title="Gaji Bersih (THP)"
                value={stats?.thp > 0 ? formatRupiah(stats.thp) : 'Proses'}
                subtitle={stats?.slipStatus || 'Belum difinalisasi'}
                icon="cash-multiple"
                accentColor={Palette.emerald}
                accentBg={Palette.emeraldLight}
                onPress={() => onNavigate('kpi_slip')}
              />
              <StatCard
                style={statCardStyle}
                compactValue
                title="Skor KPI Bulan Ini"
                value={stats?.latestKpi ? `${stats.latestKpi.score} (${stats.latestKpi.grade})` : 'Belum Dinilai'}
                subtitle={
                  stats?.latestKpi
                    ? `Insentif: ${formatRupiah(stats.latestKpi.incentiveAmount)}`
                    : 'Menunggu evaluasi atasan'
                }
                icon="chart-arc"
                accentColor={Palette.indigo}
                accentBg={Palette.primaryLight}
                onPress={() => onNavigate('kpi_slip')}
              />
              <StatCard
                style={statCardStyle}
                title="Lembur Disetujui"
                value={`${stats?.approvedOvertimeHours ?? 0} jam`}
                subtitle="Otomatis masuk Payroll"
                icon="clock-fast"
                accentColor={Palette.primary}
                accentBg={Palette.primaryLight}
                onPress={() => onNavigate('pengajuan')}
              />
              <StatCard
                style={statCardStyle}
                title="Sisa Cuti Tahunan"
                value={`${stats?.sisaCuti ?? 0} hari`}
                subtitle={`${stats?.pendingRequests ?? 0} pengajuan pending`}
                icon="calendar-check"
                accentColor={Palette.amber}
                accentBg={Palette.amberLight}
                onPress={() => onNavigate('pengajuan')}
              />
            </View>

            {/* RECENT ATTENDANCE LOGS */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <MaterialCommunityIcons name="history" size={20} color={Palette.indigo} />
                  <Text style={styles.sectionTitle}>Riwayat Absensi Terbaru</Text>
                </View>
                <Button mode="text" compact onPress={() => onNavigate('absensi')}>
                  Buka Peta
                </Button>
              </View>

              {!stats?.recentLogs || stats.recentLogs.length === 0 ? (
                <EmptyState
                  icon="calendar-blank-outline"
                  title="Belum ada riwayat absensi"
                  subtitle="Lakukan Clock In pertama Anda melalui halaman Absensi."
                  actionLabel="Absen Sekarang"
                  onAction={() => onNavigate('absensi')}
                />
              ) : (
                stats.recentLogs.slice(0, 6).map((log: any, idx: number) => (
                  <View
                    key={idx}
                    style={[
                      styles.logRow,
                      idx === 0 && { borderTopWidth: 0 },
                      !isWide && { flexDirection: 'column', alignItems: 'flex-start', gap: 8 },
                    ]}
                  >
                    <View style={isWide ? { flex: 1, minWidth: 120 } : { width: '100%' }}>
                      <Text style={styles.logDate}>{log.tanggal}</Text>
                      <Text style={styles.logTimes}>
                        {`Masuk: ${log.masuk}  •  Pulang: ${log.pulang}`}
                      </Text>
                    </View>
                    <View style={[styles.logBadges, !isWide && { justifyContent: 'flex-start' }]}>
                      <StatusBadge label={log.tipe} />
                      <StatusBadge label={log.status} />
                    </View>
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
  maxWidthWrap: { width: '100%', maxWidth: '100%', alignSelf: 'center', gap: 18 },
  heroCard: {
    backgroundColor: Palette.navy,
    borderRadius: 28,
    padding: 26,
    ...heroShadow,
  },
  heroRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  clockLabel: { color: Palette.heroAccent, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.6 },
  heroGreeting: { color: Palette.white, fontSize: 23, fontWeight: '900', marginTop: 4 },
  heroMeta: { color: Palette.onDarkMuted, fontSize: 13, marginTop: 2 },
  heroBadges: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  lastLogText: { color: Palette.onDarkSubtle, fontSize: 12, marginTop: 10 },
  heroActions: { minWidth: 210 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  sectionCard: {
    backgroundColor: Palette.surface,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: Palette.border,
    ...softCardShadow,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: Palette.text },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
    gap: 10,
  },
  logDate: { fontSize: 14, fontWeight: '700', color: Palette.text },
  logTimes: { fontSize: 12, color: Palette.textMuted, marginTop: 2 },
  logBadges: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' },
});

export default EmployeeDashboardScreen;
