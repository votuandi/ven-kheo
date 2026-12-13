// Màn chính Heo đất (Ghi nhớ tiền để dành): tổng tiền để dành, danh sách heo đất, tạo heo, bỏ tiền, xem audit log.
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { GlassCard } from '@/components/glass-card';
import { GroupLabel } from '@/components/group-label';
import { LiquidGlassView } from '@/components/liquid-glass';
import { ModuleBackdrop } from '@/components/module-backdrop';
import { ModuleMascotBanner } from '@/components/module-mascot';
import { UndoBar } from '@/components/undo-bar';
import { t, type TranslationKey } from '@/core/i18n';
import type { ModuleScreenProps } from '@/core/module-registry';
import { formatMoney } from '@/core/money';
import { usePreference, useServices } from '@/core/services';
import { useTheme } from '@/theme';

import { formatDateTime, savingsTotal } from './calc';
import { DetailView } from './detail';
import {
  addBank,
  addDeposit,
  bankSummaries,
  depositsOf,
  readBook,
  removeBank,
  removeDeposit,
  renameBank,
  restoreDeposit,
} from './ledger';
import { BOOK_KEY, MODULE_ID, UNDO_MS, type DepositEntry, type PiggyBank, type PiggyBook } from './schema';
import { CreateBankSheet, DepositSheet, RenameBankSheet, type CreateBankForm, type DepositForm } from './sheets';

