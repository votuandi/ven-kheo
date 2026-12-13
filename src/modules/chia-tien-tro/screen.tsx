// Màn Chia tiền trọ (US-23, mockup 23): các khoản của tháng ở trên, cách chia, mỗi người trả bao nhiêu, chi tiết
// từng khoản; khối tổng hóa đơn ở đáy với nút gửi ảnh vào nhóm phòng và nút Lưu.
import { LiquidGlassSegmentedControl as SegmentedControl } from '@/components/liquid-glass-segmented-control';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { GlassCard } from '@/components/glass-card';
import { GroupLabel } from '@/components/group-label';
import { ModuleBackdrop } from '@/components/module-backdrop';
import { ModuleMascotBanner } from '@/components/module-mascot';
import { MoneyInputRow } from '@/components/money-input-row';
import { ResultPanel } from '@/components/result-panel';
import { Sheet } from '@/components/sheet';
import { t } from '@/core/i18n';
import type { ModuleScreenProps } from '@/core/module-registry';
import { formatMoney, formatNumber, parseMoney } from '@/core/money';
import { usePreference, useServices } from '@/core/services';
import { toShareParams, type ShareContent } from '@/core/share';
import { useTheme } from '@/theme';

import type { SplitMethod, SplitResult } from './calc';
import { PersonSheet } from './person-sheet';
import { BILL_IDS, BILLS_KEY, MODULE_ID, SETUP_KEY, SPLIT_METHODS, type Amounts, type BillId, type Person, type Setup } from './schema';
import {
  commonMethod,
  daysInMonth,
  initialAmounts,
  missingReason,
  monthLabel,
  monthOf,
  nextPersonId,
  readSavedBills,
  readSetup,
  removePerson,
  splitMonth,
  toSetupValue,
} from './setup';

type AmountForm = Record<BillId, string>;

const moneyText = (value: number) => (value === 0 ? '' : formatNumber(value));
const methodLabel = (method: SplitMethod) => t(`modules.chia-tien-tro.methods.${method}`);

function toForm(amounts: Amounts): AmountForm {
  const form = {} as AmountForm;
  for (const id of BILL_IDS) form[id] = moneyText(amounts[id]);
  return form;
}

function toAmounts(form: AmountForm): Amounts {
  const amounts = {} as Record<BillId, number>;
  for (const id of BILL_IDS) amounts[id] = parseMoney(form[id]) ?? 0;
  return amounts;
}

/** Người đang sửa trong tấm: người có sẵn, hoặc người mới chưa có trong danh sách. */
type Editing = { person: Person; isNew: boolean } | null;

