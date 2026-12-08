import React, { useRef, useState } from 'react';
import {
  Dimensions,
  FlatList,
  Platform,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ArrowLeft, ArrowRight, Camera, Globe, HeartHandshake, ShieldCheck } from 'lucide-react-native';

import { SafeAreaView } from '@/components/ui/primitives/SafeAreaView';
import { BrandMark } from '@/components/civic/BrandMark';
import { CivicButton } from '@/components/civic/CivicButton';
import { useLanguage } from '@/lib/LanguageContext';
import { useAppTheme } from '@/lib/ThemeContext';
import { BRAND, FONTS, RADII, createShadow } from '@/lib/theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const SLIDES = [
  {
    id: '1',
    eyebrowAr: 'توثيق ذكي وسريع',
    eyebrowEn: 'INSTANT AI CAPTURE',
    titleAr: 'وثّق المشكلة في ثوانٍ',
    titleEn: 'Report Issues Instantly',
    descAr: 'التقط صورة للخلل أو الخطر في منطقتك وسيقوم النظام بتحديد الموقع وتحليل البلاغ تلقائياً.',
    descEn: 'Capture any civic hazard in your neighborhood and let AI classify it with your exact GPS coordinates.',
    icon: Camera,
    accent: BRAND.gold,
    softBg: '#FBF5E6',
    softBgDark: '#262015',
    softBorder: '#E5D29F',
    softBorderDark: '#5C481E',
  },
  {
    id: '2',
    eyebrowAr: 'توجيه مباشر للجهات',
    eyebrowEn: 'DIRECT MUNICIPAL ROUTING',
    titleAr: 'صوتك يصل للجهة المختصة',
    titleEn: 'Direct to Authorities',
    descAr: 'يتم توجيه بلاغك مباشرة لإدارة الصيانة المختصة مع متابعة لحظية لحالة الطلب حتى الحل.',
    descEn: 'Reports route directly to the responsible municipal department with live status updates until resolution.',
    icon: ShieldCheck,
    accent: BRAND.teal,
    softBg: '#E8F5F1',
    softBgDark: '#102F2A',
    softBorder: '#B6DFD3',
    softBorderDark: '#1D594E',
  },
  {
    id: '3',
    eyebrowAr: 'شراكة مجتمعية',
    eyebrowEn: 'CIVIC COLLABORATION',
    titleAr: 'معاً لبناء مدينة أفضل',
    titleEn: 'Shape Your City Future',
    descAr: 'مشاركتك الفعالة تساعد في تحسين البنية التحتية والارتقاء بمستوى الخدمات والأمان العام.',
    descEn: 'Your participation accelerates infrastructure maintenance and keeps neighborhoods safe and well-lit.',
    icon: HeartHandshake,
    accent: BRAND.navy,
    softBg: '#EEF2FA',
    softBgDark: '#182C4A',
    softBorder: '#D3DFF4',
    softBorderDark: '#2E4C7A',
  },
];

