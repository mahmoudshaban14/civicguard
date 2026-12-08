import { Text, View } from 'react-native';
import { Check } from 'lucide-react-native';

import { useLanguage } from '@/lib/LanguageContext';
import { useAppTheme } from '@/lib/ThemeContext';
import type { ReportStatus } from '@/lib/civicguard-data';
import { FONTS } from '@/lib/theme';

const STEPS_EN = [
  'Reported',
  'AI Analysis',
  'Assigned to Department',
  'In Progress',
  'Resolved',
] as const;

const STEPS_AR = [
  'تم تسجيل البلاغ',
  'تحليل الذكاء الاصطناعي',
  'توجيه للجهة المختصة',
  'جاري التنفيذ',
  'تم حل المشكلة',
] as const;

function activeIndex(status: ReportStatus) {
  if (status === 'Reported') return 1;
  if (status === 'Assigned') return 2;
  if (status === 'In Progress') return 3;
  return 4;
}

export function Timeline({ status }: { status: ReportStatus }) {
  const { lang } = useLanguage();
  const { palette } = useAppTheme();
  const isRTL = lang === 'ar';
  const steps = isRTL ? STEPS_AR : STEPS_EN;
  const current = activeIndex(status);

  return (
    <View>
      {steps.map((step, index) => {
        const complete = index < current || status === 'Resolved';
        const active = index === current && status !== 'Resolved';
        const dotColor = status === 'Resolved' ? palette.teal : palette.primary;

        return (
          <View
            key={step}
            style={{
              flexDirection: isRTL ? 'row-reverse' : 'row',
              alignItems: 'flex-start',
            }}
          >
            <View style={{ alignItems: 'center' }}>
              <View
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: complete
                    ? dotColor
                    : active
                      ? palette.primarySoft
                      : palette.surfaceSubtle,
                  borderWidth: complete ? 0 : active ? 2 : 1,
                  borderColor: active ? palette.primary : palette.border,
                }}
              >
                {complete ? (
                  <Check size={14} color="#FFFFFF" strokeWidth={3} />
                ) : active ? (
                  <View
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: palette.primary,
                    }}
                  />
                ) : null}
              </View>

              {index < steps.length - 1 ? (
                <View
                  style={{
                    width: 2,
                    height: 34,
                    backgroundColor: index < current ? dotColor : palette.border,
                  }}
                />
              ) : null}
            </View>

            <Text
              style={{
                flex: 1,
                paddingTop: 4,
                marginHorizontal: 12,
                fontSize: 13.5,
                fontFamily: complete || active ? FONTS.bold : FONTS.medium,
                color: complete || active ? palette.heading : palette.textMuted,
                textAlign: isRTL ? 'right' : 'left',
              }}
            >
              {step}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
