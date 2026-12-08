import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { Check, Gauge, LockKeyhole, Server, ShieldCheck, UploadCloud } from 'lucide-react-native';

import { AppHeader } from '@/components/civic/AppHeader';
import { CivicButton } from '@/components/civic/CivicButton';
import { CivicHeroBanner } from '@/components/civic/CivicHeroBanner';
import { Screen } from '@/components/civic/Screen';
import { useLanguage } from '@/lib/LanguageContext';
import { useAppTheme } from '@/lib/ThemeContext';
import { BRAND, FONTS, RADII, createShadow } from '@/lib/theme';

const SAFEGUARDS = [
  { labelEn: 'Account Security', labelAr: 'حماية الحساب', valueEn: 'Protected', valueAr: 'محمي', Icon: LockKeyhole },
  { labelEn: 'API Protection', labelAr: 'حماية واجهة البرمجة', valueEn: 'Active', valueAr: 'نشط', Icon: Server },
  { labelEn: 'Rate Limiting', labelAr: 'تحديد معدل الطلبات', valueEn: 'Active', valueAr: 'نشط', Icon: Gauge },
  { labelEn: 'Secure Upload', labelAr: 'رفع ملفات آمن', valueEn: 'Active', valueAr: 'نشط', Icon: UploadCloud },
] as const;

export default function SecurityScreen() {
  const { lang } = useLanguage();
  const { palette } = useAppTheme();
  const isRTL = lang === 'ar';

  return (
    <Screen>
      <AppHeader
        title={isRTL ? 'مركز الأمان' : 'Security Center'}
        eyebrow={isRTL ? 'ضوابط الحماية' : 'SECURITY SAFEGUARDS'}
        showBack
      />

      <CivicHeroBanner
        eyebrow={isRTL ? 'حالة الحماية' : 'SYSTEM PROTECTION'}
        title={isRTL ? 'ضوابط الأمان مفعّلة' : 'Security safeguards active'}
        subtitle={
          isRTL
            ? 'يطبق CivicGuard تحديد معدل الطلبات التكيفي ورصد الشذوذ وتصفية البريد العشوائي تلقائياً.'
            : 'CivicGuard enforces adaptive rate-limiting, edge anomaly detection, and automated spam filtering across municipal endpoints.'
        }
        variant="command"
        isRTL={isRTL}
        icon={<ShieldCheck size={28} color={BRAND.tealBright} />}
        style={{ marginBottom: 16 }}
      />

      <View
        style={[
          {
            backgroundColor: palette.surface,
            borderColor: palette.border,
            borderWidth: 1,
            borderRadius: RADII.card,
            overflow: 'hidden',
            marginBottom: 18,
          },
          createShadow('card', palette.shadowColor),
        ]}
      >
        {SAFEGUARDS.map((item, index) => {
          const IconComponent = item.Icon;
          return (
            <View
              key={item.labelEn}
              style={{
                flexDirection: isRTL ? 'row-reverse' : 'row',
                alignItems: 'center',
                gap: 12,
                padding: 15,
                borderBottomWidth: index < SAFEGUARDS.length - 1 ? 1 : 0,
                borderBottomColor: palette.borderSubtle,
              }}
            >
              <View
                style={{
                  backgroundColor: palette.primarySoft,
                  width: 38,
                  height: 38,
                  borderRadius: RADII.input,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <IconComponent size={18} color={palette.primarySoftText} />
              </View>
              <Text
                style={{
                  flex: 1,
                  fontSize: 14,
                  fontFamily: FONTS.bold,
                  color: palette.heading,
                  textAlign: isRTL ? 'right' : 'left',
                }}
              >
                {isRTL ? item.labelAr : item.labelEn}
              </Text>
              <View
                style={{
                  flexDirection: isRTL ? 'row-reverse' : 'row',
                  alignItems: 'center',
                  gap: 4,
                  backgroundColor: palette.tealSoft,
                  borderWidth: 1,
                  borderColor: palette.tealSoftBorder,
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  borderRadius: RADII.pill,
                }}
              >
                <Check size={13} color={palette.tealSoftText} strokeWidth={2.5} />
                <Text style={{ color: palette.tealSoftText, fontSize: 11.5, fontFamily: FONTS.bold }}>
                  {isRTL ? item.valueAr : item.valueEn}
                </Text>
              </View>
            </View>
          );
        })}
      </View>

      <CivicButton
        label={isRTL ? 'فتح مراقب أمان API' : 'Open API Security Monitor'}
        onPress={() => router.push('/security/monitor')}
        isRTL={isRTL}
      />

      <Text
        style={{
          color: palette.textMuted,
          marginTop: 14,
          textAlign: 'center',
          fontSize: 12,
          fontFamily: FONTS.medium,
        }}
      >
        {isRTL
          ? 'أمان النظام — حماية حركة البيانات وسجلات المراجعة البلدية مفعّلة.'
          : 'System Security — Live traffic protection and municipal audit safeguards active.'}
      </Text>
    </Screen>
  );
}
