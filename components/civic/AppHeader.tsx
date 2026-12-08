import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ArrowLeft, ArrowRight } from 'lucide-react-native';

import { useLanguage } from '@/lib/LanguageContext';
import { useAppTheme } from '@/lib/ThemeContext';
import { goBackOrReplace } from '@/lib/navigation';
import { FONTS, RADII, createShadow } from '@/lib/theme';

export function AppHeader({
  title,
  eyebrow,
  action,
  back = false,
  showBack = false,
  right,
}: {
  title: string;
  eyebrow?: string;
  action?: ReactNode;
  /** Alias used by routed screens to request the back affordance. */
  back?: boolean;
  /** Alias used by routed screens to request the back affordance. */
  showBack?: boolean;
  /** Alias used by detail screens for a trailing header element. */
  right?: ReactNode;
}) {
  const { lang } = useLanguage();
  const { palette } = useAppTheme();
  const isRTL = lang === 'ar';
  const hasBack = back || showBack;
  const trailing = right ?? action;

  return (
    <View
      style={{
        marginBottom: 18,
        paddingTop: 10,
        flexDirection: isRTL ? 'row-reverse' : 'row',
        alignItems: 'center',
        gap: 12,
      }}
    >
      {hasBack ? (
        <Pressable
          accessibilityLabel={isRTL ? 'رجوع' : 'Go back'}
          onPress={() => goBackOrReplace('/(tabs)')}
          style={({ pressed }) => [
            {
              width: 40,
              height: 40,
              borderRadius: RADII.md,
              backgroundColor: palette.surface,
              borderWidth: 1,
              borderColor: palette.border,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: pressed ? 0.78 : 1,
            },
            createShadow('card', palette.shadowColor),
          ]}
        >
          {isRTL ? (
            <ArrowRight size={19} color={palette.heading} strokeWidth={2.1} />
          ) : (
            <ArrowLeft size={19} color={palette.heading} strokeWidth={2.1} />
          )}
        </Pressable>
      ) : null}

      <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
        {eyebrow ? (
          <Text
            style={{
              color: palette.primary,
              fontSize: 10.5,
              fontFamily: FONTS.extrabold,
              letterSpacing: isRTL ? 0 : 1.4,
              textTransform: isRTL ? 'none' : 'uppercase',
              marginBottom: 3,
              textAlign: isRTL ? 'right' : 'left',
            }}
          >
            {eyebrow}
          </Text>
        ) : null}

        <Text
          style={{
            color: palette.heading,
            fontSize: 22,
            fontFamily: FONTS.extrabold,
            letterSpacing: isRTL ? 0 : -0.5,
            lineHeight: 28,
            textAlign: isRTL ? 'right' : 'left',
          }}
        >
          {title}
        </Text>
      </View>

      {trailing ? <View>{trailing}</View> : null}
    </View>
  );
}
