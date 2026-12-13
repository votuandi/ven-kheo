// Màn một ngày chạy của Tài xế công nghệ (mockup 22): nhập doanh thu từng app, km, giờ, chi phí khác; các khoản app tự
// trừ; biểu đồ lãi thật 7 ngày và tổng tuần, tháng; khối lãi thật ở đáy với mỗi giờ, mỗi km.
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { GlassCard } from '@/components/glass-card';
import { GroupLabel } from '@/components/group-label';
import { LiquidGlassView } from '@/components/liquid-glass';
import { ModuleBackdrop } from '@/components/module-backdrop';
import { ModuleMascotBanner, type MascotMood } from '@/components/module-mascot';
import { MoneyInputRow } from '@/components/money-input-row';
import { ResultPanel } from '@/components/result-panel';
import { t } from '@/core/i18n';
import { formatDecimal, formatMoney, formatNumber, formatPercent, formatQuantity, formatSignedMoney, parseDecimalInput, parseMoney, QUANTITY_INPUT } from '@/core/money';
import { useServices } from '@/core/services';
import { toShareParams, type ShareContent } from '@/core/share';
import { fontFamilies, useTheme } from '@/theme';

import { commissionOf, type DriverDay } from './calc';
import { chartOf, dayLabel, dayResult, periodTotals, readDays, setDayEntry, shiftDay, weekdayOf, type Chart, type PeriodTotal } from './ledger';
import { DAYS_KEY, MODULE_ID, type DayApp, type DayEntry, type Days, type RideApp, type Vehicle } from './schema';

const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
const weekdayKey = (key: string) => WEEKDAYS[weekdayOf(key)] ?? 'mon';

/** Lãi hiện không dấu như mockup; lỗ có dấu trừ (design/voice.md). */
export const profitText = (value: number) => (value < 0 ? formatSignedMoney(value) : formatMoney(value));

/** Một dòng doanh thu trên form: app hiện có, hoặc app đã bỏ nhưng ngày đang xem còn doanh thu của nó. */
type Row = { app: string; name: string; commissionRate: number };

type Form = { revenues: Record<string, string>; km: string; hours: string; other: string };

const moneyText = (value: number) => (value === 0 ? '' : formatNumber(value));

function toForm(entry: DayEntry | undefined): Form {
  const revenues: Record<string, string> = {};
  for (const app of entry?.apps ?? []) revenues[app.app] = moneyText(app.revenue);
  return {
    revenues,
    km: entry?.km != null ? formatQuantity(entry.km) : '',
    hours: entry?.hours != null ? formatDecimal(entry.hours) : '',
    other: moneyText(entry?.otherCosts ?? 0),
  };
}

/** Dòng doanh thu: app hiện có theo thứ tự, rồi app đã bỏ mà ngày đã lưu còn doanh thu. */
function rowsOf(apps: readonly RideApp[], saved: DayEntry | undefined): Row[] {
  // App đã có doanh thu trong ngày đã lưu giữ tên và mức chiết khấu lúc lưu.
  const rows: Row[] = apps.map((app) => {
    const old = saved?.apps.find((item) => item.app === app.id);
    return { app: app.id, name: old?.name ?? app.name, commissionRate: old?.commissionRate ?? app.commissionRate };
  });
  for (const old of saved?.apps ?? []) if (!rows.some((row) => row.app === old.app)) rows.push({ app: old.app, name: old.name, commissionRate: old.commissionRate });
  return rows;
}

/**
 * Số đang nhập thành một ngày chạy. Ngày đã lưu giữ mức chiết khấu và thông số xe lúc lưu; ngày mới dùng mức hiện
 * tại. Ô trống là 0 hoặc chưa nhập.
 */
