import {
  BeVietnamPro_400Regular,
  BeVietnamPro_500Medium,
  BeVietnamPro_600SemiBold,
  BeVietnamPro_700Bold,
  useFonts,
} from '@expo-google-fonts/be-vietnam-pro';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { NoticeHost } from '@/components/notice-host';
import { appServices } from '@/core/app-services';
import { syncOwnedPacks } from '@/core/purchases';
import { ServicesProvider } from '@/core/services';
import { AppStack } from '@/screens/root/app-stack';
import { ThemeProvider } from '@/theme';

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
  // Lựa chọn nghề nằm trong cài đặt đã lưu: chờ nạp xong để biết có hiện màn Chọn nghề không (US-01, AC 1 và 2).
  const [preferencesReady, setPreferencesReady] = useState(false);
  const done = (loaded || error !== null) && preferencesReady;

  useEffect(() => {
    if (done) SplashScreen.hideAsync().catch(() => {});
  }, [done]);

  // Bảng phí: nạp bản đã lưu và kiểm bản mới ở nền khi mở app và khi app quay lại trước mặt,
  // không chặn giao diện; lớp bảng phí tự giữ nhịp tối đa một lần mỗi 24 giờ (US-10, AC 2, AC 4).
  useEffect(() => {
    // Bản ghi đã lưu trên máy (US-08, AC 9).
    void appServices.records.load();
    // Gói đã mua: dùng bộ đệm ngay, rồi đối chiếu với store khi có mạng (US-11, AC 5).
    const syncPacks = () => syncOwnedPacks(appServices.purchases, appServices.entitlements.grant);
    void appServices.preferences.load().then(() => {
      setPreferencesReady(true);
      void syncPacks();
    });
    void appServices.feeConfig.start();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      void appServices.feeConfig.refresh();
      void syncPacks();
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
          <AppStack />
          <NoticeHost />
        </ServicesProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
