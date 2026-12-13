// Màn tháng của Lương ca (mockup 20): lịch tháng tô màu theo ca, chạm một ngày để chấm, dải lương dự kiến ở đáy.
// Mọi thay đổi lưu ngay vào sổ chấm ca.
import { LiquidGlassSegmentedControl as SegmentedControl } from '@/components/liquid-glass-segmented-control';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { GlassCard } from '@/components/glass-card';
import { LiquidGlassView } from '@/components/liquid-glass';
import { ModuleBackdrop } from '@/components/module-backdrop';
import { ModuleMascotBanner, type MascotMood } from '@/components/module-mascot';
import { MoneyInputRow } from '@/components/money-input-row';
import { ResultPanel } from '@/components/result-panel';
import { Sheet } from '@/components/sheet';
import { t, type TranslationKey } from '@/core/i18n';
import { formatDecimal, formatMoney, formatPercent, parseDecimalInput, QUANTITY_INPUT } from '@/core/money';
import { usePreference, useServices } from '@/core/services';
import { toShareParams, type ShareContent } from '@/core/share';
import { fontFamilies, useTheme, type Theme } from '@/theme';

import { PAY_LINES, type PayLine } from './calc';
import { calendarWeeks, monthData, monthLabel, monthPay, readMonths, setDay, shiftMonth, suggestedEntry, weekdayOf, type MonthPay } from './ledger';
import { dayKinds, MODULE_ID, MONTHS_KEY, shifts, type DayEntry, type MonthData, type Terms } from './schema';

const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

type Props = {
  month: string;
  /** Tháng hiện tại theo giờ máy, để đặt nhãn "tháng này". */
  today: string;
  terms: Terms;
  onChangeMonth: (month: string) => void;
  onOpenTerms: () => void;
  onOpenSlip: () => void;
};

