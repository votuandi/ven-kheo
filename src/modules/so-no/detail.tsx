// Một người trong Sổ nợ (US-26): số dư, lịch sử ghi nợ và trả nợ, mới nhất trước; xóa một dòng có hoàn tác (AC 4).
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { GlassCard } from '@/components/glass-card';
import { GroupLabel } from '@/components/group-label';
import { LiquidGlassView } from '@/components/liquid-glass';
import { t } from '@/core/i18n';
import { formatMoney, formatSignedMoney } from '@/core/money';
import { useTheme } from '@/theme';

import { balanceOf } from './calc';
import { dayLabel } from './ledger';
import type { Entry, EntryKind, Person } from './schema';

type Props = {
  person: Person;
  entries: readonly Entry[];
  onBack: () => void;
  onAdd: (kind: EntryKind) => void;
  onRemind: () => void;
  onRemove: (entry: Entry) => void;
};

export function DetailView({ person, entries, onBack, onAdd, onRemind, onRemove }: Props) {
  const theme = useTheme();
  const balance = balanceOf(entries);
  const history = [...entries].sort((a, b) => b.at - a.at);
  return (
    <ScrollView
      testID="so-no-detail"
      style={styles.grow}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingHorizontal: theme.space.screenX, paddingTop: theme.space.xs, paddingBottom: theme.space.xxl * 3, gap: theme.space.md }}
    >
      <Pressable testID="so-no-detail-back" accessibilityRole="button" onPress={onBack} style={[styles.row, { minHeight: theme.size.touchMin }]}>
        <Text style={[theme.type.compactTitle, { color: theme.colors.link }]}>{`‹ ${t('modules.so-no.detail.back')}`}</Text>
      </Pressable>
      <LiquidGlassView variant="card" contentStyle={{ paddingHorizontal: theme.space.lg, paddingVertical: theme.space.md, gap: theme.space.xxs }}>
        <Text accessibilityRole="header" style={[theme.type.screenTitle, { color: theme.colors.text }]}>
          {person.name}
        </Text>
        <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
          {balance < 0 ? t('modules.so-no.overpaid', { amount: formatMoney(-balance) }) : t('modules.so-no.detail.balance')}
        </Text>
        <Text testID="so-no-detail-balance" style={[theme.type.display, { color: theme.colors.text, fontVariant: ['tabular-nums'] }]}>
          {formatMoney(balance)}
        </Text>
      </LiquidGlassView>
      <View style={[styles.row, { gap: theme.space.sm }]}>
        <Button testID="so-no-detail-add-debt" label={t('modules.so-no.detail.addDebt')} onPress={() => onAdd('debt')} style={styles.grow} />
        <Button testID="so-no-detail-add-payment" variant="outline" label={t('modules.so-no.detail.addPayment')} onPress={() => onAdd('payment')} style={styles.grow} />
      </View>
      {person.direction === 'owedToMe' && balance > 0 ? (
        <Button testID="so-no-detail-remind" variant="outline" label={t('modules.so-no.detail.remind')} onPress={onRemind} />
      ) : null}

      <GroupLabel>{t('modules.so-no.detail.history')}</GroupLabel>
      <GlassCard separated testID="so-no-history">
        {history.length === 0 ? (
          <Text style={[theme.type.body, { color: theme.colors.textSecondary, paddingVertical: theme.space.md }]}>{t('modules.so-no.detail.empty')}</Text>
        ) : null}
        {history.map((entry) => (
          <View key={entry.id} testID={`so-no-entry-${entry.id}`} style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.sm, paddingVertical: theme.space.xs }]}>
            <View style={styles.grow}>
              <Text style={[theme.type.body, { color: theme.colors.text }]}>
                {`${t(entry.kind === 'debt' ? 'modules.so-no.detail.debt' : 'modules.so-no.detail.payment')} · ${dayLabel(entry.at)}`}
              </Text>
              {entry.note ? <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{entry.note}</Text> : null}
            </View>
            <Text style={[theme.type.rowValue, { color: entry.kind === 'payment' ? theme.colors.tealText : theme.colors.text }]}>
              {formatSignedMoney(entry.kind === 'payment' ? -entry.amount : entry.amount)}
            </Text>
            <Pressable
              testID={`so-no-delete-${entry.id}`}
              accessibilityRole="button"
              accessibilityLabel={t('modules.so-no.detail.delete', { amount: formatMoney(entry.amount), date: dayLabel(entry.at) })}
              onPress={() => onRemove(entry)}
              style={[styles.center, { minWidth: theme.size.touchMin, minHeight: theme.size.touchMin }]}
            >
              <Text style={[theme.type.bodyStrong, { color: theme.colors.textTertiary }]}>×</Text>
            </Pressable>
          </View>
        ))}
      </GlassCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
});
