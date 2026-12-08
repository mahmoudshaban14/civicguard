import { Text, View } from 'react-native';

import { useLanguage } from '@/lib/LanguageContext';
import { useAppTheme } from '@/lib/ThemeContext';
import type { ReportStatus, Severity } from '@/lib/civicguard-data';
import { localizeSeverity, localizeStatus } from '@/lib/rtl';
import { FONTS, RADII, SEVERITY_BADGE_MAP, STATUS_BADGE_MAP } from '@/lib/theme';

export function StatusBadge(
  props: { value: ReportStatus; type?: 'status' } | { value: Severity; type: 'severity' },
) {
  const { lang } = useLanguage();
  const { isDark } = useAppTheme();
  const isSeverity = props.type === 'severity';

  const token = isSeverity
    ? SEVERITY_BADGE_MAP[props.value] ?? SEVERITY_BADGE_MAP['Requires Review']
    : STATUS_BADGE_MAP[props.value] ?? STATUS_BADGE_MAP.Reported;

  const label = isSeverity
    ? localizeSeverity(props.value, lang)
    : localizeStatus(props.value, lang);

  return (
    <View
      style={{
        alignSelf: 'flex-start',
        flexDirection: lang === 'ar' ? 'row-reverse' : 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: RADII.pill,
        borderWidth: 1,
        backgroundColor: isDark ? token.bgDark : token.bg,
        borderColor: isDark ? token.borderDark : token.border,
      }}
    >
      <View
        style={{
          width: 6,
          height: 6,
          borderRadius: 3,
          backgroundColor: token.dot,
        }}
      />
      <Text
        style={{
          fontSize: 11,
          fontFamily: FONTS.bold,
          color: isDark ? token.textDark : token.text,
        }}
      >
        {label}
      </Text>
    </View>
  );
}
