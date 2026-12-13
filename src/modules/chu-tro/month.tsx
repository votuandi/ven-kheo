// Màn tháng của Chủ trọ (mockup 17): chọn phòng, nhập chỉ số mới, xem phiếu thu, gửi phiếu, đánh dấu đã thu,
// và tổng tháng. Mọi thay đổi lưu ngay vào sổ tháng.
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { GlassCard } from '@/components/glass-card';
import { LiquidGlassSwitch } from '@/components/liquid-glass-switch';
import { GroupLabel } from '@/components/group-label';
import { LiquidGlassView } from '@/components/liquid-glass';
import { ModuleBackdrop } from '@/components/module-backdrop';
import { ModuleMascotBanner } from '@/components/module-mascot';
import { MoneyInputRow } from '@/components/money-input-row';
import { ResultPanel } from '@/components/result-panel';
import { toDocumentParams } from '@/core/document';
import { t, type TranslationKey } from '@/core/i18n';
import { formatMoney, formatMoneyInput, formatNumber, parseMoney } from '@/core/money';
import { usePreference, useServices } from '@/core/services';
import { formatShareDate } from '@/core/share';
import { fontFamilies, useTheme } from '@/theme';

import { freezePricing, metersOf, monthLabel, monthStates, readMonths, readSetup, rentDocument, shiftMonth, summarizeMonth, updateRoomMonth, type RoomState } from './ledger';
import { MONTHS_KEY, SETUP_KEY, type Meter, type RoomMonth, type RoomStatus } from './schema';

const SUMMARY = 'summary';

const readingText = (value: number | null) => (value === null ? '' : formatMoneyInput(String(value)));

export function MonthView({ initialMonth, onOpenSetup }: { initialMonth: string; onOpenSetup: () => void }) {
  const theme = useTheme();
  const { preferences } = useServices();
  const setup = readSetup(usePreference(SETUP_KEY));
  const months = readMonths(usePreference(MONTHS_KEY));
  const [month, setMonth] = useState(initialMonth);
  const [selected, setSelected] = useState<string>(() => setup.rooms[0]?.id ?? SUMMARY);

  const states = monthStates(setup, months, month);
  const summary = summarizeMonth(states);
  const current = states.find((state) => state.room.id === selected) ?? null;

  const change = (roomId: string, update: (prev: RoomMonth) => RoomMonth) =>
    preferences.set(MONTHS_KEY, updateRoomMonth(readMonths(preferences.get(MONTHS_KEY)), month, roomId, update));

  const chevron = (direction: -1 | 1) => (
    <Pressable
      testID={direction < 0 ? 'chu-tro-prev-month' : 'chu-tro-next-month'}
      accessibilityRole="button"
      accessibilityLabel={t(direction < 0 ? 'modules.chu-tro.prevMonth' : 'modules.chu-tro.nextMonth')}
      onPress={() => setMonth((prev) => shiftMonth(prev, direction))}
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

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.grow, { backgroundColor: theme.colors.freshEnd }]}>
      <ModuleBackdrop variant="canvas" />
      <ScrollView
        testID="chu-tro-month"
        style={styles.grow}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingTop: theme.space.xs, paddingBottom: theme.space.xl, gap: theme.space.md }}
      >
        <View style={{ paddingHorizontal: theme.space.screenX, gap: theme.space.md }}>
          <ModuleMascotBanner
            mascot="both"
            motion="tally"
            mood={summary.paidCount > 0 ? 'positive' : 'default'}
            title={t('modules.chu-tro.title')}
            subtitle={t('modules.chu-tro.summary')}
            badge={t('modules.chu-tro.month', { month: monthLabel(month) })}
          />
          <LiquidGlassView variant="card" contentStyle={{ paddingHorizontal: theme.space.sm, paddingVertical: theme.space.sm, gap: theme.space.xs }}>
            <View style={styles.row}>
              {chevron(-1)}
              <View style={styles.grow}>
                <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t('modules.chu-tro.header', { count: setup.rooms.length })}</Text>
                <Text testID="chu-tro-month-title" accessibilityRole="header" style={[theme.type.screenTitle, { color: theme.colors.text }]}>
                  {t('modules.chu-tro.month', { month: monthLabel(month) })}
                </Text>
              </View>
              {chevron(1)}
              <Pressable testID="chu-tro-open-setup" accessibilityRole="button" onPress={onOpenSetup} style={[styles.center, { minHeight: theme.size.touchMin, paddingHorizontal: theme.space.sm }]}>
                <Text style={[theme.type.compactTitle, { color: theme.colors.link }]}>{t('modules.chu-tro.setup.open')}</Text>
              </Pressable>
            </View>
            <Text testID="chu-tro-collected" style={[theme.type.notice, { color: theme.colors.tealText, paddingHorizontal: theme.space.sm, fontFamily: fontFamilies[600] }]}>
              {t('modules.chu-tro.collected', { paid: summary.paidCount, left: summary.unpaidCount })}
            </Text>
          </LiquidGlassView>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          accessibilityLabel={t('modules.chu-tro.roomsLabel')}
          contentContainerStyle={{ paddingHorizontal: theme.space.screenX, gap: theme.space.sm }}
        >
          <Tile id="summary" title={t('modules.chu-tro.overview.tab')} selected={selected === SUMMARY} onPress={() => setSelected(SUMMARY)} />
          {states.map((state) => (
            <Tile
              key={state.room.id}
              id={state.room.id}
              title={state.room.name}
              status={state.status}
              selected={selected === state.room.id}
              onPress={() => setSelected(state.room.id)}
            />
          ))}
        </ScrollView>

        <View style={{ paddingHorizontal: theme.space.screenX, gap: theme.space.md }}>
          {current ? (
            <RoomEditor key={`${month}:${current.room.id}`} state={current} onChange={(update) => change(current.room.id, update)} />
          ) : (
            <MonthSummaryView states={states} month={month} onOpenRoom={setSelected} />
          )}
        </View>
      </ScrollView>
      {current ? <RoomResult state={current} month={month} onChange={(update) => change(current.room.id, update)} /> : null}
    </KeyboardAvoidingView>
  );
}

