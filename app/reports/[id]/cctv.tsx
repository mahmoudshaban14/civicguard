import { useState } from 'react';
import { Animated, Text, View } from 'react-native';
import { Camera, Check, Play, Radio, X } from 'lucide-react-native';

import { AppHeader } from '@/components/civic/AppHeader';
import { CivicButton } from '@/components/civic/CivicButton';
import { Screen } from '@/components/civic/Screen';
import { useLanguage } from '@/lib/LanguageContext';
import { useAppTheme } from '@/lib/ThemeContext';
import { BRAND, FONTS, RADII, createShadow } from '@/lib/theme';

export default function CCTVScreen() {
  const { lang } = useLanguage();
  const { palette } = useAppTheme();
  const isRTL = lang === 'ar';

  const [status, setStatus] = useState<'Available' | 'Incident Confirmed' | 'Rejected'>('Available');
  const [reviewing, setReviewing] = useState(false);
  const [scan] = useState(() => new Animated.Value(0));

  const review = () => {
    setReviewing(true);
    scan.setValue(0);
    Animated.loop(
      Animated.sequence([
        Animated.timing(scan, { toValue: 1, duration: 1400, useNativeDriver: true }),
        Animated.timing(scan, { toValue: 0, duration: 1400, useNativeDriver: true }),
      ]),
      { iterations: 3 },
    ).start(() => setReviewing(false));
  };

  const t = {
    ar: {
      title: 'التحقق عبر الكاميرات',
      eyebrow: 'كاميرات البلدية · بث تجريبي',
      camName: 'كاميرا قريبة · CAM-001',
      distance: 'على بُعد 120 متر',
      online: 'متصلة',
      simBadge: 'محاكاة',
      statusLabel: 'حالة التحقق',
      statuses: {
        Available: 'متاحة للفحص',
        'Incident Confirmed': 'تم تأكيد البلاغ',
        Rejected: 'مرفوض',
      },
      reviewing: 'جاري فحص التسجيل...',
      reviewBtn: 'مراجعة التسجيل',
      confirm: 'تأكيد',
      reject: 'رفض',
    },
    en: {
      title: 'Incident Verification',
      eyebrow: 'CCTV · MUNICIPAL FEED',
      camName: 'Nearby CCTV · CAM-001',
      distance: '120m away',
      online: 'Online',
      simBadge: 'SIMULATION',
      statusLabel: 'Verification Status',
      statuses: {
        Available: 'Available',
        'Incident Confirmed': 'Incident Confirmed',
        Rejected: 'Rejected',
      },
      reviewing: 'Reviewing Footage…',
      reviewBtn: 'Review Footage',
      confirm: 'Confirm',
      reject: 'Reject',
    },
  }[lang];

  return (
    <Screen>
      <AppHeader title={t.title} eyebrow={t.eyebrow} showBack />

      <View
        style={[
          {
            backgroundColor: palette.surface,
            borderColor: palette.border,
            borderWidth: 1,
            borderRadius: RADII.card,
            padding: 15,
            marginBottom: 14,
            flexDirection: isRTL ? 'row-reverse' : 'row',
            alignItems: 'center',
            gap: 12,
          },
          createShadow('card', palette.shadowColor),
        ]}
      >
        <View
          style={{
            backgroundColor: palette.primarySoft,
            width: 46,
            height: 46,
            borderRadius: RADII.md,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Camera size={22} color={palette.primarySoftText} />
        </View>
        <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
          <Text style={{ fontFamily: FONTS.bold, fontSize: 14.5, color: palette.heading }}>
            {t.camName}
          </Text>
          <Text style={{ color: palette.textMuted, marginTop: 3, fontSize: 12.5, fontFamily: FONTS.medium }}>
            {t.distance}
          </Text>
        </View>
        <View
          style={{
            flexDirection: isRTL ? 'row-reverse' : 'row',
            alignItems: 'center',
            gap: 5,
            backgroundColor: palette.tealSoft,
            paddingHorizontal: 10,
            paddingVertical: 5,
            borderRadius: RADII.pill,
          }}
        >
          <Radio size={13} color={palette.tealSoftText} />
          <Text style={{ color: palette.tealSoftText, fontSize: 11.5, fontFamily: FONTS.bold }}>
            {t.online}
          </Text>
        </View>
      </View>

      <View
        style={{
          backgroundColor: BRAND.navyDeep,
          borderRadius: RADII.card,
          height: 240,
          overflow: 'hidden',
          position: 'relative',
          borderWidth: 1,
          borderColor: BRAND.navyActive,
        }}
      >
        <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
          <Camera size={48} color="#4A6B94" />
          <Text style={{ marginTop: 10, fontSize: 11.5, fontFamily: FONTS.semibold, color: BRAND.sidebarMuted }}>
            CAM-001 · MOCK STREET FEED
          </Text>
        </View>

        <View
          style={{
            position: 'absolute',
            top: 14,
            left: 14,
            backgroundColor: BRAND.danger,
            borderRadius: RADII.xs,
            paddingHorizontal: 8,
            paddingVertical: 4,
          }}
        >
          <Text style={{ fontSize: 10, fontFamily: FONTS.extrabold, color: '#FFFFFF' }}>
            {t.simBadge}
          </Text>
        </View>

        {reviewing ? (
          <Animated.View
            style={{
              transform: [
                { translateY: scan.interpolate({ inputRange: [0, 1], outputRange: [0, 236] }) },
              ],
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: 3,
              backgroundColor: BRAND.blue,
            }}
          />
        ) : null}

        <View style={{ position: 'absolute', bottom: 14, left: 14 }}>
          <Text style={{ fontSize: 11.5, fontFamily: FONTS.semibold, color: '#CBD5E1' }}>
            2026-04-21 10:42:16
          </Text>
        </View>
      </View>

      <View
        style={[
          {
            backgroundColor: palette.surface,
            borderColor: palette.border,
            borderWidth: 1,
            borderRadius: RADII.card,
            padding: 18,
            marginVertical: 14,
            alignItems: isRTL ? 'flex-end' : 'flex-start',
          },
          createShadow('card', palette.shadowColor),
        ]}
      >
        <Text style={{ color: palette.textMuted, fontSize: 12, fontFamily: FONTS.medium }}>
          {t.statusLabel}
        </Text>
        <Text style={{ marginTop: 4, fontSize: 17, fontFamily: FONTS.bold, color: palette.heading }}>
          {t.statuses[status]}
        </Text>
      </View>

      <CivicButton
        label={reviewing ? t.reviewing : t.reviewBtn}
        onPress={review}
        disabled={reviewing}
        isRTL={isRTL}
        icon={<Play size={16} color="#FFFFFF" />}
        style={{ marginBottom: 10 }}
      />

      <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 10 }}>
        <CivicButton
          label={t.confirm}
          variant="secondary"
          isRTL={isRTL}
          icon={<Check size={17} color={BRAND.teal} />}
          onPress={() => setStatus('Incident Confirmed')}
          style={{ flex: 1 }}
        />
        <CivicButton
          label={t.reject}
          variant="secondary"
          isRTL={isRTL}
          icon={<X size={17} color={BRAND.danger} />}
          onPress={() => setStatus('Rejected')}
          style={{ flex: 1 }}
        />
      </View>
    </Screen>
  );
}
