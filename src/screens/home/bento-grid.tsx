import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { LiquidGlassView } from '@/components/liquid-glass';
import { ModuleIcon } from '@/components/module-icon';
import { t } from '@/core/i18n';
import type { ModuleDefinition } from '@/core/module-registry';
import { useTheme } from '@/theme';

type BentoRow = {
  columns: 1 | 2 | 3 | 4;
  items: readonly ModuleDefinition[];
};

/**
 * Chia danh sách module thành Bento Grid chỉ gồm các hàng 4 ô và 3 ô xen kẽ nhau
 * (chỉ dùng 1–2 ô khi bộ lọc trả về tổng số lượng nhỏ hơn 3 hoặc dư đúng 5 mục).
 */
export function buildBentoRows(items: readonly ModuleDefinition[]): BentoRow[] {
  const rows: BentoRow[] = [];
  let i = 0;
  let step = 0;

  while (i < items.length) {
    const remaining = items.length - i;
    let take: 1 | 2 | 3 | 4;

    if (remaining <= 4) {
      take = remaining as 1 | 2 | 3 | 4;
    } else if (remaining === 5) {
      take = 3;
    } else if (remaining === 6 || remaining === 9) {
      take = 3;
    } else if (remaining === 8) {
      take = 4;
    } else {
      take = step % 2 === 0 ? 4 : 3;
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

export const BentoGrid = memo(function BentoGrid({ items, onOpen, testIDPrefix = 'module-tile' }: Props) {
  const theme = useTheme();
  const rows = useMemo(() => buildBentoRows(items), [items]);

  const renderTile = (module: ModuleDefinition, columns: 1 | 2 | 3 | 4) => {
    const comingSoon = module.status === 'coming-soon';
    const tileTestId = `${comingSoon ? 'explore-tile' : testIDPrefix}-${module.id}`;
    const accessibilityLabel = `${t(module.title)}. ${comingSoon ? t('home.comingSoon') : t(module.summary)}`;
    const isFour = columns === 4;
    const tone = module.tone ?? 'blue';
    const badgeBg = comingSoon
      ? theme.colors.goldTint
      : tone === 'green'
        ? theme.colors.freshAccentTint
        : tone === 'gold'
          ? theme.colors.goldTint
          : theme.colors.primaryTint;
    const iconColor = comingSoon
      ? theme.colors.goldText
      : tone === 'green'
        ? theme.colors.tealText
        : tone === 'gold'
          ? theme.colors.goldText
          : theme.colors.primaryDeep;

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
          radius={isFour ? theme.radius.tile + 4 : theme.radius.card + 2}
          style={comingSoon ? { opacity: 0.8 } : undefined}
          contentStyle={[
            styles.tileContent,
            {
              paddingHorizontal: isFour ? theme.space.xs + 2 : theme.space.sm + 2,
              paddingVertical: isFour ? theme.space.sm + 4 : theme.space.md,
              gap: isFour ? theme.space.xs + 2 : theme.space.sm,
              minHeight: isFour ? 98 : 110,
            },
          ]}
        >
          <View
            style={[
              isFour ? styles.iconBadgeSm : styles.iconBadge,
              {
                backgroundColor: badgeBg,
                borderColor: theme.liquidGlass.sideRimColor,
                borderWidth: StyleSheet.hairlineWidth,
                borderRadius: isFour ? theme.radius.button : theme.radius.tile,
              },
            ]}
          >
            <ModuleIcon
              icon={module.icon}
              size={isFour ? 19 : 22}
              color={iconColor}
            />
          </View>

          <View style={styles.textWrap}>
            <Text
              numberOfLines={2}
              style={[
                isFour ? theme.type.tabLabel : theme.type.badge,
                { color: theme.colors.text, textAlign: 'center' },
              ]}
            >
              {t(module.title)}
            </Text>
            {comingSoon ? (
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
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  cell: { flex: 1 },
  tileContent: { alignItems: 'center', justifyContent: 'center' },
  textWrap: { alignItems: 'center', gap: 2 },
  iconBadge: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  iconBadgeSm: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
});
