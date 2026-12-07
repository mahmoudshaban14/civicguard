import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Camera, CheckCircle2, Navigation, Send, Sparkles } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';

import { SafeAreaView } from '@/components/ui/primitives/SafeAreaView';
import { CivicButton } from '@/components/civic/CivicButton';
import { CivicInput } from '@/components/civic/CivicInput';
import { useCivicGuard } from '@/lib/civicguard-store';
import { useLanguage } from '@/lib/LanguageContext';
import { useAppTheme } from '@/lib/ThemeContext';
import { FONTS, RADII, createShadow } from '@/lib/theme';

export default function ReportScreen() {
  const router = useRouter();
  const { updateDraft, analyzeDraft, submitDraft, fetchReports } = useCivicGuard();
  const { lang } = useLanguage();
  const { palette } = useAppTheme();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [_category, setCategory] = useState('');
  const [locationCoords, setLocationCoords] = useState<{
    latitude: number;
    longitude: number;
    address: string;
  } | null>(null);
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);

  const isRTL = lang === 'ar';
  const textAlignStyle = isRTL ? ('right' as const) : ('left' as const);
  const flexDirectionStyle = isRTL ? ('row-reverse' as const) : ('row' as const);

  const t = {
    ar: {
      eyebrow: 'بلاغ مواطن جديد',
      title: 'تقديم بلاغ جديد',
      subtitle: 'قم بتوثيق المشكلة لمساعدة الجهات المختصة في حلها بسرعة',
      quickFillBtn: 'تعبئة سريعة',
      reportTitleLabel: 'عنوان البلاغ',
      reportTitlePlaceholder: 'مثال: حفرة رئيسية في شارع النصر',
      descLabel: 'تفاصيل المشكلة',
      descPlaceholder: 'اشرح المشكلة بالتفصيل...',
      locationLabel: 'الموقع الجغرافي',
      getLocationBtn: 'تحديد موقعي الحالي عبر الـ GPS',
      locatingText: 'جاري تحديد موقعك الجغرافي...',
      locationSet: 'تم تحديد الموقع بنجاح',
      uploadPhoto: 'إرفاق صورة البلاغ (إلزامي)',
      changePhoto: 'تغيير الصورة',
      submitBtn: 'إرسال البلاغ الآن',
      errorTitle: 'حقول ناقصة مطلوبة!',
      errorMsg: 'عذراً، لا يمكن الإرسال. تأكد من إدخال العنوان، التفاصيل، الموقع الجغرافي، وإرفاق صورة المشكلة.',
    },
    en: {
      eyebrow: 'NEW CITIZEN REPORT',
      title: 'Submit New Report',
      subtitle: 'Document the issue to help municipal teams resolve it quickly',
      quickFillBtn: 'Quick Auto-Fill',
      reportTitleLabel: 'Report Title',
      reportTitlePlaceholder: 'e.g., Pothole on Al-Nasr street',
      descLabel: 'What is happening?',
      descPlaceholder: 'Describe the issue in detail...',
      locationLabel: 'Geographic Location',
      getLocationBtn: 'Get My Current GPS Location',
      locatingText: 'Fetching your location...',
      locationSet: 'Location acquired successfully',
      uploadPhoto: 'Attach Report Photo (Mandatory)',
      changePhoto: 'Change Photo',
      submitBtn: 'Submit Report Now',
      errorTitle: 'Missing Required Fields!',
      errorMsg: 'Cannot submit. Please make sure title, description, GPS location, and photo are provided.',
    },
  }[lang];

  const handleGetLocation = async () => {
    try {
      setLocating(true);
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          lang === 'ar' ? 'خطأ في الإذن' : 'Permission Denied',
          lang === 'ar'
            ? 'يجب السماح بالتطبيق بالوصول للموقع الجغرافي.'
            : 'Location permission is required.',
        );
        setLocating(false);
        return;
      }

      const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const { latitude, longitude } = location.coords;

      let addressText = `Lat: ${latitude.toFixed(4)}, Lng: ${longitude.toFixed(4)}`;
      try {
        const reverseGeocode = await Location.reverseGeocodeAsync({ latitude, longitude });
        if (reverseGeocode && reverseGeocode.length > 0) {
          const place = reverseGeocode[0];
          addressText = `${place.street || ''} ${place.city || place.subregion || ''}, ${place.country || ''}`.trim();
        }
      } catch (geoErr) {
        console.log('Reverse geocoding failed:', geoErr);
      }

      setLocationCoords({ latitude, longitude, address: addressText });
      setLocating(false);
    } catch (error) {
      setLocating(false);
      console.error(error);
      Alert.alert(
        lang === 'ar' ? 'خطأ' : 'Error',
        lang === 'ar' ? 'فشل جلب الموقع، تأكد من تفعيل الـ GPS.' : 'Failed to fetch location.',
      );
    }
  };

  const handlePickImage = async () => {
    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permissionResult.granted) {
        Alert.alert('Permission Required', 'Gallery permission is required.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setImageUri(result.assets[0].uri);
      }
    } catch (error) {
      console.error('Image picker error:', error);
    }
  };

  const handleQuickFill = () => {
    setTitle(lang === 'ar' ? 'تكدس مياه الأمطار الشديد' : 'Severe Rainwater Accumulation');
    setDescription(
      lang === 'ar'
        ? 'تجمع كميات كبيرة من المياه تعيق حركة المرور بالكامل.'
        : 'Large water accumulation blocking traffic entirely.',
    );
    setLocationCoords({
      latitude: 30.0444,
      longitude: 31.2357,
      address: lang === 'ar' ? 'القاهرة، وسط البلد' : 'Cairo, Downtown',
    });
    setImageUri(
      'https://images.unsplash.com/photo-1515260268569-9271009adfdb?auto=format&fit=crop&q=80&w=600',
    );
    setCategory(lang === 'ar' ? 'طرق ومواصلات' : 'Infrastructure');
  };

  const handleSubmit = async () => {
    if (!title.trim() || !description.trim() || !locationCoords || !imageUri) {
      Alert.alert(t.errorTitle, t.errorMsg);
      return;
    }

    setLoading(true);

    try {
      const draftData = {
        description: `${title.trim()} - ${description.trim()}`,
        latitude: locationCoords.latitude,
        longitude: locationCoords.longitude,
        area: locationCoords.address,
        imageUri: imageUri,
      };

      updateDraft(draftData);
      const analysis = await analyzeDraft(undefined, draftData);
      const result = await submitDraft(draftData, analysis);

      setLoading(false);

      if (result) {
        setTitle('');
        setDescription('');
        setImageUri(null);
        setLocationCoords(null);
        setCategory('');

        try {
          await fetchReports();
        } catch (e) {
          console.error('Error refreshing reports after submit:', e);
        }

        router.replace('/(tabs)/reports');
      } else {
        Alert.alert(
          lang === 'ar' ? 'خطأ في الحفظ' : 'Save Error',
          lang === 'ar'
            ? 'فشل حفظ البلاغ في السيرفر، تأكد من تسجيل الدخول.'
            : 'Failed to save report to server.',
        );
      }
    } catch (err) {
      setLoading(false);
      console.error('Submit execution error:', err);
      Alert.alert('Error', 'An unexpected error occurred while submitting.');
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }} edges={['top']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View
            style={{
              flexDirection: flexDirectionStyle,
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              gap: 12,
              marginBottom: 18,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontSize: 10.5,
                  fontFamily: FONTS.extrabold,
                  color: palette.primary,
                  letterSpacing: isRTL ? 0 : 1.4,
                  textTransform: isRTL ? 'none' : 'uppercase',
                  textAlign: textAlignStyle,
                  marginBottom: 4,
                }}
              >
                {t.eyebrow}
              </Text>
              <Text
                style={{
                  fontSize: 25,
                  fontFamily: FONTS.extrabold,
                  color: palette.heading,
                  textAlign: textAlignStyle,
                }}
              >
                {t.title}
              </Text>
              <Text
                style={{
                  fontSize: 13,
                  fontFamily: FONTS.regular,
                  color: palette.textSecondary,
                  marginTop: 4,
                  textAlign: textAlignStyle,
                  lineHeight: 19,
                }}
              >
                {t.subtitle}
              </Text>
            </View>

            <TouchableOpacity
              onPress={handleQuickFill}
              activeOpacity={0.8}
              style={{
                backgroundColor: palette.primarySoft,
                paddingHorizontal: 11,
                paddingVertical: 8,
                borderRadius: RADII.button,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                borderWidth: 1,
                borderColor: palette.primarySoftBorder,
              }}
            >
              <Sparkles size={14} color={palette.primarySoftText} />
              <Text style={{ fontSize: 11.5, fontFamily: FONTS.bold, color: palette.primarySoftText }}>
                {t.quickFillBtn}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Form Card */}
          <View
            style={[
              {
                backgroundColor: palette.surface,
                borderRadius: RADII.card,
                padding: 20,
                borderWidth: 1,
                borderColor: palette.border,
              },
              createShadow('card', palette.shadowColor),
            ]}
          >
            <CivicInput
              label={t.reportTitleLabel}
              placeholder={t.reportTitlePlaceholder}
              value={title}
              onChangeText={setTitle}
              isRTL={isRTL}
            />

            {/* Description multiline input */}
            <View style={{ marginBottom: 16 }}>
              <Text
                style={{
                  fontSize: 13,
                  fontFamily: FONTS.semibold,
                  color: palette.textLabel,
                  marginBottom: 7,
                  textAlign: textAlignStyle,
                }}
              >
                {t.descLabel}
              </Text>
              <TextInput
                placeholder={t.descPlaceholder}
                value={description}
                onChangeText={setDescription}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
                placeholderTextColor={palette.textMuted}
                style={{
                  backgroundColor: palette.inputBg,
                  borderWidth: 1,
                  borderColor: palette.inputBorder,
                  borderRadius: RADII.input,
                  padding: 13,
                  textAlign: textAlignStyle,
                  minHeight: 104,
                  fontSize: 14,
                  fontFamily: FONTS.regular,
                  color: palette.text,
                }}
              />
            </View>

            {/* GPS Location */}
            <View style={{ marginBottom: 16 }}>
              <Text
                style={{
                  fontSize: 13,
                  fontFamily: FONTS.semibold,
                  color: palette.textLabel,
                  marginBottom: 7,
                  textAlign: textAlignStyle,
                }}
              >
                {t.locationLabel}
              </Text>

              {locationCoords ? (
                <View
                  style={{
                    backgroundColor: palette.tealSoft,
                    borderWidth: 1,
                    borderColor: palette.tealSoftBorder,
                    borderRadius: RADII.md,
                    padding: 13,
                    flexDirection: flexDirectionStyle,
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}
                >
                  <View
                    style={{
                      flexDirection: flexDirectionStyle,
                      alignItems: 'center',
                      gap: 10,
                      flex: 1,
                    }}
                  >
                    <CheckCircle2 size={20} color={palette.tealSoftText} />
                    <View style={{ flex: 1 }}>
                      <Text
                        style={{
                          fontSize: 12.5,
                          fontFamily: FONTS.bold,
                          color: palette.tealSoftText,
                          textAlign: textAlignStyle,
                        }}
                      >
                        {t.locationSet}
                      </Text>
                      <Text
                        style={{
                          fontSize: 11.5,
                          fontFamily: FONTS.medium,
                          color: palette.textSecondary,
                          textAlign: textAlignStyle,
                          marginTop: 2,
                        }}
                        numberOfLines={1}
                      >
                        {locationCoords.address}
                      </Text>
                    </View>
                  </View>

                  <TouchableOpacity onPress={() => void handleGetLocation()} style={{ padding: 4 }}>
                    <Text
                      style={{
                        fontSize: 12,
                        fontFamily: FONTS.bold,
                        color: palette.primary,
                      }}
                    >
                      {isRTL ? 'تحديث' : 'Update'}
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity
                  onPress={() => void handleGetLocation()}
                  disabled={locating}
                  activeOpacity={0.8}
                  style={{
                    backgroundColor: palette.primarySoft,
                    borderWidth: 1,
                    borderColor: palette.primarySoftBorder,
                    borderRadius: RADII.input,
                    padding: 14,
                    flexDirection: flexDirectionStyle,
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                  }}
                >
                  {locating ? (
                    <ActivityIndicator size="small" color={palette.primarySoftText} />
                  ) : (
                    <Navigation size={17} color={palette.primarySoftText} />
                  )}
                  <Text
                    style={{
                      color: palette.primarySoftText,
                      fontFamily: FONTS.bold,
                      fontSize: 13,
                    }}
                  >
                    {locating ? t.locatingText : t.getLocationBtn}
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Photo Upload */}
            <View style={{ marginBottom: 22 }}>
              <Text
                style={{
                  fontSize: 13,
                  fontFamily: FONTS.semibold,
                  color: palette.textLabel,
                  marginBottom: 7,
                  textAlign: textAlignStyle,
                }}
              >
                {t.uploadPhoto}
              </Text>

              {imageUri ? (
                <View
                  style={{
                    position: 'relative',
                    borderRadius: RADII.md,
                    overflow: 'hidden',
                    borderWidth: 1,
                    borderColor: palette.border,
                  }}
                >
                  <Image
                    source={{ uri: imageUri }}
                    style={{ width: '100%', height: 175 }}
                    resizeMode="cover"
                  />
                  <TouchableOpacity
                    onPress={() => void handlePickImage()}
                    activeOpacity={0.85}
                    style={{
                      position: 'absolute',
                      bottom: 10,
                      right: isRTL ? undefined : 10,
                      left: isRTL ? 10 : undefined,
                      backgroundColor: 'rgba(16, 36, 61, 0.86)',
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      borderRadius: RADII.sm,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <Camera size={14} color="#FFFFFF" />
                    <Text style={{ color: '#FFFFFF', fontSize: 11.5, fontFamily: FONTS.bold }}>
                      {t.changePhoto}
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity
                  onPress={() => void handlePickImage()}
                  activeOpacity={0.8}
                  style={{
                    flexDirection: flexDirectionStyle,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: palette.surfaceSubtle,
                    borderWidth: 1.5,
                    borderColor: palette.inputBorder,
                    borderStyle: 'dashed',
                    borderRadius: RADII.md,
                    paddingVertical: 22,
                    paddingHorizontal: 16,
                    gap: 10,
                  }}
                >
                  <View
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 10,
                      backgroundColor: palette.primarySoft,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Camera size={19} color={palette.primary} />
                  </View>
                  <Text
                    style={{
                      color: palette.textSecondary,
                      fontFamily: FONTS.bold,
                      fontSize: 13,
                    }}
                  >
                    {t.uploadPhoto}
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            <CivicButton
              label={t.submitBtn}
              onPress={() => void handleSubmit()}
              loading={loading}
              isRTL={isRTL}
              icon={<Send size={17} color="#FFFFFF" />}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
