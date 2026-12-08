
import { useEffect, useState, type FormEvent } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import { adminApiClient } from './lib/api'
import './App.css'
import {
  AlertCircle,
  BarChart3,
  Bell,
  Building2,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock3,
  Download,
  FileText,
  MapPinned,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  Settings2,
  TrendingUp,
  UsersRound,
} from 'lucide-react'
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  AreaChart,
  Area,
} from 'recharts'
import GISMap from './GISMap'
import WorkOrders from './WorkOrders'
import Settings from './Settings'
import UsersPermissions from './UsersPermissions'
import './egyptian-theme.css'
import { getTranslation, translateStatus, translateCategory, translateSeverity, translateDepartment, type Language } from './i18n'
import {
  canAccessUsersPermissions,
  filterReportsForStaffRole,
  getRoleDisplayLabel,
  isStaffRole,
  normalizeRole,
} from './lib/roles'

type Profile = {
  id: string
  role: string
  full_name?: string | null
  display_name?: string | null
  department_id?: string | null
  department?: string | null
  is_active?: boolean | null
  email?: string | null
}

type Report = {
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
  updated_at?: string | null
}
type NotificationItem = {
  id: string
  report_id: string | null
  type: string
  title: string
  body: string | null
  read: boolean
  created_at: string
}

function formatDashboardNumber(value: number, language: Language): string {
  return value.toLocaleString(language === 'ar' ? 'ar-EG' : 'en-GB', {
    useGrouping: false,
  })
}

