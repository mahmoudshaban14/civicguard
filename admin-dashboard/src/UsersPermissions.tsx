import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import type { User } from '@supabase/supabase-js'
import {
  Activity,
  AlertTriangle,
  Building2,
  CheckCircle2,
  Check,
  ChevronDown,
  Circle,
  Clock3,
  Edit3,
  Eye,
  EyeOff,
  History,
  Info,
  KeyRound,
  Lock,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserPlus,
  UserRound,
  UserX,
  UsersRound,
  X,
} from 'lucide-react'
import { adminApiClient, type ApiClientError } from './lib/api'
import { supabase } from './lib/supabase'
import { translateDepartment, type Language } from './i18n'
import './UsersPermissions.css'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/** Normalizes Arabic-Indic (U+0660-0669) and Persian (U+06F0-06F9) digits to ASCII 0-9. */
function toWesternDigits(value: string): string {
  return value.replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (digit) => {
    const code = digit.charCodeAt(0)
    return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660)
  })
}

function getPasswordRuleChecks(password: string) {
  return {
    length: password.length >= 10 && password.length <= 128,
    uppercase: /[A-Z]/.test(password),
    lowercase: /[a-z]/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
  }
}

type CreateFieldName =
  | 'full_name'
  | 'email'
  | 'password'
  | 'national_id'
  | 'role'
  | 'department_id'

type CreateFieldErrorKey =
  | 'valFullNameRequired'
  | 'valFullNameShort'
  | 'valFullNameLong'
  | 'valEmailInvalid'
  | 'valEmailAlreadyExists'
  | 'valPasswordTooShort'
  | 'valPasswordTooLong'
  | 'valPasswordUppercase'
  | 'valPasswordLowercase'
  | 'valPasswordSpecial'
  | 'valPasswordPolicy'
  | 'valNationalIdInvalid'
  | 'valNationalIdAlreadyExists'
  | 'valRoleRequired'
  | 'valRoleInvalid'
  | 'valDepartmentRequired'
  | 'valDepartmentInvalid'

type CreateGeneralErrorKey =
  | 'errUserCreationFailed'
  | 'errProfileCreationFailed'
  | 'errDepartmentLookupFailed'
  | 'errCreateForbidden'
  | 'errRateLimit'
  | 'errNetwork'
  | 'errServer'
  | 'errInvalidRequest'
  | 'sessionExpired'

type ActionFeedbackKey =
  | 'createUserSuccess'
  | 'editSuccess'
  | 'deptUpdateSuccess'
  | 'statusActivateSuccess'
  | 'statusDeactivateSuccess'
  | 'rolePromoteSuccess'
  | 'roleUpdateSuccess'
  | 'nameValidationEmpty'
  | 'nameValidationShort'
  | 'nameValidationLong'
  | 'nameUnchanged'
  | 'editGenericError'
  | 'deptUnchanged'
  | 'deptUpdateError'
  | 'deptActiveWorkOrdersError'
  | 'valDepartmentInvalid'
  | 'errDepartmentLookupFailed'
  | 'cannotDeactivateSelf'
  | 'statusUpdateError'
  | 'rolePromoteConflict'
  | 'rolePromoteInvalid'
  | 'roleTransitionNotAllowed'
  | 'cannotChangeOwnRole'
  | 'roleUserNotFound'
  | 'roleUnchanged'
  | 'rolePromoteError'
  | 'sessionExpired'
  | 'errCreateForbidden'
  | 'errRateLimit'
  | 'errNetwork'
  | 'errServer'

interface CreateFormValues {
  full_name: string
  email: string
  password: string
  national_id: string
  role: '' | 'admin' | 'department_manager' | 'employee'
  department_id: string
}

const CREATE_FIELD_ORDER: CreateFieldName[] = [
  'full_name',
  'email',
  'password',
  'national_id',
  'role',
  'department_id',
]

function validateSingleCreateField(
  field: CreateFieldName,
  values: CreateFormValues,
): CreateFieldErrorKey | undefined {
  switch (field) {
    case 'full_name': {
      const trimmed = values.full_name.trim()
      if (!trimmed) return 'valFullNameRequired'
      if (trimmed.length < 2) return 'valFullNameShort'
      if (trimmed.length > 120) return 'valFullNameLong'
      return undefined
    }
    case 'email': {
      const trimmed = values.email.trim()
      if (!trimmed || trimmed.length > 254 || !EMAIL_PATTERN.test(trimmed)) {
        return 'valEmailInvalid'
      }
      return undefined
    }
    case 'password': {
      if (values.password.length < 10) return 'valPasswordTooShort'
      if (values.password.length > 128) return 'valPasswordTooLong'
      if (!/[A-Z]/.test(values.password)) return 'valPasswordUppercase'
      if (!/[a-z]/.test(values.password)) return 'valPasswordLowercase'
      if (!/[^A-Za-z0-9]/.test(values.password)) return 'valPasswordSpecial'
      return undefined
    }
    case 'national_id': {
      const normalized = toWesternDigits(values.national_id.trim())
      if (!/^\d{14}$/.test(normalized)) return 'valNationalIdInvalid'
      return undefined
    }
    case 'role': {
      if (
        values.role !== 'admin' &&
        values.role !== 'department_manager' &&
        values.role !== 'employee'
      ) {
        return 'valRoleRequired'
      }
      return undefined
    }
    case 'department_id': {
      if (
        (values.role === 'department_manager' || values.role === 'employee') &&
        !values.department_id
      ) {
        return 'valDepartmentRequired'
      }
      return undefined
    }
  }
}

function validateAllCreateFields(
  values: CreateFormValues,
): Partial<Record<CreateFieldName, CreateFieldErrorKey>> {
  const errors: Partial<Record<CreateFieldName, CreateFieldErrorKey>> = {}
  for (const field of CREATE_FIELD_ORDER) {
    const err = validateSingleCreateField(field, values)
    if (err) errors[field] = err
  }
  return errors
}

function mapCreateUserApiError(err: unknown): {
  fieldErrors: Partial<Record<CreateFieldName, CreateFieldErrorKey>>
  generalError: CreateGeneralErrorKey | null
} {
  const apiErr = err as Partial<ApiClientError> | null
  const code = apiErr?.code

  if (
    apiErr?.isNetworkError ||
    code === 'NETWORK_ERROR' ||
    (err instanceof TypeError && /fetch|network/i.test(err.message))
  ) {
    return { fieldErrors: {}, generalError: 'errNetwork' }
  }

  if (code === 'USER_ALREADY_EXISTS') {
    return { fieldErrors: { email: 'valEmailAlreadyExists' }, generalError: null }
  }

  if (code === 'NATIONAL_ID_ALREADY_EXISTS') {
    return { fieldErrors: { national_id: 'valNationalIdAlreadyExists' }, generalError: null }
  }

  if (code === 'INVALID_DEPARTMENT') {
    return { fieldErrors: { department_id: 'valDepartmentInvalid' }, generalError: null }
  }

  if (code === 'VALIDATION_ERROR' && apiErr?.details?.fieldErrors) {
    const raw = apiErr.details.fieldErrors
    const fieldErrors: Partial<Record<CreateFieldName, CreateFieldErrorKey>> = {}

    if (raw.full_name?.length) {
      const joined = raw.full_name.join(' ')
      if (/120|at most|<=/i.test(joined)) fieldErrors.full_name = 'valFullNameLong'
      else if (/2|at least|>=/i.test(joined)) fieldErrors.full_name = 'valFullNameShort'
      else fieldErrors.full_name = 'valFullNameRequired'
    }

    if (raw.email?.length) {
      fieldErrors.email = 'valEmailInvalid'
    }

    if (raw.password?.length) {
      const msgs = raw.password
      if (msgs.length > 1) {
        fieldErrors.password = 'valPasswordPolicy'
      } else {
        const msg = msgs[0] ?? ''
        if (/128|at most|<=/i.test(msg)) fieldErrors.password = 'valPasswordTooLong'
        else if (/10|at least.*characters/i.test(msg)) fieldErrors.password = 'valPasswordTooShort'
        else if (/uppercase/i.test(msg)) fieldErrors.password = 'valPasswordUppercase'
        else if (/lowercase/i.test(msg)) fieldErrors.password = 'valPasswordLowercase'
        else if (/special/i.test(msg)) fieldErrors.password = 'valPasswordSpecial'
        else fieldErrors.password = 'valPasswordPolicy'
      }
    }

    if (raw.national_id?.length) {
      fieldErrors.national_id = 'valNationalIdInvalid'
    }

    if (raw.role?.length) {
      fieldErrors.role = 'valRoleInvalid'
    }

    if (raw.department_id?.length) {
      const joined = raw.department_id.join(' ')
      if (/required/i.test(joined)) fieldErrors.department_id = 'valDepartmentRequired'
      else fieldErrors.department_id = 'valDepartmentInvalid'
    }

    if (Object.keys(fieldErrors).length > 0) {
      return { fieldErrors, generalError: null }
    }
    return { fieldErrors: {}, generalError: 'errInvalidRequest' }
  }

  switch (code) {
    case 'DEPARTMENT_LOOKUP_FAILED':
      return { fieldErrors: {}, generalError: 'errDepartmentLookupFailed' }
    case 'USER_CREATION_FAILED':
      return { fieldErrors: {}, generalError: 'errUserCreationFailed' }
    case 'PROFILE_CREATION_FAILED':
      return { fieldErrors: {}, generalError: 'errProfileCreationFailed' }
    case 'UNAUTHORIZED':
      return { fieldErrors: {}, generalError: 'sessionExpired' }
    case 'FORBIDDEN':
    case 'ACCOUNT_INACTIVE':
      return { fieldErrors: {}, generalError: 'errCreateForbidden' }
    case 'RATE_LIMIT_EXCEEDED':
      return { fieldErrors: {}, generalError: 'errRateLimit' }
    default:
      if (apiErr?.status === 401) return { fieldErrors: {}, generalError: 'sessionExpired' }
      if (apiErr?.status === 403) return { fieldErrors: {}, generalError: 'errCreateForbidden' }
      if (apiErr?.status === 429) return { fieldErrors: {}, generalError: 'errRateLimit' }
      return { fieldErrors: {}, generalError: 'errServer' }
  }
}

function mapActionApiError(
  err: unknown,
  fallbackKey: ActionFeedbackKey,
): ActionFeedbackKey {
  const apiErr = err as Partial<ApiClientError> | null
  const code = apiErr?.code

  if (
    apiErr?.isNetworkError ||
    code === 'NETWORK_ERROR' ||
    (err instanceof TypeError && /fetch|network/i.test(err.message))
  ) {
    return 'errNetwork'
  }
  if (code === 'RATE_LIMIT_EXCEEDED' || apiErr?.status === 429) return 'errRateLimit'
  if (code === 'ROLE_TRANSITION_NOT_ALLOWED') return 'roleTransitionNotAllowed'
  if (code === 'CANNOT_CHANGE_OWN_ROLE') return 'cannotChangeOwnRole'
  if (code === 'INVALID_DEPARTMENT') return 'valDepartmentInvalid'
  if (code === 'DEPARTMENT_LOOKUP_FAILED') return 'errDepartmentLookupFailed'
  if (code === 'ACTIVE_WORK_ORDERS_CONFLICT') return 'deptActiveWorkOrdersError'
  if (code === 'CANNOT_DEACTIVATE_SELF') return 'cannotDeactivateSelf'
  if (code === 'ROLE_CHANGE_CONFLICT' || code === 'PROMOTION_CONFLICT') return 'rolePromoteConflict'
  if (code === 'INVALID_PROMOTION') return 'rolePromoteInvalid'
  if (code === 'NOT_FOUND' || apiErr?.status === 404) return 'roleUserNotFound'
  if (code === 'UNAUTHORIZED' || apiErr?.status === 401) return 'sessionExpired'
  if (code === 'FORBIDDEN' || code === 'ACCOUNT_INACTIVE' || apiErr?.status === 403) {
    return 'errCreateForbidden'
  }
  if (apiErr?.status && apiErr.status >= 500) return 'errServer'
  return fallbackKey
}

export type ManagedUser = {
  id: string
  role: string
  full_name?: string | null
  display_name?: string | null
  email?: string | null
  national_id?: string | null
  phone_number?: string | null
  department_id?: string | null
  created_at?: string | null
  is_active?: boolean | null
}

export type DepartmentOption = {
  id: string
  name: string
  slug?: string | null
  description?: string | null
}

type ParentProfilePatch = {
  full_name?: string | null
  display_name?: string | null
}

export interface UsersPermissionsProps {
  user: User
  currentProfile: {
    id: string
    role: string
    full_name?: string | null
    display_name?: string | null
  } | null
  language: Language
  onCurrentUserProfileUpdate?: (updated: ParentProfilePatch) => void
}

type ModalState =
  | { type: 'none' }
  | { type: 'add' }
  | { type: 'manage'; user: ManagedUser }

type PermissionStatus = 'granted' | 'denied' | 'scoped' | 'unknown'

interface PermissionItem {
  id: string
  label: string
  source: string
  status: PermissionStatus
  detail?: string
}

interface PermissionCategory {
  id: string
  title: string
  items: PermissionItem[]
}