export function ChiaTienTroScreen(_props: ModuleScreenProps) {
  const theme = useTheme();
  const router = useRouter();
  const { now, preferences, analytics } = useServices();
  const [month] = useState(() => monthOf(now()));
  const fullDays = daysInMonth(month);
  const setup = readSetup(usePreference(SETUP_KEY), t('modules.chia-tien-tro.people.me'), fullDays);
  const savedBills = readSavedBills(usePreference(BILLS_KEY));
  const [form, setForm] = useState(() => toForm(initialAmounts(savedBills, month)));
  const [editing, setEditing] = useState<Editing>(null);
  const [perBill, setPerBill] = useState(false);

  const amounts = toAmounts(form);
  const reason = missingReason(setup, amounts);
  const result = reason === null ? splitMonth(setup, amounts) : null;
  const ready = result !== null;
  const isSaved = savedBills !== null && savedBills.month === month && BILL_IDS.every((id) => savedBills.amounts[id] === amounts[id]);
  const common = commonMethod(setup.methods);
  const holder = setup.people.find((p) => p.id === setup.holderId);
  const showWeight = BILL_IDS.some((id) => setup.methods[id] === 'custom');

  useEffect(() => {
    if (!ready) return;
    // Chỉ mã module, không số tiền hay tên người (quy tắc 6).
    analytics.trackOnce(`calc_completed:${MODULE_ID}`, 'calc_completed', { module: MODULE_ID });
  }, [analytics, ready]);

  // Người ở và cách chia lưu ngay khi đổi, để tháng sau mở lại vẫn còn (AC 4).
  const saveSetup = (next: Setup) => preferences.set(SETUP_KEY, toSetupValue(next));
  const setMethods = (methods: Partial<Record<BillId, SplitMethod>>) => saveSetup({ ...setup, methods: { ...setup.methods, ...methods } });
  const setAll = (method: SplitMethod) => setMethods(Object.fromEntries(BILL_IDS.map((id) => [id, method])));

  const saveBills = () => {
    preferences.set(BILLS_KEY, { month, amounts: { ...amounts } });
    analytics.track('record_saved', { module: MODULE_ID });
  };

  const share = (split: SplitResult) => {
    const content: ShareContent = {
      moduleId: MODULE_ID,
      title: t('modules.chia-tien-tro.title'),
      context: t('modules.chia-tien-tro.monthTitle', { month: monthLabel(month) }),
      headline: { label: t('modules.chia-tien-tro.result.label'), value: formatMoney(split.total), loss: false },
      lines: setup.people.map((person, i) => ({ key: person.id, label: person.name, value: formatMoney(split.totals[i] ?? 0) })),
    };
    router.push({ pathname: '/share', params: toShareParams(content) });
  };

  const personCaption = (person: Person) => {
    const parts = [t('modules.chia-tien-tro.people.days', { days: person.days })];
    if (showWeight) parts.push(t('modules.chia-tien-tro.people.weight', { weight: person.weight }));
    if (person.id === setup.holderId) parts.push(t('modules.chia-tien-tro.people.holder'));
    return parts.join(' · ');
  };

  const totalDays = setup.people.reduce((sum, p) => sum + p.days, 0);

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.grow, { backgroundColor: theme.colors.freshStart }]}>
      <ModuleBackdrop variant="fresh" />
      <ScrollView
        testID="chia-tien-tro-screen"
        style={styles.grow}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingHorizontal: theme.space.screenX, paddingTop: theme.space.xs, paddingBottom: theme.space.xl, gap: theme.space.sm }}
      >
        <ModuleMascotBanner
          mascot="both"
          motion="cheer"
          mood={ready ? 'positive' : 'default'}
          title={t('modules.chia-tien-tro.title')}
          subtitle={t('modules.chia-tien-tro.summary')}
        />
        <Text testID="chia-tien-tro-month" accessibilityRole="header" style={[theme.type.screenTitle, { color: theme.colors.text }]}>
          {t('modules.chia-tien-tro.monthTitle', { month: monthLabel(month) })}
        </Text>

        <GroupLabel>{t('modules.chia-tien-tro.bills.group')}</GroupLabel>
        <GlassCard separated testID="chia-tien-tro-bills">
          {BILL_IDS.map((id) => (
            <MoneyInputRow
              key={id}
              testID={`chia-tien-tro-bill-${id}`}
              label={t(`modules.chia-tien-tro.bills.${id}`)}
              caption={common === null ? methodLabel(setup.methods[id]) : undefined}
              value={form[id]}
              onChangeText={(text) => setForm((prev) => ({ ...prev, [id]: text }))}
              placeholder={t('modules.chia-tien-tro.bills.placeholder')}
              unit={t('modules.chia-tien-tro.bills.dong')}
            />
          ))}
        </GlassCard>

        <SegmentedControl
          testID="chia-tien-tro-method"
          accessibilityLabel={t('modules.chia-tien-tro.methods.label')}
          values={SPLIT_METHODS.map(methodLabel)}
          selectedIndex={common === null ? -1 : SPLIT_METHODS.indexOf(common)}
          onChange={(event) => {
            const method = SPLIT_METHODS[event.nativeEvent.selectedSegmentIndex];
            if (method) setAll(method);
          }}
          appearance="light"
          style={{ minHeight: theme.size.touchMin }}
        />
        <View style={[styles.row, { gap: theme.space.sm }]}>
          {common === null ? (
            <Text style={[theme.type.caption, styles.grow, { color: theme.colors.textSecondary }]}>{t('modules.chia-tien-tro.methods.mixed')}</Text>
          ) : (
            <View style={styles.grow} />
          )}
          <Pressable testID="chia-tien-tro-per-bill" accessibilityRole="button" onPress={() => setPerBill(true)} style={[styles.row, { minHeight: theme.size.touchMin }]}>
            <Text style={[theme.type.compactTitle, { color: theme.colors.link }]}>{t('modules.chia-tien-tro.methods.perBill')}</Text>
          </Pressable>
        </View>

        <GroupLabel>{t('modules.chia-tien-tro.people.group')}</GroupLabel>
        <GlassCard separated testID="chia-tien-tro-people">
          {setup.people.map((person, i) => (
            <Pressable
              key={person.id}
              testID={`chia-tien-tro-person-${person.id}`}
              accessibilityRole="button"
              accessibilityHint={t('modules.chia-tien-tro.people.edit', { name: person.name })}
              onPress={() => setEditing({ person, isNew: false })}
              style={[styles.row, { minHeight: theme.size.twoLineRowMinHeight, gap: theme.space.sm + 2 }]}
            >
              <View
                style={[
                  styles.avatar,
                  {
                    backgroundColor: theme.colors.primaryTint,
                    borderWidth: theme.liquidGlass.rimWidth,
                    borderTopColor: theme.liquidGlass.rimColor,
                    borderLeftColor: theme.liquidGlass.sideRimColor,
                    borderRightColor: theme.liquidGlass.sideRimColor,
                    borderBottomColor: theme.liquidGlass.bottomRimColor,
                    boxShadow: theme.liquidGlass.pillShadow,
                  },
                ]}
              >
                <Text style={[theme.type.compactTitle, { color: theme.colors.link }]}>{person.name.trim().charAt(0).toUpperCase()}</Text>
              </View>
              <View style={styles.grow}>
                <Text style={[theme.type.body, { color: theme.colors.text }]}>{person.name}</Text>
                <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{personCaption(person)}</Text>
              </View>
              {result ? (
                <Text testID={`chia-tien-tro-share-${person.id}`} style={[theme.type.rowValue, { color: theme.colors.text }]}>
                  {formatMoney(result.totals[i] ?? 0)}
                </Text>
              ) : null}
            </Pressable>
          ))}
          <Pressable
            testID="chia-tien-tro-add-person"
            accessibilityRole="button"
            onPress={() => setEditing({ person: { id: nextPersonId(setup.people), name: '', days: fullDays, weight: 1 }, isNew: true })}
            style={[styles.row, { minHeight: theme.size.touchMin }]}
          >
            <Text style={[theme.type.compactTitle, { color: theme.colors.link }]}>{t('modules.chia-tien-tro.people.add')}</Text>
          </Pressable>
        </GlassCard>

        {result ? <Detail result={result} people={setup.people} /> : null}
      </ScrollView>

      {result ? (
        <ResultBlock
          total={result.total}
          summary={common === 'byDays' ? t('modules.chia-tien-tro.result.byDays', { days: totalDays }) : t('modules.chia-tien-tro.result.matched')}
          remainder={holder ? t('modules.chia-tien-tro.result.remainder', { name: holder.name }) : undefined}
          saved={isSaved}
          onSave={saveBills}
          onShare={() => share(result)}
        />
      ) : (
        <ResultPanel testID="chia-tien-tro-result" label={t('modules.chia-tien-tro.result.label')} message={t(`modules.chia-tien-tro.result.need.${reason ?? 'amounts'}`)} />
      )}

      <PersonSheet
        editing={editing}
        maxDays={fullDays}
        showWeight={showWeight}
        isHolder={editing !== null && editing.person.id === setup.holderId}
        canRemove={editing !== null && !editing.isNew}
        onClose={() => setEditing(null)}
        onSave={(person, makeHolder) => {
          const people = editing?.isNew ? [...setup.people, person] : setup.people.map((p) => (p.id === person.id ? person : p));
          const holderId = makeHolder ? person.id : setup.holderId === person.id ? (people.find((p) => p.id !== person.id)?.id ?? person.id) : (setup.holderId ?? person.id);
          saveSetup({ ...setup, people, holderId });
          setEditing(null);
        }}
        onRemove={(id) => {
          saveSetup(removePerson(setup, id));
          setEditing(null);
        }}
      />

      <Sheet testID="chia-tien-tro-per-bill-sheet" visible={perBill} onClose={() => setPerBill(false)} title={t('modules.chia-tien-tro.methods.perBillTitle')}>
        <View style={{ gap: theme.space.md }}>
          <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t('modules.chia-tien-tro.methods.perBillHint')}</Text>
          <GlassCard separated>
            {BILL_IDS.map((id) => (
              <View key={id} style={{ gap: theme.space.xs, paddingVertical: theme.space.sm }}>
                <Text style={[theme.type.body, { color: theme.colors.text }]}>{t(`modules.chia-tien-tro.bills.${id}`)}</Text>
                <SegmentedControl
                  testID={`chia-tien-tro-method-${id}`}
                  accessibilityLabel={t(`modules.chia-tien-tro.bills.${id}`)}
                  values={SPLIT_METHODS.map(methodLabel)}
                  selectedIndex={SPLIT_METHODS.indexOf(setup.methods[id])}
                  onChange={(event) => {
                    const method = SPLIT_METHODS[event.nativeEvent.selectedSegmentIndex];
                    if (method) setMethods({ [id]: method });
                  }}
                  appearance="light"
                  style={{ minHeight: theme.size.touchMin }}
                />
              </View>
            ))}
          </GlassCard>
          <Button testID="chia-tien-tro-per-bill-done" label={t('modules.chia-tien-tro.methods.done')} onPress={() => setPerBill(false)} />
        </View>
      </Sheet>
    </KeyboardAvoidingView>
  );
}

