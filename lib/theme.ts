import { Platform, type TextStyle, type ViewStyle } from 'react-native';

/**
 * CivicGuard Mobile Design System
 *
 * Extracted exclusively from the official CivicGuard Admin Dashboard
 * (admin-dashboard/src/App.css, Settings.css, WorkOrders.css, index.css).
 *
 * Brand Identity:
 * - Navy (#17375F) + Command Gradient (#10243D -> #183957 / #17375F -> #28578C)
 * - Action Blue (#3478F6, hover #2366DF)
 * - Civic Teal (#20A889)
 * - Light canvas (#F5F7FB) / Crisp white cards (#FFFFFF) / Hairline border (#E8EDF4)
 * - Dark canvas (#0B1220) / Slate-navy cards (#111C2E) / Border (#29384D)
 */

export const BRAND = {
  navy: '#17375F',
  navyDeep: '#10243D',
  navyHeaderEnd: '#183957',
  navyHeroEnd: '#28578C',
  navyActive: '#2C4770',
  navyDarkSidebarStart: '#0B1D33',
  navyDarkSidebarEnd: '#102B49',

  blue: '#3478F6',
  blueHover: '#2366DF',
  blueAccentBorder: '#3282D8',
  blueIcon: '#60A5FA',
  blueEyebrow: '#A8CBFF',

  teal: '#20A889',
  tealBright: '#45D6A2',

  warning: '#F3A847',
  danger: '#D9534F',
  aiPurple: '#7C3AED',
  aiPurpleDeep: '#5B3FC2',
} as const;

export interface ThemePalette {
  mode: 'light' | 'dark';
  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceSubtle: string;
  inputBg: string;
  border: string;
  borderSubtle: string;
  inputBorder: string;
  text: string;
  heading: string;
  textSecondary: string;
  textMuted: string;
  textLabel: string;
  primary: string;
  primaryHover: string;
  primarySoft: string;
  primarySoftBorder: string;
  primarySoftText: string;
  navy: string;
  teal: string;
  tealSoft: string;
  tealSoftBorder: string;
  tealSoftText: string;
  warning: string;
  warningSoft: string;
  warningSoftBorder: string;
  warningSoftText: string;
  danger: string;
  dangerSoft: string;
  dangerSoftBorder: string;
  dangerSoftText: string;
  aiSoft: string;
  aiSoftBorder: string;
  aiSoftText: string;
  tabBarBg: string;
  tabBarBorder: string;
  shadowColor: string;
  heroGradient: readonly [string, string];
  commandGradient: readonly [string, string];
}

export const LIGHT_PALETTE: ThemePalette = {
  mode: 'light',
  background: '#F5F7FB',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  surfaceSubtle: '#F8FAFD',
  inputBg: '#FBFCFE',
  border: '#E8EDF4',
  borderSubtle: '#EDF1F6',
  inputBorder: '#DCE3ED',
  text: '#182230',
  heading: '#17375F',
  textSecondary: '#526078',
  textMuted: '#8490A3',
  textLabel: '#35445A',
  primary: '#3478F6',
  primaryHover: '#2366DF',
  primarySoft: '#EAF2FF',
  primarySoftBorder: '#BFDBFE',
  primarySoftText: '#2867D7',
  navy: '#17375F',
  teal: '#20A889',
  tealSoft: '#E8F8F0',
  tealSoftBorder: '#BFE6CC',
  tealSoftText: '#1D7D4C',
  warning: '#F3A847',
  warningSoft: '#FFF3E0',
  warningSoftBorder: '#F4D8A8',
  warningSoftText: '#C06800',
  danger: '#D9534F',
  dangerSoft: '#FFF1F2',
  dangerSoftBorder: '#FECACA',
  dangerSoftText: '#B42318',
  aiSoft: '#F0ECFF',
  aiSoftBorder: '#D4C8FF',
  aiSoftText: '#5B3FC2',
  tabBarBg: '#FFFFFF',
  tabBarBorder: '#E8EDF4',
  shadowColor: '#182C4B',
  heroGradient: ['#17375F', '#28578C'],
  commandGradient: ['#10243D', '#183957'],
};

export const DARK_PALETTE: ThemePalette = {
  mode: 'dark',
  background: '#0B1220',
  surface: '#111C2E',
  surfaceElevated: '#17263B',
  surfaceSubtle: '#17263B',
  inputBg: '#0D1829',
  border: '#29384D',
  borderSubtle: '#29384D',
  inputBorder: '#34465E',
  text: '#E5EDF7',
  heading: '#F1F5FB',
  textSecondary: '#A8B7CA',
  textMuted: '#9AABC0',
  textLabel: '#D2DDEC',
  primary: '#3478F6',
  primaryHover: '#5795FF',
  primarySoft: '#18365B',
  primarySoftBorder: '#315B8B',
  primarySoftText: '#9DC7FF',
  navy: '#17375F',
  teal: '#20A889',
  tealSoft: '#11332B',
  tealSoftBorder: '#1F5C4D',
  tealSoftText: '#5EEAD4',
  warning: '#F3A847',
  warningSoft: '#2E2212',
  warningSoftBorder: '#6B4B1F',
  warningSoftText: '#FCD34D',
  danger: '#D9534F',
  dangerSoft: '#32181E',
  dangerSoftBorder: '#7F1D1D',
  dangerSoftText: '#FCA5A5',
  aiSoft: '#221B3D',
  aiSoftBorder: '#4C3B8B',
  aiSoftText: '#C4B5FD',
  tabBarBg: '#111C2E',
  tabBarBorder: '#29384D',
  shadowColor: '#000000',
  heroGradient: ['#0B1D33', '#17375F'],
  commandGradient: ['#0B1D33', '#102B49'],
};

