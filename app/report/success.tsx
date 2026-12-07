import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Text, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { router } from 'expo-router';

import { SafeAreaView } from '@/components/ui/primitives/SafeAreaView';
import { CivicButton } from '@/components/civic/CivicButton';
import type { CivicReport } from '@/lib/civicguard-data';
import { useCivicGuard } from '@/lib/civicguard-store';
import { useLanguage } from '@/lib/LanguageContext';
import { useAppTheme } from '@/lib/ThemeContext';
import { localizeSeverity, localizeStatus } from '@/lib/rtl';
import { BRAND, FONTS, RADII, createShadow } from '@/lib/theme';

export default function ReportSuccessScreen() {
  const { submitDraft, lastSubmittedReport } = useCivicGuard();
  const { lang } = useLanguage();
  const { palette } = useAppTheme();
  const isRTL = lang === 'ar';

  const submitted = useRef(false);
  const [submittedReport, setSubmittedReport] = useState<CivicReport | null>(null);
  const [scale] = useState(() => new Animated.Value(0.7));

  useEffect(() => {
    if (!submitted.current) {
      submitted.current = true;
      void submitDraft().then((rep) => {
        setSubmittedReport(rep);
      });
    }
    Animated.spring(scale, { toValue: 1, useNativeDriver: true, friction: 6 }).start();
  }, [scale, submitDraft]);

  const report = submittedReport ?? lastSubmittedReport;

  const t = {
    ar: {
      title: 'تم إرسال البلاغ بنجاح',
      subtitle: 'بلاغك مسجّل الآن وجاهز للمتابعة.',
      id: 'رقم البلاغ',
      category: 'التصنيف',
      severity: 'الخطورة',
      location: 'الموقع',
      department: 'الجهة المختصة',
      status: 'الحالة',
      track: 'تتبّع البلاغ',
      home: 'العودة للرئيسية',
    },
    en: {
      title: 'Report Submitted',
      subtitle: 'Your report is ready to track.',
      id: 'Report ID',
      category: 'Category',
      severity: 'Severity',
      location: 'Location',
      department: 'Department',
      status: 'Status',
      track: 'Track Report',
      home: 'Back to Home',
    },
  }[lang];

  if (!report) {
    return (
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: palette.background,
          alignItems: 'center',
          justifyContent: 'center',
        }}
        edges={['top', 'bottom']}
      >
        <ActivityIndicator size="large" color={palette.primary} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: palette.background, paddingHorizontal: 20, paddingBottom: 20 }}
      edges={['top', 'bottom']}
    >
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <Animated.View
          style={[
            {
              transform: [{ scale }],
              width: 88,
              height: 88,
              borderRadius: 44,
              backgroundColor: BRAND.teal,
              alignItems: 'center',
              justifyContent: 'center',
              alignSelf: 'center',
              marginBottom: 20,
            },
            createShadow('elevated', BRAND.teal),
          ]}
        >
          <Check size={42} color="#FFFFFF" strokeWidth={3} />
        </Animated.View>

        <Text
          style={{
            fontSize: 24,
            fontFamily: FONTS.extrabold,
            color: palette.heading,
            textAlign: 'center',
          }}
        >
          {t.title}
        </Text>
        <Text
          style={{
            color: palette.textSecondary,
            marginTop: 6,
            fontSize: 13.5,
            fontFamily: FONTS.regular,
            textAlign: 'center',
          }}
        >
          {t.subtitle}
        </Text>

        <View
          style={[
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
              borderWidth: 1,
              borderRadius: RADII.card,
              marginTop: 26,
              overflow: 'hidden',
            },
            createShadow('card', palette.shadowColor),
          ]}
        >
          <Row label={t.id} value={report.id} isRTL={isRTL} />
          <Row label={t.category} value={report.category} isRTL={isRTL} />
          <Row label={t.severity} value={localizeSeverity(report.severity, lang)} isRTL={isRTL} />
          <Row label={t.location} value={report.area} isRTL={isRTL} />
          <Row label={t.department} value={report.department} isRTL={isRTL} />
          <Row label={t.status} value={localizeStatus(report.status, lang)} isRTL={isRTL} last />
        </View>
      </View>

      <CivicButton
        label={t.track}
        onPress={() => router.replace({ pathname: '/reports/[id]', params: { id: report.id } })}
        isRTL={isRTL}
      />
      <CivicButton
        label={t.home}
        variant="ghost"
        onPress={() => router.replace('/(tabs)')}
        style={{ marginTop: 8 }}
      />
    </SafeAreaView>
  );
}

function Row({
  label,
  value,
  isRTL,
  last,
}: {
  label: string;
  value: string;
  isRTL: boolean;
  last?: boolean;
}) {
  const { palette } = useAppTheme();
  return (
    <View
      style={{
        flexDirection: isRTL ? 'row-reverse' : 'row',
        justifyContent: 'space-between',
        gap: 14,
        padding: 14,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: palette.borderSubtle,
      }}
    >
      <Text style={{ color: palette.textMuted, fontSize: 13, fontFamily: FONTS.medium }}>
        {label}
      </Text>
      <Text
        style={{
          flex: 1,
          textAlign: isRTL ? 'left' : 'right',
          fontSize: 13,
          fontFamily: FONTS.bold,
          color: palette.heading,
        }}
      >
        {value}
      </Text>
    </View>
  );
}
