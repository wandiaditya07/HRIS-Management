import React, { useState, useCallback, useEffect } from 'react';
import { View, StyleSheet, ScrollView, RefreshControl, useWindowDimensions } from 'react-native';
import { Text, Button, ActivityIndicator, TextInput, IconButton, Divider, Chip } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../../api/axiosConfig';
import { useToast } from '../../components/ui/ToastContext';
import { ProtectedModal } from '../../components/ui/ProtectedModal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Palette, formatShortDate, formatRupiah, softCardShadow } from '../../theme/theme';

type DeptItem = { id: number; name: string; user_count?: number };
type HolidayItem = { id: number; holiday_date: string; name: string };
type PermDef = { key: string; label: string; group: string; desc: string };
type RoleItem = {
  id: number;
  name: string;
  description?: string;
  is_system?: boolean;
  gaji_pokok: number;
  tunjangan_tetap: number;
  permissions: string[];
  user_count?: number;
};
type AuditItem = { id: number; actor_name: string; actor_role: string; action: string; entity_type: string; summary: string; created_at: string };

const MasterDataScreen = () => {
  const { showToast } = useToast();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [departments, setDepartments] = useState<DeptItem[]>([]);
  const [holidays, setHolidays] = useState<HolidayItem[]>([]);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [permCatalog, setPermCatalog] = useState<PermDef[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditItem[]>([]);
  const [holidayYear, setHolidayYear] = useState(new Date().getFullYear());

  // Role RBAC Create / Edit Modal
  const [roleModalVisible, setRoleModalVisible] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleItem | null>(null);
  const [roleName, setRoleName] = useState('');
  const [roleDesc, setRoleDesc] = useState('');
  const [roleGaji, setRoleGaji] = useState('');
  const [roleTunj, setRoleTunj] = useState('');
  const [rolePerms, setRolePerms] = useState<string[]>([]);
  const [savingRole, setSavingRole] = useState(false);
  const [deleteRoleTarget, setDeleteRoleTarget] = useState<RoleItem | null>(null);

  // Department Modal
  const [deptModalVisible, setDeptModalVisible] = useState(false);
  const [editingDept, setEditingDept] = useState<DeptItem | null>(null);
  const [deptName, setDeptName] = useState('');
  const [savingDept, setSavingDept] = useState(false);
  const [deleteDeptTarget, setDeleteDeptTarget] = useState<DeptItem | null>(null);

  // Holiday Modal
  const [holidayModalVisible, setHolidayModalVisible] = useState(false);
  const [holidayDate, setHolidayDate] = useState('');
  const [holidayName, setHolidayName] = useState('');
  const [savingHoliday, setSavingHoliday] = useState(false);
  const [deleteHolidayTarget, setDeleteHolidayTarget] = useState<HolidayItem | null>(null);

  const fetchAll = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [dRes, hRes, rRes, pRes, aRes] = await Promise.all([
        api.get('/departments'),
        api.get(`/holidays?year=${holidayYear}`),
        api.get('/roles').catch(() => ({ data: { success: false, data: [] } })),
        api.get('/roles/permissions').catch(() => ({ data: { success: false, data: [] } })),
        api.get('/audit?limit=40').catch(() => ({ data: { success: false, data: [] } })),
      ]);
      if (dRes.data.success) setDepartments(dRes.data.data || []);
      if (hRes.data.success) setHolidays(hRes.data.data || []);
      if (rRes.data.success) setRoles(rRes.data.data || []);
      if (pRes.data.success) setPermCatalog(pRes.data.data || []);
      if (aRes.data.success) setAuditLogs(aRes.data.data || []);
    } catch {
      showToast('Gagal memuat master data.', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [holidayYear, showToast]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const openAddDept = () => {
    setEditingDept(null);
    setDeptName('');
    setDeptModalVisible(true);
  };

  const openEditDept = (item: DeptItem) => {
    setEditingDept(item);
    setDeptName(item.name);
    setDeptModalVisible(true);
  };

  const handleSaveDept = async () => {
    if (!deptName.trim()) {
      showToast('Nama departemen wajib diisi.', 'error');
      return;
    }
    setSavingDept(true);
    try {
      if (editingDept) {
        await api.put(`/departments/${editingDept.id}`, { name: deptName.trim() });
        showToast('Departemen diperbarui.', 'success');
      } else {
        await api.post('/departments', { name: deptName.trim() });
        showToast('Departemen baru ditambahkan.', 'success');
      }
      setDeptModalVisible(false);
      fetchAll(true);
    } catch (e: any) {
      showToast(e.response?.data?.message || 'Gagal menyimpan departemen.', 'error');
    } finally {
      setSavingDept(false);
    }
  };

  const handleDeleteDept = async () => {
    if (!deleteDeptTarget) return;
    setSavingDept(true);
    try {
      await api.delete(`/departments/${deleteDeptTarget.id}`);
      showToast(`Departemen "${deleteDeptTarget.name}" dihapus.`, 'info');
      setDeleteDeptTarget(null);
      fetchAll(true);
    } catch (e: any) {
      showToast(e.response?.data?.message || 'Gagal menghapus departemen.', 'error');
    } finally {
      setSavingDept(false);
    }
  };

  const openAddHoliday = () => {
    setHolidayDate(`${holidayYear}-01-01`);
    setHolidayName('');
    setHolidayModalVisible(true);
  };

  const handleSaveHoliday = async () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(holidayDate.trim()) || !holidayName.trim()) {
      showToast('Format tanggal harus YYYY-MM-DD dan nama wajib diisi.', 'error');
      return;
    }
    setSavingHoliday(true);
    try {
      await api.post('/holidays', { holiday_date: holidayDate.trim(), name: holidayName.trim() });
      showToast('Hari libur nasional ditambahkan.', 'success');
      setHolidayModalVisible(false);
      fetchAll(true);
    } catch (e: any) {
      showToast(e.response?.data?.message || 'Gagal menambah hari libur.', 'error');
    } finally {
      setSavingHoliday(false);
    }
  };

  const openCreateRole = () => {
    setEditingRole(null);
    setRoleName('');
    setRoleDesc('');
    setRoleGaji('5000000');
    setRoleTunj('1000000');
    setRolePerms(['ess.attendance', 'ess.requests', 'ess.slip']);
    setRoleModalVisible(true);
  };

  const openEditRole = (r: RoleItem) => {
    setEditingRole(r);
    setRoleName(r.name);
    setRoleDesc(r.description || '');
    setRoleGaji(String(r.gaji_pokok ?? 0));
    setRoleTunj(String(r.tunjangan_tetap ?? 0));
    setRolePerms(Array.isArray(r.permissions) ? r.permissions : []);
    setRoleModalVisible(true);
  };

  const toggleRolePerm = (key: string) => {
    if (editingRole?.name === 'Admin' && key === 'rbac.manage') return;
    setRolePerms((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const handleSaveRole = async () => {
    if (!roleName.trim()) {
      showToast('Nama role wajib diisi.', 'error');
      return;
    }
    if (rolePerms.length === 0) {
      showToast('Pilih minimal 1 hak akses (permission).', 'error');
      return;
    }
    setSavingRole(true);
    const payload = {
      name: roleName.trim(),
      description: roleDesc.trim(),
      gaji_pokok: Number(roleGaji) || 0,
      tunjangan_tetap: Number(roleTunj) || 0,
      permissions: rolePerms,
    };
    try {
      if (editingRole) {
        await api.put(`/roles/${editingRole.id}`, payload);
        showToast(`Role "${roleName.trim()}" & hak akses diperbarui.`, 'success');
      } else {
        await api.post('/roles', payload);
        showToast(`Role baru "${roleName.trim()}" berhasil dibuat!`, 'success');
      }
      setRoleModalVisible(false);
      fetchAll(true);
    } catch (e: any) {
      showToast(e.response?.data?.message || 'Gagal menyimpan role.', 'error');
    } finally {
      setSavingRole(false);
    }
  };

  const handleDeleteRole = async () => {
    if (!deleteRoleTarget) return;
    setSavingRole(true);
    try {
      await api.delete(`/roles/${deleteRoleTarget.id}`);
      showToast(`Role "${deleteRoleTarget.name}" dihapus.`, 'info');
      setDeleteRoleTarget(null);
      fetchAll(true);
    } catch (e: any) {
      showToast(e.response?.data?.message || 'Gagal menghapus role.', 'error');
    } finally {
      setSavingRole(false);
    }
  };

  const handleDeleteHoliday = async () => {
    if (!deleteHolidayTarget) return;
    setSavingHoliday(true);
    try {
      await api.delete(`/holidays/${deleteHolidayTarget.id}`);
      showToast(`Hari libur "${deleteHolidayTarget.name}" dihapus.`, 'info');
      setDeleteHolidayTarget(null);
      fetchAll(true);
    } catch (e: any) {
      showToast(e.response?.data?.message || 'Gagal menghapus hari libur.', 'error');
    } finally {
      setSavingHoliday(false);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            fetchAll(true);
          }}
          colors={[Palette.indigo]}
        />
      }
    >
      <View style={styles.maxWrap}>
        <View style={styles.banner}>
          <MaterialCommunityIcons name="database-cog-outline" size={22} color={Palette.indigo} />
          <View style={{ flex: 1 }}>
            <Text style={styles.bannerTitle}>Master Data Perusahaan</Text>
            <Text style={styles.bannerSub}>
              Kelola struktur departemen/divisi dan kalender hari libur nasional.
            </Text>
          </View>
        </View>

        {loading ? (
          <ActivityIndicator size="large" color={Palette.indigo} style={{ marginTop: 40 }} />
        ) : (
          <View style={[styles.grid, isWide && { flexDirection: 'row', alignItems: 'stretch' }]}>
            {/* DEPARTEMEN */}
            <View style={[styles.card, isWide && { flex: 1 }]}>
              <View style={styles.cardHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>Departemen / Divisi</Text>
                  <Text style={styles.cardSub}>{departments.length} departemen terdaftar</Text>
                </View>
                <Button mode="contained" icon="plus" compact buttonColor={Palette.indigo} style={{ borderRadius: 999 }} onPress={openAddDept}>
                  Tambah
                </Button>
              </View>
              <Divider style={{ marginVertical: 12 }} />
              {departments.length === 0 ? (
                <EmptyState
                  icon="domain"
                  title="Belum ada departemen"
                  subtitle="Tambahkan divisi seperti Operasional, Keuangan, atau HR."
                  actionLabel="Tambah Departemen"
                  onAction={openAddDept}
                />
              ) : (
                departments.map((d, idx) => (
                  <View key={d.id} style={[styles.rowItem, idx === 0 && { borderTopWidth: 0 }]}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.rowTitle}>{d.name}</Text>
                      <Text style={styles.rowSub}>{d.user_count ?? 0} karyawan</Text>
                    </View>
                    <View style={styles.rowActions}>
                      <StatusBadge label={`${d.user_count ?? 0} org`} tone="info" />
                      <IconButton icon="pencil-outline" size={18} iconColor={Palette.indigo} onPress={() => openEditDept(d)} style={{ margin: 0 }} />
                      <IconButton icon="trash-can-outline" size={18} iconColor={Palette.rose} onPress={() => setDeleteDeptTarget(d)} style={{ margin: 0 }} />
                    </View>
                  </View>
                ))
              )}
            </View>

            {/* HARI LIBUR NASIONAL */}
            <View style={[styles.card, isWide && { flex: 1.1 }]}>
              <View style={styles.cardHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>Hari Libur Nasional</Text>
                  <View style={styles.yearRow}>
                    <IconButton icon="chevron-left" size={18} onPress={() => setHolidayYear((y) => y - 1)} style={{ margin: 0 }} />
                    <Text style={styles.yearText}>Tahun {holidayYear}</Text>
                    <IconButton icon="chevron-right" size={18} onPress={() => setHolidayYear((y) => y + 1)} style={{ margin: 0 }} />
                  </View>
                </View>
                <Button mode="contained" icon="calendar-plus" compact buttonColor={Palette.indigo} style={{ borderRadius: 999 }} onPress={openAddHoliday}>
                  Tambah
                </Button>
              </View>
              <Divider style={{ marginVertical: 12 }} />
              {holidays.length === 0 ? (
                <EmptyState
                  icon="calendar-remove-outline"
                  title={`Belum ada hari libur ${holidayYear}`}
                  subtitle="Tambahkan tanggal merah dan cuti bersama perusahaan di sini."
                  actionLabel="Tambah Hari Libur"
                  onAction={openAddHoliday}
                />
              ) : (
                holidays.map((h, idx) => (
                  <View key={h.id} style={[styles.rowItem, idx === 0 && { borderTopWidth: 0 }]}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.rowTitle}>{h.name}</Text>
                      <Text style={styles.rowSub}>{formatShortDate(h.holiday_date)} ({h.holiday_date})</Text>
                    </View>
                    <IconButton icon="trash-can-outline" size={18} iconColor={Palette.rose} onPress={() => setDeleteHolidayTarget(h)} style={{ margin: 0 }} />
                  </View>
                ))
              )}
            </View>
          </View>
        )}

        {/* MANAJEMEN ROLE & HAK AKSES (RBAC) */}
        {!loading && (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.cardTitle}>Manajemen Role & Hak Akses (RBAC)</Text>
                <Text style={styles.cardSub}>
                  Buat role baru (misal HR Generalist, Finance, Supervisor) dan atur izin menu serta gaji pokok langsung dari web.
                </Text>
              </View>
              <Button mode="contained" icon="shield-plus-outline" compact buttonColor={Palette.indigo} style={{ borderRadius: 999 }} onPress={openCreateRole}>
                Buat Role
              </Button>
            </View>
            <Divider style={{ marginVertical: 12 }} />
            {roles.map((r, idx) => (
              <View key={r.id} style={[styles.rowItem, idx === 0 && { borderTopWidth: 0 }]}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Text style={styles.rowTitle}>{r.name}</Text>
                    <StatusBadge label={`${r.permissions?.length || 0} izin`} tone="info" />
                    <StatusBadge label={`${r.user_count ?? 0} user`} tone="neutral" />
                    {r.is_system && <StatusBadge label="Bawaan" tone="warning" />}
                  </View>
                  {r.description ? <Text style={styles.rowSub}>{r.description}</Text> : null}
                  {r.name !== 'Admin' && (
                    <Text style={styles.rowSub}>
                      {`Gaji Pokok: ${formatRupiah(r.gaji_pokok)}  •  Tunj. Tetap: ${formatRupiah(r.tunjangan_tetap)}`}
                    </Text>
                  )}
                </View>
                <View style={styles.rowActions}>
                  <IconButton icon="pencil-outline" size={18} iconColor={Palette.indigo} onPress={() => openEditRole(r)} style={{ margin: 0 }} />
                  {!r.is_system && (
                    <IconButton icon="trash-can-outline" size={18} iconColor={Palette.rose} onPress={() => setDeleteRoleTarget(r)} style={{ margin: 0 }} />
                  )}
                </View>
              </View>
            ))}
          </View>
        )}

        {/* IMMUTABLE AUDIT LOG */}
        {!loading && (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>Audit Trail / Log Aktivitas</Text>
                <Text style={styles.cardSub}>Catatan permanen (read-only) untuk kepatuhan ISO 27001 & UU PDP.</Text>
              </View>
              <Button mode="text" compact icon="refresh" onPress={() => fetchAll(true)}>
                Muat Ulang
              </Button>
            </View>
            <Divider style={{ marginVertical: 12 }} />
            {auditLogs.length === 0 ? (
              <Text style={{ color: Palette.textMuted, fontSize: 13, paddingVertical: 12 }}>
                Belum ada log aktivitas tercatat.
              </Text>
            ) : (
              auditLogs.slice(0, 20).map((log, idx) => (
                <View key={log.id} style={[styles.rowItem, idx === 0 && { borderTopWidth: 0 }]}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.rowTitle}>{log.summary}</Text>
                    <Text style={styles.rowSub}>
                      {`${log.actor_name || 'System'} (${log.actor_role || '-'}) • ${new Date(log.created_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}`}
                    </Text>
                  </View>
                  <StatusBadge label={log.entity_type} tone="neutral" />
                </View>
              ))
            )}
          </View>
        )}
      </View>

      {/* MODAL CREATE / EDIT ROLE (RBAC) */}
      <ProtectedModal
        visible={roleModalVisible}
        title={editingRole ? `Edit Role & Izin — ${editingRole.name}` : 'Buat Role Baru (RBAC)'}
        subtitle="Pilih menu/fitur yang boleh diakses oleh role ini."
        busy={savingRole}
        busyLabel="Menyimpan konfigurasi role & hak akses..."
        maxWidth={560}
        maxHeight={460}
        onClose={() => setRoleModalVisible(false)}
        footer={
          <>
            <Button disabled={savingRole} onPress={() => setRoleModalVisible(false)}>Batal</Button>
            <Button mode="contained" buttonColor={Palette.indigo} loading={savingRole} disabled={savingRole} onPress={handleSaveRole}>
              {editingRole ? 'Simpan Perubahan' : 'Buat Role'}
            </Button>
          </>
        }
      >
        <TextInput
          label="Nama Role *"
          value={roleName}
          onChangeText={setRoleName}
          mode="outlined"
          disabled={savingRole || Boolean(editingRole?.is_system)}
          placeholder="Contoh: HR Generalist, Finance, Supervisor"
          style={{ backgroundColor: Palette.white, marginBottom: 10 }}
        />
        <TextInput
          label="Deskripsi Singkat"
          value={roleDesc}
          onChangeText={setRoleDesc}
          mode="outlined"
          disabled={savingRole}
          placeholder="Tugas & ruang lingkup akses"
          style={{ backgroundColor: Palette.white, marginBottom: 10 }}
        />
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
          <TextInput label="Gaji Pokok (Rp)" value={roleGaji} onChangeText={setRoleGaji} keyboardType="numeric" mode="outlined" disabled={savingRole} style={{ flex: 1, backgroundColor: Palette.white }} />
          <TextInput label="Tunj. Tetap (Rp)" value={roleTunj} onChangeText={setRoleTunj} keyboardType="numeric" mode="outlined" disabled={savingRole} style={{ flex: 1, backgroundColor: Palette.white }} />
        </View>

        {['Manajemen & Admin', 'Self-Service Karyawan'].map((groupName) => {
          const groupPerms = permCatalog.filter((p) => p.group === groupName);
          if (groupPerms.length === 0) return null;
          return (
            <View key={groupName} style={{ marginBottom: 14 }}>
              <Text style={{ fontSize: 12, fontWeight: '800', color: Palette.indigo, marginBottom: 8 }}>
                {groupName}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {groupPerms.map((perm) => {
                  const selected = rolePerms.includes(perm.key);
                  const locked = editingRole?.name === 'Admin' && perm.key === 'rbac.manage';
                  return (
                    <Chip
                      key={perm.key}
                      selected={selected}
                      disabled={savingRole || locked}
                      onPress={() => toggleRolePerm(perm.key)}
                      style={{
                        backgroundColor: selected ? Palette.indigo : Palette.surfaceAlt,
                        borderWidth: 1,
                        borderColor: selected ? Palette.indigo : Palette.border,
                      }}
                      textStyle={{ color: selected ? Palette.white : Palette.text, fontSize: 12, fontWeight: '700' }}
                      selectedColor={Palette.white}
                    >
                      {perm.label}
                    </Chip>
                  );
                })}
              </View>
            </View>
          );
        })}
      </ProtectedModal>

      <ConfirmDialog
        visible={!!deleteRoleTarget}
        title="Hapus Role Kustom"
        message={`Hapus role "${deleteRoleTarget?.name}"? Role yang masih dipakai karyawan tidak dapat dihapus.`}
        confirmLabel="Ya, Hapus"
        destructive
        loading={savingRole}
        onConfirm={handleDeleteRole}
        onCancel={() => setDeleteRoleTarget(null)}
      />

      {/* MODAL DEPARTEMEN */}
      <ProtectedModal
        visible={deptModalVisible}
        title={editingDept ? 'Edit Departemen' : 'Tambah Departemen Baru'}
        busy={savingDept}
        busyLabel="Menyimpan data departemen..."
        maxWidth={440}
        onClose={() => setDeptModalVisible(false)}
        footer={
          <>
            <Button disabled={savingDept} onPress={() => setDeptModalVisible(false)}>Batal</Button>
            <Button mode="contained" buttonColor={Palette.indigo} loading={savingDept} disabled={savingDept} onPress={handleSaveDept}>
              Simpan
            </Button>
          </>
        }
      >
        <TextInput
          label="Nama Departemen / Divisi *"
          value={deptName}
          onChangeText={setDeptName}
          mode="outlined"
          disabled={savingDept}
          placeholder="Contoh: Operasional, Finance, IT"
          style={{ backgroundColor: Palette.white, marginBottom: 8 }}
        />
      </ProtectedModal>

      {/* MODAL HARI LIBUR */}
      <ProtectedModal
        visible={holidayModalVisible}
        title="Tambah Hari Libur Nasional"
        busy={savingHoliday}
        busyLabel="Menyimpan hari libur..."
        maxWidth={440}
        onClose={() => setHolidayModalVisible(false)}
        footer={
          <>
            <Button disabled={savingHoliday} onPress={() => setHolidayModalVisible(false)}>Batal</Button>
            <Button mode="contained" buttonColor={Palette.emerald} loading={savingHoliday} disabled={savingHoliday} onPress={handleSaveHoliday}>
              Simpan
            </Button>
          </>
        }
      >
        <TextInput
          label="Tanggal (YYYY-MM-DD) *"
          value={holidayDate}
          onChangeText={setHolidayDate}
          mode="outlined"
          disabled={savingHoliday}
          placeholder="2026-08-17"
          style={{ backgroundColor: Palette.white, marginBottom: 10 }}
        />
        <TextInput
          label="Nama Hari Libur *"
          value={holidayName}
          onChangeText={setHolidayName}
          mode="outlined"
          disabled={savingHoliday}
          placeholder="Contoh: Hari Kemerdekaan RI"
          style={{ backgroundColor: Palette.white, marginBottom: 8 }}
        />
      </ProtectedModal>

      <ConfirmDialog
        visible={!!deleteDeptTarget}
        title="Hapus Departemen"
        message={`Hapus departemen "${deleteDeptTarget?.name}"? Departemen yang masih memiliki karyawan tidak dapat dihapus.`}
        confirmLabel="Ya, Hapus"
        destructive
        loading={savingDept}
        onConfirm={handleDeleteDept}
        onCancel={() => setDeleteDeptTarget(null)}
      />

      <ConfirmDialog
        visible={!!deleteHolidayTarget}
        title="Hapus Hari Libur"
        message={`Hapus "${deleteHolidayTarget?.name}" (${deleteHolidayTarget?.holiday_date})?`}
        confirmLabel="Ya, Hapus"
        destructive
        loading={savingHoliday}
        onConfirm={handleDeleteHoliday}
        onCancel={() => setDeleteHolidayTarget(null)}
      />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Palette.bg },
  scrollContent: { padding: 18, paddingBottom: 32 },
  maxWrap: { maxWidth: '100%', width: '100%', alignSelf: 'center', gap: 16 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Palette.primaryLight,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#DEC5AD',
  },
  bannerTitle: { fontSize: 14, fontWeight: '800', color: Palette.indigo },
  bannerSub: { fontSize: 12, color: Palette.textMuted, marginTop: 2 },
  grid: { gap: 16 },
  card: {
    backgroundColor: Palette.surface,
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: Palette.border,
    ...softCardShadow,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  cardTitle: { fontSize: 16, fontWeight: '800', color: Palette.text },
  cardSub: { fontSize: 12, color: Palette.textMuted, marginTop: 2 },
  yearRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2, marginLeft: -8 },
  yearText: { fontSize: 13, fontWeight: '700', color: Palette.indigo },
  rowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
    gap: 10,
  },
  rowTitle: { fontSize: 14, fontWeight: '700', color: Palette.text },
  rowSub: { fontSize: 12, color: Palette.textMuted, marginTop: 1 },
  rowActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});

export default MasterDataScreen;
