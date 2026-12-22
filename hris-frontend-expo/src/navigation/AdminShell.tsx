import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../api/axiosConfig';
import { useUrlTab } from '../hooks/useUrlTab';
import { hasPermission } from '../utils/permissions';
import { ResponsiveShell, NavItem } from '../components/ui/ResponsiveShell';
import AdminDashboardScreen from '../screens/admin/AdminDashboardScreen';
import EmployeeManagementScreen from '../screens/admin/EmployeeManagementScreen';
import ApprovalScreen from '../screens/shared/ApprovalScreen';
import KpiScreen from '../screens/shared/KpiScreen';
import PayrollScreen from '../screens/admin/PayrollScreen';
import LaporanScreen from '../screens/admin/LaporanScreen';
import MasterDataScreen from '../screens/admin/MasterDataScreen';
import ProfileScreen from '../screens/employee/ProfileScreen';

const AdminShell = () => {
  const { user, logout } = useAuth();
  const [pendingCount, setPendingCount] = useState<number>(0);

  const items: NavItem[] = useMemo(() => {
    const list: NavItem[] = [];
    if (hasPermission(user, 'dashboard.admin')) {
      list.push({ key: 'dashboard', label: 'Dashboard', icon: 'view-dashboard-outline', mobileTab: true });
    }
    if (hasPermission(user, 'employees.manage')) {
      list.push({ key: 'karyawan', label: 'Karyawan', icon: 'account-group-outline', mobileTab: true });
    }
    if (hasPermission(user, 'approvals.view')) {
      list.push({ key: 'approval', label: 'Approval', icon: 'check-decagram-outline', badge: pendingCount, mobileTab: true });
    }
    if (hasPermission(user, 'kpi.team')) {
      list.push({ key: 'kpi', label: 'KPI', icon: 'chart-arc', mobileTab: true });
    }
    if (hasPermission(user, 'payroll.manage')) {
      list.push({ key: 'payroll', label: 'Payroll', icon: 'cash-multiple', mobileTab: true });
    }
    if (hasPermission(user, 'reports.view')) {
      list.push({ key: 'laporan', label: 'Laporan', icon: 'file-chart-outline', mobileTab: false });
    }
    if (hasPermission(user, 'master.manage') || hasPermission(user, 'rbac.manage')) {
      list.push({ key: 'master', label: 'Master & RBAC', icon: 'shield-account-outline', mobileTab: false });
    }
    list.push({ key: 'akun', label: 'Akun Saya', icon: 'account-circle-outline', mobileTab: false });
    return list;
  }, [user, pendingCount]);

  const allowedKeys = useMemo(() => items.map((i) => i.key), [items]);
  const [activeKey, setActiveKey] = useUrlTab(allowedKeys[0] || 'akun', allowedKeys);

  const refreshPendingCount = useCallback(async () => {
    if (!hasPermission(user, 'dashboard.admin')) return;
    try {
      const res = await api.get('/dashboard/admin-summary');
      if (res.data.success) {
        setPendingCount(Number(res.data.data?.totalPendingAll || 0));
      }
    } catch {
      // ignore
    }
  }, [user]);

  useEffect(() => {
    refreshPendingCount();
  }, [refreshPendingCount]);

  const renderScreen = () => {
    switch (activeKey) {
      case 'dashboard':
        return <AdminDashboardScreen onNavigate={setActiveKey} />;
      case 'karyawan':
        return <EmployeeManagementScreen />;
      case 'approval':
        return <ApprovalScreen onPendingCountChange={setPendingCount} />;
      case 'kpi':
        return <KpiScreen />;
      case 'payroll':
        return <PayrollScreen />;
      case 'laporan':
        return <LaporanScreen />;
      case 'master':
        return <MasterDataScreen />;
      case 'akun':
        return <ProfileScreen />;
      default:
        return hasPermission(user, 'dashboard.admin') ? (
          <AdminDashboardScreen onNavigate={setActiveKey} />
        ) : (
          <ProfileScreen />
        );
    }
  };

  return (
    <ResponsiveShell
      items={items}
      activeKey={activeKey}
      onSelect={setActiveKey}
      userName={user?.nama_lengkap || 'Administrator'}
      userRole={user?.role || user?.role_name || 'Admin'}
      userSubtitle={user?.jabatan || 'HR & Payroll'}
      onLogout={logout}
    >
      {renderScreen()}
    </ResponsiveShell>
  );
};

export default AdminShell;
