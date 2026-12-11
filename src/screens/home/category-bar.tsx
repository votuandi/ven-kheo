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
 * Layer 2 — Dải nút phân loại tính năng nằm đè lên Layer 1 với nền kính mờ phía sau.
 * Không có nút "Tất cả": mặc định không chọn gì (hiện tất cả), chạm một nhóm để lọc,
 * chạm lại chính nhóm đó để bỏ chọn và hiện lại tất cả.
 */
export function CategoryBar({ selected, onSelect }: Props) {
  const theme = useTheme();

  return (
    <View
      testID="home-category-bar"
      style={[
        styles.band,
        {
          backgroundColor: theme.liquidGlass.categoryBandFill,
          borderTopColor: theme.liquidGlass.rimColor,
          borderTopWidth: StyleSheet.hairlineWidth,
        },
      ]}
    >
      <BlurView intensity={theme.liquidGlass.blurPill} tint="light" style={StyleSheet.absoluteFill} />
      <LinearGradient
        colors={[theme.colors.glassSpecularTop, theme.colors.glassSpecularMid, theme.colors.glassSpecularBottom]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityLabel={t('home.categories.filterLabel')}
        contentContainerStyle={{
          paddingHorizontal: theme.space.screenX,
          gap: theme.space.sm,
          paddingVertical: theme.space.sm + 2,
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
              style={({ pressed }) => [pressed ? { opacity: 0.86, transform: [{ scale: 0.97 }] } : null]}
            >
              {active ? (
                <View
                  style={[
                    styles.chipInner,
                    {
                      borderRadius: theme.radius.pill,
                      backgroundColor: theme.colors.primary,
                      borderColor: theme.liquidGlass.rimColor,
                      borderWidth: 1.25,
                      minHeight: theme.size.touchMin - 4,
                      paddingHorizontal: theme.space.md + 2,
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
                      minHeight: theme.size.touchMin - 4,
                      paddingHorizontal: theme.space.md + 2,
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
  band: {
    overflow: 'hidden',
  },
  chipInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
