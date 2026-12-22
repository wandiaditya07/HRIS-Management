import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../api/axiosConfig';
import { useUrlTab } from '../hooks/useUrlTab';
import { hasPermission } from '../utils/permissions';
import { ResponsiveShell, NavItem } from '../components/ui/ResponsiveShell';
import EmployeeDashboardScreen from '../screens/employee/EmployeeDashboardScreen';
import AttendanceScreen from '../screens/employee/AttendanceScreen';
import PengajuanScreen from '../screens/employee/PengajuanScreen';
import EmployeeKpiSlipScreen from '../screens/employee/EmployeeKpiSlipScreen';
import ProfileScreen from '../screens/employee/ProfileScreen';
import ApprovalScreen from '../screens/shared/ApprovalScreen';
import KpiScreen from '../screens/shared/KpiScreen';

const EmployeeShell = () => {
  const { user, logout } = useAuth();
  const role = user?.role || user?.role_name || 'Officer';
  const canApprove = hasPermission(user, 'approvals.view');
  const canKpiTeam = hasPermission(user, 'kpi.team');

  const [pendingCount, setPendingCount] = useState<number>(0);

  const items: NavItem[] = useMemo(() => {
    const list: NavItem[] = [{ key: 'home', label: 'Home', icon: 'view-dashboard-outline', mobileTab: true }];
    if (hasPermission(user, 'ess.attendance')) {
      list.push({ key: 'absensi', label: 'Absensi', icon: 'map-marker-check-outline', mobileTab: true });
    }
    if (hasPermission(user, 'ess.requests')) {
      list.push({ key: 'pengajuan', label: 'Pengajuan', icon: 'file-document-edit-outline', mobileTab: true });
    }
    if (canApprove) {
      list.push({ key: 'approval', label: 'Approval', icon: 'check-decagram-outline', badge: pendingCount, mobileTab: true });
    }
    if (canKpiTeam) {
      list.push({ key: 'kpi_team', label: 'KPI Tim', icon: 'chart-box-outline', mobileTab: false });
    }
    if (hasPermission(user, 'ess.slip')) {
      list.push({ key: 'kpi_slip', label: 'KPI & Gaji', icon: 'cash-multiple', mobileTab: true });
    }
    list.push({ key: 'profil', label: 'Profil', icon: 'account-circle-outline', mobileTab: !canApprove });
    return list;
  }, [user, canApprove, canKpiTeam, pendingCount]);

  const allowedKeys = useMemo(() => items.map((i) => i.key), [items]);
  const [activeKey, setActiveKey] = useUrlTab('home', allowedKeys);

  const refreshPendingCount = useCallback(async () => {
    if (!canApprove) return;
    try {
      const res = await api.get('/dashboard/summary');
      if (res.data.success) {
        setPendingCount(Number(res.data.data?.pendingApprovalsCount || 0));
      }
    } catch {
      // ignore
    }
  }, [canApprove]);

  useEffect(() => {
    refreshPendingCount();
  }, [refreshPendingCount]);

  const renderScreen = () => {
    switch (activeKey) {
      case 'home':
        return <EmployeeDashboardScreen onNavigate={setActiveKey} />;
      case 'absensi':
        return <AttendanceScreen />;
      case 'pengajuan':
        return <PengajuanScreen />;
      case 'approval':
        return <ApprovalScreen onPendingCountChange={setPendingCount} />;
      case 'kpi_team':
        return <KpiScreen />;
      case 'kpi_slip':
        return <EmployeeKpiSlipScreen />;
      case 'profil':
        return <ProfileScreen />;
      default:
        return <EmployeeDashboardScreen onNavigate={setActiveKey} />;
    }
  };

  return (
    <ResponsiveShell
      items={items}
      activeKey={activeKey}
      onSelect={setActiveKey}
      userName={user?.nama_lengkap || 'Karyawan'}
      userRole={role}
      userSubtitle={user?.jabatan}
      onLogout={logout}
    >
      {renderScreen()}
    </ResponsiveShell>
  );
};

export default EmployeeShell;
