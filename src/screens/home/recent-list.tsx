import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GlassCard } from '@/components/glass-card';
import { t } from '@/core/i18n';
import type { ModuleRegistry } from '@/core/module-registry';
import { formatMoney, formatSignedMoney } from '@/core/money';
import type { SavedRecord } from '@/core/records';
import { fontFamilies, useTheme, type Theme } from '@/theme';

type Props = {
  records: readonly SavedRecord[];
  modules: ModuleRegistry;
  onOpen: (record: SavedRecord) => void;
};

function headline(record: SavedRecord, theme: Theme): { text: string; color: string } {
  const { value, kind } = record.headline;
  if (kind === 'amount') return { text: formatMoney(value), color: theme.colors.text };
  if (value < 0) return { text: t('home.loss', { amount: formatSignedMoney(value) }), color: theme.colors.negative };
  return { text: formatSignedMoney(value), color: value > 0 ? theme.colors.positive : theme.colors.text };
}

/** Danh sách "Gần đây": tên bản ghi, module và con số kết quả chính. */
export function RecentList({ records, modules, onOpen }: Props) {
  const theme = useTheme();

  return (
    <GlassCard separated style={{ paddingHorizontal: 0, overflow: 'hidden' }} testID="recent-list">
      {records.map((record) => {
        const module = modules.get(record.moduleId);
        const moduleTitle = module ? t(module.title) : '';
        const subtitle = record.detail ? t('home.recentSubtitle', { module: moduleTitle, detail: record.detail }) : moduleTitle;
        const result = headline(record, theme);
        return (
          <Pressable
            key={record.id}
            testID={`recent-${record.id}`}
            accessibilityRole="button"
            accessibilityLabel={`${record.name}. ${subtitle}. ${result.text}`}
            onPress={() => onOpen(record)}
            android_ripple={{ color: theme.colors.primaryTint }}
            style={({ pressed }) => [
              styles.row,
              { minHeight: 60, paddingHorizontal: theme.space.cardX, gap: theme.space.md },
              pressed ? { backgroundColor: theme.colors.primaryTint } : null,
            ]}
          >
            <View style={[styles.text, { gap: theme.space.xxs }]}>
              <Text numberOfLines={1} style={[theme.type.body, styles.name, { color: theme.colors.text }]}>
                {record.name}
              </Text>
              <Text numberOfLines={1} style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
                {subtitle}
              </Text>
            </View>
            <Text style={[theme.type.moneyStrong, styles.value, { color: result.color }]}>{result.text}</Text>
          </Pressable>
        );
      })}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  text: { flex: 1 },
  name: { fontFamily: fontFamilies[500] },
  value: { fontSize: 15 },
});
