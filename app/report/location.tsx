import { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import * as Location from 'expo-location';
import { Crosshair, MapPin } from 'lucide-react-native';
import { router } from 'expo-router';

import MapView from '@/components/MapView';
import { AppHeader } from '@/components/civic/AppHeader';
import { CivicButton } from '@/components/civic/CivicButton';
import { Screen } from '@/components/civic/Screen';
import { NEW_CAIRO_REGION } from '@/lib/civicguard-data';
import { useCivicGuard } from '@/lib/civicguard-store';
import { useLanguage } from '@/lib/LanguageContext';
import { useAppTheme } from '@/lib/ThemeContext';
import { BRAND, FONTS, RADII, createShadow } from '@/lib/theme';

export default function ReportLocationScreen() {
  const { draft, updateDraft } = useCivicGuard();
  const [locating, setLocating] = useState(false);
  const { lang } = useLanguage();
  const { palette } = useAppTheme();
  const isRTL = lang === 'ar';

  const t = {
    ar: {
      title: 'أين تقع المشكلة؟',
      eyebrow: 'الخطوة 2 من 3 · الموقع الجغرافي',
      currentLoc: 'الموقع المحدد',
      lat: 'خط العرض',
      lng: 'خط الطول',
      useGps: 'استخدام موقعي عبر GPS',
      locating: 'جاري تحديد الموقع...',
      confirm: 'تأكيد الموقع',
      permTitle: 'استخدام الموقع الافتراضي',
      permMsg: 'لم يتم منح إذن الموقع، سيتم استخدام إحداثيات القاهرة الجديدة الافتراضية.',
    },
    en: {
      title: 'Where is the problem?',
      eyebrow: 'STEP 2 OF 3 · LOCATION',
      currentLoc: 'Current Location',
      lat: 'Latitude',
      lng: 'Longitude',
      useGps: 'Use My GPS',
      locating: 'Locating...',
      confirm: 'Confirm Location',
      permTitle: 'Using default location',
      permMsg: 'Location access was not granted. Default New Cairo coordinates will be used.',
    },
  }[lang];

  const locate = async () => {
    setLocating(true);
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.granted) {
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      updateDraft({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        area: isRTL ? 'موقع الـ GPS الحالي' : 'Current GPS location',
      });
    } else {
      Alert.alert(t.permTitle, t.permMsg);
    }
    setLocating(false);
  };

  const coordinate = { latitude: draft.latitude, longitude: draft.longitude };

  return (
    <Screen scroll={false}>
      <AppHeader title={t.title} eyebrow={t.eyebrow} showBack />

      <View
        style={[
          {
            flex: 1,
            overflow: 'hidden',
            borderRadius: RADII.card,
            borderWidth: 1,
            borderColor: palette.border,
          },
          createShadow('card', palette.shadowColor),
        ]}
      >
        <MapView
          initialRegion={{ ...NEW_CAIRO_REGION, ...coordinate }}
          markers={[{ id: 'draft', coordinate, title: t.currentLoc, color: BRAND.danger }]}
          showsUserLocation
          style={{ flex: 1 }}
        />
      </View>

      <View
        style={[
          {
            backgroundColor: palette.surface,
            borderColor: palette.border,
            borderWidth: 1,
            borderRadius: RADII.card,
            padding: 16,
            marginTop: -18,
            marginHorizontal: 8,
          },
          createShadow('elevated', palette.shadowColor),
        ]}
      >
        <View
          style={{
            flexDirection: isRTL ? 'row-reverse' : 'row',
            alignItems: 'center',
            gap: 12,
            marginBottom: 14,
          }}
        >
          <View
            style={{
              width: 42,
              height: 42,
              borderRadius: RADII.md,
              backgroundColor: palette.primarySoft,
              borderWidth: 1,
              borderColor: palette.primarySoftBorder,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <MapPin size={20} color={palette.primarySoftText} />
          </View>
          <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
            <Text style={{ fontSize: 11.5, fontFamily: FONTS.medium, color: palette.textMuted }}>
              {t.currentLoc}
            </Text>
            <Text
              style={{
                fontSize: 14,
                fontFamily: FONTS.bold,
                color: palette.heading,
                marginTop: 2,
              }}
              numberOfLines={1}
            >
              {draft.area}
            </Text>
          </View>
        </View>

        <View
          style={{
            flexDirection: isRTL ? 'row-reverse' : 'row',
            backgroundColor: palette.surfaceSubtle,
            borderRadius: RADII.input,
            padding: 10,
            borderWidth: 1,
            borderColor: palette.borderSubtle,
            marginBottom: 14,
          }}
        >
          <Data label={t.lat} value={draft.latitude.toFixed(5)} isRTL={isRTL} />
          <Data label={t.lng} value={draft.longitude.toFixed(5)} isRTL={isRTL} />
        </View>

        <CivicButton
          label={locating ? t.locating : t.useGps}
          variant="secondary"
          loading={locating}
          isRTL={isRTL}
          icon={<Crosshair size={17} color={palette.primary} />}
          onPress={() => void locate()}
        />
      </View>

      <CivicButton
        label={t.confirm}
        isRTL={isRTL}
        onPress={() => router.push('/report/description')}
        style={{ marginTop: 14, marginBottom: 16 }}
      />
    </Screen>
  );
}

function Data({ label, value, isRTL }: { label: string; value: string; isRTL: boolean }) {
  const { palette } = useAppTheme();
  return (
    <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
      <Text style={{ color: palette.textMuted, fontSize: 11, fontFamily: FONTS.medium }}>
        {label}
      </Text>
      <Text
        style={{
          color: palette.heading,
          marginTop: 2,
          fontSize: 13,
          fontFamily: FONTS.bold,
          writingDirection: 'ltr',
        }}
      >
        {value}
      </Text>
    </View>
  );
}
