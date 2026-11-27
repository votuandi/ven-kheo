import { Pressable, StyleSheet, Text } from 'react-native';

import { t } from '@/core/i18n';
import type { ModuleDefinition } from '@/core/module-registry';
import { useTheme } from '@/theme';

type Props = { module: ModuleDefinition; onPress: () => void };

/** Ô trong hàng "Khám phá": module ngoài nghề đã chọn, hoặc module sắp có. */
export function ExploreTile({ module, onPress }: Props) {
  const theme = useTheme();
  const comingSoon = module.status === 'coming-soon';

  return (
    <Pressable
      testID={`explore-tile-${module.id}`}
      accessibilityRole="button"
      accessibilityLabel={`${t(module.title)}. ${comingSoon ? t('home.comingSoon') : t(module.summary)}`}
      onPress={onPress}
      android_ripple={{ color: theme.colors.primaryTint, foreground: true }}
      style={({ pressed }) => [
        styles.tile,
        {
          borderRadius: theme.radius.button,
          borderColor: theme.colors.primaryTint,
          paddingHorizontal: theme.space.cardX,
          paddingVertical: theme.space.md,
          gap: theme.space.xs,
          minHeight: theme.size.touchMin,
        },
        pressed ? { backgroundColor: theme.colors.primaryTint } : null,
      ]}
    >
      <Text style={[theme.type.bodyStrong, styles.title, { color: theme.colors.text }]}>{t(module.title)}</Text>
      <Text
        numberOfLines={2}
        style={[theme.type.caption, { color: comingSoon ? theme.colors.goldText : theme.colors.textSecondary }]}
      >
        {comingSoon ? t('home.comingSoon') : t(module.summary)}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: { flex: 1, borderWidth: 1, borderStyle: 'dashed', overflow: 'hidden' },
  title: { fontSize: 14 },
});
