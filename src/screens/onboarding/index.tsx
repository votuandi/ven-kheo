import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { TradeOption } from '@/components/trade-option';
import { t } from '@/core/i18n';
import { tradeHasModules } from '@/core/module-registry';
import { useServices } from '@/core/services';
import { tradeIds, type TradeId } from '@/core/trades';
import { useTheme } from '@/theme';

/**
 * Màn Chọn nghề (US-01): hiện một lần trước Trang chủ. Lưu lựa chọn là xong; vỏ app tự chuyển sang
 * Trang chủ khi lựa chọn đã có (src/screens/root/app-stack.tsx).
 */
export function Onboarding() {
  const theme = useTheme();
  const { modules, trades, analytics } = useServices();
  const [selected, setSelected] = useState<readonly TradeId[]>([]);

  const toggle = (trade: TradeId, comingSoon: boolean) => {
    const on = !selected.includes(trade);
    setSelected(on ? tradeIds.filter((id) => id === trade || selected.includes(id)) : selected.filter((id) => id !== trade));
    // Chọn nghề chưa có module là đăng ký quan tâm; gửi một lần mỗi nghề trong phiên (AC 5).
    if (on && comingSoon) analytics.trackOnce(`onboarding_interest:${trade}`, 'onboarding_interest', { trade });
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <ScrollView
        testID="onboarding-scroll"
        contentContainerStyle={{
          paddingHorizontal: theme.space.screenX,
          paddingTop: theme.space.xxl,
          paddingBottom: theme.space.xl,
        }}
      >
        <Text style={[theme.type.brand, { color: theme.colors.link }]}>{t('app.name')}</Text>
        <Text
          accessibilityRole="header"
          style={[theme.type.screenTitleLarge, { color: theme.colors.text, marginTop: theme.space.xl }]}
        >
          {t('onboarding.title')}
        </Text>
        <Text style={[theme.type.lead, { color: theme.colors.textSecondary, marginTop: theme.space.sm }]}>
          {t('onboarding.lead')}
        </Text>
        <View style={{ marginTop: theme.space.xl, gap: theme.space.cardGap }}>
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
      <View
        style={{
          paddingHorizontal: theme.space.screenX,
          paddingBottom: theme.space.md,
          gap: theme.space.xs + 2,
        }}
      >
        <Button
          testID="onboarding-start"
          label={selected.length > 0 ? t('onboarding.startWith', { count: selected.length }) : t('onboarding.start')}
          disabled={selected.length === 0}
          onPress={() => trades.set({ kind: 'chosen', trades: selected })}
        />
        <Pressable
          testID="onboarding-skip"
          accessibilityRole="button"
          onPress={() => trades.set({ kind: 'skipped' })}
          style={({ pressed }) => [styles.skip, { minHeight: theme.size.touchMin }, pressed ? styles.pressed : null]}
        >
          <Text style={[theme.type.rowTitle, { color: theme.colors.link }]}>{t('onboarding.skip')}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  skip: { alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
});
