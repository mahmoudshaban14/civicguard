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

import { SafeAreaView } from '@/components/ui/primitives/SafeAreaView';
import { BrandMark } from '@/components/civic/BrandMark';
import { useAppTheme } from '@/lib/ThemeContext';
import { FONTS, RADII, createShadow } from '@/lib/theme';

interface AuthShellProps {
  title: string;
  subtitle: string;
  lang: 'ar' | 'en';
  onToggleLanguage: () => void;
  children: ReactNode;
  maxWidth?: number;
  footerText?: string;
}

/**
 * Matches `.auth-page` and `.auth-card` from admin-dashboard/src/App.css.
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
      {/* Subtle ambient background accents matching .auth-page radial gradients */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: -80,
          left: -70,
          width: 260,
          height: 260,
          borderRadius: 130,
          backgroundColor: isDark ? 'rgba(52, 120, 246, 0.12)' : 'rgba(220, 233, 255, 0.75)',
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
          backgroundColor: isDark ? 'rgba(32, 168, 137, 0.10)' : 'rgba(217, 245, 237, 0.7)',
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
            {/* Top Utility Row: Language Toggle */}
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
                  color: palette.primary,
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
                <Globe size={14} color={palette.primary} />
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
                },
                createShadow('auth', palette.shadowColor),
              ]}
            >
              <View style={{ alignItems: isRTL ? 'flex-end' : 'flex-start', marginBottom: 18 }}>
                <BrandMark size={44} />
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

              <Text
                style={{
                  marginTop: 20,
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
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
