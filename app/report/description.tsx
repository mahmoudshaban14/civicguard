import { KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from 'react-native';
import { Sparkles } from 'lucide-react-native';
import { router } from 'expo-router';

import { AppHeader } from '@/components/civic/AppHeader';
import { CivicButton } from '@/components/civic/CivicButton';
import { SafeAreaView } from '@/components/ui/primitives/SafeAreaView';
import { useCivicGuard } from '@/lib/civicguard-store';
import { useLanguage } from '@/lib/LanguageContext';
import { useAppTheme } from '@/lib/ThemeContext';
import { FONTS, RADII, createShadow } from '@/lib/theme';

export default function DescriptionScreen() {
  const { draft, updateDraft } = useCivicGuard();
  const { lang } = useLanguage();
  const { palette } = useAppTheme();
  const isRTL = lang === 'ar';

  const t = {
    ar: {
      title: 'أخبرنا بالمزيد',
      eyebrow: 'الخطوة 3 من 3 · التفاصيل',
      label: 'وصف المشكلة',
      optional: '(اختياري)',
      placeholder: 'اشرح تفاصيل المشكلة هنا...',
      aiTitle: 'التصنيف الذكي بالذكاء الاصطناعي',
      aiDesc: 'يقوم نموذج الرؤية الآلي بتحليل الصورة وسياق الموقع والوصف لتوجيه البلاغ للجهة المختصة بدقة.',
      aiPill: 'نموذج الرؤية الذكي · AI Analysis',
      analyzeBtn: 'تحليل البلاغ',
    },
    en: {
      title: 'Tell us more',
      eyebrow: 'STEP 3 OF 3 · DETAILS',
      label: 'Description',
      optional: '(optional)',
      placeholder: 'Describe the problem...',
      aiTitle: 'Automated AI Classification',
      aiDesc: 'Automated classification analyzes the report image, location context, and your description using our municipal AI vision model.',
      aiPill: 'AI Analysis · Vision Model',
      analyzeBtn: 'Analyze Report',
    },
  }[lang];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 20, paddingBottom: 24 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <AppHeader title={t.title} eyebrow={t.eyebrow} showBack />

          <View
            style={[
              {
                backgroundColor: palette.surface,
                borderRadius: RADII.card,
                borderWidth: 1,
                borderColor: palette.border,
                padding: 18,
              },
              createShadow('card', palette.shadowColor),
            ]}
          >
            <Text
              style={{
                marginBottom: 8,
                fontSize: 13.5,
                fontFamily: FONTS.bold,
                color: palette.textLabel,
                textAlign: isRTL ? 'right' : 'left',
              }}
            >
              {t.label}{' '}
              <Text style={{ color: palette.textMuted, fontFamily: FONTS.medium }}>{t.optional}</Text>
            </Text>

            <TextInput
              value={draft.description}
              onChangeText={(description) => updateDraft({ description })}
              placeholder={t.placeholder}
              placeholderTextColor={palette.textMuted}
              multiline
              textAlignVertical="top"
              style={{
                minHeight: 136,
                backgroundColor: palette.inputBg,
                borderWidth: 1,
                borderColor: palette.inputBorder,
                borderRadius: RADII.input,
                padding: 14,
                fontSize: 14,
                fontFamily: FONTS.regular,
                color: palette.text,
                textAlign: isRTL ? 'right' : 'left',
              }}
            />
          </View>

          {/* AI Vision card matching `.report-modal-ai-card` */}
          <View
            style={{
              backgroundColor: palette.aiSoft,
              borderColor: palette.aiSoftBorder,
              borderWidth: 1,
              borderRadius: RADII.card,
              padding: 18,
              marginTop: 16,
              alignItems: isRTL ? 'flex-end' : 'flex-start',
            }}
          >
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: RADII.md,
                backgroundColor: palette.surface,
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 12,
              }}
            >
              <Sparkles size={20} color={palette.aiSoftText} />
            </View>
            <Text
              style={{
                fontSize: 15.5,
                fontFamily: FONTS.bold,
                color: palette.heading,
                textAlign: isRTL ? 'right' : 'left',
              }}
            >
              {t.aiTitle}
            </Text>
            <Text
              style={{
                color: palette.textSecondary,
                marginTop: 6,
                fontSize: 13,
                fontFamily: FONTS.regular,
                lineHeight: 20,
                textAlign: isRTL ? 'right' : 'left',
              }}
            >
              {t.aiDesc}
            </Text>
            <View
              style={{
                marginTop: 14,
                backgroundColor: palette.surface,
                borderRadius: RADII.pill,
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderWidth: 1,
                borderColor: palette.aiSoftBorder,
              }}
            >
              <Text style={{ color: palette.aiSoftText, fontSize: 11.5, fontFamily: FONTS.bold }}>
                {t.aiPill}
              </Text>
            </View>
          </View>

          <View style={{ flex: 1 }} />

          <CivicButton
            label={t.analyzeBtn}
            onPress={() => router.push('/report/analyzing')}
            isRTL={isRTL}
            icon={<Sparkles size={17} color="#FFFFFF" />}
            style={{ marginTop: 24 }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
