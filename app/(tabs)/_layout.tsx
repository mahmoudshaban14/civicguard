import React from 'react';
import { FilePlus2, Home, Map, UserRound, ClipboardList } from 'lucide-react-native';
import { Tabs } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ColorValue } from 'react-native';

import { useLanguage } from '@/lib/LanguageContext';
import { useAppTheme } from '@/lib/ThemeContext';
import { FONTS } from '@/lib/theme';

const icon =
  (Icon: typeof Home) =>
    ({ color, size }: { color: ColorValue; size: number }) => (
      <Icon color={color} size={size ?? 21} strokeWidth={2} />
    );

export default function TabLayout() {
  const { lang } = useLanguage();
  const { palette, isDark } = useAppTheme();
  const isRTL = lang === 'ar';

  const t = {
    ar: {
      home: 'الرئيسية',
      report: 'إبلاغ',
      reports: 'بلاغاتي',
      map: 'الخريطة',
      profile: 'حسابي',
    },
    en: {
      home: 'Home',
      report: 'Report',
      reports: 'My Reports',
      map: 'Map',
      profile: 'Profile',
    },
  }[lang];

  const screens = [
    <Tabs.Screen key="index" name="index" options={{ title: t.home, tabBarIcon: icon(Home) }} />,
    <Tabs.Screen key="report" name="report" options={{ title: t.report, tabBarIcon: icon(FilePlus2) }} />,
    <Tabs.Screen key="reports" name="reports" options={{ title: t.reports, tabBarIcon: icon(ClipboardList) }} />,
    <Tabs.Screen key="map" name="map" options={{ title: t.map, tabBarIcon: icon(Map) }} />,
    <Tabs.Screen key="profile" name="profile" options={{ title: t.profile, tabBarIcon: icon(UserRound) }} />,
  ];

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Tabs
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: palette.background },
          tabBarStyle: {
            backgroundColor: palette.tabBarBg,
            borderTopColor: palette.tabBarBorder,
            borderTopWidth: 1,
            height: 70,
            paddingTop: 7,
            paddingBottom: 9,
          },
          tabBarLabelStyle: { fontSize: 10.5, fontFamily: FONTS.semibold },
          tabBarActiveTintColor: palette.primary,
          tabBarInactiveTintColor: palette.textMuted,
        }}
      >
        {/* في حالة العربي يتم تعكيس ترتيب العناصر مصفوفياً ليصبح Home أقصى اليمين فورا */}
        {isRTL ? [...screens].reverse() : screens}
      </Tabs>
    </>
  );
}
