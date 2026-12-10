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
import { AppState } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { appServices } from '@/core/app-services';
import { t } from '@/core/i18n';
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

  // Bảng phí: nạp bản đã lưu và kiểm bản mới ở nền khi mở app và khi app quay lại trước mặt,
  // không chặn giao diện; lớp bảng phí tự giữ nhịp tối đa một lần mỗi 24 giờ (US-10, AC 2, AC 4).
  useEffect(() => {
    // Bản ghi đã lưu trên máy (US-08, AC 9).
    void appServices.records.load();
    void appServices.preferences.load();
    void appServices.feeConfig.start();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void appServices.feeConfig.refresh();
    });
    return () => subscription.remove();
  }, []);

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
            <Stack.Screen name="fees" options={{ headerShown: true, title: t('fees.title') }} />
            <Stack.Screen
              name="share"
              options={{
                headerShown: true,
                presentation: 'modal',
                title: t('share.title'),
                headerStyle: { backgroundColor: themes[scheme].colors.primaryDeep },
                headerTintColor: themes[scheme].colors.onPrimary,
                headerTitleStyle: { ...themes[scheme].type.screenTitle, color: themes[scheme].colors.onPrimary },
                contentStyle: { backgroundColor: themes[scheme].colors.primaryDeep },
              }}
            />
            <Stack.Screen name="purchase" options={{ headerShown: true, title: t('purchase.title') }} />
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
