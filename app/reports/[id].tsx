import { Image, Text, View } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { Camera, ImageOff, Map, ShieldCheck } from 'lucide-react-native';

import { AppHeader } from '@/components/civic/AppHeader';
import { CivicButton } from '@/components/civic/CivicButton';
import { Screen } from '@/components/civic/Screen';
import { StatusBadge } from '@/components/civic/StatusBadge';
import { Timeline } from '@/components/civic/Timeline';
import { useCivicGuard } from '@/lib/civicguard-store';
import { useLanguage } from '@/lib/LanguageContext';
import { useAppTheme } from '@/lib/ThemeContext';
import { FONTS, RADII, createShadow } from '@/lib/theme';

export default function ReportDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { reports } = useCivicGuard();
  const { lang } = useLanguage();
  const { palette } = useAppTheme();
  const isRTL = lang === 'ar';

  const report = reports.find((item) => item.id === id);

  const t = {
    ar: {
      notFoundTitle: 'البلاغ غير موجود',
      notFoundDesc: 'هذا البلاغ غير متاح حالياً.',
      title: 'تفاصيل البلاغ',
      noPhoto: 'لا توجد صورة مرفقة',
      category: 'التصنيف',
      confidence: 'نسبة ثقة AI',
      location: 'الموقع',
      date: 'التاريخ',
      department: 'الإدارة المختصة',
      description: 'الوصف',
      timelineTitle: 'سجل متابعة البلاغ',
      handlingPrefix: 'تتم متابعة البلاغ حالياً بواسطة:',
      viewLocation: 'عرض الموقع',
      cctv: 'كاميرات المراقبة',
    },
    en: {
      notFoundTitle: 'Report not found',
      notFoundDesc: 'This report is currently unavailable.',
      title: 'Report Details',
      noPhoto: 'No photo',
      category: 'Category',
      confidence: 'AI Confidence',
      location: 'Location',
      date: 'Date',
      department: 'Department',
      description: 'Description',
      timelineTitle: 'Tracking Timeline',
      handlingPrefix: 'Your report is currently being handled by:',
      viewLocation: 'View Location',
      cctv: 'CCTV',
    },
  }[lang];

  if (!report) {
    return (
      <Screen>
        <AppHeader title={t.notFoundTitle} showBack />
        <Text style={{ color: palette.textSecondary, fontSize: 14, fontFamily: FONTS.regular }}>
          {t.notFoundDesc}
        </Text>
      </Screen>
    );
  }

  return (
    <Screen>
      <AppHeader
        title={t.title}
        eyebrow={report.id}
        showBack
        right={<StatusBadge value={report.status} />}
      />

      {report.imageUri ? (
        <Image
          source={{ uri: report.imageUri }}
          style={{
            width: '100%',
            height: 220,
            borderRadius: RADII.card,
            backgroundColor: palette.surfaceSubtle,
          }}
          resizeMode="cover"
        />
      ) : (
        <View
          style={{
            width: '100%',
            height: 200,
            borderRadius: RADII.card,
            backgroundColor: palette.surface,
            borderWidth: 1,
            borderColor: palette.border,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          <ImageOff size={26} color={palette.textMuted} />
          <Text style={{ color: palette.textMuted, fontSize: 13, fontFamily: FONTS.medium }}>
            {t.noPhoto}
          </Text>
        </View>
      )}

      {/* Details Card matching `.report-modal-meta-grid` */}
      <View
        style={[
          {
            backgroundColor: palette.surface,
            borderColor: palette.border,
            borderWidth: 1,
            borderRadius: RADII.card,
            padding: 18,
            marginTop: 14,
            marginBottom: 14,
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
            marginBottom: 16,
          }}
        >
          <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
            <Text style={{ color: palette.textMuted, fontSize: 11.5, fontFamily: FONTS.medium }}>
              {t.category}
            </Text>
            <Text
              style={{
                color: palette.heading,
                fontSize: 18,
                fontFamily: FONTS.extrabold,
                marginTop: 3,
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
            backgroundColor: palette.surfaceSubtle,
            borderRadius: RADII.md,
            borderWidth: 1,
            borderColor: palette.borderSubtle,
            padding: 14,
            gap: 14,
          }}
        >
          <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 12 }}>
            <Stat label={t.confidence} value={`${report.confidence}%`} isRTL={isRTL} />
            <Stat label={t.location} value={report.area} isRTL={isRTL} />
          </View>
          <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 12 }}>
            <Stat label={t.date} value={report.date} isRTL={isRTL} />
            <Stat
              label={t.department}
              value={report.department.replace(' Department', '')}
              isRTL={isRTL}
            />
          </View>
        </View>

        {report.description ? (
          <View style={{ marginTop: 14 }}>
            <Text
              style={{
                color: palette.textMuted,
                fontSize: 11.5,
                fontFamily: FONTS.medium,
                textAlign: isRTL ? 'right' : 'left',
              }}
            >
              {t.description}
            </Text>
            <Text
              style={{
                color: palette.text,
                fontSize: 13.5,
                fontFamily: FONTS.regular,
                lineHeight: 20,
                marginTop: 4,
                textAlign: isRTL ? 'right' : 'left',
              }}
            >
              {report.description}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Tracking Timeline */}
      <View
        style={[
          {
            backgroundColor: palette.surface,
            borderColor: palette.border,
            borderWidth: 1,
            borderRadius: RADII.card,
            padding: 18,
            marginBottom: 14,
          },
          createShadow('card', palette.shadowColor),
        ]}
      >
        <Text
          style={{
            fontSize: 15.5,
            fontFamily: FONTS.bold,
            color: palette.heading,
            marginBottom: 16,
            textAlign: isRTL ? 'right' : 'left',
          }}
        >
          {t.timelineTitle}
        </Text>
        <Timeline status={report.status} />
      </View>

      {/* Department Banner */}
      <View
        style={{
          backgroundColor: palette.primarySoft,
          borderColor: palette.primarySoftBorder,
          borderWidth: 1,
          borderRadius: RADII.md,
          padding: 14,
          marginBottom: 18,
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
          {t.handlingPrefix} {report.department}
        </Text>
      </View>

      <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 10 }}>
        <CivicButton
          label={t.viewLocation}
          variant="secondary"
          isRTL={isRTL}
          icon={<Map size={17} color={palette.primary} />}
          onPress={() => router.push('/(tabs)/map')}
          style={{ flex: 1 }}
        />
        <CivicButton
          label={t.cctv}
          variant="secondary"
          isRTL={isRTL}
          icon={<Camera size={17} color={palette.primary} />}
          onPress={() => router.push({ pathname: '/reports/[id]/cctv', params: { id: report.id } })}
          style={{ flex: 1 }}
        />
      </View>
    </Screen>
  );
}

function Stat({ label, value, isRTL }: { label: string; value: string; isRTL: boolean }) {
  const { palette } = useAppTheme();
  return (
    <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
      <Text style={{ color: palette.textMuted, fontSize: 11, fontFamily: FONTS.medium }}>
        {label}
      </Text>
      <Text
        style={{
          color: palette.heading,
          marginTop: 3,
          fontSize: 13.5,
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