function ResultBlock({ total, summary, remainder, saved, onSave, onShare }: { total: number; summary: string; remainder?: string; saved: boolean; onSave: () => void; onShare: () => void }) {
  const theme = useTheme();
  return (
    <ResultPanel
      testID="chia-tien-tro-result"
      label={t('modules.chia-tien-tro.result.label')}
      value={formatMoney(total)}
      summary={
        <View style={{ gap: theme.space.xxs }}>
          <Text testID="chia-tien-tro-summary" style={[theme.type.resultLabel, { color: theme.colors.onPrimaryMuted }]}>
            {summary}
          </Text>
          {remainder ? (
            <Text testID="chia-tien-tro-remainder" style={[theme.type.resultLabel, { color: theme.colors.onPrimaryMuted }]}>
              {remainder}
            </Text>
          ) : null}
        </View>
      }
      actions={
        <>
          <Button testID="chia-tien-tro-share" variant="accent" label={t('modules.chia-tien-tro.result.share')} onPress={onShare} style={styles.grow} />
          <Button
            testID="chia-tien-tro-save"
            variant="outlineOnPrimary"
            label={t(saved ? 'modules.chia-tien-tro.result.saved' : 'modules.chia-tien-tro.result.save')}
            disabled={saved}
            onPress={onSave}
            style={styles.saveButton}
          />
        </>
      }
    />
  );
}

