import type { UserRole } from './types';

/** Where each role lands after signing in. */
export const DASHBOARD_BY_ROLE: Record<UserRole, string> = {
  student: '/student',
  parent: '/parent',
  teacher: '/teacher',
  counsellor: '/counsellor',
  admin: '/admin',
};

export function dashboardForRole(role: UserRole): string {
  return DASHBOARD_BY_ROLE[role];
}

export const ROLE_LABEL: Record<UserRole, string> = {
  student: 'Student',
  parent: 'Parent / guardian',
  teacher: 'Teacher',
  counsellor: 'Counsellor',
  admin: 'Administrator',
};
