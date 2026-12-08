import { useEffect, useState } from 'react';
import { Animated, Easing, Text, View } from 'react-native';
import { Check, Cpu } from 'lucide-react-native';
import { router } from 'expo-router';

import { SafeAreaView } from '@/components/ui/primitives/SafeAreaView';
import { LinearGradient } from '@/components/ui/primitives/LinearGradient';
import { useCivicGuard } from '@/lib/civicguard-store';
import { useLanguage } from '@/lib/LanguageContext';
import { BRAND, FONTS, RADII } from '@/lib/theme';

const STEPS_EN = [
  'Analyzing image...',
  'Detecting problem...',
  'Checking location...',
  'Determining responsible department...',
];

const STEPS_AR = [
  'جاري تحليل الصورة...',
  'التعرف على نوع المشكلة...',
  'مراجعة الموقع الجغرافي...',
  'تحديد الجهة المختصة بالحل...',
];

export default function AnalyzingScreen() {
  const { analyzeDraft } = useCivicGuard();
  const { lang } = useLanguage();
  const isRTL = lang === 'ar';
  const steps = isRTL ? STEPS_AR : STEPS_EN;

  const [active, setActive] = useState(0);
  const [pulse] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 700,
          easing: Easing.inOut((v) => Easing.ease(v)),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 700,
          easing: Easing.inOut((v) => Easing.ease(v)),
          useNativeDriver: true,
        }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [pulse]);

  useEffect(() => {
    const analysis = analyzeDraft();
    const interval = setInterval(
      () => setActive((value) => Math.min(value + 1, steps.length)),
      650,
    );
    const done = setTimeout(() => {
    void analysis
  .catch((err) => console.warn('analyzeDraft failed:', err))
  .finally(() => router.replace('/report/result')); 
    }, 3900);
    return () => {
      clearInterval(interval);
      clearTimeout(done);
    };
  }, [analyzeDraft, steps.length]);

  return (
    <LinearGradient colors={[BRAND.navyDeep, BRAND.navy]} style={{ flex: 1 }}>
      <SafeAreaView
        style={{ flex: 1, paddingHorizontal: 24, justifyContent: 'center', alignItems: 'center' }}
        edges={['top', 'bottom']}
      >
        <Animated.View
          style={{
            transform: [
              { scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.1] }) },
            ],
            opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }),
            marginBottom: 28,
            width: 96,
            height: 96,
            borderRadius: 28,
            backgroundColor: 'rgba(52, 120, 246, 0.25)',
            borderWidth: 1.5,
            borderColor: 'rgba(168, 203, 255, 0.38)',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Cpu size={42} color="#FFFFFF" />
        </Animated.View>

        <Text
          style={{
            fontSize: 22,
            fontFamily: FONTS.extrabold,
            color: '#FFFFFF',
            textAlign: 'center',
          }}
        >
          {isRTL ? 'التحليل الذكي — نموذج الرؤية' : 'AI Analysis — Vision Model'}
        </Text>
        <Text
          style={{
            marginTop: 8,
            fontSize: 13.5,
            fontFamily: FONTS.medium,
            color: '#A8CBFF',
            textAlign: 'center',
          }}
        >
          {isRTL ? 'محرك الفحص البلدي الذكي' : 'Municipal Vision Analysis'}
        </Text>

        <View
          style={{
            marginTop: 34,
            width: '100%',
            maxWidth: 380,
            backgroundColor: 'rgba(255, 255, 255, 0.06)',
            borderRadius: RADII.card,
            borderWidth: 1,
            borderColor: 'rgba(255, 255, 255, 0.12)',
            padding: 18,
            gap: 14,
          }}
        >
          {steps.map((step, index) => {
            const doneStep = index < active;
            const currentStep = index === active;
            return (
              <View
                key={step}
                style={{
                  flexDirection: isRTL ? 'row-reverse' : 'row',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <View
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 14,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: doneStep
                      ? BRAND.teal
                      : currentStep
                        ? '#FFFFFF'
                        : 'rgba(255, 255, 255, 0.12)',
                  }}
                >
                  {doneStep ? (
                    <Check size={15} color="#FFFFFF" strokeWidth={3} />
                  ) : (
                    <View
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: 4,
                        backgroundColor: currentStep ? BRAND.blue : 'rgba(255, 255, 255, 0.35)',
                      }}
                    />
                  )}
                </View>

                <Text
                  style={{
                    flex: 1,
                    fontSize: 14,
                    fontFamily: index <= active ? FONTS.semibold : FONTS.regular,
                    color: index <= active ? '#FFFFFF' : 'rgba(255, 255, 255, 0.42)',
                    textAlign: isRTL ? 'right' : 'left',
                  }}
                >
                  {step}
                </Text>
              </View>
            );
          })}
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}
