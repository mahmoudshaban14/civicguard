import type { Language } from '../i18n'

/** Approved staff roles permitted to enter the CivicGuard operations dashboard. */
export const STAFF_ROLES = ['admin', 'department_manager', 'employee'] as const

export type StaffRole = (typeof STAFF_ROLES)[number]
export type AppRole = StaffRole | 'citizen'

const LEGACY_ROLE_MAP: Record<string, AppRole> = {
  authority: 'employee',
}

/**
 * Mirrors backend normalizeRole() (`backend/src/middleware/roles.ts`).
 * Unknown roles default to least privilege ('citizen').
 */
export function normalizeRole(raw: unknown): AppRole {
  if (typeof raw === 'string') {
    const trimmed = raw.trim().toLowerCase()
    if (
      trimmed === 'admin' ||
      trimmed === 'department_manager' ||
      trimmed === 'employee' ||
      trimmed === 'citizen'
    ) {
      return trimmed
    }
    if (trimmed in LEGACY_ROLE_MAP) {
      return LEGACY_ROLE_MAP[trimmed]
    }
  }
  return 'citizen'
}

export function isStaffRole(raw: unknown): raw is StaffRole {
  const role = normalizeRole(raw)
  return role === 'admin' || role === 'department_manager' || role === 'employee'
}

export function isAdminRole(raw: unknown): boolean {
  return normalizeRole(raw) === 'admin'
}

export function isDepartmentScopedRole(raw: unknown): boolean {
  const role = normalizeRole(raw)
  return role === 'department_manager' || role === 'employee'
}

export function canAccessUsersPermissions(raw: unknown): boolean {
  return isAdminRole(raw)
}

export function canManageWorkOrders(raw: unknown): boolean {
  const role = normalizeRole(raw)
  return role === 'admin' || role === 'department_manager'
}

export function getRoleDisplayLabel(raw: unknown, language: Language): string {
  const role = normalizeRole(raw)
  if (language === 'ar') {
    switch (role) {
      case 'admin':
        return 'مدير النظام'
      case 'department_manager':
        return 'مدير القسم'
      case 'employee':
        return 'موظف ميداني'
      default:
        return 'مواطن'
    }
  }

  switch (role) {
    case 'admin':
      return 'Administrator'
    case 'department_manager':
      return 'Department Manager'
    case 'employee':
      return 'Field Employee'
    default:
      return 'Citizen'
  }
}

export interface RoleReportScopeContext {
  role: unknown
  departmentId?: string | null
  assignedReportIds?: ReadonlySet<string> | null
}

/**
 * Applies consistent frontend visibility filtering across GIS Map, Reports,
 * and Overview analytics using verified profile role/department fields and
 * employee work-order assignments.
 *
 * NOTE: Frontend filtering is a UI consistency layer only — server-side API
 * isolation must also enforce employee-level report scoping.
 */
export function filterReportsForStaffRole<
  T extends { id: string; assigned_department_id?: string | null },
>(reports: T[], context: RoleReportScopeContext): T[] {
  const role = normalizeRole(context.role)

  if (role === 'admin') {
    return reports
  }

  if (role === 'department_manager') {
    if (!context.departmentId) return []
    return reports.filter(
      (report) => report.assigned_department_id === context.departmentId,
    )
  }

  if (role === 'employee') {
    if (!context.departmentId || !context.assignedReportIds) return []
    return reports.filter(
      (report) =>
        report.assigned_department_id === context.departmentId &&
        context.assignedReportIds!.has(report.id),
    )
  }

  return []
}
