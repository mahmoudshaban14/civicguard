import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { ShieldCheck } from 'lucide-react-native';

import { AppHeader } from '@/components/civic/AppHeader';
import { Screen } from '@/components/civic/Screen';
import { StatusBadge } from '@/components/civic/StatusBadge';
import { useCivicGuard } from '@/lib/civicguard-store';
import { useLanguage } from '@/lib/LanguageContext';
import { useAppTheme } from '@/lib/ThemeContext';
import { localizeStatus } from '@/lib/rtl';
import { FONTS, RADII, createShadow } from '@/lib/theme';

export default function AuthorityScreen() {
  const { reports } = useCivicGuard();
  const { lang } = useLanguage();
  const { palette } = useAppTheme();
  const isRTL = lang === 'ar';

  const t = {
    ar: {
      title: 'عرض الجهة المختصة',
      eyebrow: 'الإدارة البلدية · العمليات الحية',
      banner: 'واجهة فرز ومتابعة تشغيلية لتوجيه البلاغات وتوزيعها على القطاعات المختصة.',
      location: 'الموقع',
      confidence: 'ثقة AI',
      status: 'الحالة',
      department: 'الجهة',
    },
    en: {
      title: 'Authority View',
      eyebrow: 'MUNICIPAL AUTHORITY · LIVE OPS',
      banner: 'Operational triage view for dispatch and incident assignment across municipal sectors.',
      location: 'Location',
      confidence: 'AI Confidence',
      status: 'Status',
      department: 'Department',
    },
  }[lang];

  return (
    <Screen>
      <AppHeader title={t.title} eyebrow={t.eyebrow} showBack />

      <View
        style={{
          backgroundColor: palette.primarySoft,
          borderColor: palette.primarySoftBorder,
          borderWidth: 1,
          borderRadius: RADII.md,
          padding: 14,
          marginBottom: 16,
          flexDirection: isRTL ? 'row-reverse' : 'row',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <ShieldCheck size={20} color={palette.primarySoftText} />
        <Text
          style={{
            flex: 1,
            color: palette.primarySoftText,
            fontSize: 13,
            fontFamily: FONTS.semibold,
            textAlign: isRTL ? 'right' : 'left',
            lineHeight: 19,
          }}
        >
          {t.banner}
        </Text>
      </View>

      <View style={{ gap: 12 }}>
        {reports.map((report) => (
          <Pressable
            key={report.id}
            onPress={() => router.push({ pathname: '/reports/[id]', params: { id: report.id } })}
            style={({ pressed }) => [
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
                borderWidth: 1,
                borderRadius: RADII.card,
                padding: 16,
                opacity: pressed ? 0.88 : 1,
              },
              createShadow('card', palette.shadowColor),
            ]}
          >
            <View
              style={{
                flexDirection: isRTL ? 'row-reverse' : 'row',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
                <Text style={{ color: palette.primary, fontSize: 11.5, fontFamily: FONTS.bold }}>
                  {report.id}
                </Text>
                <Text
                  style={{
                    marginTop: 3,
                    fontSize: 15.5,
                    fontFamily: FONTS.bold,
                    color: palette.heading,
                    textAlign: isRTL ? 'right' : 'left',
                  }}
                >
                  {report.category}
                </Text>
              </View>
              <StatusBadge value={report.severity} type="severity" />
            </View>

            <View
              style={{
                marginTop: 14,
                backgroundColor: palette.surfaceSubtle,
                borderRadius: RADII.input,
                borderWidth: 1,
                borderColor: palette.borderSubtle,
                padding: 12,
                gap: 10,
              }}
            >
              <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 10 }}>
                <Cell label={t.location} value={report.area} isRTL={isRTL} />
                <Cell label={t.confidence} value={`${report.confidence}%`} isRTL={isRTL} />
              </View>
              <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 10 }}>
                <Cell label={t.status} value={localizeStatus(report.status, lang)} isRTL={isRTL} />
                <Cell
                  label={t.department}
                  value={report.department.replace(' Department', '')}
                  isRTL={isRTL}
                />
              </View>
            </View>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

function Cell({ label, value, isRTL }: { label: string; value: string; isRTL: boolean }) {
  const { palette } = useAppTheme();
  return (
    <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
      <Text style={{ color: palette.textMuted, fontSize: 11, fontFamily: FONTS.medium }}>
        {label}
      </Text>
      <Text
        style={{
          color: palette.heading,
          marginTop: 2,
          fontSize: 12.5,
          fontFamily: FONTS.bold,
          textAlign: isRTL ? 'right' : 'left',
        }}
        numberOfLines={2}
      >
        {value}
      </Text>
    </View>
  );
}
