import React, { useCallback, useState } from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import {
  Bell,
  ChevronRight,
  Globe,
  LockKeyhole,
  LogOut,
  Moon,
  Sun,
  UserRound,
} from 'lucide-react-native';
import { useFocusEffect, useRouter } from 'expo-router';

import { SafeAreaView } from '@/components/ui/primitives/SafeAreaView';
import { CivicButton } from '@/components/civic/CivicButton';
import { supabase } from '@/lib/supabase';
import { useLanguage } from '@/lib/LanguageContext';
import { useAppTheme } from '@/lib/ThemeContext';
import { FONTS, RADII, createShadow } from '@/lib/theme';

export default function ProfileScreen() {
  const router = useRouter();
  const { lang, toggleLanguage } = useLanguage();
  const { palette, isDark, toggleTheme } = useAppTheme();
  const [userName, setUserName] = useState<string>('Citizen');
  const [userInitial, setUserInitial] = useState<string>('C');

  useFocusEffect(
    useCallback(() => {
      let isMounted = true;
      async function loadUserData() {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (isMounted && user) {
          const name =
            user.user_metadata?.full_name ||
            user.email?.split('@')[0] ||
            (lang === 'ar' ? 'مواطن' : 'Citizen');
          setUserName(name);
          setUserInitial(name.trim().charAt(0).toUpperCase() || 'C');
        }
      }
      void loadUserData();
      return () => {
        isMounted = false;
      };
    }, [lang]),
  );

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.replace('/auth/login');
  };

  const isRTL = lang === 'ar';

  const t = {
    ar: {
      eyebrow: 'الحساب والإعدادات',
      title: 'الملف الشخصي',
      subtitle: 'إدارة حسابك وتفضيلات التطبيق',
      accountSettings: 'إعدادات الحساب',
      language: 'لغة التطبيق',
      currentLang: 'العربية (Arabic)',
      appearance: 'مظهر التطبيق',
      appearanceValue: isDark ? 'الوضع الداكن' : 'الوضع الفاتح',
      notifications: 'الإشعارات والتنبيهات',
      privacy: 'سياسة الخصوصية والأمان',
      logout: 'تسجيل الخروج من الحساب',
      accountType: 'حساب مواطن موثق · Civic Account',
      version: 'CivicGuard Citizen App v1.0.4',
      textAlign: 'right' as const,
      flexDirection: 'row-reverse' as const,
    },
    en: {
      eyebrow: 'ACCOUNT & PREFERENCES',
      title: 'Profile',
      subtitle: 'Manage your account and personal app preferences',
      accountSettings: 'Account Settings',
      language: 'App Language',
      currentLang: 'English',
      appearance: 'Appearance',
      appearanceValue: isDark ? 'Dark Theme' : 'Light Theme',
      notifications: 'Notifications & Alerts',
      privacy: 'Privacy & Security Policy',
      logout: 'Log Out of Account',
      accountType: 'Verified Citizen · Civic Account',
      version: 'CivicGuard Citizen App v1.0.4',
      textAlign: 'left' as const,
      flexDirection: 'row' as const,
    },
  }[lang];

  const menuRows = [
    {
      key: 'account',
      label: t.accountSettings,
      icon: UserRound,
      onPress: () => router.push('/profile/account'),
    },
    {
      key: 'language',
      label: t.language,
      sublabel: t.currentLang,
      icon: Globe,
      onPress: toggleLanguage,
    },
    {
      key: 'theme',
      label: t.appearance,
      sublabel: t.appearanceValue,
      icon: isDark ? Moon : Sun,
      onPress: toggleTheme,
    },
    {
      key: 'notifications',
      label: t.notifications,
      icon: Bell,
      onPress: () => router.push('/notifications'),
    },
    {
      key: 'privacy',
      label: t.privacy,
      icon: LockKeyhole,
      onPress: () => router.push('/profile/privacy'),
    },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }} edges={['top']}>
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Page Heading */}
        <Text
          style={{
            fontSize: 10.5,
            fontFamily: FONTS.extrabold,
            color: palette.primary,
            letterSpacing: isRTL ? 0 : 1.4,
            textTransform: isRTL ? 'none' : 'uppercase',
            textAlign: t.textAlign,
            marginBottom: 3,
          }}
        >
          {t.eyebrow}
        </Text>
        <Text
          style={{
            fontSize: 26,
            fontFamily: FONTS.extrabold,
            color: palette.heading,
            textAlign: t.textAlign,
            marginBottom: 4,
          }}
        >
          {t.title}
        </Text>
        <Text
          style={{
            fontSize: 13,
            fontFamily: FONTS.regular,
            color: palette.textSecondary,
            marginBottom: 20,
            textAlign: t.textAlign,
          }}
        >
          {t.subtitle}
        </Text>

        {/* Profile Identity Card matching `.admin-badge` & `.avatar` */}
        <View
          style={[
            {
              backgroundColor: palette.surface,
              borderRadius: RADII.card,
              padding: 20,
              borderWidth: 1,
              borderColor: palette.border,
              alignItems: 'center',
              marginBottom: 18,
            },
            createShadow('card', palette.shadowColor),
          ]}
        >
          <View
            style={{
              backgroundColor: palette.primarySoft,
              width: 64,
              height: 64,
              borderRadius: RADII.lg,
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 12,
              borderWidth: 1,
              borderColor: palette.primarySoftBorder,
            }}
          >
            <Text style={{ fontSize: 24, fontFamily: FONTS.extrabold, color: palette.primarySoftText }}>
              {userInitial}
            </Text>
          </View>
          <Text
            style={{
              fontSize: 18,
              fontFamily: FONTS.extrabold,
              color: palette.heading,
              marginBottom: 6,
            }}
          >
            {userName}
          </Text>
          <View
            style={{
              backgroundColor: palette.tealSoft,
              borderColor: palette.tealSoftBorder,
              borderWidth: 1,
              borderRadius: RADII.pill,
              paddingHorizontal: 12,
              paddingVertical: 4,
            }}
          >
            <Text style={{ fontSize: 11.5, fontFamily: FONTS.bold, color: palette.tealSoftText }}>
              {t.accountType}
            </Text>
          </View>
        </View>

        {/* Settings Menu Card */}
        <View
          style={[
            {
              backgroundColor: palette.surface,
              borderRadius: RADII.card,
              borderWidth: 1,
              borderColor: palette.border,
              overflow: 'hidden',
              marginBottom: 20,
            },
            createShadow('card', palette.shadowColor),
          ]}
        >
          {menuRows.map((row, index) => {
            const IconComponent = row.icon;
            return (
              <TouchableOpacity
                key={row.key}
                onPress={row.onPress}
                activeOpacity={0.75}
                style={{
                  flexDirection: t.flexDirection,
                  alignItems: 'center',
                  padding: 15,
                  gap: 12,
                  borderBottomWidth: index < menuRows.length - 1 ? 1 : 0,
                  borderBottomColor: palette.borderSubtle,
                }}
              >
                <View
                  style={{
                    backgroundColor: palette.primarySoft,
                    width: 36,
                    height: 36,
                    borderRadius: RADII.input,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <IconComponent size={18} color={palette.primarySoftText} />
                </View>

                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      fontSize: 14,
                      fontFamily: FONTS.bold,
                      color: palette.text,
                      textAlign: t.textAlign,
                    }}
                  >
                    {row.label}
                  </Text>
                  {row.sublabel ? (
                    <Text
                      style={{
                        fontSize: 11.5,
                        fontFamily: FONTS.medium,
                        color: palette.textMuted,
                        textAlign: t.textAlign,
                        marginTop: 2,
                      }}
                    >
                      {row.sublabel}
                    </Text>
                  ) : null}
                </View>

                <ChevronRight
                  size={18}
                  color={palette.textMuted}
                  style={isRTL ? { transform: [{ scaleX: -1 }] } : undefined}
                />
              </TouchableOpacity>
            );
          })}
        </View>

        <CivicButton
          label={t.logout}
          variant="danger"
          onPress={() => void handleLogout()}
          isRTL={isRTL}
          icon={<LogOut size={17} color={palette.dangerSoftText} />}
          style={{ marginBottom: 18 }}
        />

        <Text
          style={{
            fontSize: 11,
            color: palette.textMuted,
            textAlign: 'center',
            fontFamily: FONTS.semibold,
          }}
        >
          {t.version}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
