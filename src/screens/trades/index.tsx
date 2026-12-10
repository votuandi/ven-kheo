import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { TradeOption } from '@/components/trade-option';
import { t } from '@/core/i18n';
import { tradeHasModules } from '@/core/module-registry';
import { useServices, useTradeChoice } from '@/core/services';
import { tradeIds, type TradeId } from '@/core/trades';
import { useTheme } from '@/theme';

/**
 * "Nghề của tôi" mở từ Cài đặt (US-12): cùng danh sách với màn Chọn nghề (US-01), điền sẵn lựa chọn đang có.
 * Lưu chỉ đổi lựa chọn nghề; Trang chủ vẽ lại ngay, bản ghi đã lưu không bị đụng tới (AC 1).
 */
export function TradePicker() {
  const theme = useTheme();
  const router = useRouter();
  const { modules, trades, analytics } = useServices();
  const current = useTradeChoice();
  const [selected, setSelected] = useState<readonly TradeId[]>(current?.kind === 'chosen' ? current.trades : []);

  const toggle = (trade: TradeId, comingSoon: boolean) => {
    const on = !selected.includes(trade);
    setSelected(on ? tradeIds.filter((id) => id === trade || selected.includes(id)) : selected.filter((id) => id !== trade));
    if (on && comingSoon) analytics.trackOnce(`onboarding_interest:${trade}`, 'onboarding_interest', { trade });
  };

  const save = (next: Parameters<typeof trades.set>[0]) => {
    trades.set(next);
    router.back();
  };

  return (
    <SafeAreaView edges={['bottom']} style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: theme.space.screenX, paddingTop: theme.space.md, paddingBottom: theme.space.xl }}>
        <Text style={[theme.type.lead, { color: theme.colors.textSecondary }]}>{t('tradePicker.lead')}</Text>
        <View style={{ marginTop: theme.space.lg, gap: theme.space.cardGap }}>
          {tradeIds.map((trade) => {
            const comingSoon = !tradeHasModules(modules, trade);
            return (
              <TradeOption
                key={trade}
                trade={trade}
                comingSoon={comingSoon}
                selected={selected.includes(trade)}
                onPress={() => toggle(trade, comingSoon)}
              />
            );
          })}
        </View>
      </ScrollView>
      <View style={{ paddingHorizontal: theme.space.screenX, paddingBottom: theme.space.md, gap: theme.space.xs + 2 }}>
        <Button
          testID="trades-save"
          label={t('tradePicker.save')}
          disabled={selected.length === 0}
          onPress={() => save({ kind: 'chosen', trades: selected })}
        />
        <Pressable
          testID="trades-show-all"
          accessibilityRole="button"
          onPress={() => save({ kind: 'skipped' })}
          style={({ pressed }) => [styles.link, { minHeight: theme.size.touchMin }, pressed ? styles.pressed : null]}
        >
          <Text style={[theme.type.rowTitle, { color: theme.colors.link }]}>{t('tradePicker.showAll')}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  link: { alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
});
