import React, { useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AlertCircle } from 'lucide-react-native';

import { AuthShell } from '@/components/civic/AuthShell';
import { CivicButton } from '@/components/civic/CivicButton';
import { CivicInput } from '@/components/civic/CivicInput';
import { supabase } from '@/lib/supabase';
import { apiClient } from '@/lib/api-client';
import { useLanguage } from '@/lib/LanguageContext';
import { useAppTheme } from '@/lib/ThemeContext';
import { FONTS, RADII } from '@/lib/theme';

export default function LoginScreen() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const { lang, toggleLanguage } = useLanguage();
  const { palette } = useAppTheme();
  const isRTL = lang === 'ar';

  const [identifierError, setIdentifierError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [generalError, setGeneralError] = useState('');

  const t = {
    ar: {
      title: 'تسجيل الدخول',
      subtitle: 'أدخل الرقم القومي أو رقم الموبايل للمتابعة',
      identifierLabel: 'الرقم القومي / رقم الموبايل',
      identifierPlaceholder: 'الرقم القومي أو رقم الموبايل',
      passwordLabel: 'كلمة المرور',
      passwordPlaceholder: '••••••••',
      loginBtn: 'تسجيل الدخول',
      forgotBtn: 'نسيت كلمة المرور؟',
      signUpLink: 'ليس لديك حساب؟ إنشاء حساب جديد',
      identifierRequired: 'تحتاج لإدخال الرقم القومي أو رقم الموبايل',
      passwordRequired: 'تحتاج لإدخال كلمة المرور',
      alertErrorMessage: 'بيانات الدخول غير صحيحة. يرجى التأكد من البيانات والمحاولة مجدداً.',
      serverErrorMessage: 'تعذّر الاتصال بالسيرفر. تأكد من تشغيل الباك إند والمحاولة مجدداً.',
    },
    en: {
      title: 'Log In',
      subtitle: 'Enter your National ID or Phone number to continue',
      identifierLabel: 'National ID / Phone Number',
      identifierPlaceholder: 'National ID or Phone Number',
      passwordLabel: 'Password',
      passwordPlaceholder: '••••••••',
      loginBtn: 'Log In',
      forgotBtn: 'Forgot Password?',
      signUpLink: "Don't have an account? Sign Up",
      identifierRequired: 'Please enter your National ID or Phone number',
      passwordRequired: 'Please enter your password',
      alertErrorMessage: 'Invalid credentials. Please check your data and try again.',
      serverErrorMessage: 'Unable to reach the server. Please make sure the backend is running.',
    },
  }[lang];

  async function handleLogin() {
    let hasError = false;
    setIdentifierError('');
    setPasswordError('');
    setGeneralError('');

    const rawInput = identifier.trim();

    if (!rawInput) {
      setIdentifierError(t.identifierRequired);
      hasError = true;
    }

    if (!password) {
      setPasswordError(t.passwordRequired);
      hasError = true;
    }

    if (hasError) return;

    setLoading(true);

    try {
      // The backend resolves National ID / phone to an email privately, then
      // verifies the password with Supabase Auth. It never returns lookup-only
      // email data to unauthenticated clients.
      const { session } = await apiClient<{
        session: { access_token: string; refresh_token: string };
      }>('/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          identifier: rawInput,
          password,
        }),
      });

      const { error } = await supabase.auth.setSession({
        access_token: session.access_token,
        refresh_token: session.refresh_token,
      });

      if (error) {
        setGeneralError(t.alertErrorMessage);
        return;
      }

      // Successful login; Supabase persists the session in AsyncStorage.
      router.replace('/(tabs)');
    } catch (err: unknown) {
      const status = (err as { status?: number } | null)?.status;
      if (typeof status !== 'number' || status >= 500) {
        setGeneralError(t.serverErrorMessage);
      } else {
        // Keep the same user-facing message for unknown identifiers and bad
        // passwords to avoid account enumeration.
        setGeneralError(t.alertErrorMessage);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title={t.title}
      subtitle={t.subtitle}
      lang={lang}
      onToggleLanguage={() => {
        toggleLanguage();
        setIdentifierError('');
        setPasswordError('');
        setGeneralError('');
      }}
    >
      {generalError ? (
        <View
          style={{
            flexDirection: isRTL ? 'row-reverse' : 'row',
            alignItems: 'center',
            gap: 10,
            backgroundColor: palette.dangerSoft,
            borderWidth: 1,
            borderColor: palette.dangerSoftBorder,
            borderRadius: RADII.input,
            padding: 12,
            marginBottom: 16,
          }}
        >
          <AlertCircle size={18} color={palette.dangerSoftText} />
          <Text
            style={{
              flex: 1,
              color: palette.dangerSoftText,
              fontSize: 12.5,
              fontFamily: FONTS.semibold,
              textAlign: isRTL ? 'right' : 'left',
              lineHeight: 18,
            }}
          >
            {generalError}
          </Text>
        </View>
      ) : null}

      <CivicInput
        label={t.identifierLabel}
        placeholder={t.identifierPlaceholder}
        value={identifier}
        onChangeText={(val) => {
          setIdentifier(val);
          if (val.trim()) setIdentifierError('');
          setGeneralError('');
        }}
        autoCapitalize="none"
        error={identifierError}
        isRTL={isRTL}
        forceLtrInput
      />

      <CivicInput
        label={t.passwordLabel}
        placeholder={t.passwordPlaceholder}
        value={password}
        onChangeText={(val) => {
          setPassword(val);
          if (val) setPasswordError('');
          setGeneralError('');
        }}
        secureTextEntry
        passwordToggle
        error={passwordError}
        isRTL={isRTL}
        containerStyle={{ marginBottom: 8 }}
      />

      <TouchableOpacity
        onPress={() => router.push('/auth/forgot-password')}
        style={{
          alignSelf: isRTL ? 'flex-start' : 'flex-end',
          marginBottom: 20,
          paddingVertical: 4,
        }}
      >
        <Text style={{ color: palette.primary, fontSize: 12.5, fontFamily: FONTS.bold }}>
          {t.forgotBtn}
        </Text>
      </TouchableOpacity>

      <CivicButton
        label={t.loginBtn}
        onPress={() => void handleLogin()}
        loading={loading}
        isRTL={isRTL}
      />

      <TouchableOpacity
        onPress={() => router.push('/auth/sign-up')}
        style={{ marginTop: 18, paddingVertical: 4 }}
      >
        <Text
          style={{
            textAlign: 'center',
            color: palette.primary,
            fontFamily: FONTS.bold,
            fontSize: 13.5,
          }}
        >
          {t.signUpLink}
        </Text>
      </TouchableOpacity>
    </AuthShell>
  );
}