const copy = {
  en: {
    eyebrow: 'ACCESS MANAGEMENT',
    title: 'Users & Permissions',
    subtitle: 'إدارة دليل المستخدمين، وحسابات الموظفين، والأدوار، والأقسام، وسياسات الوصول المعتمدة.',
    addUser: 'إضافة مستخدم',
    refreshList: 'Refresh list',
    totalUsers: 'Total Users',
    adminAccounts: 'Admin Accounts',
    departmentStaff: 'موظفو الأقسام',
    citizenAccounts: 'Citizen Accounts',
    directoryTitle: 'User Directory',
    directorySubtitle: 'ابحث بالاسم أو البريد الإلكتروني أو الرقم القومي أو معرّف الحساب، أو صفِّ حسب الدور والقسم.',
    searchPlaceholder: 'ابحث بالاسم، البريد، الرقم القومي، أو المعرّف...',
    allStaff: 'Staff & Admins',
    allRoles: 'All Roles',
    allDepartments: 'All Departments',
    unassignedOnly: 'Unassigned',
    resetFilters: 'Reset filters',
    colUser: 'User',
    colEmail: 'Email',
    colRole: 'Role',
    colDepartment: 'Department',
    colStatus: 'Status',
    colActions: 'Actions',
    unnamedUser: 'Unnamed user',
    youBadge: 'You',
    unassigned: 'Unassigned',
    statusActive: 'Active',
    statusInactive: 'Inactive',
    statusUnknown: 'Unavailable',
    roleAdmin: 'Admin',
    roleDepartmentManager: 'Department Manager',
    roleEmployee: 'Employee',
    roleAuthorityLegacy: 'Authority (Legacy)',
    roleCitizen: 'Citizen',
    loadingUsers: 'Loading users...',
    loadUsersError: 'Unable to load users. Check your session and access policies for the profiles table.',
    loadDeptsError: 'Unable to load departments from database.',
    noMatchingUsers: 'No matching users found.',
    manageDrawerTitle: 'Manage User Account',
    manageDrawerSubtitle: 'Update profile details, role & department, account status, permissions, and activity.',
    sectionUserInfo: 'User Information',
    sectionRoleAndDept: 'Role & Department',
    sectionAccountStatus: 'Account Status',
    sectionPermissionsAndActivity: 'Permissions & Activity History',
    statusCitizenOnlyNote:
      'Staff account activation and deactivation are currently unavailable. Please contact the system administrator.',
    // Action labels
    editInformation: 'Edit Information',
    changeRole: 'Change Role',
    assignDepartment: 'Assign Department',
    activateAccount: 'Activate Account',
    deactivateAccount: 'Deactivate Account',
    viewPermissions: 'Edit',
    activityHistory: 'Activity History',
    // Common modal controls
    close: 'Close',
    cancel: 'Cancel',
    saveChanges: 'Save Changes',
    saving: 'Saving...',
    notAvailable: 'Not available',
    featureUnavailable: 'Feature Unavailable',
    // Add User modal
    addTitle: 'Add a New User',
    addFullName: 'Full name',
    addFullNamePlaceholder: 'Enter full name',
    addEmail: 'Email address',
    addPassword: 'Temporary password',
    addPasswordPlaceholder: 'At least 10 characters',
    addNationalId: 'Egyptian national ID',
    addNationalIdPlaceholder: 'Enter 14 digits',
    addRole: 'Account role',
    addRolePrompt: 'Select account role',
    addDepartment: 'Department',
    addDepartmentPrompt: 'Select department',
    addDepartmentLoading: 'Loading departments...',
    addAdminNoDepartmentHint: 'Administrator accounts have global access and do not belong to a department.',
    createUserBtn: 'Create User',
    creatingUser: 'Creating...',
    createUserSuccess: 'User account created successfully.',
    sessionExpired: 'Your session has expired. Please sign in again.',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
    pwRuleLength: '10–128 characters',
    pwRuleUpper: 'At least one uppercase letter (A–Z)',
    pwRuleLower: 'At least one lowercase letter (a–z)',
    pwRuleSpecial: 'At least one special character (!@#$...)',
    // Create User validation & error messages
    valFullNameRequired: 'Please enter a valid full name.',
    valFullNameShort: 'Full name must be at least 2 characters.',
    valFullNameLong: 'Full name must not exceed 120 characters.',
    valEmailInvalid: 'Please enter a valid email address.',
    valEmailAlreadyExists: 'An account with this email already exists.',
    valPasswordTooShort: 'Password must be at least 10 characters.',
    valPasswordTooLong: 'Password must not exceed 128 characters.',
    valPasswordUppercase: 'Password must include at least one uppercase letter (A–Z).',
    valPasswordLowercase: 'Password must include at least one lowercase letter (a–z).',
    valPasswordSpecial: 'Password must include at least one special character.',
    valPasswordPolicy: 'Password must be 10–128 characters with uppercase, lowercase, and a special character.',
    valNationalIdInvalid: 'National ID must contain exactly 14 digits.',
    valNationalIdAlreadyExists: 'This national ID is already registered.',
    valRoleRequired: 'Please select a role.',
    valRoleInvalid: 'Please select a valid staff role.',
    valDepartmentRequired: 'Please select a department.',
    valDepartmentInvalid: 'The selected department is invalid or unavailable.',
    errUserCreationFailed: 'Unable to create the account. Please try again.',
    errProfileCreationFailed: 'The account profile could not be configured. Please contact an administrator.',
    errDepartmentLookupFailed: 'Unable to verify the selected department right now. Please try again.',
    errCreateForbidden: 'You do not have administrator permission to perform this action.',
    errRateLimit: 'Too many requests. Please wait a moment and try again.',
    errNetwork: 'Network request failed. Check your connection and try again.',
    errServer: 'An unexpected server error occurred. Please try again.',
    errInvalidRequest: 'Please review the highlighted fields and try again.',
    // Edit User modal (Feature 1)
    editModalTitle: 'Edit User Information',
    editModalSubtitle: 'Update user display name and inspect read-only account attributes.',
    displayNameLabel: 'Display Name',
    displayNamePlaceholder: 'Enter display name',
    readOnlyDetails: 'Account Details (Read-Only)',
    emailLabel: 'Email Address',
    nationalIdLabel: 'National ID',
    phoneLabel: 'Phone Number',
    userIdLabel: 'Account ID',
    createdAtLabel: 'Account Created',
    currentRoleLabel: 'Current Role',
    currentDeptLabel: 'Current Department',
    nameValidationEmpty: 'Display name cannot be empty.',
    nameValidationShort: 'Display name must be at least 2 characters.',
    nameValidationLong: 'Display name must not exceed 120 characters.',
    nameUnchanged: 'No changes were made to the display name.',
    editSuccess: 'Display name updated successfully.',
    editGenericError: 'Unable to update display name. Please try again.',
    deptUnchanged: 'Department is unchanged.',
    deptUpdateSuccess: 'Department updated successfully.',
    deptUpdateError: 'Unable to update department. Please try again.',
    deptActiveWorkOrdersError: 'Cannot reassign department while active work orders are assigned to this user.',
    statusActivateSuccess: 'Account activated successfully.',
    statusDeactivateSuccess: 'Account deactivated successfully.',
    cannotDeactivateSelf: 'You cannot deactivate your own administrator account.',
    statusUpdateError: 'Unable to update account status. Please try again.',
    rolePromoteConflict: 'User role or department changed concurrently. Refresh and try again.',
    rolePromoteInvalid: 'This user does not meet the promotion requirements.',
    roleTransitionNotAllowed:
      'This role change is not currently permitted. Please review the available role options.',
    cannotChangeOwnRole: 'Administrators cannot change their own role.',
    roleUserNotFound: 'Target user account could not be found.',
    roleUnchanged: 'Selected role matches the user’s current role.',
    rolePromoteError: 'Unable to update user role. Please try again.',
    // Change Role modal (Feature 2)
    roleModalTitle: 'Change User Role',
    roleModalSubtitle: 'Select a target role and submit via PATCH /v1/auth/users/:id/role.',
    currentRole: 'Current Role',
    newRole: 'New Role',
    selectTargetRoleLabel: 'Target Role',
    optionalDeptForRoleLabel: 'Department Assignment (if missing)',
    keepCurrentDepartmentOption: '-- Keep current / unassigned --',
    roleSupportedPromoteHint:
      'Employee -> Department Manager with an assigned department is currently enabled on PATCH /v1/auth/users/:id/role.',
    roleMissingDeptBlock:
      'Backend promotion currently requires the user to already have an assigned department before promoting to Department Manager (400 INVALID_DEPARTMENT).',
    roleUnsupportedTransitionNotice:
      'Only eligible employees with an assigned department can currently be promoted to Department Manager.',
    roleSelfChangeBlocked:
      'Self role changes are blocked (400 CANNOT_CHANGE_OWN_ROLE). Ask another administrator to update this account.',
    roleConfirmCheckbox: 'I confirm changing this user’s role from {from} to {to}.',
    confirmRoleChange: 'Confirm Role Change',
    promoting: 'Updating role...',
    rolePromoteSuccess: 'User promoted to Department Manager successfully.',
    roleUpdateSuccess: 'User role updated successfully.',
    // Assign Department modal (Feature 3)
    deptModalTitle: 'Assign Department',
    deptModalSubtitle: 'Inspect current department assignment and available system departments.',
    currentDepartment: 'Current Department',
    newDepartment: 'New Department',
    selectDepartmentOption: '-- Select department --',
    deptAdminRuleNote:
      'Administrator accounts operate across all departments and cannot be assigned to a single department.',
    deptMissingApiNotice:
      'Changing an existing user department is currently unavailable. Please contact the system administrator.',
    // Activate / Deactivate modal (Feature 4)
    statusModalTitleActivate: 'Activate Account',
    statusModalTitleDeactivate: 'Deactivate Account',
    statusModalSubtitle: 'Manage account access while preserving all user history and linked records.',
    currentAccountStatus: 'Current Status',
    targetAccountStatus: 'Target Status',
    deactivateWarning:
      'Deactivating this account will prevent the user from signing in. Existing reports and work orders will be preserved.',
    statusMissingColNotice:
      'Account status management is currently unavailable.',
    statusMissingApiNotice:
      'Account activation and deactivation are currently unavailable. Please contact the system administrator.',
    // View Permissions drawer (Feature 5)
    permissionsModalTitle: 'Effective Permissions',
    permissionsModalSubtitle: 'Overview of the permissions associated with this account.',
    permissionsAccuracyBanner:
      'Verification note: Effective permissions are enforced server-side. Because no live user-permissions endpoint exists in the backend, this view reflects verified frontend and backend role policies rather than dynamically queried server flags.',
    inactiveOverrideWarning:
      'This account is inactive and cannot access the system.',
    schemaActiveUnknownNote:
      'Account active status (is_active) is unavailable in the current database schema; runtime activation enforcement cannot be verified from frontend state.',
    legacyAuthorityNote:
      'Legacy role "authority" is deprecated: backend normalizeRole() treats it as "employee" at runtime, while the Admin Dashboard login gate admits active admin, department_manager, and employee staff (Users & Permissions remains admin-only).',
    missingDeptStaffWarning:
      'This department-scoped role has no department_id assigned. Backend staff endpoints return 403 FORBIDDEN until a department is assigned.',
    permGranted: 'Granted',
    permDenied: 'Denied',
    permScoped: 'Department Scoped',
    permUnknown: 'Unknown / Not Available',
    // Categories
    catUserManagement: 'User Management',
    catReportsManagement: 'Reports Management',
    catGisAccess: 'GIS Access',
    catNotifications: 'Notifications',
    catWorkOrders: 'Work Orders',
    catDepartmentScope: 'Department Scope',
    catAssignmentPermissions: 'Assignment Permissions',
    catReviewApproval: 'Review / Approval Permissions',
    // Activity History drawer (Feature 6)
    activityModalTitle: 'Activity History',
    activityModalSubtitle: 'Account audit events and administrative change history.',
    noActivityFound: 'No Activity Found',
    activityUnavailableDesc:
      'User activity history is currently unavailable.',
    profileMetadataSection: 'Recorded Profile Metadata',
    expectedAuditFieldsTitle: 'Activity History Details',
    colTimestamp: 'Date & Time',
    colAction: 'Action Performed',
    colActor: 'Actor',
    colTarget: 'Target User',
    colPrevValue: 'Previous Value',
    colNewValue: 'New Value',
    colReason: 'Reason',
    securityFooterNote:
      'Security note: Account creation and employee promotions are enforced by server-side authorization. Operations lacking backend endpoints remain safely disabled.',
  },
  ar: {
    eyebrow: 'إدارة الوصول',
    title: 'المستخدمون والصلاحيات',
    subtitle: 'إدارة دليل المستخدمين، وحسابات الموظفين، والأدوار، والأقسام، وسياسات الوصول المعتمدة.',
    addUser: 'إضافة مستخدم',
    refreshList: 'تحديث القائمة',
    totalUsers: 'إجمالي المستخدمين',
    adminAccounts: 'حسابات الإدارة',
    departmentStaff: 'موظفو الأقسام',
    citizenAccounts: 'حسابات المواطنين',
    directoryTitle: 'دليل المستخدمين',
    directorySubtitle: 'ابحث بالاسم أو البريد الإلكتروني أو الرقم القومي أو معرّف الحساب، أو صفِّ حسب الدور والقسم.',
    searchPlaceholder: 'ابحث بالاسم، البريد، الرقم القومي، أو المعرّف...',
    allStaff: 'الإدارة والموظفون',
    allRoles: 'كل الأدوار',
    allDepartments: 'كل الأقسام',
    unassignedOnly: 'غير معيّن',
    resetFilters: 'إعادة ضبط الفلاتر',
    colUser: 'المستخدم',
    colEmail: 'البريد الإلكتروني',
    colRole: 'الدور',
    colDepartment: 'القسم',
    colStatus: 'الحالة',
    colActions: 'الإجراءات',
    unnamedUser: 'مستخدم بدون اسم',
    youBadge: 'أنت',
    unassigned: 'غير معيّن',
    statusActive: 'نشط',
    statusInactive: 'موقوف',
    statusUnknown: 'غير متاح',
    roleAdmin: 'مدير النظام',
    roleDepartmentManager: 'مدير قسم',
    roleEmployee: 'موظف',
    roleAuthorityLegacy: 'مسؤول جهة (دور قديم)',
    roleCitizen: 'مواطن',
    loadingUsers: 'جارٍ تحميل المستخدمين...',
    loadUsersError: 'تعذر تحميل المستخدمين. تحقق من جلستك وسياسات الوصول إلى جدول profiles.',
    loadDeptsError: 'تعذر تحميل قائمة الأقسام من قاعدة البيانات.',
    noMatchingUsers: 'لا توجد نتائج مطابقة.',
    manageDrawerTitle: 'إدارة حساب المستخدم',
    manageDrawerSubtitle: 'تعديل البيانات، الدور والقسم، حالة الحساب، الصلاحيات، وسجل النشاط.',
    sectionUserInfo: 'بيانات المستخدم',
    sectionRoleAndDept: 'الدور الوظيفي والقسم',
    sectionAccountStatus: 'حالة الحساب',
    sectionPermissionsAndActivity: 'الصلاحيات وسجل النشاط',
    statusCitizenOnlyNote:
      'إدارة تفعيل وإيقاف حسابات الموظفين غير متاحة حاليًا. يُرجى التواصل مع مسؤول النظام.',
    // Action labels
    editInformation: 'تعديل البيانات',
    changeRole: 'تغيير الدور',
    assignDepartment: 'تعيين القسم',
    activateAccount: 'تفعيل الحساب',
    deactivateAccount: 'إيقاف الحساب',
    viewPermissions: 'تعديل',
    activityHistory: 'سجل النشاط',
    // Common modal controls
    close: 'إغلاق',
    cancel: 'إلغاء',
    saveChanges: 'حفظ التغييرات',
    saving: 'جارٍ الحفظ...',
    notAvailable: 'غير متاح',
    featureUnavailable: 'الميزة غير متاحة',
    // Add User modal
    addTitle: 'إضافة مستخدم جديد',
    addFullName: 'الاسم الكامل',
    addFullNamePlaceholder: 'اكتب الاسم الكامل',
    addEmail: 'البريد الإلكتروني',
    addPassword: 'كلمة المرور المؤقتة',
    addPasswordPlaceholder: '10 أحرف على الأقل',
    addNationalId: 'الرقم القومي',
    addNationalIdPlaceholder: 'أدخل 14 رقمًا',
    addRole: 'دور الحساب',
    addRolePrompt: 'اختر دور الحساب',
    addDepartment: 'القسم المختص',
    addDepartmentPrompt: 'اختر القسم',
    addDepartmentLoading: 'جارٍ تحميل الأقسام...',
    addAdminNoDepartmentHint: 'حسابات مدير النظام لها صلاحية عامة ولا تتبع قسمًا محددًا.',
    createUserBtn: 'إنشاء مستخدم',
    creatingUser: 'جارٍ الإنشاء...',
    createUserSuccess: 'تم إنشاء حساب المستخدم بنجاح.',
    sessionExpired: 'انتهت جلسة الدخول. يرجى تسجيل الدخول مرة أخرى.',
    showPassword: 'إظهار كلمة المرور',
    hidePassword: 'إخفاء كلمة المرور',
    pwRuleLength: 'من 10 إلى 128 حرفًا',
    pwRuleUpper: 'حرف إنجليزي كبير واحد على الأقل (A–Z)',
    pwRuleLower: 'حرف إنجليزي صغير واحد على الأقل (a–z)',
    pwRuleSpecial: 'رمز خاص واحد على الأقل (!@#$...)',
    // Create User validation & error messages
    valFullNameRequired: 'يرجى إدخال الاسم الكامل.',
    valFullNameShort: 'الاسم الكامل يجب أن يحتوي على حرفين على الأقل.',
    valFullNameLong: 'الاسم الكامل يجب ألا يتجاوز 120 حرفًا.',
    valEmailInvalid: 'البريد الإلكتروني غير صحيح.',
    valEmailAlreadyExists: 'هذا البريد الإلكتروني مسجل بالفعل.',
    valPasswordTooShort: 'كلمة المرور يجب أن تحتوي على 10 أحرف على الأقل.',
    valPasswordTooLong: 'كلمة المرور يجب ألا تتجاوز 128 حرفًا.',
    valPasswordUppercase: 'يجب أن تحتوي كلمة المرور على حرف إنجليزي كبير واحد على الأقل (A–Z).',
    valPasswordLowercase: 'يجب أن تحتوي كلمة المرور على حرف إنجليزي صغير واحد على الأقل (a–z).',
    valPasswordSpecial: 'يجب أن تحتوي كلمة المرور على رمز خاص واحد على الأقل.',
    valPasswordPolicy: 'كلمة المرور يجب أن تكون من 10 إلى 128 حرفًا وتحتوي على حرف كبير وحرف صغير ورمز خاص.',
    valNationalIdInvalid: 'الرقم القومي يجب أن يتكون من 14 رقمًا.',
    valNationalIdAlreadyExists: 'هذا الرقم القومي مسجل بالفعل.',
    valRoleRequired: 'يرجى اختيار الدور.',
    valRoleInvalid: 'يرجى اختيار دور وظيفي صالح.',
    valDepartmentRequired: 'يرجى اختيار القسم.',
    valDepartmentInvalid: 'القسم المختار غير صالح أو غير متاح.',
    errUserCreationFailed: 'تعذر إنشاء الحساب. يرجى المحاولة مرة أخرى.',
    errProfileCreationFailed: 'تعذر تهيئة ملف الحساب. يرجى التواصل مع مسؤول النظام.',
    errDepartmentLookupFailed: 'تعذر التحقق من القسم المختار حاليًا. يرجى المحاولة مرة أخرى.',
    errCreateForbidden: 'ليس لديك صلاحية تنفيذ هذا الإجراء.',
    errRateLimit: 'تم تجاوز عدد المحاولات المسموح به. يرجى الانتظار والمحاولة مرة أخرى.',
    errNetwork: 'تعذر الاتصال بالخادم. تحقق من اتصال الإنترنت وحاول مرة أخرى.',
    errServer: 'حدث خطأ غير متوقع في الخادم. يرجى المحاولة مرة أخرى.',
    errInvalidRequest: 'يرجى مراجعة الحقول المحددة والمحاولة مرة أخرى.',
    // Edit User modal (Feature 1)
    editModalTitle: 'تعديل بيانات المستخدم',
    editModalSubtitle: 'تحديث اسم العرض ومراجعة بيانات الحساب للقراءة فقط.',
    displayNameLabel: 'اسم العرض',
    displayNamePlaceholder: 'أدخل اسم العرض',
    readOnlyDetails: 'بيانات الحساب (للقراءة فقط)',
    emailLabel: 'البريد الإلكتروني',
    nationalIdLabel: 'الرقم القومي',
    phoneLabel: 'رقم الهاتف',
    userIdLabel: 'معرّف الحساب',
    createdAtLabel: 'تاريخ إنشاء الحساب',
    currentRoleLabel: 'الدور الحالي',
    currentDeptLabel: 'القسم الحالي',
    nameValidationEmpty: 'لا يمكن أن يكون اسم العرض فارغًا.',
    nameValidationShort: 'يجب أن يتكون اسم العرض من حرفين على الأقل.',
    nameValidationLong: 'يجب ألا يتجاوز اسم العرض 120 حرفًا.',
    nameUnchanged: 'لم يتم إجراء أي تغيير على اسم العرض.',
    editSuccess: 'تم تحديث اسم العرض بنجاح.',
    editGenericError: 'تعذر تحديث اسم العرض. يرجى المحاولة مرة أخرى.',
    deptUnchanged: 'لم يتم تغيير القسم.',
    deptUpdateSuccess: 'تم تحديث القسم بنجاح.',
    deptUpdateError: 'تعذر تحديث القسم. يرجى المحاولة مرة أخرى.',
    deptActiveWorkOrdersError: 'لا يمكن تغيير القسم لوجود أوامر عمل نشطة مسندة لهذا المستخدم.',
    statusActivateSuccess: 'تم تفعيل الحساب بنجاح.',
    statusDeactivateSuccess: 'تم إيقاف الحساب بنجاح.',
    cannotDeactivateSelf: 'لا يمكنك إيقاف حسابك الحالي.',
    statusUpdateError: 'تعذر تحديث حالة الحساب. يرجى المحاولة مرة أخرى.',
    rolePromoteConflict: 'تم تعديل دور أو قسم المستخدم بالتزامن. يرجى التحديث والمحاولة مرة أخرى.',
    rolePromoteInvalid: 'هذا المستخدم لا يستوفي شروط الترقية.',
    roleTransitionNotAllowed:
      'تغيير هذا الدور غير متاح حاليًا. يُرجى مراجعة الأدوار المتاحة.',
    cannotChangeOwnRole: 'لا يمكن لمسؤول النظام تغيير دوره الشخصي.',
    roleUserNotFound: 'تعذر العثور على حساب المستخدم المستهدف.',
    roleUnchanged: 'الدور المختار مطابق لدور المستخدم الحالي.',
    rolePromoteError: 'تعذر تحديث دور المستخدم. يرجى المحاولة مرة أخرى.',
    // Change Role modal (Feature 2)
    roleModalTitle: 'تغيير دور المستخدم',
    roleModalSubtitle: 'اختر الدور المطلوب وأرسل الطلب عبر PATCH /v1/auth/users/:id/role.',
    currentRole: 'الدور الحالي',
    newRole: 'الدور الجديد',
    selectTargetRoleLabel: 'الدور المستهدف',
    optionalDeptForRoleLabel: 'القسم المعيّن (عند عدم التعيين)',
    keepCurrentDepartmentOption: '-- الإبقاء على الوضع الحالي --',
    roleSupportedPromoteHint:
      'ترقية الموظف المعيّن بقسم إلى مدير قسم مدعومة حاليًا عبر واجهة الخادم (PATCH /v1/auth/users/:id/role).',
    roleMissingDeptBlock:
      'يتطلب الخادم وجود قسم معيّن مسبقًا قبل ترقية الموظف إلى مدير قسم (400 INVALID_DEPARTMENT).',
    roleUnsupportedTransitionNotice:
      'يمكن حاليًا ترقية الموظفين الذين لديهم قسم معين إلى مديري أقسام فقط.',
    roleSelfChangeBlocked:
      'لا يسمح الخادم بتغيير دورك الشخصي (400 CANNOT_CHANGE_OWN_ROLE).',
    roleConfirmCheckbox: 'أؤكد تغيير دور هذا المستخدم من {from} إلى {to}.',
    confirmRoleChange: 'تأكيد تغيير الدور',
    promoting: 'جارٍ تحديث الدور...',
    rolePromoteSuccess: 'تمت ترقية المستخدم إلى مدير قسم بنجاح.',
    roleUpdateSuccess: 'تم تحديث دور المستخدم بنجاح.',
    // Assign Department modal (Feature 3)
    deptModalTitle: 'تعيين القسم',
    deptModalSubtitle: 'عرض القسم المعين حاليًا وقائمة الأقسام المسجلة في النظام.',
    currentDepartment: 'القسم الحالي',
    newDepartment: 'القسم الجديد',
    selectDepartmentOption: '-- اختر القسم --',
    deptAdminRuleNote:
      'حسابات مدير النظام تعمل على مستوى جميع الأقسام ولا يمكن ربطها بقسم واحد.',
    deptMissingApiNotice:
      'تغيير القسم لمستخدم موجود غير متاح حاليًا. يُرجى التواصل مع مسؤول النظام.',
    // Activate / Deactivate modal (Feature 4)
    statusModalTitleActivate: 'تفعيل الحساب',
    statusModalTitleDeactivate: 'إيقاف الحساب',
    statusModalSubtitle: 'إدارة حالة وصول الحساب مع الحفاظ الكامل على السجلات والتاريخ.',
    currentAccountStatus: 'الحالة الحالية',
    targetAccountStatus: 'الحالة المطلوبة',
    deactivateWarning:
      'سيؤدي إيقاف الحساب إلى منع المستخدم من تسجيل الدخول، مع الاحتفاظ بجميع البلاغات وأوامر العمل السابقة.',
    statusMissingColNotice:
      'إدارة حالة الحساب غير متاحة حاليًا.',
    statusMissingApiNotice:
      'تفعيل الحسابات وإيقافها غير متاح حاليًا. يُرجى التواصل مع مسؤول النظام.',
    // View Permissions drawer (Feature 5)
    permissionsModalTitle: 'عرض الصلاحيات الفعلية',
    permissionsModalSubtitle: 'عرض الصلاحيات المرتبطة بهذا الحساب.',
    permissionsAccuracyBanner:
      'يوضح هذا الملخص الصلاحيات المرتبطة بالدور الحالي. قد تختلف الصلاحيات الفعلية حسب إعدادات الحساب.',
    inactiveOverrideWarning:
      'هذا الحساب غير نشط ولا يمكنه الوصول إلى النظام.',
    schemaActiveUnknownNote:
      'حالة تفعيل الحساب (is_active) غير متوفرة في مخطط قاعدة البيانات الحالي؛ لا يمكن التحقق من حالة التفعيل عبر الواجهة.',
    legacyAuthorityNote:
      'الدور القديم (authority) مهمل: يعامله الخادم كدور "موظف" عبر normalizeRole()، بينما تسمح لوحة التحكم بدخول الأدوار الوظيفية النشطة (مع اقتصار إدارة المستخدمين على admin).',
    missingDeptStaffWarning:
      'هذا الحساب غير مرتبط بقسم حاليًا. يُرجى تعيين قسم للحساب حتى يتمكن من استخدام وظائف الموظفين.',
    permGranted: 'مسموح',
    permDenied: 'غير مسموح',
    permScoped: 'ضمن نطاق القسم',
    permUnknown: 'غير متاح',
    // Categories
    catUserManagement: 'إدارة المستخدمين',
    catReportsManagement: 'إدارة البلاغات',
    catGisAccess: 'خريطة البلاغات (GIS)',
    catNotifications: 'الإشعارات',
    catWorkOrders: 'أوامر العمل',
    catDepartmentScope: 'نطاق القسم',
    catAssignmentPermissions: 'صلاحيات التعيين والتوجيه',
    catReviewApproval: 'صلاحيات المراجعة والاعتماد',
    // Activity History drawer (Feature 6)
    activityModalTitle: 'سجل النشاط',
    activityModalSubtitle: 'سجل التدقيق وتغييرات الحساب الإدارية.',
    noActivityFound: 'لا يوجد سجل نشاط',
    activityUnavailableDesc:
      'سجل نشاط المستخدم غير متاح حاليًا.',
    profileMetadataSection: 'بيانات الملف المسجلة',
    expectedAuditFieldsTitle: 'تفاصيل سجل النشاط',
    colTimestamp: 'التاريخ والوقت',
    colAction: 'الإجراء',
    colActor: 'المنفذ',
    colTarget: 'المستخدم المستهدف',
    colPrevValue: 'القيمة السابقة',
    colNewValue: 'القيمة الجديدة',
    colReason: 'السبب',
    securityFooterNote:
      'ملاحظة أمنية: يتم التحقق من إنشاء الحسابات وترقية الموظفين عبر الخادم. تظل الإجراءات التي تفتقر إلى واجهات برمجية معطلة بأمان.',
  },
} as const

