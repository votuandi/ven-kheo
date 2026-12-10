import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { ModuleIcon } from '@/components/module-icon';
import { t } from '@/core/i18n';
import type { ModuleIcon as Icon } from '@/core/module-registry';
import type { TradeId } from '@/core/trades';
import { useTheme } from '@/theme';

const tradeIcons: Record<TradeId, Icon> = {
  'ban-hang': { ios: 'storefront', android: 'storefront' },
  handmade: { ios: 'paintbrush.pointed', android: 'brush' },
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

/** Một dòng chọn nghề: màn Chọn nghề (US-01) và Nghề của tôi trong Cài đặt (US-12). */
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
      style={[
        styles.option,
        {
          minHeight: theme.size.optionMinHeight,
          gap: theme.space.md + 2,
          paddingHorizontal: theme.space.lg,
          paddingVertical: theme.space.md,
          borderRadius: theme.radius.card,
          borderWidth: theme.size.optionBorderWidth,
        },
        selected
          ? {
              backgroundColor: theme.colors.primaryTint,
              borderColor: theme.colors.primary,
            }
          : {
              // Android không làm mờ nền: dùng nền đặc như thẻ kính.
              backgroundColor: Platform.OS === 'android' ? theme.glass.solidFill : theme.glass.fill,
              borderColor: theme.glass.borderColor,
            },
      ]}
    >
      <ModuleIcon icon={tradeIcons[trade]} color={selected ? theme.colors.primary : theme.colors.textSecondary} />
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
        <ModuleIcon icon={{ ios: 'checkmark.circle.fill', android: 'check_circle' }} color={theme.colors.primary} />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  option: { flexDirection: 'row', alignItems: 'center', overflow: 'hidden' },
  text: { flex: 1 },
  badge: { overflow: 'hidden' },
});