function toEntry(form: Form, rows: readonly Row[], vehicle: Vehicle): DayEntry {
  const apps: DayApp[] = [];
  for (const row of rows) {
    const revenue = parseMoney(form.revenues[row.app] ?? '') ?? 0;
    // Cùng thứ tự khóa với bản đọc lại từ cài đặt, để so được ngày đã lưu hay chưa.
    if (revenue > 0) apps.push({ app: row.app, name: row.name, revenue, commissionRate: row.commissionRate });
  }
  const km = parseDecimalInput(form.km, QUANTITY_INPUT);
  const hours = parseDecimalInput(form.hours, QUANTITY_INPUT);
  return {
    apps,
    km: km !== null && km > 0 ? km : null,
    hours: hours !== null && hours > 0 ? Math.min(hours, 24) : null,
    otherCosts: parseMoney(form.other) ?? 0,
    vehicle,
  };
}

type Props = {
  day: string;
  /** Ngày hôm nay theo giờ máy: không xem được ngày sau hôm nay. */
  today: string;
  apps: readonly RideApp[];
  vehicle: Vehicle;
  days: Days;
  onChangeDay: (day: string) => void;
  onOpenVehicle: () => void;
};

export function DayView({ day, today, apps, vehicle, days, onChangeDay, onOpenVehicle }: Props) {
  const theme = useTheme();
  const router = useRouter();
  const { preferences, analytics } = useServices();
  const saved = days[day];
  const [form, setForm] = useState(() => toForm(saved));
  const rows = rowsOf(apps, saved);
  const entry = toEntry(form, rows, saved?.vehicle ?? vehicle);
  const result = dayResult(entry);
  const ready = result.revenue > 0;
  const isSaved = saved !== undefined && JSON.stringify(saved) === JSON.stringify(entry);
  const chart = chartOf(days, day);
  const totals = periodTotals(days, day);

  useEffect(() => {
    if (!ready) return;
    // Chỉ mã module, không số tiền (quy tắc 6).
    analytics.trackOnce(`calc_completed:${MODULE_ID}`, 'calc_completed', { module: MODULE_ID });
  }, [analytics, ready]);

  const save = () => {
    preferences.set(DAYS_KEY, setDayEntry(readDays(preferences.get(DAYS_KEY), vehicle), day, entry));
    analytics.track('record_saved', { module: MODULE_ID });
  };

  const set = (key: Exclude<keyof Form, 'revenues'>) => (text: string) => setForm((prev) => ({ ...prev, [key]: text }));
  const setRevenue = (app: string) => (text: string) => setForm((prev) => ({ ...prev, revenues: { ...prev.revenues, [app]: text } }));
  const single = rows.length === 1;
  const date = dayLabel(day);
  const isToday = day === today;

  const chevron = (direction: -1 | 1) => {
    const disabled = direction > 0 && isToday;
    return (
      <Pressable
        testID={direction < 0 ? 'tai-xe-prev-day' : 'tai-xe-next-day'}
        accessibilityRole="button"
        accessibilityLabel={t(direction < 0 ? 'modules.tai-xe.prevDay' : 'modules.tai-xe.nextDay')}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => onChangeDay(shiftDay(day, direction))}
        hitSlop={theme.space.xs}
        style={[styles.center, { width: theme.size.touchMin, height: theme.size.touchMin, opacity: disabled ? 0.3 : 1 }]}
      >
        <SymbolView
          name={direction < 0 ? { ios: 'chevron.left', android: 'chevron_left' } : { ios: 'chevron.right', android: 'chevron_right' }}
          tintColor={theme.colors.text}
          size={22}
          accessible={false}
        />
      </Pressable>
    );
  };

  const mascotMood: MascotMood = !ready ? 'default' : result.profit < 0 ? 'negative' : result.profit > 0 ? 'positive' : 'default';

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.grow, { backgroundColor: theme.colors.freshStart }]}>
      <ModuleBackdrop variant="fresh" />
      <ScrollView
        testID="tai-xe-day"
        style={styles.grow}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingTop: theme.space.xs, paddingBottom: theme.space.xl, gap: theme.space.sm }}
      >
        <View style={{ paddingHorizontal: theme.space.screenX }}>
          <ModuleMascotBanner
            mascot="shoe"
            motion="coin"
            mood={mascotMood}
            title={t('modules.tai-xe.title')}
            subtitle={t('modules.tai-xe.summary')}
          />
        </View>
        <View style={{ paddingHorizontal: theme.space.screenX }}>
          <LiquidGlassView variant="card" contentStyle={[styles.row, { paddingHorizontal: theme.space.xs, paddingVertical: theme.space.xs }]}>
            {chevron(-1)}
            <Text testID="tai-xe-day-title" accessibilityRole="header" style={[theme.type.screenTitle, styles.grow, { color: theme.colors.text }]}>
              {isToday ? t('modules.tai-xe.today', { date }) : t('modules.tai-xe.dayTitle', { weekday: t(`modules.tai-xe.weekdayNames.${weekdayKey(day)}`), date })}
            </Text>
            {chevron(1)}
            <Pressable
              testID="tai-xe-open-vehicle"
              accessibilityRole="button"
              onPress={onOpenVehicle}
              style={[styles.center, { minHeight: theme.size.touchMin, paddingHorizontal: theme.space.sm }]}
            >
              <Text style={[theme.type.compactTitle, { color: theme.colors.link }]}>{t('modules.tai-xe.openVehicle')}</Text>
            </Pressable>
          </LiquidGlassView>
        </View>

        <View style={{ paddingHorizontal: theme.space.screenX, gap: theme.space.sm }}>
          <GlassCard separated testID="tai-xe-form">
            {rows.map((row) => (
              <MoneyInputRow
                key={row.app}
                testID={`tai-xe-revenue-${row.app}`}
                emphasis="primary"
                label={single ? t('modules.tai-xe.fields.revenueSingle') : t('modules.tai-xe.fields.revenueApp', { name: row.name })}
                caption={single ? undefined : t('modules.tai-xe.fields.commissionCaption', { rate: formatPercent(row.commissionRate) })}
                value={form.revenues[row.app] ?? ''}
                onChangeText={setRevenue(row.app)}
                placeholder={t('modules.tai-xe.fields.placeholder')}
                unit={t('modules.tai-xe.fields.dong')}
              />
            ))}
            <MoneyInputRow
              testID="tai-xe-km"
              kind="quantity"
              label={t('modules.tai-xe.fields.km')}
              value={form.km}
              onChangeText={set('km')}
              placeholder={t('modules.tai-xe.fields.placeholder')}
              unit={t('modules.tai-xe.fields.kmUnit')}
            />
            <MoneyInputRow
              testID="tai-xe-hours"
              kind="quantity"
              label={t('modules.tai-xe.fields.hours')}
              value={form.hours}
              onChangeText={set('hours')}
              placeholder={t('modules.tai-xe.fields.placeholder')}
              unit={t('modules.tai-xe.fields.hoursUnit')}
            />
            <MoneyInputRow
              testID="tai-xe-other"
              label={t('modules.tai-xe.fields.other')}
              value={form.other}
              onChangeText={set('other')}
              placeholder={t('modules.tai-xe.fields.placeholder')}
              unit={t('modules.tai-xe.fields.dong')}
            />
          </GlassCard>
          <Pressable testID="tai-xe-edit-apps" accessibilityRole="button" onPress={onOpenVehicle} style={[styles.row, { minHeight: theme.size.touchMin }]}>
            <Text style={[theme.type.compactTitle, { color: theme.colors.link }]}>{t('modules.tai-xe.fields.editApps')}</Text>
          </Pressable>
        </View>

        {ready ? <Deductions entry={entry} result={result} rows={rows} /> : null}

        <View style={{ paddingHorizontal: theme.space.screenX, gap: theme.space.sm }}>
          <GlassCard testID="tai-xe-chart-card">
            <ProfitChart chart={chart} day={day} onPressDay={onChangeDay} />
          </GlassCard>
          <Totals week={totals.week} month={totals.month} monthLabel={`${day.slice(5, 7)}/${day.slice(0, 4)}`} />
        </View>
      </ScrollView>

      {ready ? (
        <ResultPanel
          testID="tai-xe-result"
          label={
            result.profit < 0
              ? isToday
                ? t('modules.tai-xe.result.lossToday')
                : t('modules.tai-xe.result.loss', { date })
              : isToday
                ? t('modules.tai-xe.result.labelToday')
                : t('modules.tai-xe.result.label', { date })
          }
          value={profitText(result.profit)}
          tone={result.profit < 0 ? 'negative' : 'default'}
          accent="green"
          summary={
            chart.average !== null ? (
              <Text testID="tai-xe-average" style={[theme.type.resultLabel, { color: theme.colors.onPrimaryMuted }]}>
                {t('modules.tai-xe.result.average', { amount: profitText(chart.average) })}
              </Text>
            ) : undefined
          }
          details={<Tiles result={result} />}
          actions={
            <>
              <Button
                testID="tai-xe-save"
                variant="accent"
                label={t(isSaved ? 'modules.tai-xe.result.saved' : 'modules.tai-xe.result.save')}
                disabled={isSaved}
                onPress={save}
                style={styles.grow}
              />
              <Button
                testID="tai-xe-share"
                variant="outlineOnPrimary"
                label={t('modules.tai-xe.result.share')}
                onPress={() => router.push({ pathname: '/share', params: toShareParams(shareContent(result, isToday ? t('modules.tai-xe.today', { date }) : date)) })}
                style={styles.shareButton}
              />
            </>
          }
        />
      ) : (
        <ResultPanel testID="tai-xe-result" accent="green" label={t('modules.tai-xe.result.labelToday')} message={t('modules.tai-xe.result.need')} />
      )}
    </KeyboardAvoidingView>
  );
}

