import React from 'react';
import { FilePlus2, Home, Map, UserRound, ClipboardList } from 'lucide-react-native';
import { Tabs } from 'expo-router';
import { Text, useWindowDimensions, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import type { ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLanguage } from '@/lib/LanguageContext';
import { useAppTheme } from '@/lib/ThemeContext';
import { createShadow, FONTS } from '@/lib/theme';

const makeIcon =
  (Icon: typeof Home, chip: { bg: string; border: string }) =>
    ({ color, focused }: { color: ColorValue; size: number; focused: boolean }) => (
      <View
        style={{
          width: 44,
          height: 24,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: focused ? chip.border : 'transparent',
          backgroundColor: focused ? chip.bg : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon color={color} size={18} strokeWidth={focused ? 2.4 : 2} />
      </View>
    );

const makeLabel =
  (title: string) =>
    ({ color, focused }: { color: string; focused: boolean }) => (
      <Text
        numberOfLines={1}
        style={{
          color,
          fontSize: 10.5,
          lineHeight: 15,
          fontFamily: focused ? FONTS.bold : FONTS.semibold,
          textAlign: 'center',
          marginTop: 2,
          includeFontPadding: false,
        }}
      >
        {title}
      </Text>
    );

export default function TabLayout() {
  const { lang } = useLanguage();
  const { palette, isDark } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { width: winW } = useWindowDimensions();
  const barW = Math.min(winW - 24, 460);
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

  const chip = { bg: palette.navActiveBg, border: palette.navActiveBorder };

  const screens = [
    <Tabs.Screen key="index" name="index" options={{ title: t.home, tabBarLabel: makeLabel(t.home), tabBarAccessibilityLabel: t.home, tabBarIcon: makeIcon(Home, chip) }} />,
    <Tabs.Screen key="report" name="report" options={{ title: t.report, tabBarLabel: makeLabel(t.report), tabBarAccessibilityLabel: t.report, tabBarIcon: makeIcon(FilePlus2, chip) }} />,
    <Tabs.Screen key="reports" name="reports" options={{ title: t.reports, tabBarLabel: makeLabel(t.reports), tabBarAccessibilityLabel: t.reports, tabBarIcon: makeIcon(ClipboardList, chip) }} />,
    <Tabs.Screen key="map" name="map" options={{ title: t.map, tabBarLabel: makeLabel(t.map), tabBarAccessibilityLabel: t.map, tabBarIcon: makeIcon(Map, chip) }} />,
    <Tabs.Screen key="profile" name="profile" options={{ title: t.profile, tabBarLabel: makeLabel(t.profile), tabBarAccessibilityLabel: t.profile, tabBarIcon: makeIcon(UserRound, chip) }} />,
  ];

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Tabs
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: palette.background },
          tabBarShowLabel: true,
          tabBarLabelPosition: 'below-icon',
          tabBarStyle: {
            position: 'absolute',
            left: (winW - barW) / 2,
            bottom: Math.max(insets.bottom, 12),
            width: barW,
            backgroundColor: palette.tabBarBg,
            borderWidth: 1,
            borderColor: palette.tabBarBorder,
            borderTopWidth: 1,
            borderRadius: 34,
            height: 68,
            paddingTop: 4,
            paddingBottom: 8,
            paddingHorizontal: 8,
            ...createShadow('elevated', palette.shadowColor),
          },
          tabBarItemStyle: {
            flex: 1,
            height: 56,
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            paddingVertical: 2,
          },
          tabBarIconStyle: {
            height: 24,
            marginTop: 0,
            marginBottom: 0,
          },
          tabBarActiveTintColor: palette.navActiveText,
          tabBarInactiveTintColor: palette.navInactive,
        }}
      >
        {isRTL ? [...screens].reverse() : screens}
      </Tabs>
    </>
  );
}