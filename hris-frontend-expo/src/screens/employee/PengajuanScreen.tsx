import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  useWindowDimensions,
} from 'react-native';
import {
  Button,
  Text,
  ActivityIndicator,
  TextInput,
  Chip,
  SegmentedButtons,
  Divider,
} from 'react-native-paper';
import * as DocumentPicker from 'expo-document-picker';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../../api/axiosConfig';
import CustomRangeCalendar from '../../components/CustomRangeCalendar';
import CustomTimePicker from '../../components/CustomTimePicker';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/ui/ToastContext';
import { ProcessingOverlay } from '../../components/ui/ProcessingOverlay';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { EmptyState } from '../../components/ui/EmptyState';
import { Palette, formatShortDate, softCardShadow } from '../../theme/theme';

type RiwayatItem = {
  id: number;
  tipe_pengajuan: string;
  tanggal_mulai: string;
  tanggal_selesai: string;
  jam_mulai?: string;
  jam_selesai?: string;
  status_approval: 'Pending' | 'Approved' | 'Rejected';
  keterangan: string;
  alasan_rejection?: string;
  atasan_name?: string;
};

const CORE_TYPES = [
  { key: 'Cuti', label: 'Cuti', icon: 'beach' },
  { key: 'Izin Sakit', label: 'Sakit', icon: 'medical-bag' },
  { key: 'Izin Biasa', label: 'Izin', icon: 'account-clock-outline' },
  { key: 'Lembur', label: 'Lembur', icon: 'clock-fast' },
] as const;

const CUTI_KHUSUS_REASONS = [
  'Menikah (3 hari)',
  'Anak Menikah (2 hari)',
  'Istri Melahirkan (2 hari)',
  'Keluarga Inti Wafat (2 hari)',
  'Lainnya',
];

const WORKFLOW_HINTS: Record<string, string> = {
  Cuti: 'Cuti Tahunan memotong sisa cuti (Sabtu, Minggu & libur nasional otomatis dilewati). Jika ditolak/dibatalkan, kuota otomatis kembali.',
  'Cuti Khusus': 'Cuti Khusus (hak sesuai UU Ketenagakerjaan) TIDAK memotong kuota cuti tahunan. Lampiran bukti sangat disarankan.',
  'Izin Sakit': 'Tidak memotong cuti tahunan. Jika sakit ≥ 2 hari kerja, mohon lampirkan surat dokter.',
  'Izin Biasa': 'Izin keperluan pribadi / mendadak — tidak memotong cuti tahunan & tercatat sebagai izin resmi.',
  Lembur: 'Masukkan jam mulai & selesai. Setelah disetujui, upah lembur otomatis dihitung ke Payroll (tarif progresif PP 35/2021).',
};

