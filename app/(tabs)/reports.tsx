import { useCallback, useMemo, useState } from 'react';
import { FlatList, RefreshControl, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { ClipboardList } from 'lucide-react-native';

import { ReportCard } from '@/components/civic/ReportCard';
import { SafeAreaView } from '@/components/ui/primitives/SafeAreaView';
import type { ReportStatus } from '@/lib/civicguard-data';
import { useCivicGuard } from '@/lib/civicguard-store';
import { useLanguage } from '@/lib/LanguageContext';
import { useAppTheme } from '@/lib/ThemeContext';
import { FONTS, RADII, createShadow } from '@/lib/theme';

type FilterValue = 'all' | ReportStatus;

export default function ReportsScreen() {
  const { reports, loading, refreshReports, fetchError } = useCivicGuard();
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<FilterValue>('all');
  const { lang } = useLanguage();
  const { palette } = useAppTheme();
  const isRTL = lang === 'ar';

  useFocusEffect(
    useCallback(() => {
      void refreshReports();
    }, [refreshReports]),
  );

  const t = {
    ar: {
      eyebrow: 'سجل المتابعة',
      title: 'بلاغاتي',
      subtitle: `${reports.length} بلاغات مسجلة`,
      noReports: 'لا توجد بلاغات حتى الآن',
      noFiltered: 'لا توجد بلاغات بهذه الحالة',
      loadError: 'تعذّر تحميل البلاغات. اسحب للأسفل لإعادة المحاولة.',
      filters: [
        { key: 'all' as const, label: 'الكل' },
        { key: 'Reported' as const, label: 'تم الإبلاغ' },
        { key: 'Assigned' as const, label: 'تم التعيين' },
        { key: 'In Progress' as const, label: 'قيد التنفيذ' },
        { key: 'Resolved' as const, label: 'تم الحل' },
      ],
    },
    en: {
      eyebrow: 'SUBMISSION LOG',
      title: 'My Reports',
      subtitle: `${reports.length} reports registered`,
      noReports: 'No reports yet',
      noFiltered: 'No reports match this status',
      loadError: 'Could not load reports. Pull down to retry.',
      filters: [
        { key: 'all' as const, label: 'All' },
        { key: 'Reported' as const, label: 'Reported' },
        { key: 'Assigned' as const, label: 'Assigned' },
        { key: 'In Progress' as const, label: 'In Progress' },
        { key: 'Resolved' as const, label: 'Resolved' },
      ],
    },
  }[lang];

  const filteredReports = useMemo(
    () => (filter === 'all' ? reports : reports.filter((r) => r.status === filter)),
    [filter, reports],
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }} edges={['top']}>
      <FlatList
        data={filteredReports}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={{ marginBottom: 18, width: '100%' }}>
            <View
              style={{
                flexDirection: isRTL ? 'row-reverse' : 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 14,
              }}
            >
              <View style={{ alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
                <Text
                  style={{
                    fontSize: 10.5,
                    fontFamily: FONTS.extrabold,
                    color: palette.primary,
                    letterSpacing: isRTL ? 0 : 1.4,
                    textTransform: isRTL ? 'none' : 'uppercase',
                    marginBottom: 3,
                  }}
                >
                  {t.eyebrow}
                </Text>
                <Text
                  style={{
                    fontSize: 26,
                    fontFamily: FONTS.extrabold,
                    color: palette.heading,
                    textAlign: isRTL ? 'right' : 'left',
                  }}
                >
                  {t.title}
                </Text>
              </View>

              <View
                style={{
                  backgroundColor: palette.primarySoft,
                  borderColor: palette.primarySoftBorder,
                  borderWidth: 1,
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  borderRadius: RADII.pill,
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontFamily: FONTS.bold,
                    color: palette.primarySoftText,
                  }}
                >
                  {t.subtitle}
                </Text>
              </View>
            </View>

            {/* Status Filter Pills matching Dashboard filter tabs */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{
                flexDirection: isRTL ? 'row-reverse' : 'row',
                gap: 8,
              }}
            >
              {t.filters.map((item) => {
                const active = filter === item.key;
                return (
                  <TouchableOpacity
                    key={item.key}
                    onPress={() => setFilter(item.key)}
                    activeOpacity={0.8}
                    style={{
                      paddingHorizontal: 13,
                      paddingVertical: 7,
                      borderRadius: RADII.pill,
                      borderWidth: 1,
                      backgroundColor: active ? palette.primary : palette.surface,
                      borderColor: active ? palette.primary : palette.border,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontFamily: FONTS.bold,
                        color: active ? '#FFFFFF' : palette.textSecondary,
                      }}
                    >
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        }
        renderItem={({ item }) => (
          <ReportCard
            report={item}
            onPress={() => router.push({ pathname: '/reports/[id]', params: { id: item.id } })}
          />
        )}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              try {
                await refreshReports();
              } finally {
                setRefreshing(false);
              }
            }}
            tintColor={palette.primary}
          />
        }
        ListEmptyComponent={
          <View
            style={[
              {
                backgroundColor: palette.surface,
                borderRadius: RADII.card,
                padding: 32,
                alignItems: 'center',
                borderWidth: 1,
                borderColor: palette.border,
                marginTop: 8,
              },
              createShadow('card', palette.shadowColor),
            ]}
          >
            <View
              style={{
                width: 56,
                height: 56,
                borderRadius: 16,
                backgroundColor: palette.primarySoft,
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 14,
              }}
            >
              <ClipboardList size={26} color={palette.primary} />
            </View>
            <Text
              style={{
                color: palette.heading,
                fontFamily: FONTS.bold,
                fontSize: 15,
                textAlign: 'center',
              }}
            >
              {loading ? (isRTL ? 'جاري التحميل...' : 'Loading...') : fetchError ? t.loadError : filter === 'all' ? t.noReports : t.noFiltered}
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}
