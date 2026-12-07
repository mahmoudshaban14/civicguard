import React from 'react';
import { Text, View } from 'react-native';

import { useAppTheme } from '@/lib/ThemeContext';
import { BRAND, FONTS, createShadow } from '@/lib/theme';

interface BrandMarkProps {
  size?: number;
  withWordmark?: boolean;
  subtitle?: string;
  onDark?: boolean;
  isRTL?: boolean;
}

/**
 * Official CivicGuard brand mark matching `.brand-icon` in admin-dashboard/src/App.css.
 */
export function BrandMark({
  size = 44,
  withWordmark = false,
  subtitle,
  onDark = false,
  isRTL = false,
}: BrandMarkProps) {
  const { palette } = useAppTheme();
  const radius = Math.round(size * 0.3);

  const badge = (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: BRAND.blue,
          alignItems: 'center',
          justifyContent: 'center',
        },
        createShadow('button', BRAND.blue),
      ]}
    >
      <Text
        style={{
          color: '#FFFFFF',
          fontSize: Math.round(size * 0.52),
          fontFamily: FONTS.extrabold,
          lineHeight: Math.round(size * 0.62),
        }}
      >
        C
      </Text>
    </View>
  );

  if (!withWordmark) return badge;

  return (
    <View
      style={{
        flexDirection: isRTL ? 'row-reverse' : 'row',
        alignItems: 'center',
        gap: 12,
      }}
    >
      {badge}
      <View style={{ alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
        <Text
          style={{
            color: onDark ? '#FFFFFF' : palette.heading,
            fontSize: 18,
            fontFamily: FONTS.extrabold,
            letterSpacing: -0.4,
          }}
        >
          CivicGuard
        </Text>
        {subtitle ? (
          <Text
            style={{
              color: onDark ? '#9EB2CD' : palette.textMuted,
              fontSize: 10,
              fontFamily: FONTS.bold,
              letterSpacing: isRTL ? 0 : 1.6,
              textTransform: isRTL ? 'none' : 'uppercase',
              marginTop: 2,
            }}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
