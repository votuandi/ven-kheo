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
        <Stack
          screenOptions={{ headerShown: false, contentStyle: { backgroundColor: themes[scheme].colors.background } }}
        />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
