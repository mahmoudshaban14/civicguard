import React, { type ReactNode } from 'react';
import { Text, View, type ViewStyle } from 'react-native';

import { LinearGradient } from '@/components/ui/primitives/LinearGradient';
import { useAppTheme } from '@/lib/ThemeContext';
import { BRAND, FONTS, RADII, createShadow } from '@/lib/theme';

interface CivicHeroBannerProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  children?: ReactNode;
  variant?: 'hero' | 'command' | 'danger';
  isRTL?: boolean;
  style?: ViewStyle;
}

/**
 * Matches `.welcome` and `.wo-page-header` / `.settings-page-header` from admin-dashboard/src/App.css.
 */
export function CivicHeroBanner({
  eyebrow,
  title,
  subtitle,
  icon,
  children,
  variant = 'hero',
  isRTL = false,
  style,
}: CivicHeroBannerProps) {
  const { palette } = useAppTheme();

  const colors: [string, string] =
    variant === 'danger'
      ? ['#B42318', '#D9534F']
      : variant === 'command'
        ? [palette.commandGradient[0], palette.commandGradient[1]]
        : [palette.heroGradient[0], palette.heroGradient[1]];

  const textAlign = isRTL ? 'right' : 'left';

  return (
    <LinearGradient
      colors={colors}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        {
          borderRadius: RADII.hero,
          padding: 22,
          overflow: 'hidden',
          position: 'relative',
          borderBottomWidth: variant === 'command' ? 3 : 0,
          borderBottomColor: variant === 'command' ? BRAND.blueAccentBorder : 'transparent',
        },
        createShadow('elevated', palette.navy),
        style,
      ]}
    >
      {/* Concentric subtle rings matching `.welcome::after` */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: -70,
          right: isRTL ? undefined : -40,
          left: isRTL ? -40 : undefined,
          width: 210,
          height: 210,
          borderRadius: 105,
          borderWidth: 1,
          borderColor: 'rgba(255, 255, 255, 0.09)',
          backgroundColor: 'rgba(255, 255, 255, 0.03)',
        }}
      />
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: -40,
          right: isRTL ? undefined : -10,
          left: isRTL ? -10 : undefined,
          width: 150,
          height: 150,
          borderRadius: 75,
          borderWidth: 1,
          borderColor: 'rgba(255, 255, 255, 0.07)',
        }}
      />

      <View
        style={{
          flexDirection: isRTL ? 'row-reverse' : 'row',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 14,
        }}
      >
        <View style={{ flex: 1 }}>
          {eyebrow ? (
            <Text
              style={{
                color: variant === 'danger' ? '#FECACA' : BRAND.blueEyebrow,
                fontSize: 10.5,
                fontFamily: FONTS.extrabold,
                letterSpacing: isRTL ? 0 : 1.6,
                textTransform: isRTL ? 'none' : 'uppercase',
                textAlign,
                marginBottom: 8,
              }}
            >
              {eyebrow}
            </Text>
          ) : null}

          <Text
            style={{
              color: '#FFFFFF',
              fontSize: 21,
              fontFamily: FONTS.bold,
              letterSpacing: isRTL ? 0 : -0.4,
              lineHeight: 28,
              textAlign,
            }}
          >
            {title}
          </Text>

          {subtitle ? (
            <Text
              style={{
                color: '#D1DFEF',
                fontSize: 13,
                fontFamily: FONTS.regular,
                lineHeight: 20,
                marginTop: 8,
                textAlign,
              }}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>

        {icon ? (
          <View
            style={{
              width: 56,
              height: 56,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: 'rgba(255, 255, 255, 0.20)',
              backgroundColor: 'rgba(255, 255, 255, 0.11)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {icon}
          </View>
        ) : null}
      </View>

      {children ? <View style={{ marginTop: 18 }}>{children}</View> : null}
    </LinearGradient>
  );
}
