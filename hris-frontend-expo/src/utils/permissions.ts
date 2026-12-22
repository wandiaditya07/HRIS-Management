import { User } from '../types';

const ADMIN_SHELL_PERMS = [
  'dashboard.admin',
  'employees.manage',
  'payroll.manage',
  'reports.view',
  'master.manage',
  'rbac.manage',
];

export const hasPermission = (user: User | null | undefined, permKey: string): boolean => {
  if (!user) return false;
  const role = user.role || user.role_name;
  if (role === 'Admin') return true;
  if (Array.isArray(user.permissions) && user.permissions.length > 0) {
    return user.permissions.includes(permKey);
  }
  // Safe fallback for cached sessions created before RBAC upgrade
  if (role === 'Direktur' || role === 'Manager') {
    return ['approvals.view', 'kpi.team', 'ess.attendance', 'ess.requests', 'ess.slip'].includes(permKey);
  }
  return ['ess.attendance', 'ess.requests', 'ess.slip'].includes(permKey);
};

export const shouldUseAdminShell = (user: User | null | undefined): boolean => {
  if (!user) return false;
  const role = user.role || user.role_name;
  if (role === 'Admin') return true;
  return ADMIN_SHELL_PERMS.some((p) => hasPermission(user, p));
};
