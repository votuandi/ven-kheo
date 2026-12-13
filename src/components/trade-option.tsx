import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { ModuleIcon } from '@/components/module-icon';
import { t } from '@/core/i18n';
import type { ModuleIcon as Icon } from '@/core/module-registry';
import type { TradeId } from '@/core/trades';
import { useTheme } from '@/theme';

const tradeIcons: Record<TradeId, Icon> = {
  'ban-hang': { ios: 'storefront', android: 'storefront' },
  'quan-an': { ios: 'cup.and.saucer', android: 'local_cafe' },
  tho: { ios: 'wrench.and.screwdriver', android: 'build' },
  'lam-ca': { ios: 'clock', android: 'schedule' },
};

export type TradeOptionProps = {
  trade: TradeId;
  selected: boolean;
  comingSoon: boolean;
  onPress: () => void;
};

/** Một dòng chọn nghề Liquid Glass nổi khối trong suốt: màn Chọn nghề (US-01) và Nghề của tôi (US-12). */
export function TradeOption({ trade, selected, comingSoon, onPress }: TradeOptionProps) {
  const theme = useTheme();
  const title = t(`trades.${trade}.title`);
  const summary = t(`trades.${trade}.summary`);
  const notify = comingSoon && selected;
  const label = [title, summary, comingSoon ? t('onboarding.comingSoon') : null, notify ? t('onboarding.willNotify') : null]
    .filter(Boolean)
    .join('. ');

  return (
    <Pressable
      testID={`trade-${trade}`}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      onPress={onPress}
      android_ripple={{ color: theme.colors.primaryTint, foreground: true }}
      style={({ pressed }) => [
        styles.option,
        {
          minHeight: theme.size.optionMinHeight,
          gap: theme.space.md + 2,
          paddingHorizontal: theme.space.lg,
          paddingVertical: theme.space.md,
          borderRadius: theme.radius.card,
          borderWidth: theme.liquidGlass.rimWidth,
        },
        selected
          ? {
              backgroundColor: theme.liquidGlass.pillSelectedFill,
              borderTopColor: theme.liquidGlass.pillSelectedTopBorder,
              borderLeftColor: theme.liquidGlass.pillSelectedBorder,
              borderRightColor: theme.liquidGlass.pillSelectedBorder,
              borderBottomColor: theme.liquidGlass.pillSelectedBottomBorder,
              boxShadow: theme.liquidGlass.pillSelectedShadow,
            }
          : {
              backgroundColor: theme.liquidGlass.cardFill,
              borderTopColor: theme.liquidGlass.rimColor,
              borderLeftColor: theme.liquidGlass.sideRimColor,
              borderRightColor: theme.liquidGlass.sideRimColor,
              borderBottomColor: theme.liquidGlass.bottomRimColor,
              boxShadow: theme.liquidGlass.cardShadow,
            },
        pressed ? styles.pressed : null,
      ]}
    >
      {Platform.OS === 'ios' ? (
        <BlurView intensity={theme.liquidGlass.blurCard} tint="light" style={StyleSheet.absoluteFill} />
      ) : null}
      <LinearGradient
        colors={[...theme.liquidGlass.sheenColors]}
        locations={[0, 0.48, 1]}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={[...theme.liquidGlass.topReflectColors]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        pointerEvents="none"
        style={styles.topReflect}
      />
      <ModuleIcon icon={tradeIcons[trade]} color={selected ? theme.colors.primaryDeep : theme.colors.textSecondary} />
      <View style={[styles.text, { gap: theme.space.xxs }]}>
        <Text style={[theme.type.tileTitle, { color: theme.colors.text }]}>{title}</Text>
        <Text
          style={[
            theme.type.optionSummary,
            {
              color: selected ? theme.colors.textTertiary : theme.colors.textSecondary,
            },
          ]}
        >
          {summary}
        </Text>
        {notify ? (
          <Text style={[theme.type.optionSummary, { color: theme.colors.link }]}>{t('onboarding.willNotify')}</Text>
        ) : null}
      </View>
      {comingSoon ? (
        <Text
          style={[
            theme.type.badge,
            styles.badge,
            {
              color: theme.colors.goldText,
              backgroundColor: theme.colors.goldTint,
              borderRadius: theme.radius.pill,
              paddingHorizontal: theme.space.sm,
              paddingVertical: theme.space.xs,
            },
          ]}
        >
          {t('onboarding.comingSoon')}
        </Text>
      ) : selected ? (
        <ModuleIcon icon={{ ios: 'checkmark.circle.fill', android: 'check_circle' }} color={theme.colors.primaryDeep} />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  option: { flexDirection: 'row', alignItems: 'center', overflow: 'hidden', position: 'relative' },
  topReflect: { position: 'absolute', top: 0, left: 0, right: 0, height: 16 },
  text: { flex: 1 },
  badge: { overflow: 'hidden' },
  pressed: { opacity: 0.88, transform: [{ scale: 0.98 }] },
});