const STATUS_COLOR: Record<RoomStatus, 'textSecondary' | 'tealText' | 'goldText' | 'negative'> = {
  pending: 'goldText',
  entered: 'textSecondary',
  sent: 'textSecondary',
  paid: 'tealText',
  skipped: 'textSecondary',
  error: 'negative',
};

function Tile({ id, title, status, selected, onPress }: { id: string; title: string; status?: RoomStatus; selected: boolean; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      testID={`chu-tro-tile-${id}`}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      android_ripple={{ color: theme.colors.primaryTint }}
      style={[
        styles.center,
        {
          minWidth: 76,
          minHeight: theme.size.rowMinHeight + theme.space.sm,
          paddingHorizontal: theme.space.md,
          paddingVertical: theme.space.sm,
          borderRadius: theme.radius.button,
          gap: theme.space.xxs,
        },
        selected
          ? {
              backgroundColor: theme.colors.primary,
              borderWidth: theme.liquidGlass.rimWidth,
              borderTopColor: theme.liquidGlass.pillSelectedTopBorder,
              borderLeftColor: theme.liquidGlass.pillSelectedBorder,
              borderRightColor: theme.liquidGlass.pillSelectedBorder,
              borderBottomColor: theme.liquidGlass.pillSelectedBottomBorder,
              boxShadow: theme.liquidGlass.pillSelectedShadow,
            }
          : {
              backgroundColor: theme.liquidGlass.pillFill,
              borderWidth: theme.liquidGlass.rimWidth,
              borderTopColor: theme.liquidGlass.rimColor,
              borderLeftColor: theme.liquidGlass.sideRimColor,
              borderRightColor: theme.liquidGlass.sideRimColor,
              borderBottomColor: theme.liquidGlass.bottomRimColor,
              boxShadow: theme.liquidGlass.pillShadow,
            },
      ]}
    >
      <Text style={[theme.type.rowValue, { color: selected ? theme.colors.onPrimary : theme.colors.text }]}>{title}</Text>
      {status ? (
        <Text testID={`chu-tro-tile-${id}-status`} style={[theme.type.badge, { color: selected ? theme.colors.onPrimary : theme.colors[STATUS_COLOR[status]] }]}>
          {t(`modules.chu-tro.status.${status}`)}
        </Text>
      ) : null}
    </Pressable>
  );
}

