import { SymbolView, type AndroidSymbol } from 'expo-symbols';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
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
 * Layer 2 — Các nút phân loại trong suốt nổi khối phong cách Clear Liquid Glass iOS 27,
 * nổi trực tiếp trên Layer 1 (không có dải nền mờ bọc phía sau).
 * Mặc định không chọn nhóm nào (hiện tất cả); chạm lại nhóm đang chọn để bỏ lọc.
 */
export function CategoryBar({ selected, onSelect }: Props) {
  const theme = useTheme();

  return (
    <View testID="home-category-bar" pointerEvents="box-none">
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityLabel={t('home.categories.filterLabel')}
        contentContainerStyle={{
          paddingHorizontal: theme.space.screenX,
          gap: theme.space.sm + 2,
          paddingVertical: theme.space.sm,
        }}
      >
        {tradeIds.map((tradeId) => {
          const meta = CATEGORY_META[tradeId];
          const label = t(meta.labelKey);
          const active = selected === tradeId;

          return (
            <Pressable
              key={tradeId}
              testID={`category-chip-${tradeId}`}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={label}
              onPress={() => onSelect(active ? null : tradeId)}
              style={({ pressed }) => [pressed ? { opacity: 0.86, transform: [{ scale: 0.96 }] } : null]}
            >
              {active ? (
                <View
                  style={[
                    styles.chipInner,
                    {
                      borderRadius: theme.radius.pill,
                      backgroundColor: theme.colors.primary,
                      borderColor: theme.liquidGlass.rimColor,
                      borderWidth: 1.5,
                      minHeight: theme.size.touchMin - 2,
                      paddingHorizontal: theme.space.md + 4,
                      gap: theme.space.xs + 2,
                      boxShadow: theme.elevation.raised,
                    },
                  ]}
                >
                  <SymbolView
                    name={{ ios: meta.ios, android: meta.android }}
                    size={15}
                    tintColor={theme.colors.onPrimary}
                  />
                  <Text style={[theme.type.badge, { color: theme.colors.onPrimary }]}>{label}</Text>
                </View>
              ) : (
                <LiquidGlassView
                  variant="pill"
                  contentStyle={[
                    styles.chipInner,
                    {
                      minHeight: theme.size.touchMin - 2,
                      paddingHorizontal: theme.space.md + 4,
                      gap: theme.space.xs + 2,
                    },
                  ]}
                >
                  <SymbolView
                    name={{ ios: meta.ios, android: meta.android }}
                    size={15}
                    tintColor={theme.colors.primaryDeep}
                  />
                  <Text style={[theme.type.badge, { color: theme.colors.text }]}>{label}</Text>
                </LiquidGlassView>
              )}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  chipInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