export function MonthView({ month, today, terms, onChangeMonth, onOpenTerms, onOpenSlip }: Props) {
  const theme = useTheme();
  const router = useRouter();
  const { preferences } = useServices();
  const data = monthData(readMonths(usePreference(MONTHS_KEY)), month);
  const [editing, setEditing] = useState<number | null>(null);
  const result = monthPay(terms, data);
  const rate = result.pay.status === 'ok' ? result.pay.hourlyRate : null;

  const saveDay = (day: number, entry: DayEntry | null) => {
    preferences.set(MONTHS_KEY, setDay(readMonths(preferences.get(MONTHS_KEY)), month, day, entry));
    setEditing(null);
  };

  const chevron = (direction: -1 | 1) => (
    <Pressable
      testID={direction < 0 ? 'luong-ca-prev-month' : 'luong-ca-next-month'}
      accessibilityRole="button"
      accessibilityLabel={t(direction < 0 ? 'modules.luong-ca.prevMonth' : 'modules.luong-ca.nextMonth')}
      onPress={() => onChangeMonth(shiftMonth(month, direction))}
      hitSlop={theme.space.xs}
      style={[styles.center, { width: theme.size.touchMin, height: theme.size.touchMin }]}
    >
      <SymbolView
        name={direction < 0 ? { ios: 'chevron.left', android: 'chevron_left' } : { ios: 'chevron.right', android: 'chevron_right' }}
        tintColor={theme.colors.text}
        size={22}
        accessible={false}
      />
    </Pressable>
  );

  const label = month === today ? t('modules.luong-ca.result.labelCurrent') : t('modules.luong-ca.result.label', { month: monthLabel(month) });
  const hasSalary = Object.keys(data.days).length > 0 && result.pay.status === 'ok' && result.pay.total > 0;
  const mascotMood: MascotMood = hasSalary ? 'positive' : 'default';

  return (
    <View style={[styles.grow, { backgroundColor: theme.colors.freshEnd }]}>
      <ModuleBackdrop variant="canvas" />
      <ScrollView
        testID="luong-ca-month"
        style={styles.grow}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingTop: theme.space.xs, paddingBottom: theme.space.xl, gap: theme.space.sm }}
      >
        <View style={{ paddingHorizontal: theme.space.screenX }}>
          <ModuleMascotBanner
            mascot="sau"
            motion="tally"
            mood={mascotMood}
            title={t('modules.luong-ca.title')}
            subtitle={t('modules.luong-ca.summary')}
          />
        </View>
        <View style={{ paddingHorizontal: theme.space.screenX }}>
          <LiquidGlassView variant="card" contentStyle={[styles.row, { paddingHorizontal: theme.space.xs, paddingVertical: theme.space.xs }]}>
            {chevron(-1)}
            <View style={styles.grow}>
              <Text testID="luong-ca-rate" style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
                {rate === null ? t('modules.luong-ca.headerInvalid') : t('modules.luong-ca.header', { rate: formatMoney(rate) })}
              </Text>
              <Text testID="luong-ca-month-title" accessibilityRole="header" style={[theme.type.screenTitle, { color: theme.colors.text }]}>
                {t('modules.luong-ca.month', { month: monthLabel(month) })}
              </Text>
            </View>
            {chevron(1)}
            <Pressable
              testID="luong-ca-open-terms"
              accessibilityRole="button"
              onPress={onOpenTerms}
              style={[styles.center, { minHeight: theme.size.touchMin, paddingHorizontal: theme.space.sm }]}
            >
              <Text style={[theme.type.compactTitle, { color: theme.colors.link }]}>{t('modules.luong-ca.openTerms')}</Text>
            </Pressable>
          </LiquidGlassView>
        </View>

        <View style={{ paddingHorizontal: theme.space.screenX }}>
          <GlassCard testID="luong-ca-calendar">
            <Calendar month={month} data={data} onPressDay={setEditing} />
          </GlassCard>
        </View>
        <Legend />
        <Text style={[theme.type.caption, { color: theme.colors.textSecondary, paddingHorizontal: theme.space.screenX + theme.space.xs }]}>
          {t('modules.luong-ca.hint')}
        </Text>
      </ScrollView>

      <MonthResult
        label={label}
        result={result}
        data={data}
        terms={terms}
        onCompare={onOpenSlip}
        onShare={(content) => router.push({ pathname: '/share', params: toShareParams(content) })}
        month={month}
      />

      <Sheet
        testID="luong-ca-day-sheet"
        visible={editing !== null}
        onClose={() => setEditing(null)}
        title={
          editing === null
            ? ''
            : t('modules.luong-ca.sheet.title', {
                weekday: t(`modules.luong-ca.weekdayNames.${WEEKDAYS[weekdayOf(month, editing)] ?? 'mon'}`),
                date: `${editing}/${Number(month.split('-')[1])}`,
              })
        }
      >
        {editing !== null ? (
          <DayForm
            key={`${month}:${editing}`}
            initial={data.days[String(editing)] ?? suggestedEntry(data, month, editing)}
            marked={data.days[String(editing)] !== undefined}
            hoursPerDay={terms.hoursPerDay}
            onSave={(entry) => saveDay(editing, entry)}
            onClear={() => saveDay(editing, null)}
          />
        ) : null}
      </Sheet>
    </View>
  );
}

type CellLook = 'unmarked' | 'off' | 'day' | 'night' | 'extra';

function cellLook(entry: DayEntry | undefined): CellLook {
  if (!entry) return 'unmarked';
  if (entry.shift === 'off') return 'off';
  if (entry.kind !== 'normal') return 'extra';
  return entry.shift;
}

/** Màu ô theo ca, theo mockup: ca ngày nền xanh nhạt, ca đêm xanh ngọc, làm ngày nghỉ, ngày lễ vàng. */
function cellStyle(theme: Theme, look: CellLook) {
  switch (look) {
    case 'unmarked':
      // Ngày chưa chấm có viền đứt, khác ngày đã chấm nghỉ (AC 3).
      return { backgroundColor: 'transparent', borderWidth: 1, borderStyle: 'dashed', borderColor: theme.colors.textSecondary } as const;
    case 'off':
      return { backgroundColor: 'transparent' } as const;
    case 'day':
      return { backgroundColor: theme.colors.primaryTint } as const;
    case 'night':
      return { backgroundColor: theme.colors.teal } as const;
    case 'extra':
      return { backgroundColor: theme.colors.gold } as const;
  }
}