export default function OnboardingScreen() {
  const router = useRouter();
  const { lang, toggleLanguage } = useLanguage();
  const { palette, isDark } = useAppTheme();
  const [currentIndex, setCurrentIndex] = useState(0);
  const flatListRef = useRef<FlatList>(null);
  const isRTL = lang === 'ar';

  const finishOnboarding = async () => {
    try {
      await AsyncStorage.setItem('@has_seen_onboarding_v1_0_4', 'true');
    } catch (e) {
      console.error('Error saving onboarding state:', e);
    }
    router.replace('/auth/login');
  };

  const handleNext = () => {
    if (currentIndex < SLIDES.length - 1) {
      const nextIndex = currentIndex + 1;
      setCurrentIndex(nextIndex);
      flatListRef.current?.scrollToOffset({
        offset: nextIndex * SCREEN_WIDTH,
        animated: true,
      });
    } else {
      void finishOnboarding();
    }
  };

  const isLast = currentIndex === SLIDES.length - 1;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }} edges={['top', 'bottom']}>
      {/* Top Bar: Brand + Language + Skip */}
      <View
        style={{
          paddingHorizontal: 22,
          paddingTop: 14,
          paddingBottom: 8,
          flexDirection: isRTL ? 'row-reverse' : 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          zIndex: 10,
        }}
      >
        <BrandMark
          size={38}
          withWordmark
          subtitle={isRTL ? 'بوابة المواطن' : 'CITIZEN PORTAL'}
          isRTL={isRTL}
        />

        <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
          <TouchableOpacity
            onPress={toggleLanguage}
            activeOpacity={0.8}
            style={{
              backgroundColor: palette.surface,
              borderWidth: 1,
              borderColor: palette.border,
              borderRadius: RADII.pill,
              paddingVertical: 6,
              paddingHorizontal: 11,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
            }}
          >
            <Globe size={13} color={palette.primary} />
            <Text style={{ color: palette.heading, fontFamily: FONTS.bold, fontSize: 12 }}>
              {isRTL ? 'EN' : 'عربي'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => void finishOnboarding()} style={{ paddingVertical: 6, paddingHorizontal: 8 }}>
            <Text style={{ color: palette.textMuted, fontFamily: FONTS.bold, fontSize: 13 }}>
              {isRTL ? 'تخطي' : 'Skip'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Slides */}
      <FlatList
        ref={flatListRef}
        data={SLIDES}
        horizontal
        pagingEnabled
        scrollEnabled={Platform.OS !== 'web'}
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => {
          const index = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
          setCurrentIndex(index);
        }}
        keyExtractor={(item) => item.id}
        getItemLayout={(_, index) => ({
          length: SCREEN_WIDTH,
          offset: SCREEN_WIDTH * index,
          index,
        })}
        renderItem={({ item }) => {
          const IconComponent = item.icon;
          const badgeBg = isDark ? item.softBgDark : item.softBg;
          const badgeBorder = isDark ? item.softBorderDark : item.softBorder;
          const iconColor = isDark && item.accent === BRAND.navy ? '#9DC7FF' : item.accent;

          return (
            <View
              style={{
                width: SCREEN_WIDTH,
                paddingHorizontal: 24,
                justifyContent: 'center',
                alignItems: 'center',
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
                    paddingVertical: 36,
                    paddingHorizontal: 26,
                    alignItems: 'center',
                  },
                  createShadow('auth', palette.shadowColor),
                ]}
              >
                <View
                  style={{
                    width: 112,
                    height: 112,
                    borderRadius: 28,
                    backgroundColor: badgeBg,
                    borderWidth: 1.5,
                    borderColor: badgeBorder,
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: 24,
                  }}
                >
                  <IconComponent size={50} color={iconColor} strokeWidth={1.9} />
                </View>

                <Text
                  style={{
                    fontSize: 10.5,
                    fontFamily: FONTS.extrabold,
                    color: iconColor,
                    letterSpacing: isRTL ? 0 : 1.5,
                    textTransform: isRTL ? 'none' : 'uppercase',
                    marginBottom: 8,
                    textAlign: 'center',
                  }}
                >
                  {isRTL ? item.eyebrowAr : item.eyebrowEn}
                </Text>

                <Text
                  style={{
                    fontSize: 23,
                    fontFamily: FONTS.extrabold,
                    color: palette.heading,
                    textAlign: 'center',
                    marginBottom: 10,
                    letterSpacing: isRTL ? 0 : -0.4,
                  }}
                >
                  {isRTL ? item.titleAr : item.titleEn}
                </Text>

                <Text
                  style={{
                    fontSize: 14,
                    fontFamily: FONTS.regular,
                    color: palette.textSecondary,
                    textAlign: 'center',
                    lineHeight: 22,
                  }}
                >
                  {isRTL ? item.descAr : item.descEn}
                </Text>
              </View>
            </View>
          );
        }}
      />

      {/* Bottom Controls */}
      <View
        style={{
          paddingHorizontal: 26,
          paddingBottom: 28,
          paddingTop: 12,
          flexDirection: isRTL ? 'row-reverse' : 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 6 }}>
          {SLIDES.map((slide, index) => (
            <TouchableOpacity
              key={slide.id}
              onPress={() => {
                setCurrentIndex(index);
                flatListRef.current?.scrollToOffset({
                  offset: index * SCREEN_WIDTH,
                  animated: true,
                });
              }}
              hitSlop={8}
            >
              <View
                style={{
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: currentIndex === index ? palette.primary : palette.inputBorder,
                  width: currentIndex === index ? 26 : 8,
                }}
              />
            </TouchableOpacity>
          ))}
        </View>

        <CivicButton
          label={isLast ? (isRTL ? 'ابدأ الآن' : 'Get Started') : (isRTL ? 'التالي' : 'Next')}
          onPress={handleNext}
          isRTL={isRTL}
          icon={
            isRTL ? (
              <ArrowLeft size={18} color="#FFFFFF" />
            ) : (
              <ArrowRight size={18} color="#FFFFFF" />
            )
          }
          style={{ paddingHorizontal: 22 }}
        />
      </View>
    </SafeAreaView>
  );
}
