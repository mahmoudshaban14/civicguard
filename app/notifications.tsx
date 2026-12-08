import { Text, View } from 'react-native';
import { Award, Bell, CheckCircle2, Clock3, ShieldAlert } from 'lucide-react-native';

import { AppHeader } from '@/components/civic/AppHeader';
import { Screen } from '@/components/civic/Screen';
import { useCivicGuard } from '@/lib/civicguard-store';
import { useLanguage } from '@/lib/LanguageContext';
import { useAppTheme } from '@/lib/ThemeContext';
import { BRAND, FONTS, RADII, createShadow } from '@/lib/theme';

export default function NotificationsScreen() {
  const { notifications } = useCivicGuard();
  const { lang } = useLanguage();
  const { palette } = useAppTheme();

  const isAr = lang === 'ar';

  return (
    <Screen>
      <AppHeader
        title={isAr ? 'الإشعارات والتنبيهات' : 'Notifications'}
        eyebrow={isAr ? 'تحديثات مباشرة' : 'LIVE UPDATES'}
        showBack
      />

      <View style={{ gap: 12, paddingTop: 4 }}>
        {notifications.map((item) => {
          const priority = isAr
            ? item.priorityAr || item.priorityEn
            : item.priorityEn || item.priorityAr;
          const estimate = isAr
            ? item.timeEstimateAr || item.timeEstimateEn
            : item.timeEstimateEn || item.timeEstimateAr;
          const title = isAr
            ? item.titleAr || 'تحديث جديد للبلاغ'
            : item.titleEn || 'Report update';
          const body = isAr ? item.text : item.textEn || item.text;

          const iconBg =
            item.type === 'ai_block'
              ? palette.dangerSoft
              : item.type === 'reward'
                ? palette.warningSoft
                : item.read
                  ? palette.surfaceSubtle
                  : palette.primarySoft;

          return (
            <View
              key={item.id}
              style={[
                {
                  backgroundColor: item.read ? palette.surface : palette.surface,
                  borderColor: item.read ? palette.border : palette.primarySoftBorder,
                  borderWidth: 1,
                  borderRadius: RADII.card,
                  padding: 15,
                  flexDirection: isAr ? 'row-reverse' : 'row',
                  alignItems: 'flex-start',
                  gap: 12,
                },
                createShadow('card', palette.shadowColor),
              ]}
            >
              <View
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: RADII.md,
                  backgroundColor: iconBg,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {item.type === 'ai_block' ? (
                  <ShieldAlert size={20} color={BRAND.danger} />
                ) : item.type === 'reward' ? (
                  <Award size={20} color={BRAND.warning} />
                ) : item.read ? (
                  <CheckCircle2 size={20} color={palette.textMuted} />
                ) : (
                  <Bell size={20} color={palette.primary} />
                )}
              </View>

              <View style={{ flex: 1, alignItems: isAr ? 'flex-end' : 'flex-start' }}>
                <Text
                  style={{
                    fontSize: 14.5,
                    fontFamily: FONTS.bold,
                    color: palette.heading,
                    textAlign: isAr ? 'right' : 'left',
                  }}
                >
                  {title}
                </Text>

                <Text
                  style={{
                    color: palette.textSecondary,
                    marginTop: 4,
                    fontSize: 13,
                    fontFamily: FONTS.regular,
                    lineHeight: 19,
                    textAlign: isAr ? 'right' : 'left',
                  }}
                >
                  {body}
                </Text>

                <View
                  style={{
                    marginTop: 8,
                    flexDirection: isAr ? 'row-reverse' : 'row',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  <Clock3 size={12} color={palette.textMuted} />
                  <Text
                    style={{
                      color: palette.textMuted,
                      fontSize: 11.5,
                      fontFamily: FONTS.medium,
                    }}
                  >
                    {item.time}
                  </Text>
                </View>

                {priority ? (
                  <View
                    style={{
                      marginTop: 8,
                      paddingHorizontal: 10,
                      paddingVertical: 4,
                      borderRadius: RADII.pill,
                      backgroundColor: palette.surfaceSubtle,
                      borderWidth: 1,
                      borderColor: palette.border,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 11,
                        fontFamily: FONTS.bold,
                        color: palette.textLabel,
                      }}
                    >
                      {priority}
                    </Text>
                  </View>
                ) : null}

                {estimate ? (
                  <View
                    style={{
                      marginTop: 8,
                      backgroundColor: palette.primarySoft,
                      borderWidth: 1,
                      borderColor: palette.primarySoftBorder,
                      paddingHorizontal: 11,
                      paddingVertical: 7,
                      borderRadius: RADII.input,
                      width: '100%',
                      alignItems: isAr ? 'flex-end' : 'flex-start',
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 11.5,
                        fontFamily: FONTS.bold,
                        color: palette.primarySoftText,
                      }}
                    >
                      {estimate}
                    </Text>
                  </View>
                ) : null}
              </View>

              {!item.read ? (
                <View
                  style={{
                    marginTop: 5,
                    width: 8,
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: palette.primary,
                  }}
                />
              ) : null}
            </View>
          );
        })}
      </View>
    </Screen>
  );
}