function App() {
    const [language, setLanguage] = useState<Language>(() => {
    const savedLanguage = localStorage.getItem('civicguard-language')
    return savedLanguage === 'en' ? 'en' : 'ar'
  })
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [checkingSession, setCheckingSession] = useState(true)
  const [checkingProfile, setCheckingProfile] = useState(false)
  const [reports, setReports] = useState<Report[]>([])
  const [assignedReportIds, setAssignedReportIds] = useState<Set<string>>(() => new Set())

  type TrendPeriod = '7d' | '30d' | '3m' | '6m' | '12m'
  const [trendPeriod, setTrendPeriod] = useState<TrendPeriod>('6m')

  const [reportsLoading, setReportsLoading] = useState(false)
  const [reportsError, setReportsError] = useState('')
  const [filter, setFilter] = useState('all')
  const [reportsSearch, setReportsSearch] = useState('')
  const [reportsSeverityFilter, setReportsSeverityFilter] = useState('all')
  const [reportsPage, setReportsPage] = useState(1)
  const [notificationFilter, setNotificationFilter] = useState<'all' | 'unread' | 'read'>('all')
  const [selectedReportIds, setSelectedReportIds] = useState<Set<string>>(() => new Set())
  type ActivePage = 'overview' | 'reports' | 'gis' | 'notifications' | 'users' | 'workorders' | 'settings'
  const [rawActivePage, setActivePage] = useState<ActivePage>('gis')
  const activePage: ActivePage =
    rawActivePage === 'users' && profile && !canAccessUsersPermissions(profile.role)
      ? 'gis'
      : rawActivePage
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [notificationsLoading, setNotificationsLoading] = useState(false)
  const [notificationsError, setNotificationsError] = useState('')
  const [notificationDropdownOpen, setNotificationDropdownOpen] = useState(false)

  function navigateToPage(page: ActivePage) {
    if (page === 'users' && !canAccessUsersPermissions(profile?.role)) {
      setActivePage('gis')
      setNotificationDropdownOpen(false)
      return
    }
    setActivePage(page)
    setNotificationDropdownOpen(false)
  }


  // Initialize and synchronize civicguard-theme (light / dark / system)
  useEffect(() => {
    function applyAppTheme() {
      const stored = localStorage.getItem('civicguard-theme');
      const theme = stored === 'dark' || stored === 'light' || stored === 'system' ? stored : 'system';
      const root = document.documentElement;
      if (theme === 'system') {
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        root.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
      } else {
        root.setAttribute('data-theme', theme);
      }
    }

    applyAppTheme();

    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const mqHandler = () => {
      const stored = localStorage.getItem('civicguard-theme');
      if (stored === 'system' || !stored) {
        applyAppTheme();
      }
    };
    mq.addEventListener('change', mqHandler);
    return () => mq.removeEventListener('change', mqHandler);
  }, []);

  useEffect(() => {
  localStorage.setItem('civicguard-language', language)
  document.documentElement.setAttribute('lang', language)
  document.documentElement.setAttribute(
    'dir',
    language === 'ar' ? 'rtl' : 'ltr'
  )
}, [language])
  // Restore the current Supabase session and listen for login/logout.
  useEffect(() => {
    let mounted = true

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) {
        setUser(session?.user ?? null)
        setProfile(null)
        setReports([])
        setError('')
      }
    })

    async function restoreSession() {
      const { data, error: sessionError } =
        await supabase.auth.getSession()

      if (!mounted) return

      if (sessionError) {
        setError(sessionError.message)
      }

      setUser(data.session?.user ?? null)
      setCheckingSession(false)
    }

    void restoreSession()

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  // Read and verify the signed-in staff user's profile and role.
  useEffect(() => {
    let mounted = true

    async function checkStaffRole() {
      if (!user) {
        setProfile(null)
        setCheckingProfile(false)
        return
      }

      setCheckingProfile(true)
      setError('')

      const fullCols = 'id, role, full_name, display_name, department_id, is_active, email'
      const fallbackCols = 'id, role, full_name, display_name, department_id, email'

      let profileRes = await supabase
        .from('profiles')
        .select(fullCols)
        .eq('id', user.id)
        .maybeSingle()

      if (profileRes.error && /is_active/i.test(profileRes.error.message || '')) {
        profileRes = (await supabase
          .from('profiles')
          .select(fallbackCols)
          .eq('id', user.id)
          .maybeSingle()) as typeof profileRes
      }

      if (!mounted) return

      if (profileRes.error) {
        setProfile(null)
        setError(
          `Could not verify your account role: ${profileRes.error.message}`,
        )
        setCheckingProfile(false)
        return
      }

      const rawProfile = profileRes.data as Profile | null
      const normalizedRole = normalizeRole(rawProfile?.role)

      if (!rawProfile || !isStaffRole(normalizedRole)) {
        setProfile(null)
        setError(
          language === 'ar'
            ? 'تم رفض الوصول. هذا الحساب غير مصرح له بدخول بوابة الموظفين والإدارة.'
            : 'Access denied. This portal is restricted to authorized CivicGuard staff accounts.',
        )
        setCheckingProfile(false)
        await supabase.auth.signOut()
        return
      }

      if (rawProfile.is_active === false) {
        setProfile(null)
        setError(
          language === 'ar'
            ? 'حسابك موقوف حاليًا. يرجى التواصل مع مدير النظام.'
            : 'Your account is currently inactive. Please contact an administrator.',
        )
        setCheckingProfile(false)
        await supabase.auth.signOut()
        return
      }

      let departmentName: string | null = null
      if (rawProfile.department_id) {
        const { data: deptRow } = await supabase
          .from('departments')
          .select('name')
          .eq('id', rawProfile.department_id)
          .maybeSingle()
        if (deptRow && typeof deptRow.name === 'string') {
          departmentName = deptRow.name
        }
      }

      if (!mounted) return

      setProfile({
        ...rawProfile,
        role: normalizedRole,
        department: departmentName,
      })
      setCheckingProfile(false)
    }

    void checkStaffRole()

    return () => {
      mounted = false
    }
  }, [user, language])

  async function fetchEmployeeAssignedReportIds(token: string): Promise<Set<string>> {
    const collected = new Set<string>()
    let offset = 0
    const pageLimit = 100
    for (let page = 0; page < 5; page += 1) {
      const woRes = await adminApiClient<{ work_orders: Array<{ report_id: string }> }>(
        `/v1/work-orders?limit=${pageLimit}&offset=${offset}`,
        { token },
      )
      const rows = woRes.work_orders ?? []
      rows.forEach((wo) => {
        if (wo.report_id) collected.add(wo.report_id)
      })
      if (rows.length < pageLimit) break
      offset += pageLimit
    }
    return collected
  }

  // Load reports from the Node.js API once staff role is verified
  async function loadReportsFromApi() {
    if (!user || !isStaffRole(profile?.role)) return

    const { data: sessionData } = await supabase.auth.getSession()
    setReportsLoading(true)
    setReportsError('')

    try {
      const token = sessionData.session?.access_token
      if (!token) throw new Error('No valid session token found')

      const role = normalizeRole(profile?.role)
      const [reportsRes, assignedIds] = await Promise.all([
        adminApiClient<{ reports: Report[] }>('/v1/authority/reports?limit=1000', { token }),
        role === 'employee' ? fetchEmployeeAssignedReportIds(token) : Promise.resolve(new Set<string>()),
      ])
      setReports(reportsRes.reports ?? [])
      setAssignedReportIds(assignedIds)
    } catch (err) {
      setReports([])
      setAssignedReportIds(new Set())
      setReportsError(
        `Reports could not be loaded: ${(err as Error).message}`,
      )
    } finally {
      setReportsLoading(false)
    }
  }

  useEffect(() => {
    if (!user || !isStaffRole(profile?.role)) return

    let cancelled = false
    const fetchInitialReports = async () => {
      const { data: sessionData } = await supabase.auth.getSession()
      if (cancelled) return
      setReportsLoading(true)
      setReportsError('')
      try {
        const token = sessionData.session?.access_token
        if (!token) throw new Error('No valid session token found')
        const role = normalizeRole(profile?.role)
        const [reportsRes, assignedIds] = await Promise.all([
          adminApiClient<{ reports: Report[] }>('/v1/authority/reports?limit=1000', { token }),
          role === 'employee' ? fetchEmployeeAssignedReportIds(token) : Promise.resolve(new Set<string>()),
        ])
        if (!cancelled) {
          setReports(reportsRes.reports ?? [])
          setAssignedReportIds(assignedIds)
        }
      } catch (err) {
        if (!cancelled) {
          setReports([])
          setAssignedReportIds(new Set())
          setReportsError(
            `Reports could not be loaded: ${(err as Error).message}`,
          )
        }
      } finally {
        if (!cancelled) setReportsLoading(false)
      }
    }
    void fetchInitialReports()

    const channel = supabase
      .channel('app-reports-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'reports' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const newReport = payload.new as Report
            setReports((current) => {
              if (current.some((r) => r.id === newReport.id)) return current
              return [newReport, ...current]
            })
          } else if (payload.eventType === 'UPDATE') {
            const updated = payload.new as Report
            setReports((current) =>
              current.map((r) => (r.id === updated.id ? { ...r, ...updated } : r)),
            )
          } else if (payload.eventType === 'DELETE') {
            const deletedId = (payload.old as { id: string }).id
            setReports((current) => current.filter((r) => r.id !== deletedId))
          }
        },
      )
      .subscribe()

    const pollInterval = window.setInterval(() => {
      void loadReportsFromApi()
    }, 60000)

    return () => {
      cancelled = true
      void supabase.removeChannel(channel)
      window.clearInterval(pollInterval)
    }
  }, [user, profile])

  async function loadNotifications() {
    if (!user || !isStaffRole(profile?.role)) return
    const { data: sessionData } = await supabase.auth.getSession()
    setNotificationsLoading(true)
    setNotificationsError('')
    try {
      const token = sessionData.session?.access_token
      if (!token) throw new Error('No valid session token found')

      const result = await adminApiClient<{ notifications: NotificationItem[] }>(
        '/v1/notifications?limit=50&offset=0',
        { token },
      )
      setNotifications(result.notifications ?? [])
    } catch (err) {
      setNotificationsError((err as Error).message)
    } finally {
      setNotificationsLoading(false)
    }
  }

  async function markNotificationRead(id: string) {
    try {
      const { data: sessionData } = await supabase.auth.getSession()
      const token = sessionData.session?.access_token
      if (!token) throw new Error('No valid session token found')

      await adminApiClient('/v1/notifications/read', {
        token,
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: [id] }),
      })
      setNotifications((items) =>
        items.map((item) => item.id === id ? { ...item, read: true } : item),
      )
    } catch (err) {
      setNotificationsError((err as Error).message)
    }
  }

  async function markAllNotificationsRead() {
    try {
      const { data: sessionData } = await supabase.auth.getSession()
      const token = sessionData.session?.access_token
      if (!token) throw new Error('No valid session token found')

      await adminApiClient('/v1/notifications/read', {
        token,
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })
      setNotifications((items) => items.map((item) => ({ ...item, read: true })))
    } catch (err) {
      setNotificationsError((err as Error).message)
    }
  }

  useEffect(() => {
    if (!user || !isStaffRole(profile?.role)) return
    let cancelled = false
    const fetchInitialNotifications = async () => {
      const { data: sessionData } = await supabase.auth.getSession()
      if (cancelled) return
      setNotificationsLoading(true)
      setNotificationsError('')
      try {
        const token = sessionData.session?.access_token
        if (!token) throw new Error('No valid session token found')
        const result = await adminApiClient<{ notifications: NotificationItem[] }>(
          '/v1/notifications?limit=50&offset=0',
          { token },
        )
        if (!cancelled) setNotifications(result.notifications ?? [])
      } catch (err) {
        if (!cancelled) setNotificationsError((err as Error).message)
      } finally {
        if (!cancelled) setNotificationsLoading(false)
      }
    }
    void fetchInitialNotifications()
    return () => {
      cancelled = true
    }
  }, [user, profile])
  async function handleUpdateStatus(reportId: string, nextStatus: string) {
    setUpdatingId(reportId)
    setReportsError('')

    try {
      const { data: sessionData } = await supabase.auth.getSession()
      const token = sessionData.session?.access_token
      if (!token) throw new Error('No valid session token found')

      const res = await adminApiClient<{ report: Report }>(
        `/v1/authority/reports/${reportId}/status`,
        {
          method: 'PATCH',
          token,
          body: JSON.stringify({
            status: nextStatus,
            note: `Status updated to ${nextStatus} via staff dashboard`,
          }),
        },
      )

      if (res.report) {
        setReports((prev) =>
          prev.map((r) => (r.id === reportId ? { ...r, status: res.report.status } : r)),
        )
      }
    } catch (err) {
      setReportsError(`Failed to update report status: ${(err as Error).message}`)
    } finally {
      setUpdatingId(null)
    }
  }

  async function handleSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setBusy(true)

    try {
      const { error: signInError } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })

      if (signInError) {
        setError(signInError.message)
      }
    } catch {
      setError('An unexpected error occurred while signing in.')
    } finally {
      setBusy(false)
    }
  }

  async function handleSignOut(): Promise<boolean> {
    setError('')

    try {
      const { error: signOutError } = await supabase.auth.signOut()

      if (signOutError) {
        setError('Could not sign out: ' + signOutError.message)
        return false
      }

      return true
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error'
      setError('Could not sign out: ' + message)
      return false
    }
  }

  if (checkingSession || (user && checkingProfile)) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <div className="brand-logo-badge">
            <img src="/civicguard-logo.png" alt="CivicGuard" className="brand-logo-img" />
          </div>
          <h1>CivicGuard</h1>
          <p>{getTranslation(language, 'verifying')}</p>
        </section>
      </main>
    )
  }

  if (!user || !isStaffRole(profile?.role)) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <div className="brand-logo-badge">
            <img src="/civicguard-logo.png" alt="CivicGuard" className="brand-logo-img" />
          </div>
          <h1>{getTranslation(language, 'loginWelcome')}</h1>
          <p className="auth-description">
            {getTranslation(language, 'loginWelcomeDescription')}
          </p>

          <form onSubmit={handleSignIn}>
            <label htmlFor="email">{getTranslation(language, 'email')}</label>
            <input
              id="email"
              type="email"
              autoComplete="username"
              placeholder="YourName@civicguard.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />

            <label htmlFor="password">{getTranslation(language, 'password')}</label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder={language === 'ar' ? '\u0623\u062f\u062e\u0644 \u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631' : 'Enter your password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />

            {error && (
              <p className="auth-error" role="alert">
                {error}
              </p>
            )}

            <button type="submit" disabled={busy}>
              {busy ? getTranslation(language, 'signingIn') : getTranslation(language, 'signIn')}
            </button>
          </form>

          <p className="auth-footer">{language === 'ar' ? '\u062f\u062e\u0648\u0644 \u0645\u0642\u064a\u062f \u0644\u0644\u0645\u0633\u0624\u0648\u0644\u064a\u0646 \u0627\u0644\u0645\u0635\u0631\u062d \u0644\u0647\u0645 \u0641\u0642\u0637' : 'Restricted access · Authorized administrators only'}</p>
        </section>
      </main>
    )
  }

  const escapeCsv = (value: string) =>
    `"${value.replace(/"/g, '""')}"`

  function exportReportsCsv() {
    const headers = language === 'ar'
      ? ['\u0631\u0642\u0645 \u0627\u0644\u0628\u0644\u0627\u063A', '\u0627\u0644\u0641\u0626\u0629', '\u0648\u0635\u0641 \u0627\u0644\u0635\u0648\u0631\u0629 \u0628\u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A', '\u0627\u0644\u062D\u0627\u0644\u0629', '\u0627\u0644\u062A\u0627\u0631\u064A\u062E']
      : ['Report ID', 'Category', 'AI Image Description', 'Status', 'Date']

    const rows = filteredReports.map((report) => [
      report.report_code,
      report.category
        ? translateCategory(report.category, language)
        : getTranslation(language, 'uncategorized'),
      report.image_description?.trim() || '',
      translateStatus(report.status, language),
      new Date(report.created_at).toLocaleString(language === 'ar' ? 'ar-EG' : 'en-GB'),
    ])

    const csv = [headers, ...rows]
      .map((row) => row.map((value) => escapeCsv(String(value ?? ''))).join(','))
      .join('\r\n')

    const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `civicguard-reports-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  async function printReports() {
    const reportsToPrint = selectedReportIds.size > 0
      ? filteredReports.filter((report) => selectedReportIds.has(report.id))
      : filteredReports

    if (reportsToPrint.length === 0) return

    // Open the print window immediately to avoid popup blocking.
    const printWindow = window.open('', '_blank')

    if (!printWindow) {
      alert(language === 'ar'
        ? 'يرجى السماح بالنوافذ المنبثقة لطباعة البلاغات.'
        : 'Please allow pop-ups to print reports.')
      return
    }

    const isArabic = language === 'ar'
    const locale = isArabic ? 'ar-EG' : 'en-GB'

    const escapeHtml = (value: unknown): string =>
      String(value ?? '').replace(/[&<>"']/g, (char) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[char]!)

    const unavailable = isArabic ? 'غير متاح' : 'Not available'

    const formatDate = (value?: string | null) => {
      if (!value) return unavailable
      const date = new Date(value)
      return Number.isNaN(date.getTime())
        ? unavailable
        : date.toLocaleString(locale)
    }

    const labels = isArabic
      ? {
          title: 'تقرير بلاغ رسمي',
          subtitle: 'منظومة CivicGuard لإدارة البلاغات المدنية',
          reportNumber: 'رقم البلاغ',
          category: 'تصنيف البلاغ',
          status: 'الحالة الحالية',
          severity: 'مستوى الخطورة',
          department: 'الجهة المختصة',
          date: 'تاريخ تقديم البلاغ',
          updated: 'آخر تحديث',
          location: 'المحافظة',
          description: 'وصف المواطن',
          imageDescription: 'وصف الصورة',
          explanation: 'تفسير نتيجة التحليل',
          confidence: 'درجة ثقة التحليل',
          manualReview: 'مراجعة بشرية مطلوبة',
          yes: 'نعم',
          no: 'لا',
          evidence: 'الصورة المرفقة بالبلاغ',
          footer: 'تم إنشاء هذا التقرير إلكترونيًا بواسطة منظومة CivicGuard.',
          locationUnavailable: 'تعذر تحديد المحافظة',
          noDescription: 'لم يقدم المواطن وصفًا نصيًا.',
          noImage: 'لا توجد صورة مرفقة بهذا البلاغ.',
          officialCopy: 'نسخة رسمية للطباعة',
          reportsTitle: 'تقرير البلاغات',
          total: 'عدد البلاغات:',
        }
      : {
          title: 'Official Civic Issue Report',
          subtitle: 'CivicGuard Civic Reporting and Management System',
          reportNumber: 'Report Number',
          category: 'Report Category',
          status: 'Current Status',
          severity: 'Severity Level',
          department: 'Responsible Department',
          date: 'Submission Date',
          updated: 'Last Updated',
          location: 'Governorate',
          description: 'Citizen Description',
          imageDescription: 'Image Description',
          explanation: 'AI Analysis Explanation',
          confidence: 'AI Confidence',
          manualReview: 'Manual Review Required',
          yes: 'Yes',
          no: 'No',
          evidence: 'Attached Report Evidence',
          footer: 'This report was electronically generated by CivicGuard.',
          locationUnavailable: 'Governorate could not be determined',
          noDescription: 'No text description was provided by the citizen.',
          noImage: 'No image is attached to this report.',
          officialCopy: 'Official Print Copy',
          reportsTitle: 'CivicGuard Reports',
          total: 'Total reports:',
        }

    // Multiple reports: preserve tabular printing.
    if (reportsToPrint.length > 1) {
      const headers = isArabic
        ? ['رقم البلاغ', 'الفئة', 'وصف الصورة', 'الحالة', 'التاريخ']
        : ['Report ID', 'Category', 'Image Description', 'Status', 'Date']

      const rows = reportsToPrint.map((report) => [
        report.report_code,
        report.category
          ? translateCategory(report.category, language)
          : getTranslation(language, 'uncategorized'),
        report.image_description?.trim() || unavailable,
        translateStatus(report.status, language),
        formatDate(report.created_at),
      ])

      printWindow.document.write(`
        <!doctype html>
        <html lang="${language}" dir="${isArabic ? 'rtl' : 'ltr'}">
        <head>
          <meta charset="utf-8">
          <title>${escapeHtml(labels.reportsTitle)}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 24px; color: #172033; }
            h2 { margin-bottom: 18px; }
            table { width: 100%; border-collapse: collapse; }
            th, td { border: 1px solid #ccc; padding: 8px; text-align: start; }
            th { background: #eef2f7; }
            tr { break-inside: avoid; }
            @media print { body { padding: 0; } }
          </style>
        </head>
        <body>
          <h2>${escapeHtml(labels.reportsTitle)}</h2>
          <p>${escapeHtml(labels.total)} ${reportsToPrint.length}</p>
          <table>
            <thead>
              <tr>${headers.map(h => `<th>${escapeHtml(h)}</th>`).join('')}</tr>
            </thead>
            <tbody>
              ${rows.map(row => `<tr>${row.map(cell => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('')}
            </tbody>
          </table>
          <script>window.onload = () => window.print();</script>
        </body>
        </html>
      `)

      printWindow.document.close()
      return
    }

    // Single report: formal A4 document.
    const report = reportsToPrint[0]

    let governorateName = ''
    let signedImageUrl: string | null = null

    // Resolve governorate from the existing Egypt GeoJSON.
    if (
      typeof report.latitude === 'number' &&
      typeof report.longitude === 'number' &&
      Number.isFinite(report.latitude) &&
      Number.isFinite(report.longitude)
    ) {
      try {
        const response = await fetch('/egypt-governorates.geojson')
        if (!response.ok) {
          throw new Error(`GeoJSON request failed: ${response.status}`)
        }

        const geojson = await response.json() as {
          features?: Array<{
            properties?: { name?: string }
            geometry?: {
              type?: string
              coordinates?: unknown
            }
          }>
        }

        const pointInRing = (
          longitude: number,
          latitude: number,
          ring: number[][],
        ): boolean => {
          let inside = false

          for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
            const [xi, yi] = ring[i]
            const [xj, yj] = ring[j]

            const intersects =
              (yi > latitude) !== (yj > latitude) &&
              longitude < ((xj - xi) * (latitude - yi)) / (yj - yi) + xi

            if (intersects) inside = !inside
          }

          return inside
        }

        const pointInPolygon = (
          longitude: number,
          latitude: number,
          rings: number[][][],
        ): boolean => {
          if (!rings.length || !pointInRing(longitude, latitude, rings[0])) {
            return false
          }

          return !rings.slice(1).some((hole) =>
            pointInRing(longitude, latitude, hole),
          )
        }

        const matchesFeature = (feature: {
          geometry?: { type?: string; coordinates?: unknown }
        }): boolean => {
          const geometry = feature.geometry
          if (!geometry?.coordinates) return false

          if (geometry.type === 'Polygon') {
            return pointInPolygon(
              report.longitude!,
              report.latitude!,
              geometry.coordinates as number[][][],
            )
          }

          if (geometry.type === 'MultiPolygon') {
            return (geometry.coordinates as number[][][][]).some((polygon) =>
              pointInPolygon(
                report.longitude!,
                report.latitude!,
                polygon,
              ),
            )
          }

          return false
        }

        const feature = geojson.features?.find(matchesFeature)
        governorateName = feature?.properties?.name ?? ''
      } catch (error) {
        console.error('[CivicGuard Print] Governorate lookup failed:', error)
      }
    }

    // Generate a temporary signed URL for private report evidence.
    if (report.image_path) {
      try {
        const { data, error } = await supabase.storage
          .from('report-images')
          .createSignedUrl(report.image_path, 300)

        if (error) throw error
        signedImageUrl = data.signedUrl
      } catch (error) {
        console.error('[CivicGuard Print] Image URL failed:', error)
      }
    }

    const governorateTranslations: Record<string, string> = {
      'Cairo': 'القاهرة',
      'Giza': 'الجيزة',
      'Alexandria': 'الإسكندرية',
      'Qalyubia': 'القليوبية',
      'Qalubia': 'القليوبية',
      'Beheira': 'البحيرة',
      'Matrouh': 'مطروح',
      'Damietta': 'دمياط',
      'Dakahlia': 'الدقهلية',
      'Kafr el-Sheikh': 'كفر الشيخ',
      'Kafr El Sheikh': 'كفر الشيخ',
      'Gharbia': 'الغربية',
      'Monufia': 'المنوفية',
      'Al Sharqia': 'الشرقية',
      'Sharqia': 'الشرقية',
      'Ismailia': 'الإسماعيلية',
      'Port Said': 'بورسعيد',
      'Suez': 'السويس',
      'North Sinai': 'شمال سيناء',
      'South Sinai': 'جنوب سيناء',
      'Faiyum': 'الفيوم',
      'Fayoum': 'الفيوم',
      'Beni Suef': 'بني سويف',
      'Minya': 'المنيا',
      'Assiut': 'أسيوط',
      'Asyut': 'أسيوط',
      'Sohag': 'سوهاج',
      'Qena': 'قنا',
      'Luxor': 'الأقصر',
      'Aswan': 'أسوان',
      'Red Sea': 'البحر الأحمر',
      'New Valley': 'الوادي الجديد',
      'South Valley': 'جنوب الوادي',
    }

    const displayGovernorate = governorateName
      ? (isArabic
          ? governorateTranslations[governorateName.trim()] ?? governorateName
          : governorateName)
      : labels.locationUnavailable

    const displayCategory = report.category
      ? translateCategory(report.category, language)
      : getTranslation(language, 'uncategorized')

    const displaySeverity = report.severity
      ? translateSeverity(report.severity, language)
      : unavailable

    const displayDepartment = translateDepartment(report.department, language)

    const displayDescription =
      report.description?.trim() || labels.noDescription

    const displayImageDescription =
      report.image_description?.trim() || unavailable

    const displayExplanation =
      report.explanation?.trim() || unavailable

    const confidence = typeof report.confidence === 'number'
      ? `${Math.round(report.confidence <= 1
          ? report.confidence * 100
          : report.confidence)}%`
      : unavailable

    const field = (label: string, value: string, wide = false) => `
      <div class="field ${wide ? 'wide' : ''}">
        <div class="field-label">${escapeHtml(label)}</div>
        <div class="field-value">${escapeHtml(value)}</div>
      </div>
    `

    const imageSection = signedImageUrl
      ? `
        <section class="evidence-section">
          <h2>${escapeHtml(labels.evidence)}</h2>
          <img class="evidence-image"
            src="${escapeHtml(signedImageUrl)}"
            alt="${escapeHtml(labels.evidence)}">
        </section>
      `
      : `
        <section class="evidence-section">
          <h2>${escapeHtml(labels.evidence)}</h2>
          <p class="muted">${escapeHtml(labels.noImage)}</p>
        </section>
      `

    printWindow.document.write(`
      <!doctype html>
      <html lang="${language}" dir="${isArabic ? 'rtl' : 'ltr'}">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>${escapeHtml(labels.title)} - ${escapeHtml(report.report_code)}</title>
        <style>
          @page {
            size: A4;
            margin: 14mm 15mm;
          }

          * {
            box-sizing: border-box;
          }

          body {
            margin: 0;
            color: #263449;
            background: #fff;
            font-family: Tahoma, Arial, sans-serif;
            font-size: 12px;
            line-height: 1.8;
          }

          .document {
            width: 100%;
            max-width: 210mm;
            margin: 0 auto;
          }

          .top-line {
            height: 7px;
            background: linear-gradient(90deg, #1E3A87 0%, #1B7193 65%, #0E796E 100%);
            margin-bottom: 24px;
            border-radius: 4px;
          }

          .header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 20px;
            border-bottom: 2px solid #1E3A87;
            padding-bottom: 18px;
            margin-bottom: 24px;
          }

          .brand {
            display: flex;
            align-items: center;
            gap: 13px;
            color: #1E3A87;
            font-size: 23px;
            font-weight: 800;
          }

          .brand-logo {
            width: 62px;
            height: 62px;
            object-fit: contain;
            flex: 0 0 auto;
          }

          .brand-info {
            display: flex;
            flex-direction: column;
            gap: 2px;
          }

          .subtitle {
            color: #64748B;
            font-size: 10px;
            font-weight: 400;
          }

          .document-label {
            border: 1px solid #C7D7E8;
            border-inline-start: 3px solid #1B7193;
            border-radius: 7px;
            padding: 7px 12px;
            color: #1E3A87;
            background: #F3F7FB;
            font-size: 10px;
            font-weight: 700;
            white-space: nowrap;
          }

          h1 {
            margin: 0 0 5px;
            color: #1E3A87;
            font-size: 23px;
            font-weight: 800;
            line-height: 1.5;
          }

          .report-code {
            display: inline-block;
            color: #1B7193;
            background: #EAF3F7;
            border: 1px solid #D5E7EF;
            border-radius: 6px;
            padding: 3px 10px;
            margin-bottom: 8px;
            font-weight: 700;
            font-size: 13px;
            direction: ltr;
            unicode-bidi: embed;
          }

          .section {
            margin-top: 23px;
            break-inside: avoid;
          }

          .section h2,
          .evidence-section h2 {
            color: #1E3A87;
            font-size: 13px;
            font-weight: 800;
            border-bottom: 1px solid #DCE5F0;
            border-inline-start: 3px solid #1B7193;
            padding: 0 10px 7px;
            margin: 0 0 13px;
          }

          .grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 11px;
          }

          .field {
            min-width: 0;
            border: 1px solid #E1E8F0;
            border-inline-start: 3px solid #D2DFEC;
            border-radius: 8px;
            padding: 10px 12px;
            background: #F7F9FC;
            break-inside: avoid;
          }

          .field.wide {
            grid-column: 1 / -1;
          }

          .field-label {
            color: #64748B;
            font-size: 10px;
            font-weight: 600;
            margin-bottom: 4px;
          }

          .field-value {
            color: #243247;
            font-size: 12px;
            font-weight: 700;
            overflow-wrap: anywhere;
            white-space: pre-wrap;
          }

          .section:nth-of-type(4) .field {
            background: #F0F6F8;
            border-inline-start-color: #1B7193;
          }

          .evidence-section {
            margin-top: 24px;
            break-inside: avoid;
          }

          .evidence-image {
            display: block;
            max-width: 100%;
            max-height: 90mm;
            object-fit: contain;
            margin: 12px auto;
            padding: 5px;
            background: #F7F9FC;
            border: 1px solid #DCE5F0;
            border-radius: 9px;
          }

          .muted {
            color: #64748B;
            background: #F7F9FC;
            border: 1px dashed #D5DFEA;
            border-radius: 7px;
            padding: 10px 12px;
          }

          .footer {
            margin-top: 30px;
            padding-top: 12px;
            border-top: 2px solid #DCE5F0;
            color: #64748B;
            text-align: center;
            font-size: 9px;
          }

          @media screen {
            body {
              padding: 20px;
              background: #E9EEF5;
            }

            .document {
              max-width: 210mm;
              min-height: 297mm;
              background: #fff;
              padding: 17mm 15mm;
              box-shadow: 0 4px 22px rgba(23, 54, 91, .12);
              border-radius: 3px;
            }
          }

          @media print {
            body {
              background: #fff;
              print-color-adjust: exact;
              -webkit-print-color-adjust: exact;
            }

            .document {
              max-width: none;
              min-height: auto;
              padding: 0;
              box-shadow: none;
              border-radius: 0;
            }

            .section,
            .evidence-section,
            .field {
              break-inside: avoid;
            }
          }
        </style>
      </head>
      <body>
        <main class="document">
          <div class="top-line"></div>

          <header class="header">
            <div class="brand">
              <img class="brand-logo" src="/civicguard-logo.png" alt="CivicGuard Logo">
              <div class="brand-info">
                <div>CivicGuard</div>
                <div class="subtitle">${escapeHtml(labels.subtitle)}</div>
              </div>
            </div>

          </header>

          <h1>${escapeHtml(labels.title)}</h1>
          <div class="report-code">${escapeHtml(report.report_code)}</div>

          <section class="section">
            <h2>${escapeHtml(isArabic ? 'البيانات الأساسية للبلاغ' : 'Report Information')}</h2>
            <div class="grid">
              ${field(labels.reportNumber, report.report_code)}
              ${field(labels.category, displayCategory)}
              ${field(labels.status, translateStatus(report.status, language))}
              ${field(labels.severity, displaySeverity)}
              ${field(labels.department, displayDepartment)}
              ${field(labels.location, displayGovernorate)}
              ${field(labels.date, formatDate(report.created_at))}
              ${field(labels.updated, formatDate(report.updated_at))}
            </div>
          </section>

          <section class="section">
            <h2>${escapeHtml(isArabic ? 'تفاصيل البلاغ' : 'Report Details')}</h2>
            <div class="grid">
              ${field(labels.description, displayDescription, true)}
              ${field(labels.imageDescription, displayImageDescription, true)}
            </div>
          </section>

          <section class="section">
            <h2>${escapeHtml(isArabic ? 'نتائج التحليل الآلي' : 'AI Analysis Results')}</h2>
            <div class="grid">
              ${field(labels.explanation, displayExplanation, true)}
              ${field(labels.confidence, confidence)}
              ${field(labels.manualReview, report.requires_manual_review ? labels.yes : labels.no)}
            </div>
          </section>

          ${imageSection}

          <footer class="footer">${escapeHtml(labels.footer)}</footer>
        </main>

        <script>
          window.onload = () => {
            const images = Array.from(document.images)
            Promise.all(images.map((img) => {
              if (img.complete) return Promise.resolve()
              return new Promise((resolve) => {
                img.onload = resolve
                img.onerror = resolve
              })
            })).then(() => {
              window.focus()
              window.print()
            })
          }
        </script>
      </body>
      </html>
    `)

    printWindow.document.close()
  }
  const scopedReports = filterReportsForStaffRole(reports, {
    role: profile?.role,
    departmentId: profile?.department_id,
    assignedReportIds,
  })

  const filteredReports =
    filter === 'all'
      ? scopedReports
      : scopedReports.filter((report) => report.status === filter)

  const countStatus = (status: string) =>
    scopedReports.filter((report) => report.status === status).length

  const resolvedCount = countStatus('resolved')

  const resolvedRate =
    scopedReports.length === 0
      ? 0
      : Math.round((resolvedCount / scopedReports.length) * 100)

  const reportsSearchNormalized = reportsSearch.trim().toLowerCase()
  const displayedReports = filteredReports.filter((report) => {
    if (reportsSeverityFilter !== 'all') {
      const sev = (report.severity ?? '').toLowerCase()
      if (sev !== reportsSeverityFilter) return false
    }
    if (!reportsSearchNormalized) return true
    const haystack = [
      report.report_code,
      report.category ?? '',
      report.department ?? '',
      report.image_description ?? '',
      report.description ?? '',
      report.status,
    ]
      .join(' ')
      .toLowerCase()
    return haystack.includes(reportsSearchNormalized)
  })

  const REPORTS_PAGE_SIZE = 20
  const totalReportPages = Math.max(1, Math.ceil(displayedReports.length / REPORTS_PAGE_SIZE))
  const safeReportsPage = Math.min(reportsPage, totalReportPages)
  const paginatedReports = displayedReports.slice(
    (safeReportsPage - 1) * REPORTS_PAGE_SIZE,
    safeReportsPage * REPORTS_PAGE_SIZE,
  )

  const departmentBreakdown = Object.entries(
    scopedReports.reduce<Record<string, { total: number; resolved: number }>>((acc, report) => {
      const dept = report.department?.trim() || 'unassigned'
      if (!acc[dept]) acc[dept] = { total: 0, resolved: 0 }
      acc[dept].total += 1
      if (report.status === 'resolved') acc[dept].resolved += 1
      return acc
    }, {}),
  )
    .map(([department, counts]) => ({
      department,
      label:
        department === 'unassigned'
          ? getTranslation(language, 'unassigned')
          : translateDepartment(department, language),
      total: counts.total,
      resolved: counts.resolved,
      rate: counts.total > 0 ? Math.round((counts.resolved / counts.total) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 6)

  const unreadNotificationsCount = notifications.filter((item) => !item.read).length
  const filteredNotificationsList = notifications.filter((item) => {
    if (notificationFilter === 'unread') return !item.read
    if (notificationFilter === 'read') return item.read
    return true
  })
  const statusChartData = Object.entries(
    scopedReports.reduce<Record<string, number>>((counts, report) => {
      const status = report.status || 'unknown'
      counts[status] = (counts[status] || 0) + 1
      return counts
    }, {})
  ).map(([status, count]) => ({
    name: translateStatus(status, language),
    value: count,
    status,
  }))

  const categoryChartData = Object.entries(
    scopedReports.reduce<Record<string, number>>((counts, report) => {
      const category = report.category?.trim() || 'uncategorized'
      counts[category] = (counts[category] || 0) + 1
      return counts
    }, {})
  )
    .map(([category, count]) => ({
      name: translateCategory(category, language),
      value: count,
      category,
    }))
    .sort((a, b) => b.value - a.value)

  const monthlyChartData = (() => {
    const now = new Date()
    const daily = trendPeriod === '7d' || trendPeriod === '30d'
    const amount = trendPeriod === '7d' ? 7
      : trendPeriod === '30d' ? 30
      : trendPeriod === '3m' ? 3
      : trendPeriod === '12m' ? 12
      : 6

    return Array.from({ length: amount }, (_, index) => {
      if (daily) {
        const date = new Date(now.getFullYear(), now.getMonth(), now.getDate())
        date.setDate(date.getDate() - (amount - 1 - index))

        const count = scopedReports.filter((report) => {
          const created = new Date(report.created_at)
          return !Number.isNaN(created.getTime()) &&
            created.getFullYear() === date.getFullYear() &&
            created.getMonth() === date.getMonth() &&
            created.getDate() === date.getDate()
        }).length

        return {
          key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`,
          month: date.toLocaleDateString(
            language === 'ar' ? 'ar-EG' : 'en-GB',
            trendPeriod === '7d'
              ? { weekday: 'short', day: 'numeric' }
              : { day: 'numeric', month: 'short' }
          ),
          count,
        }
      }

      const date = new Date(now.getFullYear(), now.getMonth() - (amount - 1 - index), 1)
      const year = date.getFullYear()
      const month = date.getMonth()

      const count = scopedReports.filter((report) => {
        const created = new Date(report.created_at)
        return !Number.isNaN(created.getTime()) &&
          created.getFullYear() === year &&
          created.getMonth() === month
      }).length

      return {
        key: `${year}-${String(month + 1).padStart(2, '0')}`,
        month: date.toLocaleDateString(
          language === 'ar' ? 'ar-EG' : 'en-GB',
          { month: 'short', year: '2-digit' }
        ),
        count,
      }
    })
  })()

  const chartColors = [
    '#17365B',
    '#C49A45',
    '#398C87',
    '#8B6D32',
    '#4A6F94',
    '#D9C6A1',
    '#B85D43',
    '#6E7F91',
  ]

  const adminDisplayName =
    profile?.display_name ||
    profile?.full_name ||
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split('@')[0] ||
    getTranslation(language, 'administrator')

  return (
    <div className="dashboard" dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo-badge">
            <img src="/civicguard-logo.png" alt="CivicGuard" className="brand-logo-img" />
          </div>
          <div className="sidebar-brand-meta">
            <h2 className="sidebar-admin-name" title={adminDisplayName}>{adminDisplayName}</h2>
            {profile?.role && <p>{getRoleDisplayLabel(profile.role, language)}</p>}
          </div>
        </div>

        <p className="menu-label">{getTranslation(language, 'management')}</p>

        <nav className="navigation">
  <a
    href="#gis"
    className={`nav-link ${activePage === 'gis' ? 'active' : ''}`}
    onClick={(event) => {
      event.preventDefault()
      navigateToPage('gis')
    }}
  >
    <MapPinned size={18} strokeWidth={1.8} aria-hidden="true" /> {getTranslation(language, 'gisMap')}
  </a>
  <a
    href="#workorders"
    className={`nav-link ${activePage === 'workorders' ? 'active' : ''}`}
    onClick={(event) => {
      event.preventDefault()
      navigateToPage('workorders')
    }}
  >
    <ClipboardList size={18} strokeWidth={1.8} aria-hidden="true" />
    {language === 'ar' ? 'أوامر العمل' : 'Work Orders'}
  </a>

  <a
    href="#reports"
    className={`nav-link ${activePage === 'reports' ? 'active' : ''}`}
    onClick={(event) => {
      event.preventDefault()
      navigateToPage('reports')
    }}
  >
    <FileText size={18} strokeWidth={1.8} aria-hidden="true" /> {getTranslation(language, 'reports')}
  </a>

  <a
    href="#overview"
    className={`nav-link ${activePage === 'overview' ? 'active' : ''}`}
    onClick={(event) => {
      event.preventDefault()
      navigateToPage('overview')
    }}
  >
    <BarChart3 size={18} strokeWidth={1.8} aria-hidden="true" /> {language === 'ar' ? 'مؤشرات أداء البلاغات' : 'Report Performance'}
  </a>
  {canAccessUsersPermissions(profile?.role) && (
    <a
      href="#users"
      className={`nav-link ${activePage === 'users' ? 'active' : ''}`}
      onClick={(event) => {
        event.preventDefault()
        navigateToPage('users')
      }}
    >
      <UsersRound size={18} strokeWidth={1.8} aria-hidden="true" /> {language === 'ar' ? 'المستخدمون والصلاحيات' : 'Users & Permissions'}
    </a>
  )}
  <a
    href="#notifications"
    className={`nav-link ${activePage === 'notifications' ? 'active' : ''}`}
    onClick={(event) => {
      event.preventDefault()
      navigateToPage('notifications')
    }}
  >
    <Bell size={18} strokeWidth={1.8} aria-hidden="true" />
    {getTranslation(language, 'notificationCenter')}
  </a>

  <a
    href="#settings"
    className={`nav-link ${activePage === 'settings' ? 'active' : ''}`}
    onClick={(event) => {
      event.preventDefault()
      navigateToPage('settings')
    }}
  >
    <Settings2 size={18} strokeWidth={1.8} aria-hidden="true" /> {getTranslation(language, 'settings')}
  </a>
</nav>

        <div className="sidebar-footer">
  <div className="sidebar-decoration" aria-hidden="true">
    <img
      src="/sidebar-lotus-nile.png"
      alt=""
      className="sidebar-decoration-image"
    />
  </div>

  <div className="sidebar-bottom">
    <button
      type="button"
      className="sidebar-signout"
      onClick={handleSignOut}
    >
      {getTranslation(language, 'signOut')}
    </button>
  </div>
</div>
      </aside>

      <main className="main-content" id="overview">
        <header className="topbar">
          <div className="topbar-context">
            <span className="topbar-context-dot" aria-hidden="true" />
            <span className="topbar-context-text">
              {activePage === 'gis'
                ? getTranslation(language, 'gisMap')
                : activePage === 'workorders'
                  ? language === 'ar' ? 'أوامر العمل' : 'Work Orders'
                  : activePage === 'reports'
                    ? getTranslation(language, 'reports')
                    : activePage === 'overview'
                      ? language === 'ar' ? 'مؤشرات أداء البلاغات' : 'Report Performance'
                      : activePage === 'users'
                        ? language === 'ar' ? 'المستخدمون والصلاحيات' : 'Users & Permissions'
                        : activePage === 'notifications'
                          ? getTranslation(language, 'notificationCenter')
                          : getTranslation(language, 'settings')}
            </span>
          </div>
          <div className="topbar-controls">
          <div className="notification-menu-wrapper">
            <button
              type="button"
              className="notification-bell"
              aria-label={getTranslation(language, 'notifications')}
              aria-expanded={notificationDropdownOpen}
              onClick={() => {
                setNotificationDropdownOpen((open) => !open)
                if (!notificationDropdownOpen) void loadNotifications()
              }}
            >
              <Bell size={20} />
              {notifications.filter((item) => !item.read).length > 0 && (
                <span className="notification-badge">
                  {notifications.filter((item) => !item.read).length}
                </span>
              )}
            </button>

            {notificationDropdownOpen && (
              <div className="notification-dropdown">
                <div className="notification-dropdown-header">
                  <strong>{getTranslation(language, 'notificationCenter')}</strong>
                  <button
                    type="button"
                    className="notifications-mark-all"
                    onClick={() => void markAllNotificationsRead()}
                  >
                    {getTranslation(language, 'markAllAsRead')}
                  </button>
                </div>

                {notificationsError && (
                  <p className="notification-error" role="alert">
                    {getTranslation(language, 'notificationLoadError')}
                  </p>
                )}

                {notificationsLoading ? (
                  <p className="notification-empty">{getTranslation(language, 'loading')}</p>
                ) : notifications.length === 0 ? (
                  <p className="notification-empty">{getTranslation(language, 'noNotifications')}</p>
                ) : (
                  <div className="notification-dropdown-list">
                    {notifications.slice(0, 6).map((item) => (
                      <div key={item.id} className={`notification-item ${item.read ? '' : 'unread'}`}>
                        <div>
                          <strong>{item.title}</strong>
                          {item.body && <p>{item.body}</p>}
                          <small>
                            {new Date(item.created_at).toLocaleString(language === 'ar' ? 'ar-EG' : 'en-US')}
                          </small>
                        </div>
                        {!item.read && (
                          <button
                            type="button"
                            className="notification-mark-read"
                            aria-label={getTranslation(language, 'markAsRead')}
                            onClick={() => void markNotificationRead(item.id)}
                          >
                            <Check size={16} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  className="view-all-notifications"
                  onClick={() => {
                    setNotificationDropdownOpen(false)
                    setActivePage('notifications')
                  }}
                >
                  {getTranslation(language, 'viewAllNotifications')}
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            className="language-toggle"
            onClick={() =>
              setLanguage((current) => (current === 'ar' ? 'en' : 'ar'))
            }
          >
            {language === 'ar' ? 'English' : '\u0627\u0644\u0639\u0631\u0628\u064a\u0629'}
          </button>

          </div>
        </header>

        {error && (
          <p className="auth-error dashboard-global-error" role="alert">
            {error}
          </p>
        )}
{activePage === 'overview' && (
  <section className="analytics-page cg-module-page" id="overview">
    <header className="cg-module-header">
      <div className="cg-module-header-copy">
        <span className="cg-module-eyebrow">
          {language === 'ar' ? 'تحليلات الأداء التنفيذية' : 'Operational Performance & KPIs'}
        </span>
        <h2>
          <BarChart3 size={22} className="cg-module-title-icon" aria-hidden="true" />
          <span>{language === 'ar' ? 'مؤشرات أداء البلاغات' : 'Report Performance'}</span>
        </h2>
        <p>
          {language === 'ar'
            ? 'نظرة تحليلية شاملة لمعدلات المعالجة والإغلاق وتوزيع البلاغات عبر الجهات.'
            : 'Live report lifecycle velocity, resolution rate, category distribution, and departmental workload.'}
        </p>
      </div>
      <div className="cg-module-actions">
        <button
          type="button"
          className="cg-btn cg-btn-secondary"
          onClick={() => void loadReportsFromApi()}
          disabled={reportsLoading}
        >
          <RefreshCw size={15} className={reportsLoading ? 'cg-spin' : ''} aria-hidden="true" />
          <span>{reportsLoading ? getTranslation(language, 'loading') : getTranslation(language, 'refreshReports')}</span>
        </button>
      </div>
    </header>

    <section className="cg-kpi-grid cg-kpi-grid--overview">
      <article className="cg-kpi-card cg-kpi-card--navy">
        <div className="cg-kpi-top">
          <span className="cg-kpi-label">{getTranslation(language, 'totalReports')}</span>
          <span className="cg-kpi-icon" aria-hidden="true"><FileText size={17} /></span>
        </div>
        <strong className="cg-kpi-value">{formatDashboardNumber(scopedReports.length, language)}</strong>
        <span className="cg-kpi-meta">
          {language === 'ar' ? 'إجمالي البلاغات المتاحة لك' : 'Total accessible reports'}
        </span>
      </article>

      <article className="cg-kpi-card cg-kpi-card--gold">
        <div className="cg-kpi-top">
          <span className="cg-kpi-label">{getTranslation(language, 'underReview')}</span>
          <span className="cg-kpi-icon" aria-hidden="true"><Clock3 size={17} /></span>
        </div>
        <strong className="cg-kpi-value">{formatDashboardNumber(countStatus('under_review'), language)}</strong>
        <span className="cg-kpi-meta">
          {language === 'ar'
            ? `${formatDashboardNumber(scopedReports.length ? Math.round((countStatus('under_review') / scopedReports.length) * 100) : 0, language)}% من الإجمالي`
            : `${scopedReports.length ? Math.round((countStatus('under_review') / scopedReports.length) * 100) : 0}% of total queue`}
        </span>
      </article>

      <article className="cg-kpi-card cg-kpi-card--teal">
        <div className="cg-kpi-top">
          <span className="cg-kpi-label">{getTranslation(language, 'inProgress')}</span>
          <span className="cg-kpi-icon" aria-hidden="true"><ClipboardList size={17} /></span>
        </div>
        <strong className="cg-kpi-value">{formatDashboardNumber(countStatus('in_progress'), language)}</strong>
        <span className="cg-kpi-meta">
          {language === 'ar'
            ? `${formatDashboardNumber(scopedReports.length ? Math.round((countStatus('in_progress') / scopedReports.length) * 100) : 0, language)}% قيد التنفيذ`
            : `${scopedReports.length ? Math.round((countStatus('in_progress') / scopedReports.length) * 100) : 0}% active field work`}
        </span>
      </article>

      <article className="cg-kpi-card cg-kpi-card--emerald">
        <div className="cg-kpi-top">
          <span className="cg-kpi-label">{getTranslation(language, 'resolved')}</span>
          <span className="cg-kpi-icon" aria-hidden="true"><CheckCircle2 size={17} /></span>
        </div>
        <strong className="cg-kpi-value">{formatDashboardNumber(resolvedCount, language)}</strong>
        <span className="cg-kpi-meta">
          {language === 'ar' ? 'بلاغات مكتملة المعالجة' : 'Completed & verified'}
        </span>
      </article>

      <article className="cg-kpi-card cg-kpi-card--resolution">
        <div className="cg-kpi-top">
          <span className="cg-kpi-label">{getTranslation(language, 'resolutionRate')}</span>
          <span className="cg-kpi-icon" aria-hidden="true"><TrendingUp size={17} /></span>
        </div>
        <strong className="cg-kpi-value">
          {formatDashboardNumber(resolvedRate, language)}
          <span className="resolution-rate-percent">%</span>
        </strong>
        <div className="resolution-rate-track">
          <div className="resolution-rate-fill" style={{ width: `${resolvedRate}%` }} />
        </div>
        <span className="cg-kpi-meta">
          {formatDashboardNumber(resolvedCount, language)} / {formatDashboardNumber(scopedReports.length, language)}
        </span>
      </article>
    </section>

    {reportsLoading && (
      <p className="analytics-empty">{getTranslation(language, 'loading')}</p>
    )}

    {reportsError && (
      <p className="analytics-empty analytics-error">{getTranslation(language, 'reportsError')}</p>
    )}

    {!reportsLoading && !reportsError && (
      <>
        <section className="analytics-chart-grid">
          <article className="analytics-chart-card">
            <div className="analytics-chart-heading">
              <h3>{language === 'ar' ? '\u062a\u0648\u0632\u064a\u0639 \u0627\u0644\u0628\u0644\u0627\u063a\u0627\u062a \u062d\u0633\u0628 \u0627\u0644\u062d\u0627\u0644\u0629' : 'Reports by status'}</h3>
              <p>{language === 'ar' ? '\u0639\u062f\u062f \u0627\u0644\u0628\u0644\u0627\u063a\u0627\u062a \u0641\u064a \u0643\u0644 \u062d\u0627\u0644\u0629' : 'Report count for each status'}</p>
            </div>
            {statusChartData.length > 0 ? (
              <div className="analytics-chart">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusChartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="46%"
                      outerRadius={94}
                      innerRadius={52}
                      paddingAngle={3}
                    >
                      {statusChartData.map((entry, index) => (
                        <Cell key={entry.status} fill={chartColors[index % chartColors.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => formatDashboardNumber(Number(value), language)} />
                    <Legend verticalAlign="bottom" height={48} wrapperStyle={{ fontSize: '12px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="analytics-empty">{getTranslation(language, 'noReports')}</p>
            )}
          </article>

          <article className="analytics-chart-card">
            <div className="analytics-chart-heading">
              <h3>{language === 'ar' ? '\u062a\u0648\u0632\u064a\u0639 \u0627\u0644\u0628\u0644\u0627\u063a\u0627\u062a \u062d\u0633\u0628 \u0627\u0644\u062a\u0635\u0646\u064a\u0641' : 'Reports by category'}</h3>
              <p>{language === 'ar' ? '\u0639\u062f\u062f \u0627\u0644\u0628\u0644\u0627\u063a\u0627\u062a \u062d\u0633\u0628 \u0643\u0644 \u062a\u0635\u0646\u064a\u0641' : 'Report count by category'}</p>
            </div>
            {categoryChartData.length > 0 ? (
              <div className="analytics-chart">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={[...categoryChartData].sort((a, b) => b.value - a.value).slice(0, 8)}
                    margin={{ top: 8, right: 8, left: 0, bottom: 60 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} angle={0} textAnchor="middle" interval={0} height={58} tickMargin={8} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={36} />
                    <Tooltip formatter={(value) => formatDashboardNumber(Number(value), language)} />
                    <Bar
                      dataKey="value"
                      name={language === 'ar' ? '\u0639\u062f\u062f \u0627\u0644\u0628\u0644\u0627\u063a\u0627\u062a' : 'Reports'}
                      fill="#17365B"
                      radius={[5, 5, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="analytics-empty">{getTranslation(language, 'noReports')}</p>
            )}
          </article>
        </section>

        <section className="analytics-chart-card analytics-trend-card">
          <div className="analytics-chart-heading analytics-trend-heading">
            <div>
              <h3>
                {language === 'ar'
                  ? `\u0627\u062a\u062c\u0627\u0647 \u0627\u0644\u0628\u0644\u0627\u063a\u0627\u062a \u062e\u0644\u0627\u0644 ${trendPeriod === '7d' ? '\u0622\u062e\u0631 7 \u0623\u064a\u0627\u0645' : trendPeriod === '30d' ? '\u0622\u062e\u0631 30 \u064a\u0648\u0645\u064b\u0627' : trendPeriod === '3m' ? '\u0622\u062e\u0631 3 \u0623\u0634\u0647\u0631' : trendPeriod === '12m' ? '\u0622\u062e\u0631 12 \u0634\u0647\u0631\u064b\u0627' : '\u0622\u062e\u0631 6 \u0623\u0634\u0647\u0631'}`
                  : `Report trend over the last ${trendPeriod === '7d' ? '7 days' : trendPeriod === '30d' ? '30 days' : trendPeriod === '3m' ? '3 months' : trendPeriod === '12m' ? '12 months' : '6 months'}`}
              </h3>
              <p>{language === 'ar' ? '\u0639\u062f\u062f \u0627\u0644\u0628\u0644\u0627\u063a\u0627\u062a \u062d\u0633\u0628 \u062a\u0627\u0631\u064a\u062e \u0627\u0644\u0625\u0646\u0634\u0627\u0621' : 'Reports grouped by creation date'}</p>
            </div>
            <div
              className="cg-segmented"
              role="group"
              aria-label={language === 'ar' ? 'اختر الفترة الزمنية' : 'Select trend period'}
            >
              {(['7d', '30d', '3m', '6m', '12m'] as TrendPeriod[]).map((period) => (
                <button
                  key={period}
                  type="button"
                  className={trendPeriod === period ? 'active' : ''}
                  aria-pressed={trendPeriod === period}
                  onClick={() => setTrendPeriod(period)}
                >
                  {language === 'ar'
                    ? period === '7d' ? '٧ أيام' : period === '30d' ? '٣٠ يومًا' : period === '3m' ? '٣ أشهر' : period === '6m' ? '٦ أشهر' : '١٢ شهرًا'
                    : period.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
          <div className="analytics-trend-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyChartData} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="analyticsTrendFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#C49A45" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#C49A45" stopOpacity={0.03} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} width={36} />
                <Tooltip formatter={(value) => formatDashboardNumber(Number(value), language)} />
                <Area
                  type="monotone"
                  dataKey="count"
                  name={language === 'ar' ? '\u0639\u062f\u062f \u0627\u0644\u0628\u0644\u0627\u063a\u0627\u062a' : 'Reports'}
                  stroke="#C49A45"
                  strokeWidth={3}
                  fill="url(#analyticsTrendFill)"
                  activeDot={{ r: 5, fill: '#17365B' }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="analytics-chart-card cg-dept-performance-card">
          <div className="analytics-chart-heading">
            <div>
              <h3>
                <Building2 size={17} aria-hidden="true" />
                <span>{language === 'ar' ? 'أداء الجهات المختصة' : 'Department Performance Breakdown'}</span>
              </h3>
              <p>
                {language === 'ar'
                  ? 'مقارنة حجم البلاغات ونسب الإغلاق للجهات الأعلى نشاطًا'
                  : 'Report volume and resolution completion across top active departments'}
              </p>
            </div>
          </div>
          {departmentBreakdown.length > 0 ? (
            <div className="cg-dept-list">
              {departmentBreakdown.map((item) => (
                <div key={item.department} className="cg-dept-row">
                  <div className="cg-dept-row-meta">
                    <span className="cg-dept-name">{item.label}</span>
                    <span className="cg-dept-counts">
                      {formatDashboardNumber(item.resolved, language)} / {formatDashboardNumber(item.total, language)}
                      {' · '}
                      <strong>{formatDashboardNumber(item.rate, language)}%</strong>
                    </span>
                  </div>
                  <div className="cg-dept-track">
                    <div
                      className="cg-dept-fill"
                      style={{
                        width: `${Math.max(item.rate, item.total > 0 ? 4 : 0)}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="analytics-empty">{getTranslation(language, 'noReports')}</p>
          )}
        </section>
      </>
    )}
  </section>
)}{activePage === 'reports' && (
  <section className="cg-module-page cg-reports-page" id="reports">
    <header className="cg-module-header">
      <div className="cg-module-header-copy">
        <span className="cg-module-eyebrow">
          {language === 'ar' ? 'السجل التشغيلي للبلاغات' : 'Reports Registry & Triage'}
        </span>
        <h2>
          <FileText size={22} className="cg-module-title-icon" aria-hidden="true" />
          <span>{language === 'ar' ? 'البلاغات' : 'Reports'}</span>
        </h2>
        <p>{getTranslation(language, 'reportsDescription')}</p>
      </div>

      <div className="cg-module-actions">
        <button
          type="button"
          className="cg-btn cg-btn-secondary"
          onClick={() => void loadReportsFromApi()}
          disabled={reportsLoading}
        >
          <RefreshCw size={15} className={reportsLoading ? 'cg-spin' : ''} aria-hidden="true" />
          <span>{getTranslation(language, 'refreshReports')}</span>
        </button>
        <button
          type="button"
          onClick={exportReportsCsv}
          disabled={filteredReports.length === 0}
          className="cg-btn cg-btn-secondary"
        >
          <Download size={15} aria-hidden="true" />
          <span>{language === 'ar' ? 'تصدير CSV' : 'Export CSV'}</span>
        </button>
        <button
          type="button"
          onClick={printReports}
          disabled={filteredReports.length === 0}
          className="cg-btn cg-btn-primary"
        >
          <Printer size={15} aria-hidden="true" />
          <span>
            {language === 'ar'
              ? `طباعة${selectedReportIds.size > 0 ? ` (${formatDashboardNumber(selectedReportIds.size, language)})` : ''}`
              : `Print${selectedReportIds.size > 0 ? ` (${selectedReportIds.size})` : ''}`}
          </span>
        </button>
      </div>
    </header>

    <div className="cg-kpi-grid">
      <article className="cg-kpi-card cg-kpi-card--navy">
        <div className="cg-kpi-top">
          <span className="cg-kpi-label">{getTranslation(language, 'totalReports')}</span>
          <span className="cg-kpi-icon" aria-hidden="true"><FileText size={17} /></span>
        </div>
        <strong className="cg-kpi-value">{formatDashboardNumber(scopedReports.length, language)}</strong>
        <span className="cg-kpi-meta">
          {language === 'ar'
            ? `${formatDashboardNumber(displayedReports.length, language)} مطابق للتصفية`
            : `${displayedReports.length} matching current view`}
        </span>
      </article>

      <article className="cg-kpi-card cg-kpi-card--gold">
        <div className="cg-kpi-top">
          <span className="cg-kpi-label">{getTranslation(language, 'underReview')}</span>
          <span className="cg-kpi-icon" aria-hidden="true"><Clock3 size={17} /></span>
        </div>
        <strong className="cg-kpi-value">{formatDashboardNumber(countStatus('under_review'), language)}</strong>
        <span className="cg-kpi-meta">
          {language === 'ar' ? 'تحتاج مراجعة إدارية' : 'Awaiting triage review'}
        </span>
      </article>

      <article className="cg-kpi-card cg-kpi-card--teal">
        <div className="cg-kpi-top">
          <span className="cg-kpi-label">{getTranslation(language, 'inProgress')}</span>
          <span className="cg-kpi-icon" aria-hidden="true"><ClipboardList size={17} /></span>
        </div>
        <strong className="cg-kpi-value">{formatDashboardNumber(countStatus('in_progress'), language)}</strong>
        <span className="cg-kpi-meta">
          {language === 'ar' ? 'قيد المعالجة الميدانية' : 'Active execution'}
        </span>
      </article>

      <article className="cg-kpi-card cg-kpi-card--emerald">
        <div className="cg-kpi-top">
          <span className="cg-kpi-label">{getTranslation(language, 'resolved')}</span>
          <span className="cg-kpi-icon" aria-hidden="true"><CheckCircle2 size={17} /></span>
        </div>
        <strong className="cg-kpi-value">{formatDashboardNumber(resolvedCount, language)}</strong>
        <span className="cg-kpi-meta">
          {language === 'ar'
            ? `معدل الإغلاق ${formatDashboardNumber(resolvedRate, language)}%`
            : `${resolvedRate}% overall resolution rate`}
        </span>
      </article>
    </div>

    <div className="cg-command-bar">
      <div className="cg-toolbar-grid">
        <div className="cg-search-field">
          <Search size={15} aria-hidden="true" />
          <input
            type="search"
            value={reportsSearch}
            onChange={(event) => {
              setReportsSearch(event.target.value)
              setReportsPage(1)
            }}
            placeholder={
              language === 'ar'
                ? 'ابحث برقم البلاغ أو الفئة أو الجهة أو الوصف...'
                : 'Search by report code, category, department, or AI summary...'
            }
            aria-label={language === 'ar' ? 'بحث في البلاغات' : 'Search reports'}
          />
        </div>

        <select
          className="cg-select-control"
          aria-label={getTranslation(language, 'filterByStatus')}
          value={filter}
          onChange={(event) => {
            setFilter(event.target.value)
            setReportsPage(1)
          }}
        >
          <option value="all">{getTranslation(language, 'allStatuses')}</option>
          <option value="submitted">{translateStatus('submitted', language)}</option>
          <option value="ai_analyzed">{translateStatus('ai_analyzed', language)}</option>
          <option value="assigned">{translateStatus('assigned', language)}</option>
          <option value="under_review">{translateStatus('under_review', language)}</option>
          <option value="in_progress">{translateStatus('in_progress', language)}</option>
          <option value="resolved">{translateStatus('resolved', language)}</option>
          <option value="rejected">{translateStatus('rejected', language)}</option>
          <option value="manual_review_required">
            {translateStatus('manual_review_required', language)}
          </option>
        </select>

        <select
          className="cg-select-control"
          aria-label={getTranslation(language, 'severity')}
          value={reportsSeverityFilter}
          onChange={(event) => {
            setReportsSeverityFilter(event.target.value)
            setReportsPage(1)
          }}
        >
          <option value="all">{getTranslation(language, 'allSeverities')}</option>
          <option value="critical">{translateSeverity('critical', language)}</option>
          <option value="high">{translateSeverity('high', language)}</option>
          <option value="medium">{translateSeverity('medium', language)}</option>
          <option value="low">{translateSeverity('low', language)}</option>
        </select>

        {(reportsSearch || filter !== 'all' || reportsSeverityFilter !== 'all') && (
          <button
            type="button"
            className="cg-btn cg-btn-secondary cg-btn-compact"
            onClick={() => {
              setReportsSearch('')
              setFilter('all')
              setReportsSeverityFilter('all')
              setReportsPage(1)
            }}
          >
            <RotateCcw size={14} aria-hidden="true" />
            <span>{language === 'ar' ? 'إعادة ضبط' : 'Reset'}</span>
          </button>
        )}
      </div>
    </div>

    <section className="reports-section cg-table-surface">
      {reportsLoading && (
        <p className="empty-state">{getTranslation(language, 'loading')}</p>
      )}

      {reportsError && (
        <p className="auth-error" role="alert">
          {reportsError}
        </p>
      )}

      {!reportsLoading && !reportsError && (
        <>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th className="report-select-cell">
                    <input
                      type="checkbox"
                      aria-label={language === 'ar' ? 'تحديد كل البلاغات الظاهرة' : 'Select all visible reports'}
                      checked={
                        paginatedReports.length > 0 &&
                        paginatedReports.every((report) => selectedReportIds.has(report.id))
                      }
                      onChange={(event) => {
                        setSelectedReportIds((current) => {
                          const next = new Set(current)
                          paginatedReports.forEach((report) => {
                            if (event.target.checked) next.add(report.id)
                            else next.delete(report.id)
                          })
                          return next
                        })
                      }}
                    />
                  </th>
                  <th><div className="report-heading-center">{getTranslation(language, 'report')}</div></th>
                  <th><div className="report-heading-center">{getTranslation(language, 'category')}</div></th>
                  <th><div className="report-heading-center">{getTranslation(language, 'severity')}</div></th>
                  <th><div className="report-heading-center">{getTranslation(language, 'department')}</div></th>
                  <th><div className="report-heading-center">{getTranslation(language, 'aiImageDescription')}</div></th>
                  <th><div className="report-heading-center">{getTranslation(language, 'status')}</div></th>
                  <th><div className="report-heading-center">{getTranslation(language, 'date')}</div></th>
                  <th><div className="report-heading-center">{language === 'ar' ? 'الإجراءات' : 'Actions'}</div></th>
                </tr>
              </thead>

              <tbody>
                {paginatedReports.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="empty-state">
                      <div className="empty-icon">
                        <FileText size={28} strokeWidth={1.8} aria-hidden="true" />
                      </div>
                      <h3>{getTranslation(language, 'noReports')}</h3>
                      <p>{getTranslation(language, 'reportsEmptyDescription')}</p>
                    </td>
                  </tr>
                ) : (
                  paginatedReports.map((report) => {
                    const sevKey = (report.severity ?? '').toLowerCase()
                    return (
                      <tr key={report.id} className={selectedReportIds.has(report.id) ? 'is-selected-row' : ''}>
                        <td className="report-select-cell">
                          <input
                            type="checkbox"
                            aria-label={`${language === 'ar' ? 'تحديد البلاغ' : 'Select report'} ${report.report_code}`}
                            checked={selectedReportIds.has(report.id)}
                            onChange={(event) => {
                              setSelectedReportIds((current) => {
                                const next = new Set(current)
                                if (event.target.checked) next.add(report.id)
                                else next.delete(report.id)
                                return next
                              })
                            }}
                          />
                        </td>
                        <td>
                          <strong className="cg-code-id">{report.report_code}</strong>
                        </td>
                        <td>
                          {report.category
                            ? translateCategory(report.category, language)
                            : getTranslation(language, 'uncategorized')}
                        </td>
                        <td>
                          <span className={`cg-severity-pill cg-severity-pill--${sevKey || 'none'}`}>
                            {report.severity
                              ? translateSeverity(report.severity, language)
                              : getTranslation(language, 'notAnalyzed')}
                          </span>
                        </td>
                        <td>
                          {report.department
                            ? translateDepartment(report.department, language)
                            : getTranslation(language, 'unassigned')}
                        </td>
                        <td>
                          <div className="ai-image-description-cell">
                            {report.image_description?.trim() || getTranslation(language, 'noAiImageDescription')}
                          </div>
                        </td>
                        <td>
                          <span className={`status-badge cg-status-pill cg-status-pill--${report.status}`}>
                            {translateStatus(report.status, language)}
                          </span>
                        </td>
                        <td className="cg-date-cell">
                          {new Date(report.created_at).toLocaleDateString(
                            language === 'ar' ? 'ar-EG' : 'en-US',
                          )}
                        </td>
                        <td>
                          <select
                            className="cg-row-status-select"
                            aria-label={language === 'ar' ? 'تغيير حالة البلاغ' : 'Change report status'}
                            value={report.status}
                            disabled={updatingId === report.id}
                            onChange={(e) => void handleUpdateStatus(report.id, e.target.value)}
                          >
                            <option value="submitted">{translateStatus('submitted', language)}</option>
                            <option value="ai_analyzed">{translateStatus('ai_analyzed', language)}</option>
                            <option value="assigned">{translateStatus('assigned', language)}</option>
                            <option value="under_review">{translateStatus('under_review', language)}</option>
                            <option value="in_progress">{translateStatus('in_progress', language)}</option>
                            <option value="resolved">{translateStatus('resolved', language)}</option>
                            <option value="rejected">{translateStatus('rejected', language)}</option>
                            <option value="manual_review_required">
                              {translateStatus('manual_review_required', language)}
                            </option>
                          </select>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>

          {displayedReports.length > REPORTS_PAGE_SIZE && (
            <div className="cg-pagination">
              <span className="cg-pagination-summary">
                {language === 'ar'
                  ? `عرض ${formatDashboardNumber((safeReportsPage - 1) * REPORTS_PAGE_SIZE + 1, language)}–${formatDashboardNumber(Math.min(safeReportsPage * REPORTS_PAGE_SIZE, displayedReports.length), language)} من ${formatDashboardNumber(displayedReports.length, language)}`
                  : `Showing ${(safeReportsPage - 1) * REPORTS_PAGE_SIZE + 1}–${Math.min(safeReportsPage * REPORTS_PAGE_SIZE, displayedReports.length)} of ${displayedReports.length}`}
              </span>
              <div className="cg-pagination-controls">
                <button
                  type="button"
                  className="cg-btn cg-btn-secondary cg-btn-compact"
                  disabled={safeReportsPage <= 1}
                  onClick={() => setReportsPage((p) => Math.max(1, p - 1))}
                >
                  {language === 'ar' ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
                  <span>{language === 'ar' ? 'السابق' : 'Previous'}</span>
                </button>
                <span className="cg-pagination-page">
                  {formatDashboardNumber(safeReportsPage, language)} / {formatDashboardNumber(totalReportPages, language)}
                </span>
                <button
                  type="button"
                  className="cg-btn cg-btn-secondary cg-btn-compact"
                  disabled={safeReportsPage >= totalReportPages}
                  onClick={() => setReportsPage((p) => Math.min(totalReportPages, p + 1))}
                >
                  <span>{language === 'ar' ? 'التالي' : 'Next'}</span>
                  {language === 'ar' ? <ChevronLeft size={15} /> : <ChevronRight size={15} />}
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  </section>
)}
{activePage === 'gis' && (
  <GISMap
    language={language}
    userRole={profile?.role}
    userId={user.id}
    userDepartmentId={profile?.department_id ?? null}
    assignedReportIds={assignedReportIds}
  />
)}
{activePage === 'workorders' && (
  <WorkOrders
    language={language}
    reports={scopedReports}
    reportsLoading={reportsLoading}
    reportsError={reportsError}
    userRole={profile?.role}
    currentUserId={user.id}
    userDepartmentId={profile?.department_id ?? null}
  />
)}

{activePage === 'users' && user && canAccessUsersPermissions(profile?.role) && (
  <UsersPermissions
    user={user}
    currentProfile={profile}
    language={language}
    onCurrentUserProfileUpdate={(updated) => {
      setProfile((prev) => (prev ? { ...prev, ...updated } : prev))
    }}
  />
)}
{activePage === 'notifications' && (
  <section className="cg-module-page notifications-page">
    <header className="cg-module-header">
      <div className="cg-module-header-copy">
        <span className="cg-module-eyebrow">
          {language === 'ar' ? 'التنبيهات والمتابعة الفورية' : 'Alerts & System Feed'}
        </span>
        <h2>
          <Bell size={22} className="cg-module-title-icon" aria-hidden="true" />
          <span>{getTranslation(language, 'notificationCenter')}</span>
        </h2>
        <p>{getTranslation(language, 'notificationsDescription')}</p>
      </div>

      <div className="cg-module-actions">
        <button
          type="button"
          className="cg-btn cg-btn-secondary"
          onClick={() => void loadNotifications()}
          disabled={notificationsLoading}
        >
          <RefreshCw size={15} className={notificationsLoading ? 'cg-spin' : ''} aria-hidden="true" />
          <span>{language === 'ar' ? 'تحديث' : 'Refresh'}</span>
        </button>
        <button
          type="button"
          className="cg-btn cg-btn-primary notifications-mark-all"
          onClick={() => void markAllNotificationsRead()}
          disabled={notificationsLoading || unreadNotificationsCount === 0}
        >
          <CheckCircle2 size={15} aria-hidden="true" />
          <span>{getTranslation(language, 'markAllAsRead')}</span>
        </button>
      </div>
    </header>

    <div className="cg-command-bar cg-notif-toolbar">
      <div className="cg-notif-summary-pills">
        <span className="cg-notif-pill">
          {language === 'ar'
            ? `الإجمالي: ${formatDashboardNumber(notifications.length, language)}`
            : `Total: ${notifications.length}`}
        </span>
        <span className="cg-notif-pill is-unread-count">
          {language === 'ar'
            ? `غير مقروء: ${formatDashboardNumber(unreadNotificationsCount, language)}`
            : `Unread: ${unreadNotificationsCount}`}
        </span>
      </div>

      <div className="cg-segmented" role="group" aria-label={getTranslation(language, 'notificationCenter')}>
        <button
          type="button"
          className={notificationFilter === 'all' ? 'active' : ''}
          aria-pressed={notificationFilter === 'all'}
          onClick={() => setNotificationFilter('all')}
        >
          {language === 'ar' ? 'الكل' : 'All'}
        </button>
        <button
          type="button"
          className={notificationFilter === 'unread' ? 'active' : ''}
          aria-pressed={notificationFilter === 'unread'}
          onClick={() => setNotificationFilter('unread')}
        >
          {language === 'ar' ? 'غير المقروءة' : 'Unread'}
        </button>
        <button
          type="button"
          className={notificationFilter === 'read' ? 'active' : ''}
          aria-pressed={notificationFilter === 'read'}
          onClick={() => setNotificationFilter('read')}
        >
          {language === 'ar' ? 'المقروءة' : 'Read'}
        </button>
      </div>
    </div>

    {notificationsError && (
      <div className="notification-error" role="alert">
        {getTranslation(language, 'notificationLoadError')}
      </div>
    )}

    <div className="cg-notif-feed-surface">
      {notificationsLoading ? (
        <div className="notification-empty">
          {getTranslation(language, 'loading')}
        </div>
      ) : filteredNotificationsList.length === 0 ? (
        <div className="notification-empty cg-notif-empty">
          <Bell size={28} strokeWidth={1.7} aria-hidden="true" />
          <p>{getTranslation(language, 'noNotifications')}</p>
        </div>
      ) : (
        <div className="notification-page-list">
          {filteredNotificationsList.map((item) => {
            const typeKey = (item.type || '').toLowerCase()
            return (
              <article
                key={item.id}
                className={`notification-card cg-notif-card ${item.read ? 'is-read' : 'is-unread'}`}
              >
                <div className="cg-notif-icon-well" aria-hidden="true">
                  {typeKey.includes('work') ? (
                    <ClipboardList size={18} />
                  ) : typeKey.includes('alert') || typeKey.includes('urgent') ? (
                    <AlertCircle size={18} />
                  ) : typeKey.includes('resolve') ? (
                    <CheckCircle2 size={18} />
                  ) : (
                    <Bell size={18} />
                  )}
                </div>

                <div className="notification-content cg-notif-body">
                  <div className="cg-notif-title-row">
                    <h3>{item.title}</h3>
                    {!item.read && (
                      <span className="cg-notif-unread-badge">
                        {language === 'ar' ? 'جديد' : 'New'}
                      </span>
                    )}
                  </div>
                  {item.body && <p>{item.body}</p>}
                  <small>
                    {new Date(item.created_at).toLocaleString(
                      language === 'ar' ? 'ar-EG' : 'en-GB',
                    )}
                  </small>
                </div>

                {!item.read && (
                  <button
                    type="button"
                    className="notification-mark-read cg-btn cg-btn-secondary cg-btn-compact"
                    aria-label={getTranslation(language, 'markAsRead')}
                    onClick={() => void markNotificationRead(item.id)}
                  >
                    <Check size={15} aria-hidden="true" />
                    <span>{getTranslation(language, 'markAsRead')}</span>
                  </button>
                )}
              </article>
            )
          })}
        </div>
      )}
    </div>
  </section>
)}
{activePage === 'settings' && user && profile && (
  <Settings
    user={user}
    profile={profile}
    language={language}
    onLanguageChange={(lang) => {
      setLanguage(lang)
    }}
    onSignOut={handleSignOut}
    onProfileUpdate={(updated) => {
      setProfile((prev) => (prev ? { ...prev, ...updated } : prev))
    }}
  />
)}
        <footer className="dashboard-footer">
          <span>
            {language === 'ar' ? 'CivicGuard · بوابة الإدارة' : 'CivicGuard · Admin Portal'}
          </span>
        </footer>
      </main>
    </div>
  )
}

export default App
