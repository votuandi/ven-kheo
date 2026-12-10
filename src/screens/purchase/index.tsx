import { Text, View } from 'react-native';

import { t } from '@/core/i18n';
import { useTheme } from '@/theme';

/** Chỗ của màn Mua gói. US-11 dựng màn thật theo mockup 11; tính năng khóa ở các màn khác mở tới đây. */
export function PurchaseScreen() {
  const theme = useTheme();
  return (
    <View testID="purchase-screen" style={{ flex: 1, padding: theme.space.screenX, gap: theme.space.md }}>
      <Text style={[theme.type.body, { color: theme.colors.textSecondary }]}>{t('purchase.pending')}</Text>
    </View>
  );
}
