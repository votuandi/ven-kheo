// Thiết lập dãy trọ một lần (US-17): giá điện nước, khoản cố định, danh sách phòng, lịch nhắc chốt số.
import { LiquidGlassSegmentedControl as SegmentedControl } from '@/components/liquid-glass-segmented-control';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { GlassCard } from '@/components/glass-card';
import { LiquidGlassSwitch } from '@/components/liquid-glass-switch';
import { GroupLabel } from '@/components/group-label';
import { LiquidGlassView } from '@/components/liquid-glass';
import { ModuleBackdrop } from '@/components/module-backdrop';
import { ModuleMascotBanner } from '@/components/module-mascot';
import { MoneyInputRow } from '@/components/money-input-row';
import { Sheet } from '@/components/sheet';
import { t } from '@/core/i18n';
import { formatMoney, formatMoneyInput, parseMoney } from '@/core/money';
import { paywallHref } from '@/core/paywall';
import { usePreference, useServices } from '@/core/services';
import { useTheme } from '@/theme';

import { readMonths, readSetup, removeRoomMonths } from './ledger';
import { MODULE_ID, MONTHS_KEY, REMINDER_HOUR, REMINDER_ID, REMINDER_MAX_DAY, SETUP_KEY, waterModes, type FixedFee, type Room, type Setup } from './schema';