function shareContent(result: DriverDay, context: string): ShareContent {
  const lines: ShareContent['lines'][number][] = [
    { key: 'revenue', label: t('modules.tai-xe.share.revenue'), value: formatMoney(result.revenue) },
    { key: 'commission', label: t('modules.tai-xe.deductions.commissionSingle'), value: formatSignedMoney(-result.commission) },
  ];
  if (result.fuel > 0) lines.push({ key: 'fuel', label: t('modules.tai-xe.deductions.fuel'), value: formatSignedMoney(-result.fuel) });
  if (result.depreciation > 0) lines.push({ key: 'depreciation', label: t('modules.tai-xe.deductions.depreciation'), value: formatSignedMoney(-result.depreciation) });
  if (result.otherCosts > 0) lines.push({ key: 'other', label: t('modules.tai-xe.share.other'), value: formatSignedMoney(-result.otherCosts) });
  if (result.profitPerHour !== null) lines.push({ key: 'perHour', label: t('modules.tai-xe.share.perHour'), value: profitText(result.profitPerHour) });
  if (result.profitPerKm !== null) lines.push({ key: 'perKm', label: t('modules.tai-xe.share.perKm'), value: profitText(result.profitPerKm) });
  return {
    moduleId: MODULE_ID,
    title: t('modules.tai-xe.title'),
    context,
    headline: { label: t(result.profit < 0 ? 'modules.tai-xe.result.lossToday' : 'modules.tai-xe.result.labelToday'), value: profitText(result.profit), loss: result.profit < 0 },
    lines,
  };
}

