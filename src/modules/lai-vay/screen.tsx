import { LiquidGlassSegmentedControl as SegmentedControl } from '@/components/liquid-glass-segmented-control';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { FilterChip } from '@/components/filter-chip';
import { GlassCard } from '@/components/glass-card';
import { GroupLabel } from '@/components/group-label';
import { LiquidGlassView } from '@/components/liquid-glass';
import { ModuleBackdrop } from '@/components/module-backdrop';
import { ModuleMascotBanner } from '@/components/module-mascot';
import { MoneyInputRow } from '@/components/money-input-row';
import { NameSheet } from '@/components/name-sheet';
import { useSaveGate } from '@/hooks/use-save-gate';
import { t } from '@/core/i18n';
import type { ModuleScreenProps } from '@/core/module-registry';
import { formatDecimal, formatMoney, formatPercent } from '@/core/money';
import { useServices } from '@/core/services';
import { useTheme } from '@/theme';

import { loanKinds, type LoanKind, type LoanResult } from './calc';
import { computeLoan, draftOf, formOfSlot, fromRecordInputs, toRecordInputs, type LoanView } from './record';
import { EMPTY_LOAN, EMPTY_STATE, loanSlots, MODULE_ID, type LaiVayState, type LoanForm, type LoanSlot } from './schema';

const COPY = 'modules.lai-vay';

const monthlyText = (percent: number) => `${formatDecimal(percent)}%`;
const annualText = (percent: number) => formatPercent(percent / 100);

