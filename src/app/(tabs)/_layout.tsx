import { Tabs } from 'expo-router';

import { LiquidGlassTabBar } from '@/components/liquid-glass-tab-bar';
import { t } from '@/core/i18n';

// Thanh điều hướng dạng Liquid Glass nổi kiểu iOS 27; mỗi tab giữ trạng thái riêng khi chuyển qua lại.
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <LiquidGlassTabBar {...props} />}
    >
      <Tabs.Screen name="index" options={{ title: t('tabs.home') }} />
      <Tabs.Screen name="saved" options={{ title: t('tabs.saved') }} />
      <Tabs.Screen name="settings" options={{ title: t('tabs.settings') }} />
    </Tabs>
  );
}