function Row({ label, caption, value, testID }: { label: string; caption?: string; value: string; testID?: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.md }]}>
      <View style={styles.grow}>
        <Text style={[theme.type.body, { color: theme.colors.text }]}>{label}</Text>
        {caption ? <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{caption}</Text> : null}
      </View>
      <Text testID={testID} style={[theme.type.rowValue, { color: theme.colors.text }]}>
        {value}
      </Text>
    </View>
  );
}

const METER_KEYS: Record<Meter, { old: TranslationKey; new: TranslationKey; restart: TranslationKey; unit: TranslationKey; error: TranslationKey }> = {
  electric: {
    old: 'modules.chu-tro.readings.electricOld',
    new: 'modules.chu-tro.readings.electricNew',
    restart: 'modules.chu-tro.readings.restartElectric',
    unit: 'modules.chu-tro.readings.kwh',
    error: 'modules.chu-tro.error.electric',
  },
  water: {
    old: 'modules.chu-tro.readings.waterOld',
    new: 'modules.chu-tro.readings.waterNew',
    restart: 'modules.chu-tro.readings.restartWater',
    unit: 'modules.chu-tro.readings.m3',
    error: 'modules.chu-tro.error.water',
  },
};

function RoomEditor({ state, onChange }: { state: RoomState; onChange: (update: (prev: RoomMonth) => RoomMonth) => void }) {
  const theme = useTheme();
  const { entry, room, bill } = state;
  const [texts, setTexts] = useState(() => ({
    electric: readingText(entry.reading.electric),
    water: readingText(entry.reading.water),
    restartElectric: readingText(entry.restart.electric),
    restartWater: readingText(entry.restart.water),
  }));
  const meterList = metersOf(state.pricing);

  const setReading = (meter: Meter, text: string) => {
    setTexts((prev) => ({ ...prev, [meter]: text }));
    onChange((prev) => ({ ...prev, reading: { ...prev.reading, [meter]: parseMoney(text) } }));
  };
  const setRestart = (meter: Meter, text: string | null) => {
    const key = meter === 'electric' ? 'restartElectric' : 'restartWater';
    setTexts((prev) => ({ ...prev, [key]: text ?? '' }));
    onChange((prev) => ({ ...prev, restart: { ...prev.restart, [meter]: text === null ? null : (parseMoney(text) ?? 0) } }));
  };

  const decreased = bill?.status === 'meterDecreased' ? bill.meter : null;
  const used = (meter: Meter) => {
    if (bill?.status !== 'ok') return null;
    return meter === 'electric' ? bill.electricUsed : bill.waterUsed;
  };

  return (
    <>
      <GroupLabel>{t('modules.chu-tro.readings.label', { name: room.name })}</GroupLabel>
      {meterList.map((meter) => {
        const keys = METER_KEYS[meter];
        const restarted = entry.restart[meter] !== null;
        const amount = used(meter);
        return (
          <GlassCard key={meter} separated testID={`chu-tro-${meter}`}>
            {restarted ? (
              <MoneyInputRow
                testID={`chu-tro-${meter}-restart`}
                label={t(keys.restart)}
                value={meter === 'electric' ? texts.restartElectric : texts.restartWater}
                onChangeText={(text) => setRestart(meter, text)}
              />
            ) : (
              <Row label={t(keys.old)} value={formatNumber(state.old[meter])} testID={`chu-tro-${meter}-old`} />
            )}
            <MoneyInputRow
              testID={`chu-tro-${meter}-new`}
              emphasis="primary"
              label={t(keys.new)}
              value={texts[meter]}
              onChangeText={(text) => setReading(meter, text)}
              placeholder={formatNumber(state.old[meter])}
            />
            {amount !== null ? <Row label={t('modules.chu-tro.readings.used')} value={t(keys.unit, { value: formatNumber(amount) })} testID={`chu-tro-${meter}-used`} /> : null}
            {decreased === meter ? (
              <View testID={`chu-tro-${meter}-error`} accessibilityLiveRegion="polite" style={{ paddingVertical: theme.space.sm, gap: theme.space.sm }}>
                <Text style={[theme.type.body, { color: theme.colors.negative }]}>{t(keys.error, { old: formatNumber(state.old[meter]) })}</Text>
                <View style={[styles.row, { gap: theme.space.sm }]}>
                  <Button testID={`chu-tro-${meter}-replaced`} label={t('modules.chu-tro.error.replaced')} onPress={() => setRestart(meter, '0')} style={styles.grow} />
                  <Button testID={`chu-tro-${meter}-retype`} variant="outline" label={t('modules.chu-tro.error.retype')} onPress={() => setReading(meter, '')} style={styles.grow} />
                </View>
              </View>
            ) : null}
            {restarted ? (
              <Pressable testID={`chu-tro-${meter}-undo-restart`} accessibilityRole="button" onPress={() => setRestart(meter, null)} style={[styles.row, { minHeight: theme.size.touchMin }]}>
                <Text style={[theme.type.compactTitle, { color: theme.colors.link }]}>{t('modules.chu-tro.readings.undoRestart')}</Text>
              </Pressable>
            ) : null}
          </GlassCard>
        );
      })}

      <GlassCard>
        <View style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.md }]}>
          <View style={styles.grow}>
            <Text style={[theme.type.body, { color: theme.colors.text }]}>{t('modules.chu-tro.skip')}</Text>
            <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t('modules.chu-tro.skipCaption')}</Text>
          </View>
          <LiquidGlassSwitch
            testID="chu-tro-skip"
            accessibilityLabel={t('modules.chu-tro.skip')}
            value={entry.skipped}
            onValueChange={(skipped) => onChange((prev) => ({ ...prev, skipped }))}
          />
        </View>
      </GlassCard>

      {bill?.status === 'ok' ? (
        <>
          <GroupLabel>{t('modules.chu-tro.bill.label')}</GroupLabel>
          <GlassCard separated testID="chu-tro-bill">
            <Row label={t('modules.chu-tro.bill.rent')} value={formatMoney(bill.rent)} testID="chu-tro-bill-rent" />
            <Row
              label={t('modules.chu-tro.bill.electric')}
              caption={t('modules.chu-tro.bill.electricCaption', { used: formatNumber(bill.electricUsed), rate: formatMoney(state.pricing.electricRate) })}
              value={formatMoney(bill.electric)}
              testID="chu-tro-bill-electric"
            />
            <Row
              label={t('modules.chu-tro.bill.water')}
              caption={
                bill.waterUsed === null
                  ? t('modules.chu-tro.bill.waterPeople', { people: state.pricing.people, rate: formatMoney(state.pricing.waterRate) })
                  : t('modules.chu-tro.bill.waterCubic', { used: formatNumber(bill.waterUsed), rate: formatMoney(state.pricing.waterRate) })
              }
              value={formatMoney(bill.water)}
              testID="chu-tro-bill-water"
            />
            {state.pricing.fixedFees.map((fee) => (
              <Row key={fee.id} label={fee.name || t('modules.chu-tro.bill.fixed')} value={formatMoney(fee.amount)} testID={`chu-tro-bill-fee-${fee.id}`} />
            ))}
          </GlassCard>
        </>
      ) : null}
    </>
  );
}

