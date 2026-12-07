import { Stack, router } from 'expo-router';
import { Text, View } from 'react-native';
import { AlertCircle } from 'lucide-react-native';

import { SafeAreaView } from '@/components/ui/primitives/SafeAreaView';
import { BrandMark } from '@/components/civic/BrandMark';
import { CivicButton } from '@/components/civic/CivicButton';
import { useLanguage } from '@/lib/LanguageContext';
import { useAppTheme } from '@/lib/ThemeContext';
import { FONTS, RADII, createShadow } from '@/lib/theme';

export default function NotFoundScreen() {
  const { lang } = useLanguage();
  const { palette } = useAppTheme();
  const isRTL = lang === 'ar';

  return (
    <>
      <Stack.Screen options={{ title: isRTL ? 'غير موجود' : 'Page Not Found' }} />
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: palette.background,
          justifyContent: 'center',
          alignItems: 'center',
          padding: 24,
        }}
      >
        <View
          style={[
            {
              width: '100%',
              maxWidth: 400,
              backgroundColor: palette.surface,
              borderRadius: RADII.modal,
              borderWidth: 1,
              borderColor: palette.border,
              padding: 28,
              alignItems: 'center',
            },
            createShadow('auth', palette.shadowColor),
          ]}
        >
          <BrandMark size={44} />
          <View
            style={{
              marginTop: 18,
              width: 52,
              height: 52,
              borderRadius: 16,
              backgroundColor: palette.primarySoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <AlertCircle size={26} color={palette.primary} />
          </View>
          <Text
            style={{
              marginTop: 14,
              fontSize: 19,
              fontFamily: FONTS.extrabold,
              color: palette.heading,
              textAlign: 'center',
            }}
          >
            {isRTL ? 'هذه الصفحة غير متوفرة' : 'Page Not Found'}
          </Text>
          <Text
            style={{
              marginTop: 8,
              marginBottom: 22,
              fontSize: 13.5,
              fontFamily: FONTS.regular,
              color: palette.textSecondary,
              textAlign: 'center',
              lineHeight: 20,
            }}
          >
            {isRTL
              ? 'الرابط المطلوب غير موجود. يمكنك العودة للواجهة الرئيسية للمتابعة.'
              : "This screen doesn't exist. Return to the main CivicGuard portal to continue."}
          </Text>
          <CivicButton
            label={isRTL ? 'العودة للرئيسية' : 'Go to Home'}
            onPress={() => router.replace('/(tabs)')}
            style={{ width: '100%' }}
          />
        </View>
      </SafeAreaView>
    </>
  );
}
