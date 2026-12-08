import { useCallback, useEffect, useState } from 'react';
import { Animated, Text, View } from 'react-native';
import { Activity, ShieldAlert, Zap } from 'lucide-react-native';

import { AppHeader } from '@/components/civic/AppHeader';
import { CivicButton } from '@/components/civic/CivicButton';
import { CivicHeroBanner } from '@/components/civic/CivicHeroBanner';
import { Screen } from '@/components/civic/Screen';
import { useLanguage } from '@/lib/LanguageContext';
import { useAppTheme } from '@/lib/ThemeContext';
import { BRAND, FONTS, RADII, createShadow } from '@/lib/theme';

const LEVELS = [120, 450, 1200, 2500];

export default function SecurityMonitorScreen() {
  const { lang } = useLanguage();
  const { palette } = useAppTheme();
  const isRTL = lang === 'ar';

  const [index, setIndex] = useState(0);
  const [running, setRunning] = useState(false);
  const [pulse] = useState(() => new Animated.Value(1));

  const animatePulse = useCallback(() => {
    Animated.sequence([
      Animated.timing(pulse, { toValue: 1.08, duration: 180, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 1, duration: 180, useNativeDriver: true }),
    ]).start();
  }, [pulse]);

  useEffect(() => {
    if (!running) return () => {};
    const timer = setInterval(
      () =>
        setIndex((current) => {
          if (current >= LEVELS.length - 1) {
            setRunning(false);
            clearInterval(timer);
            return current;
          }
          animatePulse();
          return current + 1;
        }),
      650,
    );
    return () => clearInterval(timer);
  }, [animatePulse, running]);

  const triggered = index === 3;

  const simulate = () => {
    animatePulse();
    setIndex(0);
    setRunning(true);
  };

  return (
    <Screen>
      <AppHeader
        title={isRTL ? 'مراقب أمان API' : 'API Security Monitor'}
        eyebrow={isRTL ? 'مراقبة الحركة' : 'TRAFFIC MONITOR'}
        showBack
      />

      <CivicHeroBanner
        eyebrow={running ? (isRTL ? 'تحليل التدفق' : 'ANALYZING INFLUX') : isRTL ? 'حركة مباشرة' : 'LIVE TRAFFIC'}
        title={isRTL ? 'الطلبات في الدقيقة' : 'Requests per minute'}
        variant={triggered ? 'danger' : 'command'}
        isRTL={isRTL}
        icon={<Activity size={26} color="#FFFFFF" />}
        style={{ marginBottom: 14 }}
      >
        <Animated.View style={{ transform: [{ scale: pulse }] }}>
          <Text
            style={{
              fontSize: 34,
              fontFamily: FONTS.extrabold,
              color: '#FFFFFF',
              textAlign: isRTL ? 'right' : 'left',
              marginBottom: 14,
            }}
          >
            {LEVELS[index].toLocaleString()}
          </Text>
        </Animated.View>

        <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 6 }}>
          {LEVELS.map((level, i) => (
            <View
              key={level}
              style={{
                flex: 1,
                height: 7,
                borderRadius: 4,
                backgroundColor:
                  i <= index
                    ? triggered
                      ? '#FECACA'
                      : BRAND.tealBright
                    : 'rgba(255, 255, 255, 0.16)',
              }}
            />
          ))}
        </View>
      </CivicHeroBanner>

      {triggered ? (
        <View
          style={{
            backgroundColor: palette.dangerSoft,
            borderColor: palette.dangerSoftBorder,
            borderWidth: 1,
            borderRadius: RADII.card,
            padding: 18,
            marginBottom: 16,
          }}
        >
          <View
            style={{
              flexDirection: isRTL ? 'row-reverse' : 'row',
              alignItems: 'center',
              gap: 10,
              marginBottom: 14,
            }}
          >
            <ShieldAlert size={22} color={palette.dangerSoftText} />
            <Text style={{ fontSize: 16, fontFamily: FONTS.extrabold, color: palette.dangerSoftText }}>
              {isRTL ? 'تم تفعيل تقييد المعدل' : 'Rate Limit Triggered'}
            </Text>
          </View>
          <View style={{ gap: 10 }}>
            <Row label={isRTL ? 'الاستجابة' : 'Response'} value="HTTP 429 · Too Many Requests" isRTL={isRTL} />
            <Row label={isRTL ? 'الطلبات المحجوبة' : 'Blocked Requests'} value="1,842" isRTL={isRTL} />
            <Row label={isRTL ? 'الحالة' : 'Status'} value={isRTL ? 'تقييد مؤقت' : 'Temporarily Throttled'} isRTL={isRTL} />
            <Row label={isRTL ? 'الحدث الأمني' : 'Security Event'} value={isRTL ? 'رصد تدفق طلبات غير طبيعي' : 'Request Flooding Detected'} isRTL={isRTL} />
            <Row label={isRTL ? 'الإجراء' : 'Action'} value={isRTL ? 'تقييد مؤقت للطلبات' : 'Temporary Request Throttling'} isRTL={isRTL} />
          </View>
        </View>
      ) : (
        <View
          style={[
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
              borderWidth: 1,
              borderRadius: RADII.card,
              padding: 18,
              marginBottom: 16,
              alignItems: isRTL ? 'flex-end' : 'flex-start',
            },
            createShadow('card', palette.shadowColor),
          ]}
        >
          <Text style={{ fontSize: 16, fontFamily: FONTS.bold, color: palette.heading }}>
            {isRTL ? 'حركة مرور طبيعية' : 'Normal traffic'}
          </Text>
          <Text
            style={{
              color: palette.textSecondary,
              marginTop: 6,
              fontSize: 13.5,
              fontFamily: FONTS.regular,
              textAlign: isRTL ? 'right' : 'left',
              lineHeight: 20,
            }}
          >
            {isRTL
              ? 'حجم الطلبات ضمن الحدود التشغيلية المسموح بها.'
              : 'Request volume is within the configured operational threshold.'}
          </Text>
        </View>
      )}

      <CivicButton
        label={
          running
            ? isRTL
              ? 'جاري المحاكاة...'
              : 'Simulating…'
            : isRTL
              ? 'محاكاة حركة مرور مشبوهة'
              : 'Simulate Suspicious Traffic'
        }
        onPress={simulate}
        disabled={running}
        isRTL={isRTL}
        icon={<Zap size={17} color="#FFFFFF" />}
      />

      <Text
        style={{
          color: palette.textMuted,
          marginTop: 14,
          textAlign: 'center',
          fontSize: 12,
          fontFamily: FONTS.medium,
          lineHeight: 18,
        }}
      >
        {isRTL
          ? 'بيانات محاكاة فقط. لا يوجد اتصال بمقيّد شبكة حقيقي ولا يتم توليد حركة مرور فعلية.'
          : 'Simulated telemetry only. No backend rate limiter is connected and no network traffic is generated.'}
      </Text>
    </Screen>
  );
}

function Row({ label, value, isRTL }: { label: string; value: string; isRTL: boolean }) {
  const { palette } = useAppTheme();
  return (
    <View
      style={{
        flexDirection: isRTL ? 'row-reverse' : 'row',
        justifyContent: 'space-between',
        gap: 12,
      }}
    >
      <Text style={{ color: palette.textSecondary, fontSize: 13, fontFamily: FONTS.medium }}>
        {label}
      </Text>
      <Text
        style={{
          flex: 1,
          textAlign: isRTL ? 'left' : 'right',
          fontSize: 13,
          fontFamily: FONTS.bold,
          color: palette.text,
        }}
      >
        {value}
      </Text>
    </View>
  );
}