function Line({ testID, label, caption, amount }: { testID: string; label: string; caption?: string; amount: number }) {
  const theme = useTheme();
  return (
    <View style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.md }]}>
      <View style={styles.grow}>
        <Text style={[theme.type.body, { color: theme.colors.text }]}>{label}</Text>
        {caption ? <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{caption}</Text> : null}
      </View>
      <Text testID={testID} style={[theme.type.rowValue, { color: theme.colors.text }]}>
        {formatSignedMoney(-amount)}
      </Text>
    </View>
  );
}

function Deductions({ entry, result, rows }: { entry: DayEntry; result: DriverDay; rows: readonly Row[] }) {
  const theme = useTheme();
  const single = rows.length === 1;
  return (
    <View style={{ paddingHorizontal: theme.space.screenX, gap: theme.space.sm }}>
      <GroupLabel>{t('modules.tai-xe.deductions.group')}</GroupLabel>
      <GlassCard separated testID="tai-xe-deductions">
        {entry.apps.map((app) => (
          <Line
            key={app.app}
            testID={`tai-xe-commission-${app.app}`}
            label={single ? t('modules.tai-xe.deductions.commissionSingle') : t('modules.tai-xe.deductions.commissionApp', { name: app.name })}
            caption={t('modules.tai-xe.deductions.commissionCaption', { rate: formatPercent(app.commissionRate) })}
            amount={commissionOf(app.revenue, app.commissionRate)}
          />
        ))}
        {entry.km !== null ? (
          <>
            <Line
              testID="tai-xe-fuel"
              label={t('modules.tai-xe.deductions.fuel')}
              caption={t('modules.tai-xe.deductions.fuelCaption', { liters: formatDecimal(entry.vehicle.litersPer100Km) })}
              amount={result.fuel}
            />
            <Line
              testID="tai-xe-depreciation"
              label={t('modules.tai-xe.deductions.depreciation')}
              caption={t('modules.tai-xe.deductions.depreciationCaption', { amount: formatMoney(entry.vehicle.costPerKm) })}
              amount={result.depreciation}
            />
          </>
        ) : null}
      </GlassCard>
      {entry.km === null ? (
        <LiquidGlassView variant="card" contentStyle={{ paddingHorizontal: theme.space.cardX, paddingVertical: theme.space.sm + 2 }}>
          <Text testID="tai-xe-no-km" style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
            {t('modules.tai-xe.deductions.noKm')}
          </Text>
        </LiquidGlassView>
      ) : null}
    </View>
  );
}

