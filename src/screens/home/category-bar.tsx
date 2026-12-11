import { SymbolView, type AndroidSymbol } from 'expo-symbols';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import type { SFSymbol } from 'sf-symbols-typescript';

import { LiquidGlassView } from '@/components/liquid-glass';
import { t, type TranslationKey } from '@/core/i18n';
import { tradeIds, type TradeId } from '@/core/trades';
import { useTheme } from '@/theme';

export type CategoryFilter = TradeId | null;

const CATEGORY_META: Record<TradeId, { labelKey: TranslationKey; ios: SFSymbol; android: AndroidSymbol }> = {
  'ban-hang': { labelKey: 'home.categories.ban-hang', ios: 'bag.fill', android: 'shopping_bag' },
  handmade: { labelKey: 'home.categories.handmade', ios: 'sparkles', android: 'auto_awesome' },
  'quan-an': { labelKey: 'home.categories.quan-an', ios: 'cup.and.saucer.fill', android: 'local_cafe' },
  tho: { labelKey: 'home.categories.tho', ios: 'wrench.and.screwdriver.fill', android: 'build' },
  'lam-ca': { labelKey: 'home.categories.lam-ca', ios: 'person.fill', android: 'person' },
};

type Props = {
  selected: CategoryFilter;
  onSelect: (category: CategoryFilter) => void;
};

/**
 * Thanh nút phân loại tính năng dạng Liquid Glass:
 * chọn một nhóm để lọc Bento Grid; chạm lại nhóm đang chọn hoặc chạm "Tất cả" để hiện toàn bộ.
 */
export function CategoryBar({ selected, onSelect }: Props) {
  const theme = useTheme();

  const renderChip = (
    key: string,
    label: string,
    active: boolean,
    icon: { ios: SFSymbol; android: AndroidSymbol },
    onPress: () => void,
  ) => (
    <Pressable
      key={key}
      testID={`category-chip-${key}`}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [pressed ? { opacity: 0.85, transform: [{ scale: 0.97 }] } : null]}
    >
      {active ? (
        <Pressable
          pointerEvents="none"
          style={[
            styles.chipInner,
            {
              borderRadius: theme.radius.pill,
              backgroundColor: theme.colors.primary,
              borderColor: theme.liquidGlass.rimColor,
              borderWidth: 1,
              minHeight: theme.size.touchMin,
              paddingHorizontal: theme.space.md + 2,
              gap: theme.space.xs + 2,
              boxShadow: theme.elevation.raised,
            },
          ]}
        >
          <SymbolView name={{ ios: icon.ios, android: icon.android }} size={15} tintColor={theme.colors.onPrimary} />
          <Text style={[theme.type.badge, { color: theme.colors.onPrimary }]}>{label}</Text>
        </Pressable>
      ) : (
        <LiquidGlassView
          variant="pill"
          contentStyle={[
            styles.chipInner,
            {
              minHeight: theme.size.touchMin,
              paddingHorizontal: theme.space.md + 2,
              gap: theme.space.xs + 2,
            },
          ]}
        >
          <SymbolView name={{ ios: icon.ios, android: icon.android }} size={15} tintColor={theme.colors.primaryDeep} />
          <Text style={[theme.type.badge, { color: theme.colors.text }]}>{label}</Text>
        </LiquidGlassView>
      )}
    </Pressable>
  );

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityLabel={t('home.categories.filterLabel')}
      contentContainerStyle={{
        paddingHorizontal: theme.space.screenX,
        gap: theme.space.sm,
        paddingVertical: theme.space.xs,
      }}
    >
      {renderChip(
        'all',
        t('home.categories.all'),
        selected === null,
        { ios: 'square.grid.2x2.fill', android: 'grid_view' },
        () => onSelect(null),
      )}
      {tradeIds.map((tradeId) => {
        const meta = CATEGORY_META[tradeId];
        const active = selected === tradeId;
        return renderChip(
          tradeId,
          t(meta.labelKey),
          active,
          { ios: meta.ios, android: meta.android },
          () => onSelect(active ? null : tradeId),
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  chipInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
