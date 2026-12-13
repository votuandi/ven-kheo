import { Pressable, StyleSheet, Text, View } from 'react-native';

import { LiquidGlassView } from '@/components/liquid-glass';
import { ModuleIcon } from '@/components/module-icon';
import { t } from '@/core/i18n';
import type { ModuleDefinition } from '@/core/module-registry';
import { useTheme } from '@/theme';

type BentoRow = {
  columns: 2 | 3 | 4;
  items: readonly ModuleDefinition[];
};

/**
 * Chia danh sách module thành Bento Grid dày gọn 3–4 thẻ mỗi hàng xen kẽ hàng 2 thẻ:
 * [3 thẻ] -> [4 thẻ] -> [2 thẻ lớn] -> lặp lại, tự cân bằng phần dư cuối danh sách.
 */
export function buildBentoRows(items: readonly ModuleDefinition[]): BentoRow[] {
  const rows: BentoRow[] = [];
  const pattern: (2 | 3 | 4)[] = [3, 4, 2, 3];
  let i = 0;
  let step = 0;

  while (i < items.length) {
    const remaining = items.length - i;
    let take: 2 | 3 | 4;

    if (remaining <= 4) {
      take = remaining <= 2 ? 2 : (remaining as 3 | 4);
    } else if (remaining === 5) {
      take = 3;
    } else if (remaining === 6) {
      take = 3;
    } else {
      take = pattern[step % pattern.length] as 2 | 3 | 4;
    }

    rows.push({ columns: take, items: items.slice(i, i + take) });
    i += take;
    step += 1;
  }
  return rows;
}

type Props = {
  items: readonly ModuleDefinition[];
  onOpen: (module: ModuleDefinition) => void;
  testIDPrefix?: 'module-tile' | 'explore-tile';
};

export function BentoGrid({ items, onOpen, testIDPrefix = 'module-tile' }: Props) {
  const theme = useTheme();
  const rows = buildBentoRows(items);

  const renderTile = (module: ModuleDefinition, columns: 2 | 3 | 4) => {
    const comingSoon = module.status === 'coming-soon';
    const tileTestId = `${comingSoon ? 'explore-tile' : testIDPrefix}-${module.id}`;
    const accessibilityLabel = `${t(module.title)}. ${comingSoon ? t('home.comingSoon') : t(module.summary)}`;
    const compact = columns >= 3;
    const ultraCompact = columns === 4;

    return (
      <Pressable
        key={module.id}
        testID={tileTestId}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={() => onOpen(module)}
        style={({ pressed }) => [
          styles.cell,
          pressed ? { opacity: 0.86, transform: [{ scale: 0.96 }] } : null,
        ]}
      >
        <LiquidGlassView
          variant="card"
          radius={ultraCompact ? theme.radius.tile + 4 : theme.radius.card + 2}
          style={comingSoon ? { opacity: 0.8 } : undefined}
          contentStyle={[
            compact ? styles.compactContent : styles.wideContent,
            {
              paddingHorizontal: ultraCompact ? theme.space.xs + 2 : compact ? theme.space.sm + 2 : theme.space.cardX + 2,
              paddingVertical: ultraCompact ? theme.space.sm + 4 : compact ? theme.space.md : theme.space.cardX + 2,
              gap: ultraCompact ? theme.space.xs + 2 : theme.space.sm,
              minHeight: ultraCompact ? 96 : compact ? 108 : 116,
            },
          ]}
        >
          <View style={compact ? styles.compactIconRow : styles.wideTopRow}>
            <View
              style={[
                ultraCompact ? styles.iconBadgeSm : styles.iconBadge,
                {
                  backgroundColor: comingSoon ? theme.colors.goldTint : theme.colors.primaryTint,
                  borderColor: theme.liquidGlass.rimColor,
                  borderWidth: 1.25,
                  borderRadius: ultraCompact ? theme.radius.button : theme.radius.tile,
                },
              ]}
            >
              <ModuleIcon
                icon={module.icon}
                size={ultraCompact ? 19 : 22}
                color={comingSoon ? theme.colors.goldText : theme.colors.primaryDeep}
              />
            </View>
            {comingSoon && !compact ? (
              <View
                style={[
                  styles.soonBadge,
                  { backgroundColor: theme.colors.goldTint, borderRadius: theme.radius.pill },
                ]}
              >
                <Text style={[theme.type.caption, { color: theme.colors.goldText }]}>{t('home.comingSoon')}</Text>
              </View>
            ) : null}
          </View>

          <View style={compact ? styles.compactTextWrap : { gap: theme.space.xxs }}>
            <Text
              numberOfLines={compact ? 2 : 1}
              style={[
                ultraCompact ? theme.type.tabLabel : compact ? theme.type.badge : theme.type.tileTitle,
                {
                  color: theme.colors.text,
                  textAlign: compact ? 'center' : 'left',
                },
              ]}
            >
              {t(module.title)}
            </Text>
            {!compact ? (
              <Text
                numberOfLines={2}
                style={[
                  theme.type.tileSummary,
                  { color: comingSoon ? theme.colors.goldText : theme.colors.textSecondary },
                ]}
              >
                {comingSoon ? t('home.comingSoon') : t(module.summary)}
              </Text>
            ) : comingSoon ? (
              <Text numberOfLines={1} style={[theme.type.tabLabel, { color: theme.colors.goldText, textAlign: 'center' }]}>
                {t('home.comingSoon')}
              </Text>
            ) : null}
          </View>
        </LiquidGlassView>
      </Pressable>
    );
  };

  return (
    <View style={{ gap: theme.space.cardGap }} testID="home-bento-grid">
      {rows.map((row) => (
        <View
          key={row.items.map((item) => item.id).join('-')}
          style={[styles.row, { gap: row.columns === 4 ? theme.space.sm : theme.space.cardGap }]}
        >
          {row.items.map((item) => renderTile(item, row.columns))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  cell: { flex: 1 },
  wideContent: { justifyContent: 'space-between' },
  compactContent: { alignItems: 'center', justifyContent: 'center' },
  wideTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  compactIconRow: { alignItems: 'center', justifyContent: 'center' },
  compactTextWrap: { alignItems: 'center', gap: 2 },
  iconBadge: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  iconBadgeSm: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  soonBadge: { paddingHorizontal: 8, paddingVertical: 3 },
});
