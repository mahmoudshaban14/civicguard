import React, { useState } from 'react';
import { Alert, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';

import { AuthShell } from '@/components/civic/AuthShell';
import { CivicButton } from '@/components/civic/CivicButton';
import { CivicInput } from '@/components/civic/CivicInput';
import { supabase } from '@/lib/supabase';
import { useLanguage } from '@/lib/LanguageContext';
import { useAppTheme } from '@/lib/ThemeContext';
import { BRAND, FONTS } from '@/lib/theme';

const parseDigits = (str: string) => {
  return str.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString());
};

const validateFullName = (name: string) => {
  const nameRegex = /^[a-zA-Z\u0600-\u06FF\s]+$/;
  return nameRegex.test(name.trim());
};

const validateEgyptianPhone = (phoneStr: string) => {
  const cleanPhone = parseDigits(phoneStr.trim());
  const egPhoneRegex = /^01[0125]\d{8}$/;
  return egPhoneRegex.test(cleanPhone);
};

const validateEmail = (emailStr: string) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(emailStr.trim());
};

export default function SignUpScreen() {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [nationalId, setNationalId] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const { lang, toggleLanguage } = useLanguage();
  const { palette } = useAppTheme();
  const isRTL = lang === 'ar';

  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  const t = {
    ar: {
      title: 'إنشاء حساب مواطن',
      subtitle: 'قم بالتسجيل في المنظومة الوطنية لتوثيق البلاغات',
      fullNameLabel: 'الاسم بالكامل',
      fullNamePlaceholder: 'مثال: يوسف تامر',
      nationalIdLabel: 'الرقم القومي (14 رقم)',
      nationalIdPlaceholder: '29901011234567',
      phoneLabel: 'رقم الهاتف المحمول',
      phonePlaceholder: '01012345678',
      emailLabel: 'البريد الإلكتروني',
      emailPlaceholder: 'example@gmail.com',
      passwordLabel: 'كلمة المرور',
      passwordPlaceholder: '••••••••',
      passStrengthLabel: 'قوة كلمة المرور: ',
      signUpBtn: 'إنشاء الحساب',
      loadingBtn: 'جاري إنشاء الحساب...',
      loginLink: 'لديك حساب بالفعل؟ تسجيل الدخول',
      errFullName: 'الاسم يفضل أن يحتوي على حروف فقط وبدون أرقام أو رموز',
      errNationalId: 'الرقم القومي يجب أن يتكون من 14 رقم فقط',
      errPhone: 'يرجى إدخال رقم موبايل مصري صحيح مكون من 11 رقم يبدأ بـ (010, 011, 012, 015)',
      errEmail: 'يرجى إدخال بريد إلكتروني صحيح (مثال: example@gmail.com)',
      errPassword: 'كلمة المرور ضعيفة جدًا، يفضل إضافة أرقام ورموز وحروف',
      alertSuccessTitle: 'تم بنجاح',
      alertSuccessMsg: 'تم إنشاء حسابك القومي بنجاح!',
      alertOk: 'الانتقال للتطبيق',
      weak: 'ضعيفة',
      medium: 'متوسطة',
      strong: 'قوية جداً',
    },
    en: {
      title: 'Create Account',
      subtitle: 'Register in the national platform for civic reporting',
      fullNameLabel: 'Full Name',
      fullNamePlaceholder: 'e.g., Youssef Tamer',
      nationalIdLabel: 'National ID (14 digits)',
      nationalIdPlaceholder: '29901011234567',
      phoneLabel: 'Mobile Phone Number',
      phonePlaceholder: '01012345678',
      emailLabel: 'Email Address',
      emailPlaceholder: 'example@gmail.com',
      passwordLabel: 'Password',
      passwordPlaceholder: '••••••••',
      passStrengthLabel: 'Password Strength: ',
      signUpBtn: 'Create Account',
      loadingBtn: 'Creating Account...',
      loginLink: 'Already have an account? Log In',
      errFullName: 'Full name must contain letters and spaces only',
      errNationalId: 'National ID must be exactly 14 digits',
      errPhone: 'Please enter a valid 11-digit Egyptian phone number starting with (010, 011, 012, 015)',
      errEmail: 'Please enter a valid email address (e.g., example@gmail.com)',
      errPassword: 'Password is too weak. Add numbers, symbols, and letters',
      alertSuccessTitle: 'Success',
      alertSuccessMsg: 'Your national account has been created successfully!',
      alertOk: 'Proceed to App',
      weak: 'Weak',
      medium: 'Medium',
      strong: 'Strong',
    },
  }[lang];

  const getPasswordStrength = (pass: string) => {
    if (!pass) return { score: 0, label: '', color: palette.border };
    let score = 0;
    if (pass.length >= 8) score++;
    if (/[0-9]/.test(pass)) score++;
    if (/[a-z]/.test(pass) && /[A-Z]/.test(pass)) score++;
    if (/[^A-Za-z0-9]/.test(pass)) score++;

    if (score <= 2) return { score: 1, label: t.weak, color: BRAND.danger };
    if (score === 3) return { score: 2, label: t.medium, color: BRAND.warning };
    return { score: 3, label: t.strong, color: BRAND.teal };
  };

  const passwordStrength = getPasswordStrength(password);

  const handleSignUp = async () => {
    const newErrors: { [key: string]: string } = {};

    const cleanNationalId = parseDigits(nationalId.trim());
    const cleanPhone = parseDigits(phone.trim());

    if (!fullName.trim() || !validateFullName(fullName)) {
      newErrors.fullName = t.errFullName;
    }
    if (!cleanNationalId || !/^\d{14}$/.test(cleanNationalId)) {
      newErrors.nationalId = t.errNationalId;
    }
    if (!cleanPhone || !validateEgyptianPhone(cleanPhone)) {
      newErrors.phone = t.errPhone;
    }
    if (!email.trim() || !validateEmail(email)) {
      newErrors.email = t.errEmail;
    }
    if (!password || password.length < 6) {
      newErrors.password = t.errPassword;
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setLoading(true);

    try {
      // 1. إنشاء الحساب في Supabase Auth مع الـ metadata كاملة
      const { data: signUpData, error } = await supabase.auth.signUp({
        email: email.trim(),
        password: password,
        options: {
          data: {
            full_name: fullName.trim(),
            national_id: cleanNationalId,
            phone_number: cleanPhone,
            phone: cleanPhone,
          },
        },
      });

      if (error) {
        Alert.alert(lang === 'ar' ? 'خطأ في التسجيل' : 'Registration Error', error.message);
        setLoading(false);
        return;
      }

      const userId = signUpData.user?.id;

      // 2. لو فيه session (مفيش email confirmation)، نكمل ونتحقق من الداتا
      if (signUpData.session && userId) {
        // نضمن إن الـ metadata وصلت وتشغّل الـ triggers
        await supabase.auth.updateUser({
          data: {
            full_name: fullName.trim(),
            national_id: cleanNationalId,
            phone_number: cleanPhone,
            phone: cleanPhone,
          },
        });

        // نعمل update للأعمدة المسموح بيها للـ authenticated user
        await supabase
          .from('profiles')
          .update({ full_name: fullName.trim(), display_name: fullName.trim() })
          .eq('id', userId);

        // 3. نتحقق عبر البيكند: لو الـ login نجح بالرقم القومي = البيانات اتحفظت ✅
        const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000';
        const verifyRes = await fetch(`${apiUrl}/v1/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ identifier: cleanNationalId, password }),
        });
        const verifyJson = (await verifyRes.json()) as { session?: object };
        const dataSaved = verifyRes.ok && !!verifyJson.session;

        // 4. نعمل sign out عشان اليوزر يسجّل دخوله يدوياً
        await supabase.auth.signOut();

        setLoading(false);

        if (dataSaved) {
          Alert.alert(
            t.alertSuccessTitle,
            t.alertSuccessMsg,
            [{ text: t.alertOk, onPress: () => router.replace('/auth/login') }],
          );
        } else {
          Alert.alert(
            lang === 'ar' ? 'فشل حفظ البيانات' : 'Data Save Failed',
            lang === 'ar'
              ? 'تم إنشاء الحساب لكن بياناتك لم تُحفظ بالكامل. يرجى التواصل مع الدعم.'
              : 'Account created but your profile data was not fully saved. Please contact support.',
            [{ text: lang === 'ar' ? 'حسناً' : 'OK' }],
          );
        }
      } else {
        setLoading(false);
        Alert.alert(
          t.alertSuccessTitle,
          lang === 'ar'
            ? 'تم إنشاء حسابك! تحقق من بريدك الإلكتروني لتأكيد الحساب ثم سجّل الدخول.'
            : 'Account created! Check your email to confirm your account, then log in.',
          [{ text: t.alertOk, onPress: () => router.replace('/auth/login') }],
        );
      }
    } catch (err: unknown) {
      setLoading(false);
      const message = err instanceof Error ? err.message : 'An unexpected error occurred';
      Alert.alert(lang === 'ar' ? 'خطأ' : 'Error', message);
    }
  };

  return (
    <AuthShell
      title={t.title}
      subtitle={t.subtitle}
      lang={lang}
      maxWidth={480}
      onToggleLanguage={() => {
        toggleLanguage();
        setErrors({});
      }}
    >
      <CivicInput
        label={t.fullNameLabel}
        placeholder={t.fullNamePlaceholder}
        value={fullName}
        maxLength={50}
        onChangeText={(val) => {
          const filtered = val.replace(/[^a-zA-Z\u0600-\u06FF\s]/g, '');
          setFullName(filtered);
          setErrors((prev) => ({ ...prev, fullName: '' }));
        }}
        error={errors.fullName}
        isRTL={isRTL}
      />

      <CivicInput
        label={t.nationalIdLabel}
        placeholder={t.nationalIdPlaceholder}
        value={nationalId}
        keyboardType="numeric"
        maxLength={14}
        onChangeText={(val) => {
          const filtered = val.replace(/[^0-9٠-٩]/g, '');
          setNationalId(filtered);
          setErrors((prev) => ({ ...prev, nationalId: '' }));
        }}
        error={errors.nationalId}
        isRTL={isRTL}
        forceLtrInput
      />

      <CivicInput
        label={t.phoneLabel}
        placeholder={t.phonePlaceholder}
        value={phone}
        keyboardType="phone-pad"
        maxLength={11}
        onChangeText={(val) => {
          const filtered = val.replace(/[^0-9٠-٩]/g, '');
          setPhone(filtered);
          setErrors((prev) => ({ ...prev, phone: '' }));
        }}
        error={errors.phone}
        isRTL={isRTL}
        forceLtrInput
      />

      <CivicInput
        label={t.emailLabel}
        placeholder={t.emailPlaceholder}
        value={email}
        keyboardType="email-address"
        autoCapitalize="none"
        onChangeText={(val) => {
          setEmail(val);
          setErrors((prev) => ({ ...prev, email: '' }));
        }}
        error={errors.email}
        isRTL={isRTL}
        forceLtrInput
      />

      <CivicInput
        label={t.passwordLabel}
        placeholder={t.passwordPlaceholder}
        value={password}
        onChangeText={(val) => {
          setPassword(val);
          setErrors((prev) => ({ ...prev, password: '' }));
        }}
        secureTextEntry
        passwordToggle
        error={errors.password}
        isRTL={isRTL}
        containerStyle={{ marginBottom: password ? 6 : 20 }}
      />

      {password ? (
        <View style={{ marginBottom: 20 }}>
          <View
            style={{
              flexDirection: 'row',
              height: 5,
              borderRadius: 3,
              overflow: 'hidden',
              backgroundColor: palette.border,
              gap: 3,
            }}
          >
            <View
              style={{
                flex: 1,
                backgroundColor: passwordStrength.score >= 1 ? passwordStrength.color : palette.border,
                borderRadius: 3,
              }}
            />
            <View
              style={{
                flex: 1,
                backgroundColor: passwordStrength.score >= 2 ? passwordStrength.color : palette.border,
                borderRadius: 3,
              }}
            />
            <View
              style={{
                flex: 1,
                backgroundColor: passwordStrength.score >= 3 ? passwordStrength.color : palette.border,
                borderRadius: 3,
              }}
            />
          </View>
          <Text
            style={{
              color: passwordStrength.color,
              fontSize: 11.5,
              fontFamily: FONTS.bold,
              marginTop: 5,
              textAlign: isRTL ? 'right' : 'left',
            }}
          >
            {t.passStrengthLabel}
            {passwordStrength.label}
          </Text>
        </View>
      ) : null}

      <CivicButton
        label={loading ? t.loadingBtn : t.signUpBtn}
        onPress={() => void handleSignUp()}
        loading={loading}
        isRTL={isRTL}
      />

      <TouchableOpacity
        onPress={() => router.push('/auth/login')}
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
          {t.loginLink}
        </Text>
      </TouchableOpacity>
    </AuthShell>
  );
}
