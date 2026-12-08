import React, { type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Globe } from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';

import { SafeAreaView } from '@/components/ui/primitives/SafeAreaView';
import { LotusDivider } from '@/components/civic/BrandMark';
import { useAppTheme } from '@/lib/ThemeContext';
import { BRAND, FONTS, RADII, createShadow } from '@/lib/theme';

interface AuthShellProps {
  title: string;
  subtitle: string;
  lang: 'ar' | 'en';
  onToggleLanguage: () => void;
  children: ReactNode;
  maxWidth?: number;
  footerText?: string;
}

function CGLogoMark({ size = 56, isDark = false }: { size?: number; isDark?: boolean }) {
  // In dark mode, brighten the navy C so it stands out cleanly against the dark navy card
  const navyC = isDark ? '#93C5FD' : '#0F2544';
  const blueG = '#186CB5';
  const cyanAccent = '#2CA6EB';

  return (
    <Svg width={size * 1.25} height={size} viewBox="0 0 150 120" fill="none">
      {/* Left interlocking 'C' */}
      <Path
        d="M 67 27 A 34 34 0 1 0 83 78"
        stroke={navyC}
        strokeWidth={14}
        strokeLinecap="butt"
      />
      {/* White/card gap cutout effect via layered strokes for interlocking G */}
      <Path
        d="M 88 26 A 34 34 0 1 0 120 64 H 86"
        stroke={blueG}
        strokeWidth={14}
        strokeLinecap="butt"
      />
      {/* Top-right sky-blue segment of 'G' */}
      <Path
        d="M 88 26 A 34 34 0 0 1 113 37"
        stroke={cyanAccent}
        strokeWidth={14}
        strokeLinecap="butt"
      />
    </Svg>
  );
}

/**
 * Auth shell styled with Warm Papyrus Cream, Royal Navy, and Egyptian Gold Lotus.
 */
export function AuthShell({
  title,
  subtitle,
  lang,
  onToggleLanguage,
  children,
  maxWidth = 440,
  footerText,
}: AuthShellProps) {
  const { palette, isDark } = useAppTheme();
  const isRTL = lang === 'ar';
  const textAlign = isRTL ? 'right' : 'left';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }} edges={['top', 'bottom']}>
      {/* Subtle warm gold & navy ambient glows */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: -80,
          left: -70,
          width: 260,
          height: 260,
          borderRadius: 130,
          backgroundColor: isDark ? 'rgba(198, 155, 58, 0.12)' : 'rgba(198, 155, 58, 0.14)',
        }}
      />
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          bottom: -90,
          right: -70,
          width: 240,
          height: 240,
          borderRadius: 120,
          backgroundColor: isDark ? 'rgba(30, 127, 107, 0.10)' : 'rgba(19, 41, 68, 0.07)',
        }}
      />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: 'center',
            alignItems: 'center',
            paddingHorizontal: 20,
            paddingVertical: 28,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={{ width: '100%', maxWidth, alignSelf: 'center' }}>
            {/* Top Utility Row: Portal Label + Language Toggle */}
            <View
              style={{
                marginBottom: 14,
                flexDirection: isRTL ? 'row-reverse' : 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <Text
                style={{
                  fontSize: 11,
                  fontFamily: FONTS.extrabold,
                  letterSpacing: isRTL ? 0 : 1.4,
                  color: BRAND.goldDeep,
                  textTransform: isRTL ? 'none' : 'uppercase',
                }}
              >
                {isRTL ? 'بوابة المواطن الرسمية' : 'CIVICGUARD CITIZEN PORTAL'}
              </Text>

              <TouchableOpacity
                onPress={onToggleLanguage}
                activeOpacity={0.8}
                style={[
                  {
                    backgroundColor: palette.surface,
                    paddingVertical: 7,
                    paddingHorizontal: 13,
                    borderRadius: RADII.pill,
                    borderWidth: 1,
                    borderColor: palette.border,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                  },
                  createShadow('card', palette.shadowColor),
                ]}
              >
                <Globe size={14} color={BRAND.gold} />
                <Text
                  style={{
                    color: palette.heading,
                    fontFamily: FONTS.bold,
                    fontSize: 12.5,
                  }}
                >
                  {lang === 'ar' ? 'English' : 'عربي'}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Auth Card */}
            <View
              style={[
                {
                  backgroundColor: palette.surface,
                  borderRadius: RADII.modal,
                  padding: 26,
                  borderWidth: 1,
                  borderColor: palette.border,
                  borderTopWidth: 3,
                  borderTopColor: BRAND.gold,
                },
                createShadow('auth', palette.shadowColor),
              ]}
            >
              <View style={{ alignItems: isRTL ? 'flex-end' : 'flex-start', marginBottom: 14 }}>
                <CGLogoMark size={52} isDark={isDark} />
              </View>

              <Text
                style={{
                  fontSize: 25,
                  fontFamily: FONTS.extrabold,
                  color: palette.heading,
                  letterSpacing: isRTL ? 0 : -0.6,
                  textAlign,
                  marginBottom: 6,
                }}
              >
                {title}
              </Text>
              <Text
                style={{
                  fontSize: 13.5,
                  fontFamily: FONTS.regular,
                  color: palette.textSecondary,
                  lineHeight: 21,
                  textAlign,
                  marginBottom: 22,
                }}
              >
                {subtitle}
              </Text>

              {children}

              <View style={{ marginTop: 18 }}>
                <LotusDivider color={BRAND.gold} />
                <Text
                  style={{
                    marginTop: 6,
                    color: palette.textMuted,
                    fontSize: 11,
                    fontFamily: FONTS.medium,
                    textAlign: 'center',
                  }}
                >
                  {footerText ??
                    (isRTL
                      ? 'منظومة CivicGuard لإدارة البلاغات والخدمات البلدية'
                      : 'CivicGuard Municipal Reporting & Citizen Services')}
                </Text>
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}