import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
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
 * Layer 2 — Các nút phân loại Clear Liquid Glass nổi khối luôn ghim trên cùng khi cuộn.
 * Không có nút "Tất cả"; trạng thái đang chọn vẫn trong suốt dạng kính mờ và đổi màu viền nổi bật.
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
                    styles.selectedOuter,
                    {
                      borderRadius: theme.radius.pill,
                      boxShadow: theme.liquidGlass.pillSelectedShadow,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.selectedClip,
                      {
                        borderRadius: theme.radius.pill,
                        backgroundColor: theme.liquidGlass.pillSelectedFill,
                        borderColor: theme.liquidGlass.pillSelectedBorder,
                        borderWidth: 1.75,
                      },
                    ]}
                  >
                    <BlurView
                      intensity={theme.liquidGlass.blurPill}
                      tint="light"
                      style={StyleSheet.absoluteFill}
                    />
                    <LinearGradient
                      colors={[...theme.liquidGlass.sheenColors]}
                      locations={[0, 0.45, 1]}
                      start={{ x: 0.1, y: 0 }}
                      end={{ x: 0.9, y: 1 }}
                      pointerEvents="none"
                      style={StyleSheet.absoluteFill}
                    />
                    <View
                      style={[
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
                      <Text style={[theme.type.badge, { color: theme.colors.primaryDeep }]}>{label}</Text>
                    </View>
                  </View>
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
  selectedOuter: {
    overflow: 'visible',
  },
  selectedClip: {
    overflow: 'hidden',
  },
  chipInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