function RoomResult({ state, month, onChange }: { state: RoomState; month: string; onChange: (update: (prev: RoomMonth) => RoomMonth) => void }) {
  const router = useRouter();
  const { now } = useServices();
  const { bill, room, entry, status } = state;
  const label = t('modules.chu-tro.result.label', { name: room.name });

  if (status === 'skipped' || bill?.status !== 'ok') {
    const message =
      status === 'skipped'
        ? t('modules.chu-tro.result.skipped', { name: room.name })
        : t(status === 'error' ? 'modules.chu-tro.result.fixReading' : 'modules.chu-tro.result.needReading');
    return <ResultPanel testID="chu-tro-result" label={label} message={message} />;
  }

  // Gửi phiếu PDF có VietQR qua bảng chia sẻ (US-15); phòng chưa gửi thì chuyển sang đã gửi.
  const send = () => {
    const doc = rentDocument(state, month, now());
    if (!doc) return;
    // Gửi phiếu thì chốt giá: sửa thiết lập về sau không đổi phiếu đã gửi.
    onChange((prev) => freezePricing(prev.sentAt === null ? { ...prev, sentAt: now() } : prev, state.pricing));
    router.push({ pathname: '/document', params: toDocumentParams(doc) });
  };
  const togglePaid = () => onChange((prev) => freezePricing({ ...prev, paidAt: prev.paidAt === null ? now() : null }, state.pricing));

  return (
    <ResultPanel
      testID="chu-tro-result"
      label={label}
      value={formatMoney(bill.total)}
      summary={<ResultNote text={entry.paidAt !== null ? t('modules.chu-tro.result.paidOn', { date: formatShareDate(entry.paidAt) }) : t('modules.chu-tro.result.qrHint')} />}
      actions={
        <>
          <Button testID="chu-tro-send" variant="accent" label={t('modules.chu-tro.result.send')} onPress={send} style={styles.grow} />
          <Button
            testID="chu-tro-paid"
            variant="outlineOnPrimary"
            label={t(entry.paidAt === null ? 'modules.chu-tro.result.paid' : 'modules.chu-tro.result.undoPaid')}
            onPress={togglePaid}
            style={{ width: 110 }}
          />
        </>
      }
    />
  );
}