const PengajuanScreen = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;

  const [mobileTab, setMobileTab] = useState<'form' | 'history'>('form');
  const [isLoading, setIsLoading] = useState(false);
  const [tipe, setTipe] = useState('Cuti');
  const [cutiSubtype, setCutiSubtype] = useState<'Tahunan' | 'Khusus'>('Tahunan');
  const [cutiKhususReason, setCutiKhususReason] = useState(CUTI_KHUSUS_REASONS[0]);
  const [tglMulai, setTglMulai] = useState<Date | null>(null);
  const [tglSelesai, setTglSelesai] = useState<Date | null>(null);
  const [jamMulai, setJamMulai] = useState<Date | null>(null);
  const [jamSelesai, setJamSelesai] = useState<Date | null>(null);
  const [keterangan, setKeterangan] = useState('');
  const [file, setFile] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('');

  const [isRangeCalendarVisible, setRangeCalendarVisible] = useState(false);
  const [isTimePickerVisible, setTimePickerVisibility] = useState(false);
  const [pickerMode, setPickerMode] = useState<'jamMulai' | 'jamSelesai'>('jamMulai');
  const [riwayatList, setRiwayatList] = useState<RiwayatItem[]>([]);
  const [isRiwayatLoading, setIsRiwayatLoading] = useState(true);
  const [cancelTarget, setCancelTarget] = useState<RiwayatItem | null>(null);
  const [canceling, setCanceling] = useState(false);

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCanceling(true);
    try {
      await api.delete(`/pengajuan/${cancelTarget.id}/cancel`);
      showToast('Pengajuan dibatalkan & kuota cuti dikembalikan.', 'info');
      setCancelTarget(null);
      fetchRiwayat(true);
    } catch (e: any) {
      showToast(e.response?.data?.message || 'Gagal membatalkan pengajuan.', 'error');
    } finally {
      setCanceling(false);
    }
  };
  const [liveSisaCuti, setLiveSisaCuti] = useState<number | null>(user?.sisa_cuti ?? null);
  const [liveAtasanName, setLiveAtasanName] = useState<string>(user?.atasan_name || 'Admin');
  const [approvers, setApprovers] = useState<{ id: number; nama_lengkap: string; role_name: string; department_name?: string }[]>([]);
  const [selectedApproverId, setSelectedApproverId] = useState<number | null>(user?.atasan_id || null);

  const fetchRiwayat = useCallback(async (silent = false) => {
    if (!silent) setIsRiwayatLoading(true);
    try {
      const [response, summaryRes, approverRes] = await Promise.all([
        api.get('/pengajuan/my-history'),
        api.get('/dashboard/summary').catch(() => null),
        api.get('/pengajuan/approvers').catch(() => null),
      ]);
      if (response.data.success) setRiwayatList(response.data.data);
      if (summaryRes?.data?.success && summaryRes.data.data) {
        if (summaryRes.data.data.sisaCuti !== undefined) setLiveSisaCuti(Number(summaryRes.data.data.sisaCuti));
        if (summaryRes.data.data.atasanName) setLiveAtasanName(summaryRes.data.data.atasanName);
      }
      if (approverRes?.data?.success && Array.isArray(approverRes.data.data)) {
        const list = approverRes.data.data;
        setApprovers(list);
        setSelectedApproverId((prev) => {
          if (prev && list.some((a: any) => a.id === prev)) return prev;
          if (user?.atasan_id && list.some((a: any) => a.id === user.atasan_id)) return user.atasan_id;
          return list[0]?.id || null;
        });
      }
    } catch (error) {
      console.error(error);
    } finally {
      if (!silent) setIsRiwayatLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRiwayat(false);
  }, [fetchRiwayat]);

  const resetFormFields = () => {
    setTglMulai(null);
    setTglSelesai(null);
    setJamMulai(null);
    setJamSelesai(null);
    setKeterangan('');
    setFile(null);
    setFileName('');
  };

  const handleTipeSelect = (t: string) => {
    setTipe(t);
    setCutiSubtype('Tahunan');
    resetFormFields();
  };

  // Effective DB type (combines 'Cuti' + sub-option into 'Cuti' / 'Cuti Khusus')
  const effectiveTipe = tipe === 'Cuti' && cutiSubtype === 'Khusus' ? 'Cuti Khusus' : tipe;

  const handleConfirmDate = (start: Date, end: Date) => {
    setTglMulai(start);
    setTglSelesai(end);
    setRangeCalendarVisible(false);
  };

  const handleConfirmTime = (selectedTime: Date) => {
    if (pickerMode === 'jamMulai') setJamMulai(selectedTime);
    else setJamSelesai(selectedTime);
    setTimePickerVisibility(false);
  };

  const handlePilihFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['image/*', 'application/pdf'],
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      setFileName(asset.name);
      const response = await fetch(asset.uri);
      const blob = await response.blob();
      const reader = new FileReader();
      reader.onloadend = () => setFile(reader.result as string);
      reader.readAsDataURL(blob);
    } catch {
      showToast('Gagal memilih lampiran.', 'error');
    }
  };

  const formatDatePayload = (date: Date) => {
    const d = new Date(date);
    return `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, '0')}-${d
      .getDate()
      .toString()
      .padStart(2, '0')}`;
  };

  const estimatedWorkdays = () => {
    if (!tglMulai || tipe === 'Lembur') return null;
    const end = tglSelesai || tglMulai;
    const cur = new Date(tglMulai);
    const last = new Date(end);
    cur.setHours(0, 0, 0, 0);
    last.setHours(0, 0, 0, 0);
    let count = 0;
    while (cur <= last) {
      const dow = cur.getDay();
      if (dow !== 0 && dow !== 6) count++;
      cur.setDate(cur.getDate() + 1);
    }
    return count;
  };

  const estimatedOvertimeHours = () => {
    if (tipe !== 'Lembur' || !jamMulai || !jamSelesai) return null;
    const minsStart = jamMulai.getHours() * 60 + jamMulai.getMinutes();
    const minsEnd = jamSelesai.getHours() * 60 + jamSelesai.getMinutes();
    let diff = minsEnd - minsStart;
    if (diff <= 0) diff += 24 * 60;
    return (diff / 60).toFixed(1);
  };

  const handleKirimPengajuan = async () => {
    if (!tglMulai) {
      showToast('Pilih tanggal pengajuan terlebih dahulu.', 'error');
      return;
    }
    if (!keterangan.trim()) {
      showToast('Alasan / keterangan pengajuan wajib diisi.', 'error');
      return;
    }
    if (tipe === 'Lembur' && (!jamMulai || !jamSelesai)) {
      showToast('Jam mulai dan jam selesai wajib diisi untuk Lembur.', 'error');
      return;
    }

    if (effectiveTipe === 'Izin Sakit' && (estimatedWorkdays() || 0) >= 2 && !file) {
      showToast('Sakit ≥ 2 hari kerja disarankan melampirkan surat dokter.', 'info');
    }

    const finalKeterangan =
      effectiveTipe === 'Cuti Khusus' && !keterangan.toLowerCase().includes(cutiKhususReason.split(' (')[0].toLowerCase())
        ? `[${cutiKhususReason}] ${keterangan.trim()}`
        : keterangan.trim();

    setIsLoading(true);
    try {
      await api.post('/pengajuan', {
        tipe_pengajuan: effectiveTipe,
        tanggal_mulai: formatDatePayload(tglMulai),
        tanggal_selesai: formatDatePayload(tglSelesai || tglMulai),
        jam_mulai: jamMulai ? jamMulai.toTimeString().slice(0, 8) : null,
        jam_selesai: jamSelesai ? jamSelesai.toTimeString().slice(0, 8) : null,
        keterangan: finalKeterangan,
        file_lampiran: file,
        atasan_id: selectedApproverId,
      });
      showToast('Pengajuan berhasil dikirim ke atasan Anda.', 'success');
      resetFormFields();
      fetchRiwayat(true);
      if (!isWide) setMobileTab('history');
    } catch (error: any) {
      showToast(error.response?.data?.message || 'Gagal mengirim pengajuan.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const formCard = (
    <View style={styles.card}>
      <View style={styles.quotaBanner}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <MaterialCommunityIcons name="calendar-account" size={20} color={Palette.indigo} />
          <Text style={styles.quotaText}>
            Sisa Cuti Tahunan: {liveSisaCuti !== null ? `${liveSisaCuti} hari` : '- hari'}
          </Text>
        </View>
        <Text style={styles.atasanHint}>Approval: {liveAtasanName}</Text>
      </View>

      <Text style={styles.label}>Jenis Pengajuan (4 Tipe Core)</Text>
      <View style={styles.chipWrap}>
        {CORE_TYPES.map((item) => {
          const active = tipe === item.key;
          return (
            <Chip
              key={item.key}
              icon={item.icon}
              disabled={isLoading}
              selected={active}
              onPress={() => handleTipeSelect(item.key)}
              style={{
                backgroundColor: active ? Palette.indigo : Palette.surfaceAlt,
                borderWidth: 1,
                borderColor: active ? Palette.indigo : Palette.border,
              }}
              textStyle={{ color: active ? Palette.white : Palette.text, fontWeight: '700' }}
              selectedColor={Palette.white}
            >
              {item.label}
            </Chip>
          );
        })}
      </View>

      {/* Sub-pilihan khusus saat memilih Cuti */}
      {tipe === 'Cuti' && (
        <View style={{ marginTop: 12, gap: 8 }}>
          <View style={styles.chipWrap}>
            {(['Tahunan', 'Khusus'] as const).map((sub) => {
              const active = cutiSubtype === sub;
              return (
                <Chip
                  key={sub}
                  compact
                  disabled={isLoading}
                  selected={active}
                  onPress={() => setCutiSubtype(sub)}
                  style={{
                    backgroundColor: active ? Palette.primary : Palette.surface,
                    borderWidth: 1,
                    borderColor: active ? Palette.primary : Palette.border,
                  }}
                  textStyle={{ color: active ? Palette.white : Palette.text, fontSize: 12, fontWeight: '700' }}
                  selectedColor={Palette.white}
                >
                  {sub === 'Tahunan' ? 'Cuti Tahunan (Potong Kuota)' : 'Cuti Khusus (Bebas Kuota)'}
                </Chip>
              );
            })}
          </View>
          {cutiSubtype === 'Khusus' && (
            <View style={styles.chipWrap}>
              {CUTI_KHUSUS_REASONS.map((rs) => {
                const active = cutiKhususReason === rs;
                return (
                  <Chip
                    key={rs}
                    compact
                    disabled={isLoading}
                    selected={active}
                    onPress={() => setCutiKhususReason(rs)}
                    style={{
                      backgroundColor: active ? Palette.primaryLight : Palette.surfaceAlt,
                      borderWidth: 1,
                      borderColor: active ? Palette.primary : Palette.border,
                    }}
                    textStyle={{ color: active ? Palette.indigo : Palette.textMuted, fontSize: 11.5, fontWeight: '600' }}
                  >
                    {rs}
                  </Chip>
                );
              })}
            </View>
          )}
        </View>
      )}

      {/* Panduan alur ringkas sesuai tipe aktif + info alur WFH */}
      <View style={styles.flowHintBox}>
        <MaterialCommunityIcons name="information-outline" size={16} color={Palette.indigo} />
        <Text style={styles.flowHintText}>{WORKFLOW_HINTS[effectiveTipe]}</Text>
      </View>

      <View style={styles.wfhNoteBox}>
        <MaterialCommunityIcons name="home-account" size={16} color={Palette.amberText} />
        <Text style={styles.wfhNoteText}>
          WFH / Kerja Luar Kantor? Tidak perlu diajukan di sini — langsung lakukan Clock In di menu Absensi (pilih Work From Home + selfie).
        </Text>
      </View>

      {approvers.length > 0 && (
        <View style={{ marginTop: 14 }}>
          <Text style={styles.label}>Kirim Approval Ke (Manager / Direktur)</Text>
          <View style={styles.chipWrap}>
            {approvers.map((ap) => {
              const active = selectedApproverId === ap.id;
              return (
                <Chip
                  key={ap.id}
                  disabled={isLoading}
                  selected={active}
                  onPress={() => setSelectedApproverId(ap.id)}
                  style={{
                    backgroundColor: active ? Palette.emerald : Palette.surfaceAlt,
                    borderWidth: 1,
                    borderColor: active ? Palette.emerald : Palette.border,
                  }}
                  textStyle={{ color: active ? Palette.white : Palette.text, fontWeight: '600', fontSize: 12 }}
                  selectedColor={Palette.white}
                >
                  {`${ap.nama_lengkap} (${ap.role_name})`}
                </Chip>
              );
            })}
          </View>
        </View>
      )}

      <Divider style={{ marginVertical: 14 }} />

      {tipe !== 'Lembur' ? (
        <View style={{ gap: 8 }}>
          <Button
            icon="calendar-range"
            mode="outlined"
            disabled={isLoading}
            onPress={() => setRangeCalendarVisible(true)}
            style={styles.outlineBtn}
            textColor={Palette.indigo}
          >
            {tglMulai && tglSelesai
              ? `${tglMulai.toLocaleDateString('id-ID')} - ${tglSelesai.toLocaleDateString('id-ID')}`
              : 'Pilih Rentang Tanggal'}
          </Button>
          {estimatedWorkdays() !== null ? (
            <View style={styles.otPreview}>
              <MaterialCommunityIcons name="calendar-clock" size={18} color={Palette.emerald} />
              <Text style={styles.otPreviewText}>
                {effectiveTipe === 'Cuti'
                  ? `Estimasi ${estimatedWorkdays()} hari kerja memotong kuota (Sabtu, Minggu & libur nasional dilewati).`
                  : effectiveTipe === 'Cuti Khusus'
                  ? `Durasi ${estimatedWorkdays()} hari kerja — TIDAK memotong kuota cuti tahunan.`
                  : `Durasi pengajuan: ${estimatedWorkdays()} hari kerja (Sabtu & Minggu tidak dihitung).`}
              </Text>
            </View>
          ) : null}
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          <Button
            icon="calendar"
            mode="outlined"
            onPress={() => setRangeCalendarVisible(true)}
            style={styles.outlineBtn}
            textColor={Palette.indigo}
          >
            {tglMulai ? `Tanggal Lembur: ${tglMulai.toLocaleDateString('id-ID')}` : 'Pilih Tanggal Lembur'}
          </Button>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Button
              mode="outlined"
              icon="clock-start"
              onPress={() => {
                setPickerMode('jamMulai');
                setTimePickerVisibility(true);
              }}
              style={[styles.outlineBtn, { flex: 1 }]}
              textColor={Palette.indigo}
            >
              {jamMulai ? jamMulai.toTimeString().slice(0, 5) : 'Jam Mulai'}
            </Button>
            <Text style={{ color: Palette.textMuted, fontWeight: '700' }}>s/d</Text>
            <Button
              mode="outlined"
              icon="clock-end"
              onPress={() => {
                setPickerMode('jamSelesai');
                setTimePickerVisibility(true);
              }}
              style={[styles.outlineBtn, { flex: 1 }]}
              textColor={Palette.indigo}
            >
              {jamSelesai ? jamSelesai.toTimeString().slice(0, 5) : 'Jam Selesai'}
            </Button>
          </View>
          {estimatedOvertimeHours() ? (
            <View style={styles.otPreview}>
              <MaterialCommunityIcons name="clock-check-outline" size={18} color={Palette.emerald} />
              <Text style={styles.otPreviewText}>
                Estimasi {estimatedOvertimeHours()} jam lembur — otomatis dihitung ke Payroll setelah disetujui.
              </Text>
            </View>
          ) : null}
        </View>
      )}

      <TextInput
        label="Keterangan / Alasan"
        value={keterangan}
        onChangeText={setKeterangan}
        mode="outlined"
        multiline
        numberOfLines={3}
        disabled={isLoading}
        style={[styles.input, { marginTop: 12 }]}
        outlineColor={Palette.border}
        activeOutlineColor={Palette.indigo}
      />

      {['Izin Sakit', 'Cuti Khusus', 'Izin Biasa'].includes(effectiveTipe) && (
        <Button
          icon="paperclip"
          mode="outlined"
          disabled={isLoading}
          onPress={handlePilihFile}
          style={[styles.outlineBtn, { marginBottom: 12 }]}
          textColor={Palette.text}
        >
          {file ? fileName || 'Lampiran Terpilih' : `Lampirkan Dokumen (${effectiveTipe === 'Izin Sakit' ? 'Surat Dokter' : 'Opsional'})`}
        </Button>
      )}

      <Button
        mode="contained"
        icon="send"
        onPress={handleKirimPengajuan}
        loading={isLoading}
        disabled={isLoading}
        buttonColor={Palette.indigo}
        contentStyle={{ height: 48 }}
        style={{ borderRadius: 999, marginTop: 4 }}
      >
        Kirim Pengajuan
      </Button>
    </View>
  );

  const historyCard = (
    <View style={styles.card}>
      <Text style={styles.sectionTitle}>Riwayat Pengajuan ({riwayatList.length})</Text>
      {isRiwayatLoading ? (
        <ActivityIndicator size="large" color={Palette.indigo} style={{ marginVertical: 24 }} />
      ) : riwayatList.length === 0 ? (
        <EmptyState
          icon="file-document-outline"
          title="Belum ada pengajuan"
          subtitle="Semua pengajuan cuti, izin, WFH, atau lembur Anda akan muncul di sini."
        />
      ) : (
        riwayatList.map((item) => (
          <View key={item.id} style={styles.historyItem}>
            <View style={styles.historyTop}>
              <Text style={styles.historyType}>{item.tipe_pengajuan}</Text>
              <StatusBadge label={item.status_approval} />
            </View>
            <Text style={styles.historyDate}>
              {formatShortDate(item.tanggal_mulai)}
              {item.tanggal_selesai && item.tanggal_selesai !== item.tanggal_mulai
                ? ` - ${formatShortDate(item.tanggal_selesai)}`
                : ''}
              {item.jam_mulai && item.jam_selesai ? ` (${item.jam_mulai.slice(0, 5)} - ${item.jam_selesai.slice(0, 5)})` : ''}
            </Text>
            <Text style={styles.historyNote}>{item.keterangan}</Text>
            <Text style={styles.historyAtasan}>Approver: {item.atasan_name || 'Admin'}</Text>
            {item.status_approval === 'Pending' && (
              <Button
                mode="text"
                compact
                icon="close-circle-outline"
                textColor={Palette.rose}
                style={{ alignSelf: 'flex-start', marginTop: 4 }}
                onPress={() => setCancelTarget(item)}
              >
                Batalkan Pengajuan
              </Button>
            )}
            {item.status_approval === 'Rejected' && item.alasan_rejection ? (
              <View style={styles.rejectBox}>
                <Text style={styles.rejectText}>Alasan Ditolak: {item.alasan_rejection}</Text>
              </View>
            ) : null}
          </View>
        ))
      )}
    </View>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: Palette.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.maxWrap}>
          {!isWide && (
            <SegmentedButtons
              value={mobileTab}
              onValueChange={(v) => setMobileTab(v as 'form' | 'history')}
              buttons={[
                { value: 'form', label: 'Buat Pengajuan', icon: 'plus-circle-outline' },
                { value: 'history', label: `Riwayat (${riwayatList.length})`, icon: 'history' },
              ]}
              style={{ marginBottom: 14 }}
            />
          )}

          {isWide ? (
            <View style={{ flexDirection: 'row', gap: 18, alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>{formCard}</View>
              <View style={{ flex: 1.1 }}>{historyCard}</View>
            </View>
          ) : mobileTab === 'form' ? (
            formCard
          ) : (
            historyCard
          )}
        </View>
      </ScrollView>

      <CustomRangeCalendar
        visible={isRangeCalendarVisible}
        onDismiss={() => setRangeCalendarVisible(false)}
        onConfirm={handleConfirmDate}
      />
      <CustomTimePicker
        visible={isTimePickerVisible}
        onDismiss={() => setTimePickerVisibility(false)}
        onConfirm={handleConfirmTime}
        title="Pilih Jam"
      />
      <ProcessingOverlay
        visible={isLoading}
        label="Mengirim pengajuan ke atasan..."
      />
      <ConfirmDialog
        visible={!!cancelTarget}
        title="Batalkan Pengajuan"
        message={`Batalkan pengajuan ${cancelTarget?.tipe_pengajuan}? Jika cuti, kuota hari kerja akan otomatis dikembalikan.`}
        confirmLabel="Ya, Batalkan"
        destructive
        loading={canceling}
        onConfirm={handleConfirmCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  scrollContent: { padding: 18, paddingBottom: 32 },
  maxWrap: { maxWidth: '100%', width: '100%', alignSelf: 'center' },
  card: {
    backgroundColor: Palette.surface,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: Palette.border,
    ...softCardShadow,
  },
  quotaBanner: {
    backgroundColor: Palette.primaryLight,
    padding: 14,
    borderRadius: 18,
    marginBottom: 14,
  },
  quotaText: { fontSize: 13, fontWeight: '800', color: Palette.indigo },
  atasanHint: { fontSize: 11, color: Palette.textMuted, marginTop: 4 },
  label: { fontSize: 13, fontWeight: '700', color: Palette.text, marginBottom: 8 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  outlineBtn: { borderRadius: 999, borderColor: Palette.border },
  input: { backgroundColor: Palette.white, marginBottom: 12 },
  otPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Palette.emeraldLight,
    padding: 12,
    borderRadius: 16,
  },
  otPreviewText: { fontSize: 12, color: Palette.sageText, fontWeight: '600', flex: 1 },
  flowHintBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: Palette.surfaceAlt,
    padding: 11,
    borderRadius: 14,
    marginTop: 12,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  flowHintText: { fontSize: 12, color: Palette.text, lineHeight: 17, flex: 1 },
  wfhNoteBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: Palette.amberLight,
    padding: 10,
    borderRadius: 14,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#F0CFA0',
  },
  wfhNoteText: { fontSize: 11.5, color: Palette.amberText, lineHeight: 16, flex: 1, fontWeight: '600' },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: Palette.text, marginBottom: 12 },
  historyItem: {
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
  },
  historyTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  historyType: { fontSize: 15, fontWeight: '800', color: Palette.text },
  historyDate: { fontSize: 12, color: Palette.indigo, fontWeight: '600', marginTop: 4 },
  historyNote: { fontSize: 13, color: Palette.textMuted, marginTop: 4 },
  historyAtasan: { fontSize: 11, color: Palette.textSubtle, marginTop: 4 },
  rejectBox: {
    marginTop: 8,
    backgroundColor: Palette.roseLight,
    padding: 8,
    borderRadius: 8,
  },
  rejectText: { fontSize: 12, color: Palette.roseText, fontWeight: '600' },
});

export default PengajuanScreen;
