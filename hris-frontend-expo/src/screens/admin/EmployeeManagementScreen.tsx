import React, { useState, useEffect, useCallback } from 'react';
import { View, StyleSheet, ScrollView, RefreshControl, TouchableOpacity, useWindowDimensions } from 'react-native';
import {
  Text,
  ActivityIndicator,
  FAB,
  Searchbar,
  TextInput,
  Button,
  Menu,
  IconButton,
  Chip,
} from 'react-native-paper';
import DateTimePickerModal from 'react-native-modal-datetime-picker';
import api from '../../api/axiosConfig';
import { UserSummary } from '../../types';
import { useToast } from '../../components/ui/ToastContext';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { ProtectedModal } from '../../components/ui/ProtectedModal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { EmptyState } from '../../components/ui/EmptyState';
import { Palette, formatRupiah, formatShortDate, softCardShadow } from '../../theme/theme';

type Role = { id: number; name: string; permissions?: string[] };
type Department = { id: number; name: string };

const EmployeeManagementScreen = () => {
  const { showToast } = useToast();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 900;

  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [allUsersRef, setAllUsersRef] = useState<UserSummary[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('Semua');
  const [deptFilter, setDeptFilter] = useState<string>('Semua');

  // Detail & Delete
  const [detailUser, setDetailUser] = useState<any>(null);
  const [deleteTarget, setDeleteTarget] = useState<UserSummary | null>(null);
  const [saving, setSaving] = useState(false);

  // Bulk 1-Parent Approver Modal
  const [bulkModalVisible, setBulkModalVisible] = useState(false);
  const [bulkApprover, setBulkApprover] = useState<UserSummary | null>(null);

  // 3-Step Wizard State
  const [wizardVisible, setWizardVisible] = useState(false);
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3>(1);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingUserId, setEditingUserId] = useState<number | null>(null);

  // Step 1: Akun & Jenjang
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [namaLengkap, setNamaLengkap] = useState('');
  const [nik, setNik] = useState('');
  const [jabatan, setJabatan] = useState('');
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [selectedDept, setSelectedDept] = useState<Department | null>(null);
  const [selectedAtasan, setSelectedAtasan] = useState<UserSummary | null>(null);

  // Step 2: Pribadi & Kontak
  const [tempatLahir, setTempatLahir] = useState('');
  const [tglLahir, setTglLahir] = useState<Date | null>(new Date(1998, 0, 1));
  const [jenisKelamin, setJenisKelamin] = useState('Laki-laki');
  const [agama, setAgama] = useState('Islam');
  const [pendidikan, setPendidikan] = useState('S1');
  const [noKtp, setNoKtp] = useState('');
  const [noTelp, setNoTelp] = useState('');
  const [alamatDomisili, setAlamatDomisili] = useState('');

  // Step 3: Kontrak, PTKP & Bank
  const [statusKaryawan, setStatusKaryawan] = useState('Tetap');
  const [tglMasuk, setTglMasuk] = useState<Date | null>(new Date());
  const [akhirKontrak, setAkhirKontrak] = useState<Date | null>(null);
  const [statusPernikahan, setStatusPernikahan] = useState('TK');
  const [jumlahTanggungan, setJumlahTanggungan] = useState('0');
  const [statusJp, setStatusJp] = useState('Tidak');
  const [sisaCuti, setSisaCuti] = useState('12');
  const [namaBank, setNamaBank] = useState('BCA');
  const [noRekening, setNoRekening] = useState('');

  // Menus & DatePicker
  const [deptMenu, setDeptMenu] = useState(false);
  const [atasanMenu, setAtasanMenu] = useState(false);
  const [datePickerVisible, setDatePickerVisible] = useState(false);
  const [dateFieldType, setDateFieldType] = useState<'lahir' | 'masuk' | 'akhir'>('lahir');

  const fetchData = useCallback(async (silent = false) => {
    if (!silent) setIsLoading(true);
    try {
      const [uRes, dRes, rRes] = await Promise.all([
        api.get('/users'),
        api.get('/departments'),
        api.get('/roles').catch(() => ({ data: { success: false, data: [] } })),
      ]);
      if (uRes.data.success) {
        setAllUsersRef(uRes.data.data);
        setUsers(uRes.data.data.filter((u: any) => u.role_name !== 'Admin'));
      }
      if (dRes.data.success) setDepartments(dRes.data.data);
      if (rRes.data.success) {
        const assignable = (rRes.data.data || []).filter((r: Role) => r.name !== 'Admin');
        setRoles(assignable);
      }
    } catch {
      showToast('Gagal memuat daftar karyawan.', 'error');
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Hanya Manager, Direktur, atau role RBAC berizin approvals.view (tidak termasuk Admin & Officer)
  const isApproverEligible = (u: UserSummary) => {
    if ((u as any).is_active === 0) return false;
    if (u.role_name === 'Admin' || u.role_name === 'Officer') return false;
    if (u.role_name === 'Manager' || u.role_name === 'Direktur') return true;
    const roleDef = roles.find((r) => r.name === u.role_name);
    return Array.isArray(roleDef?.permissions) && roleDef.permissions.includes('approvals.view');
  };

  const getFilteredAtasan = () => {
    return allUsersRef.filter((u) => isApproverEligible(u) && (!isEditMode || u.id !== editingUserId));
  };

  const handleBulkSetApprover = async () => {
    if (!bulkApprover) {
      showToast('Pilih parent approver terlebih dahulu.', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await api.post('/users/bulk-approver', { atasan_id: bulkApprover.id });
      showToast(res.data?.message || 'Parent approver diperbarui.', 'success');
      setBulkModalVisible(false);
      fetchData(true);
    } catch (e: any) {
      showToast(e.response?.data?.message || 'Gagal memperbarui parent approver.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const resetForm = () => {
    setWizardStep(1);
    setEmail('');
    setPassword('');
    setNamaLengkap('');
    setNik('');
    setJabatan('');
    setSelectedRole(roles[0] || null);
    setSelectedDept(departments[0] || null);
    setSelectedAtasan(null);
    setTempatLahir('');
    setTglLahir(new Date(1998, 0, 1));
    setJenisKelamin('Laki-laki');
    setAgama('Islam');
    setPendidikan('S1');
    setNoKtp('');
    setNoTelp('');
    setAlamatDomisili('');
    setStatusKaryawan('Tetap');
    setTglMasuk(new Date());
    setAkhirKontrak(null);
    setStatusPernikahan('TK');
    setJumlahTanggungan('0');
    setStatusJp('Tidak');
    setSisaCuti('12');
    setNamaBank('BCA');
    setNoRekening('');
  };

  const openAddWizard = () => {
    setIsEditMode(false);
    setEditingUserId(null);
    resetForm();
    setWizardVisible(true);
  };

  const openEditWizard = async (userId: number) => {
    try {
      const res = await api.get(`/users/${userId}`);
      if (!res.data.success) return;
      const u = res.data.data;
      setIsEditMode(true);
      setEditingUserId(u.id);
      setWizardStep(1);
      setEmail(u.email || '');
      setPassword('');
      setNamaLengkap(u.nama_lengkap || '');
      setNik(u.nik || '');
      setJabatan(u.jabatan || '');
      setSelectedRole(roles.find((r) => r.name === u.role_name) || roles[0] || null);
      setSelectedDept(departments.find((d) => d.id === u.department_id) || null);
      setSelectedAtasan(allUsersRef.find((a) => a.id === u.atasan_id) || null);
      setTempatLahir(u.tempat_lahir || '');
      setTglLahir(u.tanggal_lahir ? new Date(u.tanggal_lahir) : new Date(1998, 0, 1));
      setJenisKelamin(u.jenis_kelamin || 'Laki-laki');
      setAgama(u.agama || 'Islam');
      setPendidikan(u.pendidikan || 'S1');
      setNoKtp(u.no_ktp || '');
      setNoTelp(u.no_telp || '');
      setAlamatDomisili(u.alamat_domisi || '');
      setStatusKaryawan(u.status_karyawan || 'Tetap');
      setTglMasuk(u.tanggal_masuk_kerja ? new Date(u.tanggal_masuk_kerja) : new Date());
      setAkhirKontrak(u.akhir_kontrak ? new Date(u.akhir_kontrak) : null);
      setStatusPernikahan(u.status_pernikahan || 'TK');
      setJumlahTanggungan(String(u.jumlah_tanggungan ?? 0));
      setStatusJp(u.status_jp || 'Tidak');
      setSisaCuti(String(u.sisa_cuti ?? 12));
      setNamaBank(u.nama_bank || '');
      setNoRekening(u.no_rekening || '');
      setDetailUser(null);
      setWizardVisible(true);
    } catch {
      showToast('Gagal mengambil detail karyawan.', 'error');
    }
  };

  const openDetailModal = async (userId: number) => {
    try {
      const res = await api.get(`/users/${userId}`);
      if (res.data.success) setDetailUser(res.data.data);
    } catch {
      showToast('Gagal memuat detail.', 'error');
    }
  };

  const formatDateSql = (d: Date | null) => (d ? d.toISOString().split('T')[0] : null);

  const handleSaveEmployee = async () => {
    if (!email.trim() || !namaLengkap.trim() || !nik.trim() || !jabatan.trim() || !selectedRole) {
      showToast('Lengkapi Email, Nama, NIK, Jabatan, & Role di Langkah 1.', 'error');
      setWizardStep(1);
      return;
    }
    if (!isEditMode && !password) {
      showToast('Password wajib diisi untuk karyawan baru.', 'error');
      setWizardStep(1);
      return;
    }

    setSaving(true);
    const payload: any = {
      email: email.trim(),
      nama_lengkap: namaLengkap.trim(),
      nik: nik.trim(),
      jabatan: jabatan.trim(),
      role_id: selectedRole.id,
      department_id: selectedDept?.id || null,
      atasan_id: selectedAtasan?.id || null,
      tempat_lahir: tempatLahir,
      tanggal_lahir: formatDateSql(tglLahir),
      jenis_kelamin: jenisKelamin,
      agama,
      pendidikan,
      no_ktp: noKtp,
      no_telp: noTelp,
      alamat_domisi: alamatDomisili,
      status_karyawan: statusKaryawan,
      tanggal_masuk_kerja: formatDateSql(tglMasuk),
      akhir_kontrak: statusKaryawan === 'Kontrak' ? formatDateSql(akhirKontrak) : null,
      status_pernikahan: statusPernikahan,
      jumlah_tanggungan: parseInt(jumlahTanggungan, 10) || 0,
      status_jp: statusJp,
      sisa_cuti: parseInt(sisaCuti, 10) || 12,
      nama_bank: namaBank,
      no_rekening: noRekening,
    };
    if (password) payload.password = password;

    try {
      if (isEditMode && editingUserId) {
        await api.put(`/users/${editingUserId}`, payload);
        showToast('Data karyawan diperbarui.', 'success');
      } else {
        await api.post('/users', payload);
        showToast('Karyawan baru berhasil ditambahkan.', 'success');
      }
      setWizardVisible(false);
      fetchData(true);
    } catch (e: any) {
      showToast(e.response?.data?.message || 'Gagal menyimpan data karyawan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (target: any) => {
    const nextActive = target.is_active === 0;
    setSaving(true);
    try {
      await api.patch(`/users/${target.id}/status`, {
        is_active: nextActive,
        resign_reason: nextActive ? null : 'Dinonaktifkan oleh Admin HR',
      });
      showToast(
        nextActive
          ? `${target.nama_lengkap} diaktifkan kembali.`
          : `${target.nama_lengkap} ditandai nonaktif / resign (histori aman tersimpan).`,
        'info'
      );
      setDetailUser(null);
      fetchData(true);
    } catch (e: any) {
      showToast(e.response?.data?.message || 'Gagal mengubah status karyawan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await api.delete(`/users/${deleteTarget.id}`);
      showToast(`${deleteTarget.nama_lengkap} telah dihapus.`, 'info');
      setDeleteTarget(null);
      setDetailUser(null);
      fetchData(true);
    } catch (e: any) {
      showToast(e.response?.data?.message || 'Gagal menghapus karyawan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const filtered = users.filter((u) => {
    const q = searchQuery.toLowerCase();
    const matchText =
      u.nama_lengkap.toLowerCase().includes(q) ||
      u.nik.toLowerCase().includes(q) ||
      (u.jabatan || '').toLowerCase().includes(q);
    const matchRole = roleFilter === 'Semua' || u.role_name === roleFilter;
    const matchDept = deptFilter === 'Semua' || (u.department_name || 'Umum') === deptFilter;
    return matchText && matchRole && matchDept;
  });

  return (
    <View style={{ flex: 1, backgroundColor: Palette.bg }}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchData(true);
            }}
            colors={[Palette.indigo]}
          />
        }
      >
        <View style={styles.maxWrap}>
          <View style={styles.searchRow}>
            <Searchbar
              placeholder="Cari nama, NIK, atau jabatan..."
              value={searchQuery}
              onChangeText={setSearchQuery}
              style={[styles.searchBar, { flex: 1 }]}
            />
            {isDesktop && (
              <Button
                mode="outlined"
                icon="account-switch-outline"
                contentStyle={{ height: 48 }}
                style={{ borderRadius: 999 }}
                onPress={() => {
                  setBulkApprover(null);
                  setBulkModalVisible(true);
                }}
              >
                Atur 1 Parent
              </Button>
            )}
            {isDesktop && (
              <Button
                mode="contained"
                icon="plus"
                buttonColor={Palette.indigo}
                contentStyle={{ height: 48 }}
                style={{ borderRadius: 999 }}
                onPress={openAddWizard}
              >
                Tambah Karyawan
              </Button>
            )}
          </View>
          {!isDesktop && (
            <Button
              mode="outlined"
              icon="account-switch-outline"
              compact
              style={{ borderRadius: 999, alignSelf: 'flex-start' }}
              onPress={() => {
                setBulkApprover(null);
                setBulkModalVisible(true);
              }}
            >
              Atur 1 Parent Atasan
            </Button>
          )}

          {/* Filter Role & Departemen */}
          <View style={styles.filterBar}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              {['Semua', ...roles.map((r) => r.name)].map((rf) => {
                const active = roleFilter === rf;
                return (
                  <Chip
                    key={rf}
                    compact
                    selected={active}
                    onPress={() => setRoleFilter(rf)}
                    style={{
                      backgroundColor: active ? Palette.indigo : Palette.surface,
                      borderWidth: 1,
                      borderColor: active ? Palette.indigo : Palette.border,
                    }}
                    textStyle={{ color: active ? Palette.white : Palette.text, fontSize: 12, fontWeight: '600' }}
                    selectedColor={Palette.white}
                  >
                    {rf}
                  </Chip>
                );
              })}
            </View>
            {departments.length > 0 && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {['Semua', ...departments.map((d) => d.name)].map((df) => {
                  const active = deptFilter === df;
                  return (
                    <Chip
                      key={df}
                      compact
                      selected={active}
                      onPress={() => setDeptFilter(df)}
                      style={{
                        backgroundColor: active ? Palette.emerald : Palette.surfaceAlt,
                        borderWidth: 1,
                        borderColor: active ? Palette.emerald : Palette.border,
                      }}
                      textStyle={{ color: active ? Palette.white : Palette.textMuted, fontSize: 12, fontWeight: '600' }}
                      selectedColor={Palette.white}
                    >
                      {df === 'Semua' ? 'Semua Dept' : df}
                    </Chip>
                  );
                })}
              </View>
            )}
          </View>

          {isLoading ? (
            <ActivityIndicator size="large" color={Palette.indigo} style={{ marginTop: 40 }} />
          ) : filtered.length === 0 ? (
            <View style={styles.card}>
              <EmptyState
                icon="account-search-outline"
                title="Tidak ada karyawan ditemukan"
                subtitle="Coba ubah kata kunci pencarian atau tambah karyawan baru."
                actionLabel="Tambah Karyawan"
                onAction={openAddWizard}
              />
            </View>
          ) : (
            filtered.map((item) => {
              const avatarBg =
                item.role_name === 'Direktur'
                  ? Palette.navy
                  : item.role_name === 'Manager'
                  ? Palette.indigo
                  : Palette.emerald;
              return (
                <TouchableOpacity
                  key={item.id}
                  style={styles.empCard}
                  onPress={() => openDetailModal(item.id)}
                  activeOpacity={0.8}
                >
                  <View style={[styles.avatar, { backgroundColor: avatarBg }]}>
                    <Text style={styles.avatarText}>{item.nama_lengkap.charAt(0).toUpperCase()}</Text>
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.empName}>{item.nama_lengkap}</Text>
                    <Text style={styles.empSub}>
                      {`NIK ${item.nik}\u00A0•\u00A0${item.jabatan} (${item.department_name || 'Umum'})`}
                    </Text>
                    <Text style={styles.empHierarchy}>Atasan: {item.atasan_name || 'Admin'}</Text>
                  </View>
                  <View style={styles.empRight}>
                    {(item as any).is_active === 0 && (
                      <StatusBadge label="Nonaktif" tone="danger" />
                    )}
                    <StatusBadge
                      label={item.role_name}
                      tone={item.role_name === 'Direktur' ? 'warning' : item.role_name === 'Manager' ? 'info' : 'success'}
                    />
                    <IconButton
                      icon="pencil-outline"
                      size={20}
                      onPress={() => openEditWizard(item.id)}
                      iconColor={Palette.indigo}
                      style={{ margin: 0 }}
                    />
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </View>
      </ScrollView>

      {!isDesktop && (
        <FAB
          icon="plus"
          color={Palette.white}
          style={styles.fab}
          onPress={openAddWizard}
          accessibilityLabel="Tambah Karyawan"
        />
      )}

      {/* DETAIL MODAL */}
      <ProtectedModal
        visible={!!detailUser}
        title={detailUser?.nama_lengkap || 'Detail Karyawan'}
        subtitle={`${detailUser?.jabatan || ''} • ${detailUser?.role_name || ''} • ${detailUser?.department_name || '-'}`}
        busy={saving}
        busyLabel="Memproses data karyawan..."
        maxWidth={480}
        onClose={() => setDetailUser(null)}
        footer={
          <>
            <Button
              textColor={detailUser?.is_active === 0 ? Palette.emerald : Palette.amber}
              disabled={saving}
              onPress={() => detailUser && handleToggleActive(detailUser)}
            >
              {detailUser?.is_active === 0 ? 'Aktifkan' : 'Nonaktifkan'}
            </Button>
            <Button
              textColor={Palette.rose}
              disabled={saving}
              onPress={() => setDeleteTarget(detailUser)}
            >
              Hapus
            </Button>
            <Button
              mode="outlined"
              disabled={saving}
              onPress={() => detailUser && openEditWizard(detailUser.id)}
            >
              Edit Data
            </Button>
            <Button
              mode="contained"
              buttonColor={Palette.indigo}
              disabled={saving}
              onPress={() => setDetailUser(null)}
            >
              Tutup
            </Button>
          </>
        }
      >
        <Text style={styles.detailLine}>NIK: {detailUser?.nik}</Text>
        <Text style={styles.detailLine}>Email: {detailUser?.email}</Text>
        <Text style={styles.detailLine}>Atasan Langsung: {detailUser?.atasan_name || 'Admin'}</Text>
        <Text style={styles.detailLine}>Status: {detailUser?.status_karyawan} • Sisa Cuti: {detailUser?.sisa_cuti} hari</Text>
        <Text style={styles.detailLine}>Gaji Pokok Role: {formatRupiah(detailUser?.gaji_pokok)}</Text>
        <Text style={styles.detailLine}>Rekening: {detailUser?.nama_bank || '-'} • {detailUser?.no_rekening || '-'}</Text>
        <Text style={styles.detailLine}>Masuk Kerja: {formatShortDate(detailUser?.tanggal_masuk_kerja)}</Text>
      </ProtectedModal>

      {/* 3-STEP WIZARD MODAL */}
      <ProtectedModal
        visible={wizardVisible}
        title={isEditMode ? 'Edit Karyawan' : 'Tambah Karyawan Baru'}
        subtitle="Lengkapi semua langkah sebelum menyimpan. Modal terkunci saat proses simpan."
        busy={saving}
        busyLabel={isEditMode ? 'Menyimpan perubahan karyawan...' : 'Menambahkan karyawan baru...'}
        maxWidth={620}
        maxHeight={460}
        onClose={() => setWizardVisible(false)}
        footer={
          <>
            {wizardStep > 1 ? (
              <Button disabled={saving} onPress={() => setWizardStep((wizardStep - 1) as 1 | 2)}>
                Kembali
              </Button>
            ) : (
              <Button disabled={saving} onPress={() => setWizardVisible(false)}>
                Batal
              </Button>
            )}
            {wizardStep < 3 ? (
              <Button
                mode="contained"
                buttonColor={Palette.indigo}
                disabled={saving}
                onPress={() => setWizardStep((wizardStep + 1) as 2 | 3)}
              >
                Lanjut
              </Button>
            ) : (
              <Button
                mode="contained"
                buttonColor={Palette.emerald}
                loading={saving}
                disabled={saving}
                onPress={handleSaveEmployee}
              >
                Simpan Karyawan
              </Button>
            )}
          </>
        }
      >
        <View style={styles.stepBar}>
          {[
            { s: 1, t: '1. Akun & Jenjang' },
            { s: 2, t: '2. Pribadi & Kontak' },
            { s: 3, t: '3. Kontrak & Bank' },
          ].map((st) => (
            <TouchableOpacity
              key={st.s}
              disabled={saving}
              onPress={() => setWizardStep(st.s as 1 | 2 | 3)}
              style={[styles.stepPill, wizardStep === st.s && styles.stepPillActive]}
            >
              <Text style={[styles.stepText, wizardStep === st.s && { color: Palette.white }]}>{st.t}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={{ paddingBottom: 8 }}>
          {wizardStep === 1 && (
            <View style={{ gap: 10 }}>
              <TextInput label="Nama Lengkap *" value={namaLengkap} onChangeText={setNamaLengkap} mode="outlined" disabled={saving} style={styles.input} />
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TextInput label="NIK *" value={nik} onChangeText={setNik} mode="outlined" disabled={saving} style={[styles.input, { flex: 1 }]} />
                <TextInput label="Jabatan *" value={jabatan} onChangeText={setJabatan} mode="outlined" disabled={saving} style={[styles.input, { flex: 1 }]} />
              </View>
              <TextInput label="Email Perusahaan *" value={email} onChangeText={setEmail} mode="outlined" keyboardType="email-address" autoCapitalize="none" disabled={saving} style={styles.input} />
              <TextInput
                label={isEditMode ? 'Password Baru (Kosongkan jika tetap)' : 'Password Awal *'}
                value={password}
                onChangeText={setPassword}
                mode="outlined"
                secureTextEntry
                disabled={saving}
                style={styles.input}
              />

              <Text style={styles.fieldLabel}>Role / Jenjang:</Text>
              <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                {roles.map((r) => (
                  <Chip
                    key={r.id}
                    disabled={saving}
                    selected={selectedRole?.id === r.id}
                    onPress={() => setSelectedRole(r)}
                    style={{ backgroundColor: selectedRole?.id === r.id ? Palette.indigo : Palette.surfaceAlt }}
                    textStyle={{ color: selectedRole?.id === r.id ? Palette.white : Palette.text }}
                    selectedColor={Palette.white}
                  >
                    {r.name}
                  </Chip>
                ))}
              </View>

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                <Menu
                  visible={deptMenu}
                  onDismiss={() => setDeptMenu(false)}
                  anchor={
                    <Button mode="outlined" disabled={saving} onPress={() => setDeptMenu(true)} style={{ flex: 1 }}>
                      Dept: {selectedDept?.name || 'Pilih'}
                    </Button>
                  }
                >
                  {departments.map((d) => (
                    <Menu.Item
                      key={d.id}
                      title={d.name}
                      onPress={() => {
                        setSelectedDept(d);
                        setDeptMenu(false);
                      }}
                    />
                  ))}
                </Menu>

                <Menu
                  visible={atasanMenu}
                  onDismiss={() => setAtasanMenu(false)}
                  anchor={
                    <Button mode="outlined" disabled={saving} onPress={() => setAtasanMenu(true)} style={{ flex: 1 }}>
                      Atasan: {selectedAtasan?.nama_lengkap || 'Pilih'}
                    </Button>
                  }
                >
                  {getFilteredAtasan().map((a) => (
                    <Menu.Item
                      key={a.id}
                      title={`${a.nama_lengkap} (${a.role_name}${a.department_name ? ` • ${a.department_name}` : ''})`}
                      onPress={() => {
                        setSelectedAtasan(a);
                        setAtasanMenu(false);
                      }}
                    />
                  ))}
                </Menu>
              </View>
            </View>
          )}

          {wizardStep === 2 && (
            <View style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TextInput label="Tempat Lahir" value={tempatLahir} onChangeText={setTempatLahir} mode="outlined" disabled={saving} style={[styles.input, { flex: 1 }]} />
                <Button
                  mode="outlined"
                  disabled={saving}
                  onPress={() => {
                    setDateFieldType('lahir');
                    setDatePickerVisible(true);
                  }}
                  style={{ flex: 1, justifyContent: 'center' }}
                >
                  Lahir: {tglLahir ? tglLahir.toLocaleDateString('id-ID') : 'Pilih'}
                </Button>
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {['Laki-laki', 'Perempuan'].map((g) => (
                  <Chip
                    key={g}
                    disabled={saving}
                    selected={jenisKelamin === g}
                    onPress={() => setJenisKelamin(g)}
                    style={{ backgroundColor: jenisKelamin === g ? Palette.indigo : Palette.surfaceAlt }}
                    textStyle={{ color: jenisKelamin === g ? Palette.white : Palette.text }}
                    selectedColor={Palette.white}
                  >
                    {g}
                  </Chip>
                ))}
              </View>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TextInput label="Agama" value={agama} onChangeText={setAgama} mode="outlined" disabled={saving} style={[styles.input, { flex: 1 }]} />
                <TextInput label="Pendidikan" value={pendidikan} onChangeText={setPendidikan} mode="outlined" disabled={saving} style={[styles.input, { flex: 1 }]} />
              </View>
              <TextInput label="No. KTP" value={noKtp} onChangeText={setNoKtp} mode="outlined" keyboardType="numeric" disabled={saving} style={styles.input} />
              <TextInput label="No. Telepon / WhatsApp" value={noTelp} onChangeText={setNoTelp} mode="outlined" keyboardType="phone-pad" disabled={saving} style={styles.input} />
              <TextInput label="Alamat Domisili" value={alamatDomisili} onChangeText={setAlamatDomisili} mode="outlined" multiline numberOfLines={2} disabled={saving} style={styles.input} />
            </View>
          )}

          {wizardStep === 3 && (
            <View style={{ gap: 10 }}>
              <Text style={styles.fieldLabel}>Status Karyawan:</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {['Tetap', 'Kontrak', 'Probation'].map((st) => (
                  <Chip
                    key={st}
                    disabled={saving}
                    selected={statusKaryawan === st}
                    onPress={() => setStatusKaryawan(st)}
                    style={{ backgroundColor: statusKaryawan === st ? Palette.indigo : Palette.surfaceAlt }}
                    textStyle={{ color: statusKaryawan === st ? Palette.white : Palette.text }}
                    selectedColor={Palette.white}
                  >
                    {st}
                  </Chip>
                ))}
              </View>

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Button
                  mode="outlined"
                  disabled={saving}
                  onPress={() => {
                    setDateFieldType('masuk');
                    setDatePickerVisible(true);
                  }}
                  style={{ flex: 1 }}
                >
                  Masuk: {tglMasuk ? tglMasuk.toLocaleDateString('id-ID') : 'Pilih'}
                </Button>
                {statusKaryawan === 'Kontrak' && (
                  <Button
                    mode="outlined"
                    disabled={saving}
                    onPress={() => {
                      setDateFieldType('akhir');
                      setDatePickerVisible(true);
                    }}
                    style={{ flex: 1 }}
                  >
                    Akhir: {akhirKontrak ? akhirKontrak.toLocaleDateString('id-ID') : 'Pilih'}
                  </Button>
                )}
              </View>

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TextInput label="PTKP (TK/K)" value={statusPernikahan} onChangeText={setStatusPernikahan} mode="outlined" disabled={saving} style={[styles.input, { flex: 1 }]} />
                <TextInput label="Tanggungan" value={jumlahTanggungan} onChangeText={setJumlahTanggungan} keyboardType="numeric" mode="outlined" disabled={saving} style={[styles.input, { flex: 1 }]} />
                <TextInput label="Sisa Cuti" value={sisaCuti} onChangeText={setSisaCuti} keyboardType="numeric" mode="outlined" disabled={saving} style={[styles.input, { flex: 1 }]} />
              </View>

              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <Text style={styles.fieldLabel}>Jaminan Pensiun (JP):</Text>
                {['Tidak', 'Ya'].map((jp) => (
                  <Chip key={jp} disabled={saving} selected={statusJp === jp} onPress={() => setStatusJp(jp)}>
                    {jp}
                  </Chip>
                ))}
              </View>

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TextInput label="Nama Bank" value={namaBank} onChangeText={setNamaBank} mode="outlined" disabled={saving} style={[styles.input, { flex: 1 }]} />
                <TextInput label="No. Rekening" value={noRekening} onChangeText={setNoRekening} keyboardType="numeric" mode="outlined" disabled={saving} style={[styles.input, { flex: 1.5 }]} />
              </View>
            </View>
          )}
        </View>
      </ProtectedModal>

      {/* MODAL 1-PARENT APPROVER (BULK) */}
      <ProtectedModal
        visible={bulkModalVisible}
        title="Atur 1 Parent Atasan (Semua Karyawan)"
        subtitle="Arahkan semua pengajuan, absensi luar kantor & KPI ke 1 orang (misal HRD atau Direktur). Atasan tiap karyawan tetap bisa diubah satu per satu kapan saja."
        busy={saving}
        busyLabel="Memperbarui atasan semua karyawan..."
        maxWidth={500}
        maxHeight={400}
        onClose={() => setBulkModalVisible(false)}
        footer={
          <>
            <Button disabled={saving} onPress={() => setBulkModalVisible(false)}>Batal</Button>
            <Button
              mode="contained"
              buttonColor={Palette.indigo}
              loading={saving}
              disabled={saving || !bulkApprover}
              onPress={handleBulkSetApprover}
            >
              Terapkan ke Semua
            </Button>
          </>
        }
      >
        <View style={{ gap: 8, paddingBottom: 6 }}>
          {allUsersRef
            .filter(isApproverEligible)
            .map((u) => {
              const selected = bulkApprover?.id === u.id;
              return (
                <TouchableOpacity
                  key={u.id}
                  disabled={saving}
                  onPress={() => setBulkApprover(u)}
                  style={[
                    styles.empCard,
                    selected && { borderColor: Palette.indigo, backgroundColor: Palette.primaryLight },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.empName}>{u.nama_lengkap}</Text>
                    <Text style={styles.empSub}>
                      {`${u.role_name}${u.department_name ? ` • ${u.department_name}` : ''}`}
                    </Text>
                  </View>
                  <StatusBadge label={selected ? 'Dipilih' : u.role_name} tone={selected ? 'success' : 'neutral'} />
                </TouchableOpacity>
              );
            })}
        </View>
      </ProtectedModal>

      <DateTimePickerModal
        isVisible={datePickerVisible}
        mode="date"
        onConfirm={(d) => {
          if (dateFieldType === 'lahir') setTglLahir(d);
          else if (dateFieldType === 'masuk') setTglMasuk(d);
          else setAkhirKontrak(d);
          setDatePickerVisible(false);
        }}
        onCancel={() => setDatePickerVisible(false)}
      />

      <ConfirmDialog
        visible={!!deleteTarget}
        title="Hapus Karyawan"
        message={`Hapus permanen data ${deleteTarget?.nama_lengkap}?`}
        confirmLabel="Ya, Hapus"
        destructive
        loading={saving}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  scrollContent: { padding: 18, paddingBottom: 108 },
  maxWrap: { maxWidth: '100%', width: '100%', alignSelf: 'center', gap: 10 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 },
  filterBar: { gap: 8, marginBottom: 6 },
  searchBar: { backgroundColor: Palette.surface, borderRadius: 999, borderWidth: 1, borderColor: Palette.border, ...softCardShadow },
  empRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  card: { backgroundColor: Palette.surface, borderRadius: 24, padding: 18, borderWidth: 1, borderColor: Palette.border, ...softCardShadow },
  empCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Palette.surface,
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    ...softCardShadow,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Palette.indigo,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: { color: Palette.white, fontWeight: '800', fontSize: 16 },
  empName: { fontSize: 15, fontWeight: '800', color: Palette.text },
  empSub: { fontSize: 12, color: Palette.textMuted, marginTop: 2 },
  empHierarchy: { fontSize: 11, color: Palette.primary, fontWeight: '600', marginTop: 2 },
  fab: { position: 'absolute', right: 20, bottom: 20, backgroundColor: Palette.indigo, borderRadius: 999 },
  modalCard: {
    backgroundColor: Palette.surface,
    margin: 18,
    padding: 20,
    borderRadius: 16,
    maxWidth: 480,
    alignSelf: 'center',
    width: '94%',
  },
  wizardModal: {
    backgroundColor: Palette.surface,
    margin: 16,
    padding: 20,
    borderRadius: 18,
    maxWidth: 620,
    alignSelf: 'center',
    width: '95%',
  },
  modalTitle: { fontSize: 18, fontWeight: '800', color: Palette.text },
  modalSub: { fontSize: 12, color: Palette.textMuted, marginTop: 2 },
  detailLine: { fontSize: 13, color: Palette.text, marginBottom: 6 },
  stepBar: { flexDirection: 'row', gap: 6, marginBottom: 14 },
  stepPill: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: Palette.surfaceAlt,
    alignItems: 'center',
  },
  stepPillActive: { backgroundColor: Palette.indigo },
  stepText: { fontSize: 11, fontWeight: '700', color: Palette.textMuted },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: Palette.textMuted },
  input: { backgroundColor: Palette.white },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 16 },
});

export default EmployeeManagementScreen;