function ResultNote({ text }: { text: string }) {
  const theme = useTheme();
  return (
    <Text testID="chu-tro-result-note" style={[theme.type.caption, { color: theme.colors.onPrimaryMuted }]}>
      {text}
    </Text>
  );
}

/** Tổng tháng (AC 5): số phòng và tổng tiền đã thu, chưa thu; từng phòng kèm trạng thái. */
function MonthSummaryView({ states, month, onOpenRoom }: { states: readonly RoomState[]; month: string; onOpenRoom: (id: string) => void }) {
  const theme = useTheme();
  const summary = summarizeMonth(states);
  const skipped = states.filter((state) => state.status === 'skipped').length;
  const group = (label: string, count: number, total: number, testID: string) => (
    <View testID={testID} style={[styles.grow, { gap: theme.space.xxs }]}>
      <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{label}</Text>
      <Text testID={`${testID}-total`} style={[theme.type.screenTitle, { color: theme.colors.text }]} adjustsFontSizeToFit numberOfLines={1}>
        {formatMoney(total)}
      </Text>
      <Text testID={`${testID}-count`} style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
        {t('modules.chu-tro.overview.rooms', { count })}
      </Text>
    </View>
  );
  return (
    <>
      <GroupLabel>{t('modules.chu-tro.overview.label', { month: monthLabel(month) })}</GroupLabel>
      <GlassCard testID="chu-tro-summary">
        <View style={[styles.row, { paddingVertical: theme.space.md, gap: theme.space.md }]}>
          {group(t('modules.chu-tro.overview.paid'), summary.paidCount, summary.paidTotal, 'chu-tro-summary-paid')}
          {group(t('modules.chu-tro.overview.unpaid'), summary.unpaidCount, summary.unpaidTotal, 'chu-tro-summary-unpaid')}
        </View>
      </GlassCard>
      {summary.notEntered > 0 ? (
        <LiquidGlassView variant="card" radius={theme.radius.button}>
          <View style={{ backgroundColor: theme.colors.goldTint, paddingHorizontal: theme.space.cardX, paddingVertical: theme.space.sm }}>
            <Text testID="chu-tro-summary-not-entered" style={[theme.type.caption, { color: theme.colors.goldText }]}>
              {t('modules.chu-tro.overview.notEntered', { count: summary.notEntered })}
            </Text>
          </View>
        </LiquidGlassView>
      ) : null}
      {skipped > 0 ? (
        <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t('modules.chu-tro.overview.skipped', { count: skipped })}</Text>
      ) : null}
      <GroupLabel>{t('modules.chu-tro.overview.list')}</GroupLabel>
      <GlassCard separated>
        {states.map((state) => (
          <Pressable
            key={state.room.id}
            testID={`chu-tro-summary-room-${state.room.id}`}
            accessibilityRole="button"
            onPress={() => onOpenRoom(state.room.id)}
            style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.md }]}
          >
            <View style={styles.grow}>
              <Text style={[theme.type.body, { color: theme.colors.text }]}>{t('modules.chu-tro.room', { name: state.room.name })}</Text>
              <Text style={[theme.type.caption, { color: theme.colors[STATUS_COLOR[state.status]] }]}>{t(`modules.chu-tro.status.${state.status}`)}</Text>
            </View>
            <Text style={[theme.type.rowValue, { color: theme.colors.text }]}>{state.bill?.status === 'ok' ? formatMoney(state.bill.total) : ''}</Text>
          </Pressable>
        ))}
      </GlassCard>
    </>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
});
