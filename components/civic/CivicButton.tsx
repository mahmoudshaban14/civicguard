import React, { type ReactNode } from 'react';
import {
  ActivityIndicator,
  Text,
  TouchableOpacity,
  View,
  type ViewStyle,
} from 'react-native';

import { useAppTheme } from '@/lib/ThemeContext';
import { FONTS, RADII, createShadow } from '@/lib/theme';

type ButtonVariant = 'primary' | 'navy' | 'gold' | 'secondary' | 'ghost' | 'danger';

interface CivicButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: ReactNode;
  loading?: boolean;
  disabled?: boolean;
  isRTL?: boolean;
  style?: ViewStyle;
  compact?: boolean;
}

export function CivicButton({
  label,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  isRTL = false,
  style,
  compact = false,
}: CivicButtonProps) {
  const { palette, isDark } = useAppTheme();
  const isDisabled = disabled || loading;

  const variantStyle = (() => {
    switch (variant) {
      case 'gold':
        return {
          bg: palette.gold,
          border: palette.gold,
          text: '#FFFFFF',
          shadow: createShadow('button', palette.gold),
        };
      case 'navy':
        return {
          bg: palette.navy,
          border: palette.navy,
          text: '#FFFFFF',
          shadow: createShadow('elevated', palette.navy),
        };
      case 'secondary':
        return {
          bg: palette.surface,
          border: palette.inputBorder,
          text: isDark ? palette.text : palette.heading,
          shadow: createShadow('card', palette.shadowColor),
        };
      case 'ghost':
        return {
          bg: 'transparent',
          border: 'transparent',
          text: palette.primary,
          shadow: {},
        };
      case 'danger':
        return {
          bg: palette.dangerSoft,
          border: palette.dangerSoftBorder,
          text: palette.dangerSoftText,
          shadow: {},
        };
      case 'primary':
      default:
        return {
          bg: palette.primary,
          border: palette.primary,
          text: '#FFFFFF',
          shadow: createShadow('button', palette.primary),
        };
    }
  })();

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.82}
      style={[
        {
          minHeight: compact ? 40 : 48,
          paddingHorizontal: compact ? 14 : 18,
          paddingVertical: compact ? 8 : 12,
          borderRadius: RADII.button,
          borderWidth: variant === 'ghost' ? 0 : 1,
          borderColor: variantStyle.border,
          backgroundColor: variantStyle.bg,
          flexDirection: isRTL ? 'row-reverse' : 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          opacity: isDisabled ? 0.58 : 1,
        },
        !isDisabled ? variantStyle.shadow : undefined,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={variantStyle.text} />
      ) : (
        <>
          {icon ? <View>{icon}</View> : null}
          <Text
            style={{
              color: variantStyle.text,
              fontSize: compact ? 13 : 14.5,
              fontFamily: FONTS.bold,
              textAlign: 'center',
            }}
            numberOfLines={1}
          >
            {label}
          </Text>
        </>
      )}
    </TouchableOpacity>
  );
}
