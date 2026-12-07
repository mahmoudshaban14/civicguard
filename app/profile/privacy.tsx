import { Text, View } from 'react-native';
import { EyeOff, HardDrive, LockKeyhole, Trash2 } from 'lucide-react-native';

import { AppHeader } from '@/components/civic/AppHeader';
import { Screen } from '@/components/civic/Screen';
import { useLanguage } from '@/lib/LanguageContext';
import { useAppTheme } from '@/lib/ThemeContext';
import { FONTS, RADII, createShadow } from '@/lib/theme';

const ITEMS = [
  {
    titleEn: 'Local data',
    titleAr: 'البيانات المحلية',
    copyEn: 'Reports and session cache are stored securely on this device.',
    copyAr: 'يتم حفظ بيانات الجلسة والتخزين المؤقت بشكل آمن على جهازك.',
    Icon: HardDrive,
  },
  {
    titleEn: 'Location use',
    titleAr: 'استخدام الموقع الجغرافي',
    copyEn: 'Precise device location is attached only when you confirm.',
    copyAr: 'يتم إرفاق إحداثيات الموقع بدقة فقط عند موافقتك وتأكيدك للبلاغ.',
    Icon: EyeOff,
  },
  {
    titleEn: 'Security & Encryption',
    titleAr: 'الأمان والتشفير',
    copyEn: 'Data transmission is protected with end-to-end TLS and role-based policies.',
    copyAr: 'يتم تأمين نقل البيانات عبر تشفير TLS وسياسات وصول صارمة حسب الصلاحيات.',
    Icon: LockKeyhole,
  },
  {
    titleEn: 'Clear data',
    titleAr: 'إدارة البيانات المؤقتة',
    copyEn: 'Reset application local cache to initial defaults.',
    copyAr: 'إعادة ضبط الذاكرة المؤقتة للتطبيق إلى الإعدادات الافتراضية.',
    Icon: Trash2,
  },
] as const;

export default function PrivacyScreen() {
  const { lang } = useLanguage();
  const { palette } = useAppTheme();
  const isRTL = lang === 'ar';

  return (
    <Screen>
      <AppHeader
        title={isRTL ? 'الخصوصية والأمان' : 'Privacy'}
        eyebrow={isRTL ? 'الخصوصية وحماية البيانات' : 'SECURITY & PRIVACY'}
        showBack
      />

      <View style={{ gap: 12 }}>
        {ITEMS.map((item) => {
          const IconComponent = item.Icon;
          return (
            <View
              key={item.titleEn}
              style={[
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                  borderWidth: 1,
                  borderRadius: RADII.card,
                  padding: 16,
                  flexDirection: isRTL ? 'row-reverse' : 'row',
                  alignItems: 'flex-start',
                  gap: 12,
                },
                createShadow('card', palette.shadowColor),
              ]}
            >
              <View
                style={{
                  backgroundColor: palette.primarySoft,
                  width: 42,
                  height: 42,
                  borderRadius: RADII.md,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <IconComponent size={20} color={palette.primarySoftText} />
              </View>
              <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
                <Text
                  style={{
                    fontSize: 14.5,
                    fontFamily: FONTS.bold,
                    color: palette.heading,
                    textAlign: isRTL ? 'right' : 'left',
                  }}
                >
                  {isRTL ? item.titleAr : item.titleEn}
                </Text>
                <Text
                  style={{
                    color: palette.textSecondary,
                    marginTop: 4,
                    fontSize: 13,
                    fontFamily: FONTS.regular,
                    lineHeight: 20,
                    textAlign: isRTL ? 'right' : 'left',
                  }}
                >
                  {isRTL ? item.copyAr : item.copyEn}
                </Text>
              </View>
            </View>
          );
        })}
      </View>

      <Text
        style={{
          color: palette.textMuted,
          marginTop: 18,
          fontSize: 12,
          fontFamily: FONTS.medium,
          lineHeight: 18,
          textAlign: isRTL ? 'right' : 'left',
        }}
      >
        {isRTL
          ? 'ملاحظة: يلتزم CivicGuard التزاماً كاملاً بلوائح حماية البيانات الوطنية وبروتوكولات الجهات البلدية.'
          : 'Notice: CivicGuard strictly adheres to national data protection regulations and municipal protocols.'}
      </Text>
    </Screen>
  );
}
