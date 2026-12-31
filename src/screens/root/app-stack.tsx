import { Stack } from 'expo-router';

import { t } from '@/core/i18n';
import { useTradeChoice } from '@/core/services';
import { useTheme } from '@/theme';

/**
 * Ngăn điều hướng gốc. Chưa có lựa chọn nghề thì chỉ có màn Chọn nghề; lưu lựa chọn (chọn hay bỏ qua)
 * thì router tự chuyển sang Trang chủ, và các lần mở app sau vào thẳng Trang chủ.
 */
export function AppStack() {
  const theme = useTheme();
  const onboarded = useTradeChoice() !== null;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.colors.background },
        headerStyle: { backgroundColor: theme.colors.background },
        headerTintColor: theme.colors.link,
        headerTitleStyle: {
          ...theme.type.screenTitle,
          color: theme.colors.text,
        },
        headerShadowVisible: false,
        // Nút quay lại của iOS chỉ có mũi tên, không kèm tên màn trước.
        headerBackButtonDisplayMode: 'minimal',
      }}
    >
      {/* Trang chủ và mọi màn khác chỉ mở được sau khi qua màn Chọn nghề (US-01, AC 1 và 2). */}
      <Stack.Protected guard={onboarded}>
        <Stack.Screen name="(tabs)" options={{ title: t('tabs.home') }} />
        <Stack.Screen
          name="module/[id]"
          options={{
            headerShown: true,
            title: '',
            headerStyle: { backgroundColor: theme.colors.freshStart },
            contentStyle: { backgroundColor: theme.colors.freshStart },
          }}
        />
        <Stack.Screen name="fees" options={{ headerShown: true, title: t('fees.title') }} />
        <Stack.Screen name="trades" options={{ headerShown: true, title: t('tradePicker.title') }} />
        <Stack.Screen
          name="share"
          options={{
            headerShown: true,
            presentation: 'modal',
            title: t('share.title'),
            headerStyle: { backgroundColor: theme.colors.primaryDeep },
            headerTintColor: theme.colors.onPrimary,
            headerTitleStyle: {
              ...theme.type.screenTitle,
              color: theme.colors.onPrimary,
            },
            contentStyle: { backgroundColor: theme.colors.primaryDeep },
          }}
        />
        <Stack.Screen name="document" options={{ headerShown: true, title: t('document.previewTitle') }} />
        <Stack.Screen name="seller-profile" options={{ headerShown: true, title: t('sellerProfile.title') }} />
        {/* Màn Mua gói tự vẽ nút Đóng theo mockup 11 (US-11). */}
        <Stack.Screen
          name="purchase"
          options={{ presentation: 'modal', title: t('purchase.title'), contentStyle: { backgroundColor: theme.colors.primarySurface } }}
        />
        <Stack.Screen
          name="coming-soon/[id]"
          options={{
            presentation: 'formSheet',
            sheetAllowedDetents: 'fitToContents',
            sheetGrabberVisible: true,
            sheetCornerRadius: theme.radius.resultPanelTop,
            contentStyle: { backgroundColor: theme.colors.background },
          }}
        />
      </Stack.Protected>
      <Stack.Protected guard={!onboarded}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
    </Stack>
  );
}