/** Chi tiết từng khoản: mỗi khoản có tiền một thẻ, mỗi người một dòng (AC 3). */
function Detail({ result, people }: { result: SplitResult; people: readonly Person[] }) {
  const theme = useTheme();
  return (
    <View testID="chia-tien-tro-detail" style={{ gap: theme.space.sm }}>
      <GroupLabel>{t('modules.chia-tien-tro.detail.group')}</GroupLabel>
      {BILL_IDS.map((id, b) => {
        const bill = result.bills[b];
        if (!bill || bill.amount === 0) return null;
        return (
          <GlassCard key={id} separated testID={`chia-tien-tro-detail-${id}`}>
            <View style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.md }]}>
              <View style={styles.grow}>
                <Text accessibilityRole="header" style={[theme.type.compactTitle, { color: theme.colors.text }]}>
                  {t(`modules.chia-tien-tro.bills.${id}`)}
                </Text>
                <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
                  {t('modules.chia-tien-tro.detail.billCaption', { amount: formatMoney(bill.amount), method: methodLabel(bill.method) })}
                </Text>
              </View>
            </View>
            {people.map((person, i) => (
              <View key={person.id} style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.md }]}>
                <Text style={[theme.type.body, styles.grow, { color: theme.colors.text }]}>{person.name}</Text>
                <Text testID={`chia-tien-tro-detail-${id}-${person.id}`} style={[theme.type.rowValue, { color: theme.colors.text }]}>
                  {formatMoney(bill.shares[i] ?? 0)}
                </Text>
              </View>
            ))}
          </GlassCard>
        );
      })}
    </View>
  );
}

const AVATAR = 36;

const styles = StyleSheet.create({
  grow: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  avatar: { width: AVATAR, height: AVATAR, borderRadius: AVATAR / 2, alignItems: 'center', justifyContent: 'center' },
  saveButton: { width: 96 },
});
