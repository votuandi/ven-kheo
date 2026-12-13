// Màn chi tiết một heo đất: số tiền hiện tại, tiền đặt sẵn, tổng đã bỏ thêm, audit log ngày giờ và ghi chú.
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { GlassCard } from '@/components/glass-card';
import { GroupLabel } from '@/components/group-label';
import { LiquidGlassView } from '@/components/liquid-glass';
import { t } from '@/core/i18n';
import { formatMoney, formatSignedMoney } from '@/core/money';
import { useTheme } from '@/theme';

import { bankBalance, depositsTotal, formatDateTime } from './calc';
import type { DepositEntry, PiggyBank } from './schema';

export function DetailView({
  bank,
  deposits,
  onBack,
  onDeposit,
  onRename,
  onDeleteBank,
  onRemoveDeposit,
}: {
  bank: PiggyBank;
  deposits: readonly DepositEntry[];
  onBack: () => void;
  onDeposit: () => void;
  onRename: () => void;
  onDeleteBank: () => void;
  onRemoveDeposit: (entry: DepositEntry) => void;
}) {
  const theme = useTheme();
  const balance = bankBalance(bank, deposits);
  const added = depositsTotal(deposits);

  return (
    <ScrollView
      testID="heo-dat-detail"
      contentContainerStyle={{
        paddingHorizontal: theme.space.screenX,
        paddingTop: theme.space.sm,
        paddingBottom: theme.space.xxl * 2,
        gap: theme.space.lg,
      }}
    >
      <LiquidGlassView variant="pill" contentStyle={[styles.topRow, { paddingHorizontal: theme.space.md, gap: theme.space.sm }]}>
        <Pressable
          testID="heo-dat-detail-back"
          accessibilityRole="button"
          onPress={onBack}
          style={[styles.backBtn, { minHeight: theme.size.touchMin }]}
        >
          <Text style={[theme.type.bodyStrong, { color: theme.colors.link }]}>{t('modules.heo-dat.detail.back')}</Text>
        </Pressable>
        <View style={[styles.topActions, { gap: theme.space.md }]}>
          <Pressable
            testID="heo-dat-detail-rename"
            accessibilityRole="button"
            onPress={onRename}
            style={[styles.backBtn, { minHeight: theme.size.touchMin }]}
          >
            <Text style={[theme.type.body, { color: theme.colors.link }]}>{t('modules.heo-dat.detail.rename')}</Text>
          </Pressable>
          <Pressable
            testID="heo-dat-detail-delete-bank"
            accessibilityRole="button"
            onPress={onDeleteBank}
            style={[styles.backBtn, { minHeight: theme.size.touchMin }]}
          >
            <Text style={[theme.type.body, { color: theme.colors.negative }]}>{t('modules.heo-dat.detail.deleteBank')}</Text>
          </Pressable>
        </View>
      </LiquidGlassView>

      <LiquidGlassView variant="hero" tone="gold" contentStyle={{ padding: theme.space.lg, gap: theme.space.sm }}>
        <Text testID="heo-dat-detail-name" style={[theme.type.screenTitle, { color: theme.colors.text }]}>
          {bank.name}
        </Text>
        <Text style={[theme.type.resultLabel, { color: theme.colors.goldText }]}>{t('modules.heo-dat.detail.currentBalance')}</Text>
        <Text testID="heo-dat-detail-balance" style={[theme.type.display, { color: theme.colors.goldText }]}>
          {formatMoney(balance)}
        </Text>
        <View style={[styles.metaRow, { gap: theme.space.lg, marginTop: theme.space.xs }]}>
          <View>
            <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t('modules.heo-dat.detail.initialAmount')}</Text>
            <Text testID="heo-dat-detail-initial" style={[theme.type.moneyStrong, { color: theme.colors.text }]}>
              {formatMoney(bank.initialAmount)}
            </Text>
          </View>
          <View>
            <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t('modules.heo-dat.detail.addedTotal')}</Text>
            <Text testID="heo-dat-detail-added" style={[theme.type.moneyStrong, { color: theme.colors.positive }]}>
              {formatSignedMoney(added)}
            </Text>
          </View>
        </View>
      </LiquidGlassView>

      <Button testID="heo-dat-detail-deposit" tone="gold" label={t('modules.heo-dat.actions.deposit')} onPress={onDeposit} />

      <View style={{ gap: theme.space.sm }}>
        <GroupLabel>{t('modules.heo-dat.detail.auditTitle', { count: deposits.length })}</GroupLabel>
        {deposits.length === 0 ? (
          <GlassCard>
            <Text testID="heo-dat-detail-empty" style={[theme.type.body, { color: theme.colors.textSecondary, paddingVertical: theme.space.md }]}>
              {t('modules.heo-dat.detail.emptyLog')}
            </Text>
          </GlassCard>
        ) : (
          <GlassCard testID="heo-dat-audit-list" separated>
            {deposits.map((entry) => (
              <View key={entry.id} testID={`heo-dat-log-${entry.id}`} style={[styles.logRow, { paddingVertical: theme.space.md, gap: theme.space.sm }]}>
                <View style={styles.grow}>
                  <Text style={[theme.type.rowValue, { color: theme.colors.positive }]}>{formatSignedMoney(entry.amount)}</Text>
                  <Text style={[theme.type.caption, { color: theme.colors.textSecondary, marginTop: theme.space.xxs }]}>
                    {formatDateTime(entry.at)}
                  </Text>
                  {entry.note !== '' ? (
                    <Text style={[theme.type.body, { color: theme.colors.text, marginTop: theme.space.xs }]}>{entry.note}</Text>
                  ) : null}
                </View>
                <Pressable
                  testID={`heo-dat-log-delete-${entry.id}`}
                  accessibilityRole="button"
                  onPress={() => onRemoveDeposit(entry)}
                  style={[styles.deleteBtn, { minHeight: theme.size.touchMin, minWidth: theme.size.touchMin }]}
                >
                  <Text style={[theme.type.caption, { color: theme.colors.negative }]}>{t('modules.heo-dat.detail.deleteEntry')}</Text>
                </Pressable>
              </View>
            ))}
          </GlassCard>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  topActions: { flexDirection: 'row', alignItems: 'center' },
  backBtn: { justifyContent: 'center' },
  heroCard: {},
  metaRow: { flexDirection: 'row', flexWrap: 'wrap' },
  logRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  grow: { flex: 1 },
  deleteBtn: { alignItems: 'flex-end', justifyContent: 'center' },
});