const newId = (prefix: string, time: number) =>
  `${prefix}-${time.toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

export function HeoDatScreen(_props: ModuleScreenProps) {
  const theme = useTheme();
  const { preferences, analytics, now } = useServices();
  const book = readBook(usePreference(BOOK_KEY));

  const [detailId, setDetailId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [depositTarget, setDepositTarget] = useState<PiggyBank | null>(null);
  const [renameTarget, setRenameTarget] = useState<PiggyBank | null>(null);
  const [undo, setUndo] = useState<{ entry: DepositEntry; index: number } | null>(null);

  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), UNDO_MS);
    return () => clearTimeout(timer);
  }, [undo]);

  const current = () => readBook(preferences.get(BOOK_KEY));
  const save = (change: (prev: PiggyBook) => PiggyBook) => preferences.set(BOOK_KEY, change(current()));

  const handleCreateBank = (form: CreateBankForm): TranslationKey | null => {
    const time = now();
    const created: PiggyBank = {
      id: newId('pb', time),
      name: form.name,
      initialAmount: form.initialAmount,
      createdAt: time,
    };
    save((prev) => addBank(prev, created));
    analytics.track('record_saved', { module: MODULE_ID });
    setCreating(false);
    return null;
  };

  const handleDeposit = (form: DepositForm): TranslationKey | null => {
    const entry: DepositEntry = {
      id: newId('dp', now()),
      bankId: form.bankId,
      amount: form.amount,
      note: form.note,
      at: form.at,
    };
    save((prev) => addDeposit(prev, entry));
    analytics.track('record_saved', { module: MODULE_ID });
    setDepositTarget(null);
    return null;
  };

  const handleRenameBank = (bankId: string, name: string): TranslationKey | null => {
    save((prev) => renameBank(prev, bankId, name));
    setRenameTarget(null);
    return null;
  };

  const handleDeleteBank = (bank: PiggyBank) => {
    Alert.alert(
      t('modules.heo-dat.deleteBank.title'),
      t('modules.heo-dat.deleteBank.message', { name: bank.name }),
      [
        { text: t('modules.heo-dat.actions.cancel'), style: 'cancel' },
        {
          text: t('modules.heo-dat.actions.delete'),
          style: 'destructive',
          onPress: () => {
            save((prev) => removeBank(prev, bank.id));
            if (detailId === bank.id) setDetailId(null);
          },
        },
      ],
    );
  };

  const handleRemoveDeposit = (entry: DepositEntry) => {
    const prev = current();
    const index = prev.deposits.findIndex((item) => item.id === entry.id);
    if (index < 0) return;
    save((latest) => removeDeposit(latest, entry.id));
    setUndo({ entry, index });
  };

  const handleUndo = () => {
    if (!undo) return;
    const { entry, index } = undo;
    setUndo(null);
    save((prev) => restoreDeposit(prev, entry, index));
  };

  const detailBank = detailId ? book.banks.find((b) => b.id === detailId) : undefined;
  const summaries = bankSummaries(book);
  const total = savingsTotal(book.banks, book.deposits);

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.piggyStart }]}>
      <ModuleBackdrop variant="warm" />
      {detailBank ? (
        <DetailView
          bank={detailBank}
          deposits={depositsOf(book, detailBank.id)}
          onBack={() => setDetailId(null)}
          onDeposit={() => setDepositTarget(detailBank)}
          onRename={() => setRenameTarget(detailBank)}
          onDeleteBank={() => handleDeleteBank(detailBank)}
          onRemoveDeposit={handleRemoveDeposit}
        />
      ) : (
        <ScrollView
          testID="heo-dat-home"
          contentContainerStyle={{
            paddingHorizontal: theme.space.screenX,
            paddingTop: theme.space.md,
            paddingBottom: theme.space.xxl * 2,
            gap: theme.space.lg,
          }}
        >
          <ModuleMascotBanner
            mascot="shoe-piggy"
            motion="piggy"
            mood={total.total > 0 ? 'positive' : 'default'}
            title={t('modules.heo-dat.title')}
            subtitle={t('modules.heo-dat.summary')}
          />

          <LiquidGlassView variant="hero" tone="gold" contentStyle={{ padding: theme.space.lg, gap: theme.space.xs }}>
            <Text style={[theme.type.resultLabel, { color: theme.colors.goldText }]}>
              {t('modules.heo-dat.overview.totalLabel')}
            </Text>
            <Text testID="heo-dat-total" style={[theme.type.display, { color: theme.colors.goldText }]}>
              {formatMoney(total.total)}
            </Text>
            <Text testID="heo-dat-summary" style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
              {t('modules.heo-dat.overview.counts', { banks: total.bankCount, deposits: total.depositCount })}
            </Text>
          </LiquidGlassView>

          <Button testID="heo-dat-add-bank" tone="gold" label={t('modules.heo-dat.actions.createBank')} onPress={() => setCreating(true)} />

          <View style={{ gap: theme.space.sm }}>
            <GroupLabel>{t('modules.heo-dat.list.title')}</GroupLabel>
            {summaries.length === 0 ? (
              <GlassCard>
                <Text testID="heo-dat-empty" style={[theme.type.body, { color: theme.colors.textSecondary, paddingVertical: theme.space.md }]}>
                  {t('modules.heo-dat.list.empty')}
                </Text>
              </GlassCard>
            ) : (
              <GlassCard testID="heo-dat-banks" separated>
                {summaries.map(({ bank, balance, deposits }) => {
                  const latest = deposits[0];
                  return (
                    <View key={bank.id} testID={`heo-dat-bank-${bank.id}`} style={[styles.bankRow, { paddingVertical: theme.space.md, gap: theme.space.sm }]}>
                      <Pressable
                        testID={`heo-dat-open-${bank.id}`}
                        accessibilityRole="button"
                        onPress={() => setDetailId(bank.id)}
                        style={styles.grow}
                      >
                        <Text style={[theme.type.rowTitle, { color: theme.colors.text }]}>{bank.name}</Text>
                        <Text testID={`heo-dat-balance-${bank.id}`} style={[theme.type.rowValue, { color: theme.colors.goldDeep, marginTop: theme.space.xxs }]}>
                          {formatMoney(balance)}
                        </Text>
                        <Text style={[theme.type.caption, { color: theme.colors.textSecondary, marginTop: theme.space.xxs }]}>
                          {latest
                            ? t('modules.heo-dat.list.lastDeposit', { count: deposits.length, time: formatDateTime(latest.at) })
                            : t('modules.heo-dat.list.noDeposits')}
                        </Text>
                      </Pressable>
                      <Pressable
                        testID={`heo-dat-quick-deposit-${bank.id}`}
                        accessibilityRole="button"
                        onPress={() => setDepositTarget(bank)}
                        style={[
                          styles.quickBtn,
                          {
                            backgroundColor: theme.liquidGlass.goldFill,
                            borderRadius: theme.radius.pill,
                            borderWidth: theme.liquidGlass.rimWidth,
                            borderTopColor: theme.liquidGlass.rimColor,
                            borderLeftColor: theme.liquidGlass.goldSideRimColor,
                            borderRightColor: theme.liquidGlass.goldSideRimColor,
                            borderBottomColor: theme.liquidGlass.goldBottomRimColor,
                            boxShadow: theme.liquidGlass.goldShadow,
                            paddingHorizontal: theme.space.md,
                            minHeight: theme.size.touchMin,
                          },
                        ]}
                      >
                        <Text style={[theme.type.badge, { color: theme.colors.goldText }]}>
                          {t('modules.heo-dat.actions.depositShort')}
                        </Text>
                      </Pressable>
                    </View>
                  );
                })}
              </GlassCard>
            )}
          </View>
        </ScrollView>
      )}

      <CreateBankSheet visible={creating} onSubmit={handleCreateBank} onClose={() => setCreating(false)} />
      <DepositSheet bank={depositTarget} now={now()} onSubmit={handleDeposit} onClose={() => setDepositTarget(null)} />
      <RenameBankSheet bank={renameTarget} onSubmit={handleRenameBank} onClose={() => setRenameTarget(null)} />

      {undo ? (
        <UndoBar
          testID="heo-dat-undo"
          message={t('modules.heo-dat.undo.deleted', { amount: formatMoney(undo.entry.amount) })}
          onUndo={handleUndo}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  summaryCard: {},
  bankRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  grow: { flex: 1 },
  quickBtn: { alignItems: 'center', justifyContent: 'center' },
});
