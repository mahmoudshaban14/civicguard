import { Platform, type TextStyle, type ViewStyle } from 'react-native';

/**
 * CivicGuard Egyptian Identity Design System
 *
 * Palette & Motifs:
 * - Royal Midnight Navy (#132944 / #0D1E33)
 * - Egyptian Papyrus Gold (#C69B3A / #D8B25E)
 * - Warm Papyrus Cream (#FAF7F0) & Crisp Card White (#FFFFFF)
 * - Warm Sandstone Border (#E8E0CF)
 * - Nile Teal (#1E7F6B)
 */

export const BRAND = {
  navy: '#132944',
  navyDeep: '#0D1E33',
  navyHeaderEnd: '#1B3A5E',
  navyHeroEnd: '#1E416B',
  navyActive: '#26476E',
  sidebarMuted: '#9EB2CD',

  gold: '#C69B3A',
  goldLight: '#D8B25E',
  goldDeep: '#A87F24',
  goldBorder: '#E5D29F',
  goldEyebrow: '#E8C97A',

  // Compatibility aliases kept for existing references
  blue: '#C69B3A',
  blueHover: '#A87F24',
  blueAccentBorder: '#C69B3A',
  blueIcon: '#D8B25E',
  blueEyebrow: '#E8C97A',

  teal: '#1E7F6B',
  tealBright: '#34B89D',

  warning: '#D97724',
  danger: '#C9443A',
  aiPurple: '#6D48C5',
  aiPurpleDeep: '#53359E',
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
  gold: string;
  goldSoft: string;
  goldSoftBorder: string;
  goldSoftText: string;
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
  navActiveBg: string;
  navActiveBorder: string;
  navActiveText: string;
  navInactive: string;
  shadowColor: string;
  heroGradient: readonly [string, string];
  commandGradient: readonly [string, string];
}

export const LIGHT_PALETTE: ThemePalette = {
  mode: 'light',
  background: '#FAF7F0',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  surfaceSubtle: '#F6F1E6',
  inputBg: '#FDFBF7',
  border: '#E8E0CF',
  borderSubtle: '#F0E9DA',
  inputBorder: '#DDD3BE',
  text: '#1E293B',
  heading: '#132944',
  textSecondary: '#5B6472',
  textMuted: '#858D99',
  textLabel: '#334155',
  primary: '#132944',
  primaryHover: '#1B3A5E',
  primarySoft: '#FBF5E6',
  primarySoftBorder: '#E5D29F',
  primarySoftText: '#8E6816',
  gold: '#C69B3A',
  goldSoft: '#FBF5E6',
  goldSoftBorder: '#E5D29F',
  goldSoftText: '#8E6816',
  navy: '#132944',
  teal: '#1E7F6B',
  tealSoft: '#E8F5F1',
  tealSoftBorder: '#B6DFD3',
  tealSoftText: '#156151',
  warning: '#D97724',
  warningSoft: '#FDF2E4',
  warningSoftBorder: '#F5D6B3',
  warningSoftText: '#B85D14',
  danger: '#C9443A',
  dangerSoft: '#FCECEB',
  dangerSoftBorder: '#F6C7C3',
  dangerSoftText: '#B43228',
  aiSoft: '#F2EEFC',
  aiSoftBorder: '#D8CCF5',
  aiSoftText: '#53359E',
  tabBarBg: '#FFFFFF',
  tabBarBorder: '#E8E0CF',
  navActiveBg: '#FBF5E6',
  navActiveBorder: '#E5D29F',
  navActiveText: '#132944',
  navInactive: '#858D99',
  shadowColor: '#132944',
  heroGradient: ['#132944', '#1E416B'],
  commandGradient: ['#0D1E33', '#132944'],
};

