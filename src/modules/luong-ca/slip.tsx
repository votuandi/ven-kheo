// So với phiếu lương (US-20, AC 5): nhập số trên phiếu lương thật, app chỉ ra chênh lệch từng dòng và tổng.
import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { GlassCard } from '@/components/glass-card';
import { GroupLabel } from '@/components/group-label';
import { LiquidGlassView } from '@/components/liquid-glass';
import { ModuleBackdrop } from '@/components/module-backdrop';
import { MoneyInputRow } from '@/components/money-input-row';
import { t, type TranslationKey } from '@/core/i18n';
import { formatMoney, formatMoneyInput, parseMoney } from '@/core/money';
import { usePreference, useServices } from '@/core/services';
import { useTheme } from '@/theme';

import { compareSlip, PAY_LINES, type PayLine, type PayLines, type SlipDiff, type SlipEntry } from './calc';
import { monthData, monthLabel, readMonths, setSlip } from './ledger';
import { MONTHS_KEY } from './schema';

const LINE_KEYS: Record<PayLine, TranslationKey> = {
  base: 'modules.luong-ca.lines.base',
  overtimeWeekday: 'modules.luong-ca.lines.overtimeWeekday',
  night: 'modules.luong-ca.lines.night',
  overtimeRestDay: 'modules.luong-ca.lines.overtimeRestDay',
  overtimeHoliday: 'modules.luong-ca.lines.overtimeHoliday',
  allowance: 'modules.luong-ca.lines.allowance',
};

const emptySlip = (): SlipEntry => ({ base: null, overtimeWeekday: null, night: null, overtimeRestDay: null, overtimeHoliday: null, allowance: null });
const slipText = (value: number | null) => (value === null ? '' : formatMoneyInput(String(value)));

/** Chênh lệch đọc thành chữ: thiếu, dư hay khớp; không chỉ dựa vào màu. */
function diffText(diff: number): string {
  if (diff < 0) return t('modules.luong-ca.slip.short', { amount: formatMoney(-diff) });
  if (diff > 0) return t('modules.luong-ca.slip.over', { amount: formatMoney(diff) });
  return t('modules.luong-ca.slip.match');
}

export function SlipView({ month, expected, onDone }: { month: string; expected: PayLines; onDone: () => void }) {
  const theme = useTheme();
  const { preferences } = useServices();
  const stored = monthData(readMonths(usePreference(MONTHS_KEY)), month).slip;
  const slip = stored ?? emptySlip();
  const [texts, setTexts] = useState(() => Object.fromEntries(PAY_LINES.map((line) => [line, slipText(slip[line])])) as Record<PayLine, string>);
  const entered = stored !== null && PAY_LINES.some((line) => stored[line] !== null);
  const result = compareSlip(expected, slip);

  const save = (next: SlipEntry | null) => preferences.set(MONTHS_KEY, setSlip(readMonths(preferences.get(MONTHS_KEY)), month, next));
  const change = (line: PayLine, text: string) => {
    setTexts((prev) => ({ ...prev, [line]: text }));
    save({ ...slip, [line]: parseMoney(text) });
  };
  const clear = () => {
    setTexts(Object.fromEntries(PAY_LINES.map((line) => [line, ''])) as Record<PayLine, string>);
    save(null);
  };

  const diffLines = PAY_LINES.filter((line) => result.lines[line].diff !== 0);
  const diffColor = (diff: number) => (diff < 0 ? theme.colors.negative : diff > 0 ? theme.colors.positive : theme.colors.textSecondary);

  const diffRow = (testID: string, label: string, caption: string, value: SlipDiff, strong = false) => (
    <View key={testID} testID={testID} style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.md, paddingVertical: theme.space.xs }]}>
      <View style={styles.grow}>
        <Text style={[strong ? theme.type.bodyStrong : theme.type.body, { color: theme.colors.text }]}>{label}</Text>
        <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{caption}</Text>
      </View>
      <Text testID={`${testID}-diff`} style={[theme.type.rowValue, { color: diffColor(value.diff) }]}>
        {diffText(value.diff)}
      </Text>
    </View>
  );

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.grow, { backgroundColor: theme.colors.freshEnd }]}>
      <ModuleBackdrop variant="canvas" />
      <ScrollView
        testID="luong-ca-slip"
        style={styles.grow}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingHorizontal: theme.space.screenX, paddingTop: theme.space.xs, paddingBottom: theme.space.xxl, gap: theme.space.md }}
      >
        <View style={{ gap: theme.space.xxs }}>
          <Text accessibilityRole="header" style={[theme.type.screenTitle, { color: theme.colors.text }]}>
            {t('modules.luong-ca.slip.title', { month: monthLabel(month) })}
          </Text>
          <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t('modules.luong-ca.slip.intro')}</Text>
        </View>

        <GroupLabel>{t('modules.luong-ca.slip.entered')}</GroupLabel>
        <GlassCard separated>
          {PAY_LINES.map((line) => (
            <MoneyInputRow
              key={line}
              testID={`luong-ca-slip-${line}`}
              label={t(LINE_KEYS[line])}
              caption={t('modules.luong-ca.slip.appValue', { amount: formatMoney(expected[line]) })}
              value={texts[line]}
              onChangeText={(text) => change(line, text)}
              placeholder="0"
              unit={t('modules.luong-ca.terms.dong')}
            />
          ))}
        </GlassCard>

        <GroupLabel>{t('modules.luong-ca.slip.diffGroup')}</GroupLabel>
        {entered ? (
          <GlassCard separated testID="luong-ca-slip-diff">
            {diffLines.map((line) =>
              diffRow(
                `luong-ca-slip-diff-${line}`,
                t(LINE_KEYS[line]),
                t('modules.luong-ca.slip.totalCaption', { actual: formatMoney(result.lines[line].actual), expected: formatMoney(result.lines[line].expected) }),
                result.lines[line],
              ),
            )}
            {diffRow(
              'luong-ca-slip-diff-total',
              t('modules.luong-ca.slip.total'),
              t('modules.luong-ca.slip.totalCaption', { actual: formatMoney(result.total.actual), expected: formatMoney(result.total.expected) }),
              result.total,
              true,
            )}
          </GlassCard>
        ) : (
          <LiquidGlassView variant="card" contentStyle={{ paddingHorizontal: theme.space.cardX, paddingVertical: theme.space.md }}>
            <Text testID="luong-ca-slip-need" style={[theme.type.body, { color: theme.colors.textSecondary }]}>
              {t('modules.luong-ca.slip.needEntry')}
            </Text>
          </LiquidGlassView>
        )}
        {entered && diffLines.length === 0 ? (
          <LiquidGlassView variant="card" contentStyle={{ backgroundColor: theme.colors.tealTint, paddingHorizontal: theme.space.cardX, paddingVertical: theme.space.md }}>
            <Text testID="luong-ca-slip-match" style={[theme.type.notice, { color: theme.colors.tealText }]}>
              {t('modules.luong-ca.slip.allMatch')}
            </Text>
          </LiquidGlassView>
        ) : null}

        <Button testID="luong-ca-slip-done" label={t('modules.luong-ca.slip.done')} onPress={onDone} />
        {entered ? <Button testID="luong-ca-slip-clear" variant="outline" label={t('modules.luong-ca.slip.clear')} onPress={clear} /> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
});
