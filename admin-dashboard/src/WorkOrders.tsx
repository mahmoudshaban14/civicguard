import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  ClipboardList, Search, Plus, Clock3, AlertTriangle,
  Wrench, MapPin, UserRound, X,
  ShieldCheck, Eye, ChevronDown, FileText,
  RotateCcw, Filter, Image as ImageIcon,
  CheckCircle2, AlertCircle, ExternalLink, RefreshCw, Layers,
  UserPlus, Ban, ThumbsUp, ThumbsDown, Play, Upload,
} from 'lucide-react'
import type { Language } from './i18n'
import { translateCategory, translateDepartment } from './i18n'
import { adminApiClient } from './lib/api'
import { canManageWorkOrders, isAdminRole, normalizeRole } from './lib/roles'
import { supabase } from './lib/supabase'
import './WorkOrders.css'

export type WorkStatus =
  | 'pending'
  | 'assigned'
  | 'in_progress'
  | 'pending_verification'
  | 'completed'
  | 'cancelled'

export type Priority =
  | 'Low'
  | 'Medium'
  | 'High'
  | 'Critical'

export type Report = {
  id: string
  report_code: string
  user_id?: string | null
  category: string | null
  image_description: string | null
  status: string
  severity?: string | null
  department?: string | null
  assigned_department_id?: string | null
  description?: string | null
  latitude?: number | null
  longitude?: number | null
  image_path?: string | null
  confidence?: number | null
  explanation?: string | null
  requires_manual_review?: boolean | null
  created_at: string
  updated_at?: string
}

type ApiWorkOrder = {
  id: string
  wo_code: string
  report_id: string
  department_id: string
  assigned_to: string | null
  title: string
  description: string | null
  priority: Priority
  status: WorkStatus
  target_completion_at: string | null
  started_at: string | null
  completed_at: string | null
  cancellation_reason: string | null
  delay_reason: string | null
  last_review_decision: string | null
  reviewed_by: string | null
  reviewed_at: string | null
  review_note: string | null
  created_by: string | null
  created_at: string
  updated_at: string
}

type WorkOrderEvidenceItem = {
  id: string
  work_order_id: string
  kind: 'after' | 'additional'
  storage_path: string
  notes: string | null
  uploaded_by: string | null
  uploaded_at: string
  url: string | null
}

type ApiWorkOrderDetail = ApiWorkOrder & {
  evidence: WorkOrderEvidenceItem[]
}

type WorkOrderEventItem = {
  id: string
  work_order_id: string
  action: string
  old_status: string | null
  new_status: string | null
  old_assigned_to: string | null
  new_assigned_to: string | null
  actor_id: string | null
  actor_role: string | null
  note: string | null
  created_at: string
}

type DepartmentOption = {
  id: string
  name: string
}

type StaffProfile = {
  id: string
  full_name: string | null
  display_name: string | null
  email: string | null
  role: string
  department_id: string | null
  is_active?: boolean | null
}

export type WorkOrder = {
  id: string
  reference: string
  report_id: string
  reportCode?: string
  title: string
  department: string
  department_id: string
  assignee?: string | null
  assigned_to?: string | null
  priority: Priority
  status: WorkStatus
  created_at: string
  target_completion_at?: string | null
  description?: string | null
  cancellation_reason?: string | null
  review_note?: string | null
  last_review_decision?: string | null
}

export type WorkOrdersProps = {
  language: Language
  reports: Report[]
  reportsLoading: boolean
  reportsError: string
  userRole?: string
  currentUserId?: string
  userDepartmentId?: string | null
}

