// Thanh "Đã xóa … · Hoàn tác" nổi ở đáy màn (Đã lưu US-08, Sổ nợ US-26). Màn gọi tự ẩn sau thời hạn của nó.
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '@/core/i18n';
import { useTheme } from '@/theme';

type Props = { message: string; onUndo: () => void; testID: string };

export function UndoBar({ message, onUndo, testID }: Props) {
  const theme = useTheme();
  return (
    <View
      testID={testID}
      accessibilityLiveRegion="polite"
      style={[
        styles.bar,
        {
          left: theme.space.screenX,
          right: theme.space.screenX,
          bottom: theme.space.md,
          gap: theme.space.md,
          paddingLeft: theme.space.lg,
          paddingRight: theme.space.xs,
          minHeight: theme.size.buttonHeight + theme.space.xs,
          borderRadius: theme.radius.button,
          backgroundColor: theme.colors.text,
          boxShadow: theme.elevation.raised,
        },
      ]}
    >
      <Text numberOfLines={1} style={[theme.type.body, styles.grow, { color: theme.colors.onPrimary }]}>
        {message}
      </Text>
      <Pressable
        testID={`${testID}-button`}
        accessibilityRole="button"
        onPress={onUndo}
        style={[styles.button, { minHeight: theme.size.touchMin, paddingHorizontal: theme.space.md }]}
      >
        <Text style={[theme.type.bodyStrong, { color: theme.colors.onPrimaryHighlight }]}>{t('saved.undo')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
  button: { justifyContent: 'center' },
});
