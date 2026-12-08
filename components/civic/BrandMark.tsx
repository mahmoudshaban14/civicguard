import React from 'react';
import { Text, View } from 'react-native';

import { Path, Svg } from '@/components/ui/primitives/Svg';
import { useAppTheme } from '@/lib/ThemeContext';
import { BRAND, FONTS } from '@/lib/theme';

interface BrandMarkProps {
  size?: number;
  withWordmark?: boolean;
  subtitle?: string;
  onDark?: boolean;
  isRTL?: boolean;
}

/**
 * Interlocking CG logo mark (Navy/Sky-Blue C + Blue/Cyan G).
 */
export function CGLogoSvg({
  size = 44,
  isDark = false,
}: {
  size?: number;
  isDark?: boolean;
}) {
  const cColor = isDark ? '#93C5FD' : '#0F2544';
  const gMainColor = '#186CB5';
  const gAccentColor = '#2CA6EB';

  return (
    <Svg width={Math.round(size * 1.25)} height={size} viewBox="0 0 150 120" fill="none">
      {/* Left interlocking 'C' */}
      <Path
        d="M 67 27 A 34 34 0 1 0 83 78"
        stroke={cColor}
        strokeWidth={14}
        strokeLinecap="butt"
      />
      {/* Right interlocking 'G' */}
      <Path
        d="M 88 26 A 34 34 0 1 0 120 64 H 86"
        stroke={gMainColor}
        strokeWidth={14}
        strokeLinecap="butt"
      />
      {/* Top-right sky-blue segment of 'G' */}
      <Path
        d="M 88 26 A 34 34 0 0 1 113 37"
        stroke={gAccentColor}
        strokeWidth={14}
        strokeLinecap="butt"
      />
    </Svg>
  );
}

/**
 * Vector Egyptian Lotus mark matching the gold lotus emblem in the CivicGuard theme.
 */
export function LotusSvg({
  width = 30,
  height = 22,
  color = BRAND.gold,
}: {
  width?: number;
  height?: number;
  color?: string;
}) {
  return (
    <Svg width={width} height={height} viewBox="0 0 120 76" fill="none">
      {/* Center petal */}
      <Path
        d="M60 6C53 19 52 34 60 46C68 34 67 19 60 6Z"
        stroke={color}
        strokeWidth={3.2}
        strokeLinejoin="round"
      />
      <Path d="M60 15V42" stroke={color} strokeWidth={2.2} strokeLinecap="round" />
      {/* Inner left & right petals */}
      <Path
        d="M55 44C44 37 39 25 41 14C49 18 55 28 57 42"
        stroke={color}
        strokeWidth={3}
        strokeLinejoin="round"
      />
      <Path
        d="M65 44C76 37 81 25 79 14C71 18 65 28 63 42"
        stroke={color}
        strokeWidth={3}
        strokeLinejoin="round"
      />
      {/* Outer left & right petals */}
      <Path
        d="M52 47C38 45 27 36 23 24C34 25 45 33 52 45"
        stroke={color}
        strokeWidth={2.8}
        strokeLinejoin="round"
      />
      <Path
        d="M68 47C82 45 93 36 97 24C86 25 75 33 68 45"
        stroke={color}
        strokeWidth={2.8}
        strokeLinejoin="round"
      />
      {/* Sweeping Nile wave curves */}
      <Path
        d="M4 54C22 61 38 56 50 49C56 46 64 46 70 49C82 56 98 61 116 54"
        stroke={color}
        strokeWidth={3}
        strokeLinecap="round"
      />
      <Path
        d="M16 62C31 65 44 60 54 53C58 50 62 50 66 53C76 60 89 65 104 62"
        stroke={color}
        strokeWidth={2.4}
        strokeLinecap="round"
      />
      {/* Horizontal diamond accent line */}
      <Path d="M22 69H54M66 69H98" stroke={color} strokeWidth={2.2} strokeLinecap="round" />
      <Path
        d="M60 63L65 69L60 75L55 69Z"
        stroke={color}
        strokeWidth={2.2}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/**
 * Horizontal gold lotus ornament for headers, auth footer, and dividers.
 */
export function LotusDivider({ color = BRAND.gold }: { color?: string }) {
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', marginVertical: 4 }}>
      <LotusSvg width={92} height={48} color={color} />
    </View>
  );
}

/**
 * Official CivicGuard interlocking CG brand mark (without boxed container).
 */
export function BrandMark({
  size = 44,
  withWordmark = false,
  subtitle,
  onDark = false,
  isRTL = false,
}: BrandMarkProps) {
  const { palette, isDark } = useAppTheme();

  const mark = (
    <View style={{ alignItems: 'center', justifyContent: 'center' }}>
      <CGLogoSvg size={size} isDark={onDark || isDark} />
    </View>
  );

  if (!withWordmark) return mark;

  return (
    <View
      style={{
        flexDirection: isRTL ? 'row-reverse' : 'row',
        alignItems: 'center',
        gap: 10,
      }}
    >
      {mark}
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
              color: onDark ? BRAND.goldEyebrow : palette.goldSoftText,
              fontSize: 10,
              fontFamily: FONTS.bold,
              letterSpacing: isRTL ? 0 : 1.3,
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