const copy = {
  en: {
    title: 'Work Orders',
    subtitle: 'Track field assignments, dispatch teams, and inspect verified repairs.',
    create: 'New Work Order',
    refresh: 'Refresh',
    total: 'Total Orders',
    inProgress: 'In Progress',
    pendingVerification: 'Awaiting Review',
    completed: 'Completed',
    searchPlaceholder: 'Search by reference, report code, title, or department...',
    statusFilter: 'Status',
    priorityFilter: 'Priority',
    departmentFilter: 'Department',
    allStatuses: 'All Statuses',
    allPriorities: 'All Priorities',
    allDepartments: 'All Departments',
    resetFilters: 'Reset filters',
    reference: 'Reference',
    relatedReport: 'Related Report',
    titleCol: 'Title',
    departmentCol: 'Department',
    assigneeCol: 'Assignee',
    priorityCol: 'Priority',
    statusCol: 'Status',
    createdAtCol: 'Created At',
    targetCompletionCol: 'Target Date',
    actionsCol: 'Actions',
    viewDetails: 'View Details',
    noOrdersTitle: 'No Work Orders Found',
    noOrdersDescription: 'No work orders have been created yet. Create one from any verified citizen report.',
    noMatchingTitle: 'No Matching Work Orders',
    noMatchingDescription: 'Try adjusting your search criteria or resetting the active filters.',
    loadingOrders: 'Loading work orders...',
    createTitle: 'Create Work Order',
    createSubtitle: 'Associate a work order with an existing citizen infrastructure report.',
    selectReportSection: '1. Select Associated Report',
    searchReportPlaceholder: 'Filter reports by code, category, or description...',
    selectReportPrompt: '-- Select a verified report --',
    woDetailsSection: '2. Work Order Specifications',
    woTitleLabel: 'Work Order Title',
    woTitlePlaceholder: 'e.g., Road resurfacing and asphalt compaction',
    woDescLabel: 'Operational Instructions (Optional)',
    woDescPlaceholder: 'Provide specific instructions or precautions for the field crew...',
    woDeptLabel: 'Responsible Department',
    woAssigneeLabel: 'Assign Field Employee (Optional)',
    woNoEmployees: 'No active employees in this department',
    loadingEmployees: 'Loading department employees...',
    employeesLoadError: 'Unable to load department employees',
    workOrdersLoadError: 'Unable to load work orders. Please try again.',
    workOrderDetailsLoadError: 'Unable to load work order details. Please try again.',
    workOrderCreateError: 'Unable to create the work order. Please try again.',
    workOrderActionError: 'The requested action could not be completed. Please try again.',
    woPriorityLabel: 'Priority Level',
    woDueDateLabel: 'Target Completion Date (Optional)',
    submitCreate: 'Create Work Order',
    creating: 'Creating...',
    cancel: 'Cancel',
    close: 'Close',
    unassigned: 'Unassigned',
    detailsTitle: 'Work Order Details',
    reportDetails: 'Report Details',
    citizenDescription: 'Citizen Description',
    aiDescription: 'AI Detection & Analysis',
    location: 'Location Coordinates',
    viewOnMap: 'View on Google Maps',
    notAvailable: 'Not available',
    evidenceSection: 'Repair Verification Evidence',
    beforeImage: 'Initial Report Photo',
    afterImage: 'Completed Repair Photo',
    noBeforeImage: 'No original report photo available.',
    noAfterImage: 'No repair evidence uploaded yet.',
    loadingDetails: 'Loading details...',
    evidenceNote: 'Completion Notes',
    noEvidenceNote: 'No completion notes provided yet.',
    timelineSection: 'Audit & Lifecycle Timeline',
    noEvents: 'No activity recorded yet.',
    loadingReports: 'Loading reports...',
    reportsLoadError: 'Unable to load reports for association.',
    duplicateReportNotice: 'An active work order already exists for this report. You cannot create another one.',
    requireReport: 'Please select a report to associate with this work order.',
    requireDepartment: 'Please select a responsible department.',
    requireTitle: 'Title must be at least 3 characters.',
    locationAvailable: 'Location available',
    viewOriginal: 'Original',
    evidenceBadge: 'VERIFIED EVIDENCE',
    pendingBadge: 'AWAITING UPLOAD',
    createdSuccess: 'Work order created successfully.',
    assignedSuccess: 'Work order assigned successfully.',
    approvedSuccess: 'Work order approved and marked completed.',
    rejectedSuccess: 'Work order rejected and returned to in progress.',
    cancelledSuccess: 'Work order cancelled.',
    manageActionsTitle: 'Workflow Actions',
    assignTitle: 'Assign / Reassign Employee',
    selectEmployeePrompt: '-- Select active employee --',
    assignNotePlaceholder: 'Assignment note (optional)',
    assignBtn: 'Assign',
    assigning: 'Assigning...',
    reviewTitle: 'Verification Review',
    reviewNotePlaceholder: 'Review note (required when rejecting)',
    approveBtn: 'Approve Repair',
    rejectBtn: 'Reject & Return',
    reviewNoteRequired: 'A review note is required when rejecting a work order.',
    cancelTitle: 'Cancel Work Order',
    cancelReasonPlaceholder: 'Cancellation reason (at least 3 characters)...',
    cancelBtn: 'Cancel Order',
    cancelReasonRequired: 'Cancellation reason must be at least 3 characters.',
    submitting: 'Submitting...',
    totalKpiDesc: 'All registered work orders',
    inProgressKpiDesc: 'Orders currently being executed',
    pendingKpiDesc: 'Orders awaiting verification',
    completedKpiDesc: 'Successfully completed orders',
    startWorkTitle: 'Begin Field Execution',
    startWorkBtn: 'Start Field Work',
    startingWork: 'Starting...',
    startedSuccess: 'Work order marked in progress.',
    submitCompletionTitle: 'Submit Repair Completion Evidence',
    completionPhotosLabel: 'After-Repair Photos (1–5 images: JPG, PNG, WebP)',
    completionNotesPlaceholder: 'Describe completed repair work (optional)',
    submitCompletionBtn: 'Upload Evidence & Submit for Review',
    submittingCompletion: 'Uploading & Submitting...',
    completedSubmitSuccess: 'Completion evidence submitted for verification.',
    requireEvidencePhoto: 'Please select at least 1 after-repair photo (max 5).',
    employeeDirectoryRestrictedNote: 'The employee list for this department is currently unavailable. Please contact the system administrator.',
    employeeDirectoryUnavailableSelect: 'Employee list currently unavailable.',
    createdNotReturnedWarning: 'Work order was created on the server but could not be matched in the returned list.',
    hasActiveOrderTag: 'Active order exists',
    deptLockedToReport: 'Department locked to match the selected report assignment.',
  },
  ar: {
    title: 'أوامر العمل',
    subtitle: 'متابعة المهام الميدانية، وتكليف الفرق، والتحقق من الإصلاحات المكتملة.',
    create: 'أمر عمل جديد',
    refresh: 'تحديث',
    total: 'إجمالي الأوامر',
    inProgress: 'قيد التنفيذ',
    pendingVerification: 'بانتظار المراجعة',
    completed: 'مكتملة',
    searchPlaceholder: 'البحث برقم الأمر، رقم البلاغ، العنوان، أو الجهة...',
    statusFilter: 'الحالة',
    priorityFilter: 'الأولوية',
    departmentFilter: 'الجهة المختصة',
    allStatuses: 'كل الحالات',
    allPriorities: 'كل الأولويات',
    allDepartments: 'كل الجهات',
    resetFilters: 'إعادة ضبط الفلاتر',
    reference: 'رقم الأمر',
    relatedReport: 'البلاغ المرتبط',
    titleCol: 'العنوان',
    departmentCol: 'الجهة المختصة',
    assigneeCol: 'المسؤول',
    priorityCol: 'الأولوية',
    statusCol: 'الحالة',
    createdAtCol: 'تاريخ الإنشاء',
    targetCompletionCol: 'موعد التسليم المستهدف',
    actionsCol: 'الإجراءات',
    viewDetails: 'عرض التفاصيل',
    noOrdersTitle: 'لا توجد أوامر عمل حاليًا',
    noOrdersDescription: 'لم يتم إنشاء أي أوامر عمل بعد. يمكنك إنشاء أمر عمل جديد لأي بلاغ مسجل.',
    noMatchingTitle: 'لا توجد أوامر عمل مطابقة',
    noMatchingDescription: 'جرّب تعديل معايير البحث أو إعادة ضبط الفلاتر المحددة.',
    loadingOrders: 'جاري تحميل أوامر العمل...',
    createTitle: 'إنشاء أمر عمل جديد',
    createSubtitle: 'ربط مهمة العمل الميدانية ببلاغ بنية تحتية مسجل في النظام.',
    selectReportSection: '١. اختيار البلاغ المرتبط',
    searchReportPlaceholder: 'تصفية البلاغات برقم البلاغ، التصنيف، أو الوصف...',
    selectReportPrompt: '-- اختر بلاغًا مؤكدًا --',
    woDetailsSection: '٢. بيانات أمر العمل',
    woTitleLabel: 'عنوان أمر العمل',
    woTitlePlaceholder: 'مثال: صيانة هبوط أسفلتي وتطهير الموقع',
    woDescLabel: 'تعليمات التنفيذ (اختياري)',
    woDescPlaceholder: 'أدخل أي توجيهات محددة أو احتياطات للفرق الميدانية...',
    woDeptLabel: 'الجهة المختصة',
    woAssigneeLabel: 'إسناد لموظف ميداني (اختياري)',
    woNoEmployees: 'لا يوجد موظفون نشطون في هذه الجهة',
    loadingEmployees: 'جاري تحميل موظفي الجهة...',
    employeesLoadError: 'تعذر تحميل قائمة موظفي الجهة',
    workOrdersLoadError: '\u062a\u0639\u0630\u0631 \u062a\u062d\u0645\u064a\u0644 \u0623\u0648\u0627\u0645\u0631 \u0627\u0644\u0639\u0645\u0644. \u064a\u064f\u0631\u062c\u0649 \u0627\u0644\u0645\u062d\u0627\u0648\u0644\u0629 \u0645\u0631\u0629 \u0623\u062e\u0631\u0649.',
    workOrderDetailsLoadError: '\u062a\u0639\u0630\u0631 \u062a\u062d\u0645\u064a\u0644 \u062a\u0641\u0627\u0635\u064a\u0644 \u0623\u0645\u0631 \u0627\u0644\u0639\u0645\u0644. \u064a\u064f\u0631\u062c\u0649 \u0627\u0644\u0645\u062d\u0627\u0648\u0644\u0629 \u0645\u0631\u0629 \u0623\u062e\u0631\u0649.',
    workOrderCreateError: '\u062a\u0639\u0630\u0631 \u0625\u0646\u0634\u0627\u0621 \u0623\u0645\u0631 \u0627\u0644\u0639\u0645\u0644. \u064a\u064f\u0631\u062c\u0649 \u0627\u0644\u0645\u062d\u0627\u0648\u0644\u0629 \u0645\u0631\u0629 \u0623\u062e\u0631\u0649.',
    workOrderActionError: '\u062a\u0639\u0630\u0631 \u062a\u0646\u0641\u064a\u0630 \u0627\u0644\u0625\u062c\u0631\u0627\u0621 \u0627\u0644\u0645\u0637\u0644\u0648\u0628. \u064a\u064f\u0631\u062c\u0649 \u0627\u0644\u0645\u062d\u0627\u0648\u0644\u0629 \u0645\u0631\u0629 \u0623\u062e\u0631\u0649.',
    woPriorityLabel: 'مستوى الأولوية',
    woDueDateLabel: 'موعد الإنجاز المستهدف (اختياري)',
    submitCreate: 'إنشاء أمر العمل',
    creating: 'جاري الإنشاء...',
    cancel: 'إلغاء',
    close: 'إغلاق',
    unassigned: 'غير مسند',
    detailsTitle: 'تفاصيل أمر العمل',
    reportDetails: 'بيانات البلاغ المرتبط',
    citizenDescription: 'وصف المواطن',
    aiDescription: 'تحليل الذكاء الاصطناعي',
    location: 'إحداثيات الموقع',
    viewOnMap: 'عرض على خرائط Google',
    notAvailable: 'غير متاح',
    evidenceSection: 'أدلة إتمام الإصلاح',
    beforeImage: 'صورة البلاغ الأصلية',
    afterImage: 'صورة الإصلاح المعتمدة',
    noBeforeImage: 'لا توجد صورة أصلية للبلاغ.',
    noAfterImage: 'لم يتم رفع صورة الإصلاح بعد.',
    loadingDetails: 'جاري تحميل التفاصيل...',
    evidenceNote: 'ملاحظات الإنجاز',
    noEvidenceNote: 'لم يتم تدوين ملاحظات إنجاز بعد.',
    timelineSection: 'سجل الإجراءات والنشاط',
    noEvents: 'لا توجد إجراءات مسجلة بعد.',
    loadingReports: 'جاري تحميل البلاغات...',
    reportsLoadError: 'تعذر تحميل قائمة البلاغات للربط.',
    duplicateReportNotice: 'يوجد بالفعل أمر عمل نشط مرتبط بهذا البلاغ. لا يمكن إنشاء أمر عمل آخر له.',
    requireReport: 'يرجى اختيار بلاغ لربطه بأمر العمل.',
    requireDepartment: 'يرجى اختيار الجهة المختصة.',
    requireTitle: 'يجب أن يكون العنوان 3 أحرف على الأقل.',
    locationAvailable: 'الموقع متوفر',
    viewOriginal: 'الأصلية',
    evidenceBadge: 'دليل معتمد',
    pendingBadge: 'بانتظار الرفع',
    createdSuccess: 'تم إنشاء أمر العمل بنجاح.',
    assignedSuccess: 'تم إسناد أمر العمل بنجاح.',
    approvedSuccess: 'تم اعتماد الإصلاح وإغلاق أمر العمل.',
    rejectedSuccess: 'تم رفض الإصلاح وإعادته لقيد التنفيذ.',
    cancelledSuccess: 'تم إلغاء أمر العمل.',
    manageActionsTitle: 'إجراءات سير العمل',
    assignTitle: 'إسناد / إعادة إسناد لموظف',
    selectEmployeePrompt: '-- اختر موظفًا نشطًا --',
    assignNotePlaceholder: 'ملاحظة الإسناد (اختياري)',
    assignBtn: 'إسناد',
    assigning: 'جاري الإسناد...',
    reviewTitle: 'مراجعة واعتماد الإصلاح',
    reviewNotePlaceholder: 'ملاحظات المراجعة (إلزامية عند الرفض)',
    approveBtn: 'اعتماد الإصلاح',
    rejectBtn: 'رفض وإعادة للتنفيذ',
    reviewNoteRequired: 'يرجى كتابة سبب الرفض قبل رفض أمر العمل.',
    cancelTitle: 'إلغاء أمر العمل',
    cancelReasonPlaceholder: 'سبب الإلغاء (3 أحرف على الأقل)...',
    cancelBtn: 'إلغاء الأمر',
    cancelReasonRequired: 'يجب أن يكون سبب الإلغاء 3 أحرف على الأقل.',
    submitting: 'جاري التنفيذ...',
    totalKpiDesc: 'جميع أوامر العمل المسجلة',
    inProgressKpiDesc: 'الأوامر الجاري تنفيذها حاليًا',
    pendingKpiDesc: 'أوامر تنتظر المراجعة',
    completedKpiDesc: 'أوامر تم إنجازها بنجاح',
    startWorkTitle: 'بدء التنفيذ الميداني',
    startWorkBtn: 'بدء العمل الآن',
    startingWork: 'جاري البدء...',
    startedSuccess: 'تم بدء العمل وتحديث الحالة إلى قيد التنفيذ.',
    submitCompletionTitle: 'رفع أدلة إتمام الإصلاح',
    completionPhotosLabel: 'صور ما بعد الإصلاح (من 1 إلى 5 صور: JPG أو PNG أو WebP)',
    completionNotesPlaceholder: 'اكتب وصفًا موجزًا لما تم تنفيذه (اختياري)',
    submitCompletionBtn: 'رفع الصور وإرسال للمراجعة',
    submittingCompletion: 'جاري الرفع والإرسال...',
    completedSubmitSuccess: 'تم إرسال أدلة إتمام الإصلاح للمراجعة.',
    requireEvidencePhoto: 'يرجى اختيار صورة واحدة على الأقل (بحد أقصى 5 صور).',
    employeeDirectoryRestrictedNote: 'قائمة موظفي هذا القسم غير متاحة حاليًا. يُرجى التواصل مع مسؤول النظام.',
    employeeDirectoryUnavailableSelect: 'قائمة الموظفين غير متاحة حاليًا.',
    createdNotReturnedWarning: 'تم إنشاء أمر العمل في الخادم لكن تعذر مطابقته في القائمة المسترجعة.',
    hasActiveOrderTag: 'يوجد أمر نشط',
    deptLockedToReport: 'تم تثبيت الجهة لتتطابق مع الجهة المسند إليها البلاغ.',
  },
}

