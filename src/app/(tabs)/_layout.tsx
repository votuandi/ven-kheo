import { NativeTabs } from 'expo-router/native-tabs';
import { Platform } from 'react-native';

import { t } from '@/core/i18n';
import { useTheme } from '@/theme';

// Thanh điều hướng của hệ điều hành; mỗi tab giữ màn của nó khi chuyển qua lại (US-02, AC 7).
export default function TabsLayout() {
  const theme = useTheme();
  return (
    <NativeTabs
      tintColor={theme.colors.link}
      backgroundColor={Platform.OS === 'android' ? theme.tabBar.solidFill : theme.tabBar.fill}
      indicatorColor={theme.tabBar.activeFill}
    >
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>{t('tabs.home')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="saved">
        <NativeTabs.Trigger.Label>{t('tabs.saved')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'bookmark', selected: 'bookmark.fill' }} md="bookmark" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="settings">
        <NativeTabs.Trigger.Label>{t('tabs.settings')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'gearshape', selected: 'gearshape.fill' }} md="settings" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
