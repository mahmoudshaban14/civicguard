import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { BottomSheet } from 'heroui-native';
import { router } from 'expo-router';
import { MapPin } from 'lucide-react-native';

import MapView, { type MapMarker } from '@/components/MapView';
import { AppHeader } from '@/components/civic/AppHeader';
import { CivicButton } from '@/components/civic/CivicButton';
import { StatusBadge } from '@/components/civic/StatusBadge';
import { SafeAreaView } from '@/components/ui/primitives/SafeAreaView';
import { NEW_CAIRO_REGION, SEVERITY_COLORS, type CivicReport } from '@/lib/civicguard-data';
import { useCivicGuard } from '@/lib/civicguard-store';
import { useLanguage } from '@/lib/LanguageContext';
import { useAppTheme } from '@/lib/ThemeContext';
import { localizeStatus } from '@/lib/rtl';
import { FONTS, RADII, createShadow } from '@/lib/theme';

export default function IssuesMapScreen() {
  const { reports } = useCivicGuard();
  const [selected, setSelected] = useState<CivicReport | null>(null);
  const { lang } = useLanguage();
  const { palette } = useAppTheme();
  const isRTL = lang === 'ar';

  const t = {
    ar: {
      title: 'خريطة البلاغات',
      eyebrow: 'القاهرة الجديدة · خريطة البلاغات الحية',
      tapPrompt: 'اضغط على العلامة لعرض التفاصيل',
      distanceLabel: 'المسافة',
      statusLabel: 'الحالة',
      viewReportBtn: 'عرض البلاغ',
      levels: {
        Low: 'منخفض',
        Medium: 'متوسط',
        High: 'مرتفع',
        Critical: 'حرج',
      },
    },
    en: {
      title: 'Issue Map',
      eyebrow: 'NEW CAIRO · LIVE ISSUE MAP',
      tapPrompt: 'Tap a marker to view details',
      distanceLabel: 'Distance',
      statusLabel: 'Status',
      viewReportBtn: 'View Report',
      levels: {
        Low: 'Low',
        Medium: 'Medium',
        High: 'High',
        Critical: 'Critical',
      },
    },
  }[lang];

  const markers = useMemo<MapMarker[]>(
    () =>
      reports.map((report) => ({
        id: report.id,
        coordinate: { latitude: report.latitude, longitude: report.longitude },
        title: report.category,
        description: `${report.severity} · ${report.status}`,
        color: SEVERITY_COLORS[report.severity],
        onPress: () => setSelected(report),
      })),
    [reports],
  );

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: palette.background, paddingBottom: 88 }}
      edges={['top']}
    >
      <View style={{ paddingHorizontal: 20 }}>
        <AppHeader title={t.title} eyebrow={t.eyebrow} />
      </View>

      {/* Severity Legend */}
      <View
        style={{
          marginHorizontal: 20,
          marginBottom: 12,
          paddingHorizontal: 14,
          paddingVertical: 10,
          borderRadius: RADII.md,
          backgroundColor: palette.surface,
          borderWidth: 1,
          borderColor: palette.border,
          flexDirection: isRTL ? 'row-reverse' : 'row',
          flexWrap: 'wrap',
          gap: 14,
        }}
      >
        {(['Low', 'Medium', 'High', 'Critical'] as const).map((level) => (
          <View
            key={level}
            style={{
              flexDirection: isRTL ? 'row-reverse' : 'row',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <View
              style={{
                width: 9,
                height: 9,
                borderRadius: 5,
                backgroundColor: SEVERITY_COLORS[level],
              }}
            />
            <Text style={{ color: palette.textSecondary, fontSize: 11.5, fontFamily: FONTS.semibold }}>
              {t.levels[level]}
            </Text>
          </View>
        ))}
      </View>

      <View
        style={[
          {
            marginHorizontal: 20,
            flex: 1,
            minHeight: 300,
            overflow: 'hidden',
            borderRadius: RADII.card,
            borderWidth: 1,
            borderColor: palette.border,
            backgroundColor: palette.surfaceSubtle,
          },
          createShadow('card', palette.shadowColor),
        ]}
      >
        <MapView
          initialRegion={NEW_CAIRO_REGION}
          markers={markers}
          showsUserLocation
          loadingEnabled
          style={{ flex: 1, width: '100%', height: '100%' }}
        />
      </View>

      <View
        style={[
          {
            backgroundColor: palette.surface,
            borderWidth: 1,
            borderColor: palette.border,
            marginHorizontal: 20,
            marginTop: 12,
            marginBottom: 4,
            flexDirection: isRTL ? 'row-reverse' : 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            borderRadius: RADII.pill,
            paddingVertical: 9,
            paddingHorizontal: 14,
          },
          createShadow('card', palette.shadowColor),
        ]}
      >
        <MapPin size={14} color={palette.primary} />
        <Text style={{ color: palette.textSecondary, fontSize: 12, fontFamily: FONTS.medium }}>
          {t.tapPrompt}
        </Text>
      </View>

      {selected ? (
        <BottomSheet
          isOpen
          onOpenChange={(open) => {
            if (!open) setSelected(null);
          }}
        >
          <BottomSheet.Portal>
            <BottomSheet.Overlay />
            <BottomSheet.Content>
              <View style={{ gap: 14, paddingHorizontal: 4, paddingBottom: 14 }}>
                <View
                  style={{
                    flexDirection: isRTL ? 'row-reverse' : 'row',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}
                >
                  <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
                    <Text
                      style={{
                        fontSize: 17,
                        fontFamily: FONTS.bold,
                        color: palette.heading,
                        textAlign: isRTL ? 'right' : 'left',
                      }}
                    >
                      {selected.category}
                    </Text>
                    <Text
                      style={{
                        fontSize: 12,
                        fontFamily: FONTS.semibold,
                        color: palette.primary,
                        marginTop: 2,
                      }}
                    >
                      {selected.id}
                    </Text>
                  </View>
                  <StatusBadge value={selected.severity} type="severity" />
                </View>

                <View
                  style={{
                    backgroundColor: palette.surfaceSubtle,
                    borderWidth: 1,
                    borderColor: palette.border,
                    borderRadius: RADII.md,
                    padding: 14,
                    flexDirection: isRTL ? 'row-reverse' : 'row',
                    gap: 12,
                  }}
                >
                  <Info label={t.distanceLabel} value={selected.distance} isRTL={isRTL} />
                  <Info label={t.statusLabel} value={localizeStatus(selected.status, lang)} isRTL={isRTL} />
                </View>

                <CivicButton
                  label={t.viewReportBtn}
                  onPress={() => {
                    const targetId = selected.id;
                    setSelected(null);
                    router.push({ pathname: '/reports/[id]', params: { id: targetId } });
                  }}
                  isRTL={isRTL}
                />
              </View>
            </BottomSheet.Content>
          </BottomSheet.Portal>
        </BottomSheet>
      ) : null}
    </SafeAreaView>
  );
}

function Info({ label, value, isRTL }: { label: string; value: string; isRTL: boolean }) {
  const { palette } = useAppTheme();
  return (
    <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
      <Text style={{ color: palette.textMuted, fontSize: 11.5, fontFamily: FONTS.medium }}>
        {label}
      </Text>
      <Text style={{ color: palette.heading, marginTop: 4, fontSize: 13.5, fontFamily: FONTS.bold }}>
        {value}
      </Text>
    </View>
  );
}