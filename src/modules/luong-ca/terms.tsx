// Lương và hệ số của Lương ca (US-20): thiết lập lần đầu, và sửa từ tháng đang xem trở đi (AC 4).
import { LiquidGlassSegmentedControl as SegmentedControl } from '@/components/liquid-glass-segmented-control';
import { useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { GlassCard } from '@/components/glass-card';
import { GroupLabel } from '@/components/group-label';
import { LiquidGlassView } from '@/components/liquid-glass';
import { ModuleBackdrop } from '@/components/module-backdrop';
import { MoneyInputRow } from '@/components/money-input-row';
import { t, type TranslationKey } from '@/core/i18n';
import { formatDecimal, formatMoney, formatMoneyInput, formatPercent, parseDecimalInput, parseMoney, QUANTITY_INPUT } from '@/core/money';
import { useTheme } from '@/theme';

import { hourlyRateOf, type ShiftFactors } from './calc';
import { monthLabel } from './ledger';
import { DEFAULT_HOURS_PER_DAY, DEFAULT_STANDARD_DAYS, salaryModes, type Terms } from './schema';

const FACTOR_KEYS = ['overtimeWeekday', 'overtimeRestDay', 'overtimeHoliday', 'nightExtra'] as const satisfies readonly (keyof ShiftFactors)[];

const FACTOR_LABELS: Record<keyof ShiftFactors, TranslationKey> = {
  overtimeWeekday: 'modules.luong-ca.terms.overtimeWeekday',
  overtimeRestDay: 'modules.luong-ca.terms.overtimeRestDay',
  overtimeHoliday: 'modules.luong-ca.terms.overtimeHoliday',
  nightExtra: 'modules.luong-ca.terms.nightExtra',
};

const moneyText = (value: number) => (value === 0 ? '' : formatMoneyInput(String(value)));
const decimalText = (value: number) => (value === 0 ? '' : formatDecimal(value));
const factorText = (value: number) => formatDecimal(value * 100);
const parseFactor = (text: string) => {
  // Hệ số nhập dạng phần trăm (`150`, `30`, `30,5`), tối đa hai chữ số lẻ như ô số thập phân.
  const percent = parseDecimalInput(text);
  return percent === null ? null : Math.round(percent * 100) / 10000;
};

type Form = {
  mode: Terms['mode'];
  salary: string;
  standardDays: string;
  hoursPerDay: string;
  allowance: string;
  factors: Record<keyof ShiftFactors, string>;
};

function toForm(terms: Terms): Form {
  return {
    mode: terms.mode,
    salary: moneyText(terms.salary),
    standardDays: moneyText(terms.standardDays),
    hoursPerDay: decimalText(terms.hoursPerDay),
    allowance: moneyText(terms.allowance),
    factors: {
      overtimeWeekday: factorText(terms.factors.overtimeWeekday),
      overtimeRestDay: factorText(terms.factors.overtimeRestDay),
      overtimeHoliday: factorText(terms.factors.overtimeHoliday),
      nightExtra: factorText(terms.factors.nightExtra),
    },
  };
}

/** Bản đang nhập thành điều khoản; ô hệ số bỏ trống hay sai thì giữ hệ số cũ. */
function fromForm(form: Form, fallback: ShiftFactors): Terms {
  const factors = { ...fallback };
  for (const key of FACTOR_KEYS) factors[key] = parseFactor(form.factors[key]) ?? fallback[key];
  return {
    mode: form.mode,
    salary: parseMoney(form.salary) ?? 0,
    standardDays: parseMoney(form.standardDays) ?? 0,
    hoursPerDay: parseDecimalInput(form.hoursPerDay, QUANTITY_INPUT) ?? 0,
    allowance: parseMoney(form.allowance) ?? 0,
    factors,
  };
}

export function initialTerms(defaults: ShiftFactors): Terms {
  return { mode: 'monthly', salary: 0, standardDays: DEFAULT_STANDARD_DAYS, hoursPerDay: DEFAULT_HOURS_PER_DAY, allowance: 0, factors: defaults };
}

type Props = {
  /** Tháng đang xem: điều khoản áp dụng từ tháng này trở đi. */
  month: string;
  /** Điều khoản hiện tại của tháng, hoặc bản gợi ý khi thiết lập lần đầu. */
  current: Terms;
  /** Hệ số mặc định trong tệp cấu hình. */
  defaults: ShiftFactors;
  /** Lần đầu: không có nút Hủy. */
  firstRun: boolean;
  onSave: (terms: Terms) => void;
  onCancel: () => void;
};

export function TermsView({ month, current, defaults, firstRun, onSave, onCancel }: Props) {
  const theme = useTheme();
  const [form, setForm] = useState(() => toForm(current));
  const terms = fromForm(form, current.factors);
  const rate = hourlyRateOf(terms);
  const ready = terms.salary > 0 && terms.hoursPerDay > 0 && (terms.mode === 'hourly' || terms.standardDays > 0);
  const set = (key: Exclude<keyof Form, 'factors' | 'mode'>) => (text: string) => setForm((prev) => ({ ...prev, [key]: text }));
  const setFactor = (key: keyof ShiftFactors, text: string) => setForm((prev) => ({ ...prev, factors: { ...prev.factors, [key]: text } }));
  const changed = FACTOR_KEYS.some((key) => terms.factors[key] !== defaults[key]);

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.grow, { backgroundColor: theme.colors.freshEnd }]}>
      <ModuleBackdrop variant="canvas" />
      <ScrollView
        testID="luong-ca-terms"
        style={styles.grow}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingHorizontal: theme.space.screenX, paddingTop: theme.space.xs, paddingBottom: theme.space.xxl, gap: theme.space.md }}
      >
        <View style={{ gap: theme.space.xxs }}>
          <Text accessibilityRole="header" style={[theme.type.screenTitle, { color: theme.colors.text }]}>
            {t(firstRun ? 'modules.luong-ca.terms.setupTitle' : 'modules.luong-ca.terms.title')}
          </Text>
          <Text testID="luong-ca-terms-applies" style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
            {firstRun ? t('modules.luong-ca.terms.setupIntro') : t('modules.luong-ca.terms.appliesFrom', { month: monthLabel(month) })}
          </Text>
        </View>

        <GroupLabel>{t('modules.luong-ca.terms.salaryGroup')}</GroupLabel>
        <GlassCard separated>
          <View style={{ paddingVertical: theme.space.sm, gap: theme.space.xs }}>
            <Text style={[theme.type.body, { color: theme.colors.textTertiary }]}>{t('modules.luong-ca.terms.mode')}</Text>
            <SegmentedControl
              testID="luong-ca-mode"
              accessibilityLabel={t('modules.luong-ca.terms.mode')}
              values={[t('modules.luong-ca.terms.monthly'), t('modules.luong-ca.terms.hourly')]}
              selectedIndex={salaryModes.indexOf(form.mode)}
              onChange={(event) => {
                const mode = salaryModes[event.nativeEvent.selectedSegmentIndex];
                if (mode) setForm((prev) => ({ ...prev, mode }));
              }}
              appearance="light"
              style={{ minHeight: theme.size.touchMin }}
            />
          </View>
          <MoneyInputRow
            testID="luong-ca-salary"
            emphasis="primary"
            label={t(form.mode === 'monthly' ? 'modules.luong-ca.terms.monthlySalary' : 'modules.luong-ca.terms.hourlySalary')}
            value={form.salary}
            onChangeText={set('salary')}
            unit={t('modules.luong-ca.terms.dong')}
          />
          {form.mode === 'monthly' ? (
            <MoneyInputRow
              testID="luong-ca-standard-days"
              label={t('modules.luong-ca.terms.standardDays')}
              value={form.standardDays}
              onChangeText={set('standardDays')}
              unit={t('modules.luong-ca.terms.days')}
            />
          ) : null}
          <MoneyInputRow
            testID="luong-ca-hours-per-day"
            kind="quantity"
            label={t('modules.luong-ca.terms.hoursPerDay')}
            value={form.hoursPerDay}
            onChangeText={set('hoursPerDay')}
            unit={t('modules.luong-ca.terms.hours')}
          />
          <MoneyInputRow
            testID="luong-ca-allowance"
            label={t('modules.luong-ca.terms.allowance')}
            caption={t('modules.luong-ca.terms.allowanceCaption')}
            value={form.allowance}
            onChangeText={set('allowance')}
            unit={t('modules.luong-ca.terms.dong')}
          />
        </GlassCard>
        {form.mode === 'monthly' && rate !== null && terms.salary > 0 ? (
          <LiquidGlassView variant="card" contentStyle={{ backgroundColor: theme.colors.tealTint, paddingHorizontal: theme.space.cardX, paddingVertical: theme.space.sm + 2 }}>
            <Text testID="luong-ca-hourly-preview" style={[theme.type.notice, { color: theme.colors.tealText }]}>
              {t('modules.luong-ca.terms.hourlyPreview', { rate: formatMoney(rate) })}
            </Text>
          </LiquidGlassView>
        ) : null}

        <GroupLabel>{t('modules.luong-ca.terms.factorsGroup')}</GroupLabel>
        <GlassCard separated>
          {FACTOR_KEYS.map((key) => (
            <MoneyInputRow
              key={key}
              testID={`luong-ca-factor-${key}`}
              kind="decimal"
              label={t(FACTOR_LABELS[key])}
              caption={terms.factors[key] !== defaults[key] ? t('modules.luong-ca.terms.defaultValue', { value: formatPercent(defaults[key]) }) : undefined}
              value={form.factors[key]}
              onChangeText={(text) => setFactor(key, text)}
              unit={t('modules.luong-ca.terms.percent')}
            />
          ))}
          {changed ? (
            <Pressable
              testID="luong-ca-factors-restore"
              accessibilityRole="button"
              onPress={() => setForm((prev) => ({ ...prev, factors: toForm({ ...terms, factors: defaults }).factors }))}
              style={[styles.row, { minHeight: theme.size.touchMin }]}
            >
              <Text style={[theme.type.compactTitle, { color: theme.colors.link }]}>{t('modules.luong-ca.terms.restore')}</Text>
            </Pressable>
          ) : null}
        </GlassCard>
        <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t('modules.luong-ca.terms.factorsNote')}</Text>

        {!ready ? (
          <LiquidGlassView variant="card" contentStyle={{ backgroundColor: theme.colors.goldTint, paddingHorizontal: theme.space.cardX, paddingVertical: theme.space.sm + 2 }}>
            <Text testID="luong-ca-terms-need" style={[theme.type.caption, { color: theme.colors.goldText }]}>
              {t('modules.luong-ca.terms.needSalary')}
            </Text>
          </LiquidGlassView>
        ) : null}
        <Button testID="luong-ca-terms-save" label={t('modules.luong-ca.terms.save')} disabled={!ready} onPress={() => onSave(terms)} />
        {!firstRun ? <Button testID="luong-ca-terms-cancel" variant="outline" label={t('modules.luong-ca.terms.cancel')} onPress={onCancel} /> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
});