function Tiles({ result }: { result: DriverDay }) {
  const theme = useTheme();
  const tile = (testID: string, label: string, value: number) => (
    <View
      testID={testID}
      style={[
        styles.grow,
        {
          paddingVertical: theme.space.sm + 2,
          paddingHorizontal: theme.space.md + 2,
          borderRadius: theme.radius.tile,
          backgroundColor: theme.glass.onPrimaryFill,
          borderWidth: theme.liquidGlass.rimWidth,
          borderTopColor: theme.liquidGlass.rimColor,
          borderLeftColor: theme.glass.onPrimaryBorderColor,
          borderRightColor: theme.glass.onPrimaryBorderColor,
          borderBottomColor: theme.glass.onPrimaryBorderColor,
          gap: theme.space.xxs,
        },
      ]}
    >
      <Text style={[theme.type.resultLabel, { color: theme.colors.onPrimaryMuted }]}>{label}</Text>
      <Text testID={`${testID}-value`} style={[theme.type.screenTitle, styles.number, { color: theme.colors.onPrimary }]}>
        {profitText(value)}
      </Text>
    </View>
  );
  if (result.profitPerHour === null && result.profitPerKm === null) return null;
  return (
    <View style={[styles.row, { gap: theme.space.sm }]}>
      {result.profitPerHour !== null ? tile('tai-xe-per-hour', t('modules.tai-xe.result.perHour'), result.profitPerHour) : null}
      {result.profitPerKm !== null ? tile('tai-xe-per-km', t('modules.tai-xe.result.perKm'), result.profitPerKm) : null}
    </View>
  );
}

const CHART_HEIGHT = 88;
const MIN_BAR = 4;

