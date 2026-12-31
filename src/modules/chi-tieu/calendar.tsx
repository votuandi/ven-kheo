// Lịch chi tiêu: lưới tháng dùng chung cho tab Lịch và slide trên Trang chủ, mỗi ô ngày có dòng thu và dòng chi.
import { SymbolView } from 'expo-symbols';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { GlassCard } from '@/components/glass-card';
import { t } from '@/core/i18n';
import { formatCompactMoney, formatMoney, formatSignedMoney } from '@/core/money';
import { useTheme } from '@/theme';

import { filterByRange, isIncome, monthCalendar, periodLabel, periodRange, shiftPeriod, type CalendarDay, type MonthCalendar } from './calc';
import type { ExpenseItem } from './schema';

const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
const CELL_HEIGHT = 56;
export const WEEKDAY_ROW_HEIGHT = 18;

/** Nút < và > hai bên nhãn tháng. */
export function MonthNav({
  anchorAt,
  onChange,
  testID,
  spread = false,
}: {
  anchorAt: number;
  onChange: (nextAnchor: number) => void;
  testID: string;
  /** Dàn hết bề ngang: hai nút ở hai mép, nhãn tháng ở giữa. */
  spread?: boolean;
}) {
  const theme = useTheme();
  const chevron = (step: -1 | 1) => (
    <Pressable
      testID={`${testID}-${step < 0 ? 'prev' : 'next'}`}
      accessibilityRole="button"
      accessibilityLabel={t(step < 0 ? 'modules.chi-tieu.calendar.prev' : 'modules.chi-tieu.calendar.next')}
      onPress={() => onChange(shiftPeriod('month', anchorAt, step))}
      style={({ pressed }) => [
        styles.center,
        { width: theme.size.touchMin, height: theme.size.touchMin, opacity: pressed ? 0.6 : 1 },
      ]}
    >
      <SymbolView
        name={step < 0 ? { ios: 'chevron.left', android: 'chevron_left' } : { ios: 'chevron.right', android: 'chevron_right' }}
        tintColor={theme.colors.text}
        size={20}
        accessible={false}
      />
    </Pressable>
  );
  return (
    <View style={[styles.nav, spread ? styles.spread : null]}>
      {chevron(-1)}
      <Text testID={`${testID}-label`} style={[theme.type.bodyStrong, { color: theme.colors.text }]}>
        {periodLabel('month', anchorAt)}
      </Text>
      {chevron(1)}
    </View>
  );
}

