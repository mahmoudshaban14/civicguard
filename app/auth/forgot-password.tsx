import React, { useEffect, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AlertCircle, CheckCircle2 } from 'lucide-react-native';

import { AuthShell } from '@/components/civic/AuthShell';
import { CivicButton } from '@/components/civic/CivicButton';
import { CivicInput } from '@/components/civic/CivicInput';
import { supabase } from '@/lib/supabase';
import { useLanguage } from '@/lib/LanguageContext';
import { useAppTheme } from '@/lib/ThemeContext';
import { BRAND, FONTS, RADII } from '@/lib/theme';

const formatTime = (seconds: number) => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};

const parseDigits = (str: string) => {
  return str.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString());
};

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [targetEmail, setTargetEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [step, setStep] = useState<'request' | 'otp' | 'new_password'>('request');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const { lang, toggleLanguage } = useLanguage();
  const { palette } = useAppTheme();
  const isRTL = lang === 'ar';

  const MAX_RESENDS = 3;
  const [resendCount, setResendCount] = useState(0);
  const [cooldown, setCooldown] = useState(0);
  const [lockoutTime, setLockoutTime] = useState(0);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval>;
    if (cooldown > 0) {
      timer = setInterval(() => setCooldown((prev) => prev - 1), 1000);
    }
    return () => clearInterval(timer);
  }, [cooldown]);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval>;
    if (lockoutTime > 0) {
      timer = setInterval(() => {
        setLockoutTime((prev) => {
          if (prev <= 1) {
            setResendCount(0);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [lockoutTime]);

  const t = {
    ar: {
      titleRequest: 'استعادة كلمة المرور',
      subtitleRequest: 'أدخل البريد الإلكتروني أو رقم الموبايل المرتبط بحسابك لاستعادة كلمة المرور.',
      titleOtp: 'أدخل كود التحقق (OTP)',
      subtitleOtp: 'تم إرسال كود مكون من 6 أرقام إلى بريدك. الكود صالِح لمدة 5 دقائق فقط.',
      titleNewPass: 'تعيين كلمة مرور جديدة',
      subtitleNewPass: 'أدخل كلمة المرور الجديدة المكونة من 6 أحرف أو أكثر لتأمين حسابك.',

      labelIdentifier: 'البريد الإلكتروني / رقم الموبايل',
      placeholderIdentifier: 'بريد إلكتروني أو رقم موبايل',
      submitBtnRequest: 'إرسال كود الاستعادة',

      labelOtp: 'كود التحقق (OTP)',
      placeholderOtp: '• • • • • •',
      verifyBtnOtp: 'تأكيد الكود ومتابعة',
      resendBtn: 'إعادة إرسال الكود',

      labelNewPass: 'كلمة المرور الجديدة',
      labelConfirmPass: 'تأكيد كلمة المرور الجديدة',
      placeholderPass: '••••••••',
      savePassBtn: 'حفظ وتغيير كلمة المرور',

      backToLogin: 'العودة لتسجيل الدخول',
      textAlign: 'right' as const,

      errRequired: 'يرجى إدخال البريد الإلكتروني أو رقم الموبايل',
      errNotFound: 'لم نتمكن من العثور على حساب مرتبط ببيانات الهاتف المدخلة.',
      errOtp: 'يرجى إدخال كود التحقق المكون من 6 أرقام',
      errOtpInvalid: 'كود التحقق غير صحيح أو انتهت صلاحيته (5 دقائق).',
      errPassMatch: 'كلمتا المرور غير متطابقتين',
      errPassLength: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل',
      errMaxAttempts: 'تم استنفاد عدد المحاولات المتاحة. يرجى الانتظار 5 دقائق قبل المحاولة مجدداً.',

      successOtpSent: 'تم إرسال كود التحقق (OTP) إلى بريدك الإلكتروني المسجل.',
      successPassChanged: 'تم تغيير كلمة المرور بنجاح! جاري تحويلك لشاشة تسجيل الدخول...',

      weak: 'ضعيفة',
      medium: 'متوسطة',
      strong: 'قوية جداً',
    },
    en: {
      titleRequest: 'Reset Password',
      subtitleRequest: 'Enter your registered Email or Mobile number to recover your password.',
      titleOtp: 'Enter Verification Code (OTP)',
      subtitleOtp: 'A 6-digit code has been sent to your email. Valid for 5 minutes only.',
      titleNewPass: 'Set New Password',
      subtitleNewPass: 'Enter a new password with at least 6 characters to secure your account.',

      labelIdentifier: 'Email / Phone Number',
      placeholderIdentifier: 'Email or Phone Number',
      submitBtnRequest: 'Send Recovery Code',

      labelOtp: 'Verification Code (OTP)',
      placeholderOtp: '• • • • • •',
      verifyBtnOtp: 'Verify Code & Proceed',
      resendBtn: 'Resend Code',

      labelNewPass: 'New Password',
      labelConfirmPass: 'Confirm New Password',
      placeholderPass: '••••••••',
      savePassBtn: 'Save & Update Password',

      backToLogin: 'Back to Login',
      textAlign: 'left' as const,

      errRequired: 'Please enter your Email or Phone number',
      errNotFound: 'No account found associated with this phone number.',
      errOtp: 'Please enter the 6-digit OTP code',
      errOtpInvalid: 'Invalid or expired OTP code (5 minutes).',
      errPassMatch: 'Passwords do not match',
      errPassLength: 'Password must be at least 6 characters',
      errMaxAttempts: 'Maximum resend limit reached. Please wait 5 minutes before trying again.',

      successOtpSent: 'Verification code (OTP) sent to your registered email.',
      successPassChanged: 'Password changed successfully! Redirecting to login...',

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

  const passwordStrength = getPasswordStrength(newPassword);

  // 1. طلب كود الاستعادة
  const handleResetRequest = async () => {
    setErrorMsg('');
    setSuccessMsg('');

    if (lockoutTime > 0) {
      setErrorMsg(t.errMaxAttempts);
      return;
    }

    const rawInput = identifier.trim();
    if (!rawInput) {
      setErrorMsg(t.errRequired);
      return;
    }

    setLoading(true);

    try {
      const cleanInput = parseDigits(rawInput);
      let emailToUse = rawInput.toLowerCase();

      if (!rawInput.includes('@')) {
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('email')
          .eq('phone_number', cleanInput)
          .maybeSingle();

        if (profileError || !profile || !profile.email) {
          setErrorMsg(t.errNotFound);
          setLoading(false);
          return;
        }
        emailToUse = profile.email.toLowerCase();
      }

      setTargetEmail(emailToUse);

      const { error: resetError } = await supabase.auth.resetPasswordForEmail(emailToUse);

      if (resetError) {
        setErrorMsg(resetError.message);
        setLoading(false);
        return;
      }

      setSuccessMsg(t.successOtpSent);
      setStep('otp');
      setCooldown(30);
    } catch (err: any) {
      setErrorMsg(err?.message || 'An unexpected error occurred.');
    } finally {
      setLoading(false);
    }
  };

  // إعادة إرسال الكود
  const handleResendCode = async () => {
    setErrorMsg('');
    setSuccessMsg('');

    if (lockoutTime > 0) {
      setErrorMsg(t.errMaxAttempts);
      return;
    }

    if (resendCount >= MAX_RESENDS) {
      setLockoutTime(300);
      setErrorMsg(t.errMaxAttempts);
      return;
    }

    setLoading(true);

    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(targetEmail);

      if (resetError) {
        setErrorMsg(resetError.message);
        setLoading(false);
        return;
      }

      const nextCount = resendCount + 1;
      setResendCount(nextCount);
      setSuccessMsg(t.successOtpSent);
      setCooldown(30);

      if (nextCount >= MAX_RESENDS) {
        setLockoutTime(300);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to resend code.');
    } finally {
      setLoading(false);
    }
  };

  // 2. تأكيد كود OTP والانتقال لخطوة تعيين كلمة المرور
  const handleVerifyOtp = async () => {
    setErrorMsg('');
    const cleanOtp = parseDigits(otpCode.trim());

    if (!cleanOtp || cleanOtp.length < 6) {
      setErrorMsg(t.errOtp);
      return;
    }

    setLoading(true);

    try {
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email: targetEmail,
        token: cleanOtp,
        type: 'recovery',
      });

      if (verifyError) {
        setErrorMsg(t.errOtpInvalid);
        setLoading(false);
        return;
      }

      setSuccessMsg('');
      setStep('new_password');
    } catch (_err) {
      setErrorMsg(t.errOtpInvalid);
    } finally {
      setLoading(false);
    }
  };

  // 3. حفظ كلمة المرور الجديدة وتسجيل الخروج للتحويل للوجن
  const handleSaveNewPassword = async () => {
    setErrorMsg('');
    setSuccessMsg('');

    if (!newPassword || newPassword.length < 6) {
      setErrorMsg(t.errPassLength);
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg(t.errPassMatch);
      return;
    }

    setLoading(true);

    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateError) {
        setErrorMsg(updateError.message);
        setLoading(false);
        return;
      }

      await supabase.auth.signOut();

      setSuccessMsg(t.successPassChanged);

      setTimeout(() => {
        router.replace('/auth/login');
      }, 1500);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error updating password');
    } finally {
      setLoading(false);
    }
  };

  const stepIndex = step === 'request' ? 1 : step === 'otp' ? 2 : 3;

  return (
    <AuthShell
      title={step === 'request' ? t.titleRequest : step === 'otp' ? t.titleOtp : t.titleNewPass}
      subtitle={
        step === 'request'
          ? t.subtitleRequest
          : step === 'otp'
            ? t.subtitleOtp
            : t.subtitleNewPass
      }
      lang={lang}
      maxWidth={460}
      onToggleLanguage={() => {
        toggleLanguage();
        setErrorMsg('');
        setSuccessMsg('');
      }}
    >
      {/* 3-step indicator */}
      <View
        style={{
          flexDirection: isRTL ? 'row-reverse' : 'row',
          gap: 6,
          marginBottom: 18,
        }}
      >
        {[1, 2, 3].map((idx) => (
          <View
            key={idx}
            style={{
              flex: 1,
              height: 4,
              borderRadius: 2,
              backgroundColor: idx <= stepIndex ? palette.primary : palette.border,
            }}
          />
        ))}
      </View>

      {errorMsg ? (
        <View
          style={{
            flexDirection: isRTL ? 'row-reverse' : 'row',
            alignItems: 'center',
            gap: 10,
            backgroundColor: palette.dangerSoft,
            padding: 12,
            borderRadius: RADII.input,
            marginBottom: 16,
            borderWidth: 1,
            borderColor: palette.dangerSoftBorder,
          }}
        >
          <AlertCircle size={18} color={palette.dangerSoftText} />
          <Text
            style={{
              flex: 1,
              color: palette.dangerSoftText,
              fontSize: 12.5,
              fontFamily: FONTS.semibold,
              textAlign: t.textAlign,
            }}
          >
            {errorMsg}
          </Text>
        </View>
      ) : null}

      {successMsg ? (
        <View
          style={{
            flexDirection: isRTL ? 'row-reverse' : 'row',
            alignItems: 'center',
            gap: 10,
            backgroundColor: palette.tealSoft,
            padding: 12,
            borderRadius: RADII.input,
            marginBottom: 16,
            borderWidth: 1,
            borderColor: palette.tealSoftBorder,
          }}
        >
          <CheckCircle2 size={18} color={palette.tealSoftText} />
          <Text
            style={{
              flex: 1,
              color: palette.tealSoftText,
              fontSize: 12.5,
              fontFamily: FONTS.bold,
              textAlign: t.textAlign,
              lineHeight: 19,
            }}
          >
            {successMsg}
          </Text>
        </View>
      ) : null}

      {/* Step 1: Request OTP */}
      {step === 'request' && (
        <>
          <CivicInput
            label={t.labelIdentifier}
            placeholder={t.placeholderIdentifier}
            value={identifier}
            onChangeText={(val) => {
              setIdentifier(val);
              setErrorMsg('');
            }}
            autoCapitalize="none"
            isRTL={isRTL}
            forceLtrInput
            containerStyle={{ marginBottom: 20 }}
          />

          <CivicButton
            label={
              lockoutTime > 0
                ? `Try again after (${formatTime(lockoutTime)})`
                : t.submitBtnRequest
            }
            onPress={() => void handleResetRequest()}
            loading={loading}
            disabled={lockoutTime > 0}
            isRTL={isRTL}
          />
        </>
      )}

      {/* Step 2: Verify OTP */}
      {step === 'otp' && (
        <>
          <CivicInput
            label={t.labelOtp}
            placeholder={t.placeholderOtp}
            value={otpCode}
            keyboardType="numeric"
            maxLength={6}
            onChangeText={(val) => {
              const filtered = parseDigits(val);
              setOtpCode(filtered);
              setErrorMsg('');
            }}
            isRTL={isRTL}
            forceLtrInput
            inputStyle={{
              textAlign: 'center',
              fontSize: 20,
              letterSpacing: 6,
              fontFamily: FONTS.extrabold,
            }}
            containerStyle={{ marginBottom: 20 }}
          />

          <CivicButton
            label={t.verifyBtnOtp}
            onPress={() => void handleVerifyOtp()}
            loading={loading}
            isRTL={isRTL}
          />

          <TouchableOpacity
            onPress={() => void handleResendCode()}
            disabled={loading || cooldown > 0 || lockoutTime > 0}
            activeOpacity={0.7}
            style={{
              paddingVertical: 14,
              alignItems: 'center',
            }}
          >
            <Text
              style={{
                color: cooldown > 0 || lockoutTime > 0 ? palette.textMuted : palette.primary,
                fontSize: 13,
                fontFamily: FONTS.bold,
              }}
            >
              {lockoutTime > 0
                ? `Try again after (${formatTime(lockoutTime)})`
                : cooldown > 0
                  ? `Resend code in (${cooldown}s)`
                  : `${t.resendBtn} (${MAX_RESENDS - resendCount} attempts left)`}
            </Text>
          </TouchableOpacity>
        </>
      )}

      {/* Step 3: Enter New Password & Confirm */}
      {step === 'new_password' && (
        <>
          <CivicInput
            label={t.labelNewPass}
            placeholder={t.placeholderPass}
            value={newPassword}
            onChangeText={(val) => {
              setNewPassword(val);
              setErrorMsg('');
            }}
            secureTextEntry
            passwordToggle
            isRTL={isRTL}
            containerStyle={{ marginBottom: newPassword ? 6 : 14 }}
          />

          {newPassword ? (
            <View style={{ marginBottom: 16 }}>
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
                  textAlign: t.textAlign,
                }}
              >
                {lang === 'ar' ? 'قوة كلمة المرور: ' : 'Password strength: '}
                {passwordStrength.label}
              </Text>
            </View>
          ) : null}

          <CivicInput
            label={t.labelConfirmPass}
            placeholder={t.placeholderPass}
            value={confirmPassword}
            onChangeText={(val) => {
              setConfirmPassword(val);
              setErrorMsg('');
            }}
            secureTextEntry
            passwordToggle
            isRTL={isRTL}
            containerStyle={{ marginBottom: 20 }}
          />

          <CivicButton
            label={t.savePassBtn}
            onPress={() => void handleSaveNewPassword()}
            loading={loading}
            isRTL={isRTL}
          />
        </>
      )}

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
          {t.backToLogin}
        </Text>
      </TouchableOpacity>
    </AuthShell>
  );
}