export const DARK_PALETTE: ThemePalette = {
  mode: 'dark',
  background: '#0B1524',
  surface: '#122136',
  surfaceElevated: '#182B45',
  surfaceSubtle: '#162840',
  inputBg: '#0E1B2D',
  border: '#273C59',
  borderSubtle: '#21344E',
  inputBorder: '#334C6E',
  text: '#F3EFE6',
  heading: '#FAF7F0',
  textSecondary: '#B8C2D0',
  textMuted: '#8D9BAE',
  textLabel: '#DCE3EC',
  primary: '#C69B3A',
  primaryHover: '#D8B25E',
  primarySoft: '#262015',
  primarySoftBorder: '#5C481E',
  primarySoftText: '#E2BD6B',
  gold: '#D4A94B',
  goldSoft: '#262015',
  goldSoftBorder: '#5C481E',
  goldSoftText: '#E2BD6B',
  navy: '#132944',
  teal: '#299D85',
  tealSoft: '#102F2A',
  tealSoftBorder: '#1D594E',
  tealSoftText: '#6EE7CE',
  warning: '#E58E3C',
  warningSoft: '#2D2012',
  warningSoftBorder: '#6B481F',
  warningSoftText: '#FDBA74',
  danger: '#D9534F',
  dangerSoft: '#32181B',
  dangerSoftBorder: '#7A282B',
  dangerSoftText: '#FCA5A5',
  aiSoft: '#211B3A',
  aiSoftBorder: '#4B3B85',
  aiSoftText: '#C4B5FD',
  tabBarBg: '#122136',
  tabBarBorder: '#273C59',
  navActiveBg: '#262015',
  navActiveBorder: '#5C481E',
  navActiveText: '#E2BD6B',
  navInactive: '#8D9BAE',
  shadowColor: '#000000',
  heroGradient: ['#0B1524', '#132944'],
  commandGradient: ['#09121F', '#122136'],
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
  shadowColor = '#132944',
): ViewStyle {
  if (elevation === 'none') return {};
  if (Platform.OS === 'web') {
    const webShadows = {
      card: '0 3px 12px rgba(19, 41, 68, 0.045)',
      elevated: '0 10px 26px rgba(19, 41, 68, 0.09)',
      auth: '0 24px 60px rgba(19, 41, 68, 0.11)',
      button: '0 4px 14px rgba(19, 41, 68, 0.22)',
    };
    return { boxShadow: webShadows[elevation] };
  }
  const nativeMap = {
    card: { shadowColor, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
    elevated: { shadowColor, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.1, shadowRadius: 16, elevation: 4 },
    auth: { shadowColor, shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.1, shadowRadius: 24, elevation: 6 },
    button: { shadowColor: '#132944', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.22, shadowRadius: 10, elevation: 4 },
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

export const STATUS_BADGE_MAP: Record<string, BadgeColors> = {
  Reported: {
    bg: '#EEF2FA',
    text: '#2B5B9E',
    border: '#D3DFF4',
    dot: '#3B71CA',
    bgDark: '#182C4A',
    textDark: '#9DC4FA',
    borderDark: '#2E4C7A',
  },
  Assigned: {
    bg: '#E8F4F8',
    text: '#0E6B8A',
    border: '#BEE3EE',
    dot: '#178CB0',
    bgDark: '#132F3D',
    textDark: '#7DD3FC',
    borderDark: '#1E4C63',
  },
  'In Progress': {
    bg: '#FBF3DC',
    text: '#9A6B16',
    border: '#EFE0B1',
    dot: '#C69B3A',
    bgDark: '#2B2212',
    textDark: '#E2BD6B',
    borderDark: '#5C481E',
  },
  Resolved: {
    bg: '#E8F5F1',
    text: '#156151',
    border: '#B6DFD3',
    dot: '#1E7F6B',
    bgDark: '#102F2A',
    textDark: '#6EE7CE',
    borderDark: '#1D594E',
  },
};

export const SEVERITY_BADGE_MAP: Record<string, BadgeColors> = {
  Critical: {
    bg: '#FCECEB',
    text: '#B43228',
    border: '#F6C7C3',
    dot: '#C9443A',
    bgDark: '#32181B',
    textDark: '#FCA5A5',
    borderDark: '#7A282B',
  },
  High: {
    bg: '#FDF2E4',
    text: '#B85D14',
    border: '#F5D6B3',
    dot: '#D97724',
    bgDark: '#2D2012',
    textDark: '#FDBA74',
    borderDark: '#6B481F',
  },
  Medium: {
    bg: '#FBF5DC',
    text: '#946E14',
    border: '#EDE0AA',
    dot: '#C69B3A',
    bgDark: '#2B2212',
    textDark: '#E2BD6B',
    borderDark: '#5C481E',
  },
  Low: {
    bg: '#E8F5F1',
    text: '#156151',
    border: '#B6DFD3',
    dot: '#1E7F6B',
    bgDark: '#102F2A',
    textDark: '#6EE7CE',
    borderDark: '#1D594E',
  },
  'Requires Review': {
    bg: '#F3EFE6',
    text: '#6E6656',
    border: '#DDD3BE',
    dot: '#858D99',
    bgDark: '#1C283B',
    textDark: '#B8C2D0',
    borderDark: '#334C6E',
  },
};
