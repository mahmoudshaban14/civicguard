import { useEffect, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Mail, Phone, Save, User } from 'lucide-react-native';

import { AppHeader } from '@/components/civic/AppHeader';
import { CivicButton } from '@/components/civic/CivicButton';
import { CivicInput } from '@/components/civic/CivicInput';
import { Screen } from '@/components/civic/Screen';
import { supabase } from '@/lib/supabase';
import { useLanguage } from '@/lib/LanguageContext';
import { useAppTheme } from '@/lib/ThemeContext';
import { FONTS, RADII, createShadow } from '@/lib/theme';

export default function AccountScreen() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const { lang } = useLanguage();
  const { palette } = useAppTheme();
  const isAr = lang === 'ar';

  useEffect(() => {
    async function getUserData() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        setEmail(user.email || '');
        setFullName(user.user_metadata?.full_name || user.email?.split('@')[0] || '');
        setPhone(user.user_metadata?.phone || '');
      }
    }
    void getUserData();
  }, []);

  const handleUpdateProfile = async () => {
    if (!fullName.trim()) {
      Alert.alert(
        isAr ? 'تنبيه' : 'Notice',
        isAr ? 'يرجى إدخال الاسم الكامل' : 'Please enter your full name',
      );
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.updateUser({
      data: { full_name: fullName.trim(), phone: phone.trim() },
    });

    setLoading(false);
    if (error) {
      Alert.alert(
        isAr ? 'خطأ' : 'Error',
        (isAr ? 'حدث خطأ أثناء تحديث البيانات: ' : 'Error updating profile: ') + error.message,
      );
    } else {
      Alert.alert(
        isAr ? 'تم بنجاح' : 'Success',
        isAr ? 'تم حفظ بيانات الحساب بنجاح!' : 'Account updated successfully!',
        [{ text: isAr ? 'موافق' : 'OK', onPress: () => router.back() }],
      );
    }
  };

  return (
    <Screen>
      <AppHeader
        title={isAr ? 'إعدادات الحساب' : 'Account Settings'}
        eyebrow={isAr ? 'البيانات الشخصية' : 'PERSONAL PROFILE'}
        showBack
      />

      <Text
        style={{
          color: palette.textSecondary,
          fontSize: 13.5,
          fontFamily: FONTS.regular,
          lineHeight: 20,
          marginBottom: 18,
          textAlign: isAr ? 'right' : 'left',
        }}
      >
        {isAr
          ? 'يمكنك مراجعة وتحديث بياناتك المسجلة في المنظومة'
          : 'Review and update your registered account details'}
      </Text>

      <View
        style={[
          {
            backgroundColor: palette.surface,
            borderColor: palette.border,
            borderWidth: 1,
            borderRadius: RADII.card,
            padding: 18,
            marginBottom: 20,
          },
          createShadow('card', palette.shadowColor),
        ]}
      >
        <CivicInput
          label={isAr ? 'الاسم بالكامل' : 'Full Name'}
          value={fullName}
          onChangeText={setFullName}
          placeholder={isAr ? 'مثال: يوسف تامر' : 'e.g., Youssef Tamer'}
          isRTL={isAr}
          leadingIcon={<User size={18} color={palette.primary} />}
        />

        <CivicInput
          label={isAr ? 'البريد الإلكتروني' : 'Email Address'}
          value={email}
          editable={false}
          placeholder="email@example.com"
          isRTL={isAr}
          forceLtrInput
          leadingIcon={<Mail size={18} color={palette.textMuted} />}
          helper={
            isAr
              ? 'البريد الإلكتروني مرتبط بحسابك الوطني ولا يمكن تعديله هنا.'
              : 'Email address is linked to your account and cannot be changed here.'
          }
        />

        <CivicInput
          label={isAr ? 'رقم الهاتف' : 'Phone Number'}
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          placeholder={isAr ? '01012345678' : '01012345678'}
          isRTL={isAr}
          forceLtrInput
          leadingIcon={<Phone size={18} color={palette.primary} />}
          containerStyle={{ marginBottom: 4 }}
        />
      </View>

      <CivicButton
        label={loading ? (isAr ? 'جاري الحفظ...' : 'Saving...') : isAr ? 'حفظ التغييرات' : 'Save Changes'}
        onPress={() => void handleUpdateProfile()}
        loading={loading}
        isRTL={isAr}
        icon={<Save size={17} color="#FFFFFF" />}
      />

      <CivicButton
        label={isAr ? 'إلغاء' : 'Cancel'}
        variant="ghost"
        onPress={() => router.back()}
        style={{ marginTop: 8 }}
      />
    </Screen>
  );
}