function cellLabel(day: number, entry: DayEntry | undefined): string {
  if (!entry) return t('modules.luong-ca.cell.unmarked', { day });
  if (entry.shift === 'off') return t(entry.kind === 'holiday' ? 'modules.luong-ca.cell.holidayOff' : 'modules.luong-ca.cell.off', { day });
  let label = t(entry.shift === 'night' ? 'modules.luong-ca.cell.night' : 'modules.luong-ca.cell.day', { day });
  if (entry.kind === 'rest') label += t('modules.luong-ca.cell.rest');
  if (entry.kind === 'holiday') label += t('modules.luong-ca.cell.holiday');
  if (entry.overtime > 0) label += t('modules.luong-ca.cell.overtime', { hours: formatDecimal(entry.overtime) });
  return label;
}

// Ô ngày cao bằng vùng chạm tối thiểu.
const CELL_HEIGHT = 44;
const CELL_RADIUS = 11;
const OVERTIME_BAR = 4;

function Calendar({ month, data, onPressDay }: { month: string; data: MonthData; onPressDay: (day: number) => void }) {
  const theme = useTheme();
  const gap = theme.space.xs + 1;
  return (
    <View accessibilityLabel={t('modules.luong-ca.calendarLabel', { month: monthLabel(month) })} style={{ paddingVertical: theme.space.md, gap }}>
      <View style={[styles.row, { gap }]}>
        {WEEKDAYS.map((key) => (
          <Text key={key} style={[theme.type.badge, styles.cell, styles.centerText, { color: theme.colors.textSecondary }]}>
            {t(`modules.luong-ca.weekdays.${key}`)}
          </Text>
        ))}
      </View>
      {calendarWeeks(month).map((week, row) => (
        <View key={row} style={[styles.row, { gap }]}>
          {week.map((day, column) => {
            if (day === null) return <View key={`empty-${column}`} style={styles.cell} />;
            const entry = data.days[String(day)];
            const look = cellLook(entry);
            const strong = look === 'night' || look === 'extra';
            return (
              <Pressable
                key={day}
                testID={`luong-ca-day-${day}`}
                accessibilityRole="button"
                accessibilityLabel={cellLabel(day, entry)}
                onPress={() => onPressDay(day)}
                android_ripple={{ color: theme.colors.primaryTint }}
                style={[styles.cell, styles.center, { height: CELL_HEIGHT, borderRadius: CELL_RADIUS, overflow: 'hidden' }, cellStyle(theme, look)]}
              >
                <Text
                  style={[
                    theme.type.compactTitle,
                    {
                      color: look === 'off' || look === 'unmarked' ? theme.colors.textSecondary : theme.colors.text,
                      fontFamily: fontFamilies[strong ? 700 : 500],
                    },
                  ]}
                >
                  {day}
                </Text>
                {entry && entry.overtime > 0 ? (
                  <View testID={`luong-ca-day-${day}-overtime`} style={[styles.overtime, { height: OVERTIME_BAR, backgroundColor: theme.colors.goldDeep }]} />
                ) : null}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

function Legend() {
  const theme = useTheme();
  const swatch = (look: CellLook | 'overtime') => {
    const base = { width: 12, height: 12, borderRadius: theme.space.xs };
    if (look === 'overtime') {
      return (
        <View style={[base, { backgroundColor: theme.colors.onPrimary, overflow: 'hidden', justifyContent: 'flex-end' }]}>
          <View style={{ height: OVERTIME_BAR, backgroundColor: theme.colors.goldDeep }} />
        </View>
      );
    }
    return <View style={[base, cellStyle(theme, look), look === 'off' ? { backgroundColor: theme.colors.background } : null]} />;
  };
  const items: [CellLook | 'overtime', TranslationKey][] = [
    ['day', 'modules.luong-ca.legend.day'],
    ['night', 'modules.luong-ca.legend.night'],
    ['overtime', 'modules.luong-ca.legend.overtime'],
    ['extra', 'modules.luong-ca.legend.rest'],
    ['unmarked', 'modules.luong-ca.legend.unmarked'],
  ];
  return (
    <View style={{ paddingHorizontal: theme.space.screenX }}>
      <LiquidGlassView
        variant="card"
        contentStyle={[styles.row, styles.wrap, { paddingHorizontal: theme.space.cardX, paddingVertical: theme.space.sm + 2, columnGap: theme.space.md + 2, rowGap: theme.space.xs + 2 }]}
      >
        {items.map(([look, key]) => (
          <View key={key} style={[styles.row, { gap: theme.space.xs + 2 }]}>
            {swatch(look)}
            <Text style={[theme.type.caption, { color: theme.colors.textTertiary }]}>{t(key)}</Text>
          </View>
        ))}
      </LiquidGlassView>
    </View>
  );
}

function DayForm({
  initial,
  marked,
  hoursPerDay,
  onSave,
  onClear,
}: {
  initial: DayEntry;
  marked: boolean;
  hoursPerDay: number;
  onSave: (entry: DayEntry) => void;
  onClear: () => void;
}) {
  const theme = useTheme();
  const [entry, setEntry] = useState(initial);
  const [overtime, setOvertime] = useState(initial.overtime > 0 ? formatDecimal(initial.overtime) : '');
  const parsedOvertime = Math.min(parseDecimalInput(overtime, QUANTITY_INPUT) ?? 0, 24);

  const segmented = <T extends string>(testID: string, label: string, values: readonly T[], keys: Record<T, TranslationKey>, value: T, onPick: (picked: T) => void) => (
    <View style={{ paddingVertical: theme.space.sm, gap: theme.space.xs }}>
      <Text style={[theme.type.body, { color: theme.colors.textTertiary }]}>{label}</Text>
      <SegmentedControl
        testID={testID}
        accessibilityLabel={label}
        values={values.map((item) => t(keys[item]))}
        selectedIndex={values.indexOf(value)}
        onChange={(event) => {
          const picked = values[event.nativeEvent.selectedSegmentIndex];
          if (picked) onPick(picked);
        }}
        appearance="light"
        style={{ minHeight: theme.size.touchMin }}
      />
    </View>
  );

  return (
    <View style={{ gap: theme.space.md }}>
      <GlassCard separated>
        {segmented(
          'luong-ca-shift',
          t('modules.luong-ca.sheet.shift'),
          shifts,
          { day: 'modules.luong-ca.sheet.day', night: 'modules.luong-ca.sheet.night', off: 'modules.luong-ca.sheet.off' },
          entry.shift,
          (shift) => setEntry((prev) => ({ ...prev, shift })),
        )}
        {segmented(
          'luong-ca-kind',
          t('modules.luong-ca.sheet.kind'),
          dayKinds,
          { normal: 'modules.luong-ca.sheet.normal', rest: 'modules.luong-ca.sheet.rest', holiday: 'modules.luong-ca.sheet.holiday' },
          entry.kind,
          (kind) => setEntry((prev) => ({ ...prev, kind })),
        )}
        {entry.shift !== 'off' ? (
          <MoneyInputRow
            testID="luong-ca-overtime"
            kind="quantity"
            label={t('modules.luong-ca.sheet.overtime')}
            caption={t('modules.luong-ca.sheet.overtimeCaption', { hours: formatDecimal(hoursPerDay) })}
            value={overtime}
            onChangeText={setOvertime}
            placeholder="0"
            unit={t('modules.luong-ca.sheet.hours')}
          />
        ) : entry.kind === 'holiday' ? (
          <Text style={[theme.type.caption, { color: theme.colors.textSecondary, paddingVertical: theme.space.sm }]}>{t('modules.luong-ca.sheet.holidayOffCaption')}</Text>
        ) : null}
      </GlassCard>
      <Button
        testID="luong-ca-day-save"
        label={t('modules.luong-ca.sheet.save')}
        onPress={() => onSave({ ...entry, overtime: entry.shift === 'off' ? 0 : parsedOvertime })}
      />
      {marked ? <Button testID="luong-ca-day-clear" variant="outline" label={t('modules.luong-ca.sheet.clear')} onPress={onClear} /> : null}
    </View>
  );
}

const LINE_KEYS: Record<PayLine, TranslationKey> = {
  base: 'modules.luong-ca.lines.base',
  overtimeWeekday: 'modules.luong-ca.lines.overtimeWeekday',
  night: 'modules.luong-ca.lines.night',
  overtimeRestDay: 'modules.luong-ca.lines.overtimeRestDay',
  overtimeHoliday: 'modules.luong-ca.lines.overtimeHoliday',
  allowance: 'modules.luong-ca.lines.allowance',
};

type LineView = { line: PayLine; label: string; amount: number };

/** Các dòng lương hiện trên màn và trên ảnh chia sẻ: dòng giờ bằng 0 thì ẩn, lương cơ bản và phụ cấp luôn hiện. */
export function payLineViews(result: MonthPay, terms: Terms): LineView[] {
  if (result.pay.status !== 'ok') return [];
  const { pay, hours } = result;
  const hourLines: Partial<Record<PayLine, { hours: number; factor: number }>> = {
    overtimeWeekday: { hours: hours.overtimeWeekdayHours, factor: terms.factors.overtimeWeekday },
    night: { hours: hours.nightHours, factor: terms.factors.nightExtra },
    overtimeRestDay: { hours: hours.overtimeRestDayHours, factor: terms.factors.overtimeRestDay },
    overtimeHoliday: { hours: hours.overtimeHolidayHours, factor: terms.factors.overtimeHoliday },
  };
  const views: LineView[] = [];
  for (const line of PAY_LINES) {
    const hourLine = hourLines[line];
    if (hourLine && hourLine.hours === 0) continue;
    if (line === 'allowance' && pay.allowance === 0) continue;
    let label = t(LINE_KEYS[line]);
    if (hourLine) label = t('modules.luong-ca.lines.hoursFactor', { label, hours: formatDecimal(hourLine.hours), factor: formatPercent(hourLine.factor) });
    else if (line === 'base' && (terms.mode === 'hourly' || hours.paidDays !== terms.standardDays)) {
      label = t('modules.luong-ca.lines.baseDays', { days: hours.paidDays });
    }
    views.push({ line, label, amount: pay[line] });
  }
  return views;
}

function MonthResult({
  label,
  result,
  data,
  terms,
  month,
  onCompare,
  onShare,
}: {
  label: string;
  result: MonthPay;
  data: MonthData;
  terms: Terms;
  month: string;
  onCompare: () => void;
  onShare: (content: ShareContent) => void;
}) {
  const theme = useTheme();
  if (result.pay.status !== 'ok') return <ResultPanel testID="luong-ca-result" label={label} message={t('modules.luong-ca.result.invalid')} />;
  if (Object.keys(data.days).length === 0) return <ResultPanel testID="luong-ca-result" label={label} message={t('modules.luong-ca.result.empty')} />;
  const lines = payLineViews(result, terms);
  const total = formatMoney(result.pay.total);
  return (
    <ResultPanel
      testID="luong-ca-result"
      label={label}
      value={total}
      details={
        <View style={{ gap: theme.space.sm }}>
          {lines.map((item) => (
            <View key={item.line} style={[styles.row, { gap: theme.space.md }]}>
              <Text style={[theme.type.body, styles.grow, { color: theme.colors.onPrimary }]}>{item.label}</Text>
              <Text testID={`luong-ca-line-${item.line}`} style={[theme.type.rowValue, { color: theme.colors.onPrimary }]}>
                {formatMoney(item.amount)}
              </Text>
            </View>
          ))}
        </View>
      }
      actions={
        <>
          <Button testID="luong-ca-compare" variant="accent" label={t('modules.luong-ca.result.compare')} onPress={onCompare} style={styles.grow} />
          <Button
            testID="luong-ca-share"
            variant="outlineOnPrimary"
            label={t('modules.luong-ca.result.share')}
            onPress={() =>
              onShare({
                moduleId: MODULE_ID,
                title: t('modules.luong-ca.title'),
                context: t('modules.luong-ca.month', { month: monthLabel(month) }),
                headline: { label, value: total, loss: false },
                lines: lines.map((item) => ({ key: item.line, label: item.label, value: formatMoney(item.amount) })),
              })
            }
            style={styles.shareButton}
          />
        </>
      }
    />
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexWrap: 'wrap' },
  center: { alignItems: 'center', justifyContent: 'center' },
  centerText: { textAlign: 'center' },
  cell: { flex: 1, minWidth: 0 },
  overtime: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  shareButton: { width: 110 },
});
