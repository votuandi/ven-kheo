import { Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '@/core/i18n';
import { formatMoney, formatSignedMoney } from '@/core/money';
import type { RecordHeadline } from '@/core/records';
import { useTheme, type Theme } from '@/theme';

function headlineText(headline: RecordHeadline, theme: Theme): { text: string; color: string } {
  const { value, kind } = headline;
  if (kind === 'amount') return { text: formatMoney(value), color: theme.colors.text };
  // Lỗ có chữ và dấu trừ, không chỉ màu.
  if (value < 0) return { text: t('home.loss', { amount: formatSignedMoney(value) }), color: theme.colors.negative };
  return { text: formatSignedMoney(value), color: value > 0 ? theme.colors.positive : theme.colors.text };
}

type Props = {
  name: string;
  subtitle: string;
  headline: RecordHeadline;
  onPress: () => void;
  onLongPress?: () => void;
  accessibilityHint?: string;
  testID?: string;
};

/** Một dòng bản ghi: tên, dòng phụ và con số kết quả chính. Dùng ở "Gần đây" và "Đã lưu". */
export function RecordRow({ name, subtitle, headline, onPress, onLongPress, accessibilityHint, testID }: Props) {
  const theme = useTheme();
  const result = headlineText(headline, theme);

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`${name}. ${subtitle}. ${result.text}`}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      onLongPress={onLongPress}
      android_ripple={{ color: theme.colors.primaryTint }}
      style={({ pressed }) => [
        styles.row,
        { minHeight: theme.size.twoLineRowMinHeight, paddingHorizontal: theme.space.cardX, gap: theme.space.md },
        pressed ? { backgroundColor: theme.colors.primaryTint } : null,
      ]}
    >
      <View style={[styles.text, { gap: theme.space.xxs }]}>
        <Text numberOfLines={1} style={[theme.type.rowTitle, { color: theme.colors.text }]}>
          {name}
        </Text>
        <Text numberOfLines={1} style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
          {subtitle}
        </Text>
      </View>
      <Text testID={testID ? `${testID}-value` : undefined} style={[theme.type.rowValue, { color: result.color }]}>
        {result.text}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  text: { flex: 1 },
});
