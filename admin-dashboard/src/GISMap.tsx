
import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import { booleanPointInPolygon, pointOnFeature } from '@turf/turf'
import {
  Marker,
  MapContainer,
  Popup,
  TileLayer,
  useMap,
} from 'react-leaflet'
import {
  AlertTriangle,
  ChevronDown,
  Clock3,
  FileText,
  List,
  Map as MapIcon,
  MapPinned,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react'
import { supabase } from './lib/supabase'
import {
  filterReportsForStaffRole,
  isAdminRole,
  isStaffRole,
  normalizeRole,
} from './lib/roles'
import { adminApiClient } from './lib/api'
import DuplicatesPanel from './DuplicatesPanel'
import 'leaflet/dist/leaflet.css'
import './GISMap.css'
import {
  getTranslation,
  translateCategory,
  translateSeverity,
  translateStatus,
  type Language,
  type TranslationKey,
} from './i18n'

type Report = {
  id: string
  report_code: string | null
  category: string | null
  status: string | null
  severity: string | null
  department: string | null
  assigned_department_id?: string | null
  created_at: string
  latitude: number | null
  longitude: number | null
  image_path: string | null
  description: string | null
  image_description: string | null
}

type Position = [number, number]

type GovernorateFeature = {
  type: 'Feature'
  properties: {
    name: string
    country: string
  }
  geometry: {
    type: 'Polygon' | 'MultiPolygon'
    coordinates: Position[][] | Position[][][]
  }
}

type GovernoratesData = {
  type: 'FeatureCollection'
  features: GovernorateFeature[]
}


type AreaFeature = {
  type: 'Feature'
  properties: {
    shapeName: string
    shapeID: string
    shapeGroup: string
    shapeType: string
  }
  geometry: {
    type: 'Polygon' | 'MultiPolygon'
    coordinates: Position[][] | Position[][][]
  }
}

type AreasData = {
  type: 'FeatureCollection'
  features: AreaFeature[]
}
type AreaTranslation = {
  id: string
  englishName: string
  arabicName: string
  governorateEnglish: string
}

function normalizeAreaName(value: string): string {
  return value
    .replace(/\u00c3[\u00ae\u00ee]/gi, 'i')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function normalizeGovernorateName(value: string): string {
  const normalized = normalizeAreaName(value);

  const aliases: Record<string, string> = {
    'al sharqia': 'sharkia',
    'sharkia': 'sharkia',
    'asyut': 'assiut',
    'assiut': 'assiut',
    'beheira': 'behera',
    'behera': 'behera',
    'faiyum': 'fayoum',
    'fayoum': 'fayoum',
    'kafr el sheikh': 'kafr el sheikh',
    'kafr el shikh': 'kafr el sheikh',
    'qalyubia': 'qalyubia',
    'kalyoubia': 'qalyubia',
    'minya': 'minya',
    'menia': 'minya',
    'monufia': 'monufia',
    'menoufia': 'monufia',
    'sohag': 'sohag',
    'suhag': 'sohag',
  };

  return aliases[normalized] ?? normalized;
}

const AREA_GOVERNORATE_OVERRIDES: Record<string, string> = {
  '37247803B91562573257971': 'Port Said',
  '37247803B61040397145628': 'Port Said',
  '37247803B87412130883557': 'Port Said',
  '37247803B22529416419300': 'Suez',
  '37247803B59643082406240': 'Damietta',
  '37247803B3923529194747': 'Alexandria',
  '37247803B57319556498410': 'Suez',
  '37247803B47496652532681': 'Al Sharqia',
  '37247803B93568001164514': 'Al Sharqia',
}


type FilterOption = {
  value: string
  label: string
}

function FilterDropdown({
  label,
  value,
  options,
  onChange,
  disabled = false,
}: {
  label: string
  value: string
  options: FilterOption[]
  onChange: (value: string) => void
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const selectedOption = options.find((option) => option.value === value)

  useEffect(() => {
    if (!open) return

    const handlePointerDown = (event: PointerEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setOpen(false)
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  const isFiltered = value !== 'all'

  return (
    <div className={`gis-filter${isFiltered ? ' is-active' : ''}`}>
      <span className="gis-filter-label">{label}</span>
      <div className="gis-filter-control" ref={dropdownRef}>
        <button
          type="button"
          className="gis-filter-trigger"
          aria-label={label}
          aria-haspopup="listbox"
          aria-expanded={open}
          disabled={disabled}
          onClick={() => setOpen((previous) => !previous)}
        >
          <span className="gis-filter-value">
            {selectedOption?.label ?? value}
          </span>
          <span className="gis-filter-chevron" aria-hidden="true">
            <ChevronDown size={15} />
          </span>
        </button>

        {open && !disabled && (
          <div className="gis-filter-menu" role="listbox" aria-label={label}>
            {options.map((option) => (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={option.value === value}
                className={
                  option.value === value
                    ? 'gis-filter-option selected'
                    : 'gis-filter-option'
                }
                onClick={() => {
                  onChange(option.value)
                  setOpen(false)
                }}
              >
                {option.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
function translateGovernorate(name: string, language: Language): string {
  if (language !== 'ar') return name

  const translations: Record<string, string> = {
    'Cairo': '\u0627\u0644\u0642\u0627\u0647\u0631\u0629',
    'Giza': '\u0627\u0644\u062c\u064a\u0632\u0629',
    'Alexandria': '\u0627\u0644\u0625\u0633\u0643\u0646\u062f\u0631\u064a\u0629',
    'Qalyubia': '\u0627\u0644\u0642\u0644\u064a\u0648\u0628\u064a\u0629',
    'Qalubia': '\u0627\u0644\u0642\u0644\u064a\u0648\u0628\u064a\u0629',
    'Beheira': '\u0627\u0644\u0628\u062d\u064a\u0631\u0629',
    'Matrouh': '\u0645\u0637\u0631\u0648\u062d',
    'Damietta': '\u062f\u0645\u064a\u0627\u0637',
    'Dakahlia': '\u0627\u0644\u062f\u0642\u0647\u0644\u064a\u0629',
    'Kafr el-Sheikh': '\u0643\u0641\u0631 \u0627\u0644\u0634\u064a\u062e',
    'Kafr El Sheikh': '\u0643\u0641\u0631 \u0627\u0644\u0634\u064a\u062e',
    'Gharbia': '\u0627\u0644\u063a\u0631\u0628\u064a\u0629',
    'Monufia': '\u0627\u0644\u0645\u0646\u0648\u0641\u064a\u0629',
    'Al Sharqia': '\u0627\u0644\u0634\u0631\u0642\u064a\u0629',
    'Sharqia': '\u0627\u0644\u0634\u0631\u0642\u064a\u0629',
    'Ismailia': '\u0627\u0644\u0625\u0633\u0645\u0627\u0639\u064a\u0644\u064a\u0629',
    'Port Said': '\u0628\u0648\u0631\u0633\u0639\u064a\u062f',
    'Suez': '\u0627\u0644\u0633\u0648\u064a\u0633',
    'North Sinai': '\u0634\u0645\u0627\u0644 \u0633\u064a\u0646\u0627\u0621',
    'South Sinai': '\u062c\u0646\u0648\u0628 \u0633\u064a\u0646\u0627\u0621',
    'Faiyum': '\u0627\u0644\u0641\u064a\u0648\u0645',
    'Fayoum': '\u0627\u0644\u0641\u064a\u0648\u0645',
    'Beni Suef': '\u0628\u0646\u064a \u0633\u0648\u064a\u0641',
    'Minya': '\u0627\u0644\u0645\u0646\u064a\u0627',
    'Assiut': '\u0623\u0633\u064a\u0648\u0637',
    'Asyut': '\u0623\u0633\u064a\u0648\u0637',
    'Sohag': '\u0633\u0648\u0647\u0627\u062c',
    'Qena': '\u0642\u0646\u0627',
    'Luxor': '\u0627\u0644\u0623\u0642\u0635\u0631',
    'Aswan': '\u0623\u0633\u0648\u0627\u0646',
    'Red Sea': '\u0627\u0644\u0628\u062d\u0631 \u0627\u0644\u0623\u062d\u0645\u0631',
    'New Valley': '\u0627\u0644\u0648\u0627\u062f\u064a \u0627\u0644\u062c\u062f\u064a\u062f',
    'South Valley': '\u062c\u0646\u0648\u0628 \u0627\u0644\u0648\u0627\u062f\u064a',
  }

  return translations[name.trim()] ?? name
}
function pointInRing(
  longitude: number,
  latitude: number,
  ring: Position[],
): boolean {
  let inside = false

  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]

    const intersects =
      (yi > latitude) !== (yj > latitude) &&
      longitude <
        ((xj - xi) * (latitude - yi)) / (yj - yi) + xi

    if (intersects) inside = !inside
  }

  return inside
}

function pointInPolygon(
  longitude: number,
  latitude: number,
  rings: Position[][],
): boolean {
  if (!rings.length || !pointInRing(longitude, latitude, rings[0])) {
    return false
  }

  return !rings.slice(1).some((ring) =>
    pointInRing(longitude, latitude, ring),
  )
}

function pointInGovernorate(
  longitude: number,
  latitude: number,
  feature: GovernorateFeature,
): boolean {
  const { type, coordinates } = feature.geometry

  if (type === 'Polygon') {
    return pointInPolygon(
      longitude,
      latitude,
      coordinates as Position[][],
    )
  }

  return (coordinates as Position[][][]).some((polygon) =>
    pointInPolygon(longitude, latitude, polygon),
  )
}

const STATUS_COLORS: Record<string, string> = {
  submitted: '#64748b',
  ai_analyzed: '#8b5cf6',
  assigned: '#06b6d4',
  under_review: '#f59e0b',
  in_progress: '#3b82f6',
  resolved: '#16a34a',
  rejected: '#dc2626',
  duplicate: '#94a3b8',
  invalid: '#64748b',
  escalated: '#ea580c',
  manual_review_required: '#db2777',
}


const SEVERITY_COLORS: Record<string, string> = {
  Low: '#16a34a',
  Medium: '#eab308',
  High: '#f97316',
  Critical: '#dc2626',
}
const NO_SEVERITY_COLOR = '#94a3b8'
const SEVERITY_LEVELS = ['Low', 'Medium', 'High', 'Critical'] as const
const NONE_VALUE = '__none__'

const EGYPT_BOUNDS: [[number, number], [number, number]] = [
  [21.5, 24.5],
  [31.9, 37.0],
]

function validCoordinates(report: Report): boolean {
  return (
    typeof report.latitude === 'number' &&
    Number.isFinite(report.latitude) &&
    report.latitude >= -90 &&
    report.latitude <= 90 &&
    typeof report.longitude === 'number' &&
    Number.isFinite(report.longitude) &&
    report.longitude >= -180 &&
    report.longitude <= 180
  )
}



function getGovernorateBounds(feature: GovernorateFeature) {
  const positions: Position[] = []

  function collectPositions(value: unknown): void {
    if (!Array.isArray(value)) return

    if (
      value.length >= 2 &&
      typeof value[0] === 'number' &&
      typeof value[1] === 'number'
    ) {
      positions.push([value[0], value[1]])
      return
    }

    value.forEach(collectPositions)
  }

  collectPositions(feature.geometry.coordinates)

  if (positions.length === 0) return null

  const longitudes = positions.map(([longitude]) => longitude)
  const latitudes = positions.map(([, latitude]) => latitude)

  return [
    [
      Math.min(...latitudes),
      Math.min(...longitudes),
    ],
    [
      Math.max(...latitudes),
      Math.max(...longitudes),
    ],
  ] as [[number, number], [number, number]]
}


function getAreaBounds(feature: AreaFeature) {
  const positions: Position[] = []

  function collectPositions(value: unknown): void {
    if (!Array.isArray(value)) return

    if (
      value.length >= 2 &&
      typeof value[0] === 'number' &&
      typeof value[1] === 'number'
    ) {
      positions.push([value[0], value[1]])
      return
    }

    value.forEach(collectPositions)
  }

  collectPositions(feature.geometry.coordinates)

  if (positions.length === 0) return null

  const longitudes = positions.map(([longitude]) => longitude)
  const latitudes = positions.map(([, latitude]) => latitude)

  return [
    [Math.min(...latitudes), Math.min(...longitudes)],
    [Math.max(...latitudes), Math.max(...longitudes)],
  ] as [[number, number], [number, number]]
}

function MapViewController({
  governorates,
  governorateFilter,
  hasManualGovernorateSelection,
  areas,
  areaFilter,
}: {
  governorates: GovernoratesData | null
  governorateFilter: string
  hasManualGovernorateSelection: boolean
  areas: AreasData | null
  areaFilter: string
}) {
  const map = useMap()
  const locationCenteredRef = useRef(false)
  const manualSelectionRef = useRef(hasManualGovernorateSelection)

  useEffect(() => {
    manualSelectionRef.current = hasManualGovernorateSelection
  }, [hasManualGovernorateSelection])

  // Try to center the map on the user's current device location once.
  useEffect(() => {
    let cancelled = false

    if (!navigator.geolocation) return

    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (cancelled || manualSelectionRef.current) return

        const { latitude, longitude } = position.coords

        if (
          latitude < EGYPT_BOUNDS[0][0] ||
          latitude > EGYPT_BOUNDS[1][0] ||
          longitude < EGYPT_BOUNDS[0][1] ||
          longitude > EGYPT_BOUNDS[1][1]
        ) {
          return
        }

        locationCenteredRef.current = true
        map.setView([latitude, longitude], 14, { animate: false })
      },
      (error) => {
        if (!cancelled) {
          console.warn('Could not determine device location:', error.message)
        }
      },
      {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 60000,
      },
    )

    return () => {
      cancelled = true
    }
  }, [map])

  // Fit Egypt initially, unless device location succeeds.
  // A manual governorate selection always takes priority.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      map.invalidateSize()

      if (
        !hasManualGovernorateSelection &&
        governorateFilter === 'all' &&
        locationCenteredRef.current
      ) {
        return
      }

      if (areaFilter !== 'all') {
        const area = areas?.features.find(
          (item) => item.properties.shapeID === areaFilter,
        )

        if (area) {
          const bounds = getAreaBounds(area)

          if (bounds) {
            map.fitBounds(bounds, {
              padding: [35, 35],
              maxZoom: 13,
              animate: true,
            })
            return
          }
        }
      }

      if (governorateFilter === 'all') {
        map.fitBounds(EGYPT_BOUNDS, {
          padding: [10, 10],
          animate: false,
        })
        return
      }

      const feature = governorates?.features.find(
        (item) => item.properties.name === governorateFilter,
      )

      if (!feature) return

      const bounds = getGovernorateBounds(feature)

      if (bounds) {
        map.fitBounds(bounds, {
          padding: [25, 25],
          maxZoom: 10,
          animate: true,
        })
      }
    }, 150)

    return () => window.clearTimeout(timer)
  }, [
    map,
    governorates,
    governorateFilter,
    hasManualGovernorateSelection,
    areas,
    areaFilter,
  ])

  return null
}
function translateDepartment(value: string, language: Language): string {
  if (language !== 'ar') return value

  const department = value.trim().toLowerCase()

  const translations: Record<string, string> = {
    'road maintenance department': '\u0635\u064a\u0627\u0646\u0629 \u0627\u0644\u0637\u0631\u0642',
    'electricity / public lighting': '\u0627\u0644\u0643\u0647\u0631\u0628\u0627\u0621 / \u0625\u0646\u0627\u0631\u0629 \u0627\u0644\u0634\u0648\u0627\u0631\u0639',
    'manual routing': '\u0627\u0644\u062a\u0648\u062c\u064a\u0647 \u0627\u0644\u064a\u062f\u0648\u064a',
    'municipal enforcement': '\u0627\u0644\u0631\u0642\u0627\u0628\u0629 \u0627\u0644\u0628\u0644\u062f\u064a\u0629',
    'parks / municipal services': '\u0627\u0644\u062d\u062f\u0627\u0626\u0642 / \u0627\u0644\u062e\u062f\u0645\u0627\u062a \u0627\u0644\u0628\u0644\u062f\u064a\u0629',
    'roads & infrastructure': '\u0627\u0644\u0637\u0631\u0642 \u0648\u0627\u0644\u0628\u0646\u064a\u0629 \u0627\u0644\u062a\u062d\u062a\u064a\u0629',
    'sanitation / utilities': '\u0627\u0644\u0635\u0631\u0641 \u0627\u0644\u0635\u062d\u064a / \u0627\u0644\u0645\u0631\u0627\u0641\u0642',
    'traffic management': '\u0625\u062f\u0627\u0631\u0629 \u0627\u0644\u0645\u0631\u0648\u0631',
    'waste management': '\u0625\u062f\u0627\u0631\u0629 \u0627\u0644\u0645\u062e\u0644\u0641\u0627\u062a',
    'water & utilities': '\u0627\u0644\u0645\u064a\u0627\u0647 \u0648\u0627\u0644\u0645\u0631\u0627\u0641\u0642',
    'gas utilities': '\u0645\u0631\u0627\u0641\u0642 \u0627\u0644\u063a\u0627\u0632',
    'emergency / public safety': '\u0627\u0644\u0637\u0648\u0627\u0631\u0626 / \u0627\u0644\u0633\u0644\u0627\u0645\u0629 \u0627\u0644\u0639\u0627\u0645\u0629',
    'stormwater drainage': '\u062a\u0635\u0631\u064a\u0641 \u0645\u064a\u0627\u0647 \u0627\u0644\u0623\u0645\u0637\u0627\u0631',
    'building inspection': '\u0627\u0644\u062a\u0641\u062a\u064a\u0634 \u0639\u0644\u0649 \u0627\u0644\u0645\u0628\u0627\u0646\u064a',
  }

  return translations[department] ?? value
}
function formatNumber(value: number, language: Language): string {
  return value.toLocaleString(language === 'ar' ? 'ar-EG' : 'en-GB')
}
function formatDate(value: string, language: Language): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value

  return date.toLocaleString(language === 'ar' ? 'ar-EG' : 'en-GB', {
    timeZone: 'Africa/Cairo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: language === 'ar',
  })
}

function GISMap({
  language,
  userRole = 'admin',
  userDepartmentId = null,
  assignedReportIds,
}: {
  language: Language
  userRole?: string
  userId?: string
  userDepartmentId?: string | null
  assignedReportIds?: ReadonlySet<string>
}) {
  const effectiveRole = normalizeRole(userRole)
  const isAdmin = isAdminRole(effectiveRole)
  const t = (key: TranslationKey) => getTranslation(language, key)
  const [governorates, setGovernorates] =
    useState<GovernoratesData | null>(null)
  const [governorateFilter, setGovernorateFilter] = useState('all')
  const [areas, setAreas] = useState<AreasData | null>(null)
  const [areaFilter, setAreaFilter] = useState('all')
  const [areaTranslations, setAreaTranslations] = useState<AreaTranslation[]>([])
  const [hasManualGovernorateSelection, setHasManualGovernorateSelection] =
    useState(false)

  useEffect(() => {
    let cancelled = false

    async function loadGovernorates() {
      try {
        const response = await fetch('/egypt-governorates.geojson')
        if (!response.ok) {
          throw new Error('Failed to load governorates: HTTP ' + response.status)
        }

        const data = (await response.json()) as GovernoratesData
        if (!cancelled) setGovernorates(data)
      } catch (error) {
        console.error('Could not load Egypt governorates:', error)
      }
    }

    void loadGovernorates()

    return () => {
      cancelled = true
    }
  }, [])

  const [reports, setReports] = useState<Report[]>([])
  const [localAssignedReportIds, setLocalAssignedReportIds] = useState<Set<string>>(() => new Set())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [severityFilter, setSeverityFilter] = useState('all')
  const [departmentFilter, setDepartmentFilter] = useState('all')
  const [view, setView] = useState<'map' | 'list'>('map')
  const [selected, setSelected] = useState<Report | null>(null)
  const [imageUrl, setImageUrl] = useState('')
  const [imageLoading, setImageLoading] = useState(false)
  const [imageError, setImageError] = useState('')
  const [editStatus, setEditStatus] = useState('submitted')
  const [editDepartment, setEditDepartment] = useState('')
  const [savingChanges, setSavingChanges] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [saveSuccess, setSaveSuccess] = useState(false)

  function selectReport(report: Report | null) {
    setSelected(report)
    setImageUrl('')
    setImageError('')
    setSaveError('')
    setSaveSuccess(false)
    if (report) {
      setEditStatus(report.status || 'submitted')
      setEditDepartment(report.department || '')
    }
  }

  async function loadReports() {
    setLoading(true)
    setError('')

    try {
      const { data: sessionData } = await supabase.auth.getSession()
      const token = sessionData.session?.access_token
      if (!token) {
        throw new Error('Your session has expired. Please sign in again.')
      }

      const [res, woRes] = await Promise.all([
        adminApiClient<{ reports: Report[] }>('/v1/authority/reports?limit=1000', { token }),
        effectiveRole === 'employee' && !assignedReportIds
          ? adminApiClient<{ work_orders: Array<{ report_id: string }> }>('/v1/work-orders?limit=100', { token })
          : Promise.resolve(null),
      ])

      setReports(res.reports ?? [])
      if (woRes) {
        setLocalAssignedReportIds(new Set((woRes.work_orders ?? []).map((w) => w.report_id).filter(Boolean)))
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load reports.',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    const fetchInitialReports = async () => {
      const { data: sessionData } = await supabase.auth.getSession()
      if (cancelled) return
      setLoading(true)
      setError('')
      try {
        const token = sessionData.session?.access_token
        if (!token) {
          throw new Error('Your session has expired. Please sign in again.')
        }
        const [res, woRes] = await Promise.all([
          adminApiClient<{ reports: Report[] }>('/v1/authority/reports?limit=1000', { token }),
          effectiveRole === 'employee' && !assignedReportIds
            ? adminApiClient<{ work_orders: Array<{ report_id: string }> }>('/v1/work-orders?limit=100', { token })
            : Promise.resolve(null),
        ])
        if (!cancelled) {
          setReports(res.reports ?? [])
          if (woRes) {
            setLocalAssignedReportIds(new Set((woRes.work_orders ?? []).map((w) => w.report_id).filter(Boolean)))
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Failed to load reports.',
          )
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void fetchInitialReports()

    const channel = supabase
      .channel('gis-reports-realtime')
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
            setSelected((current) =>
              current && current.id === updated.id ? { ...current, ...updated } : current,
            )
          } else if (payload.eventType === 'DELETE') {
            const deletedId = (payload.old as { id: string }).id
            setReports((current) => current.filter((r) => r.id !== deletedId))
            setSelected((current) => (current && current.id === deletedId ? null : current))
          }
        },
      )
      .subscribe()

    const pollInterval = window.setInterval(() => {
      void loadReports()
    }, 60000)

    return () => {
      cancelled = true
      void supabase.removeChannel(channel)
      window.clearInterval(pollInterval)
    }
  }, [])

  function uniqueCaseInsensitive(values: (string | null | undefined)[]): string[] {
    const unique = new Map<string, string>()

    values.forEach((value) => {
      const trimmed = value?.trim()
      if (!trimmed) return

      const key = trimmed.toLocaleLowerCase()
      if (!unique.has(key)) unique.set(key, trimmed)
    })

    return Array.from(unique.values()).sort((a, b) =>
      a.localeCompare(b),
    )
  }

/* Dedicated translations for GIS filter dropdowns only. */

function translateCategoryFilterLabel(category: string, language: Language): string {
  if (language !== 'ar') return translateCategory(category, language);

  const normalized = category.trim().toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ');

  const translations: Record<string, string> = {
    roads: 'الطرق',
    road: 'الطرق',
    potholes: 'الحفر',
    pothole: 'الحفر',
    'road damage': 'تلف الطرق',
    'road maintenance': 'صيانة الطرق',
    'pothole / road damage': 'حفر وتلف الطرق',
    lighting: 'الإنارة',
    'street lighting': 'إنارة الشوارع',
    streetlight: 'أعمدة إنارة الشوارع',
    streetlights: 'أعمدة إنارة الشوارع',
    'broken streetlight': 'إنارة معطلة',
    garbage: 'القمامة',
    waste: 'المخلفات',
    trash: 'القمامة',
    cleanliness: 'النظافة',
    sanitation: 'الصرف الصحي',
    sewage: 'الصرف الصحي',
    water: 'المياه',
    'water leak': 'تسرب مياه',
    electricity: 'الكهرباء',
    traffic: 'المرور',
    parking: 'مواقف السيارات',
    'illegal parking': 'انتظار مخالف',
    obstruction: 'إعاقة الطريق',
    sidewalk: 'الأرصفة',
    sidewalks: 'الأرصفة',
    'public safety': 'السلامة العامة',
    safety: 'السلامة العامة',
    buildings: 'المباني',
    building: 'المباني',
    trees: 'الأشجار',
    tree: 'الأشجار',
    'fallen tree': 'شجرة ساقطة',
    encroachment: 'إشغالات الطريق',
    'illegal encroachment': 'إشغالات مخالفة',
    noise: 'الضوضاء',
    animals: 'الحيوانات',
    parks: 'الحدائق',
    'public spaces': 'الأماكن العامة',
    other: 'أخرى',
    uncategorized: 'غير مصنف',
    unknown: 'غير معروف',
    'construction debris': 'مخلفات بناء',
    flooding: 'تجمعات مياه',
    graffiti: 'كتابة على الجدران',
    'open manhole': 'بالوعة مفتوحة',
    'traffic sign': 'علامة مرورية',
    'other / unrecognized civic issue': 'مشكلة مدنية أخرى / غير محددة',
    'abandoned vehicle': 'مركبة تعطل حركة المرور',
    'broken pavement': 'تلفيات في رصف الطريق',
  };

  if (translations[normalized]) {
    return translations[normalized];
  }

  const fallbackTranslation = translateCategory(category.trim(), language);

  return fallbackTranslation !== category.trim()
    ? fallbackTranslation
    : category.trim();
}

function translateDepartmentFilterLabel(department: string, language: Language): string {
  if (language !== 'ar') return department;

  // Reuse the existing GISMap translations first.
  const existingTranslation = translateDepartment(department, language);
  if (existingTranslation !== department) return existingTranslation;

  const normalized = department.trim().toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ');

  const translations: Record<string, string> = {
    'electricity / public lighting': 'الكهرباء وإنارة الشوارع',
    'municipal enforcement': 'الرقابة البلدية',
    'parks / municipal services': 'الحدائق والخدمات البلدية',
    'roads & infrastructure': 'الطرق والبنية التحتية',
    'sanitation / utilities': 'الصرف الصحي والمرافق',
    'traffic management': 'إدارة المرور',
    'traffic/enforcement authority': 'جهة المرور وإنفاذ القوانين',
    'waste management': 'إدارة المخلفات',
    'water & utilities': 'المياه والمرافق',
    'gas utilities': 'مرافق الغاز',
    'emergency / public safety': 'الطوارئ والسلامة العامة',
    'stormwater drainage': 'تصريف مياه الأمطار',
    'building inspection': 'التفتيش على المباني',
    'road maintenance department': 'صيانة الطرق',
    'road maintenance': 'صيانة الطرق',
    'waste management department': 'إدارة المخلفات',
    'street lighting / electricity department': 'الكهرباء وإنارة الشوارع',
    'traffic / enforcement authority': 'إنفاذ قوانين المرور',
    'traffic enforcement': 'إنفاذ المرور',
    'water & utilities department': 'المياه والمرافق',
    'sanitation department': 'الصرف الصحي',
    'traffic management department': 'إدارة المرور',
    'manual routing': 'التوجيه اليدوي',
  };

  return translations[normalized] ?? department.trim();
}

function canonicalizeCategory(value: string | null | undefined): string | null {
    const category = value?.trim()
    if (!category) return 'Uncategorized'

    const key = category.toLocaleLowerCase()

    const aliases: Record<string, string> = {
      'roads': 'Roads',
      'road': 'Roads',
      'pothole': 'Potholes',
      'potholes': 'Potholes',
      'road damage': 'Roads',
      'road maintenance': 'Roads',
      'pothole / road damage': 'Roads',

      'lighting': 'Street Lighting',
      'street lighting': 'Street Lighting',
      'streetlight': 'Street Lighting',
      'streetlights': 'Street Lighting',
      'broken streetlight': 'Street Lighting',

      'garbage': 'Garbage',
      'waste': 'Garbage',
      'trash': 'Garbage',
      'cleanliness': 'Garbage',

      'water': 'Water',
      'water leak': 'Water',
      'sanitation': 'Sanitation',
      'sewage': 'Sanitation',

      'parking': 'Parking',
      'illegal parking': 'Parking',

      'building': 'Buildings',
      'buildings': 'Buildings',

      'tree': 'Trees',
      'trees': 'Trees',
      'fallen tree': 'Trees',

      'encroachment': 'Encroachment',
      'illegal encroachment': 'Encroachment',

      'sidewalk': 'Sidewalks',
      'sidewalks': 'Sidewalks',
      'other': 'Other',
      'other / unrecognized civic issue': 'Other',
      'uncategorized': 'Uncategorized',
      'unknown': 'Uncategorized',
      'public safety': 'Public Safety',
      'safety': 'Public Safety',
      'water & utilities': 'Water',
      'water utilities': 'Water',
    }

    return aliases[key] ?? category
  }
  const KNOWN_CATEGORIES = [
    'Roads',
    'Potholes',
    'Street Lighting',
    'Garbage',
    'Sanitation',
    'Water',
    'Electricity',
    'Traffic',
    'Parking',
    'Obstruction',
    'Sidewalks',
    'Public Safety',
    'Buildings',
    'Trees',
    'Encroachment',
    'Noise',
    'Animals',
    'Parks',
    'Public Spaces',
    'Construction Debris',
    'Flooding',
    'Graffiti',
    'Open Manhole',
    'Traffic Sign',
    'Uncategorized',
  ]

  const KNOWN_DEPARTMENTS = [
    'Electricity / Public Lighting',
    'Municipal Enforcement',
    'Parks / Municipal Services',
    'Roads & Infrastructure',
    'Sanitation / Utilities',
    'Traffic Management',
    'Waste Management',
    'Water & Utilities',
    'Gas Utilities',
    'Emergency / Public Safety',
    'Stormwater Drainage',
    'Building Inspection',
  ]

  const categories = useMemo(() => {
    const normalized = uniqueCaseInsensitive([
      ...KNOWN_CATEGORIES,
      ...reports.map((report) => canonicalizeCategory(report.category)),
    ]).filter((category) => category !== 'Other')

    return [
      ...normalized.filter((category) => category !== 'Uncategorized'),
      'Uncategorized',
    ]
  }, [reports])

  const departments = useMemo(
    () =>
      uniqueCaseInsensitive([
        ...KNOWN_DEPARTMENTS,
        ...reports.map((report) => report.department),
      ]),
    [reports],
  )

  useEffect(() => {
    let cancelled = false

    async function loadAreas() {
      try {
        const response = await fetch('/egypt-areas.geojson')
        if (!response.ok) {
          throw new Error('Failed to load areas: HTTP ' + response.status)
        }

        const data = (await response.json()) as AreasData
        if (!cancelled) setAreas(data)
      } catch (error) {
        console.error('Could not load Egypt areas:', error)
      }
    }

    void loadAreas()

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    fetch('/egypt-area-translations.json')
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Failed to load area translations: ${response.status}`)
        }
        return response.json() as Promise<unknown>
      })
      .then((data) => {
        const translations = Array.isArray(data)
          ? data
          : data &&
              typeof data === 'object' &&
              'value' in data &&
              Array.isArray(data.value)
            ? data.value
            : data &&
                typeof data === 'object' &&
                'translations' in data &&
                Array.isArray(data.translations)
              ? data.translations
              : null

        if (!translations) {
          throw new Error(
            'Invalid area translations JSON: expected an array or an object containing a translations array.',
          )
        }

        if (!cancelled) setAreaTranslations(translations as AreaTranslation[])
      })
      .catch((error) => {
        console.error('Could not load area translations:', error)
      })

    return () => {
      cancelled = true
    }
  }, [])
const areasWithGovernorates = useMemo(() => {
    if (!areas || !governorates) return []

    return areas.features
      .filter((area) => normalizeAreaName(area.properties.shapeName) !== 'zemam out')
      .map((area) => {
        const shapeID = area.properties.shapeID
        const overrideName = AREA_GOVERNORATE_OVERRIDES[shapeID]

        if (overrideName) {
          return {
            area,
            governorateName: overrideName,
          }
        }

        try {
          const representativePoint = pointOnFeature(area as never)
          const governorate = governorates.features.find((feature) =>
            booleanPointInPolygon(representativePoint, feature as never),
          )

          return {
            area,
            governorateName: governorate?.properties.name ?? '',
          }
        } catch {
          return { area, governorateName: '' }
        }
      })
      .filter((item) => item.governorateName !== '')
  }, [areas, governorates])

  const availableAreas = useMemo(
    () =>
      areasWithGovernorates
        .filter(
          (item) =>
            governorateFilter === 'all' ||
            item.governorateName === governorateFilter,
        )
        .sort((a, b) =>
          a.area.properties.shapeName.localeCompare(
            b.area.properties.shapeName,
          ),
        ),
    [areasWithGovernorates, governorateFilter],
  )

  const selectedArea =
    areas?.features.find(
      (feature) => feature.properties.shapeID === areaFilter,
    ) ?? null
  const effectiveAssignedIds = assignedReportIds ?? localAssignedReportIds

  const roleVisibleReports = useMemo(
    () =>
      filterReportsForStaffRole(reports, {
        role: effectiveRole,
        departmentId: userDepartmentId,
        assignedReportIds: effectiveAssignedIds,
      }),
    [reports, effectiveRole, userDepartmentId, effectiveAssignedIds],
  )

  const filteredReports = useMemo(() => {
    const selectedGovernorate =
      governorates?.features.find(
        (feature) => feature.properties.name === governorateFilter,
      ) ?? null

    return roleVisibleReports.filter((report) => {
      if (statusFilter !== 'all' && report.status !== statusFilter) {
        return false
      }

      if (categoryFilter !== 'all' && canonicalizeCategory(report.category) !== categoryFilter) {
        return false
      }

      if (severityFilter !== 'all') {
        if (severityFilter === NONE_VALUE) {
          if (report.severity !== null) return false
        } else if (report.severity !== severityFilter) {
          return false
        }
      }

      if (departmentFilter !== 'all') {
        if (departmentFilter === NONE_VALUE) {
          if (report.department) return false
        } else if (report.department !== departmentFilter) {
          return false
        }
      }

      if (!validCoordinates(report)) {
        return areaFilter === 'all'
      }

      const longitude = report.longitude!
      const latitude = report.latitude!

      // Exclude reports outside all Egyptian governorates.
      const containingGovernorate = governorates?.features.find((feature) =>
        pointInGovernorate(longitude, latitude, feature),
      )

      if (governorates && !containingGovernorate) {
        return false
      }

      if (
        selectedGovernorate &&
        !pointInGovernorate(longitude, latitude, selectedGovernorate)
      ) {
        return false
      }

      if (
        selectedArea &&
        !booleanPointInPolygon([longitude, latitude], selectedArea as never)
      ) {
        return false
      }

      return true
    })
  }, [
    roleVisibleReports,
    statusFilter,
    categoryFilter,
    severityFilter,
    departmentFilter,
    governorateFilter,
    governorates,
    areaFilter,
    areas,
    selectedArea,
  ])

  const mappedReports = useMemo(
    () => filteredReports.filter(validCoordinates),
    [filteredReports],
  )
  async function viewImage(report: Report) {
    setImageUrl('')
    setImageError('')
    setImageLoading(true)

    try {
      if (!report.image_path) {
        throw new Error('This report has no stored image path.')
      }

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser()

      if (userError || !user) {
        throw new Error('Your session has expired. Please sign in again.')
      }

      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single()

      if (profileError || !isStaffRole(profile?.role)) {
        throw new Error('Staff access is required to view report images.')
      }

      const { data, error: storageError } = await supabase.storage
        .from('report-images')
        .createSignedUrl(report.image_path, 120)

      if (storageError) throw storageError

      setImageUrl(data.signedUrl)
    } catch (err) {
      setImageError(
        err instanceof Error ? err.message : 'Unable to load the image.',
      )
    } finally {
      setImageLoading(false)
    }
  }

  // Used by the staff-only "possible duplicates" panel in the details modal.
  function openReportById(reportId: string): boolean {
    const target = reports.find((report) => report.id === reportId)
    if (!target) return false
    selectReport(target)
    return true
  }

  function handleMarkedDuplicate(reportId: string, status: string) {
    setReports((current) =>
      current.map((report) =>
        report.id === reportId ? { ...report, status } : report,
      ),
    )
    setSelected((current) =>
      current && current.id === reportId ? { ...current, status } : current,
    )
    setEditStatus(status)
  }

  async function saveReportChanges() {
    if (!selected || savingChanges) return

    setSavingChanges(true)
    setSaveError('')
    setSaveSuccess(false)

    try {
      const { data: sessionData } = await supabase.auth.getSession()
      const token = sessionData.session?.access_token
      if (!token) throw new Error('No valid session token found')

      const res = await adminApiClient<{ report: Report }>(
        `/v1/authority/reports/${selected.id}/status`,
        {
          method: 'PATCH',
          token,
          body: JSON.stringify({
            status: editStatus,
            ...(isAdmin ? { department: editDepartment || null } : {}),
            note: `Status updated to ${editStatus} via GIS Map`,
          }),
        },
      )

      const updatedReport = res.report as Report

      setReports((current) =>
        current.map((report) =>
          report.id === updatedReport.id ? updatedReport : report,
        ),
      )
      setSelected(updatedReport)
      setSaveSuccess(true)
    } catch (err: unknown) {
      console.error('[CivicGuard] Save report failed:', err)

      const rawMsg =
        err instanceof Error
          ? err.message
          : typeof err === 'object' &&
              err !== null &&
              'message' in err &&
              typeof err.message === 'string'
            ? err.message
            : ''
      const sanitizedMsg =
        !rawMsg || /request failed with status/i.test(rawMsg)
          ? language === 'ar'
            ? '\u062a\u0639\u0630\u0631 \u062d\u0641\u0638 \u0627\u0644\u062a\u063a\u064a\u064a\u0631\u0627\u062a.'
            : 'Unable to save changes.'
          : rawMsg

      setSaveError(sanitizedMsg)
} finally {
      setSavingChanges(false)
    }
  }

  const activeQueueCount = filteredReports.filter((report) =>
    [
      'submitted',
      'ai_analyzed',
      'assigned',
      'under_review',
      'in_progress',
      'manual_review_required',
    ].includes((report.status ?? '').toLowerCase()),
  ).length

  const priorityCount = filteredReports.filter((report) =>
    ['critical', 'high'].includes((report.severity ?? '').toLowerCase()),
  ).length

  const mappedShare =
    filteredReports.length > 0
      ? Math.round((mappedReports.length / filteredReports.length) * 100)
      : 0

  const activeFilterCount = [
    statusFilter,
    categoryFilter,
    severityFilter,
    departmentFilter,
    governorateFilter,
    areaFilter,
  ].filter((item) => item !== 'all').length

  const resetAllFilters = () => {
    setStatusFilter('all')
    setCategoryFilter('all')
    setSeverityFilter('all')
    setDepartmentFilter('all')
    setGovernorateFilter('all')
    setAreaFilter('all')
    setHasManualGovernorateSelection(false)
  }

  return (
    <section className="gis-section">
      <section className="gis-hero">
        <div className="gis-hero-scrim" aria-hidden="true" />
        <div className="gis-hero-inner">
          <div className="gis-hero-copy">
            <span className="gis-hero-eyebrow">
              {language === 'ar'
                ? 'منصة الرصد الجغرافي الوطنية'
                : 'National Spatial Operations'}
            </span>
            <h2>{t('gisMap')}</h2>
            <p className="gis-hero-description">{t('mapDescription')}</p>
          </div>
          <div className="gis-hero-actions">
            <button
              className="gis-refresh"
              type="button"
              onClick={() => void loadReports()}
              disabled={loading}
            >
              <RefreshCw
                size={15}
                className={loading ? 'gis-spin' : ''}
                aria-hidden="true"
              />
              <span>{loading ? t('loading') : t('refreshReports')}</span>
            </button>
          </div>
        </div>
      </section>

      <div className="gis-kpi-grid">
        <article className="gis-kpi-card gis-kpi-card--navy">
          <div className="gis-kpi-top">
            <span className="gis-kpi-label">{t('matchingReports')}</span>
            <span className="gis-kpi-icon" aria-hidden="true">
              <FileText size={17} />
            </span>
          </div>
          <strong className="gis-kpi-value">
            {formatNumber(filteredReports.length, language)}
          </strong>
          <span className="gis-kpi-meta">
            {language === 'ar'
              ? `من إجمالي ${formatNumber(roleVisibleReports.length, language)} بلاغ`
              : `Of ${formatNumber(roleVisibleReports.length, language)} accessible reports`}
          </span>
        </article>

        <article className="gis-kpi-card gis-kpi-card--teal">
          <div className="gis-kpi-top">
            <span className="gis-kpi-label">{t('mappedReports')}</span>
            <span className="gis-kpi-icon" aria-hidden="true">
              <MapPinned size={17} />
            </span>
          </div>
          <strong className="gis-kpi-value">
            {formatNumber(mappedReports.length, language)}
          </strong>
          <span className="gis-kpi-meta">
            {language === 'ar'
              ? `${formatNumber(mappedShare, language)}% إحداثيات محددة`
              : `${formatNumber(mappedShare, language)}% geo-located`}
          </span>
        </article>

        <article className="gis-kpi-card gis-kpi-card--gold">
          <div className="gis-kpi-top">
            <span className="gis-kpi-label">
              {language === 'ar' ? 'قيد المتابعة' : 'Active Queue'}
            </span>
            <span className="gis-kpi-icon" aria-hidden="true">
              <Clock3 size={17} />
            </span>
          </div>
          <strong className="gis-kpi-value">
            {formatNumber(activeQueueCount, language)}
          </strong>
          <span className="gis-kpi-meta">
            {language === 'ar'
              ? 'بلاغات مفتوحة أو قيد المعالجة'
              : 'Open & in-progress cases'}
          </span>
        </article>

        <article className="gis-kpi-card gis-kpi-card--terracotta">
          <div className="gis-kpi-top">
            <span className="gis-kpi-label">
              {language === 'ar' ? 'أولوية حرجة وعالية' : 'High & Critical'}
            </span>
            <span className="gis-kpi-icon" aria-hidden="true">
              <AlertTriangle size={17} />
            </span>
          </div>
          <strong className="gis-kpi-value">
            {formatNumber(priorityCount, language)}
          </strong>
          <span className="gis-kpi-meta">
            {language === 'ar'
              ? 'تتطلب استجابة سريعة'
              : 'Urgent severity tier'}
          </span>
        </article>
      </div>

      <div className="gis-command-bar">
        <div className="gis-command-top">
          <div className="gis-command-title-group">
            <span className="gis-command-title">
              <SlidersHorizontal size={15} aria-hidden="true" />
              <span>
                {language === 'ar' ? 'عوامل تصفية الخريطة' : 'Spatial Filters'}
              </span>
            </span>
            {activeFilterCount > 0 && (
              <>
                <span className="gis-filter-badge">
                  {language === 'ar'
                    ? `${formatNumber(activeFilterCount, language)} نشط`
                    : `${formatNumber(activeFilterCount, language)} active`}
                </span>
                <button
                  type="button"
                  className="gis-reset-filters"
                  onClick={resetAllFilters}
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  <span>
                    {language === 'ar' ? 'إعادة ضبط' : 'Reset'}
                  </span>
                </button>
              </>
            )}
          </div>

          <div className="gis-view-toggle" role="group" aria-label={t('reports')}>
            <button
              type="button"
              className={view === 'map' ? 'active' : ''}
              aria-pressed={view === 'map'}
              onClick={() => setView('map')}
            >
              <MapIcon size={14} aria-hidden="true" />
              <span>{t('mapView')}</span>
            </button>
            <button
              type="button"
              className={view === 'list' ? 'active' : ''}
              aria-pressed={view === 'list'}
              onClick={() => setView('list')}
            >
              <List size={14} aria-hidden="true" />
              <span>{t('listView')}</span>
            </button>
          </div>
        </div>

        <div className="gis-filters gis-filters-grid">
        <FilterDropdown
          label={t('status')}
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: 'all', label: t('allStatuses') },
            ...uniqueCaseInsensitive([
              ...Object.keys(STATUS_COLORS),
              ...reports.map((report) => report.status),
            ]).map((status) => ({
              value: status,
              label: translateStatus(status, language),
            })),
          ]}
        />

        <FilterDropdown
          label={t('category')}
          value={categoryFilter}
          onChange={setCategoryFilter}
          options={[
            { value: 'all', label: t('allCategories') },
            ...categories.map((category) => ({
              value: category,
              label: translateCategoryFilterLabel(category, language),
            })),
          ]}
        />

        <FilterDropdown
          label={t('severity')}
          value={severityFilter}
          onChange={setSeverityFilter}
          options={[
            { value: 'all', label: t('allSeverities') },
            ...SEVERITY_LEVELS.map((level) => ({
              value: level,
              label: translateSeverity(level, language),
            })),
            { value: NONE_VALUE, label: t('notAnalyzed') },
          ]}
        />

        <FilterDropdown
          label={t('department')}
          value={departmentFilter}
          onChange={setDepartmentFilter}
          options={[
            { value: 'all', label: t('allDepartments') },
            ...departments.map((department) => ({
              value: department,
              label: translateDepartmentFilterLabel(department, language),
            })),
            { value: NONE_VALUE, label: t('unassigned') },
          ]}
        />

        <FilterDropdown
          label={t('governorate')}
          value={governorateFilter}
          disabled={!governorates}
          onChange={(value) => {
            setHasManualGovernorateSelection(true)
            setGovernorateFilter(value)
            setAreaFilter('all')
          }}
          options={[
            { value: 'all', label: t('allEgypt') },
            ...[...(governorates?.features ?? [])]
              .sort((a, b) =>
                a.properties.name.localeCompare(b.properties.name),
              )
              .map((feature) => ({
                value: feature.properties.name,
                label: translateGovernorate(
                  feature.properties.name,
                  language,
                ),
              })),
          ]}
        />
        <FilterDropdown
          label={t('area')}
          value={areaFilter}
          disabled={!areas || !governorates}
          onChange={setAreaFilter}
          options={[
            { value: 'all', label: t('allAreas') },
            ...availableAreas.map(({ area, governorateName }) => {
              const englishName = area.properties.shapeName
              const normalizedName = normalizeAreaName(englishName)
              const normalizedGovernorate = normalizeGovernorateName(governorateName)

              const exactMatches = areaTranslations.filter(
                (item) =>
                  normalizeAreaName(item.englishName) === normalizedName &&
                  normalizeGovernorateName(item.governorateEnglish) ===
                    normalizedGovernorate,
              )

              // Fall back to the area name if governorate matching fails.
              const nameMatches = areaTranslations.filter(
                (item) =>
                  normalizeAreaName(item.englishName) === normalizedName,
              )

              const matches =
                exactMatches.length > 0 ? exactMatches : nameMatches

              if (matches.length === 0) {
                console.warn('[GISMap] Missing area translation', {
                  shapeID: area.properties.shapeID,
                  englishName,
                  detectedGovernorate: governorateName,
                })
              }

              // Preserve Arabic administrative qualifiers such as قسم and مركز.
              const arabicNames = [
                ...new Set(
                  matches
                    .map((item) => item.arabicName.trim())
                    .filter(Boolean),
                ),
              ]

              const displayName =
                arabicNames.length === 1
                  ? arabicNames[0]
                  : arabicNames.length > 1
                    ? [...arabicNames].sort(
                        (a, b) => a.length - b.length,
                      )[0]
                    : englishName
              const baseLabel = language === 'ar' ? displayName : englishName

              const label = baseLabel

              return {
                value: area.properties.shapeID,
                label,
              }
            }),
          ]}
        />
      </div>
      </div>

      {error && (
        <div className="gis-error" role="alert">
          <strong>{getTranslation(language, 'mapLoadError')}</strong>
          <p>{error}</p>
          <p>{getTranslation(language, 'mapLoadHelp')}</p>
        </div>
      )}

      {view === 'map' && (
      <>
      <div className="gis-map-surface">
      <div className="gis-map-frame">
        {loading && reports.length === 0 && !error ? (
          <div className="gis-loading">{language === 'ar' ? '\u062c\u0627\u0631\u064d \u062a\u062d\u0645\u064a\u0644 \u0628\u064a\u0627\u0646\u0627\u062a \u0627\u0644\u0628\u0644\u0627\u063a\u0627\u062a...' : 'Loading report data...'}</div>
        ) : (
         
	<MapContainer
  bounds={EGYPT_BOUNDS}
  zoomSnap={0.25}
  maxZoom={18}
  maxBounds={EGYPT_BOUNDS}
  maxBoundsViscosity={1}
  scrollWheelZoom
  className="gis-map"
>

           
<MapViewController
  governorates={governorates}
  governorateFilter={governorateFilter}
  hasManualGovernorateSelection={hasManualGovernorateSelection}
  areas={areas}
  areaFilter={areaFilter}
/>

<TileLayer
  attribution='&copy; OpenStreetMap contributors'
  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
/>


{/* Reports */}
{mappedReports.map((report) => {
  const isSelected = selected?.id === report.id
  const statusColor = STATUS_COLORS[report.status ?? ''] ?? '#64748b'
  const severityColor = SEVERITY_COLORS[report.severity ?? ''] ?? NO_SEVERITY_COLOR

  const pinIcon = L.divIcon({
    className: 'civicguard-pin-wrapper',
    html: `<div style="width:${isSelected ? 42 : 34}px;height:${isSelected ? 52 : 44}px;filter:drop-shadow(0 2px 3px rgba(0,0,0,.3))">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 42" width="100%" height="100%">
        <path d="M16 1.5 C8.1 1.5 2 7.6 2 15 C2 25 16 40 16 40 S30 25 30 15 C30 7.6 23.9 1.5 16 1.5Z" fill="${severityColor}" stroke="${statusColor}" stroke-width="${isSelected ? 3.5 : 2.5}" stroke-linejoin="round"/>
                <circle cx="16" cy="15" r="${isSelected ? 6 : 5}" fill="#ffffff" stroke="${statusColor}" stroke-width="1.5"/>

      </svg>
    </div>`,
    iconSize: isSelected ? [42, 52] : [34, 44],
    iconAnchor: isSelected ? [21, 50] : [17, 42],
    popupAnchor: [0, isSelected ? -49 : -41],
  })

  return (
    <Marker
      key={report.id}
      position={[report.latitude!, report.longitude!]}
      icon={pinIcon}
      eventHandlers={{
        click: () => {
          selectReport(report)
        },
      }}
    >
      <Popup>
        <strong>{report.report_code || report.id}</strong>
        <br />
        {report.category ? translateCategoryFilterLabel(report.category, language) : t('uncategorized')}
        <br />
        {t('status')}: {report.status ? translateStatus(report.status, language) : t('unknown')}
        <br />
        {t('severity')}: {report.severity ? translateSeverity(report.severity, language) : t('notAnalyzed')}
        <br />
        <button
          type="button"
          onClick={() => {
            selectReport(report)
          }}
        >
          {getTranslation(language, 'viewDetails')}
        </button>
      </Popup>
    </Marker>
  )
})}
</MapContainer>

        )}
      </div>

      <div className="gis-legend-footer">
      <div className="gis-legend">
        <strong>{t('severity')}</strong>
        {SEVERITY_LEVELS.map((level) => (
          <span key={level} className="gis-legend-item">
            <i style={{ backgroundColor: SEVERITY_COLORS[level] }} />
            {translateSeverity(level, language)}
          </span>
        ))}
        <span className="gis-legend-item">
          <i style={{ backgroundColor: NO_SEVERITY_COLOR }} />
          {t('notAnalyzed')}
        </span>
      </div>

      <div className="gis-legend">
        <strong>{t('reportStatus')}</strong>
        {Object.entries(STATUS_COLORS).map(([status, color]) => (
          <span key={status} className="gis-legend-item">
            <i
              style={{
                backgroundColor: 'transparent',
                border: `3px solid ${color}`,
                boxSizing: 'border-box',
              }}
            />
            {translateStatus(status, language)}
          </span>
        ))}
      </div>
      </div>
      </div>

      {mappedReports.length === 0 && !loading && !error && (
        <p className="gis-notice">{t('noMatchingMapReports')}</p>
      )}

      </>
      )}

      {view === 'list' && (
        <div className="gis-table-wrap">
          {filteredReports.length === 0 ? (
            <p className="gis-notice">{t('noReportsMatch')}</p>
          ) : (
            <table className="gis-table">
              <thead>
                <tr>
                  <th>{t('reportCode')}</th>
                  <th>{t('category')}</th>
                  <th>{t('severity')}</th>
                  <th>{t('status')}</th>
                  <th>{t('department')}</th>
                  <th>{t('date')}</th>
                  {/* ACTIONS_COLUMN_ADDED */}
                  <th>{language === 'ar' ? '\u0627\u0644\u0625\u062c\u0631\u0627\u0621\u0627\u062a' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody>
                {filteredReports.map((report) => (
                  <tr
                    key={report.id}
                    className={selected?.id === report.id ? 'selected' : ''}
                    tabIndex={0}
                    onClick={() => {
                      selectReport(report)
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        selectReport(report)
                      }
                    }}
                  >
                    <td>{report.report_code || report.id}</td>
                    <td>
                      {report.category
                        ? translateCategoryFilterLabel(report.category, language)
                        : t('uncategorized')}
                    </td>
                    <td>
                      <span className="gis-sev">
                        <i
                          style={{
                            backgroundColor:
                              SEVERITY_COLORS[report.severity ?? ''] ??
                              NO_SEVERITY_COLOR,
                          }}
                        />
                        {report.severity
                          ? translateSeverity(report.severity, language)
                          : t('notAnalyzed')}
                      </span>
                    </td>
                    <td>
                      {report.status
                        ? translateStatus(report.status, language)
                        : t('unknown')}
                    </td>
                    <td>{report.department ? translateDepartmentFilterLabel(report.department, language) : t('unassigned')}</td>
                    <td>{formatDate(report.created_at, language)}</td>
                    <td>
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation()
                          selectReport(report)
                        }}
                      >
                        {getTranslation(language, 'viewDetails')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {selected && (
        <div
          className="gis-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              selectReport(null)
            }
          }}
        >
          <section
            className="gis-details gis-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="gis-modal-title"
            dir={language === 'ar' ? 'rtl' : 'ltr'}
          >
            <div className="gis-details-header">
              <div>
                <h3 id="gis-modal-title">
                  {getTranslation(language, 'reportDetails')}
                </h3>
                <p className="gis-modal-subtitle">
                  {getTranslation(language, 'reportDetailsSubtitle')}
                </p>
              </div>
              <button
                type="button"
                className="gis-close"
                aria-label={getTranslation(language, 'closeReportDetails')}
                onClick={() => selectReport(null)}
              >
                {String.fromCharCode(215)}
              </button>
            </div>

            <div className="gis-report-code">
              <span>{getTranslation(language, 'reportCode')}</span>
              <strong>{selected.report_code || selected.id}</strong>
            </div>

            <div className="gis-modal-grid">
              <div className="gis-info-card">
                <span className="gis-info-label">
                  {getTranslation(language, 'location')}
                </span>
                <strong>
                  {validCoordinates(selected)
                    ? governorates?.features.find((feature) =>
                        pointInGovernorate(
                          selected.longitude as number,
                          selected.latitude as number,
                          feature,
                        ),
                      )?.properties.name ||
                      getTranslation(language, 'locationUnavailable')
                    : getTranslation(language, 'locationUnavailable')}
                </strong>
              </div>

              <div className="gis-info-card">
                <span className="gis-info-label">
                  {getTranslation(language, 'description')}
                </span>
                <p>
                  {selected.description ||
                    getTranslation(language, 'noDescription')}
                </p>
              </div>

              <div className="gis-info-card">
                <span className="gis-info-label">
                  {getTranslation(language, 'aiImageDescription')}
                </span>
                <p>
                  {selected.image_description?.trim() ||
                    getTranslation(language, 'noAiImageDescription')}
                </p>
              </div>
            </div>

            <div className="gis-modal-meta">
              <div>
                <span>{getTranslation(language, 'category')}</span>
                <strong>
                  {selected.category
                    ? translateCategoryFilterLabel(selected.category, language)
                    : getTranslation(language, 'notSpecified')}
                </strong>
              </div>
              <div>
                <span>{getTranslation(language, 'status')}</span>
                <strong>
                  {selected.status
                    ? translateStatus(selected.status, language)
                    : getTranslation(language, 'unknown')}
                </strong>
              </div>
              <div>
                <span>{getTranslation(language, 'severity')}</span>
                <strong>
                  {selected.severity
                    ? translateSeverity(selected.severity, language)
                    : getTranslation(language, 'notAnalyzed')}
                </strong>
              </div>
              <div>
                <span>{getTranslation(language, 'department')}</span>
                <strong>
                  {selected.department
                    ? translateDepartmentFilterLabel(selected.department, language)
                    : getTranslation(language, 'unassigned')}
                </strong>
              </div>
              <div>
                <span>{getTranslation(language, 'created')}</span>
                <strong>
                  {new Date(selected.created_at).toLocaleDateString(
                    language === 'ar' ? 'ar-EG' : 'en-GB',
                    { timeZone: 'Africa/Cairo', year: 'numeric', month: 'long', day: 'numeric' }
                  )}
                </strong>
              </div>
              <div>
                <span>{getTranslation(language, 'time')}</span>
                <strong>
                  {new Date(selected.created_at).toLocaleTimeString(
                    language === 'ar' ? 'ar-EG' : 'en-GB',
                    { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', hour12: true }
                  )}
                </strong>
              </div>
            </div>

            <DuplicatesPanel
              key={selected.id}
              reportId={selected.id}
              reportStatus={selected.status}
              language={language}
              onOpenReport={openReportById}
              onMarkedDuplicate={handleMarkedDuplicate}
            />

            <div
              className="gis-edit-controls"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: '14px',
                marginTop: '20px',
                padding: '16px',
                border: '1px solid var(--border-color, #dbe2ea)',
                borderRadius: '12px',
              }}
            >
              <FilterDropdown
                label={
                  language === 'ar'
                    ? '\u062a\u063a\u064a\u064a\u0631 \u0627\u0644\u062d\u0627\u0644\u0629'
                    : 'Change status'
                }
                value={editStatus}
                disabled={savingChanges}
                onChange={(value) => {
                  setEditStatus(value)
                  setSaveError('')
                  setSaveSuccess(false)
                }}
                options={[
                  'submitted',
                  'ai_analyzed',
                  'assigned',
                  'under_review',
                  'in_progress',
                  'resolved',
                  'rejected',
                  'duplicate',
                  'invalid',
                  'escalated',
                  'manual_review_required',
                ].map((status) => ({
                  value: status,
                  label: translateStatus(status, language),
                }))}
              />

              <FilterDropdown
                label={getTranslation(language, 'department')}
                value={editDepartment}
                disabled={savingChanges || !isAdmin}
                onChange={(value) => {
                  setEditDepartment(value)
                  setSaveError('')
                  setSaveSuccess(false)
                }}
                options={[
                  {
                    value: '',
                    label: getTranslation(language, 'unassigned'),
                  },
                  ...[
                    ...KNOWN_DEPARTMENTS,
                    ...(selected.department &&
                    !KNOWN_DEPARTMENTS.includes(selected.department)
                      ? [selected.department]
                      : []),
                  ].map((department) => ({
                    value: department,
                    label: translateDepartment(department, language),
                  })),
                ]}
              />
            </div>
<button
              type="button"
              onClick={() => void viewImage(selected)}
              disabled={imageLoading}
              style={{
                padding: '7px 12px',
                borderRadius: '8px',
                cursor: imageLoading ? 'wait' : 'pointer',
                minHeight: '34px',
                marginTop: '12px',
                marginBottom: '0px',
              }}
            >
              {imageLoading
                ? getTranslation(language, 'loadingImage')
                : getTranslation(language, 'viewOriginalImage')}
            </button>



              <div style={{ gridColumn: '1 / -1', display: 'flex', flexDirection: 'column', flexWrap: 'nowrap', alignItems: 'stretch', gap: '10px', marginTop: '8px' }}>
                <button
                  type="button"
                  className="gis-image-button"
                  onClick={() => void saveReportChanges()}
                  disabled={savingChanges}
                  style={{
                    padding: '11px 20px',
                    borderRadius: '8px',
                    cursor: savingChanges ? 'wait' : 'pointer',
                    minHeight: '42px',
                    marginBottom: '6px',
                  }}
                >
                  {savingChanges
                    ? language === 'ar'
                      ? '\u062c\u0627\u0631\u064a \u0627\u0644\u062d\u0641\u0638...'
                      : 'Saving...'
                    : language === 'ar'
                      ? '\u062d\u0641\u0638 \u0627\u0644\u062a\u063a\u064a\u064a\u0631\u0627\u062a'
                      : 'Save changes'}
                </button>

                {saveError && (
                  <p role="alert" style={{ color: '#dc2626', marginTop: '10px' }}>
                    {language === 'ar'
                      ? '\u0641\u0634\u0644 \u0627\u0644\u062d\u0641\u0638: '
                      : 'Save failed: '}
                    {saveError}
                  </p>
                )}

                {saveSuccess && (
                  <p role="status" style={{ color: '#16a34a', marginTop: '10px' }}>
                    {language === 'ar'
                      ? '\u062a\u0645 \u062d\u0641\u0638 \u0627\u0644\u062a\u063a\u064a\u064a\u0631\u0627\u062a \u0628\u0646\u062c\u0627\u062d.'
                      : 'Changes saved successfully.'}
                  </p>
                )}
              </div>

            {imageError && (
              <p className="gis-error" role="alert">{imageError}</p>
            )}

          </section>
        </div>
      )}

      {imageUrl && selected && (
        <div
          className="gis-image-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={getTranslation(language, 'originalEvidence')}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setImageUrl('')
            }
          }}
        >
          <section className="gis-image-modal">
            <div className="gis-image-modal-header">
              <h3>
                {getTranslation(language, 'originalEvidence')}
              </h3>
              <button
                type="button"
                className="gis-close"
                aria-label={getTranslation(language, 'closeReportDetails')}
                onClick={() => setImageUrl('')}
              >
                {String.fromCharCode(215)}
              </button>
            </div>
            <img
              src={imageUrl}
              alt={`${getTranslation(language, 'originalEvidence')} ${selected.report_code || selected.id}`}
            />
            <p>{getTranslation(language, 'imageExpiry')}</p>
          </section>
        </div>
      )}
    </section>
  )
}

export default GISMap