function ProfitChart({ chart, day, onPressDay }: { chart: Chart; day: string; onPressDay: (day: string) => void }) {
  const theme = useTheme();
  const top = Math.max(0, chart.average ?? 0, ...chart.days.map((item) => item.profit ?? 0));
  const heightOf = (value: number) => (top === 0 ? MIN_BAR : Math.max(MIN_BAR, Math.round((Math.max(0, value) / top) * CHART_HEIGHT)));
  const gap = theme.space.md - 2;
  const label =
    chart.average === null ? t('modules.tai-xe.chart.labelEmpty') : t('modules.tai-xe.chart.label', { average: profitText(chart.average) });
  return (
    <View testID="tai-xe-chart" accessibilityLabel={label} style={{ paddingTop: theme.space.md, paddingBottom: theme.space.sm + 2, gap: theme.space.xs + 2 }}>
      <View style={[styles.row, styles.bottom, { height: CHART_HEIGHT, gap }]}>
        {chart.days.map((item) => {
          const weekday = t(`modules.tai-xe.weekdayNames.${weekdayKey(item.key)}`);
          const date = dayLabel(item.key);
          const a11y =
            item.profit === null
              ? t('modules.tai-xe.chart.barEmpty', { weekday, date })
              : item.profit < 0
                ? t('modules.tai-xe.chart.barLoss', { weekday, date, amount: formatMoney(-item.profit) })
                : t('modules.tai-xe.chart.bar', { weekday, date, amount: formatMoney(item.profit) });
          const current = item.key === day;
          return (
            <Pressable
              key={item.key}
              testID={`tai-xe-bar-${item.key}`}
              accessibilityRole="button"
              accessibilityLabel={a11y}
              accessibilityState={{ selected: current }}
              onPress={() => onPressDay(item.key)}
              style={[styles.grow, styles.bottomFill]}
            >
              <View
                style={{
                  height: item.profit === null ? MIN_BAR / 2 : heightOf(item.profit),
                  borderTopLeftRadius: 6,
                  borderTopRightRadius: 6,
                  borderBottomLeftRadius: 2,
                  borderBottomRightRadius: 2,
                  backgroundColor:
                    item.profit === null ? theme.colors.divider : item.profit < 0 ? theme.colors.negative : current ? theme.colors.primary : theme.colors.primaryTint,
                }}
              />
            </Pressable>
          );
        })}
        {chart.average !== null ? (
          <View
            testID="tai-xe-chart-average"
            pointerEvents="none"
            accessible={false}
            style={[styles.averageLine, { bottom: heightOf(chart.average), borderColor: theme.colors.goldDeep }]}
          />
        ) : null}
      </View>
      <View style={[styles.row, { gap }]}>
        {chart.days.map((item) => (
          <Text
            key={item.key}
            style={[
              theme.type.badge,
              styles.grow,
              styles.centerText,
              item.key === day ? { color: theme.colors.text, fontFamily: fontFamilies[700] } : { color: theme.colors.textSecondary, fontFamily: fontFamilies[400] },
            ]}
          >
            {t(`modules.tai-xe.weekdays.${weekdayKey(item.key)}`)}
          </Text>
        ))}
      </View>
      {chart.average !== null ? (
        <View style={[styles.row, { gap: theme.space.xs + 2 }]}>
          <View style={[styles.legendLine, { borderColor: theme.colors.goldDeep }]} />
          <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t('modules.tai-xe.chart.average', { amount: profitText(chart.average) })}</Text>
        </View>
      ) : (
        <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t('modules.tai-xe.chart.empty')}</Text>
      )}
    </View>
  );
}

function Totals({ week, month, monthLabel }: { week: PeriodTotal; month: PeriodTotal; monthLabel: string }) {
  const theme = useTheme();
  const cell = (testID: string, label: string, total: PeriodTotal) => (
    <View testID={testID} style={[styles.grow, { gap: theme.space.xxs }]}>
      <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{label}</Text>
      <Text testID={`${testID}-value`} style={[theme.type.rowValue, { color: theme.colors.text }]}>
        {profitText(total.profit)}
      </Text>
      <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t('modules.tai-xe.totals.days', { count: total.days })}</Text>
    </View>
  );
  return (
    <GlassCard testID="tai-xe-totals">
      <View style={[styles.row, { paddingVertical: theme.space.md, gap: theme.space.md }]}>
        {cell('tai-xe-week', t('modules.tai-xe.totals.week'), week)}
        {cell('tai-xe-month', t('modules.tai-xe.totals.month', { month: monthLabel }), month)}
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  bottom: { alignItems: 'flex-end' },
  bottomFill: { justifyContent: 'flex-end', alignSelf: 'stretch' },
  center: { alignItems: 'center', justifyContent: 'center' },
  centerText: { textAlign: 'center' },
  number: { fontVariant: ['tabular-nums'] },
  shareButton: { width: 110 },
  averageLine: { position: 'absolute', left: 0, right: 0, height: 0, borderTopWidth: 1.5, borderStyle: 'dashed' },
  legendLine: { width: 16, height: 0, borderTopWidth: 1.5, borderStyle: 'dashed' },
});