/** Màn Lãi vay thật (US-24): lãi suất thực theo tỷ suất hoàn vốn, trước và sau phí, so sánh hai khoản vay. */
export function LaiVayScreen({ recordId }: ModuleScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { analytics, records } = useServices();
  const gateSave = useSaveGate();
  const [opened] = useState(() => {
    const record = recordId ? records.get(recordId) : undefined;
    return record?.moduleId === MODULE_ID ? { record, state: fromRecordInputs(record.inputs) } : null;
  });
  const [state, setState] = useState<LaiVayState>(() => opened?.state ?? EMPTY_STATE);
  const [current, setCurrent] = useState(() => (opened ? { id: opened.record.id, name: opened.record.name } : null));
  const [saving, setSaving] = useState(false);
  const [showSchedule, setShowSchedule] = useState(false);

  const form = formOfSlot(state, state.active);
  const view = computeLoan(form);
  const views = { a: computeLoan(state.a), b: state.b ? computeLoan(state.b) : null };
  const result = 'ok' in view && view.ok ? view : null;
  const inputsKey = JSON.stringify(toRecordInputs(state));
  const [savedKey, setSavedKey] = useState(() => (opened ? JSON.stringify(toRecordInputs(opened.state)) : null));

  useEffect(() => {
    if (!result) return;
    // Chỉ mã module, không số tiền (quy tắc 6).
    analytics.trackOnce(`calc_completed:${MODULE_ID}`, 'calc_completed', { module: MODULE_ID });
  }, [analytics, result]);

  const update = (patch: Partial<LoanForm>) =>
    setState((prev) => (prev.active === 'b' && prev.b ? { ...prev, b: { ...prev.b, ...patch } } : { ...prev, a: { ...prev.a, ...patch } }));

  const commit = (name: string, mode: 'new' | 'overwrite') => {
    const draft = draftOf(name, state);
    const saved = (mode === 'overwrite' && current ? records.update(current.id, draft) : undefined) ?? records.create(draft);
    analytics.track('record_saved', { module: MODULE_ID });
    setCurrent({ id: saved.id, name: saved.name });
    setSavedKey(inputsKey);
    setSaving(false);
  };
  const save = (name: string, mode: 'new' | 'overwrite') => {
    if (mode === 'overwrite' && current) {
      commit(name, mode);
      return;
    }
    setSaving(false);
    gateSave(MODULE_ID, () => commit(name, 'new'));
  };

  const toggleCompare = () =>
    setState((prev) => (prev.b ? { ...prev, b: null, active: 'a' } : { ...prev, b: { ...EMPTY_LOAN, kind: prev.a.kind }, active: 'b' }));

  const muted = { color: theme.colors.textSecondary };
  const reducing = form.kind === 'reducing';

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.grow, { backgroundColor: theme.colors.freshEnd }]}>
      <ModuleBackdrop variant="warm" />
      <ScrollView
        style={styles.grow}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingHorizontal: theme.space.screenX, paddingTop: theme.space.xs, paddingBottom: theme.space.xl, gap: theme.space.sm }}
      >
        <ModuleMascotBanner
          mascot="shoe"
          motion="coin"
          mood={result ? 'positive' : 'default'}
          title={t('modules.lai-vay.title')}
          subtitle={t('modules.lai-vay.summary')}
        />
        {state.b ? (
          <SegmentedControl
            testID="lai-vay-slot"
            accent="gold"
            accessibilityLabel={t(`${COPY}.slotPicker`)}
            values={loanSlots.map((s) => t(`${COPY}.slots.${s}`))}
            selectedIndex={loanSlots.indexOf(state.active)}
            onChange={(event) => {
              const next: LoanSlot | undefined = loanSlots[event.nativeEvent.selectedSegmentIndex];
              if (next) setState((prev) => ({ ...prev, active: next }));
            }}
            appearance="light"
            style={{ minHeight: theme.size.touchMin }}
          />
        ) : null}
        <SegmentedControl
          testID="lai-vay-kind"
          accessibilityLabel={t(`${COPY}.kindPicker`)}
          accent={state.b ? 'green' : 'gold'}
          values={loanKinds.map((k) => t(`${COPY}.kinds.${k}`))}
          selectedIndex={loanKinds.indexOf(form.kind)}
          onChange={(event) => {
            const next: LoanKind | undefined = loanKinds[event.nativeEvent.selectedSegmentIndex];
            if (next) update({ kind: next });
          }}
          appearance="light"
          style={{ minHeight: theme.size.touchMin }}
        />
        <GlassCard separated testID="lai-vay-inputs">
          <MoneyInputRow
            testID="lai-vay-principal"
            label={t(`${COPY}.fields.principal`)}
            value={form.principal}
            onChangeText={(principal) => update({ principal })}
            emphasis="primary"
            placeholder={t(`${COPY}.fields.placeholder`)}
          />
          <View style={{ paddingBottom: theme.space.xs }}>
            <MoneyInputRow
              testID="lai-vay-months"
              kind="quantity"
              label={t(`${COPY}.fields.months`)}
              unit={t(form.termUnit === 'year' ? `${COPY}.fields.yearsUnit` : `${COPY}.fields.monthsUnit`)}
              value={form.months}
              onChangeText={(months) => update({ months })}
              placeholder={t(`${COPY}.fields.placeholder`)}
            />
            <View style={[styles.row, { gap: theme.space.xs, paddingBottom: theme.space.xs }]}>
              <FilterChip testID="lai-vay-term-month" accent="gold" label={t(`${COPY}.fields.unitMonth`)} selected={form.termUnit === 'month'} onPress={() => update({ termUnit: 'month' })} />
              <FilterChip testID="lai-vay-term-year" accent="gold" label={t(`${COPY}.fields.unitYear`)} selected={form.termUnit === 'year'} onPress={() => update({ termUnit: 'year' })} />
            </View>
          </View>
          {form.kind === 'payment' ? (
            <MoneyInputRow
              testID="lai-vay-payment"
              label={t(`${COPY}.fields.payment`)}
              caption={t(`${COPY}.fields.paymentHint`)}
              value={form.payment}
              onChangeText={(payment) => update({ payment })}
              placeholder={t(`${COPY}.fields.placeholder`)}
            />
          ) : (
            <View style={{ paddingBottom: theme.space.xs }}>
              <MoneyInputRow
                testID="lai-vay-rate"
                kind="percent"
                label={t(`${COPY}.fields.rate`)}
                caption={t(reducing ? `${COPY}.fields.rateReducingHint` : `${COPY}.fields.rateFlatHint`)}
                unit={t(form.rateUnit === 'year' ? `${COPY}.fields.rateAnnualUnit` : `${COPY}.fields.rateUnit`)}
                value={form.rate}
                onChangeText={(rate) => update({ rate })}
                placeholder={t(`${COPY}.fields.placeholder`)}
              />
              <View style={[styles.row, { gap: theme.space.xs, paddingBottom: theme.space.xs }]}>
                <FilterChip testID="lai-vay-rate-month" accent="gold" label={t(`${COPY}.fields.unitPercentMonth`)} selected={form.rateUnit === 'month'} onPress={() => update({ rateUnit: 'month' })} />
                <FilterChip testID="lai-vay-rate-year" accent="gold" label={t(`${COPY}.fields.unitPercentYear`)} selected={form.rateUnit === 'year'} onPress={() => update({ rateUnit: 'year' })} />
              </View>
            </View>
          )}
          <MoneyInputRow
            testID="lai-vay-fees"
            label={t(`${COPY}.fields.fees`)}
            caption={t(`${COPY}.fields.feesHint`)}
            value={form.fees}
            onChangeText={(fees) => update({ fees })}
            placeholder={t(`${COPY}.fields.placeholder`)}
          />
        </GlassCard>
        {form.kind !== 'payment' ? (
          <>
            <GroupLabel style={{ marginTop: theme.space.xs }}>{t(`${COPY}.fields.floatingGroup`)}</GroupLabel>
            <GlassCard separated testID="lai-vay-floating">
              <View style={{ paddingBottom: theme.space.xs }}>
                <MoneyInputRow
                  testID="lai-vay-floating-term"
                  kind="quantity"
                  label={t(`${COPY}.fields.floatingTerm`)}
                  caption={t(`${COPY}.fields.floatingTermHint`)}
                  unit={t(form.floatingTermUnit === 'year' ? `${COPY}.fields.yearsUnit` : `${COPY}.fields.monthsUnit`)}
                  value={form.floatingTerm}
                  onChangeText={(floatingTerm) => update({ floatingTerm })}
                  placeholder={t(`${COPY}.fields.placeholder`)}
                />
                <View style={[styles.row, { gap: theme.space.xs, paddingBottom: theme.space.xs }]}>
                  <FilterChip testID="lai-vay-floating-month" accent="gold" label={t(`${COPY}.fields.unitMonth`)} selected={form.floatingTermUnit === 'month'} onPress={() => update({ floatingTermUnit: 'month' })} />
                  <FilterChip testID="lai-vay-floating-year" accent="gold" label={t(`${COPY}.fields.unitYear`)} selected={form.floatingTermUnit === 'year'} onPress={() => update({ floatingTermUnit: 'year' })} />
                </View>
              </View>
              <MoneyInputRow
                testID="lai-vay-floating-rate"
                kind="percent"
                label={t(`${COPY}.fields.floatingRate`)}
                caption={t(`${COPY}.fields.floatingRateHint`)}
                unit={t(form.rateUnit === 'year' ? `${COPY}.fields.rateAnnualUnit` : `${COPY}.fields.rateUnit`)}
                value={form.floatingRate}
                onChangeText={(floatingRate) => update({ floatingRate })}
                placeholder={t(`${COPY}.fields.placeholder`)}
              />
            </GlassCard>
          </>
        ) : null}
        {'ok' in view && !view.ok ? (
          <LiquidGlassView
            variant="card"
            contentStyle={{
              backgroundColor: theme.colors.piggyCoralTint,
              paddingHorizontal: theme.space.cardX,
              paddingVertical: theme.space.sm,
            }}
          >
            <Text testID="lai-vay-error" accessibilityRole="alert" style={[theme.type.bodyStrong, { color: theme.colors.negative }]}>
              {t(`${COPY}.errors.${view.error}`)}
            </Text>
          </LiquidGlassView>
        ) : null}
        {result ? (
          <>
            <GroupLabel style={{ marginTop: theme.space.sm }}>{t(`${COPY}.pay.group`)}</GroupLabel>
            <GlassCard separated testID="lai-vay-pay">
              {reducing ? (
                <>
                  <Line testID="lai-vay-first" label={t(`${COPY}.pay.first`)} value={formatMoney(result.monthlyPayment)} />
                  <Line testID="lai-vay-last" label={t(`${COPY}.pay.last`)} value={formatMoney(result.lastPayment)} />
                </>
              ) : (
                <Line testID="lai-vay-monthly" label={t(`${COPY}.pay.monthly`)} value={formatMoney(result.monthlyPayment)} />
              )}
              <Line testID="lai-vay-interest" label={t(`${COPY}.pay.interest`)} value={formatMoney(result.totalInterest)} />
              {result.fees > 0 ? <Line testID="lai-vay-fees-line" label={t(`${COPY}.pay.fees`)} value={formatMoney(result.fees)} /> : null}
              <Line testID="lai-vay-total" label={t(`${COPY}.pay.total`)} value={formatMoney(result.totalPaid + result.fees)} />
            </GlassCard>
            <Pressable
              testID="lai-vay-schedule-toggle"
              accessibilityRole="button"
              onPress={() => setShowSchedule((v) => !v)}
              style={{ minHeight: theme.size.touchMin, justifyContent: 'center', marginHorizontal: theme.space.sm }}
            >
              <Text style={[theme.type.bodyStrong, { color: theme.colors.link }]}>{t(showSchedule ? `${COPY}.schedule.hide` : `${COPY}.schedule.show`)}</Text>
            </Pressable>
            {showSchedule ? (
              <GlassCard separated testID="lai-vay-schedule">
                {result.schedule.map((row) => (
                  <Line
                    key={row.month}
                    testID={`lai-vay-schedule-${row.month}`}
                    label={t(`${COPY}.schedule.month`, { month: String(row.month) })}
                    caption={t(`${COPY}.schedule.detail`, {
                      principal: formatMoney(row.principal),
                      interest: formatMoney(row.interest),
                      balance: formatMoney(row.balance),
                    })}
                    value={formatMoney(row.payment)}
                  />
                ))}
              </GlassCard>
            ) : null}
          </>
        ) : null}
        <Text testID="lai-vay-disclaimer" style={[theme.type.caption, muted, { marginHorizontal: theme.space.sm }]}>
          {t(`${COPY}.disclaimer`)}
        </Text>
      </ScrollView>
      <ResultBlock
        form={form}
        view={view}
        compare={views.b ? { a: views.a, b: views.b } : null}
        bottomInset={insets.bottom}
        saved={savedKey === inputsKey}
        onSave={() => setSaving(true)}
        onToggleCompare={toggleCompare}
      />
      <NameSheet
        testID="save-sheet"
        visible={saving}
        onClose={() => setSaving(false)}
        title={t('record.saveTitle')}
        hint={current ? t('record.overwriteHint', { name: current.name }) : undefined}
        initialName={current?.name ?? ''}
        actions={
          current
            ? [
                { key: 'overwrite', label: t('record.overwrite'), variant: 'primary', onPress: (name) => save(name, 'overwrite') },
                { key: 'new', label: t('record.saveNew'), variant: 'outline', onPress: (name) => save(name, 'new') },
              ]
            : [{ key: 'confirm', label: t('record.confirm'), variant: 'primary', onPress: (name) => save(name, 'new') }]
        }
      />
    </KeyboardAvoidingView>
  );
}