const newId = (prefix: string, time: number) => `${prefix}-${time.toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
const moneyText = (value: number) => (value === 0 ? '' : formatMoneyInput(String(value)));
/** Chỉ số công tơ, số người, ngày: số nguyên, nhập như ô tiền (`1.338`) nhưng không kèm đơn vị. */
const countText = moneyText;
const parseCount = (text: string) => parseMoney(text) ?? 0;

/** Ngày nhắc hợp lệ 1–28; ngoài khoảng thì `null`. */
export function parseReminderDay(text: string): number | null {
  const day = parseCount(text);
  return day >= 1 && day <= REMINDER_MAX_DAY ? day : null;
}

export function SetupView({ onDone }: { onDone: () => void }) {
  const theme = useTheme();
  const router = useRouter();
  const { preferences, entitlements, paywall, reminders, now } = useServices();
  const setup = readSetup(usePreference(SETUP_KEY));
  const [texts, setTexts] = useState(() => ({
    electricRate: moneyText(setup.electricRate),
    waterRate: moneyText(setup.waterRate),
    reminderDay: String(setup.reminder?.day ?? 1),
  }));
  const [roomSheet, setRoomSheet] = useState<Room | 'new' | null>(null);
  const [feeSheet, setFeeSheet] = useState<FixedFee | 'new' | null>(null);
  const [reminderDenied, setReminderDenied] = useState(false);
  const limit = entitlements.recordLimit(MODULE_ID);

  const save = (change: (prev: Setup) => Setup) => preferences.set(SETUP_KEY, change(readSetup(preferences.get(SETUP_KEY))));

  // Bản miễn phí quản lý tối đa 3 phòng (AC 7): cùng giới hạn của lớp quyền.
  const canAddRoom = () => entitlements.canCreateRecord(MODULE_ID, readSetup(preferences.get(SETUP_KEY)).rooms.length);
  const addRoom = () => {
    if (canAddRoom()) {
      setRoomSheet('new');
      return;
    }
    paywall.hold({ canResume: canAddRoom, resume: () => setRoomSheet('new') });
    router.push(paywallHref('record-limit', MODULE_ID));
  };

  const saveRoom = (room: Room) => {
    save((prev) => ({
      ...prev,
      rooms: prev.rooms.some((item) => item.id === room.id) ? prev.rooms.map((item) => (item.id === room.id ? room : item)) : [...prev.rooms, room],
    }));
    setRoomSheet(null);
  };

  const saveFee = (fee: FixedFee) => {
    save((prev) => ({
      ...prev,
      fixedFees: prev.fixedFees.some((item) => item.id === fee.id) ? prev.fixedFees.map((item) => (item.id === fee.id ? fee : item)) : [...prev.fixedFees, fee],
    }));
    setFeeSheet(null);
  };

  // Nhắc chốt số (AC 6): hệ điều hành giữ lịch, thông báo hiện cả khi app không mở.
  const schedule = async (day: number) => {
    const outcome = await reminders.scheduleMonthly(REMINDER_ID, {
      day,
      hour: REMINDER_HOUR,
      minute: 0,
      title: t('modules.chu-tro.reminder.title'),
      body: t('modules.chu-tro.reminder.body'),
    });
    setReminderDenied(outcome === 'denied');
    save((prev) => ({ ...prev, reminder: outcome === 'scheduled' ? { day, hour: REMINDER_HOUR } : null }));
  };

  const toggleReminder = (on: boolean) => {
    if (on) {
      void schedule(parseReminderDay(texts.reminderDay) ?? 1);
      return;
    }
    setReminderDenied(false);
    save((prev) => ({ ...prev, reminder: null }));
    void reminders.cancel(REMINDER_ID);
  };

  const setReminderDay = (text: string) => {
    setTexts((prev) => ({ ...prev, reminderDay: text }));
    const day = parseReminderDay(text);
    if (day !== null && setup.reminder && day !== setup.reminder.day) void schedule(day);
  };

  const rowStyle = [styles.row, { minHeight: theme.size.touchMin, gap: theme.space.md, paddingVertical: theme.space.xs }];
  const addRow = (label: string, onPress: () => void, testID: string) => (
    <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={[styles.row, { minHeight: theme.size.touchMin, gap: theme.space.sm }]}>
      <Text style={[theme.type.bodyStrong, { color: theme.colors.primary }]}>+</Text>
      <Text style={[theme.type.compactTitle, { color: theme.colors.link }]}>{label}</Text>
    </Pressable>
  );

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.grow, { backgroundColor: theme.colors.freshEnd }]}>
      <ModuleBackdrop variant="canvas" />
      <ScrollView
        testID="chu-tro-setup"
        style={styles.grow}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingHorizontal: theme.space.screenX, paddingTop: theme.space.xs, paddingBottom: theme.space.xxl, gap: theme.space.md }}
      >
        <ModuleMascotBanner
          mascot="both"
          motion="tally"
          mood={setup.rooms.length > 0 ? 'positive' : 'default'}
          title={t('modules.chu-tro.title')}
          subtitle={t('modules.chu-tro.summary')}
        />
        <LiquidGlassView variant="card" contentStyle={{ paddingHorizontal: theme.space.cardX, paddingVertical: theme.space.md, gap: theme.space.xxs }}>
          <Text accessibilityRole="header" style={[theme.type.screenTitle, { color: theme.colors.text }]}>
            {t('modules.chu-tro.setup.title')}
          </Text>
          <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t('modules.chu-tro.setup.intro')}</Text>
        </LiquidGlassView>

        <GroupLabel>{t('modules.chu-tro.setup.rooms')}</GroupLabel>
        <GlassCard separated testID="chu-tro-rooms">
          {setup.rooms.length === 0 ? (
            <Text style={[theme.type.body, { color: theme.colors.textSecondary, paddingVertical: theme.space.md }]}>{t('modules.chu-tro.setup.noRooms')}</Text>
          ) : null}
          {setup.rooms.map((room) => (
            <Pressable key={room.id} testID={`chu-tro-room-${room.id}`} accessibilityRole="button" onPress={() => setRoomSheet(room)} style={rowStyle}>
              <View style={styles.grow}>
                <Text style={[theme.type.body, { color: theme.colors.text }]}>{t('modules.chu-tro.room', { name: room.name })}</Text>
                <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
                  {[t('modules.chu-tro.setup.roomCaption', { rent: formatMoney(room.rent), people: room.people }), room.tenant].filter(Boolean).join(' · ')}
                </Text>
              </View>
            </Pressable>
          ))}
          {addRow(t('modules.chu-tro.setup.addRoom'), addRoom, 'chu-tro-add-room')}
        </GlassCard>
        {limit !== null ? (
          <Text testID="chu-tro-quota" style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
            {t('modules.chu-tro.setup.quota', { limit })}
          </Text>
        ) : null}

        <GroupLabel>{t('modules.chu-tro.setup.prices')}</GroupLabel>
        <GlassCard separated>
          <MoneyInputRow
            testID="chu-tro-electric-rate"
            label={t('modules.chu-tro.setup.electricRate')}
            value={texts.electricRate}
            onChangeText={(text) => {
              setTexts((prev) => ({ ...prev, electricRate: text }));
              save((prev) => ({ ...prev, electricRate: parseMoney(text) ?? 0 }));
            }}
            unit={t('modules.chu-tro.dong')}
          />
          <View style={{ paddingVertical: theme.space.sm, gap: theme.space.xs }}>
            <Text style={[theme.type.body, { color: theme.colors.textTertiary }]}>{t('modules.chu-tro.setup.waterMode')}</Text>
            <LiquidGlassView variant="pill" contentStyle={{ padding: theme.space.xs }}>
              <SegmentedControl
                testID="chu-tro-water-mode"
                accessibilityLabel={t('modules.chu-tro.setup.waterMode')}
                values={[t('modules.chu-tro.setup.waterPerson'), t('modules.chu-tro.setup.waterCubic')]}
                selectedIndex={waterModes.indexOf(setup.waterMode)}
                onChange={(event) => {
                  const mode = waterModes[event.nativeEvent.selectedSegmentIndex];
                  if (mode) save((prev) => ({ ...prev, waterMode: mode }));
                }}
                appearance="light"
                style={{ minHeight: theme.size.touchMin }}
              />
            </LiquidGlassView>
          </View>
          <MoneyInputRow
            testID="chu-tro-water-rate"
            label={t(setup.waterMode === 'cubic' ? 'modules.chu-tro.setup.waterRateCubic' : 'modules.chu-tro.setup.waterRatePerson')}
            value={texts.waterRate}
            onChangeText={(text) => {
              setTexts((prev) => ({ ...prev, waterRate: text }));
              save((prev) => ({ ...prev, waterRate: parseMoney(text) ?? 0 }));
            }}
            unit={t('modules.chu-tro.dong')}
          />
        </GlassCard>

        <GroupLabel>{t('modules.chu-tro.setup.fees')}</GroupLabel>
        <GlassCard separated testID="chu-tro-fees">
          {setup.fixedFees.length === 0 ? (
            <Text style={[theme.type.body, { color: theme.colors.textSecondary, paddingVertical: theme.space.md }]}>{t('modules.chu-tro.setup.noFees')}</Text>
          ) : null}
          {setup.fixedFees.map((fee) => (
            <Pressable key={fee.id} testID={`chu-tro-fee-${fee.id}`} accessibilityRole="button" onPress={() => setFeeSheet(fee)} style={rowStyle}>
              <Text style={[theme.type.body, styles.grow, { color: theme.colors.text }]}>{fee.name}</Text>
              <Text style={[theme.type.rowValue, { color: theme.colors.text }]}>{formatMoney(fee.amount)}</Text>
            </Pressable>
          ))}
          {addRow(t('modules.chu-tro.setup.addFee'), () => setFeeSheet('new'), 'chu-tro-add-fee')}
        </GlassCard>

        <GroupLabel>{t('modules.chu-tro.setup.reminder')}</GroupLabel>
        <GlassCard separated>
          <View style={rowStyle}>
            <Text style={[theme.type.body, styles.grow, { color: theme.colors.text }]}>{t('modules.chu-tro.setup.reminder')}</Text>
            <LiquidGlassSwitch
              testID="chu-tro-reminder"
              accessibilityLabel={t('modules.chu-tro.setup.reminder')}
              value={setup.reminder !== null}
              onValueChange={toggleReminder}
            />
          </View>
          {setup.reminder ? (
            <MoneyInputRow
              testID="chu-tro-reminder-day"
              label={t('modules.chu-tro.setup.reminderDay')}
              caption={t('modules.chu-tro.setup.reminderCaption')}
              value={texts.reminderDay}
              onChangeText={setReminderDay}
            />
          ) : null}
        </GlassCard>
        {reminderDenied ? (
          <Text testID="chu-tro-reminder-denied" style={[theme.type.caption, { color: theme.colors.negative }]}>
            {t('modules.chu-tro.setup.reminderDenied')}
          </Text>
        ) : setup.reminder ? (
          <Text testID="chu-tro-reminder-on" style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
            {t('modules.chu-tro.setup.reminderOn', { day: setup.reminder.day })}
          </Text>
        ) : null}

        <Button testID="chu-tro-setup-done" label={t('modules.chu-tro.setup.done')} disabled={setup.rooms.length === 0} onPress={onDone} />
      </ScrollView>

      <RoomSheet
        room={roomSheet}
        cubic={setup.waterMode === 'cubic'}
        onSave={(fields) => saveRoom({ id: roomSheet !== null && roomSheet !== 'new' ? roomSheet.id : newId('p', now()), ...fields })}
        onRemove={() => {
          const target = roomSheet;
          if (target === null || target === 'new') return;
          // Xóa phòng xóa luôn chỉ số và phiếu các tháng của phòng: hỏi lại bằng hộp thoại của hệ điều hành.
          Alert.alert(t('modules.chu-tro.setup.removeTitle', { name: target.name }), t('modules.chu-tro.setup.removeMessage'), [
            { text: t('modules.chu-tro.setup.removeCancel'), style: 'cancel' },
            {
              text: t('modules.chu-tro.setup.removeConfirm'),
              style: 'destructive',
              onPress: () => {
                save((prev) => ({ ...prev, rooms: prev.rooms.filter((item) => item.id !== target.id) }));
                preferences.set(MONTHS_KEY, removeRoomMonths(readMonths(preferences.get(MONTHS_KEY)), target.id));
                setRoomSheet(null);
              },
            },
          ]);
        }}
        onClose={() => setRoomSheet(null)}
      />
      <FeeSheet
        fee={feeSheet}
        onSave={(fields) => saveFee({ id: feeSheet !== null && feeSheet !== 'new' ? feeSheet.id : newId('f', now()), ...fields })}
        onRemove={() => {
          const target = feeSheet;
          if (target !== null && target !== 'new') save((prev) => ({ ...prev, fixedFees: prev.fixedFees.filter((item) => item.id !== target.id) }));
          setFeeSheet(null);
        }}
        onClose={() => setFeeSheet(null)}
      />
    </KeyboardAvoidingView>
  );
}

function TextField({ label, value, onChangeText, placeholder, testID }: { label: string; value: string; onChangeText: (text: string) => void; placeholder?: string; testID: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.md }]}>
      <Text style={[theme.type.body, { color: theme.colors.textTertiary }]}>{label}</Text>
      <TextInput
        testID={testID}
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.textSecondary}
        selectionColor={theme.colors.primary}
        style={[theme.type.body, styles.grow, styles.right, { color: theme.colors.text, minHeight: theme.size.touchMin }]}
      />
    </View>
  );
}

type RoomFields = Omit<Room, 'id'>;

function RoomSheet({
  room,
  cubic,
  onSave,
  onRemove,
  onClose,
}: {
  room: Room | 'new' | null;
  cubic: boolean;
  onSave: (fields: RoomFields) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const existing = room !== null && room !== 'new' ? room : null;
  return (
    <Sheet
      testID="chu-tro-room-sheet"
      visible={room !== null}
      onClose={onClose}
      title={existing ? t('modules.chu-tro.setup.editRoom', { name: existing.name }) : t('modules.chu-tro.setup.addRoom')}
    >
      {room !== null ? <RoomForm key={existing?.id ?? 'new'} room={existing} cubic={cubic} onSave={onSave} onRemove={existing ? onRemove : null} /> : null}
      <View style={{ height: theme.space.xs }} />
    </Sheet>
  );
}

function RoomForm({ room, cubic, onSave, onRemove }: { room: Room | null; cubic: boolean; onSave: (fields: RoomFields) => void; onRemove: (() => void) | null }) {
  const theme = useTheme();
  const [form, setForm] = useState(() => ({
    name: room?.name ?? '',
    tenant: room?.tenant ?? '',
    rent: moneyText(room?.rent ?? 0),
    people: countText(room?.people ?? 0),
    electric: countText(room?.start.electric ?? 0),
    water: countText(room?.start.water ?? 0),
  }));
  const set = (key: keyof typeof form) => (value: string) => setForm((prev) => ({ ...prev, [key]: value }));
  return (
    <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 520 }} contentContainerStyle={{ gap: theme.space.md }}>
      <GlassCard separated>
        <TextField testID="chu-tro-room-name" label={t('modules.chu-tro.setup.roomName')} value={form.name} onChangeText={set('name')} placeholder={t('modules.chu-tro.setup.roomNamePlaceholder')} />
        <TextField testID="chu-tro-room-tenant" label={t('modules.chu-tro.setup.tenant')} value={form.tenant} onChangeText={set('tenant')} placeholder={t('modules.chu-tro.setup.tenantPlaceholder')} />
        <MoneyInputRow testID="chu-tro-room-rent" label={t('modules.chu-tro.setup.rent')} value={form.rent} onChangeText={set('rent')} unit={t('modules.chu-tro.dong')} />
        <MoneyInputRow testID="chu-tro-room-people" label={t('modules.chu-tro.setup.people')} value={form.people} onChangeText={set('people')} />
        <MoneyInputRow
          testID="chu-tro-room-electric"
          label={t('modules.chu-tro.setup.electricStart')}
          caption={t('modules.chu-tro.setup.startCaption')}
          value={form.electric}
          onChangeText={set('electric')}
        />
        {cubic ? (
          <MoneyInputRow testID="chu-tro-room-water" label={t('modules.chu-tro.setup.waterStart')} value={form.water} onChangeText={set('water')} />
        ) : null}
      </GlassCard>
      <Button
        testID="chu-tro-room-save"
        label={t('modules.chu-tro.setup.save')}
        disabled={form.name.trim() === ''}
        onPress={() =>
          onSave({
            name: form.name.trim(),
            tenant: form.tenant.trim(),
            rent: parseMoney(form.rent) ?? 0,
            people: parseCount(form.people),
            start: { electric: parseCount(form.electric), water: parseCount(form.water) },
          })
        }
      />
      {onRemove ? <Button testID="chu-tro-room-remove" variant="outline" label={t('modules.chu-tro.setup.removeRoom')} onPress={onRemove} /> : null}
    </ScrollView>
  );
}

function FeeSheet({
  fee,
  onSave,
  onRemove,
  onClose,
}: {
  fee: FixedFee | 'new' | null;
  onSave: (fields: Omit<FixedFee, 'id'>) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const existing = fee !== null && fee !== 'new' ? fee : null;
  return (
    <Sheet testID="chu-tro-fee-sheet" visible={fee !== null} onClose={onClose} title={t('modules.chu-tro.setup.addFee')}>
      {fee !== null ? <FeeForm key={existing?.id ?? 'new'} fee={existing} onSave={onSave} onRemove={existing ? onRemove : null} /> : null}
    </Sheet>
  );
}

function FeeForm({ fee, onSave, onRemove }: { fee: FixedFee | null; onSave: (fields: Omit<FixedFee, 'id'>) => void; onRemove: (() => void) | null }) {
  const theme = useTheme();
  const [name, setName] = useState(fee?.name ?? '');
  const [amount, setAmount] = useState(moneyText(fee?.amount ?? 0));
  return (
    <View style={{ gap: theme.space.md }}>
      <GlassCard separated>
        <TextField testID="chu-tro-fee-name" label={t('modules.chu-tro.setup.feeName')} value={name} onChangeText={setName} placeholder={t('modules.chu-tro.setup.feeNamePlaceholder')} />
        <MoneyInputRow testID="chu-tro-fee-amount" label={t('modules.chu-tro.setup.feeAmount')} value={amount} onChangeText={setAmount} unit={t('modules.chu-tro.dong')} />
      </GlassCard>
      <Button
        testID="chu-tro-fee-save"
        label={t('modules.chu-tro.setup.save')}
        disabled={name.trim() === ''}
        onPress={() => onSave({ name: name.trim(), amount: parseMoney(amount) ?? 0 })}
      />
      {onRemove ? <Button testID="chu-tro-fee-remove" variant="outline" label={t('modules.chu-tro.setup.removeFee')} onPress={onRemove} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  right: { textAlign: 'right' },
});
