import React, { useState, useCallback, useEffect } from 'react';
import { View, StyleSheet, ScrollView, useWindowDimensions, Platform } from 'react-native';
import { Text, List, Button, ActivityIndicator, Divider, TextInput } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../../api/axiosConfig';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/ui/ToastContext';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { ProtectedModal } from '../../components/ui/ProtectedModal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Palette, formatShortDate, softCardShadow, heroShadow } from '../../theme/theme';

const hitungMasaKerja = (tanggalMasuk?: string): string => {
  if (!tanggalMasuk) return 'N/A';
  const tglMasukDate = new Date(tanggalMasuk);
  const hariIni = new Date();
  let tahun = hariIni.getFullYear() - tglMasukDate.getFullYear();
  let bulan = hariIni.getMonth() - tglMasukDate.getMonth();
  if (bulan < 0) {
    tahun -= 1;
    bulan += 12;
  }
  return `${Math.max(0, tahun)} Tahun, ${Math.max(0, bulan)} Bulan`;
};

const ProfileScreen = () => {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;
  const [profileData, setProfileData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [logoutConfirm, setLogoutConfirm] = useState(false);

  // Ganti Password
  const [pwdModalVisible, setPwdModalVisible] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);
  const [pwdError, setPwdError] = useState('');

  // Edit Kontak Mandiri & Export Data Pribadi (UU PDP)
  const [contactOpen, setContactOpen] = useState(false);
  const [editTelp, setEditTelp] = useState('');
  const [editDarurat, setEditDarurat] = useState('');
  const [editAlamat, setEditAlamat] = useState('');
  const [savingContact, setSavingContact] = useState(false);

  const openContactModal = () => {
    const src = profileData || user;
    setEditTelp(src?.no_telp || '');
    setEditDarurat(src?.no_telp_darurat || '');
    setEditAlamat(src?.alamat_domisi || '');
    setContactOpen(true);
  };

  const handleSaveContact = async () => {
    setSavingContact(true);
    try {
      await api.put('/auth/me-contact', {
        no_telp: editTelp.trim(),
        no_telp_darurat: editDarurat.trim(),
        alamat_domisi: editAlamat.trim(),
      });
      setContactOpen(false);
      showToast('Data kontak diperbarui.', 'success');
      fetchProfile();
    } catch {
      showToast('Gagal memperbarui data kontak.', 'error');
    } finally {
      setSavingContact(false);
    }
  };

  const handleExportMyData = async () => {
    try {
      const res = await api.get('/auth/export-my-data');
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `MyHRIS_DataPribadi_${(profileData || user)?.nik || 'user'}.json`;
        a.click();
        window.URL.revokeObjectURL(url);
      }
      showToast('Arsip data pribadi berhasil diekspor (UU PDP).', 'success');
    } catch {
      showToast('Gagal mengekspor data pribadi.', 'error');
    }
  };

  const handleOpenPwdModal = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPwdError('');
    setShowPwd(false);
    setPwdModalVisible(true);
  };

  const handleChangePassword = async () => {
    setPwdError('');
    if (!currentPassword || !newPassword || !confirmPassword) {
      setPwdError('Semua kolom password wajib diisi.');
      return;
    }
    if (newPassword.length < 6) {
      setPwdError('Password baru minimal 6 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdError('Konfirmasi password baru tidak cocok.');
      return;
    }
    setSavingPwd(true);
    try {
      await api.put('/auth/change-password', { currentPassword, newPassword });
      setPwdModalVisible(false);
      showToast('Password berhasil diperbarui!', 'success');
    } catch (e: any) {
      setPwdError(e.response?.data?.message || 'Gagal mengganti password.');
    } finally {
      setSavingPwd(false);
    }
  };

  const fetchProfile = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get('/auth/me');
      if (response.data.success) setProfileData(response.data.user);
    } catch (err) {
      console.error('Gagal refresh profil', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const data = profileData || user;
  if (loading && !data) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Palette.indigo} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
      <View style={styles.maxWrap}>
        {/* Profile Header Card */}
        <View style={styles.headerCard}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>{(data?.nama_lengkap || 'U').charAt(0).toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{data?.nama_lengkap || '-'}</Text>
            <Text style={styles.role}>{data?.jabatan || '-'} • {data?.department_name || 'Umum'}</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
              <StatusBadge label={`Role: ${data?.role_name || data?.role || '-'}`} tone="info" />
              <StatusBadge label={`NIK: ${data?.nik || '-'}`} tone="neutral" />
            </View>
          </View>
        </View>

        {/* Jenjang Pelaporan */}
        <View style={styles.hierarchyCard}>
          <MaterialCommunityIcons name="sitemap" size={20} color={Palette.indigo} />
          <View style={{ flex: 1 }}>
            <Text style={styles.hLabel}>Jenjang Persetujuan (Atasan Langsung)</Text>
            <Text style={styles.hVal}>{data?.atasan_name || 'Admin / HR Pusat'}</Text>
          </View>
        </View>

        {/* Detail Grid (2-col on Desktop) */}
        <View style={[styles.detailGrid, isWide && { flexDirection: 'row', alignItems: 'flex-start' }]}>
          <View style={[styles.sectionCard, isWide && { flex: 1 }]}>
            <Text style={styles.sectionTitle}>Data Kepegawaian</Text>
            <List.Item title="Email Perusahaan" description={data?.email || '-'} left={(p) => <List.Icon {...p} icon="email-outline" color={Palette.indigo} />} />
            <Divider />
            <List.Item title="Status Karyawan" description={`${data?.status_karyawan || '-'} • Masa Kerja: ${hitungMasaKerja(data?.tanggal_masuk_kerja)}`} left={(p) => <List.Icon {...p} icon="briefcase-outline" color={Palette.indigo} />} />
            <Divider />
            <List.Item title="Tanggal Masuk" description={formatShortDate(data?.tanggal_masuk_kerja)} left={(p) => <List.Icon {...p} icon="calendar-start" color={Palette.indigo} />} />
            <Divider />
            <List.Item title="Sisa Cuti Tahunan" description={`${data?.sisa_cuti ?? 0} Hari`} left={(p) => <List.Icon {...p} icon="calendar-check-outline" color={Palette.emerald} />} />
          </View>

          <View style={[styles.sectionCard, isWide && { flex: 1 }]}>
            <Text style={styles.sectionTitle}>Kontak, Pajak & Rekening</Text>
            <List.Item title="Nomor Telepon" description={data?.no_telp || '-'} left={(p) => <List.Icon {...p} icon="phone-outline" color={Palette.indigo} />} />
            <Divider />
            <List.Item title="Alamat Domisili" description={data?.alamat_domisi || '-'} left={(p) => <List.Icon {...p} icon="home-outline" color={Palette.indigo} />} />
            <Divider />
            <List.Item title="Status PTKP" description={`${data?.status_pernikahan || 'TK'}/${data?.jumlah_tanggungan ?? 0}`} left={(p) => <List.Icon {...p} icon="file-percent-outline" color={Palette.indigo} />} />
            <Divider />
            <List.Item
              title="Rekening Payroll"
              description={
                data?.nama_bank || data?.no_rekening
                  ? `${data?.nama_bank || '-'} • ${data?.no_rekening || '-'}`
                  : 'Belum diatur'
              }
              left={(p) => <List.Icon {...p} icon="bank-outline" color={Palette.emerald} />}
            />
          </View>
        </View>

        <View style={[styles.accountActions, isWide && { flexDirection: 'row', flexWrap: 'wrap' }]}>
          <Button
            mode="outlined"
            icon="account-edit-outline"
            style={[{ borderRadius: 999 }, isWide && { flex: 1 }]}
            contentStyle={{ height: 48 }}
            onPress={openContactModal}
          >
            Edit Kontak
          </Button>
          <Button
            mode="outlined"
            icon="download-outline"
            style={[{ borderRadius: 999 }, isWide && { flex: 1 }]}
            contentStyle={{ height: 48 }}
            onPress={handleExportMyData}
          >
            Export Data Saya
          </Button>
          <Button
            mode="contained"
            icon="lock-reset"
            buttonColor={Palette.indigo}
            style={[{ borderRadius: 999 }, isWide && { flex: 1 }]}
            contentStyle={{ height: 48 }}
            onPress={handleOpenPwdModal}
          >
            Ganti Password
          </Button>
          <Button
            mode="outlined"
            icon="logout"
            textColor={Palette.rose}
            style={[{ borderColor: Palette.rose, borderRadius: 999 }, isWide && { flex: 1 }]}
            contentStyle={{ height: 48 }}
            onPress={() => setLogoutConfirm(true)}
          >
            Keluar dari Akun
          </Button>
        </View>
      </View>

      <ProtectedModal
        visible={contactOpen}
        title="Edit Kontak Pribadi"
        busy={savingContact}
        busyLabel="Menyimpan data kontak..."
        maxWidth={440}
        onClose={() => setContactOpen(false)}
        footer={
          <>
            <Button disabled={savingContact} onPress={() => setContactOpen(false)}>Batal</Button>
            <Button mode="contained" buttonColor={Palette.indigo} loading={savingContact} disabled={savingContact} onPress={handleSaveContact}>
              Simpan
            </Button>
          </>
        }
      >
        <TextInput label="No. Telepon / WhatsApp" value={editTelp} onChangeText={setEditTelp} mode="outlined" disabled={savingContact} style={styles.pwdInput} />
        <TextInput label="Kontak Darurat" value={editDarurat} onChangeText={setEditDarurat} mode="outlined" disabled={savingContact} style={styles.pwdInput} />
        <TextInput label="Alamat Domisili" value={editAlamat} onChangeText={setEditAlamat} mode="outlined" multiline numberOfLines={3} disabled={savingContact} style={styles.pwdInput} />
      </ProtectedModal>

      <ProtectedModal
        visible={pwdModalVisible}
        title="Ganti Password Akun"
        subtitle="Gunakan minimal 6 karakter yang mudah diingat namun aman."
        busy={savingPwd}
        busyLabel="Memperbarui password akun..."
        maxWidth={440}
        onClose={() => setPwdModalVisible(false)}
        footer={
          <>
            <Button disabled={savingPwd} onPress={() => setPwdModalVisible(false)}>
              Batal
            </Button>
            <Button
              mode="contained"
              buttonColor={Palette.indigo}
              loading={savingPwd}
              disabled={savingPwd}
              onPress={handleChangePassword}
            >
              Simpan Password
            </Button>
          </>
        }
      >
        {pwdError ? (
          <View style={styles.pwdErrorBox}>
            <MaterialCommunityIcons name="alert-circle-outline" size={16} color={Palette.rose} />
            <Text style={styles.pwdErrorText}>{pwdError}</Text>
          </View>
        ) : null}
        <TextInput
          label="Password Lama"
          value={currentPassword}
          onChangeText={setCurrentPassword}
          mode="outlined"
          secureTextEntry={!showPwd}
          disabled={savingPwd}
          right={
            <TextInput.Icon
              icon={showPwd ? 'eye-off-outline' : 'eye-outline'}
              onPress={() => setShowPwd(!showPwd)}
            />
          }
          style={styles.pwdInput}
        />
        <TextInput
          label="Password Baru"
          value={newPassword}
          onChangeText={setNewPassword}
          mode="outlined"
          secureTextEntry={!showPwd}
          disabled={savingPwd}
          style={styles.pwdInput}
        />
        <TextInput
          label="Konfirmasi Password Baru"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          mode="outlined"
          secureTextEntry={!showPwd}
          disabled={savingPwd}
          style={styles.pwdInput}
        />
      </ProtectedModal>

      <ConfirmDialog
        visible={logoutConfirm}
        title="Konfirmasi Keluar"
        message="Apakah Anda yakin ingin keluar dari aplikasi MyHRIS?"
        confirmLabel="Ya, Keluar"
        destructive
        onConfirm={() => {
          setLogoutConfirm(false);
          logout();
        }}
        onCancel={() => setLogoutConfirm(false)}
      />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Palette.bg },
  container: { flex: 1, backgroundColor: Palette.bg },
  scrollContent: { padding: 18, paddingBottom: 32 },
  maxWrap: { maxWidth: '100%', width: '100%', alignSelf: 'center', gap: 14 },
  detailGrid: { gap: 14 },
  headerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    backgroundColor: Palette.navy,
    padding: 24,
    borderRadius: 28,
    ...heroShadow,
  },
  avatarCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: Palette.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: { fontSize: 28, fontWeight: '900', color: Palette.white },
  name: { fontSize: 20, fontWeight: '900', color: Palette.white },
  role: { fontSize: 13, color: Palette.onDarkMuted, marginTop: 2 },
  hierarchyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Palette.primaryLight,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#DEC5AD',
  },
  hLabel: { fontSize: 11, color: Palette.textMuted, fontWeight: '600' },
  hVal: { fontSize: 14, color: Palette.indigo, fontWeight: '800', marginTop: 1 },
  sectionCard: {
    backgroundColor: Palette.surface,
    borderRadius: 24,
    paddingHorizontal: 14,
    paddingVertical: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    ...softCardShadow,
  },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: Palette.text, paddingHorizontal: 8, marginBottom: 4 },
  accountActions: { gap: 10 },
  pwdInput: { backgroundColor: Palette.white, marginBottom: 10 },
  pwdErrorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Palette.roseLight,
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
  },
  pwdErrorText: { color: Palette.roseText, fontSize: 12, fontWeight: '600', flex: 1 },
});

export default ProfileScreen;