/** Lưới ngày. Có `onPressDay` thì từng ngày bấm được; không thì cả lưới chỉ để xem. */
export function CalendarGrid({
  calendar,
  now,
  testID,
  cellHeight = CELL_HEIGHT,
  maxFontScale = 1.15,
  selectedAt = null,
  onPressDay,
}: {
  calendar: MonthCalendar;
  now: number;
  testID: string;
  cellHeight?: number;
  maxFontScale?: number;
  selectedAt?: number | null;
  onPressDay?: (day: CalendarDay) => void;
}) {
  const theme = useTheme();
  const todayAt = periodRange('day', now).start;
  // Chiều cao cố định: dòng trống và dòng có số phải cao bằng nhau thì các ô mới thẳng hàng.
  const amountHeight = Math.ceil((theme.type.calendarAmount.lineHeight ?? 0) * maxFontScale);

  const amount = (value: number, sign: '+' | '−', color: string, id: string): ReactNode => (
    <Text
      testID={id}
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.7}
      maxFontSizeMultiplier={maxFontScale}
      style={[theme.type.calendarAmount, styles.amount, { color, height: amountHeight }]}
    >
      {value > 0 ? `${sign}${formatCompactMoney(value)}` : ''}
    </Text>
  );

  return (
    <View testID={testID}>
      <View style={styles.week}>
        {WEEKDAYS.map((key) => (
          <Text
            key={key}
            maxFontSizeMultiplier={maxFontScale}
            style={[theme.type.tabLabel, styles.weekday, { color: theme.colors.textSecondary }]}
          >
            {t(`modules.chi-tieu.calendar.weekdays.${key}`)}
          </Text>
        ))}
      </View>
      {calendar.weeks.map((week, weekIndex) => (
        <View key={weekIndex} testID={`${testID}-week-${weekIndex}`} style={styles.week}>
          {week.map((day, dayIndex) => {
            if (!day) return <View key={`blank-${dayIndex}`} style={[styles.cell, styles.blank, { height: cellHeight }]} />;
            const isToday = day.at === todayAt;
            const cell = [
              styles.cell,
              {
                height: cellHeight,
                borderRadius: theme.radius.segment,
                borderColor: day.at === selectedAt ? theme.colors.primary : 'transparent',
                backgroundColor: isToday ? theme.colors.primaryTint : 'transparent',
              },
            ];
            const content = (
              <>
                <Text
                  maxFontSizeMultiplier={maxFontScale}
                  style={[theme.type.calendarDay, { color: isToday ? theme.colors.primaryDeep : theme.colors.text }]}
                >
                  {String(day.day)}
                </Text>
                {amount(day.income, '+', theme.colors.positive, `${testID}-income-${day.day}`)}
                {amount(day.expense, '−', theme.colors.negative, `${testID}-expense-${day.day}`)}
              </>
            );
            if (!onPressDay) {
              return (
                <View key={day.day} testID={`${testID}-day-${day.day}`} style={cell}>
                  {content}
                </View>
              );
            }
            return (
              <Pressable
                key={day.day}
                testID={`${testID}-day-${day.day}`}
                accessibilityRole="button"
                accessibilityState={{ selected: day.at === selectedAt }}
                accessibilityLabel={t('modules.chi-tieu.calendar.dayLabel', {
                  date: periodLabel('day', day.at),
                  income: formatMoney(day.income),
                  expense: formatMoney(day.expense),
                })}
                onPress={() => onPressDay(day)}
                style={cell}
              >
                {content}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

function Totals({ income, expense, testID }: { income: number; expense: number; testID: string }) {
  const theme = useTheme();
  const total = (label: string, value: number, color: string, id: string) => (
    <View style={styles.grow}>
      <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{label}</Text>
      <Text testID={id} style={[theme.type.rowValue, { color }]}>
        {formatSignedMoney(value)}
      </Text>
    </View>
  );
  return (
    <View style={[styles.week, { gap: theme.space.md }]}>
      {total(t('modules.chi-tieu.calendar.income'), income, theme.colors.positive, `${testID}-income`)}
      {total(t('modules.chi-tieu.calendar.expense'), expense === 0 ? 0 : -expense, theme.colors.negative, `${testID}-expense`)}
    </View>
  );
}

/** Tab Lịch: lưới tháng, tổng tháng, và chi tiết ngày đang chọn với số tiền đầy đủ. */
export function CalendarView({
  items,
  now,
  onAdd,
  onEdit,
}: {
  items: readonly ExpenseItem[];
  now: number;
  onAdd: (at: number | null) => void;
  onEdit: (item: ExpenseItem) => void;
}) {
  const theme = useTheme();
  const [anchorAt, setAnchorAt] = useState(now);
  const [selectedAt, setSelectedAt] = useState<number | null>(() => periodRange('day', now).start);

  const calendar = monthCalendar(items, anchorAt);
  const selected = calendar.weeks.flat().find((day) => day !== null && day.at === selectedAt) ?? null;
  const dayItems = selected
    ? filterByRange(items, periodRange('day', selected.at)).sort((a, b) => b.at - a.at)
    : [];

  // Khoản mới lấy ngày đang chọn, giờ hiện tại.
  const addAt = () => {
    if (!selected) return null;
    const day = new Date(selected.at);
    const time = new Date(now);
    return new Date(day.getFullYear(), day.getMonth(), day.getDate(), time.getHours(), time.getMinutes()).getTime();
  };

  return (
    <ScrollView
      testID="chi-tieu-calendar-view"
      contentContainerStyle={{
        paddingHorizontal: theme.space.screenX,
        paddingTop: theme.space.xs,
        paddingBottom: theme.space.xxl * 2,
        gap: theme.space.md,
      }}
    >
      <GlassCard testID="chi-tieu-calendar-card">
        <View style={{ paddingTop: theme.space.xs, paddingBottom: theme.space.sm }}>
          <MonthNav
            testID="chi-tieu-calendar-nav"
            anchorAt={anchorAt}
            onChange={(next) => {
              setAnchorAt(next);
              setSelectedAt(null);
            }}
            spread
          />
          <CalendarGrid
            testID="chi-tieu-calendar"
            calendar={calendar}
            now={now}
            selectedAt={selectedAt}
            onPressDay={(day) => setSelectedAt(day.at)}
          />
        </View>
      </GlassCard>
      <GlassCard>
        <View style={{ paddingVertical: theme.space.md, gap: theme.space.xs }}>
          <Text style={[theme.type.compactTitle, { color: theme.colors.text }]}>{calendar.label}</Text>
          <Totals testID="chi-tieu-calendar-month" income={calendar.income} expense={calendar.expense} />
        </View>
      </GlassCard>

      {selected ? (
        <GlassCard testID="chi-tieu-calendar-detail" separated>
          <View style={{ paddingVertical: theme.space.md, gap: theme.space.xs }}>
            <Text testID="chi-tieu-calendar-detail-title" style={[theme.type.compactTitle, { color: theme.colors.text }]}>
              {periodLabel('day', selected.at)}
            </Text>
            <Totals testID="chi-tieu-calendar-detail" income={selected.income} expense={selected.expense} />
            {dayItems.length === 0 ? (
              <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
                {t('modules.chi-tieu.calendar.emptyDay')}
              </Text>
            ) : null}
          </View>
          {dayItems.map((item) => {
            const income = isIncome(item);
            return (
              <Pressable
                key={item.id}
                testID={`chi-tieu-calendar-item-${item.id}`}
                accessibilityRole="button"
                onPress={() => onEdit(item)}
                style={[styles.itemRow, { minHeight: theme.size.rowMinHeight, gap: theme.space.md }]}
              >
                <Text style={[theme.type.rowTitle, styles.grow, { color: theme.colors.text }]}>{item.title}</Text>
                <Text style={[theme.type.rowValue, { color: income ? theme.colors.positive : theme.colors.negative }]}>
                  {formatSignedMoney(income ? item.amount : -item.amount)}
                </Text>
              </Pressable>
            );
          })}
        </GlassCard>
      ) : (
        <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t('modules.chi-tieu.calendar.hint')}</Text>
      )}

      <Button
        testID="chi-tieu-calendar-add"
        tone="green"
        label={t('modules.chi-tieu.actions.addExpense')}
        onPress={() => onAdd(addAt())}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  nav: { flexDirection: 'row', alignItems: 'center' },
  spread: { justifyContent: 'space-between' },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, height: WEEKDAY_ROW_HEIGHT, textAlign: 'center' },
  cell: { flex: 1, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  blank: { borderColor: 'transparent' },
  amount: { width: '100%', textAlign: 'center' },
  grow: { flex: 1 },
  itemRow: { flexDirection: 'row', alignItems: 'center' },
});