const statusTranslations: Record<WorkStatus, { en: string; ar: string }> = {
  pending: { en: 'Pending', ar: 'قيد الانتظار' },
  assigned: { en: 'Assigned', ar: 'تم الإسناد' },
  in_progress: { en: 'In Progress', ar: 'قيد التنفيذ' },
  pending_verification: { en: 'Awaiting Review', ar: 'بانتظار التحقق' },
  completed: { en: 'Completed', ar: 'مكتمل' },
  cancelled: { en: 'Cancelled', ar: 'ملغي' },
}

const priorityTranslations: Record<Priority, { en: string; ar: string }> = {
  Low: { en: 'Low', ar: 'منخفضة' },
  Medium: { en: 'Medium', ar: 'متوسطة' },
  High: { en: 'High', ar: 'مرتفعة' },
  Critical: { en: 'Critical', ar: 'حرجة' },
}

const eventActionTranslations: Record<string, { en: string; ar: string }> = {
  created: { en: 'Work Order Created', ar: 'تم إنشاء أمر العمل' },
  assigned: { en: 'Assigned to Employee', ar: 'تم الإسناد لموظف' },
  reassigned: { en: 'Reassigned to Employee', ar: 'تمت إعادة الإسناد' },
  started: { en: 'Work Started', ar: 'بدأ التنفيذ الميداني' },
  submitted: { en: 'Completion Submitted', ar: 'تم تسليم الإصلاح للمراجعة' },
  approved: { en: 'Repair Approved', ar: 'تم اعتماد الإصلاح' },
  rejected: { en: 'Repair Rejected', ar: 'تم رفض الإصلاح' },
  cancelled: { en: 'Work Order Cancelled', ar: 'تم إلغاء أمر العمل' },
}

function getProfileDisplayName(p: StaffProfile | undefined): string | null {
  if (!p) return null
  return p.display_name?.trim() || p.full_name?.trim() || p.email?.trim() || null
}

async function getAccessToken(): Promise<string> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) {
    throw new Error('No valid session token found')
  }
  return token
}

async function fetchAllWorkOrders(token: string): Promise<ApiWorkOrder[]> {
  const all: ApiWorkOrder[] = []
  const pageLimit = 100
  let offset = 0

  for (let page = 0; page < 5; page += 1) {
    const res = await adminApiClient<{ work_orders: ApiWorkOrder[] }>(
      `/v1/work-orders?limit=${pageLimit}&offset=${offset}`,
      { token },
    )
    const batch = res.work_orders ?? []
    all.push(...batch)
    if (batch.length < pageLimit) break
    offset += pageLimit
  }

  return all
}

