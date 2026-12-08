import React, { useEffect, useState, type ReactNode } from 'react';
import {
  Platform,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { Eye, EyeOff } from 'lucide-react-native';

import { useAppTheme } from '@/lib/ThemeContext';
import { FONTS, RADII } from '@/lib/theme';

interface CivicInputProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  error?: string;
  helper?: string;
  isRTL?: boolean;
  /** Keep input text alignment LTR for emails, phone numbers, IDs, OTPs */
  forceLtrInput?: boolean;
  passwordToggle?: boolean;
  leadingIcon?: ReactNode;
  containerStyle?: ViewStyle;
  inputStyle?: TextInputProps['style'];
}

export function CivicInput({
  label,
  error,
  helper,
  isRTL = false,
  forceLtrInput = false,
  passwordToggle = false,
  leadingIcon,
  containerStyle,
  inputStyle,
  secureTextEntry,
  editable = true,
  ...rest
}: CivicInputProps) {
  const { palette } = useAppTheme();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(Boolean(secureTextEntry));

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;

    const styleId = 'civic-input-autofill-style';
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }

    styleEl.textContent = `
      input:-webkit-autofill,
      input:-webkit-autofill:hover,
      input:-webkit-autofill:focus,
      input:-webkit-autofill:active {
        -webkit-box-shadow: 0 0 0 1000px ${palette.inputBg} inset !important;
        -webkit-text-fill-color: ${palette.text} !important;
        caret-color: ${palette.text} !important;
        transition: background-color 5000s ease-in-out 0s !important;
      }
    `;
  }, [palette.inputBg, palette.text]);

  const effectiveSecure = passwordToggle ? hidden : secureTextEntry;
  const labelAlign = isRTL ? 'right' : 'left';
  const textAlign = forceLtrInput ? 'left' : isRTL ? 'right' : 'left';

  const borderColor = error
    ? palette.danger
    : focused
      ? palette.primary
      : palette.inputBorder;

  return (
    <View style={[{ marginBottom: 14 }, containerStyle]}>
      {label ? (
        <Text
          style={{
            fontSize: 13,
            fontFamily: FONTS.semibold,
            color: palette.textLabel,
            marginBottom: 7,
            textAlign: labelAlign,
          }}
        >
          {label}
        </Text>
      ) : null}

      <View
        style={{
          flexDirection: isRTL && !forceLtrInput ? 'row-reverse' : 'row',
          alignItems: 'center',
          minHeight: 48,
          borderRadius: RADII.input,
          borderWidth: focused || error ? 1.5 : 1,
          borderColor,
          backgroundColor: editable ? palette.inputBg : palette.surfaceSubtle,
          paddingHorizontal: 14,
          gap: 10,
        }}
      >
        {leadingIcon ? <View>{leadingIcon}</View> : null}

        <TextInput
          {...rest}
          editable={editable}
          secureTextEntry={effectiveSecure}
          placeholderTextColor={palette.textMuted}
          onFocus={(e) => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          style={[
            {
              flex: 1,
              paddingVertical: 11,
              fontSize: 14.5,
              fontFamily: FONTS.medium,
              backgroundColor: 'transparent',
              color: editable ? palette.text : palette.textMuted,
              textAlign,
              writingDirection: forceLtrInput ? 'ltr' : isRTL ? 'rtl' : 'ltr',
            },
            Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null,
            inputStyle,
          ]}
        />

        {passwordToggle ? (
          <TouchableOpacity
            onPress={() => setHidden((prev) => !prev)}
            activeOpacity={0.7}
            hitSlop={8}
            style={{ padding: 4 }}
          >
            {hidden ? (
              <Eye size={19} color={palette.textMuted} />
            ) : (
              <EyeOff size={19} color={palette.textMuted} />
            )}
          </TouchableOpacity>
        ) : null}
      </View>

      {error ? (
        <Text
          style={{
            marginTop: 5,
            fontSize: 12,
            fontFamily: FONTS.semibold,
            color: palette.dangerSoftText,
            textAlign: labelAlign,
          }}
        >
          {error}
        </Text>
      ) : helper ? (
        <Text
          style={{
            marginTop: 5,
            fontSize: 11.5,
            fontFamily: FONTS.regular,
            color: palette.textMuted,
            textAlign: labelAlign,
          }}
        >
          {helper}
        </Text>
      ) : null}
    </View>
  );
}