type LineProps = { label: string; value: string; caption?: string; testID: string };

function Line({ label, value, caption, testID }: LineProps) {
  const theme = useTheme();
  return (
    <View testID={testID} style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.md, paddingVertical: theme.space.xs }]}>
      <View style={styles.grow}>
        <Text style={[theme.type.body, { color: theme.colors.text }]}>{label}</Text>
        {caption ? <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{caption}</Text> : null}
      </View>
      <Text testID={`${testID}-value`} style={[theme.type.rowValue, styles.number, { color: theme.colors.text }]}>
        {value}
      </Text>
    </View>
  );
}

type Bar = { key: string; label: string; percent: number; highlight: boolean };

/** Hai thanh ngang so lãi năm: được báo và thực tế, hoặc khoản 1 và khoản 2. */
function Bars({ bars, label, testID }: { bars: Bar[]; label: string; testID: string }) {
  const theme = useTheme();
  const max = Math.max(...bars.map((b) => b.percent), 0);
  return (
    <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={label} style={{ gap: theme.space.xs }}>
      {bars.map((bar) => (
        <View key={bar.key} style={[styles.row, { gap: theme.space.sm }]}>
          <Text style={[theme.type.caption, styles.barLabel, { color: theme.colors.onPrimaryMuted }]} numberOfLines={1}>
            {bar.label}
          </Text>
          <View style={styles.grow}>
            <View
              style={{
                height: theme.space.md,
                borderRadius: theme.space.md / 2,
                width: `${max > 0 ? Math.max(4, (bar.percent / max) * 100) : 4}%`,
                backgroundColor: bar.highlight ? theme.colors.gold : theme.glass.onPrimaryFill,
              }}
            />
          </View>
          <Text
            testID={`${testID}-${bar.key}`}
            style={[theme.type.badge, styles.number, { color: bar.highlight ? theme.colors.onPrimaryHighlight : theme.colors.onPrimary }]}
          >
            {annualText(bar.percent)}
          </Text>
        </View>
      ))}
    </View>
  );
}