export const FONTS = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  extrabold: 'Inter_800ExtraBold',
} as const;

export const RADII = {
  xs: 7,
  sm: 8,
  input: 10,
  button: 10,
  md: 12,
  lg: 15,
  card: 16,
  hero: 18,
  pill: 20,
  modal: 24,
  full: 999,
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
} as const;

export const TYPE_SCALE: Record<string, TextStyle> = {
  pageTitle: {
    fontSize: 26,
    fontFamily: FONTS.extrabold,
    letterSpacing: -0.6,
    lineHeight: 32,
  },
  sectionTitle: {
    fontSize: 17,
    fontFamily: FONTS.extrabold,
    letterSpacing: -0.3,
    lineHeight: 23,
  },
  cardTitle: {
    fontSize: 15,
    fontFamily: FONTS.bold,
    lineHeight: 21,
  },
  eyebrow: {
    fontSize: 10.5,
    fontFamily: FONTS.extrabold,
    letterSpacing: 1.6,
    textTransform: 'uppercase',
  },
  label: {
    fontSize: 13,
    fontFamily: FONTS.semibold,
    lineHeight: 18,
  },
  body: {
    fontSize: 14,
    fontFamily: FONTS.regular,
    lineHeight: 21,
  },
  caption: {
    fontSize: 12,
    fontFamily: FONTS.medium,
    lineHeight: 17,
  },
  micro: {
    fontSize: 10.5,
    fontFamily: FONTS.bold,
    lineHeight: 14,
  },
};

export function createShadow(
  elevation: 'none' | 'card' | 'elevated' | 'auth' | 'button',
  shadowColor = '#182C4B',
): ViewStyle {
  if (elevation === 'none') return {};
  if (Platform.OS === 'web') {
    const webShadows = {
      card: '0 3px 12px rgba(30, 55, 90, 0.04)',
      elevated: '0 10px 25px rgba(30, 55, 90, 0.08)',
      auth: '0 24px 60px rgba(24, 44, 75, 0.10)',
      button: '0 4px 14px rgba(52, 120, 246, 0.25)',
    };
    return { boxShadow: webShadows[elevation] };
  }
  const nativeMap = {
    card: { shadowColor, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
    elevated: { shadowColor, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.1, shadowRadius: 16, elevation: 4 },
    auth: { shadowColor, shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.1, shadowRadius: 24, elevation: 6 },
    button: { shadowColor: '#3478F6', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.25, shadowRadius: 10, elevation: 4 },
  };
  return nativeMap[elevation];
}

export interface BadgeColors {
  bg: string;
  text: string;
  border: string;
  dot: string;
  bgDark: string;
  textDark: string;
  borderDark: string;
}

/**
 * Exact badge color mappings extracted from admin-dashboard/src/App.css (.status-badge.* & .severity-*)
 */
export const STATUS_BADGE_MAP: Record<string, BadgeColors> = {
  Reported: {
    bg: '#EEF2FB',
    text: '#3977E8',
    border: '#D7E3FC',
    dot: '#3478F6',
    bgDark: '#18365B',
    textDark: '#9DC7FF',
    borderDark: '#315B8B',
  },
  Assigned: {
    bg: '#E8F4FB',
    text: '#0369A1',
    border: '#BAE6FD',
    dot: '#0284C7',
    bgDark: '#13324A',
    textDark: '#7DD3FC',
    borderDark: '#1E4E70',
  },
  'In Progress': {
    bg: '#FFF8E0',
    text: '#9A6800',
    border: '#FDE68A',
    dot: '#F3A847',
    bgDark: '#2E2412',
    textDark: '#FCD34D',
    borderDark: '#6B4F1D',
  },
  Resolved: {
    bg: '#E8F8F0',
    text: '#1D7D4C',
    border: '#BFE6CC',
    dot: '#20A889',
    bgDark: '#11332B',
    textDark: '#5EEAD4',
    borderDark: '#1F5C4D',
  },
};

export const SEVERITY_BADGE_MAP: Record<string, BadgeColors> = {
  Critical: {
    bg: '#FDECEA',
    text: '#C0392B',
    border: '#FECACA',
    dot: '#D9534F',
    bgDark: '#32181E',
    textDark: '#FCA5A5',
    borderDark: '#7F1D1D',
  },
  High: {
    bg: '#FFF3E0',
    text: '#D46A00',
    border: '#FED7AA',
    dot: '#F3A847',
    bgDark: '#2E2012',
    textDark: '#FDBA74',
    borderDark: '#7C4A19',
  },
  Medium: {
    bg: '#FFFBE0',
    text: '#B08800',
    border: '#FDE68A',
    dot: '#EAB308',
    bgDark: '#2C2712',
    textDark: '#FDE047',
    borderDark: '#6B5C1B',
  },
  Low: {
    bg: '#E8F8F0',
    text: '#1D7D4C',
    border: '#BFE6CC',
    dot: '#20A889',
    bgDark: '#11332B',
    textDark: '#5EEAD4',
    borderDark: '#1F5C4D',
  },
  'Requires Review': {
    bg: '#F0F4F8',
    text: '#7A90A8',
    border: '#DCE3ED',
    dot: '#8490A3',
    bgDark: '#1E293B',
    textDark: '#9AABC0',
    borderDark: '#334155',
  },
};
