import { Image, Pressable, Text, View } from 'react-native';
import { ChevronRight, MapPin } from 'lucide-react-native';

import { StatusBadge } from './StatusBadge';
import { useLanguage } from '@/lib/LanguageContext';
import { useAppTheme } from '@/lib/ThemeContext';
import { SAMPLE_IMAGES, type CivicReport } from '@/lib/civicguard-data';
import { FONTS, RADII, createShadow } from '@/lib/theme';

export function ReportCard({
  report,
  onPress,
  compact = false,
}: {
  report: CivicReport;
  onPress: () => void;
  compact?: boolean;
}) {
  const { lang } = useLanguage();
  const { palette } = useAppTheme();
  const isRTL = lang === 'ar';
  const textAlign = isRTL ? 'right' : 'left';

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        {
          backgroundColor: palette.surface,
          borderColor: palette.border,
          borderWidth: 1,
          borderRadius: RADII.card,
          padding: 13,
          marginBottom: 12,
          flexDirection: isRTL ? 'row-reverse' : 'row',
          alignItems: 'center',
          gap: 12,
          opacity: pressed ? 0.88 : 1,
        },
        createShadow('card', palette.shadowColor),
      ]}
    >
      <Image
        source={report.imageUri ? { uri: report.imageUri } : SAMPLE_IMAGES[report.imageKey]}
        style={{
          width: compact ? 68 : 80,
          height: compact ? 68 : 80,
          borderRadius: RADII.md,
          backgroundColor: palette.surfaceSubtle,
        }}
        resizeMode="cover"
      />

      <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
        <View
          style={{
            backgroundColor: palette.primarySoft,
            borderRadius: RADII.xs,
            paddingHorizontal: 7,
            paddingVertical: 2,
            marginBottom: 5,
          }}
        >
          <Text
            style={{
              fontSize: 10.5,
              fontFamily: FONTS.bold,
              color: palette.primarySoftText,
              writingDirection: 'ltr',
            }}
          >
            {report.id}
          </Text>
        </View>

        <Text
          style={{
            fontSize: 14.5,
            fontFamily: FONTS.bold,
            color: palette.heading,
            textAlign,
            marginBottom: 7,
          }}
          numberOfLines={1}
        >
          {report.category}
        </Text>

        <View
          style={{
            flexDirection: isRTL ? 'row-reverse' : 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <StatusBadge value={report.severity} type="severity" />
          <StatusBadge value={report.status} />
        </View>

        {!compact ? (
          <View
            style={{
              marginTop: 8,
              flexDirection: isRTL ? 'row-reverse' : 'row',
              alignItems: 'center',
              gap: 4,
            }}
          >
            <MapPin size={12} color={palette.textMuted} />
            <Text
              style={{
                fontSize: 12,
                fontFamily: FONTS.medium,
                color: palette.textMuted,
                textAlign,
              }}
              numberOfLines={1}
            >
              {report.area}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={{ justifyContent: 'center' }}>
        <ChevronRight
          size={19}
          color={palette.textMuted}
          style={isRTL ? { transform: [{ scaleX: -1 }] } : undefined}
        />
      </View>
    </Pressable>
  );
}
