import React, { useState, useCallback, useEffect } from 'react';
import { View, StyleSheet, ScrollView, Linking, Image, RefreshControl, useWindowDimensions } from 'react-native';
import {
  Text,
  ActivityIndicator,
  Chip,
  Button,
  TextInput,
} from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import api, { API_ROOT_URL } from '../../api/axiosConfig';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/ui/ToastContext';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { ProtectedModal } from '../../components/ui/ProtectedModal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { EmptyState } from '../../components/ui/EmptyState';
import { Palette, formatShortDate, formatClockTime, softCardShadow } from '../../theme/theme';

const resolveUploadUrl = (filePath?: string | null): string | null => {
  if (!filePath) return null;
  if (/^https?:\/\//i.test(filePath) || filePath.startsWith('data:')) return filePath;
  const normalized = filePath.startsWith('/') ? filePath : `/${filePath}`;
  return `${API_ROOT_URL}${normalized}`;
};

type ApprovalItem = {
  id: number;
  dataType: 'pengajuan' | 'absensi';
  karyawan_name: string;
  karyawan_nik: string;
  karyawan_role?: string;
  tanggal: string;
  tanggal_selesai?: string;
  info_utama: string;
  info_detail: string;
  file_lampiran?: string;
};

type ApprovalScreenProps = {
  onPendingCountChange?: (count: number) => void;
};

const ApprovalScreen: React.FC<ApprovalScreenProps> = ({ onPendingCountChange }) => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;

  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [approvalList, setApprovalList] = useState<ApprovalItem[]>([]);
  const [filterType, setFilterType] = useState<'all' | 'pengajuan' | 'absensi'>('all');

  const [approveTarget, setApproveTarget] = useState<ApprovalItem | null>(null);
  const [rejectTarget, setRejectTarget] = useState<ApprovalItem | null>(null);
  const [alasanRejection, setAlasanRejection] = useState('');
  const [processing, setProcessing] = useState(false);

  const [previewPhotoUrl, setPreviewPhotoUrl] = useState<string | null>(null);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [photoError, setPhotoError] = useState(false);

  const openPhotoPreview = (url: string) => {
    setPhotoError(false);
    setPhotoLoading(true);
    setPreviewPhotoUrl(url);
  };

  const fetchApprovalList = useCallback(async () => {
    setIsLoading(true);
    try {
      const [pengajuanRes, attendanceRes] = await Promise.all([
        api.get('/pengajuan/approval-list'),
        api.get('/attendance/approval-list'),
      ]);

      const pengajuanData: ApprovalItem[] = pengajuanRes.data.success
        ? pengajuanRes.data.data.map((item: any) => ({
            id: item.id,
            dataType: 'pengajuan',
            karyawan_name: item.karyawan_name,
            karyawan_nik: item.karyawan_nik,
            karyawan_role: item.karyawan_role,
            tanggal: item.tanggal_mulai,
            tanggal_selesai: item.tanggal_selesai,
            info_utama: item.tipe_pengajuan,
            info_detail: item.keterangan,
            file_lampiran: item.file_lampiran,
          }))
        : [];

      const attendanceData: ApprovalItem[] = attendanceRes.data.success
        ? attendanceRes.data.data.map((item: any) => ({
            id: item.id,
            dataType: 'absensi',
            karyawan_name: item.karyawan_name,
            karyawan_nik: item.karyawan_nik,
            karyawan_role: item.karyawan_role,
            tanggal: item.clock_in,
            info_utama: `Absensi ${item.tipe_absensi}`,
            info_detail: `Koordinat: ${String(item.clock_in_location || '').replace(',', ', ')}`,
            file_lampiran: item.selfie_clock_in_url,
          }))
        : [];

      const combined = [...pengajuanData, ...attendanceData];
      setApprovalList(combined);
      onPendingCountChange?.(combined.length);
    } catch (error: any) {
      showToast(error.response?.data?.message || 'Gagal memuat antrean approval.', 'error');
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, [onPendingCountChange, showToast]);

  useEffect(() => {
    fetchApprovalList();
  }, [fetchApprovalList]);

  const processApprove = async () => {
    if (!approveTarget) return;
    setProcessing(true);
    try {
      const endpoint =
        approveTarget.dataType === 'pengajuan'
          ? `/pengajuan/${approveTarget.id}/approve`
          : `/attendance/${approveTarget.id}/approve`;
      await api.patch(endpoint);
      showToast(`${approveTarget.info_utama} dari ${approveTarget.karyawan_name} disetujui.`, 'success');
      setApproveTarget(null);
      fetchApprovalList();
    } catch (error: any) {
      showToast(error.response?.data?.message || 'Gagal memproses persetujuan.', 'error');
    } finally {
      setProcessing(false);
    }
  };

  const processReject = async () => {
    if (!rejectTarget) return;
    if (rejectTarget.dataType === 'pengajuan' && !alasanRejection.trim()) {
      showToast('Alasan penolakan wajib diisi.', 'error');
      return;
    }
    setProcessing(true);
    try {
      const endpoint =
        rejectTarget.dataType === 'pengajuan'
          ? `/pengajuan/${rejectTarget.id}/reject`
          : `/attendance/${rejectTarget.id}/reject`;
      await api.patch(endpoint, { alasan_rejection: alasanRejection.trim() || 'Ditolak atasan' });
      showToast(`${rejectTarget.info_utama} ditolak.`, 'info');
      setRejectTarget(null);
      setAlasanRejection('');
      fetchApprovalList();
    } catch (error: any) {
      showToast(error.response?.data?.message || 'Gagal menolak permintaan.', 'error');
    } finally {
      setProcessing(false);
    }
  };

  const filtered = approvalList.filter((i) => filterType === 'all' || i.dataType === filterType);
  const roleName = user?.role || user?.role_name || '';

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            fetchApprovalList();
          }}
          colors={[Palette.indigo]}
        />
      }
    >
      <View style={styles.maxWrap}>
        {/* Info Hierarchy Banner */}
        <View style={styles.banner}>
          <MaterialCommunityIcons name="check-decagram-outline" size={20} color={Palette.indigo} />
          <Text style={styles.bannerText}>
            {roleName === 'Admin'
              ? 'Mode Admin: Menampilkan seluruh antrean persetujuan karyawan (Full Override).'
              : `Menampilkan pengajuan & absensi luar kantor dari bawahan langsung Anda.`}
          </Text>
        </View>

        {/* Filter Chips */}
        <View style={styles.filterRow}>
          {[
            { key: 'all', label: `Semua (${approvalList.length})` },
            { key: 'pengajuan', label: `Pengajuan (${approvalList.filter((x) => x.dataType === 'pengajuan').length})` },
            { key: 'absensi', label: `Absensi Selfie (${approvalList.filter((x) => x.dataType === 'absensi').length})` },
          ].map((f) => {
            const active = filterType === f.key;
            return (
              <Chip
                key={f.key}
                selected={active}
                onPress={() => setFilterType(f.key as any)}
                style={{
                  backgroundColor: active ? Palette.indigo : Palette.surface,
                  borderWidth: 1,
                  borderColor: active ? Palette.indigo : Palette.border,
                }}
                textStyle={{ color: active ? Palette.white : Palette.text, fontWeight: '600' }}
                selectedColor={Palette.white}
              >
                {f.label}
              </Chip>
            );
          })}
        </View>

        {isLoading ? (
          <ActivityIndicator size="large" color={Palette.indigo} style={{ marginTop: 40 }} />
        ) : filtered.length === 0 ? (
          <View style={styles.card}>
            <EmptyState
              icon="check-all"
              title="Antrean Approval Bersih"
              subtitle="Tidak ada pengajuan atau absensi luar kantor yang menunggu persetujuan."
            />
          </View>
        ) : (
          filtered.map((item) => {
            const attachmentUrl = resolveUploadUrl(item.file_lampiran);
            return (
              <View key={`${item.dataType}-${item.id}`} style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{item.karyawan_name.charAt(0).toUpperCase()}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.empName}>{item.karyawan_name}</Text>
                    <Text style={styles.empMeta}>
                      {`NIK ${String(item.karyawan_nik || '').replace(/-/g, '\u2011')}\u00A0•\u00A0${item.karyawan_role || ''}`}
                    </Text>
                  </View>
                  <StatusBadge label={item.info_utama} />
                </View>

                <View style={styles.detailBox}>
                  <Text style={styles.dateText}>
                    {item.dataType === 'absensi'
                      ? `Clock In: ${formatShortDate(item.tanggal)} pukul ${formatClockTime(item.tanggal)}`
                      : `Tanggal: ${formatShortDate(item.tanggal)}${
                          item.tanggal_selesai && item.tanggal_selesai !== item.tanggal
                            ? ` - ${formatShortDate(item.tanggal_selesai)}`
                            : ''
                        }`}
                  </Text>
                  <Text style={styles.detailText}>{item.info_detail}</Text>
                </View>

                <View style={styles.bottomBar}>
                  <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                    {attachmentUrl ? (
                      item.dataType === 'absensi' ? (
                        <Button
                          mode="outlined"
                          icon="image-outline"
                          compact
                          style={{ borderRadius: 8 }}
                          onPress={() => openPhotoPreview(attachmentUrl)}
                        >
                          Lihat Foto Selfie
                        </Button>
                      ) : (
                        <Button
                          mode="outlined"
                          icon="file-document-outline"
                          compact
                          style={{ borderRadius: 8 }}
                          onPress={() => Linking.openURL(attachmentUrl)}
                        >
                          Buka Lampiran
                        </Button>
                      )
                    ) : null}
                    {item.dataType === 'absensi' && item.info_detail.includes(',') ? (
                      <Button
                        mode="text"
                        icon="map-marker-outline"
                        compact
                        onPress={() => {
                          const coords = item.info_detail.replace('Koordinat:', '').trim().replace(/\s+/g, '');
                          Linking.openURL(`https://maps.google.com/?q=${coords}`);
                        }}
                      >
                        Buka Maps
                      </Button>
                    ) : null}
                  </View>

                  <View style={[styles.actionRow, !isWide && { width: '100%' }]}>
                    <Button
                      mode="outlined"
                      icon="close"
                      textColor={Palette.rose}
                      style={[styles.actionBtn, !isWide && { flex: 1 }, { borderColor: Palette.rose }]}
                      onPress={() => {
                        setRejectTarget(item);
                        setAlasanRejection('');
                      }}
                    >
                      Tolak
                    </Button>
                    <Button
                      mode="contained"
                      icon="check"
                      buttonColor={Palette.emerald}
                      style={[styles.actionBtn, !isWide && { flex: 1 }]}
                      onPress={() => setApproveTarget(item)}
                    >
                      Setujui
                    </Button>
                  </View>
                </View>
              </View>
            );
          })
        )}
      </View>

      <ConfirmDialog
        visible={!!approveTarget}
        title="Konfirmasi Persetujuan"
        message={`Setujui ${approveTarget?.info_utama} dari ${approveTarget?.karyawan_name}?`}
        confirmLabel="Ya, Setujui"
        loading={processing}
        onConfirm={processApprove}
        onCancel={() => setApproveTarget(null)}
      />

      <ProtectedModal
        visible={!!rejectTarget}
        title={`Tolak ${rejectTarget?.info_utama || ''}`}
        subtitle={`Karyawan: ${rejectTarget?.karyawan_name || ''}`}
        busy={processing}
        busyLabel="Mengirim penolakan..."
        maxWidth={460}
        onClose={() => setRejectTarget(null)}
        footer={
          <>
            <Button onPress={() => setRejectTarget(null)} disabled={processing}>
              Batal
            </Button>
            <Button
              mode="contained"
              buttonColor={Palette.rose}
              loading={processing}
              disabled={processing}
              onPress={processReject}
            >
              Tolak Sekarang
            </Button>
          </>
        }
      >
        <TextInput
          label="Alasan Penolakan"
          value={alasanRejection}
          onChangeText={setAlasanRejection}
          mode="outlined"
          multiline
          numberOfLines={3}
          disabled={processing}
          style={{ backgroundColor: Palette.white, marginBottom: 8 }}
        />
      </ProtectedModal>

      <ProtectedModal
        visible={!!previewPhotoUrl}
        title="Foto Verifikasi Absensi"
        maxWidth={540}
        maxHeight={460}
        onClose={() => {
          setPreviewPhotoUrl(null);
          setPhotoError(false);
          setPhotoLoading(false);
        }}
        footer={
          <>
            {previewPhotoUrl ? (
              <Button
                mode="outlined"
                icon="open-in-new"
                onPress={() => Linking.openURL(previewPhotoUrl)}
                style={{ borderRadius: 999 }}
              >
                Buka Asli
              </Button>
            ) : null}
            <Button
              mode="contained"
              buttonColor={Palette.indigo}
              style={{ borderRadius: 999 }}
              onPress={() => {
                setPreviewPhotoUrl(null);
                setPhotoError(false);
                setPhotoLoading(false);
              }}
            >
              Tutup
            </Button>
          </>
        }
      >
        <View style={styles.photoBox}>
          {photoLoading && !photoError ? (
            <View style={styles.photoOverlayState}>
              <ActivityIndicator size="large" color={Palette.indigo} />
              <Text style={styles.photoStateText}>Memuat foto selfie...</Text>
            </View>
          ) : null}
          {photoError ? (
            <View style={styles.photoOverlayState}>
              <MaterialCommunityIcons name="image-broken-variant" size={42} color={Palette.rose} />
              <Text style={styles.photoErrorTitle}>Foto tidak dapat dimuat</Text>
              <Text style={styles.photoStateText} numberOfLines={2}>
                Periksa koneksi ke server ({API_ROOT_URL}) atau klik "Buka Asli".
              </Text>
            </View>
          ) : null}
          {previewPhotoUrl && !photoError ? (
            <Image
              source={{ uri: previewPhotoUrl }}
              style={{ width: '100%', height: 360, borderRadius: 18 }}
              resizeMode="contain"
              onLoad={() => setPhotoLoading(false)}
              onError={() => {
                setPhotoLoading(false);
                setPhotoError(true);
              }}
            />
          ) : null}
        </View>
      </ProtectedModal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Palette.bg },
  scrollContent: { padding: 18, paddingBottom: 32 },
  maxWrap: { maxWidth: '100%', width: '100%', alignSelf: 'center', gap: 14 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Palette.primaryLight,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DEC5AD',
  },
  bannerText: { fontSize: 13, color: Palette.indigo, fontWeight: '600', flex: 1 },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  card: {
    backgroundColor: Palette.surface,
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: Palette.border,
    ...softCardShadow,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Palette.indigo,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: { color: Palette.white, fontWeight: '800', fontSize: 16 },
  empName: { fontSize: 15, fontWeight: '800', color: Palette.text },
  empMeta: { fontSize: 12, color: Palette.textMuted },
  detailBox: {
    marginTop: 12,
    backgroundColor: Palette.surfaceAlt,
    padding: 14,
    borderRadius: 16,
  },
  dateText: { fontSize: 13, fontWeight: '600', color: Palette.indigo, lineHeight: 20 },
  detailText: { fontSize: 13, color: Palette.text, marginTop: 4, lineHeight: 20 },
  bottomBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
  },
  actionRow: { flexDirection: 'row', gap: 10 },
  actionBtn: { borderRadius: 999, minWidth: 112 },
  modalCard: {
    backgroundColor: Palette.surface,
    margin: 20,
    padding: 20,
    borderRadius: 16,
    maxWidth: 460,
    alignSelf: 'center',
    width: '92%',
  },
  photoModal: {
    backgroundColor: Palette.surface,
    margin: 20,
    padding: 18,
    borderRadius: 16,
    maxWidth: 520,
    alignSelf: 'center',
    width: '92%',
  },
  photoBox: {
    width: '100%',
    minHeight: 300,
    borderRadius: 18,
    backgroundColor: Palette.surfaceAlt,
    borderWidth: 1,
    borderColor: Palette.border,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  photoOverlayState: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    gap: 8,
    zIndex: 2,
  },
  photoErrorTitle: { fontSize: 14, fontWeight: '800', color: Palette.rose },
  photoStateText: { fontSize: 12, color: Palette.textMuted, textAlign: 'center' },
  modalTitle: { fontSize: 17, fontWeight: '800', color: Palette.text },
  modalSub: { fontSize: 13, color: Palette.textMuted, marginTop: 2 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 16 },
});

export default ApprovalScreen;
