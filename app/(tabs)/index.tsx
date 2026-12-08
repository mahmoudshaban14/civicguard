import React from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import { Bell, Camera, FileText, MapPin, ShieldCheck } from 'lucide-react-native';

import { SafeAreaView } from '@/components/ui/primitives/SafeAreaView';
import { BrandMark } from '@/components/civic/BrandMark';
import { CivicHeroBanner } from '@/components/civic/CivicHeroBanner';
import { ReportCard } from '@/components/civic/ReportCard';
import { useCivicGuard } from '@/lib/civicguard-store';
import { useLanguage } from '@/lib/LanguageContext';
import { useAppTheme } from '@/lib/ThemeContext';
import { BRAND, FONTS, RADII, createShadow } from '@/lib/theme';

export default function HomeScreen() {
  const { reports, notifications } = useCivicGuard();
  const { lang } = useLanguage();
  const { palette } = useAppTheme();
  const isRTL = lang === 'ar';

  const totalReports = reports.length;
  const resolvedReports = reports.filter((r) => r.status === 'Resolved').length;
  const inProgressReports = totalReports - resolvedReports;
  const resolutionRate = totalReports === 0 ? 0 : Math.round((resolvedReports / totalReports) * 100);
  const unreadCount = notifications.filter((n) => !n.read).length;

  const t = {
    ar: {
      welcomeSubtitle: 'منصة بلاغات المواطنين الرسمية',
      heroEyebrow: 'مبادرة تحسين الخدمات المدنية',
      heroTitle: 'معاً لبيئة مدنية أذكى وأكثر أماناً',
      heroDesc: 'قم بتوثيق وإرسال البلاغات المدنية للجهات المختصة بدقة وسرعة مع التحليل الذكي.',
      reportBtn: 'التقاط وتوثيق',
      myReportsBtn: 'سجل بلاغاتي',
      statsResolved: 'تم حلها',
      statsInProgress: 'قيد المعالجة',
      statsTotal: 'إجمالي البلاغات',
      resolutionLabel: 'معدل إنجاز البلاغات',
      nearbyTitle: 'أحدث البلاغات',
      nearbyDesc: 'استعراض أحدث المشاكل المبلغ عنها ومتابعة حالتها',
      viewAll: 'عرض الكل',
      noNearby: 'لا توجد بلاغات مسجلة حالياً',
      textAlign: 'right' as const,
      flexDirection: 'row-reverse' as const,
    },
    en: {
      welcomeSubtitle: 'Official Citizen Reporting Platform',
      heroEyebrow: 'CIVIC SERVICE INITIATIVE',
      heroTitle: 'Together for a smarter and safer city',
      heroDesc: 'Document and route civic issues directly to municipal departments with AI verification.',
      reportBtn: 'Capture & Document',
      myReportsBtn: 'My Reports',
      statsResolved: 'Resolved',
      statsInProgress: 'In Progress',
      statsTotal: 'Total Reports',
      resolutionLabel: 'Resolution Rate',
      nearbyTitle: 'Recent Reports',
      nearbyDesc: 'Track the latest reported issues and their live municipal status',
      viewAll: 'View All',
      noNearby: 'No reports registered yet',
      textAlign: 'left' as const,
      flexDirection: 'row' as const,
    },
  }[lang];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }} edges={['top']}>
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 36 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Bar matching Dashboard Brand + Notification Bell */}
        <View
          style={{
            flexDirection: t.flexDirection,
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 18,
          }}
        >
          <BrandMark size={42} withWordmark subtitle={t.welcomeSubtitle} isRTL={isRTL} />

          <TouchableOpacity
            onPress={() => router.push('/notifications')}
            activeOpacity={0.8}
            accessibilityLabel={isRTL ? 'الإشعارات' : 'Notifications'}
            style={[
              {
                width: 42,
                height: 42,
                borderRadius: RADII.md,
                backgroundColor: palette.surface,
                borderWidth: 1,
                borderColor: palette.border,
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative',
              },
              createShadow('card', palette.shadowColor),
            ]}
          >
            <Bell size={19} color={palette.heading} strokeWidth={2} />
            {unreadCount > 0 ? (
              <View
                style={{
                  position: 'absolute',
                  top: 7,
                  right: 7,
                  minWidth: 16,
                  height: 16,
                  borderRadius: 8,
                  paddingHorizontal: 4,
                  backgroundColor: BRAND.danger,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ color: '#FFFFFF', fontSize: 9.5, fontFamily: FONTS.bold }}>
                  {unreadCount}
                </Text>
              </View>
            ) : null}
          </TouchableOpacity>
        </View>

        {/* Dashboard Welcome Hero Banner with Pyramids */}
        <CivicHeroBanner
          eyebrow={t.heroEyebrow}
          title={t.heroTitle}
          subtitle={t.heroDesc}
          withPyramids
          isRTL={isRTL}
          icon={<ShieldCheck size={28} color={BRAND.goldLight} strokeWidth={1.8} />}
          style={{ marginBottom: 16 }}
        >
          <View style={{ flexDirection: t.flexDirection, gap: 10 }}>
            <TouchableOpacity
              onPress={() => router.push('/(tabs)/report')}
              activeOpacity={0.85}
              style={{
                flex: 1,
                minHeight: 44,
                backgroundColor: '#FFFFFF',
                borderRadius: RADII.button,
                paddingHorizontal: 12,
                flexDirection: t.flexDirection,
                alignItems: 'center',
                justifyContent: 'center',
                gap: 7,
              }}
            >
              <Camera size={17} color={BRAND.navy} />
              <Text style={{ color: BRAND.navy, fontFamily: FONTS.bold, fontSize: 13 }}>
                {t.reportBtn}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => router.push('/(tabs)/reports')}
              activeOpacity={0.85}
              style={{
                flex: 1,
                minHeight: 44,
                backgroundColor: 'rgba(255, 255, 255, 0.14)',
                borderRadius: RADII.button,
                paddingHorizontal: 12,
                borderWidth: 1,
                borderColor: 'rgba(255, 255, 255, 0.28)',
                flexDirection: t.flexDirection,
                alignItems: 'center',
                justifyContent: 'center',
                gap: 7,
              }}
            >
              <FileText size={17} color="#FFFFFF" />
              <Text style={{ color: '#FFFFFF', fontFamily: FONTS.bold, fontSize: 13 }}>
                {t.myReportsBtn}
              </Text>
            </TouchableOpacity>
          </View>
        </CivicHeroBanner>

        {/* Dashboard KPI Stat Cards Grid */}
        <View style={{ flexDirection: t.flexDirection, gap: 10, marginBottom: 12 }}>
          <StatCard label={t.statsTotal} value={totalReports} accentColor={BRAND.navy} isRTL={isRTL} />
          <StatCard label={t.statsInProgress} value={inProgressReports} accentColor={BRAND.gold} isRTL={isRTL} />
          <StatCard label={t.statsResolved} value={resolvedReports} accentColor={BRAND.teal} isRTL={isRTL} />
        </View>

        {/* Resolution Rate Bar matching `.resolution-rate-card` */}
        <View
          style={[
            {
              backgroundColor: palette.surface,
              borderRadius: RADII.lg,
              borderWidth: 1,
              borderColor: palette.primarySoftBorder,
              padding: 15,
              marginBottom: 22,
            },
            createShadow('card', palette.shadowColor),
          ]}
        >
          <View
            style={{
              flexDirection: t.flexDirection,
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 8,
            }}
          >
            <Text style={{ fontSize: 12.5, fontFamily: FONTS.semibold, color: palette.textSecondary }}>
              {t.resolutionLabel}
            </Text>
            <Text style={{ fontSize: 15, fontFamily: FONTS.extrabold, color: palette.primary }}>
              {resolutionRate}%
            </Text>
          </View>
          <View
            style={{
              width: '100%',
              height: 7,
              borderRadius: RADII.full,
              backgroundColor: palette.primarySoft,
              overflow: 'hidden',
            }}
          >
            <View
              style={{
                width: `${resolutionRate}%`,
                height: '100%',
                borderRadius: RADII.full,
                backgroundColor: palette.primary,
              }}
            />
          </View>
        </View>

        {/* Recent / Nearby Reports Section */}
        <View>
          <View
            style={{
              flexDirection: t.flexDirection,
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 4,
            }}
          >
            <Text
              style={{
                fontSize: 17,
                fontFamily: FONTS.extrabold,
                color: palette.heading,
                textAlign: t.textAlign,
              }}
            >
              {t.nearbyTitle}
            </Text>
            <TouchableOpacity onPress={() => router.push('/(tabs)/reports')} style={{ paddingVertical: 4 }}>
              <Text style={{ fontSize: 13, fontFamily: FONTS.bold, color: palette.primary }}>
                {t.viewAll}
              </Text>
            </TouchableOpacity>
          </View>

          <Text
            style={{
              fontSize: 12.5,
              fontFamily: FONTS.regular,
              color: palette.textMuted,
              marginBottom: 14,
              textAlign: t.textAlign,
            }}
          >
            {t.nearbyDesc}
          </Text>

          {reports.length === 0 ? (
            <View
              style={[
                {
                  backgroundColor: palette.surface,
                  borderRadius: RADII.card,
                  padding: 28,
                  alignItems: 'center',
                  borderWidth: 1,
                  borderColor: palette.border,
                },
                createShadow('card', palette.shadowColor),
              ]}
            >
              <View
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 16,
                  backgroundColor: palette.primarySoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 12,
                }}
              >
                <MapPin size={24} color={palette.primary} />
              </View>
              <Text
                style={{
                  color: palette.textSecondary,
                  fontFamily: FONTS.semibold,
                  fontSize: 13.5,
                  textAlign: 'center',
                }}
              >
                {t.noNearby}
              </Text>
            </View>
          ) : (
            reports.slice(0, 3).map((item) => (
              <ReportCard
                key={item.id}
                report={item}
                onPress={() => router.push({ pathname: '/reports/[id]', params: { id: item.id } })}
              />
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function StatCard({
  label,
  value,
  accentColor,
  isRTL,
}: {
  label: string;
  value: number;
  accentColor: string;
  isRTL: boolean;
}) {
  const { palette } = useAppTheme();

  return (
    <View
      style={[
        {
          flex: 1,
          backgroundColor: palette.surface,
          borderRadius: RADII.lg,
          borderWidth: 1,
          borderColor: palette.border,
          paddingVertical: 14,
          paddingHorizontal: 12,
          alignItems: isRTL ? 'flex-end' : 'flex-start',
        },
        createShadow('card', palette.shadowColor),
      ]}
    >
      <View
        style={{
          width: 24,
          height: 3,
          borderRadius: 2,
          backgroundColor: accentColor,
          marginBottom: 10,
        }}
      />
      <Text
        style={{
          fontSize: 23,
          fontFamily: FONTS.extrabold,
          color: palette.heading,
          letterSpacing: -0.5,
        }}
      >
        {value}
      </Text>
      <Text
        style={{
          fontSize: 11,
          fontFamily: FONTS.semibold,
          color: palette.textMuted,
          marginTop: 4,
          textAlign: isRTL ? 'right' : 'left',
        }}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
}