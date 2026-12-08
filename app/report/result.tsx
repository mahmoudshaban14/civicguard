import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { AlertTriangle, MapPin, ShieldCheck, Sparkles } from 'lucide-react-native';
import { router } from 'expo-router';

import { AppHeader } from '@/components/civic/AppHeader';
import { CivicButton } from '@/components/civic/CivicButton';
import { CivicHeroBanner } from '@/components/civic/CivicHeroBanner';
import { Screen } from '@/components/civic/Screen';
import { StatusBadge } from '@/components/civic/StatusBadge';
import { useCivicGuard } from '@/lib/civicguard-store';
import { useLanguage } from '@/lib/LanguageContext';
import { useAppTheme } from '@/lib/ThemeContext';
import { BRAND, FONTS, RADII, createShadow } from '@/lib/theme';

export default function AnalysisResultScreen() {
  const { analysisResult, analyzeDraft, draft } = useCivicGuard();
  const { lang } = useLanguage();
  const { palette } = useAppTheme();
  const isRTL = lang === 'ar';

  const t = {
    ar: {
      unavailableTitle: 'التحليل غير متاح',
      eyebrow: 'تحليل الذكاء الاصطناعي · محرك البلاغات',
      unavailableDesc: 'قم بتشغيل التحليل الذكي قبل مراجعة النتيجة.',
      analyzeBtn: 'تحليل البلاغ',
      completeTitle: 'اكتمل التحليل الذكي',
      possibleIssue: 'مشكلة محتملة',
      detectedIssue: 'المشكلة المكتشفة',
      confidence: 'نسبة الثقة',
      lowConf: 'ثقة منخفضة',
      highConf: 'ثقة عالية',
      modConf: 'ثقة متوسطة',
      lowConfNotice: 'الصورة لا توفر تفاصيل كافية لتصنيف دقيق. يمكنك التقاط صورة أوضح أو الإرسال للمراجعة اليدوية.',
      multiTitle: 'تم رصد أكثر من مشكلة محتملة',
      primaryIssue: 'التصنيف الأساسي',
      pickSecondary: 'اختر تصنيفاً بديلاً ليصبح الأساسي',
      severityLabel: 'تقييم الخطورة',
      deptLabel: 'الجهة المختصة المقترحة',
      explainLabel: 'تفسير الذكاء الاصطناعي',
      actionLabel: 'الإجراء المقترح',
      locationLabel: 'الموقع',
      verifiedPrefix: 'موثّق',
      disclaimer: 'تصنيف آلي عبر نموذج الرؤية البلدي المعتمد لتوجيه البلاغات للجهات المختصة.',
      retake: 'إعادة التصوير',
      manualSubmit: 'إرسال للمراجعة اليدوية',
      submit: 'إرسال البلاغ',
    },
    en: {
      unavailableTitle: 'Analysis unavailable',
      eyebrow: 'AI ANALYSIS · CIVIC ENGINE',
      unavailableDesc: 'Run the AI analysis before reviewing the result.',
      analyzeBtn: 'Analyze Report',
      completeTitle: 'AI Analysis Complete',
      possibleIssue: 'Possible Issue',
      detectedIssue: 'Detected Issue',
      confidence: 'Confidence',
      lowConf: 'Low confidence',
      highConf: 'High confidence',
      modConf: 'Moderate confidence',
      lowConfNotice: 'The image does not provide enough visual evidence for a reliable classification. Add a clearer image or submit it for manual review.',
      multiTitle: 'Multiple Potential Issues Detected',
      primaryIssue: 'Primary Issue',
      pickSecondary: 'Select a secondary issue to make it primary',
      severityLabel: 'AI Severity Assessment',
      deptLabel: 'Recommended Department',
      explainLabel: 'AI Explanation',
      actionLabel: 'Recommended Action',
      locationLabel: 'Location',
      verifiedPrefix: 'Verified',
      disclaimer: 'Automated classification — Vision model engine results verified for municipal dispatch routing.',
      retake: 'Retake Photo',
      manualSubmit: 'Submit for Manual Review',
      submit: 'Submit Report',
    },
  }[lang];

  if (!analysisResult) {
    return (
      <Screen>
        <AppHeader title={t.unavailableTitle} eyebrow={t.eyebrow} showBack />
        <Text style={{ color: palette.textSecondary, fontSize: 14, fontFamily: FONTS.regular, marginBottom: 20 }}>
          {t.unavailableDesc}
        </Text>
        <CivicButton
          label={t.analyzeBtn}
          onPress={() => router.replace('/report/analyzing')}
          isRTL={isRTL}
        />
      </Screen>
    );
  }

  const lowConfidence = analysisResult.requiresManualReview;
  const confidenceLabel = lowConfidence
    ? t.lowConf
    : analysisResult.confidence >= 90
      ? t.highConf
      : t.modConf;

  return (
    <Screen>
      <AppHeader title={t.completeTitle} eyebrow={t.eyebrow} />

      <CivicHeroBanner
        eyebrow={lowConfidence ? t.possibleIssue : t.detectedIssue}
        title={analysisResult.category}
        variant="command"
        isRTL={isRTL}
        icon={
          lowConfidence ? (
            <AlertTriangle size={26} color={BRAND.warning} />
          ) : (
            <Sparkles size={26} color="#A8CBFF" />
          )
        }
        style={{ marginBottom: 14 }}
      >
        <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row' }}>
          <StatusBadge value={analysisResult.severity} type="severity" />
        </View>
      </CivicHeroBanner>

      {/* Confidence card */}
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
        <View
          style={{
            flexDirection: isRTL ? 'row-reverse' : 'row',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
          }}
        >
          <View style={{ alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
            <Text style={{ color: palette.textMuted, fontSize: 12, fontFamily: FONTS.medium }}>
              {t.confidence}
            </Text>
            <Text
              style={{
                color: lowConfidence ? BRAND.warning : palette.primary,
                fontSize: 28,
                fontFamily: FONTS.extrabold,
                marginTop: 2,
              }}
            >
              {analysisResult.confidence}%
            </Text>
          </View>
          <Text style={{ color: palette.textSecondary, fontSize: 12.5, fontFamily: FONTS.semibold }}>
            {confidenceLabel}
          </Text>
        </View>

        <View
          style={{
            backgroundColor: palette.primarySoft,
            marginTop: 14,
            height: 9,
            borderRadius: RADII.full,
            overflow: 'hidden',
          }}
        >
          <View
            style={{
              height: '100%',
              borderRadius: RADII.full,
              backgroundColor: lowConfidence ? BRAND.warning : palette.primary,
              width: `${analysisResult.confidence}%`,
            }}
          />
        </View>
      </View>

      {lowConfidence ? (
        <View
          style={{
            backgroundColor: palette.warningSoft,
            borderColor: palette.warningSoftBorder,
            borderWidth: 1,
            borderRadius: RADII.card,
            padding: 16,
            marginBottom: 14,
          }}
        >
          <Text
            style={{
              fontSize: 14.5,
              fontFamily: FONTS.bold,
              color: palette.warningSoftText,
              textAlign: isRTL ? 'right' : 'left',
            }}
          >
            {t.lowConf}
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
            {t.lowConfNotice}
          </Text>
        </View>
      ) : null}

      {analysisResult.secondaryIssues.length > 0 ? (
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
              fontSize: 15,
              fontFamily: FONTS.bold,
              color: palette.heading,
              textAlign: isRTL ? 'right' : 'left',
            }}
          >
            {t.multiTitle}
          </Text>
          <Text
            style={{
              color: palette.textMuted,
              marginTop: 10,
              fontSize: 11.5,
              fontFamily: FONTS.medium,
              textAlign: isRTL ? 'right' : 'left',
            }}
          >
            {t.primaryIssue}
          </Text>
          <Text
            style={{
              marginTop: 3,
              fontSize: 14,
              fontFamily: FONTS.bold,
              color: palette.heading,
              textAlign: isRTL ? 'right' : 'left',
            }}
          >
            {analysisResult.category}
          </Text>
          <Text
            style={{
              color: palette.textMuted,
              marginTop: 12,
              marginBottom: 10,
              fontSize: 11.5,
              fontFamily: FONTS.medium,
              textAlign: isRTL ? 'right' : 'left',
            }}
          >
            {t.pickSecondary}
          </Text>
          <View style={{ gap: 8 }}>
            {analysisResult.secondaryIssues.map((issue) => (
              <CivicButton
                key={issue}
                label={issue}
                variant="secondary"
                compact
                onPress={() => {
                  void analyzeDraft(issue);
                }}
              />
            ))}
          </View>
        </View>
      ) : null}

      <View
        style={[
          {
            backgroundColor: palette.surface,
            borderColor: palette.border,
            borderWidth: 1,
            borderRadius: RADII.card,
            overflow: 'hidden',
            marginBottom: 14,
          },
          createShadow('card', palette.shadowColor),
        ]}
      >
        <Row
          label={t.severityLabel}
          value={`${analysisResult.severity} — ${analysisResult.severityReason}`}
          icon={<AlertTriangle size={17} color={palette.primarySoftText} />}
          isRTL={isRTL}
        />
        <Row
          label={t.deptLabel}
          value={analysisResult.department}
          icon={<ShieldCheck size={17} color={palette.primarySoftText} />}
          isRTL={isRTL}
        />
        <Row
          label={t.explainLabel}
          value={analysisResult.explanation}
          icon={<Sparkles size={17} color={palette.aiSoftText} />}
          iconBg={palette.aiSoft}
          isRTL={isRTL}
        />
        <Row
          label={t.actionLabel}
          value={analysisResult.recommendedAction}
          icon={<ShieldCheck size={17} color={palette.tealSoftText} />}
          iconBg={palette.tealSoft}
          isRTL={isRTL}
        />
        <Row
          label={t.locationLabel}
          value={`${t.verifiedPrefix} · ${draft.area}`}
          icon={<MapPin size={17} color={palette.primarySoftText} />}
          isRTL={isRTL}
          last
        />
      </View>

      <View
        style={{
          backgroundColor: palette.aiSoft,
          borderColor: palette.aiSoftBorder,
          borderWidth: 1,
          borderRadius: RADII.md,
          paddingHorizontal: 14,
          paddingVertical: 11,
          marginBottom: 18,
        }}
      >
        <Text
          style={{
            color: palette.aiSoftText,
            fontSize: 12,
            fontFamily: FONTS.semibold,
            textAlign: isRTL ? 'right' : 'left',
            lineHeight: 18,
          }}
        >
          {t.disclaimer}
        </Text>
      </View>

      {lowConfidence ? (
        <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 10 }}>
          <CivicButton
            label={t.retake}
            variant="secondary"
            onPress={() => router.replace('/(tabs)/report')}
            style={{ flex: 1 }}
          />
          <CivicButton
            label={t.manualSubmit}
            onPress={() => router.push('/report/success')}
            style={{ flex: 1 }}
          />
        </View>
      ) : (
        <CivicButton
          label={t.submit}
          onPress={() => router.push('/report/success')}
          isRTL={isRTL}
        />
      )}
    </Screen>
  );
}

function Row({
  label,
  value,
  icon,
  iconBg,
  isRTL,
  last,
}: {
  label: string;
  value: string;
  icon: ReactNode;
  iconBg?: string;
  isRTL: boolean;
  last?: boolean;
}) {
  const { palette } = useAppTheme();
  return (
    <View
      style={{
        flexDirection: isRTL ? 'row-reverse' : 'row',
        alignItems: 'flex-start',
        gap: 12,
        padding: 15,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: palette.borderSubtle,
      }}
    >
      <View
        style={{
          backgroundColor: iconBg ?? palette.primarySoft,
          width: 36,
          height: 36,
          borderRadius: RADII.input,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {icon}
      </View>
      <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
        <Text style={{ color: palette.textMuted, fontSize: 11.5, fontFamily: FONTS.medium }}>
          {label}
        </Text>
        <Text
          style={{
            marginTop: 3,
            fontSize: 13.5,
            fontFamily: FONTS.bold,
            color: palette.text,
            textAlign: isRTL ? 'right' : 'left',
            lineHeight: 20,
          }}
        >
          {value}
        </Text>
      </View>
    </View>
  );
}
