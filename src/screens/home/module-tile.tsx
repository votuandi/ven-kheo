import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { ModuleIcon } from '@/components/module-icon';
import { t } from '@/core/i18n';
import type { ModuleDefinition } from '@/core/module-registry';
import { useTheme } from '@/theme';

type Props = {
  module: ModuleDefinition;
  /** Thẻ tô nền xanh dương: module dùng nhiều nhất của nghề. */
  featured?: boolean;
  onPress: () => void;
};

/** Thẻ module trong lưới "Của bạn". */
export function ModuleTile({ module, featured = false, onPress }: Props) {
  const theme = useTheme();
  const surface = featured
    ? { backgroundColor: theme.colors.primarySurface, boxShadow: theme.elevation.raised }
    : {
        backgroundColor: Platform.OS === 'android' ? theme.glass.solidFill : theme.glass.fill,
        borderColor: theme.glass.borderColor,
        borderWidth: theme.glass.borderWidth,
        boxShadow: theme.elevation.card,
      };
  const titleColor = featured ? theme.colors.onPrimary : theme.colors.text;
  const summaryColor = featured ? theme.colors.onPrimaryMuted : theme.colors.textSecondary;

  return (
    <Pressable
      testID={`module-tile-${module.id}`}
      accessibilityRole="button"
      accessibilityLabel={`${t(module.title)}. ${t(module.summary)}`}
      onPress={onPress}
      android_ripple={{ color: featured ? theme.glass.onPrimaryFill : theme.colors.primaryTint, foreground: true }}
      style={({ pressed }) => [
        styles.tile,
        { borderRadius: theme.radius.card, padding: theme.space.cardX, gap: theme.space.md },
        surface,
        pressed && Platform.OS === 'ios' ? { opacity: 0.85 } : null,
      ]}
    >
      <ModuleIcon icon={module.icon} color={featured ? theme.colors.onPrimary : theme.colors.primary} />
      <View style={{ gap: theme.space.xxs }}>
        <Text style={[theme.type.bodyStrong, styles.title, { color: titleColor }]}>{t(module.title)}</Text>
        <Text style={[theme.type.caption, styles.summary, { color: summaryColor }]}>{t(module.summary)}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: { flex: 1, minHeight: 112, overflow: 'hidden', justifyContent: 'space-between' },
  title: { fontSize: 16 },
  summary: { lineHeight: 17 },
});
