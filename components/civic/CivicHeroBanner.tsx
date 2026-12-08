import React, { type ReactNode } from 'react';
import { Image, Text, View, type ViewStyle } from 'react-native';

import { LinearGradient } from '@/components/ui/primitives/LinearGradient';
import { useAppTheme } from '@/lib/ThemeContext';
import { BRAND, FONTS, RADII, createShadow } from '@/lib/theme';

const PYRAMIDS_BANNER = require('@/assets/images/pyramids-banner.jpg');

interface CivicHeroBannerProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  children?: ReactNode;
  variant?: 'hero' | 'command' | 'danger';
  withPyramids?: boolean;
  isRTL?: boolean;
  style?: ViewStyle;
}

/**
 * Egyptian Royal Navy & Gold Hero Banner, optionally backed by the Giza Pyramids skyline.
 */
export function CivicHeroBanner({
  eyebrow,
  title,
  subtitle,
  icon,
  children,
  variant = 'hero',
  withPyramids = false,
  isRTL = false,
  style,
}: CivicHeroBannerProps) {
  const { palette } = useAppTheme();

  const colors: [string, string] =
    variant === 'danger'
      ? ['#9E2A22', '#C9443A']
      : withPyramids
        ? ['rgba(19, 41, 68, 0.88)', 'rgba(19, 41, 68, 0.72)']
        : variant === 'command'
          ? [palette.commandGradient[0], palette.commandGradient[1]]
          : [palette.heroGradient[0], palette.heroGradient[1]];

  const textAlign = isRTL ? 'right' : 'left';

  return (
    <View
      style={[
        {
          borderRadius: RADII.hero,
          overflow: 'hidden',
          position: 'relative',
          borderWidth: 1,
          borderColor: variant === 'danger' ? '#F6C7C3' : BRAND.gold,
          backgroundColor: BRAND.navyDeep,
        },
        createShadow('elevated', palette.navy),
        style,
      ]}
    >
      {withPyramids ? (
        <Image
          source={PYRAMIDS_BANNER}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            width: '100%',
            height: '100%',
          }}
          resizeMode="cover"
        />
      ) : null}

      <LinearGradient
        colors={colors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          padding: 22,
          position: 'relative',
          borderBottomWidth: variant === 'command' ? 3 : 0,
          borderBottomColor: variant === 'command' ? BRAND.gold : 'transparent',
        }}
      >
        {/* Subtle gold concentric rings */}
        {!withPyramids ? (
          <>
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
                borderColor: 'rgba(198, 155, 58, 0.22)',
                backgroundColor: 'rgba(198, 155, 58, 0.04)',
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
                borderColor: 'rgba(255, 255, 255, 0.08)',
              }}
            />
          </>
        ) : null}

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
              <View
                style={{
                  alignSelf: isRTL ? 'flex-end' : 'flex-start',
                  backgroundColor: 'rgba(198, 155, 58, 0.18)',
                  borderWidth: 1,
                  borderColor: 'rgba(232, 201, 122, 0.45)',
                  borderRadius: RADII.pill,
                  paddingHorizontal: 10,
                  paddingVertical: 3,
                  marginBottom: 9,
                }}
              >
                <Text
                  style={{
                    color: variant === 'danger' ? '#FECACA' : BRAND.goldEyebrow,
                    fontSize: 10,
                    fontFamily: FONTS.extrabold,
                    letterSpacing: isRTL ? 0 : 1.3,
                    textTransform: isRTL ? 'none' : 'uppercase',
                    textAlign,
                  }}
                >
                  {eyebrow}
                </Text>
              </View>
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
                  color: '#E6DEC8',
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
                width: 54,
                height: 54,
                borderRadius: 15,
                borderWidth: 1,
                borderColor: 'rgba(232, 201, 122, 0.45)',
                backgroundColor: 'rgba(19, 41, 68, 0.55)',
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
    </View>
  );
}