type ResultProps = {
  form: LoanForm;
  view: LoanView;
  /** Kết quả cả hai khoản khi đang so sánh. */
  compare: { a: LoanView; b: LoanView } | null;
  bottomInset: number;
  saved: boolean;
  onSave: () => void;
  onToggleCompare: () => void;
};

const okOf = (view: LoanView): LoanResult | null => ('ok' in view && view.ok ? view : null);

/** Khối kết quả dính đáy: lãi suất thực mỗi năm, trước và sau phí, thanh so sánh. */
function ResultBlock({ form, view, compare, bottomInset, saved, onSave, onToggleCompare }: ResultProps) {
  const theme = useTheme();
  const muted = { color: theme.colors.onPrimaryMuted };
  const result = okOf(view);
  const a = compare ? okOf(compare.a) : null;
  const b = compare ? okOf(compare.b) : null;
  return (
    <View
      testID="lai-vay-result"
      accessibilityLiveRegion="polite"
      style={[
        styles.resultPanel,
        {
          backgroundColor: theme.colors.primarySurface,
          borderTopLeftRadius: theme.radius.resultPanelTop,
          borderTopRightRadius: theme.radius.resultPanelTop,
          borderTopWidth: theme.liquidGlass.rimWidth,
          borderLeftWidth: StyleSheet.hairlineWidth,
          borderRightWidth: StyleSheet.hairlineWidth,
          borderTopColor: theme.liquidGlass.rimColor,
          borderLeftColor: theme.liquidGlass.sideRimColor,
          borderRightColor: theme.liquidGlass.sideRimColor,
          paddingHorizontal: theme.space.xl,
          paddingTop: theme.space.lg + 2,
          paddingBottom: Math.max(theme.space.xxl, bottomInset + theme.space.md),
          gap: theme.space.md,
          boxShadow: theme.elevation.raised,
        },
      ]}
    >
      <LinearGradient
        colors={[...theme.liquidGlass.sheenColors]}
        locations={[0, 0.45, 1]}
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
      {result ? (
        <View style={{ gap: theme.space.xxs }}>
          <Text style={[theme.type.resultLabel, muted]}>{t(`${COPY}.result.annual`)}</Text>
          <Text testID="lai-vay-headline" style={[theme.type.display, styles.number, { color: theme.colors.onPrimary }]} adjustsFontSizeToFit numberOfLines={1}>
            {annualText(result.effectiveAnnualPercent)}
          </Text>
          <Text testID="lai-vay-monthly-rate" style={[theme.type.caption, muted]}>
            {t(`${COPY}.result.monthly`, { rate: monthlyText(result.effectiveMonthlyPercent) })}
          </Text>
          {result.fees > 0 ? (
            <Text testID="lai-vay-before-fees" style={[theme.type.caption, muted]}>
              {t(`${COPY}.result.beforeFees`, {
                annual: annualText(result.beforeFees.effectiveAnnualPercent),
                monthly: monthlyText(result.beforeFees.effectiveMonthlyPercent),
              })}
            </Text>
          ) : null}
        </View>
      ) : (
        <Text testID="lai-vay-need-inputs" style={[theme.type.bodyStrong, { color: theme.colors.onPrimary }]}>
          {'ok' in view && !view.ok ? t(`${COPY}.errors.${view.error}`) : t(form.kind === 'payment' ? `${COPY}.result.needInputsPayment` : `${COPY}.result.needInputs`)}
        </Text>
      )}
      {a && b ? (
        <>
          <Bars
            testID="lai-vay-compare"
            label={t(`${COPY}.result.slotsLabel`, { a: annualText(a.effectiveAnnualPercent), b: annualText(b.effectiveAnnualPercent) })}
            bars={[
              { key: 'a', label: t(`${COPY}.slots.a`), percent: a.effectiveAnnualPercent, highlight: a.effectiveAnnualRate > b.effectiveAnnualRate },
              { key: 'b', label: t(`${COPY}.slots.b`), percent: b.effectiveAnnualPercent, highlight: b.effectiveAnnualRate > a.effectiveAnnualRate },
            ]}
          />
          <Text testID="lai-vay-verdict" style={[theme.type.bodyStrong, { color: theme.colors.onPrimary }]}>
            {a.effectiveAnnualPercent === b.effectiveAnnualPercent
              ? t(`${COPY}.result.same`)
              : t(`${COPY}.result.cheaper`, { slot: t(a.effectiveAnnualRate < b.effectiveAnnualRate ? `${COPY}.slots.a` : `${COPY}.slots.b`) })}
          </Text>
        </>
      ) : result && !compare && result.quotedAnnualRate !== null ? (
        <Bars
          testID="lai-vay-quoted"
          label={t(`${COPY}.result.compareLabel`, {
            quoted: formatPercent(result.quotedAnnualRate),
            actual: annualText(result.effectiveAnnualPercent),
          })}
          bars={[
            { key: 'quoted', label: t(`${COPY}.result.quoted`), percent: result.quotedAnnualRate * 100, highlight: false },
            { key: 'actual', label: t(`${COPY}.result.actual`), percent: result.effectiveAnnualPercent, highlight: true },
          ]}
        />
      ) : null}
      <View style={[styles.row, { gap: theme.space.sm }]}>
        <Button
          testID="lai-vay-compare-toggle"
          variant="accent"
          label={t(compare ? `${COPY}.result.stopCompare` : `${COPY}.result.compare`)}
          onPress={onToggleCompare}
          style={styles.grow}
        />
        {result || compare ? (
          <Button testID="lai-vay-save" variant="outlineOnPrimary" label={t(saved ? 'record.savedLabel' : 'record.save')} onPress={onSave} style={styles.save} />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  number: { fontVariant: ['tabular-nums'] },
  barLabel: { width: 86 },
  save: { flexBasis: 96, flexGrow: 0 },
  resultPanel: { overflow: 'hidden', position: 'relative' },
  topReflect: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 18,
  },
});
