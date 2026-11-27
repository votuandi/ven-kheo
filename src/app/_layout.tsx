import {
  BeVietnamPro_400Regular,
  BeVietnamPro_500Medium,
  BeVietnamPro_600SemiBold,
  BeVietnamPro_700Bold,
  useFonts,
} from '@expo-google-fonts/be-vietnam-pro';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { appServices } from '@/core/app-services';
import { ServicesProvider } from '@/core/services';
import { ThemeProvider, themes } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  // Khóa trùng tên họ font trong src/theme.ts (fontFamilies).
  const [loaded, error] = useFonts({
    BeVietnamPro_400Regular,
    BeVietnamPro_500Medium,
    BeVietnamPro_600SemiBold,
    BeVietnamPro_700Bold,
  });
  // Bản 1.0 khóa giao diện sáng; US-32 chọn scheme theo hệ thống hoặc cài đặt tại đây.
  const scheme = 'light';
  const done = loaded || error !== null;

  useEffect(() => {
    if (done) SplashScreen.hideAsync().catch(() => {});
  }, [done]);

  // Lỗi nạp font thì chạy tiếp với font hệ thống, không chặn app.
  if (!done) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider scheme={scheme}>
        <StatusBar style="dark" />
        <ServicesProvider value={appServices}>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: themes[scheme].colors.background },
              headerStyle: { backgroundColor: themes[scheme].colors.background },
              headerTintColor: themes[scheme].colors.link,
              headerTitleStyle: { ...themes[scheme].type.screenTitle, color: themes[scheme].colors.text },
              headerShadowVisible: false,
            }}
          >
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="module/[id]" options={{ headerShown: true, title: '' }} />
            <Stack.Screen
              name="coming-soon/[id]"
              options={{
                presentation: 'formSheet',
                sheetAllowedDetents: 'fitToContents',
                sheetGrabberVisible: true,
                sheetCornerRadius: themes[scheme].radius.resultPanelTop,
                contentStyle: { backgroundColor: themes[scheme].colors.background },
              }}
            />
          </Stack>
        </ServicesProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
