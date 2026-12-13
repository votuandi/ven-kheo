import { LiquidGlassSegmentedControl as SegmentedControl } from '@/components/liquid-glass-segmented-control';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { GlassCard } from '@/components/glass-card';
import { GroupLabel } from '@/components/group-label';
import type { FeeChange } from '@/core/fee-config';
import { formatFeeDate, formatFeeValue, type FeeRule } from '@/core/fee-table';
import { t } from '@/core/i18n';
import { formatMoney } from '@/core/money';
import { useFeeState, useServices } from '@/core/services';
import { fontFamilies, useTheme } from '@/theme';

/** "Tính trên giá bán · từ 03/07/2026", "Tối đa 50.000 đ mỗi đơn · …", "Cố định mỗi đơn · …". */
function ruleDetail(rule: FeeRule): string {
  const parts: string[] = [];
  if (rule.type === 'fixed') parts.push(t('fees.fixed'));
  else {
    parts.push(t(rule.base === 'price' ? 'fees.basePrice' : 'fees.baseAfterVoucher'));
    if (rule.cap !== undefined) parts.push(t('fees.cap', { amount: formatMoney(rule.cap) }));
  }
  parts.push(t('fees.since', { date: formatFeeDate(rule.effectiveFrom) }));
  return parts.join(' · ');
}

/** Câu mô tả một lần đổi phí, có mức cũ và mức mới (AC 6). */
export function describeChange(change: FeeChange): string {
  const to = formatFeeValue(change.after);
  const { before, after } = change;
  if (!before) return t('fees.changeNew', { fee: change.name, to });
  const from = formatFeeValue(before);
  const params = { fee: change.name, from, to };
  if (before.type === 'percent' && after.type === 'percent' && before.base === after.base && before.cap === after.cap) {
    if (after.rate > before.rate) return t('fees.changeUp', params);
    if (after.rate < before.rate) return t('fees.changeDown', params);
  }
  if (before.type === 'fixed' && after.type === 'fixed') {
    if (after.amount > before.amount) return t('fees.changeUp', params);
    if (after.amount < before.amount) return t('fees.changeDown', params);
  }
  return t('fees.changeOther', params);
}

/** Màn Bảng phí (US-10): mức phí từng sàn, ngày cập nhật, thay đổi gần đây; kéo xuống để kiểm bản mới. */
export function FeesScreen() {
  const theme = useTheme();
  const { feeConfig } = useServices();
  const { table, changes } = useFeeState();
  const [platformId, setPlatformId] = useState(table.platforms[0].id);
  const [refreshing, setRefreshing] = useState(false);
  const [offline, setOffline] = useState(false);

  const platform = table.platforms.find((p) => p.id === platformId) ?? table.platforms[0];
  const platformChanges = changes.filter((change) => change.platformId === platform.id);

  const refresh = async () => {
    setRefreshing(true);
    try {
      // Kéo để làm mới là cách duy nhất kiểm sớm hơn nhịp 24 giờ (AC 4).
      const outcome = await feeConfig.refresh({ force: true });
      setOffline(outcome === 'offline');
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <ScrollView
      testID="fees-scroll"
      style={[styles.root, { backgroundColor: theme.colors.background }]}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingHorizontal: theme.space.screenX, paddingTop: theme.space.xs, paddingBottom: theme.space.xxl }}
      refreshControl={
        <RefreshControl
          testID="fees-refresh"
          refreshing={refreshing}
          onRefresh={refresh}
          tintColor={theme.colors.primary}
          colors={[theme.colors.primary]}
        />
      }
    >
      {/* Cùng nguồn với thẻ phí trong màn tính, nên hai nơi luôn cùng một ngày cập nhật (AC 5). */}
      <Text testID="fees-updated" style={[theme.type.notice, { color: theme.colors.textSecondary }]}>
        {t('fees.updated', { date: formatFeeDate(table.updatedAt), version: table.version })}
      </Text>
      {offline ? (
        <Text testID="fees-offline" style={[theme.type.caption, { color: theme.colors.textSecondary, marginTop: theme.space.xs }]}>
          {t('fees.offline')}
        </Text>
      ) : null}

      <SegmentedControl
        testID="fees-platform"
        accessibilityLabel={t('fees.platformPicker')}
        values={table.platforms.map((p) => p.name)}
        selectedIndex={table.platforms.findIndex((p) => p.id === platform.id)}
        onChange={(event) => {
          const next = table.platforms[event.nativeEvent.selectedSegmentIndex];
          if (next) setPlatformId(next.id);
        }}
        tintColor={theme.colors.onPrimary}
        appearance="light"
        style={{ minHeight: theme.size.touchMin, marginTop: theme.space.md }}
      />

      <GlassCard separated testID="fees-rules" style={{ marginTop: theme.space.md }}>
        {platform.fees.map((rule) => (
          <View
            key={rule.code}
            testID={`fees-rule-${rule.code}`}
            accessible
            style={[styles.row, { gap: theme.space.sm, minHeight: theme.size.twoLineRowMinHeight, paddingVertical: theme.space.sm }]}
          >
            <View style={[styles.grow, { gap: theme.space.xxs }]}>
              <Text style={[theme.type.rowTitle, { color: theme.colors.text }]}>{rule.name}</Text>
              <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{ruleDetail(rule)}</Text>
            </View>
            <Text testID={`fees-rule-${rule.code}-value`} style={[theme.type.rowValue, styles.value, { color: theme.colors.text, fontFamily: fontFamilies[700] }]}>
              {formatFeeValue(rule)}
            </Text>
          </View>
        ))}
      </GlassCard>

      <View style={{ marginTop: theme.space.xl, gap: theme.space.sm }}>
        <GroupLabel>{t('fees.changes')}</GroupLabel>
        <GlassCard testID="fees-changes" style={{ paddingVertical: theme.space.md, gap: theme.space.md }}>
          {platformChanges.length === 0 ? (
            <Text style={[theme.type.body, { color: theme.colors.textSecondary }]}>{t('fees.noChanges')}</Text>
          ) : (
            platformChanges.map((change) => (
              <View key={`${change.version}-${change.code}`} testID={`fees-change-${change.code}`} accessible style={[styles.change, { gap: theme.space.md }]}>
                <Text style={[theme.type.caption, styles.changeDate, { color: theme.colors.textSecondary }]}>{formatFeeDate(change.effectiveFrom)}</Text>
                <Text style={[theme.type.body, styles.grow, { color: theme.colors.text }]}>{describeChange(change)}</Text>
              </View>
            ))
          )}
        </GlassCard>
      </View>

      <Text style={[theme.type.caption, { color: theme.colors.textSecondary, marginTop: theme.space.xl, lineHeight: 18 }]}>
        {t('fees.disclaimer')}
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
  value: { textAlign: 'right' },
  change: { flexDirection: 'row', alignItems: 'flex-start' },
  changeDate: { width: 76, paddingTop: 2 },
});