export default function WorkOrders({
  language,
  reports = [],
  reportsLoading = false,
  reportsError = '',
  userRole = 'admin',
  currentUserId = '',
  userDepartmentId = null,
}: WorkOrdersProps) {
  const t = copy[language]
  const isArabic = language === 'ar'
  const effectiveRole = normalizeRole(userRole)
  const isAdmin = isAdminRole(effectiveRole)
  const isManagerOrAdmin = canManageWorkOrders(effectiveRole)
  const isEmployee = effectiveRole === 'employee'

  // Live Work Orders & lookup data
  const [rawOrders, setRawOrders] = useState<ApiWorkOrder[]>([])
  const [departments, setDepartments] = useState<DepartmentOption[]>([])
  const [profiles, setProfiles] = useState<StaffProfile[]>([])
  const [profilesError, setProfilesError] = useState('')
  const [ordersLoading, setOrdersLoading] = useState(false)
  const [ordersLoaded, setOrdersLoaded] = useState(false)
  const [ordersError, setOrdersError] = useState('')
  const [bannerSuccess, setBannerSuccess] = useState('')

  // Filters & Search
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [priorityFilter, setPriorityFilter] = useState('all')
  const [departmentFilter, setDepartmentFilter] = useState('all')

  // Selected Order & Details Drawer State
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null)
  const [orderDetail, setOrderDetail] = useState<ApiWorkOrderDetail | null>(null)
  const [orderEvents, setOrderEvents] = useState<WorkOrderEventItem[]>([])
  const [beforeImageUrl, setBeforeImageUrl] = useState<string | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')

  // Drawer Workflow Action States
  const [assignEmployeeId, setAssignEmployeeId] = useState('')
  const [assignNote, setAssignNote] = useState('')
  const [reviewNote, setReviewNote] = useState('')
  const [cancelReason, setCancelReason] = useState('')
  const [evidenceFiles, setEvidenceFiles] = useState<File[]>([])
  const [completionNotes, setCompletionNotes] = useState('')
  const [actionBusy, setActionBusy] = useState(false)
  const [actionError, setActionError] = useState('')

  // Create Modal State
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [reportSearchQuery, setReportSearchQuery] = useState('')
  const [selectedReportId, setSelectedReportId] = useState<string>('')
  const [newTitle, setNewTitle] = useState('')
  const [newDescription, setNewDescription] = useState('')
  const [newDepartmentId, setNewDepartmentId] = useState('')
  const [newAssignedTo, setNewAssignedTo] = useState('')
  const [newPriority, setNewPriority] = useState<Priority>('Medium')
  const [newTargetCompletionAt, setNewTargetCompletionAt] = useState('')
  const [createSubmitting, setCreateSubmitting] = useState(false)
  const [createError, setCreateError] = useState('')

  const departmentsById = useMemo(() => {
    const map = new Map<string, string>()
    departments.forEach((d) => map.set(d.id, d.name))
    return map
  }, [departments])

  const profilesById = useMemo(() => {
    const map = new Map<string, StaffProfile>()
    profiles.forEach((p) => map.set(p.id, p))
    return map
  }, [profiles])

  const reportsById = useMemo(() => {
    const map = new Map<string, Report>()
    reports.forEach((r) => map.set(r.id, r))
    return map
  }, [reports])

  const loadWorkOrdersData = useCallback(async (): Promise<ApiWorkOrder[] | null> => {
    const token = await getAccessToken()
    setOrdersLoading(true)
    setOrdersError('')
    setProfilesError('')
    try {
      const [fetchedOrders, deptRes, profRes] = await Promise.all([
        fetchAllWorkOrders(token),
        supabase.from('departments').select('id, name').order('name', { ascending: true }),
        supabase
          .from('profiles')
          .select('id, full_name, display_name, email, role, department_id, is_active'),
      ])
      setRawOrders(fetchedOrders)
      if (!deptRes.error && deptRes.data) {
        setDepartments(deptRes.data as DepartmentOption[])
      }
      if (profRes.error) {
        setProfilesError('unavailable')
      } else if (profRes.data) {
        setProfiles(profRes.data as StaffProfile[])
      }
      setOrdersLoaded(true)
      return fetchedOrders
    } catch (err) {
      setOrdersError('WORK_ORDERS_LOAD_FAILED')
      return null
    } finally {
      setOrdersLoading(false)
    }
  }, [])

  // Initial load on mount (async continuation after getSession avoids synchronous setState in effect)
  useEffect(() => {
    let cancelled = false
    const init = async () => {
      try {
        const token = await getAccessToken()
        if (cancelled) return
        setOrdersLoading(true)
        setOrdersError('')
        setProfilesError('')
        const [fetchedOrders, deptRes, profRes] = await Promise.all([
          fetchAllWorkOrders(token),
          supabase.from('departments').select('id, name').order('name', { ascending: true }),
          supabase
            .from('profiles')
            .select('id, full_name, display_name, email, role, department_id, is_active'),
        ])
        if (cancelled) return
        setRawOrders(fetchedOrders)
        if (!deptRes.error && deptRes.data) {
          setDepartments(deptRes.data as DepartmentOption[])
        }
        if (profRes.error) {
          setProfilesError('unavailable')
        } else if (profRes.data) {
          setProfiles(profRes.data as StaffProfile[])
        }
        setOrdersLoaded(true)
      } catch (err) {
        if (!cancelled) {
          setOrdersError('WORK_ORDERS_LOAD_FAILED')
        }
      } finally {
        if (!cancelled) setOrdersLoading(false)
      }
    }
    void init()
    return () => {
      cancelled = true
    }
  }, [])

  // Enrich raw API work orders with department names, report codes, and assignee names
  const orders: WorkOrder[] = useMemo(() => {
    return rawOrders.map((wo) => {
      const linkedReport = reportsById.get(wo.report_id)
      const deptName =
        departmentsById.get(wo.department_id) ||
        linkedReport?.department ||
        wo.department_id.slice(0, 8)
      const assigneeProfile = wo.assigned_to ? profilesById.get(wo.assigned_to) : undefined
      const resolvedAssignee = wo.assigned_to
        ? getProfileDisplayName(assigneeProfile) ||
          (isArabic ? `موظف (${wo.assigned_to.slice(0, 8)})` : `Assigned (${wo.assigned_to.slice(0, 8)})`)
        : null
      return {
        id: wo.id,
        reference: wo.wo_code || wo.id.slice(0, 8),
        report_id: wo.report_id,
        reportCode: linkedReport?.report_code,
        title: wo.title,
        department: deptName,
        department_id: wo.department_id,
        assignee: resolvedAssignee,
        assigned_to: wo.assigned_to,
        priority: wo.priority,
        status: wo.status,
        created_at: wo.created_at,
        target_completion_at: wo.target_completion_at,
        description: wo.description,
        cancellation_reason: wo.cancellation_reason,
        review_note: wo.review_note,
        last_review_decision: wo.last_review_decision,
      }
    })
  }, [rawOrders, reportsById, departmentsById, profilesById, isArabic])

  const selectedOrder = useMemo(
    () => (selectedOrderId ? orders.find((o) => o.id === selectedOrderId) ?? null : null),
    [orders, selectedOrderId],
  )

  const loadOrderDrawerDetails = useCallback(
    async (orderId: string, reportId: string) => {
      setDetailLoading(true)
      setDetailError('')
      try {
        const token = await getAccessToken()
        const [detailRes, eventsRes] = await Promise.all([
          adminApiClient<{ work_order: ApiWorkOrderDetail }>(`/v1/work-orders/${orderId}`, {
            token,
          }),
          adminApiClient<{ events: WorkOrderEventItem[] }>(`/v1/work-orders/${orderId}/events`, {
            token,
          }),
        ])
        setOrderDetail(detailRes.work_order ?? null)
        setOrderEvents(eventsRes.events ?? [])

        const linked = reportsById.get(reportId)
        if (linked?.image_path) {
          const { data: signed } = await supabase.storage
            .from('report-images')
            .createSignedUrl(linked.image_path, 3600)
          setBeforeImageUrl(signed?.signedUrl ?? null)
        } else {
          setBeforeImageUrl(null)
        }
      } catch (err) {
        setDetailError('WORK_ORDER_DETAILS_LOAD_FAILED')
      } finally {
        setDetailLoading(false)
      }
    },
    [reportsById],
  )

  function openOrderDrawer(order: WorkOrder) {
    setSelectedOrderId(order.id)
    setOrderDetail(null)
    setOrderEvents([])
    setBeforeImageUrl(null)
    setDetailError('')
    setActionError('')
    setAssignEmployeeId(order.assigned_to ?? '')
    setAssignNote('')
    setReviewNote('')
    setCancelReason('')
    setEvidenceFiles([])
    setCompletionNotes('')
    void loadOrderDrawerDetails(order.id, order.report_id)
  }

  function closeOrderDrawer() {
    setSelectedOrderId(null)
    setOrderDetail(null)
    setOrderEvents([])
    setBeforeImageUrl(null)
    setDetailError('')
    setActionError('')
  }

  // Unique department names for filter dropdown
  const availableDepartmentNames = useMemo(() => {
    const set = new Set<string>()
    departments.forEach((d) => {
      if (d.name.trim()) set.add(d.name.trim())
    })
    orders.forEach((o) => {
      if (o.department.trim()) set.add(o.department.trim())
    })
    return Array.from(set).sort()
  }, [departments, orders])

  // Active employees eligible for assignment in a given department.
  // For department_manager accounts, enforce the authenticated manager's department scope.
  const getDepartmentEmployees = useCallback(
    (departmentId: string) => {
      const scopedDepartmentId =
        effectiveRole === 'department_manager' ? (userDepartmentId ?? '') : departmentId
      if (!scopedDepartmentId) return []

      return profiles
        .filter(
          (p) =>
            normalizeRole(p.role) === 'employee' &&
            p.department_id === scopedDepartmentId &&
            p.is_active !== false,
        )
        .sort((a, b) => {
          const nameA = getProfileDisplayName(a) || a.id
          const nameB = getProfileDisplayName(b) || b.id
          return nameA.localeCompare(nameB, isArabic ? 'ar' : 'en')
        })
    },
    [effectiveRole, userDepartmentId, profiles, isArabic],
  )

  const formatEmployeeOptionLabel = useCallback(
    (emp: StaffProfile) => {
      const primaryName =
        emp.full_name?.trim() || emp.display_name?.trim() || emp.id.slice(0, 8)
      const deptName = emp.department_id ? departmentsById.get(emp.department_id) : undefined
      const deptLabel = deptName ? translateDepartment(deptName, language) : ''
      const secondary = emp.email?.trim() || emp.id.slice(0, 8)
      return `${primaryName}${deptLabel ? ` · ${deptLabel}` : ''} (${secondary})`
    },
    [departmentsById, language],
  )

  const createDepartmentEmployees = useMemo(
    () => getDepartmentEmployees(newDepartmentId),
    [getDepartmentEmployees, newDepartmentId],
  )

  const drawerDepartmentEmployees = useMemo(
    () => (selectedOrder ? getDepartmentEmployees(selectedOrder.department_id) : []),
    [getDepartmentEmployees, selectedOrder],
  )

  // Selected report in create modal
  const selectedReportForCreate = useMemo(() => {
    return reports.find((r) => r.id === selectedReportId) ?? null
  }, [reports, selectedReportId])

  // Filtered reports inside create modal searchable dropdown
  const filteredReportsForPicker = useMemo(() => {
    const q = reportSearchQuery.trim().toLowerCase()
    if (!q) return reports
    return reports.filter((r) => {
      const code = (r.report_code ?? '').toLowerCase()
      const desc = (r.description ?? '').toLowerCase()
      const imgDesc = (r.image_description ?? '').toLowerCase()
      const cat = (r.category ?? '').toLowerCase()
      const dept = (r.department ?? '').toLowerCase()
      return (
        code.includes(q) ||
        desc.includes(q) ||
        imgDesc.includes(q) ||
        cat.includes(q) ||
        dept.includes(q)
      )
    })
  }, [reports, reportSearchQuery])

  // Filtered Work Orders list
  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const term = search.trim().toLowerCase()
      const matchesSearch =
        !term ||
        [order.reference, order.reportCode ?? '', order.title, order.department, order.assignee ?? '']
          .some((val) => val.toLowerCase().includes(term))

      const matchesStatus = statusFilter === 'all' || order.status === statusFilter
      const matchesPriority = priorityFilter === 'all' || order.priority === priorityFilter
      const matchesDept = departmentFilter === 'all' || order.department === departmentFilter

      return matchesSearch && matchesStatus && matchesPriority && matchesDept
    })
  }, [orders, search, statusFilter, priorityFilter, departmentFilter])

  // Automatically match department UUID when a report is picked in Create flow
  const handleSelectReport = (reportId: string) => {
    setSelectedReportId(reportId)
    setCreateError('')
    const found = reports.find((r) => r.id === reportId)
    if (!found) return

    let matchedDeptId = ''
    if (found.assigned_department_id) {
      matchedDeptId = found.assigned_department_id
    } else if (found.department) {
      const targetName = found.department.trim().toLowerCase()
      const deptMatch = departments.find((d) => d.name.trim().toLowerCase() === targetName)
      if (deptMatch) matchedDeptId = deptMatch.id
    }
    if (matchedDeptId) {
      setNewDepartmentId(matchedDeptId)
      setNewAssignedTo('')
    }

    if (!newTitle) {
      const categoryLabel = found.category
        ? translateCategory(found.category, language)
        : found.report_code
      setNewTitle(isArabic ? `أمر عمل: ${categoryLabel}` : `Work Order: ${categoryLabel}`)
    }
  }

  const openCreateModal = () => {
    setCreateError('')
    if (effectiveRole === 'department_manager' && userDepartmentId) {
      setNewDepartmentId(userDepartmentId)
    }
    setCreateModalOpen(true)
  }

  const handleCloseCreateModal = () => {
    setCreateModalOpen(false)
    setReportSearchQuery('')
    setSelectedReportId('')
    setNewTitle('')
    setNewDescription('')
    setNewDepartmentId('')
    setNewAssignedTo('')
    setNewPriority('Medium')
    setNewTargetCompletionAt('')
    setCreateError('')
  }

  async function handleCreateSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setCreateError('')

    if (!selectedReportId) {
      setCreateError(t.requireReport)
      return
    }
    if (!newDepartmentId) {
      setCreateError(t.requireDepartment)
      return
    }
    const trimmedTitle = newTitle.trim()
    if (trimmedTitle.length < 3) {
      setCreateError(t.requireTitle)
      return
    }

    setCreateSubmitting(true)
    try {
      const token = await getAccessToken()
      const payload: Record<string, unknown> = {
        report_id: selectedReportId,
        department_id: newDepartmentId,
        title: trimmedTitle,
        priority: newPriority,
      }
      if (newDescription.trim()) {
        payload.description = newDescription.trim()
      }
      if (newTargetCompletionAt) {
        payload.target_completion_at = `${newTargetCompletionAt}T23:59:59.000Z`
      }
      if (newAssignedTo) {
        payload.assigned_to = newAssignedTo
      }

      const createRes = await adminApiClient<{ work_order_id: string }>('/v1/work-orders', {
        method: 'POST',
        token,
        body: JSON.stringify(payload),
      })

      handleCloseCreateModal()
      setSearch('')
      setStatusFilter('all')
      setPriorityFilter('all')
      setDepartmentFilter('all')
      setBannerSuccess(t.createdSuccess)

      const loadedList = await loadWorkOrdersData()
      if (
        createRes?.work_order_id &&
        loadedList &&
        !loadedList.some((woItem) => woItem.id === createRes.work_order_id)
      ) {
        try {
          const singleRes = await adminApiClient<{ work_order: ApiWorkOrder }>(
            `/v1/work-orders/${createRes.work_order_id}`,
            { token },
          )
          if (singleRes.work_order) {
            setRawOrders((prev) =>
              prev.some((item) => item.id === singleRes.work_order.id)
                ? prev
                : [singleRes.work_order, ...prev],
            )
          }
        } catch {
          setOrdersError(t.createdNotReturnedWarning)
        }
      }
    } catch (err) {
      setCreateError('WORK_ORDER_CREATE_FAILED')
    } finally {
      setCreateSubmitting(false)
    }
  }

  async function handleAssignOrder() {
    if (!selectedOrder || !assignEmployeeId || actionBusy) return
    setActionBusy(true)
    setActionError('')
    try {
      const token = await getAccessToken()
      await adminApiClient(`/v1/work-orders/${selectedOrder.id}/assign`, {
        method: 'POST',
        token,
        body: JSON.stringify({
          assigned_to: assignEmployeeId,
          ...(assignNote.trim() ? { note: assignNote.trim() } : {}),
        }),
      })
      setAssignNote('')
      setBannerSuccess(t.assignedSuccess)
      await Promise.all([
        loadWorkOrdersData(),
        loadOrderDrawerDetails(selectedOrder.id, selectedOrder.report_id),
      ])
    } catch (err) {
      setActionError('WORK_ORDER_ACTION_FAILED')
    } finally {
      setActionBusy(false)
    }
  }

  async function handleReviewOrder(decision: 'approved' | 'rejected') {
    if (!selectedOrder || actionBusy) return
    const trimmedNote = reviewNote.trim()
    if (decision === 'rejected' && !trimmedNote) {
      setActionError(t.reviewNoteRequired)
      return
    }
    setActionBusy(true)
    setActionError('')
    try {
      const token = await getAccessToken()
      await adminApiClient(`/v1/work-orders/${selectedOrder.id}/review`, {
        method: 'POST',
        token,
        body: JSON.stringify({
          decision,
          ...(trimmedNote ? { note: trimmedNote } : {}),
        }),
      })
      setReviewNote('')
      setBannerSuccess(decision === 'approved' ? t.approvedSuccess : t.rejectedSuccess)
      await Promise.all([
        loadWorkOrdersData(),
        loadOrderDrawerDetails(selectedOrder.id, selectedOrder.report_id),
      ])
    } catch (err) {
      setActionError('WORK_ORDER_ACTION_FAILED')
    } finally {
      setActionBusy(false)
    }
  }

  async function handleCancelOrder() {
    if (!selectedOrder || actionBusy) return
    const trimmedReason = cancelReason.trim()
    if (trimmedReason.length < 3) {
      setActionError(t.cancelReasonRequired)
      return
    }
    setActionBusy(true)
    setActionError('')
    try {
      const token = await getAccessToken()
      await adminApiClient(`/v1/work-orders/${selectedOrder.id}/cancel`, {
        method: 'POST',
        token,
        body: JSON.stringify({ reason: trimmedReason }),
      })
      setCancelReason('')
      setBannerSuccess(t.cancelledSuccess)
      await Promise.all([
        loadWorkOrdersData(),
        loadOrderDrawerDetails(selectedOrder.id, selectedOrder.report_id),
      ])
    } catch (err) {
      setActionError('WORK_ORDER_ACTION_FAILED')
    } finally {
      setActionBusy(false)
    }
  }

  async function handleStartOrder() {
    if (!selectedOrder || actionBusy) return
    setActionBusy(true)
    setActionError('')
    try {
      const token = await getAccessToken()
      await adminApiClient(`/v1/work-orders/${selectedOrder.id}/start`, {
        method: 'POST',
        token,
      })
      setBannerSuccess(t.startedSuccess)
      await Promise.all([
        loadWorkOrdersData(),
        loadOrderDrawerDetails(selectedOrder.id, selectedOrder.report_id),
      ])
    } catch (err) {
      setActionError('WORK_ORDER_ACTION_FAILED')
    } finally {
      setActionBusy(false)
    }
  }

  async function handleSubmitCompletion() {
    if (!selectedOrder || actionBusy) return
    if (evidenceFiles.length === 0 || evidenceFiles.length > 5) {
      setActionError(t.requireEvidencePhoto)
      return
    }
    setActionBusy(true)
    setActionError('')
    try {
      const token = await getAccessToken()
      const uploadedPaths: string[] = []
      for (const file of evidenceFiles) {
        const signRes = await adminApiClient<{
          storage_path: string
          token: string
          url: string
        }>(`/v1/work-orders/${selectedOrder.id}/evidence/sign`, {
          method: 'POST',
          token,
          body: JSON.stringify({ file_name: file.name }),
        })

        const { error: uploadError } = await supabase.storage
          .from('work-order-evidence')
          .uploadToSignedUrl(signRes.storage_path, signRes.token, file)

        if (uploadError) {
          throw new Error(uploadError.message)
        }
        uploadedPaths.push(signRes.storage_path)
      }

      await adminApiClient(`/v1/work-orders/${selectedOrder.id}/submit`, {
        method: 'POST',
        token,
        body: JSON.stringify({
          after_paths: uploadedPaths,
          ...(completionNotes.trim() ? { notes: completionNotes.trim() } : {}),
        }),
      })

      setEvidenceFiles([])
      setCompletionNotes('')
      setBannerSuccess(t.completedSubmitSuccess)
      await Promise.all([
        loadWorkOrdersData(),
        loadOrderDrawerDetails(selectedOrder.id, selectedOrder.report_id),
      ])
    } catch (err) {
      setActionError('WORK_ORDER_ACTION_FAILED')
    } finally {
      setActionBusy(false)
    }
  }

  const activeWorkOrderReportIds = useMemo(() => {
    const ids = new Set<string>()
    rawOrders.forEach((woItem) => {
      if (woItem.status !== 'completed' && woItem.status !== 'cancelled') {
        ids.add(woItem.report_id)
      }
    })
    return ids
  }, [rawOrders])

  const afterEvidenceItems = useMemo(
    () => (orderDetail?.evidence ?? []).filter((e) => Boolean(e.url)),
    [orderDetail],
  )
  const primaryAfterEvidence = afterEvidenceItems[0] ?? null
  const combinedEvidenceNotes = useMemo(() => {
    const notes = (orderDetail?.evidence ?? [])
      .map((e) => e.notes?.trim())
      .filter((n): n is string => Boolean(n))
    return notes.join('\n')
  }, [orderDetail])

  return (
    <div className="work-orders-page" dir={isArabic ? 'rtl' : 'ltr'}>
      {/* Page Header */}
      <header className="wo-page-header">
        <div className="wo-page-heading-copy">
          <span className="cg-module-eyebrow">
            {isArabic ? 'إدارة التكليفات الميدانية' : 'Field Dispatch & Execution'}
          </span>
          <div className="wo-title-wrapper">
            <ClipboardList className="wo-header-icon" size={26} aria-hidden="true" />
            <h1>{t.title}</h1>
          </div>
          <p className="wo-header-description">{t.subtitle}</p>
        </div>
        <div className="wo-header-actions">
          <button
            type="button"
            className="wo-btn-secondary"
            onClick={() => void loadWorkOrdersData()}
            disabled={ordersLoading}
          >
            <RefreshCw size={15} className={ordersLoading ? 'wo-spin' : ''} aria-hidden="true" />
            <span>{t.refresh}</span>
          </button>
          {isManagerOrAdmin && (
            <button
              type="button"
              className="wo-btn-primary"
              onClick={openCreateModal}
            >
              <Plus size={17} aria-hidden="true" />
              <span>{t.create}</span>
            </button>
          )}
        </div>
      </header>

      {/* Feedback Banners */}
      {ordersError && (
        <div className="wo-banner wo-banner-error" role="alert">
          <div className="wo-banner-content">
            <AlertTriangle size={16} aria-hidden="true" />
            <span>{ordersError === 'WORK_ORDERS_LOAD_FAILED' ? t.workOrdersLoadError : ordersError}</span>
          </div>
          <button
            type="button"
            className="wo-banner-dismiss"
            onClick={() => setOrdersError('')}
            aria-label={t.close}
          >
            <X size={15} />
          </button>
        </div>
      )}

      {bannerSuccess && (
        <div className="wo-banner wo-banner-success" role="status">
          <div className="wo-banner-content">
            <CheckCircle2 size={16} aria-hidden="true" />
            <span>{bannerSuccess}</span>
          </div>
          <button
            type="button"
            className="wo-banner-dismiss"
            onClick={() => setBannerSuccess('')}
            aria-label={t.close}
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <section className="wo-kpis-grid cg-kpi-grid" aria-label={t.title}>
        <article className="wo-kpi-card cg-kpi-card">
          <div className="wo-kpi-card-header cg-kpi-top">
            <span className="cg-kpi-label">{t.total}</span>
            <span className="wo-kpi-icon-pill cg-kpi-icon wo-icon-blue" aria-hidden="true">
              <ClipboardList size={17} />
            </span>
          </div>
          {ordersLoaded ? (
            <strong className="wo-kpi-value cg-kpi-value">{orders.length.toLocaleString(language === 'ar' ? 'ar-EG' : 'en-US')}</strong>
          ) : (
            <strong className="wo-kpi-value cg-kpi-value">?</strong>
          )}
          <span className="wo-kpi-subtext cg-kpi-meta">{t.totalKpiDesc}</span>
        </article>

        <article className="wo-kpi-card cg-kpi-card">
          <div className="wo-kpi-card-header cg-kpi-top">
            <span className="cg-kpi-label">{t.inProgress}</span>
            <span className="wo-kpi-icon-pill cg-kpi-icon wo-icon-amber" aria-hidden="true">
              <Wrench size={17} />
            </span>
          </div>
          {ordersLoaded ? (
            <strong className="wo-kpi-value cg-kpi-value">
              {orders.filter((o) => o.status === 'in_progress').length.toLocaleString(language === 'ar' ? 'ar-EG' : 'en-US')}
            </strong>
          ) : (
            <strong className="wo-kpi-value cg-kpi-value">?</strong>
          )}
          <span className="wo-kpi-subtext cg-kpi-meta">{t.inProgressKpiDesc}</span>
        </article>

        <article className="wo-kpi-card cg-kpi-card">
          <div className="wo-kpi-card-header cg-kpi-top">
            <span className="cg-kpi-label">{t.pendingVerification}</span>
            <span className="wo-kpi-icon-pill cg-kpi-icon wo-icon-violet" aria-hidden="true">
              <ShieldCheck size={17} />
            </span>
          </div>
          {ordersLoaded ? (
            <strong className="wo-kpi-value cg-kpi-value">
              {orders.filter((o) => o.status === 'pending_verification').length.toLocaleString(language === 'ar' ? 'ar-EG' : 'en-US')}
            </strong>
          ) : (
            <strong className="wo-kpi-value cg-kpi-value">?</strong>
          )}
          <span className="wo-kpi-subtext cg-kpi-meta">{t.pendingKpiDesc}</span>
        </article>

        <article className="wo-kpi-card cg-kpi-card">
          <div className="wo-kpi-card-header cg-kpi-top">
            <span className="cg-kpi-label">{t.completed}</span>
            <span className="wo-kpi-icon-pill cg-kpi-icon wo-icon-green" aria-hidden="true">
              <CheckCircle2 size={17} />
            </span>
          </div>
          {ordersLoaded ? (
            <strong className="wo-kpi-value cg-kpi-value">
              {orders.filter((o) => o.status === 'completed').length.toLocaleString(language === 'ar' ? 'ar-EG' : 'en-US')}
            </strong>
          ) : (
            <strong className="wo-kpi-value cg-kpi-value">?</strong>
          )}
          <span className="wo-kpi-subtext cg-kpi-meta">{t.completedKpiDesc}</span>
        </article>
      </section>

      {/* Toolbar & Filter Controls */}
      <section className="wo-toolbar-panel">
        <div className="wo-search-control">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.searchPlaceholder}
            aria-label={t.searchPlaceholder}
          />
          {search && (
            <button
              type="button"
              className="wo-clear-search-btn"
              onClick={() => setSearch('')}
              aria-label={t.resetFilters}
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="wo-filters-group">
          {/* Status Filter */}
          <div className="wo-select-wrap">
            <Filter size={15} aria-hidden="true" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label={t.statusFilter}
            >
              <option value="all">{t.allStatuses}</option>
              <option value="pending">{statusTranslations.pending[language]}</option>
              <option value="assigned">{statusTranslations.assigned[language]}</option>
              <option value="in_progress">{statusTranslations.in_progress[language]}</option>
              <option value="pending_verification">
                {statusTranslations.pending_verification[language]}
              </option>
              <option value="completed">{statusTranslations.completed[language]}</option>
              <option value="cancelled">{statusTranslations.cancelled[language]}</option>
            </select>
            <ChevronDown size={14} className="wo-select-arrow" />
          </div>

          {/* Priority Filter */}
          <div className="wo-select-wrap">
            <AlertTriangle size={15} aria-hidden="true" />
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              aria-label={t.priorityFilter}
            >
              <option value="all">{t.allPriorities}</option>
              <option value="Low">{priorityTranslations.Low[language]}</option>
              <option value="Medium">{priorityTranslations.Medium[language]}</option>
              <option value="High">{priorityTranslations.High[language]}</option>
              <option value="Critical">{priorityTranslations.Critical[language]}</option>
            </select>
            <ChevronDown size={14} className="wo-select-arrow" />
          </div>

          {/* Department Filter */}
          <div className="wo-select-wrap">
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              aria-label={t.departmentFilter}
            >
              <option value="all">{t.allDepartments}</option>
              {availableDepartmentNames.map((dept) => (
                <option key={dept} value={dept}>
                  {translateDepartment(dept, language)}
                </option>
              ))}
            </select>
            <ChevronDown size={14} className="wo-select-arrow" />
          </div>

          {/* Reset Filters */}
          {(search || statusFilter !== 'all' || priorityFilter !== 'all' || departmentFilter !== 'all') && (
            <button
              type="button"
              className="wo-reset-filters-btn"
              onClick={() => {
                setSearch('')
                setStatusFilter('all')
                setPriorityFilter('all')
                setDepartmentFilter('all')
              }}
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>{t.resetFilters}</span>
            </button>
          )}
        </div>
      </section>

      {/* Main Table Container */}
      <div className="wo-table-wrapper">
        <table className="wo-table">
          <thead>
            <tr>
              <th>{t.reference}</th>
              <th>{t.relatedReport}</th>
              <th>{t.titleCol}</th>
              <th>{t.departmentCol}</th>
              <th>{t.assigneeCol}</th>
              <th>{t.priorityCol}</th>
              <th>{t.statusCol}</th>
              <th>{t.createdAtCol}</th>
              <th>{t.targetCompletionCol}</th>
              <th className="wo-actions-col-th">{t.actionsCol}</th>
            </tr>
          </thead>
          <tbody>
            {ordersLoading && !ordersLoaded ? (
              <tr>
                <td colSpan={10} className="wo-empty-cell">
                  <div className="wo-empty-state">
                    <RefreshCw size={28} className="wo-spin" />
                    <p>{t.loadingOrders}</p>
                  </div>
                </td>
              </tr>
            ) : filteredOrders.length > 0 ? (
              filteredOrders.map((order) => {
                const prio = order.priority
                const stat = order.status
                return (
                  <tr key={order.id} className="wo-table-row">
                    <td>
                      <button
                        type="button"
                        className="wo-reference-btn"
                        onClick={() => openOrderDrawer(order)}
                      >
                        {order.reference}
                      </button>
                    </td>
                    <td>
                      <span className="wo-report-code-badge">
                        {order.reportCode || order.report_id.slice(0, 8)}
                      </span>
                    </td>
                    <td className="wo-title-cell">
                      <strong>{order.title}</strong>
                    </td>
                    <td>
                      <span className="wo-dept-badge">
                        {translateDepartment(order.department, language)}
                      </span>
                    </td>
                    <td>
                      <span className="wo-assignee-text">
                        <UserRound size={13} aria-hidden="true" />
                        {order.assignee || t.unassigned}
                      </span>
                    </td>
                    <td>
                      <span className={`wo-priority-badge wo-priority-${prio.toLowerCase()}`}>
                        {priorityTranslations[prio]?.[language] || prio}
                      </span>
                    </td>
                    <td>
                      <span className={`wo-status-badge wo-status-${stat}`}>
                        <span className="wo-status-dot" />
                        {statusTranslations[stat]?.[language] || stat}
                      </span>
                    </td>
                    <td className="wo-date-cell">
                      {new Date(order.created_at).toLocaleDateString(
                        isArabic ? 'ar-EG' : 'en-GB'
                      )}
                    </td>
                    <td className="wo-date-cell">
                      {order.target_completion_at
                        ? new Date(order.target_completion_at).toLocaleDateString(
                            isArabic ? 'ar-EG' : 'en-GB'
                          )
                        : '—'}
                    </td>
                    <td className="wo-actions-cell">
                      <button
                        type="button"
                        className="wo-action-icon-btn"
                        onClick={() => openOrderDrawer(order)}
                        title={t.viewDetails}
                        aria-label={t.viewDetails}
                      >
                        <Eye size={16} />
                      </button>
                    </td>
                  </tr>
                )
              })
            ) : (
              <tr>
                <td colSpan={10} className="wo-empty-cell">
                  <div className="wo-empty-state">
                    <div className="wo-empty-icon-wrap">
                      <ClipboardList size={36} strokeWidth={1.5} />
                    </div>
                    <h3>
                      {search || statusFilter !== 'all' || priorityFilter !== 'all' || departmentFilter !== 'all'
                        ? t.noMatchingTitle
                        : t.noOrdersTitle}
                    </h3>
                    <p>
                      {search || statusFilter !== 'all' || priorityFilter !== 'all' || departmentFilter !== 'all'
                        ? t.noMatchingDescription
                        : t.noOrdersDescription}
                    </p>
                    {isManagerOrAdmin && (
                      <div className="wo-empty-actions">
                        <button
                          type="button"
                          className="wo-btn-primary"
                          onClick={openCreateModal}
                        >
                          <Plus size={16} />
                          <span>{t.create}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Details Drawer / Modal */}
      {selectedOrder && (
        <div
          className="wo-modal-overlay"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeOrderDrawer()
          }}
        >
          <aside className="wo-details-drawer">
            <header className="wo-drawer-header">
              <div className="wo-drawer-title-group">
                <span className="wo-drawer-reference">{selectedOrder.reference}</span>
                <h2>{selectedOrder.title}</h2>
                <div className="wo-drawer-badges">
                  <span className={`wo-status-badge wo-status-${selectedOrder.status}`}>
                    <span className="wo-status-dot" />
                    {statusTranslations[selectedOrder.status]?.[language] || selectedOrder.status}
                  </span>
                  <span className={`wo-priority-badge wo-priority-${selectedOrder.priority.toLowerCase()}`}>
                    {priorityTranslations[selectedOrder.priority]?.[language] || selectedOrder.priority}
                  </span>
                  <span className="wo-dept-badge">
                    {translateDepartment(selectedOrder.department, language)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                className="wo-drawer-close-btn"
                onClick={closeOrderDrawer}
                aria-label={t.close}
              >
                <X size={20} />
              </button>
            </header>

            <div className="wo-drawer-scroll-body">
              {detailError && (
                <div className="wo-banner wo-banner-error" role="alert">
                  <div className="wo-banner-content">
                    <AlertTriangle size={15} />
                    <span>{detailError === 'WORK_ORDER_DETAILS_LOAD_FAILED' ? t.workOrderDetailsLoadError : detailError}</span>
                  </div>
                </div>
              )}

              {actionError && (
                <div className="wo-banner wo-banner-error" role="alert">
                  <div className="wo-banner-content">
                    <AlertTriangle size={15} />
                    <span>{actionError === 'WORK_ORDER_ACTION_FAILED' ? t.workOrderActionError : actionError}</span>
                  </div>
                </div>
              )}

              {/* Workflow Actions (Role-aware: Manager/Admin vs Assigned Employee) */}
              {selectedOrder.status !== 'completed' &&
                selectedOrder.status !== 'cancelled' &&
                (isManagerOrAdmin ||
                  (isEmployee && selectedOrder.assigned_to === currentUserId &&
                    (selectedOrder.status === 'assigned' || selectedOrder.status === 'in_progress'))) && (
                <section className="wo-drawer-section">
                  <h3>
                    <Wrench size={17} aria-hidden="true" />
                    <span>{t.manageActionsTitle}</span>
                  </h3>

                  {/* Employee: Start Work */}
                  {isEmployee &&
                    selectedOrder.assigned_to === currentUserId &&
                    selectedOrder.status === 'assigned' && (
                      <div className="wo-drawer-action-card">
                        <h4>{t.startWorkTitle}</h4>
                        <div className="wo-drawer-action-row">
                          <button
                            type="button"
                            className="wo-btn-primary"
                            disabled={actionBusy}
                            onClick={() => void handleStartOrder()}
                          >
                            <Play size={15} />
                            <span>{actionBusy ? t.startingWork : t.startWorkBtn}</span>
                          </button>
                        </div>
                      </div>
                    )}

                  {/* Employee: Upload After Evidence & Submit Completion */}
                  {isEmployee &&
                    selectedOrder.assigned_to === currentUserId &&
                    selectedOrder.status === 'in_progress' && (
                      <div className="wo-drawer-action-card">
                        <h4>{t.submitCompletionTitle}</h4>
                        <div className="wo-form-field">
                          <label htmlFor="wo-employee-evidence-input">{t.completionPhotosLabel}</label>
                          <input
                            id="wo-employee-evidence-input"
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            multiple
                            disabled={actionBusy}
                            onChange={(e) => {
                              const picked = Array.from(e.target.files ?? []).slice(0, 5)
                              setEvidenceFiles(picked)
                            }}
                          />
                        </div>
                        <div className="wo-form-field">
                          <textarea
                            rows={2}
                            value={completionNotes}
                            onChange={(e) => setCompletionNotes(e.target.value)}
                            placeholder={t.completionNotesPlaceholder}
                            disabled={actionBusy}
                          />
                        </div>
                        <div className="wo-drawer-action-row">
                          <button
                            type="button"
                            className="wo-btn-primary"
                            disabled={actionBusy || evidenceFiles.length === 0}
                            onClick={() => void handleSubmitCompletion()}
                          >
                            <Upload size={15} />
                            <span>{actionBusy ? t.submittingCompletion : t.submitCompletionBtn}</span>
                          </button>
                        </div>
                      </div>
                    )}

                  {/* Manager/Admin: Review card when awaiting verification */}
                  {isManagerOrAdmin && selectedOrder.status === 'pending_verification' && (
                    <div className="wo-drawer-action-card">
                      <h4>{t.reviewTitle}</h4>
                      <div className="wo-form-field">
                        <textarea
                          rows={2}
                          value={reviewNote}
                          onChange={(e) => setReviewNote(e.target.value)}
                          placeholder={t.reviewNotePlaceholder}
                          disabled={actionBusy}
                        />
                      </div>
                      <div className="wo-drawer-action-row">
                        <button
                          type="button"
                          className="wo-btn-success"
                          disabled={actionBusy}
                          onClick={() => void handleReviewOrder('approved')}
                        >
                          <ThumbsUp size={15} />
                          <span>{actionBusy ? t.submitting : t.approveBtn}</span>
                        </button>
                        <button
                          type="button"
                          className="wo-btn-danger"
                          disabled={actionBusy}
                          onClick={() => void handleReviewOrder('rejected')}
                        >
                          <ThumbsDown size={15} />
                          <span>{actionBusy ? t.submitting : t.rejectBtn}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Manager/Admin: Assign / Reassign card */}
                  {isManagerOrAdmin &&
                    (selectedOrder.status === 'pending' ||
                    selectedOrder.status === 'assigned' ||
                    selectedOrder.status === 'in_progress') && (
                    <div className="wo-drawer-action-card">
                      <h4>{t.assignTitle}</h4>
                      <div className="wo-form-field">
                        <select
                          value={assignEmployeeId}
                          onChange={(e) => setAssignEmployeeId(e.target.value)}
                          disabled={
                            actionBusy ||
                            !ordersLoaded ||
                            Boolean(profilesError) ||
                            drawerDepartmentEmployees.length === 0
                          }
                        >
                          <option value="">
                            {!ordersLoaded && ordersLoading
                              ? t.loadingEmployees
                              : profilesError
                                ? t.employeesLoadError
                                : drawerDepartmentEmployees.length === 0
                                  ? !isAdmin
                                    ? t.employeeDirectoryUnavailableSelect
                                    : t.woNoEmployees
                                  : t.selectEmployeePrompt}
                          </option>
                          {drawerDepartmentEmployees.map((emp) => (
                            <option key={emp.id} value={emp.id}>
                              {formatEmployeeOptionLabel(emp)}
                            </option>
                          ))}
                        </select>
                        {profilesError && (
                          <small style={{ color: '#b91c1c', display: 'block', marginTop: '4px' }}>
                            {t.employeesLoadError}
                          </small>
                        )}
                        {!profilesError &&
                          ordersLoaded &&
                          !isAdmin &&
                          drawerDepartmentEmployees.length === 0 && (
                            <small style={{ color: 'var(--cg-text-muted)', display: 'block', marginTop: '4px' }}>
                              {t.employeeDirectoryRestrictedNote}
                            </small>
                          )}
                      </div>
                      <div className="wo-form-field">
                        <input
                          type="text"
                          value={assignNote}
                          onChange={(e) => setAssignNote(e.target.value)}
                          placeholder={t.assignNotePlaceholder}
                          disabled={actionBusy}
                        />
                      </div>
                      <div className="wo-drawer-action-row">
                        <button
                          type="button"
                          className="wo-btn-primary"
                          disabled={actionBusy || !assignEmployeeId}
                          onClick={() => void handleAssignOrder()}
                        >
                          <UserPlus size={15} />
                          <span>{actionBusy ? t.assigning : t.assignBtn}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Manager/Admin: Cancel card */}
                  {isManagerOrAdmin && (
                  <div className="wo-drawer-action-card">
                    <h4>{t.cancelTitle}</h4>
                    <div className="wo-form-field">
                      <input
                        type="text"
                        value={cancelReason}
                        onChange={(e) => setCancelReason(e.target.value)}
                        placeholder={t.cancelReasonPlaceholder}
                        disabled={actionBusy}
                      />
                    </div>
                    <div className="wo-drawer-action-row">
                      <button
                        type="button"
                        className="wo-btn-danger"
                        disabled={actionBusy || cancelReason.trim().length < 3}
                        onClick={() => void handleCancelOrder()}
                      >
                        <Ban size={15} />
                        <span>{actionBusy ? t.submitting : t.cancelBtn}</span>
                      </button>
                    </div>
                  </div>
                  )}
                </section>
              )}

              {/* Linked Report Information */}
              <section className="wo-drawer-section">
                <h3>
                  <FileText size={17} aria-hidden="true" />
                  <span>{t.reportDetails}</span>
                </h3>
                {(() => {
                  const linkedReport = reportsById.get(selectedOrder.report_id)
                  return (
                    <div className="wo-report-preview-box">
                      <div className="wo-report-preview-meta">
                        <div>
                          <label>{t.relatedReport}</label>
                          <strong>{selectedOrder.reportCode || linkedReport?.report_code || selectedOrder.report_id}</strong>
                        </div>
                        <div>
                          <label>{t.departmentCol}</label>
                          <strong>{translateDepartment(linkedReport?.department || selectedOrder.department, language)}</strong>
                        </div>
                        <div>
                          <label>{isArabic ? 'تاريخ البلاغ' : 'Report Date'}</label>
                          <strong>
                            {linkedReport?.created_at
                              ? new Date(linkedReport.created_at).toLocaleDateString(
                                  isArabic ? 'ar-EG' : 'en-GB'
                                )
                              : t.notAvailable}
                          </strong>
                        </div>
                        <div>
                          <label>{t.location}</label>
                          {linkedReport?.latitude != null && linkedReport?.longitude != null ? (
                            <a
                              href={`https://www.google.com/maps?q=${linkedReport.latitude},${linkedReport.longitude}`}
                              target="_blank"
                              rel="noreferrer"
                              className="wo-maps-link"
                            >
                              <MapPin size={13} />
                              <span>{t.viewOnMap}</span>
                              <ExternalLink size={12} />
                            </a>
                          ) : (
                            <span>{t.notAvailable}</span>
                          )}
                        </div>
                      </div>

                      {/* Citizen Description */}
                      <div className="wo-report-desc-field">
                        <label>{t.citizenDescription}</label>
                        <p>{linkedReport?.description?.trim() || t.notAvailable}</p>
                      </div>

                      {/* AI Description */}
                      {linkedReport?.image_description && (
                        <div className="wo-report-ai-card">
                          <label>{t.aiDescription}</label>
                          <p>{linkedReport.image_description}</p>
                        </div>
                      )}
                    </div>
                  )
                })()}
              </section>

              {/* Work Order Description */}
              {selectedOrder.description && (
                <section className="wo-drawer-section">
                  <h3>
                    <Layers size={17} aria-hidden="true" />
                    <span>{t.titleCol}</span>
                  </h3>
                  <p className="wo-order-description-text">{selectedOrder.description}</p>
                </section>
              )}

              {/* Evidence Section (Before / After) */}
              <section className="wo-drawer-section">
                <h3>
                  <ImageIcon size={17} aria-hidden="true" />
                  <span>{t.evidenceSection}</span>
                </h3>
                <div className="wo-evidence-grid">
                  {/* Before / Original Image */}
                  <article className="wo-evidence-card">
                    <div className="wo-evidence-card-header">
                      <span>{t.beforeImage}</span>
                      <span className="wo-evidence-tag">{t.viewOriginal}</span>
                    </div>
                    <div className="wo-evidence-image-viewport">
                      {detailLoading ? (
                        <div className="wo-evidence-placeholder">
                          <RefreshCw size={22} className="wo-spin" />
                          <span>{t.loadingDetails}</span>
                        </div>
                      ) : beforeImageUrl ? (
                        <img
                          src={beforeImageUrl}
                          alt={t.beforeImage}
                          className="wo-evidence-img"
                        />
                      ) : (
                        <div className="wo-evidence-placeholder">
                          <ImageIcon size={26} />
                          <span>{t.noBeforeImage}</span>
                        </div>
                      )}
                    </div>
                  </article>

                  {/* After / Repair Evidence */}
                  <article className="wo-evidence-card">
                    <div className="wo-evidence-card-header">
                      <span>{t.afterImage}</span>
                      <span
                        className={`wo-evidence-tag ${
                          primaryAfterEvidence ? 'wo-tag-verified' : 'wo-tag-pending'
                        }`}
                      >
                        {primaryAfterEvidence ? t.evidenceBadge : t.pendingBadge}
                      </span>
                    </div>
                    <div className="wo-evidence-image-viewport">
                      {detailLoading ? (
                        <div className="wo-evidence-placeholder">
                          <RefreshCw size={22} className="wo-spin" />
                          <span>{t.loadingDetails}</span>
                        </div>
                      ) : primaryAfterEvidence?.url ? (
                        <img
                          src={primaryAfterEvidence.url}
                          alt={t.afterImage}
                          className="wo-evidence-img"
                        />
                      ) : (
                        <div className="wo-evidence-placeholder">
                          <ImageIcon size={26} />
                          <span>{t.noAfterImage}</span>
                        </div>
                      )}
                    </div>
                  </article>
                </div>

                {afterEvidenceItems.length > 1 && (
                  <div className="wo-evidence-extra-grid">
                    {afterEvidenceItems.slice(1).map((item) => (
                      <a
                        key={item.id}
                        href={item.url ?? '#'}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <img
                          src={item.url ?? ''}
                          alt={t.afterImage}
                          className="wo-evidence-thumb"
                        />
                      </a>
                    ))}
                  </div>
                )}

                {/* Evidence Note */}
                <div className="wo-evidence-note-block">
                  <label>{t.evidenceNote}</label>
                  <p>{combinedEvidenceNotes || selectedOrder.review_note || t.noEvidenceNote}</p>
                </div>
              </section>

              {/* Lifecycle & Event Timeline */}
              <section className="wo-drawer-section">
                <h3>
                  <Clock3 size={17} aria-hidden="true" />
                  <span>{t.timelineSection}</span>
                </h3>
                <div className="wo-timeline-list">
                  {detailLoading ? (
                    <p className="wo-subdued-text">{t.loadingDetails}</p>
                  ) : orderEvents.length > 0 ? (
                    orderEvents.map((ev) => {
                      const actorName = ev.actor_id
                        ? getProfileDisplayName(profilesById.get(ev.actor_id))
                        : null
                      const actionLabel =
                        eventActionTranslations[ev.action]?.[language] || ev.action
                      return (
                        <div key={ev.id} className="wo-timeline-node">
                          <span className="wo-timeline-bullet" />
                          <div className="wo-timeline-content">
                            <strong>
                              {actionLabel}
                              {actorName ? ` · ${actorName}` : ''}
                            </strong>
                            <time>
                              {new Date(ev.created_at).toLocaleString(
                                isArabic ? 'ar-EG' : 'en-GB',
                              )}
                            </time>
                            {ev.note && <p>{ev.note}</p>}
                          </div>
                        </div>
                      )
                    })
                  ) : (
                    <p className="wo-subdued-text">{t.noEvents}</p>
                  )}
                </div>
              </section>
            </div>

            <footer className="wo-drawer-footer">
              <button
                type="button"
                className="wo-btn-secondary"
                onClick={closeOrderDrawer}
              >
                {t.close}
              </button>
            </footer>
          </aside>
        </div>
      )}

      {/* Create Work Order Modal */}
      {createModalOpen && (
        <div
          className="wo-modal-overlay"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleCloseCreateModal()
          }}
        >
          <div className="wo-create-dialog">
            <header className="wo-create-dialog-header">
              <div className="wo-create-dialog-title">
                <div className="wo-create-icon-badge">
                  <Plus size={20} />
                </div>
                <div>
                  <h2>{t.createTitle}</h2>
                  <p>{t.createSubtitle}</p>
                </div>
              </div>
              <button
                type="button"
                className="wo-dialog-close-btn"
                onClick={handleCloseCreateModal}
                aria-label={t.close}
              >
                <X size={19} />
              </button>
            </header>

            <form
              onSubmit={(e) => void handleCreateSubmit(e)}
              className="wo-create-form"
            >
              {createError && (
                <div className="wo-banner wo-banner-error" role="alert">
                  <div className="wo-banner-content">
                    <AlertTriangle size={16} />
                    <span>{createError === 'WORK_ORDER_CREATE_FAILED' ? t.workOrderCreateError : createError}</span>
                  </div>
                </div>
              )}

              {/* Duplicate Prevention Notice */}
              <div className="wo-callout-warning">
                <AlertCircle size={18} className="wo-callout-icon" />
                <p>{t.duplicateReportNotice}</p>
              </div>

              {/* Step 1: Searchable Report Selector */}
              <fieldset className="wo-form-fieldset">
                <legend className="wo-form-legend">{t.selectReportSection}</legend>

                {reportsLoading && (
                  <p className="wo-loading-reports-note">
                    <RefreshCw size={14} className="wo-spin" /> {t.loadingReports}
                  </p>
                )}

                {reportsError && (
                  <p className="wo-error-reports-note">
                    <AlertTriangle size={14} /> {t.reportsLoadError}: {reportsError}
                  </p>
                )}

                <div className="wo-report-search-input-wrap">
                  <Search size={15} aria-hidden="true" />
                  <input
                    type="text"
                    value={reportSearchQuery}
                    onChange={(e) => setReportSearchQuery(e.target.value)}
                    placeholder={t.searchReportPlaceholder}
                    disabled={reportsLoading || Boolean(reportsError)}
                  />
                  {reportSearchQuery && (
                    <button
                      type="button"
                      className="wo-search-clear-mini"
                      onClick={() => setReportSearchQuery('')}
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>

                <div className="wo-report-select-dropdown-wrap">
                  <select
                    value={selectedReportId}
                    onChange={(e) => handleSelectReport(e.target.value)}
                    disabled={reportsLoading || Boolean(reportsError) || reports.length === 0}
                    className="wo-report-picker-select"
                  >
                    <option value="">{t.selectReportPrompt}</option>
                    {filteredReportsForPicker.slice(0, 150).map((rep) => {
                      const code = rep.report_code || rep.id.slice(0, 8)
                      const cat = rep.category ? translateCategory(rep.category, language) : ''
                      const dept = rep.department ? ` · ${translateDepartment(rep.department, language)}` : ''
                      const hasActiveOrder = activeWorkOrderReportIds.has(rep.id)
                      const activeTag = hasActiveOrder ? ` · (${t.hasActiveOrderTag})` : ''
                      const desc = rep.description ? ` - ${rep.description.slice(0, 38)}...` : ''
                      return (
                        <option key={rep.id} value={rep.id}>
                          {code} [{cat}{dept}]{activeTag}{desc}
                        </option>
                      )
                    })}
                  </select>
                  <ChevronDown size={15} className="wo-picker-arrow" />
                </div>

                {/* Selected Report Preview Card */}
                {selectedReportForCreate && (
                  <div className="wo-selected-report-preview-card">
                    <div className="wo-preview-card-header">
                      <span className="wo-preview-code">{selectedReportForCreate.report_code}</span>
                      <span className="wo-preview-dept">
                        {translateDepartment(selectedReportForCreate.department, language)}
                      </span>
                    </div>

                    <div className="wo-preview-grid">
                      <div>
                        <label>{isArabic ? 'التصنيف' : 'Category'}</label>
                        <span>
                          {selectedReportForCreate.category
                            ? translateCategory(selectedReportForCreate.category, language)
                            : t.notAvailable}
                        </span>
                      </div>
                      <div>
                        <label>{isArabic ? 'الحالة الحالية' : 'Report Status'}</label>
                        <span>{selectedReportForCreate.status}</span>
                      </div>
                      <div>
                        <label>{isArabic ? 'تاريخ البلاغ' : 'Date'}</label>
                        <span>
                          {new Date(selectedReportForCreate.created_at).toLocaleDateString(
                            isArabic ? 'ar-EG' : 'en-GB'
                          )}
                        </span>
                      </div>
                      <div>
                        <label>{t.location}</label>
                        <span>
                          {selectedReportForCreate.latitude != null && selectedReportForCreate.longitude != null
                            ? t.locationAvailable
                            : t.notAvailable}
                        </span>
                      </div>
                    </div>

                    {selectedReportForCreate.description && (
                      <div className="wo-preview-desc">
                        <label>{t.citizenDescription}</label>
                        <p>{selectedReportForCreate.description}</p>
                      </div>
                    )}
                  </div>
                )}
              </fieldset>

              {/* Step 2: Work Order Fields */}
              <fieldset className="wo-form-fieldset">
                <legend className="wo-form-legend">{t.woDetailsSection}</legend>

                <div className="wo-form-field">
                  <label htmlFor="wo-title-input">
                    {t.woTitleLabel} <span className="wo-required-mark">*</span>
                  </label>
                  <input
                    id="wo-title-input"
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder={t.woTitlePlaceholder}
                    maxLength={200}
                    required
                  />
                </div>

                <div className="wo-form-field">
                  <label htmlFor="wo-desc-input">{t.woDescLabel}</label>
                  <textarea
                    id="wo-desc-input"
                    rows={3}
                    value={newDescription}
                    onChange={(e) => setNewDescription(e.target.value)}
                    placeholder={t.woDescPlaceholder}
                    maxLength={2000}
                  />
                </div>

                <div className="wo-form-row">
                  <div className="wo-form-field">
                    <label htmlFor="wo-dept-select">
                      {t.woDeptLabel} <span className="wo-required-mark">*</span>
                    </label>
                    <select
                      id="wo-dept-select"
                      value={newDepartmentId}
                      disabled={
                        (effectiveRole === 'department_manager' && Boolean(userDepartmentId)) ||
                        Boolean(selectedReportForCreate?.assigned_department_id)
                      }
                      onChange={(e) => {
                        setNewDepartmentId(e.target.value)
                        setNewAssignedTo('')
                      }}
                      required
                    >
                      <option value="">{isArabic ? '-- اختر الجهة --' : '-- Select Department --'}</option>
                      {departments.map((dept) => (
                        <option key={dept.id} value={dept.id}>
                          {translateDepartment(dept.name, language)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="wo-form-field">
                    <label htmlFor="wo-prio-select">
                      {t.woPriorityLabel} <span className="wo-required-mark">*</span>
                    </label>
                    <select
                      id="wo-prio-select"
                      value={newPriority}
                      onChange={(e) => setNewPriority(e.target.value as Priority)}
                    >
                      <option value="Low">{priorityTranslations.Low[language]}</option>
                      <option value="Medium">{priorityTranslations.Medium[language]}</option>
                      <option value="High">{priorityTranslations.High[language]}</option>
                      <option value="Critical">{priorityTranslations.Critical[language]}</option>
                    </select>
                  </div>
                </div>

                <div className="wo-form-row">
                  <div className="wo-form-field">
                    <label htmlFor="wo-assignee-select">{t.woAssigneeLabel}</label>
                    <select
                      id="wo-assignee-select"
                      value={newAssignedTo}
                      onChange={(e) => setNewAssignedTo(e.target.value)}
                      disabled={
                        !newDepartmentId ||
                        !ordersLoaded ||
                        Boolean(profilesError) ||
                        createDepartmentEmployees.length === 0
                      }
                    >
                      <option value="">
                        {!newDepartmentId
                          ? t.selectEmployeePrompt
                          : !ordersLoaded && ordersLoading
                            ? t.loadingEmployees
                            : profilesError
                              ? t.employeesLoadError
                              : createDepartmentEmployees.length === 0
                                ? !isAdmin
                                  ? t.employeeDirectoryUnavailableSelect
                                  : t.woNoEmployees
                                : t.unassigned}
                      </option>
                      {createDepartmentEmployees.map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {formatEmployeeOptionLabel(emp)}
                        </option>
                      ))}
                    </select>
                    {profilesError && (
                      <small style={{ color: '#b91c1c', display: 'block', marginTop: '4px' }}>
                        {t.employeesLoadError}
                      </small>
                    )}
                    {!profilesError &&
                      ordersLoaded &&
                      !isAdmin &&
                      newDepartmentId &&
                      createDepartmentEmployees.length === 0 && (
                        <small style={{ color: 'var(--cg-text-muted)', display: 'block', marginTop: '4px' }}>
                          {t.employeeDirectoryRestrictedNote}
                        </small>
                      )}
                  </div>

                  <div className="wo-form-field">
                    <label htmlFor="wo-due-input">{t.woDueDateLabel}</label>
                    <input
                      id="wo-due-input"
                      type="date"
                      value={newTargetCompletionAt}
                      onChange={(e) => setNewTargetCompletionAt(e.target.value)}
                    />
                  </div>
                </div>
              </fieldset>

              <footer className="wo-create-actions">
                <button
                  type="button"
                  className="wo-btn-secondary"
                  onClick={handleCloseCreateModal}
                  disabled={createSubmitting}
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="wo-btn-primary"
                  disabled={createSubmitting || !selectedReportId || !newDepartmentId || newTitle.trim().length < 3}
                >
                  <Plus size={16} />
                  <span>{createSubmitting ? t.creating : t.submitCreate}</span>
                </button>
              </footer>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