function formatRoleLabel(role: string, language: Language): string {
  const t = copy[language]
  switch (role.toLowerCase()) {
    case 'admin':
      return t.roleAdmin
    case 'department_manager':
      return t.roleDepartmentManager
    case 'employee':
      return t.roleEmployee
    case 'authority':
      return t.roleAuthorityLegacy
    case 'citizen':
      return t.roleCitizen
    default:
      return role
  }
}

function getRolePillClass(role: string): string {
  switch (role.toLowerCase()) {
    case 'admin':
      return 'is-admin'
    case 'department_manager':
      return 'is-manager'
    case 'employee':
      return 'is-employee'
    case 'authority':
      return 'is-legacy'
    default:
      return 'is-citizen'
  }
}

function isStaffRole(role: string): boolean {
  return ['admin', 'department_manager', 'employee', 'authority'].includes(role.toLowerCase())
}

function formatDateTime(iso: string | null | undefined, language: Language): string {
  if (!iso) return copy[language].notAvailable
  try {
    return new Date(iso).toLocaleString(language === 'ar' ? 'ar-EG' : 'en-GB', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return copy[language].notAvailable
  }
}

function buildVerifiedPermissions(
  targetUser: ManagedUser,
  hasIsActiveColumn: boolean,
  language: Language,
): PermissionCategory[] {
  const t = copy[language]
  const isAr = language === 'ar'
  const rawRole = targetUser.role.toLowerCase()
  const effectiveRole = rawRole === 'authority' ? 'employee' : rawRole
  const hasDept = Boolean(targetUser.department_id)
  const isInactive = targetUser.is_active === false

  const isAdmin = effectiveRole === 'admin'
  const isManager = effectiveRole === 'department_manager'
  const isEmployee = effectiveRole === 'employee'
  const isStaff = isAdmin || isManager || isEmployee
  const isCitizen = effectiveRole === 'citizen'
  const isKnownRole = isStaff || isCitizen

  const wrapActive = (base: PermissionStatus): PermissionStatus => {
    if (!isKnownRole) return 'unknown'
    if (isInactive) return 'denied'
    return base
  }

  return [
    {
      id: 'user-management',
      title: t.catUserManagement,
      items: [
        {
          id: 'view-all-profiles',
          label: isAr ? 'عرض دليل جميع المستخدمين (profiles)' : 'View all user profiles',
          source: 'Supabase RLS: "admin read all profiles"',
          status: wrapActive(isAdmin ? 'granted' : 'denied'),
        },
        {
          id: 'create-staff-users',
          label: isAr ? 'إنشاء حسابات الموظفين والإدارة' : 'Create staff & admin accounts',
          source: 'POST /v1/auth/users (requireRole: admin)',
          status: wrapActive(isAdmin ? 'granted' : 'denied'),
        },
        {
          id: 'promote-employee',
          label: isAr ? 'ترقية موظف إلى مدير قسم' : 'Promote employee to department manager',
          source: 'PATCH /v1/auth/users/:id/promote (requireRole: admin)',
          status: wrapActive(isAdmin ? 'granted' : 'denied'),
        },
        {
          id: 'edit-own-name',
          label: isAr ? 'تعديل اسم العرض الشخصي فقط' : 'Update own display name',
          source: 'Supabase RLS: "citizen update own profile"',
          status: !hasIsActiveColumn ? 'unknown' : isInactive ? 'denied' : 'granted',
        },
      ],
    },
    {
      id: 'reports-management',
      title: t.catReportsManagement,
      items: [
        {
          id: 'list-authority-reports',
          label: isAr ? 'استعراض بلاغات الجهات' : 'List authority reports',
          source: 'GET /v1/authority/reports (STAFF_ROLES)',
          status: wrapActive(
            isAdmin ? 'granted' : isManager || isEmployee ? (hasDept ? 'scoped' : 'denied') : 'denied',
          ),
          detail:
            (isManager || isEmployee) && !hasDept
              ? isAr ? 'يتطلب وجود قسم معيّن (403 بدونه)' : 'Requires department_id (403 otherwise)'
              : undefined,
        },
        {
          id: 'update-report-status',
          label: isAr ? 'تحديث حالة البلاغ وحالة الإجراء' : 'Update report & action status',
          source: 'PATCH /v1/authority/reports/:id/status & /action-status',
          status: wrapActive(
            isAdmin ? 'granted' : isManager || isEmployee ? (hasDept ? 'scoped' : 'denied') : 'denied',
          ),
        },
        {
          id: 'view-duplicates',
          label: isAr ? 'عرض البلاغات المكررة المحتملة' : 'Inspect duplicate report candidates',
          source: 'GET /v1/authority/reports/:id/duplicates',
          status: wrapActive(
            isAdmin ? 'granted' : isManager || isEmployee ? (hasDept ? 'scoped' : 'denied') : 'denied',
          ),
        },
        {
          id: 'submit-citizen-report',
          label: isAr ? 'تقديم ومتابعة البلاغات الشخصية' : 'Submit & view personal citizen reports',
          source: 'POST /v1/reports & GET /v1/reports?mine=1',
          status: wrapActive('granted'),
        },
      ],
    },
    {
      id: 'gis-access',
      title: t.catGisAccess,
      items: [
        {
          id: 'admin-dashboard-login',
          label: isAr ? 'الدخول إلى لوحة تحكم الإدارة (بما في ذلك خريطة GIS)' : 'Sign in to Admin Dashboard (incl. GIS Map)',
          source: 'App.tsx isStaffRole(normalizeRole(profile.role))',
          status: wrapActive(isStaff ? 'granted' : 'denied'),
        },
        {
          id: 'gis-reports-feed',
          label: isAr ? 'قراءة بيانات البلاغات المكانية من واجهة الجهات' : 'Read authority report feed powering GIS map',
          source: 'GET /v1/authority/reports',
          status: wrapActive(
            isAdmin ? 'granted' : isManager || isEmployee ? (hasDept ? 'scoped' : 'denied') : 'denied',
          ),
        },
      ],
    },
    {
      id: 'notifications',
      title: t.catNotifications,
      items: [
        {
          id: 'read-own-notifications',
          label: isAr ? 'قراءة الإشعارات الخاصة وتحديدها كمقروءة' : 'Read & mark own notifications as read',
          source: 'GET /v1/notifications & POST /v1/notifications/read',
          status: !hasIsActiveColumn && !isInactive ? 'unknown' : isInactive ? 'denied' : 'granted',
        },
      ],
    },
    {
      id: 'work-orders',
      title: t.catWorkOrders,
      items: [
        {
          id: 'view-work-orders',
          label: isAr ? 'عرض أوامر العمل وسجلها' : 'View work orders & lifecycle events',
          source: 'GET /v1/work-orders & /:id/events',
          status: wrapActive(
            isAdmin
              ? 'granted'
              : isManager
                ? hasDept ? 'scoped' : 'denied'
                : isEmployee
                  ? hasDept ? 'scoped' : 'denied'
                  : 'denied',
          ),
          detail: isEmployee && hasDept
            ? isAr ? 'يقتصر على الأوامر المسندة للموظف في قسمه' : 'Restricted to orders assigned to this employee in their department'
            : undefined,
        },
        {
          id: 'create-cancel-wo',
          label: isAr ? 'إنشاء وإلغاء أوامر العمل' : 'Create & cancel work orders',
          source: 'POST /v1/work-orders & /:id/cancel',
          status: wrapActive(
            isAdmin ? 'granted' : isManager ? (hasDept ? 'scoped' : 'denied') : 'denied',
          ),
        },
        {
          id: 'execute-upload-evidence',
          label: isAr ? 'بدء التنفيذ ورفع صور إتمام الإصلاح' : 'Start assigned order & upload repair evidence',
          source: 'POST /v1/work-orders/:id/start, /evidence-url, /submit',
          status: wrapActive(isEmployee && hasDept ? 'scoped' : 'denied'),
        },
      ],
    },
    {
      id: 'department-scope',
      title: t.catDepartmentScope,
      items: [
        {
          id: 'cross-department-visibility',
          label: isAr ? 'الوصول الشامل لجميع الأقسام' : 'Cross-department global visibility',
          source: 'backend/src/middleware/roles.ts (isDepartmentScoped)',
          status: wrapActive(isAdmin ? 'granted' : 'denied'),
        },
        {
          id: 'single-department-scope',
          label: isAr ? 'تقييد الوصول بالقسم المعيّن (department_id)' : 'Scoped strictly to assigned department_id',
          source: 'backend/src/middleware/roles.ts (isDepartmentScoped)',
          status: !isKnownRole
            ? 'unknown'
            : isInactive
              ? 'denied'
              : isManager || isEmployee
                ? hasDept ? 'scoped' : 'denied'
                : 'denied',
        },
      ],
    },
    {
      id: 'assignment-permissions',
      title: t.catAssignmentPermissions,
      items: [
        {
          id: 'reassign-report-department',
          label: isAr ? 'تعيين أو إعادة توجيه البلاغات بين الأقسام' : 'Assign or reassign reports to departments',
          source: 'POST /v1/authority/reports/:id/assign (requireRole: admin)',
          status: wrapActive(isAdmin ? 'granted' : 'denied'),
        },
        {
          id: 'assign-work-order',
          label: isAr ? 'إسناد أمر العمل لموظف ميداني' : 'Assign work orders to field employees',
          source: 'POST /v1/work-orders/:id/assign (MANAGER_ROLES)',
          status: wrapActive(
            isAdmin ? 'granted' : isManager ? (hasDept ? 'scoped' : 'denied') : 'denied',
          ),
        },
      ],
    },
    {
      id: 'review-approval',
      title: t.catReviewApproval,
      items: [
        {
          id: 'review-work-order',
          label: isAr ? 'مراجعة واعتماد أو رفض أدلة أوامر العمل' : 'Approve or reject submitted work order evidence',
          source: 'POST /v1/work-orders/:id/review (MANAGER_ROLES)',
          status: wrapActive(
            isAdmin ? 'granted' : isManager ? (hasDept ? 'scoped' : 'denied') : 'denied',
          ),
        },
        {
          id: 'override-report-transitions',
          label: isAr ? 'تجاوز قيود انتقالات حالة البلاغات' : 'Override report workflow status transitions',
          source: 'authority/service.ts updateReportStatus (user.role === "admin")',
          status: wrapActive(isAdmin ? 'granted' : 'denied'),
        },
        {
          id: 'runtime-account-flag',
          label: isAr ? 'التحقق من حالة تفعيل الحساب في الخادم (is_active)' : 'Server-side account active flag check (is_active)',
          source: 'backend/src/middleware/auth.ts',
          status: !hasIsActiveColumn ? 'unknown' : isInactive ? 'denied' : 'granted',
        },
      ],
    },
  ]
}

export default function UsersPermissions({
  user,
  language,
  onCurrentUserProfileUpdate,
}: UsersPermissionsProps) {
  const t = copy[language]
  const isAr = language === 'ar'

  // ── Directory State ────────────────────────────────────────────────────────
  const [managedUsers, setManagedUsers] = useState<ManagedUser[]>([])
  const [usersLoading, setUsersLoading] = useState(true)
  const [usersError, setUsersError] = useState('')
  const [hasIsActiveColumn, setHasIsActiveColumn] = useState(true)

  const [departments, setDepartments] = useState<DepartmentOption[]>([])
  const [departmentsLoading, setDepartmentsLoading] = useState(true)
  const [departmentsError, setDepartmentsError] = useState('')

  // Filters
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('staff')
  const [departmentFilter, setDepartmentFilter] = useState('all')

  // Feedback Banner (used solely when Add User modal closes on completion)
  const [bannerSuccessKey, setBannerSuccessKey] = useState<ActionFeedbackKey | null>(null)

  // Unified Manage Drawer collapsible inspection toggles
  const [showManagePermissions, setShowManagePermissions] = useState(false)
  const [showManageActivity, setShowManageActivity] = useState(false)

  // Modal state
  const [modal, setModal] = useState<ModalState>({ type: 'none' })

  // Add User modal fields
  const [newFullName, setNewFullName] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [newNationalId, setNewNationalId] = useState('')
  const [newRole, setNewRole] = useState<'' | 'admin' | 'department_manager' | 'employee'>('')
  const [newDepartmentId, setNewDepartmentId] = useState('')
  const [creatingUser, setCreatingUser] = useState(false)
  const [createFieldErrors, setCreateFieldErrors] = useState<
    Partial<Record<CreateFieldName, CreateFieldErrorKey>>
  >({})
  const [createGeneralError, setCreateGeneralError] = useState<CreateGeneralErrorKey | null>(null)

  const fullNameInputRef = useRef<HTMLInputElement | null>(null)
  const emailInputRef = useRef<HTMLInputElement | null>(null)
  const passwordInputRef = useRef<HTMLInputElement | null>(null)
  const nationalIdInputRef = useRef<HTMLInputElement | null>(null)
  const roleSelectRef = useRef<HTMLSelectElement | null>(null)
  const departmentSelectRef = useRef<HTMLSelectElement | null>(null)

  // Edit User modal fields (Feature 1)
  const [editDisplayName, setEditDisplayName] = useState('')
  const [editSaving, setEditSaving] = useState(false)
  const [editErrorKey, setEditErrorKey] = useState<ActionFeedbackKey | null>(null)
  const [editSuccessKey, setEditSuccessKey] = useState<ActionFeedbackKey | null>(null)

  // Change Role modal fields (Feature 2)
  const [roleTargetRole, setRoleTargetRole] = useState<'employee' | 'department_manager' | 'admin' | 'citizen'>('department_manager')
  const [roleTargetDeptId, setRoleTargetDeptId] = useState('')
  const [roleConfirmed, setRoleConfirmed] = useState(false)
  const [roleSaving, setRoleSaving] = useState(false)
  const [roleErrorKey, setRoleErrorKey] = useState<ActionFeedbackKey | null>(null)
  const [roleSuccessKey, setRoleSuccessKey] = useState<ActionFeedbackKey | null>(null)

  // Department assignment state (Feature 3)
  const [selectedDeptId, setSelectedDeptId] = useState('')
  const [deptSaving, setDeptSaving] = useState(false)
  const [deptErrorKey, setDeptErrorKey] = useState<ActionFeedbackKey | null>(null)
  const [deptSuccessKey, setDeptSuccessKey] = useState<ActionFeedbackKey | null>(null)

  // Account activation/deactivation state (Feature 4)
  const [statusSaving, setStatusSaving] = useState(false)
  const [statusErrorKey, setStatusErrorKey] = useState<ActionFeedbackKey | null>(null)
  const [statusSuccessKey, setStatusSuccessKey] = useState<ActionFeedbackKey | null>(null)

  // ── Data Loaders ───────────────────────────────────────────────────────────

  const fetchDepartmentsData = useCallback(async () => {
    const { data, error } = await supabase
      .from('departments')
      .select('id, name, slug, description')
      .order('name', { ascending: true })

    if (error) throw error
    return (data ?? []) as DepartmentOption[]
  }, [])

  const fetchUsersData = useCallback(async () => {
    const fullCols =
      'id, role, full_name, display_name, email, national_id, phone_number, department_id, created_at, is_active'
    const fallbackCols =
      'id, role, full_name, display_name, email, national_id, phone_number, department_id, created_at'

    const primary = await supabase
      .from('profiles')
      .select(fullCols)
      .order('created_at', { ascending: false })

    if (!primary.error) {
      return {
        users: (primary.data ?? []) as ManagedUser[],
        hasIsActive: true,
      }
    }

    // If is_active migration is not applied on the live DB yet, fall back cleanly
    if (/is_active/i.test(primary.error.message || '')) {
      const secondary = await supabase
        .from('profiles')
        .select(fallbackCols)
        .order('created_at', { ascending: false })

      if (secondary.error) {
        throw secondary.error
      }

      return {
        users: (secondary.data ?? []) as ManagedUser[],
        hasIsActive: false,
      }
    }

    throw primary.error
  }, [])

  const loadDepartments = useCallback(async () => {
    setDepartmentsLoading(true)
    setDepartmentsError('')
    try {
      const list = await fetchDepartmentsData()
      setDepartments(list)
    } catch (err) {
      setDepartments([])
      setDepartmentsError((err as Error).message || t.loadDeptsError)
    } finally {
      setDepartmentsLoading(false)
    }
  }, [fetchDepartmentsData, t.loadDeptsError])

  const loadUsers = useCallback(async () => {
    setUsersLoading(true)
    setUsersError('')
    try {
      const result = await fetchUsersData()
      setHasIsActiveColumn(result.hasIsActive)
      setManagedUsers(result.users)
    } catch {
      setManagedUsers([])
      setUsersError(t.loadUsersError)
    } finally {
      setUsersLoading(false)
    }
  }, [fetchUsersData, t.loadUsersError])

  const refreshAll = useCallback(async () => {
    await Promise.all([loadUsers(), loadDepartments()])
  }, [loadUsers, loadDepartments])

  useEffect(() => {
    let active = true

    async function loadInitial() {
      const [usersOutcome, deptsOutcome] = await Promise.allSettled([
        fetchUsersData(),
        fetchDepartmentsData(),
      ])

      if (!active) return

      if (usersOutcome.status === 'fulfilled') {
        setHasIsActiveColumn(usersOutcome.value.hasIsActive)
        setManagedUsers(usersOutcome.value.users)
        setUsersError('')
      } else {
        setManagedUsers([])
        setUsersError(t.loadUsersError)
      }
      setUsersLoading(false)

      if (deptsOutcome.status === 'fulfilled') {
        setDepartments(deptsOutcome.value)
        setDepartmentsError('')
      } else {
        setDepartments([])
        setDepartmentsError(
          (deptsOutcome.reason as Error | undefined)?.message || t.loadDeptsError,
        )
      }
      setDepartmentsLoading(false)
    }

    void loadInitial()

    return () => {
      active = false
    }
  }, [fetchUsersData, fetchDepartmentsData, t.loadUsersError, t.loadDeptsError])

  // Close active modal on Escape (unless busy saving)
  useEffect(() => {
    if (modal.type === 'none') return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === 'Escape' &&
        !creatingUser &&
        !editSaving &&
        !roleSaving &&
        !deptSaving &&
        !statusSaving
      ) {
        setModal({ type: 'none' })
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [modal.type, creatingUser, editSaving, roleSaving, deptSaving, statusSaving])

  // ── Derived Lookups & Filtering ────────────────────────────────────────────

  const departmentsById = useMemo(() => {
    const map = new Map<string, DepartmentOption>()
    for (const dept of departments) {
      map.set(dept.id, dept)
    }
    return map
  }, [departments])

  const getUserDepartmentLabel = useCallback(
    (departmentId: string | null | undefined) => {
      if (!departmentId) return t.unassigned
      const dept = departmentsById.get(departmentId)
      return dept ? translateDepartment(dept.name, language) : departmentId
    },
    [departmentsById, language, t.unassigned],
  )

  const distinctRoles = useMemo(() => {
    const set = new Set<string>()
    for (const u of managedUsers) {
      if (u.role) set.add(u.role)
    }
    return Array.from(set).sort()
  }, [managedUsers])

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase()
    return managedUsers.filter((u) => {
      const displayName = (u.display_name || u.full_name || '').toLowerCase()
      const email = (u.email || '').toLowerCase()
      const natId = (u.national_id || '').toLowerCase()
      const deptLabel = getUserDepartmentLabel(u.department_id).toLowerCase()

      const matchesSearch =
        !q ||
        displayName.includes(q) ||
        email.includes(q) ||
        natId.includes(q) ||
        u.id.toLowerCase().includes(q) ||
        deptLabel.includes(q)

      const roleLower = u.role.toLowerCase()
      const matchesRole =
        roleFilter === 'all' ||
        (roleFilter === 'staff' ? isStaffRole(roleLower) : u.role === roleFilter)

      const matchesDept =
        departmentFilter === 'all' ||
        (departmentFilter === 'unassigned'
          ? !u.department_id
          : u.department_id === departmentFilter)

      return matchesSearch && matchesRole && matchesDept
    })
  }, [managedUsers, search, roleFilter, departmentFilter, getUserDepartmentLabel])

  const kpiStats = useMemo(() => {
    const total = managedUsers.length
    const admins = managedUsers.filter((u) => u.role.toLowerCase() === 'admin').length
    const staff = managedUsers.filter((u) =>
      ['department_manager', 'employee', 'authority'].includes(u.role.toLowerCase()),
    ).length
    const citizens = managedUsers.filter((u) => u.role.toLowerCase() === 'citizen').length
    return { total, admins, staff, citizens }
  }, [managedUsers])

  // ── Modal Openers ──────────────────────────────────────────────────────────

  function openAddModal() {
    setBannerSuccessKey(null)
    setCreateFieldErrors({})
    setCreateGeneralError(null)
    setNewFullName('')
    setNewEmail('')
    setNewPassword('')
    setShowNewPassword(false)
    setNewNationalId('')
    setNewRole('')
    setNewDepartmentId('')
    setModal({ type: 'add' })
  }

  function openManageModal(target: ManagedUser) {
    setBannerSuccessKey(null)

    // User Information state
    setEditDisplayName(target.display_name || target.full_name || '')
    setEditErrorKey(null)
    setEditSuccessKey(null)

    // Role change state
    const normalizedCurrent =
      target.role.toLowerCase() === 'authority' ? 'employee' : target.role.toLowerCase()
    setRoleTargetRole(normalizedCurrent === 'employee' ? 'department_manager' : 'employee')
    setRoleTargetDeptId(target.department_id || '')
    setRoleConfirmed(false)
    setRoleErrorKey(null)
    setRoleSuccessKey(null)

    // Department assignment state
    setSelectedDeptId(target.department_id || '')
    setDeptErrorKey(null)
    setDeptSuccessKey(null)

    // Account status state
    setStatusErrorKey(null)
    setStatusSuccessKey(null)

    // Collapsible sections reset
    setShowManagePermissions(false)
    setShowManageActivity(false)

    setModal({ type: 'manage', user: target })
  }

  // ── Submit Handlers ────────────────────────────────────────────────────────

  function focusFirstInvalidCreateField(
    errors: Partial<Record<CreateFieldName, CreateFieldErrorKey>>,
  ) {
    const refMap: Record<CreateFieldName, { current: HTMLElement | null }> = {
      full_name: fullNameInputRef,
      email: emailInputRef,
      password: passwordInputRef,
      national_id: nationalIdInputRef,
      role: roleSelectRef,
      department_id: departmentSelectRef,
    }
    for (const field of CREATE_FIELD_ORDER) {
      if (errors[field] && refMap[field].current) {
        refMap[field].current?.focus()
        break
      }
    }
  }

  function updateCreateFieldValue(
    field: CreateFieldName,
    nextPartial: Partial<CreateFormValues>,
  ) {
    const currentValues: CreateFormValues = {
      full_name: newFullName,
      email: newEmail,
      password: newPassword,
      national_id: newNationalId,
      role: newRole,
      department_id: newDepartmentId,
      ...nextPartial,
    }

    setCreateGeneralError(null)
    setCreateFieldErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      const revalidated = validateSingleCreateField(field, currentValues)
      if (revalidated) {
        next[field] = revalidated
      } else {
        delete next[field]
      }
      return next
    })
  }

  async function handleCreateUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (creatingUser) return

    setCreateGeneralError(null)

    const values: CreateFormValues = {
      full_name: newFullName,
      email: newEmail,
      password: newPassword,
      national_id: newNationalId,
      role: newRole,
      department_id: newDepartmentId,
    }

    const clientErrors = validateAllCreateFields(values)
    if (Object.keys(clientErrors).length > 0) {
      setCreateFieldErrors(clientErrors)
      focusFirstInvalidCreateField(clientErrors)
      return
    }

    setCreateFieldErrors({})
    setCreatingUser(true)
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
      const token = sessionData.session?.access_token
      if (sessionError || !token) {
        setCreateGeneralError('sessionExpired')
        return
      }

      const payload: Record<string, string> = {
        full_name: newFullName.trim(),
        email: newEmail.trim().toLowerCase(),
        password: newPassword,
        role: newRole,
        national_id: toWesternDigits(newNationalId.trim()),
      }
      if (newRole !== 'admin') {
        payload.department_id = newDepartmentId
      }

      await adminApiClient<{
        user: {
          id: string
          email: string
          full_name: string
          role: string
          department_id: string | null
        }
      }>('/v1/auth/users', {
        token,
        method: 'POST',
        body: JSON.stringify(payload),
      })

      await loadUsers()
      setBannerSuccessKey('createUserSuccess')
      setModal({ type: 'none' })
    } catch (err) {
      const mapped = mapCreateUserApiError(err)
      setCreateFieldErrors(mapped.fieldErrors)
      setCreateGeneralError(mapped.generalError)
      if (Object.keys(mapped.fieldErrors).length > 0) {
        focusFirstInvalidCreateField(mapped.fieldErrors)
      }
    } finally {
      setCreatingUser(false)
    }
  }

  async function handleSaveEditUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (modal.type !== 'manage' || editSaving) return

    setEditErrorKey(null)
    setEditSuccessKey(null)

    const target = modal.user
    const currentName = (target.display_name || target.full_name || '').trim()
    const trimmed = editDisplayName.trim()

    if (!trimmed) {
      setEditErrorKey('nameValidationEmpty')
      return
    }
    if (trimmed.length < 2) {
      setEditErrorKey('nameValidationShort')
      return
    }
    if (trimmed.length > 120) {
      setEditErrorKey('nameValidationLong')
      return
    }
    if (trimmed === currentName) {
      setEditErrorKey('nameUnchanged')
      return
    }

    setEditSaving(true)
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
      const token = sessionData.session?.access_token
      if (sessionError || !token) {
        setEditErrorKey('sessionExpired')
        return
      }

      const result = await adminApiClient<{ user: ManagedUser }>(
        `/v1/auth/users/${target.id}`,
        {
          method: 'PATCH',
          token,
          body: JSON.stringify({ display_name: trimmed }),
        },
      )

      await loadUsers()
      if (target.id === user.id) {
        onCurrentUserProfileUpdate?.({ display_name: trimmed })
      }
      setModal({ type: 'manage', user: { ...target, ...result.user } })
      setEditSuccessKey('editSuccess')
    } catch (err) {
      setEditErrorKey(mapActionApiError(err, 'editGenericError'))
    } finally {
      setEditSaving(false)
    }
  }

  async function handleSaveDepartment(target: ManagedUser) {
    if (deptSaving) return
    setDeptErrorKey(null)
    setDeptSuccessKey(null)

    const nextDeptId = selectedDeptId || null
    if (nextDeptId === (target.department_id || null)) {
      setDeptErrorKey('deptUnchanged')
      return
    }

    setDeptSaving(true)
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
      const token = sessionData.session?.access_token
      if (sessionError || !token) {
        setDeptErrorKey('sessionExpired')
        return
      }

      const result = await adminApiClient<{ user: ManagedUser }>(
        `/v1/auth/users/${target.id}`,
        {
          method: 'PATCH',
          token,
          body: JSON.stringify({ department_id: nextDeptId }),
        },
      )

      await loadUsers()
      setModal({ type: 'manage', user: { ...target, ...result.user } })
      setDeptSuccessKey('deptUpdateSuccess')
    } catch (err) {
      setDeptErrorKey(mapActionApiError(err, 'deptUpdateError'))
    } finally {
      setDeptSaving(false)
    }
  }

  async function handleToggleStatus(target: ManagedUser) {
    if (statusSaving) return
    setStatusErrorKey(null)
    setStatusSuccessKey(null)

    const nextIsActive = target.is_active === false
    setStatusSaving(true)
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
      const token = sessionData.session?.access_token
      if (sessionError || !token) {
        setStatusErrorKey('sessionExpired')
        return
      }

      const result = await adminApiClient<{ user: ManagedUser }>(
        `/v1/auth/users/${target.id}/status`,
        {
          method: 'PATCH',
          token,
          body: JSON.stringify({ is_active: nextIsActive }),
        },
      )

      await loadUsers()
      setModal({ type: 'manage', user: { ...target, ...result.user } })
      setStatusSuccessKey(nextIsActive ? 'statusActivateSuccess' : 'statusDeactivateSuccess')
    } catch (err) {
      setStatusErrorKey(mapActionApiError(err, 'statusUpdateError'))
    } finally {
      setStatusSaving(false)
    }
  }

  async function handlePromoteRole(target: ManagedUser) {
    if (!roleConfirmed || roleSaving) return
    const normalizedCurrent = target.role.toLowerCase() === 'authority' ? 'employee' : target.role.toLowerCase()
    if (roleTargetRole === normalizedCurrent) {
      setRoleErrorKey('roleUnchanged')
      return
    }
    setRoleErrorKey(null)
    setRoleSuccessKey(null)
    setRoleSaving(true)

    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
      const token = sessionData.session?.access_token
      if (sessionError || !token) {
        setRoleErrorKey('sessionExpired')
        return
      }

      const payload: { role: string; department_id?: string } = { role: roleTargetRole }
      if (roleTargetDeptId && roleTargetDeptId !== (target.department_id || '')) {
        payload.department_id = roleTargetDeptId
      }

      const result = await adminApiClient<{
        user: {
          id: string
          role: string
          department_id: string | null
          email?: string | null
          full_name?: string | null
        }
      }>(`/v1/auth/users/${target.id}/role`, {
        token,
        method: 'PATCH',
        body: JSON.stringify(payload),
      })

      await loadUsers()
      setModal({
        type: 'manage',
        user: {
          ...target,
          role: result.user.role,
          department_id: result.user.department_id,
        },
      })
      setRoleConfirmed(false)
      setRoleSuccessKey(
        result.user.role === 'department_manager' && normalizedCurrent === 'employee'
          ? 'rolePromoteSuccess'
          : 'roleUpdateSuccess',
      )
    } catch (err) {
      setRoleErrorKey(mapActionApiError(err, 'rolePromoteError'))
    } finally {
      setRoleSaving(false)
    }
  }

  return (
    <section className="users-permissions-page" id="users" dir={isAr ? 'rtl' : 'ltr'}>
      {/* Page Header */}
      <div className="users-permissions-heading">
        <div>
          <p className="users-eyebrow">{t.eyebrow}</p>
          <h2>
            <UsersRound size={22} className="users-heading-icon" aria-hidden="true" />
            <span>{t.title}</span>
          </h2>
          <p>{t.subtitle}</p>
        </div>

        <button
          type="button"
          className="users-add-button"
          onClick={openAddModal}
        >
          <UserPlus size={18} aria-hidden="true" />
          <span>{t.addUser}</span>
        </button>
      </div>

      {/* Transient Success Banner */}
      {bannerSuccessKey && (
        <div className="up-success-banner" role="status">
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>{t[bannerSuccessKey]}</span>
          <button
            type="button"
            className="up-banner-close"
            onClick={() => setBannerSuccessKey(null)}
            aria-label={t.close}
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="users-summary-grid up-summary-4col">
        <article className="users-summary-card cg-kpi-card cg-kpi-card--navy">
          <div className="cg-kpi-top">
            <span className="cg-kpi-label">{t.totalUsers}</span>
            <span className="cg-kpi-icon" aria-hidden="true"><UsersRound size={17} /></span>
          </div>
          <strong className="cg-kpi-value">{kpiStats.total.toLocaleString(isAr ? 'ar-EG' : 'en-US')}</strong>
        </article>
        <article className="users-summary-card cg-kpi-card cg-kpi-card--gold">
          <div className="cg-kpi-top">
            <span className="cg-kpi-label">{t.adminAccounts}</span>
            <span className="cg-kpi-icon" aria-hidden="true"><ShieldCheck size={17} /></span>
          </div>
          <strong className="cg-kpi-value">{kpiStats.admins.toLocaleString(isAr ? 'ar-EG' : 'en-US')}</strong>
        </article>
        <article className="users-summary-card cg-kpi-card cg-kpi-card--teal">
          <div className="cg-kpi-top">
            <span className="cg-kpi-label">{t.departmentStaff}</span>
            <span className="cg-kpi-icon" aria-hidden="true"><Building2 size={17} /></span>
          </div>
          <strong className="cg-kpi-value">{kpiStats.staff.toLocaleString(isAr ? 'ar-EG' : 'en-US')}</strong>
        </article>
        <article className="users-summary-card cg-kpi-card cg-kpi-card--emerald">
          <div className="cg-kpi-top">
            <span className="cg-kpi-label">{t.citizenAccounts}</span>
            <span className="cg-kpi-icon" aria-hidden="true"><UserRound size={17} /></span>
          </div>
          <strong className="cg-kpi-value">{kpiStats.citizens.toLocaleString(isAr ? 'ar-EG' : 'en-US')}</strong>
        </article>
      </div>

      {/* Directory Card */}
      <div className="users-directory-card">
        <div className="users-directory-heading">
          <div>
            <h3>{t.directoryTitle}</h3>
            <p>{t.directorySubtitle}</p>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="users-controls up-controls-grid">
          <div className="up-search-wrap">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.searchPlaceholder}
              aria-label={t.searchPlaceholder}
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            aria-label={t.colRole}
          >
            <option value="staff">{t.allStaff}</option>
            <option value="all">{t.allRoles}</option>
            {distinctRoles.map((r) => (
              <option key={r} value={r}>
                {formatRoleLabel(r, language)}
              </option>
            ))}
          </select>

          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            aria-label={t.colDepartment}
          >
            <option value="all">{t.allDepartments}</option>
            <option value="unassigned">{t.unassignedOnly}</option>
            {departments.map((dept) => (
              <option key={dept.id} value={dept.id}>
                {translateDepartment(dept.name, language)}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="users-refresh-button up-refresh-btn"
            onClick={() => {
              setSearch('')
              setRoleFilter('staff')
              setDepartmentFilter('all')
              void refreshAll()
            }}
            disabled={usersLoading}
          >
            <RefreshCw size={15} className={usersLoading ? 'up-spin' : ''} aria-hidden="true" />
            <span>{t.refreshList}</span>
          </button>
        </div>

        {departmentsError && (
          <div className="up-inline-warning" role="alert">
            <AlertTriangle size={16} aria-hidden="true" />
            <span>{t.loadDeptsError}: {departmentsError}</span>
          </div>
        )}

        {usersLoading && <p className="users-feedback">{t.loadingUsers}</p>}

        {!usersLoading && usersError && (
          <div className="users-error" role="alert">
            {usersError}
          </div>
        )}

        {!usersLoading && !usersError && (
          <div className="users-table-wrap">
            <table className="users-table up-users-table" dir={isAr ? 'rtl' : 'ltr'}>
              <thead>
                <tr>
                  <th>{t.colUser}</th>
                  <th>{t.colEmail}</th>
                  <th>{t.colRole}</th>
                  <th>{t.colDepartment}</th>
                  <th>{t.colStatus}</th>
                  <th>{t.colActions}</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((managedUser) => {
                  const displayName = managedUser.display_name || managedUser.full_name
                  const avatarInitial = (displayName || managedUser.email || managedUser.id)
                    .slice(0, 1)
                    .toUpperCase()
                  const isSelf = managedUser.id === user.id
                  const deptText = getUserDepartmentLabel(managedUser.department_id)
                  const activeState = !hasIsActiveColumn
                    ? 'unknown'
                    : managedUser.is_active === false
                      ? 'inactive'
                      : 'active'

                  return (
                    <tr key={managedUser.id}>
                      <td>
                        <div className="users-name-cell">
                          <span className="users-avatar" aria-hidden="true">
                            {avatarInitial}
                          </span>
                          <div className="up-user-identity">
                            <div className="up-name-row">
                              <span className="users-display-name">
                                {displayName || t.unnamedUser}
                              </span>
                              {isSelf && <span className="up-you-badge">{t.youBadge}</span>}
                            </div>
                            <code className="up-sub-id" dir="ltr">
                              {managedUser.id}
                            </code>
                          </div>
                        </div>
                      </td>

                      <td className="up-email-cell">

                        {managedUser.email ? (

                          <span dir="ltr">{managedUser.email}</span>

                        ) : (

                          <span className="up-muted">—</span>

                        )}

                      </td>

                      <td>
                        <span className={`users-role-pill ${getRolePillClass(managedUser.role)}`}>
                          {formatRoleLabel(managedUser.role, language)}
                        </span>
                      </td>

                      <td>
                        <span
                          className={`up-dept-pill ${
                            managedUser.department_id ? 'has-dept' : 'is-unassigned'
                          }`}
                        >
                          <Building2 size={13} aria-hidden="true" />
                          <span>{deptText}</span>
                        </span>
                      </td>

                      <td>
                        <span className={`up-status-pill is-${activeState}`}>
                          <span className="up-status-dot" />
                          {activeState === 'active'
                            ? t.statusActive
                            : activeState === 'inactive'
                              ? t.statusInactive
                              : t.statusUnknown}
                        </span>
                      </td>

                      <td>
                        <div className="up-row-actions">
                          <button
                            type="button"
                            className="users-edit-button up-icon-text-btn"
                            onClick={() => openManageModal(managedUser)}
                            title={t.viewPermissions}
                            aria-label={`${t.viewPermissions}: ${displayName || managedUser.id}`}
                          >
                            <Settings size={15} aria-hidden="true" />
                            <span>{t.viewPermissions}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>

            {filteredUsers.length === 0 && (
              <p className="users-feedback">{t.noMatchingUsers}</p>
            )}
          </div>
        )}
      </div>

      {/* Admin Profile Change Requests Card (Honest backend dependency notice) */}
      <div className="users-directory-card" style={{ marginTop: '20px' }}>
        <div className="users-directory-heading">
          <div>
            <h3>
              {isAr ? 'طلبات تعديل الاسم والبريد الإلكتروني' : 'Profile Name & Email Change Requests'}
            </h3>
            <p>
              {isAr
                ? 'مراجعة واعتماد أو رفض طلبات الموظفين ومديري الأقسام لتعديل الاسم الرسمي أو البريد الإلكتروني.'
                : 'Review, approve, or reject name and email change requests submitted by employees and department managers.'}
            </p>
          </div>
        </div>
        <div className="up-callout up-callout-warning">
          <Lock size={16} aria-hidden="true" />
          <span>
            {isAr
              ? 'طلبات تعديل بيانات الملف الشخصي غير متاحة حاليًا.'
              : 'Profile information change requests are currently unavailable.'}
          </span>
        </div>
      </div>

      {/* ── MODAL: ADD USER ────────────────────────────────────────────────── */}
      {modal.type === 'add' && (
        <div
          className="add-user-modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !creatingUser) setModal({ type: 'none' })
          }}
        >
          <section
            className="add-user-modal up-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="up-add-user-title"
            dir={isAr ? 'rtl' : 'ltr'}
          >
            <div className="add-user-modal-heading">
              <div>
                <p>{t.eyebrow}</p>
                <h3 id="up-add-user-title">{t.addTitle}</h3>
              </div>
              <button
                type="button"
                className="add-user-close"
                aria-label={t.close}
                disabled={creatingUser}
                onClick={() => setModal({ type: 'none' })}
              >
                <X size={18} />
              </button>
            </div>

            <form className="add-user-form" onSubmit={handleCreateUser} noValidate>
              <div className="up-form-field">
                <label htmlFor="up-add-full-name">{t.addFullName}</label>
                <input
                  ref={fullNameInputRef}
                  id="up-add-full-name"
                  type="text"
                  autoComplete="name"
                  className={createFieldErrors.full_name ? 'up-input-invalid' : undefined}
                  aria-invalid={Boolean(createFieldErrors.full_name)}
                  aria-describedby={createFieldErrors.full_name ? 'up-add-full-name-error' : undefined}
                  value={newFullName}
                  onChange={(e) => {
                    const nextVal = e.target.value
                    setNewFullName(nextVal)
                    updateCreateFieldValue('full_name', { full_name: nextVal })
                  }}
                  placeholder={t.addFullNamePlaceholder}
                />
                {createFieldErrors.full_name && (
                  <p id="up-add-full-name-error" className="up-field-error" role="alert">
                    {t[createFieldErrors.full_name]}
                  </p>
                )}
              </div>

              <div className="up-form-field">
                <label htmlFor="up-add-email">{t.addEmail}</label>
                <input
                  ref={emailInputRef}
                  id="up-add-email"
                  type="email"
                  autoComplete="email"
                  className={createFieldErrors.email ? 'up-input-invalid' : undefined}
                  aria-invalid={Boolean(createFieldErrors.email)}
                  aria-describedby={createFieldErrors.email ? 'up-add-email-error' : undefined}
                  value={newEmail}
                  onChange={(e) => {
                    const nextVal = e.target.value
                    setNewEmail(nextVal)
                    updateCreateFieldValue('email', { email: nextVal })
                  }}
                  placeholder="name@example.com"
                  dir="ltr"
                />
                {createFieldErrors.email && (
                  <p id="up-add-email-error" className="up-field-error" role="alert">
                    {t[createFieldErrors.email]}
                  </p>
                )}
              </div>

              <div className="up-form-field">
                <label htmlFor="up-add-password">{t.addPassword}</label>
                <div
                  className={`up-password-input-wrap${
                    createFieldErrors.password ? ' up-input-invalid' : ''
                  }`}
                >
                  <input
                    ref={passwordInputRef}
                    id="up-add-password"
                    type={showNewPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    aria-invalid={Boolean(createFieldErrors.password)}
                    aria-describedby={
                      createFieldErrors.password
                        ? 'up-add-password-rules up-add-password-error'
                        : 'up-add-password-rules'
                    }
                    value={newPassword}
                    onChange={(e) => {
                      const nextVal = e.target.value
                      setNewPassword(nextVal)
                      updateCreateFieldValue('password', { password: nextVal })
                    }}
                    placeholder={t.addPasswordPlaceholder}
                    dir="ltr"
                  />
                  <button
                    type="button"
                    className="up-password-toggle"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={showNewPassword ? t.hidePassword : t.showPassword}
                    aria-pressed={showNewPassword}
                    title={showNewPassword ? t.hidePassword : t.showPassword}
                  >
                    {showNewPassword ? (
                      <EyeOff size={17} aria-hidden="true" />
                    ) : (
                      <Eye size={17} aria-hidden="true" />
                    )}
                  </button>
                </div>
                {(() => {
                  const checks = getPasswordRuleChecks(newPassword)
                  const rules = [
                    { id: 'len', met: checks.length, label: t.pwRuleLength },
                    { id: 'upper', met: checks.uppercase, label: t.pwRuleUpper },
                    { id: 'lower', met: checks.lowercase, label: t.pwRuleLower },
                    { id: 'special', met: checks.special, label: t.pwRuleSpecial },
                  ]
                  return (
                    <ul id="up-add-password-rules" className="up-password-checklist">
                      {rules.map((rule) => (
                        <li
                          key={rule.id}
                          className={`up-password-rule${rule.met ? ' is-met' : ''}`}
                        >
                          {rule.met ? (
                            <Check size={13} aria-hidden="true" />
                          ) : (
                            <Circle size={12} aria-hidden="true" />
                          )}
                          <span>{rule.label}</span>
                        </li>
                      ))}
                    </ul>
                  )
                })()}
                {createFieldErrors.password && (
                  <p id="up-add-password-error" className="up-field-error" role="alert">
                    {t[createFieldErrors.password]}
                  </p>
                )}
              </div>

              <div className="up-form-field">
                <label htmlFor="up-add-national-id">{t.addNationalId}</label>
                <input
                  ref={nationalIdInputRef}
                  id="up-add-national-id"
                  type="text"
                  inputMode="numeric"
                  maxLength={14}
                  autoComplete="off"
                  className={createFieldErrors.national_id ? 'up-input-invalid' : undefined}
                  aria-invalid={Boolean(createFieldErrors.national_id)}
                  aria-describedby={
                    createFieldErrors.national_id ? 'up-add-national-id-error' : undefined
                  }
                  value={newNationalId}
                  onChange={(e) => {
                    const nextVal = toWesternDigits(e.target.value).replace(/[^0-9]/g, '').slice(0, 14)
                    setNewNationalId(nextVal)
                    updateCreateFieldValue('national_id', { national_id: nextVal })
                  }}
                  placeholder={t.addNationalIdPlaceholder}
                  dir="ltr"
                />
                {createFieldErrors.national_id && (
                  <p id="up-add-national-id-error" className="up-field-error" role="alert">
                    {t[createFieldErrors.national_id]}
                  </p>
                )}
              </div>

              <div className="up-form-field">
                <label htmlFor="up-add-role">{t.addRole}</label>
                <select
                  ref={roleSelectRef}
                  id="up-add-role"
                  className={createFieldErrors.role ? 'up-input-invalid' : undefined}
                  aria-invalid={Boolean(createFieldErrors.role)}
                  aria-describedby={createFieldErrors.role ? 'up-add-role-error' : undefined}
                  value={newRole}
                  onChange={(e) => {
                    const nextRole = e.target.value as
                      | ''
                      | 'admin'
                      | 'department_manager'
                      | 'employee'
                    setNewRole(nextRole)
                    if (nextRole === 'admin') {
                      setNewDepartmentId('')
                      setCreateFieldErrors((prev) => {
                        if (!prev.department_id) return prev
                        const next = { ...prev }
                        delete next.department_id
                        return next
                      })
                    }
                    updateCreateFieldValue('role', {
                      role: nextRole,
                      department_id: nextRole === 'admin' ? '' : newDepartmentId,
                    })
                  }}
                >
                  <option value="" disabled>
                    {t.addRolePrompt}
                  </option>
                  <option value="admin">{t.roleAdmin}</option>
                  <option value="department_manager">{t.roleDepartmentManager}</option>
                  <option value="employee">{t.roleEmployee}</option>
                </select>
                {createFieldErrors.role && (
                  <p id="up-add-role-error" className="up-field-error" role="alert">
                    {t[createFieldErrors.role]}
                  </p>
                )}
              </div>

              {newRole === 'admin' && (
                <div className="up-callout up-callout-info">
                  <Info size={16} aria-hidden="true" />
                  <span>{t.addAdminNoDepartmentHint}</span>
                </div>
              )}

              {(newRole === 'department_manager' || newRole === 'employee') && (
                <div className="up-form-field">
                  <label htmlFor="up-add-dept">{t.addDepartment}</label>
                  <select
                    ref={departmentSelectRef}
                    id="up-add-dept"
                    className={createFieldErrors.department_id ? 'up-input-invalid' : undefined}
                    aria-invalid={Boolean(createFieldErrors.department_id)}
                    aria-describedby={
                      createFieldErrors.department_id ? 'up-add-dept-error' : undefined
                    }
                    value={newDepartmentId}
                    onChange={(e) => {
                      const nextDept = e.target.value
                      setNewDepartmentId(nextDept)
                      updateCreateFieldValue('department_id', { department_id: nextDept })
                    }}
                    disabled={departmentsLoading || departments.length === 0}
                  >
                    <option value="" disabled>
                      {departmentsLoading ? t.addDepartmentLoading : t.addDepartmentPrompt}
                    </option>
                    {departments.map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {translateDepartment(dept.name, language)}
                      </option>
                    ))}
                  </select>
                  {createFieldErrors.department_id && (
                    <p id="up-add-dept-error" className="up-field-error" role="alert">
                      {t[createFieldErrors.department_id]}
                    </p>
                  )}
                </div>
              )}

              {createGeneralError && (
                <div className="add-user-error" role="alert">
                  {t[createGeneralError]}
                </div>
              )}

              <div className="add-user-form-actions">
                <button
                  type="button"
                  className="add-user-cancel"
                  disabled={creatingUser}
                  onClick={() => setModal({ type: 'none' })}
                >
                  {t.cancel}
                </button>
                <button type="submit" className="add-user-submit" disabled={creatingUser}>
                  {creatingUser ? t.creatingUser : t.createUserBtn}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* ── UNIFIED USER MANAGEMENT DRAWER (Single Entry Point via Edit Gear) ─ */}
      {modal.type === 'manage' && (() => {
        const target = modal.user
        const isSelf = target.id === user.id
        const currentNormalized =
          target.role.toLowerCase() === 'authority' ? 'employee' : target.role.toLowerCase()
        const isSameRole = roleTargetRole === currentNormalized
        const isSupportedPromote =
          currentNormalized === 'employee' &&
          roleTargetRole === 'department_manager' &&
          Boolean(target.department_id)
        const targetRoleLabel = formatRoleLabel(roleTargetRole, language)
        const canSubmitRoleChange = !isSelf && !isSameRole
        const roleKey = target.role.toLowerCase()
        const canAssignDept = roleKey === 'employee' || roleKey === 'department_manager'
        const isCitizen = roleKey === 'citizen'
        const busySavingAny = editSaving || roleSaving || deptSaving || statusSaving

        return (
          <div
            className="add-user-modal-overlay up-drawer-overlay"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget && !busySavingAny) setModal({ type: 'none' })
            }}
          >
            <aside
              className="up-drawer up-drawer-manage"
              role="dialog"
              aria-modal="true"
              aria-labelledby="up-manage-title"
              dir={isAr ? 'rtl' : 'ltr'}
            >
              <header className="up-drawer-header">
                <div>
                  <p className="up-drawer-eyebrow">{t.eyebrow}</p>
                  <h3 id="up-manage-title">{t.manageDrawerTitle}</h3>
                  <span className="up-modal-subtitle">{t.manageDrawerSubtitle}</span>
                </div>
                <button
                  type="button"
                  className="add-user-close"
                  aria-label={t.close}
                  disabled={busySavingAny}
                  onClick={() => setModal({ type: 'none' })}
                >
                  <X size={18} />
                </button>
              </header>

              <div className="up-drawer-body">
                {/* User Context Summary */}
                <div className="up-context-banner">
                  <div>
                    <strong>{target.display_name || target.full_name || t.unnamedUser}</strong>
                    <div className="up-context-meta">
                      <span className={`users-role-pill ${getRolePillClass(target.role)}`}>
                        {formatRoleLabel(target.role, language)}
                      </span>
                      <span className={`up-dept-pill ${target.department_id ? 'has-dept' : ''}`}>
                        <Building2 size={13} aria-hidden="true" />
                        {getUserDepartmentLabel(target.department_id)}
                      </span>
                      <span
                        className={`up-status-pill is-${
                          !hasIsActiveColumn
                            ? 'unknown'
                            : target.is_active === false
                              ? 'inactive'
                              : 'active'
                        }`}
                      >
                        <span className="up-status-dot" />
                        {!hasIsActiveColumn
                          ? t.statusUnknown
                          : target.is_active === false
                            ? t.statusInactive
                            : t.statusActive}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 1. USER INFORMATION */}
                <section className="up-manage-section" aria-labelledby="up-sec-info">
                  <div className="up-manage-section-header">
                    <Edit3 size={16} aria-hidden="true" />
                    <h4 id="up-sec-info">{t.sectionUserInfo}</h4>
                  </div>

                  <form className="add-user-form" onSubmit={handleSaveEditUser} noValidate>
                    <label htmlFor="up-edit-display-name">{t.displayNameLabel}</label>
                    <input
                      id="up-edit-display-name"
                      type="text"
                      className={editErrorKey ? 'up-input-invalid' : undefined}
                      aria-invalid={Boolean(editErrorKey)}
                      value={editDisplayName}
                      disabled={editSaving}
                      onChange={(e) => {
                        setEditDisplayName(e.target.value)
                        setEditErrorKey(null)
                        setEditSuccessKey(null)
                      }}
                      placeholder={t.displayNamePlaceholder}
                    />

                    <div className="up-readonly-card">
                      <h4>{t.readOnlyDetails}</h4>
                      <dl className="up-readonly-grid">
                        <div>
                          <dt>{t.emailLabel}</dt>
                          <dd dir="ltr">{target.email || t.notAvailable}</dd>
                        </div>
                        <div>
                          <dt>{t.nationalIdLabel}</dt>
                          <dd dir="ltr">{target.national_id || t.notAvailable}</dd>
                        </div>
                        <div>
                          <dt>{t.createdAtLabel}</dt>
                          <dd>{formatDateTime(target.created_at, language)}</dd>
                        </div>
                        {target.phone_number && (
                          <div>
                            <dt>{t.phoneLabel}</dt>
                            <dd dir="ltr">{target.phone_number}</dd>
                          </div>
                        )}
                        <div className="up-readonly-full">
                          <dt>{t.userIdLabel}</dt>
                          <dd>
                            <code dir="ltr">{target.id}</code>
                          </dd>
                        </div>
                      </dl>
                    </div>

                    {editErrorKey && (
                      <div className="add-user-error" role="alert">
                        {t[editErrorKey]}
                      </div>
                    )}

                    {editSuccessKey && (
                      <div className="up-callout up-callout-success" role="status">
                        <CheckCircle2 size={16} aria-hidden="true" />
                        <span>{t[editSuccessKey]}</span>
                      </div>
                    )}

                    <div className="add-user-form-actions">
                      <button type="submit" className="add-user-submit" disabled={editSaving}>
                        {editSaving ? t.saving : t.saveChanges}
                      </button>
                    </div>
                  </form>
                </section>

                {/* 2. ROLE & DEPARTMENT */}
                <section className="up-manage-section" aria-labelledby="up-sec-role-dept">
                  <div className="up-manage-section-header">
                    <KeyRound size={16} aria-hidden="true" />
                    <h4 id="up-sec-role-dept">{t.sectionRoleAndDept}</h4>
                  </div>

                  {/* Role Sub-block */}
                  <div className="up-manage-subblock">
                    <h5>{t.changeRole}</h5>
                    <div className="up-compare-grid">
                      <div className="up-compare-box">
                        <span>{t.currentRole}</span>
                        <strong>{formatRoleLabel(target.role, language)}</strong>
                      </div>
                      <div className="up-compare-box">
                        <span>{t.newRole}</span>
                        <strong>{targetRoleLabel}</strong>
                      </div>
                    </div>

                    <div className="up-form-field">
                      <label htmlFor="up-role-select">{t.selectTargetRoleLabel}</label>
                      <select
                        id="up-role-select"
                        value={roleTargetRole}
                        disabled={roleSaving || isSelf}
                        onChange={(e) => {
                          setRoleTargetRole(
                            e.target.value as 'employee' | 'department_manager' | 'admin' | 'citizen',
                          )
                          setRoleConfirmed(false)
                          setRoleErrorKey(null)
                          setRoleSuccessKey(null)
                        }}
                      >
                        <option value="employee">{t.roleEmployee}</option>
                        <option value="department_manager">{t.roleDepartmentManager}</option>
                        <option value="admin">{t.roleAdmin}</option>
                        <option value="citizen">{t.roleCitizen}</option>
                      </select>
                    </div>

                    {!target.department_id &&
                      (roleTargetRole === 'employee' || roleTargetRole === 'department_manager') && (
                        <div className="up-form-field">
                          <label htmlFor="up-role-dept-select">{t.optionalDeptForRoleLabel}</label>
                          <select
                            id="up-role-dept-select"
                            value={roleTargetDeptId}
                            disabled={roleSaving || isSelf}
                            onChange={(e) => setRoleTargetDeptId(e.target.value)}
                          >
                            <option value="">{t.keepCurrentDepartmentOption}</option>
                            {departments.map((dept) => (
                              <option key={dept.id} value={dept.id}>
                                {translateDepartment(dept.name, language)}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                    {isSelf ? (
                      <div className="up-callout up-callout-warning">
                        <AlertTriangle size={16} aria-hidden="true" />
                        <span>{t.roleSelfChangeBlocked}</span>
                      </div>
                    ) : isSupportedPromote ? (
                      <div className="up-callout up-callout-info">
                        <Info size={16} aria-hidden="true" />
                        <span>{t.roleSupportedPromoteHint}</span>
                      </div>
                    ) : currentNormalized === 'employee' &&
                      roleTargetRole === 'department_manager' &&
                      !target.department_id ? (
                      <div className="up-callout up-callout-warning">
                        <AlertTriangle size={16} aria-hidden="true" />
                        <span>{t.roleMissingDeptBlock}</span>
                      </div>
                    ) : (
                      <div className="up-callout up-callout-warning">
                        <Lock size={16} aria-hidden="true" />
                        <span>{t.roleUnsupportedTransitionNotice}</span>
                      </div>
                    )}

                    {canSubmitRoleChange && (
                      <label className="up-confirm-checkbox">
                        <input
                          type="checkbox"
                          checked={roleConfirmed}
                          onChange={(e) => setRoleConfirmed(e.target.checked)}
                          disabled={roleSaving}
                        />
                        <span>
                          {t.roleConfirmCheckbox
                            .replace('{from}', formatRoleLabel(target.role, language))
                            .replace('{to}', targetRoleLabel)}
                        </span>
                      </label>
                    )}

                    {roleErrorKey && (
                      <div className="add-user-error" role="alert">
                        <div>{t[roleErrorKey]}</div>
                      </div>
                    )}

                    {roleSuccessKey && (
                      <div className="up-callout up-callout-success" role="status">
                        <CheckCircle2 size={16} aria-hidden="true" />
                        <span>{t[roleSuccessKey]}</span>
                      </div>
                    )}

                    <div className="add-user-form-actions">
                      <button
                        type="button"
                        className="add-user-submit"
                        disabled={!canSubmitRoleChange || !roleConfirmed || roleSaving}
                        onClick={() => void handlePromoteRole(target)}
                      >
                        {roleSaving ? t.promoting : t.confirmRoleChange}
                      </button>
                    </div>
                  </div>

                  {/* Department Sub-block */}
                  <div className="up-manage-subblock">
                    <h5>{t.assignDepartment}</h5>
                    {roleKey === 'admin' && (
                      <div className="up-callout up-callout-info">
                        <Info size={16} aria-hidden="true" />
                        <span>{t.deptAdminRuleNote}</span>
                      </div>
                    )}

                    <div className="add-user-form">
                      <label htmlFor="up-assign-dept-select">{t.newDepartment}</label>
                      {departmentsLoading ? (
                        <p className="up-muted">{t.addDepartmentLoading}</p>
                      ) : departmentsError ? (
                        <div className="add-user-error" role="alert">
                          {t.loadDeptsError}: {departmentsError}
                        </div>
                      ) : (
                        <select
                          id="up-assign-dept-select"
                          value={selectedDeptId}
                          onChange={(e) => {
                            setSelectedDeptId(e.target.value)
                            setDeptErrorKey(null)
                            setDeptSuccessKey(null)
                          }}
                          disabled={!canAssignDept || deptSaving}
                        >
                          <option value="">{t.selectDepartmentOption}</option>
                          {departments.map((dept) => (
                            <option key={dept.id} value={dept.id}>
                              {translateDepartment(dept.name, language)}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    {deptErrorKey && (
                      <div className="add-user-error" role="alert">
                        {t[deptErrorKey]}
                      </div>
                    )}

                    {deptSuccessKey && (
                      <div className="up-callout up-callout-success" role="status">
                        <CheckCircle2 size={16} aria-hidden="true" />
                        <span>{t[deptSuccessKey]}</span>
                      </div>
                    )}

                    <div className="add-user-form-actions">
                      <button
                        type="button"
                        className="add-user-submit"
                        disabled={
                          !canAssignDept ||
                          deptSaving ||
                          (roleKey === 'department_manager' && !selectedDeptId)
                        }
                        onClick={() => void handleSaveDepartment(target)}
                      >
                        {deptSaving ? t.saving : t.saveChanges}
                      </button>
                    </div>
                  </div>
                </section>

                {/* 3. ACCOUNT STATUS */}
                <section className="up-manage-section" aria-labelledby="up-sec-status">
                  <div className="up-manage-section-header">
                    {target.is_active === false ? (
                      <UserCheck size={16} aria-hidden="true" />
                    ) : (
                      <UserX size={16} aria-hidden="true" />
                    )}
                    <h4 id="up-sec-status">{t.sectionAccountStatus}</h4>
                  </div>

                  <div className="up-compare-grid">
                    <div className="up-compare-box">
                      <span>{t.currentAccountStatus}</span>
                      <strong>
                        {!hasIsActiveColumn
                          ? t.statusUnknown
                          : target.is_active === false
                            ? t.statusInactive
                            : t.statusActive}
                      </strong>
                    </div>
                    <div className="up-compare-box">
                      <span>{t.targetAccountStatus}</span>
                      <strong>
                        {isCitizen
                          ? target.is_active === false
                            ? t.statusActive
                            : t.statusInactive
                          : t.notAvailable}
                      </strong>
                    </div>
                  </div>

                  {!isCitizen ? (
                    <div className="up-callout up-callout-info">
                      <Info size={16} aria-hidden="true" />
                      <span>{t.statusCitizenOnlyNote}</span>
                    </div>
                  ) : (
                    <>
                      <div className="up-callout up-callout-info">
                        <Info size={16} aria-hidden="true" />
                        <span>{t.deactivateWarning}</span>
                      </div>

                      {!hasIsActiveColumn && (
                        <div className="up-callout up-callout-warning">
                          <AlertTriangle size={16} aria-hidden="true" />
                          <span>{t.statusMissingColNotice}</span>
                        </div>
                      )}

                      {statusErrorKey && (
                        <div className="add-user-error" role="alert">
                          {t[statusErrorKey]}
                        </div>
                      )}

                      {statusSuccessKey && (
                        <div className="up-callout up-callout-success" role="status">
                          <CheckCircle2 size={16} aria-hidden="true" />
                          <span>{t[statusSuccessKey]}</span>
                        </div>
                      )}

                      <div className="add-user-form-actions">
                        <button
                          type="button"
                          className="add-user-submit"
                          disabled={!hasIsActiveColumn || statusSaving}
                          onClick={() => void handleToggleStatus(target)}
                        >
                          {statusSaving
                            ? t.saving
                            : target.is_active === false
                              ? t.activateAccount
                              : t.deactivateAccount}
                        </button>
                      </div>
                    </>
                  )}
                </section>

                {/* 4. PERMISSIONS & ACTIVITY HISTORY */}
                <section className="up-manage-section" aria-labelledby="up-sec-perms-activity">
                  <div className="up-manage-section-header">
                    <ShieldCheck size={16} aria-hidden="true" />
                    <h4 id="up-sec-perms-activity">{t.sectionPermissionsAndActivity}</h4>
                  </div>

                  {/* Accordion: Effective Permissions */}
                  <div className="up-accordion">
                    <button
                      type="button"
                      className="up-accordion-trigger"
                      aria-expanded={showManagePermissions}
                      onClick={() => setShowManagePermissions((prev) => !prev)}
                    >
                      <span className="up-accordion-title">
                        <ShieldCheck size={15} aria-hidden="true" />
                        <span>{t.permissionsModalTitle}</span>
                      </span>
                      <ChevronDown
                        size={16}
                        className={showManagePermissions ? 'up-chevron-open' : undefined}
                        aria-hidden="true"
                      />
                    </button>

                    {showManagePermissions && (
                      <div className="up-accordion-panel">
                        <div className="up-callout up-callout-info">
                          <Info size={16} aria-hidden="true" />
                          <span>{t.permissionsAccuracyBanner}</span>
                        </div>

                        {target.is_active === false && (
                          <div className="up-callout up-callout-danger">
                            <ShieldAlert size={16} aria-hidden="true" />
                            <span>{t.inactiveOverrideWarning}</span>
                          </div>
                        )}

                        {!hasIsActiveColumn && (
                          <div className="up-callout up-callout-warning">
                            <AlertTriangle size={16} aria-hidden="true" />
                            <span>{t.schemaActiveUnknownNote}</span>
                          </div>
                        )}

                        {roleKey === 'authority' && (
                          <div className="up-callout up-callout-warning">
                            <AlertTriangle size={16} aria-hidden="true" />
                            <span>{t.legacyAuthorityNote}</span>
                          </div>
                        )}

                        {['department_manager', 'employee', 'authority'].includes(roleKey) &&
                          !target.department_id && (
                            <div className="up-callout up-callout-warning">
                              <AlertTriangle size={16} aria-hidden="true" />
                              <span>{t.missingDeptStaffWarning}</span>
                            </div>
                          )}

                        <div className="up-perm-categories">
                          {buildVerifiedPermissions(target, hasIsActiveColumn, language).map(
                            (category) => (
                              <section key={category.id} className="up-perm-category-card">
                                <h4>{category.title}</h4>
                                <ul className="up-perm-list">
                                  {category.items.map((item) => (
                                    <li key={item.id} className="up-perm-row">
                                      <div className="up-perm-info">
                                        <span className="up-perm-label">{item.label}</span>
                                      </div>
                                      <span className={`up-perm-badge is-${item.status}`}>
                                        {item.status === 'granted'
                                          ? t.permGranted
                                          : item.status === 'denied'
                                            ? t.permDenied
                                            : item.status === 'scoped'
                                              ? t.permScoped
                                              : t.permUnknown}
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              </section>
                            ),
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Accordion: Activity History */}
                  <div className="up-accordion">
                    <button
                      type="button"
                      className="up-accordion-trigger"
                      aria-expanded={showManageActivity}
                      onClick={() => setShowManageActivity((prev) => !prev)}
                    >
                      <span className="up-accordion-title">
                        <History size={15} aria-hidden="true" />
                        <span>{t.activityHistory}</span>
                      </span>
                      <ChevronDown
                        size={16}
                        className={showManageActivity ? 'up-chevron-open' : undefined}
                        aria-hidden="true"
                      />
                    </button>

                    {showManageActivity && (
                      <div className="up-accordion-panel">
                        <div className="up-readonly-card">
                          <h4>{t.profileMetadataSection}</h4>
                          <dl className="up-readonly-grid">
                            <div>
                              <dt>{t.createdAtLabel}</dt>
                              <dd>
                                <Clock3
                                  size={13}
                                  style={{ verticalAlign: 'middle', marginInlineEnd: 5 }}
                                />
                                {formatDateTime(target.created_at, language)}
                              </dd>
                            </div>
                            <div>
                              <dt>{t.currentRoleLabel}</dt>
                              <dd>{formatRoleLabel(target.role, language)}</dd>
                            </div>
                          </dl>
                        </div>

                        <div className="up-callout up-callout-warning">
                          <Lock size={16} aria-hidden="true" />
                          <div>
                            <strong>{t.featureUnavailable}</strong>
                            <p style={{ margin: '4px 0 0' }}>{t.activityUnavailableDesc}</p>
                          </div>
                        </div>

                        <div className="up-activity-empty-card">
                          <Activity size={28} strokeWidth={1.6} aria-hidden="true" />
                          <h4>{t.noActivityFound}</h4>
                          <p>{t.expectedAuditFieldsTitle}</p>
                          <div className="up-audit-schema-chips">
                            <span>{t.colTimestamp}</span>
                            <span>{t.colAction}</span>
                            <span>{t.colActor}</span>
                            <span>{t.colTarget}</span>
                            <span>{t.colPrevValue}</span>
                            <span>{t.colNewValue}</span>
                            <span>{t.colReason}</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </section>
              </div>

              <footer className="up-drawer-footer">
                <button
                  type="button"
                  className="add-user-cancel"
                  disabled={busySavingAny}
                  onClick={() => setModal({ type: 'none' })}
                >
                  {t.close}
                </button>
              </footer>
            </aside>
          </div>
        )
      })()}
    </section>
  )
}
