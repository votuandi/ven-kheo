// Các tấm trượt của Sổ nợ (US-26): ghi nợ/trả kèm hẹn lịch nhắc, soạn lời nhắc nợ, và đặt/đổi lịch nhắc từng khoản nợ.
import { useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { FilterChip } from '@/components/filter-chip';
import { GlassCard } from '@/components/glass-card';
import { LiquidGlassSwitch } from '@/components/liquid-glass-switch';
import { MoneyInputRow } from '@/components/money-input-row';
import { Sheet } from '@/components/sheet';
import { t, type TranslationKey } from '@/core/i18n';
import { formatMoney, parseMoney } from '@/core/money';
import { useTheme } from '@/theme';

import { dateText, defaultReminderAt, parseDateText, parseDateTimeText, timeText } from './ledger';
import type { Direction, Entry, EntryKind, Person } from './schema';

export type EntryRequest = { kind: EntryKind; name: string };
export type EntryForm = { kind: EntryKind; name: string; amount: number; note: string; at: number; reminderAt?: number };

function TextField({
  label,
  value,
  onChangeText,
  placeholder,
  onFocus,
  testID,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  onFocus?: () => void;
  testID: string;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.md }]}>
      <Text style={[theme.type.body, { color: theme.colors.textTertiary }]}>{label}</Text>
      <TextInput
        testID={testID}
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        onFocus={onFocus}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.textSecondary}
        selectionColor={theme.colors.primary}
        style={[theme.type.body, styles.grow, styles.right, { color: theme.colors.text, minHeight: theme.size.touchMin }]}
      />
    </View>
  );
}

/**
 * Ghi nợ hay ghi trả. `suggestions`: tên người trong cùng chiều để chạm chọn nhanh tại quầy.
 * Khi ghi nợ có thể bật hẹn lịch thông báo nhắc đòi nợ / nhắc trả nợ ngay trong form.
 */
export function EntrySheet({
  request,
  direction,
  suggestions,
  now,
  onSubmit,
  onClose,
}: {
  request: EntryRequest | null;
  direction: Direction;
  suggestions: readonly string[];
  now: number;
  onSubmit: (form: EntryForm) => TranslationKey | null;
  onClose: () => void;
}) {
  const title = request?.kind === 'payment' ? t('modules.so-no.entry.paymentTitle') : t('modules.so-no.entry.debtTitle');
  return (
    <Sheet testID="so-no-entry-sheet" visible={request !== null} onClose={onClose} title={title}>
      {request ? (
        <EntryFields
          key={`${request.kind}-${request.name}-${direction}`}
          request={request}
          direction={direction}
          suggestions={suggestions}
          now={now}
          onSubmit={onSubmit}
        />
      ) : null}
    </Sheet>
  );
}

function EntryFields({
  request,
  direction,
  suggestions,
  now,
  onSubmit,
}: {
  request: EntryRequest;
  direction: Direction;
  suggestions: readonly string[];
  now: number;
  onSubmit: (form: EntryForm) => TranslationKey | null;
}) {
  const theme = useTheme();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [name, setName] = useState(request.name);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(() => dateText(now));
  const [remindOn, setRemindOn] = useState(false);
  const initialReminder = defaultReminderAt(now, 1, 9, 0);
  const [remindDate, setRemindDate] = useState(() => dateText(initialReminder));
  const [remindTime, setRemindTime] = useState(() => timeText(initialReminder));
  const [error, setError] = useState<TranslationKey | null>(null);
  const value = parseMoney(amount) ?? 0;

  const scrollToBottom = () => {
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 140);
  };

  const applyDatePreset = (daysAhead: number) => {
    setRemindDate(dateText(defaultReminderAt(now, daysAhead, 9, 0)));
  };

  const submit = () => {
    const at = parseDateText(date, now);
    if (at === null) {
      setError('modules.so-no.entry.badDate');
      return;
    }
    let reminderAt: number | undefined;
    if (request.kind === 'debt' && remindOn) {
      const parsed = parseDateTimeText(remindDate, remindTime, now);
      if (parsed === null) {
        setError('modules.so-no.schedule.badDateTime');
        return;
      }
      if (parsed <= now) {
        setError('modules.so-no.schedule.pastTime');
        return;
      }
      reminderAt = parsed;
    }
    setError(onSubmit({ kind: request.kind, name: name.trim(), amount: value, note: note.trim(), at, reminderAt }));
  };

  const toggleLabel = direction === 'iOwe' ? t('modules.so-no.schedule.togglePay') : t('modules.so-no.schedule.toggleCollect');

  return (
    <ScrollView
      ref={scrollRef}
      keyboardShouldPersistTaps="handled"
      style={styles.sheetScroll}
      contentContainerStyle={{ gap: theme.space.md, paddingBottom: theme.space.sm }}
    >
      {suggestions.length > 0 ? (
        <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: theme.space.sm, paddingVertical: theme.space.xs }}>
          {suggestions.map((item, index) => (
            <FilterChip key={item} testID={`so-no-suggest-${index}`} accent="green" label={item} selected={item === name.trim()} onPress={() => setName(item)} />
          ))}
        </ScrollView>
      ) : null}
      <GlassCard separated>
        <TextField testID="so-no-entry-name" label={t('modules.so-no.entry.name')} value={name} onChangeText={setName} placeholder={t('modules.so-no.entry.namePlaceholder')} />
        <MoneyInputRow testID="so-no-entry-amount" emphasis="primary" label={t('modules.so-no.entry.amount')} value={amount} onChangeText={setAmount} unit={t('modules.so-no.dong')} />
        <TextField testID="so-no-entry-note" label={t('modules.so-no.entry.note')} value={note} onChangeText={setNote} placeholder={t('modules.so-no.entry.notePlaceholder')} />
        <TextField testID="so-no-entry-date" label={t('modules.so-no.entry.date')} value={date} onChangeText={setDate} placeholder={t('modules.so-no.entry.datePlaceholder')} />
      </GlassCard>

      {request.kind === 'debt' ? (
        <GlassCard separated>
          <View style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.md }]}>
            <Text style={[theme.type.body, styles.grow, { color: theme.colors.text }]}>{toggleLabel}</Text>
            <LiquidGlassSwitch
              testID="so-no-entry-remind-toggle"
              accessibilityLabel={toggleLabel}
              value={remindOn}
              onValueChange={(next) => {
                setRemindOn(next);
                if (next) scrollToBottom();
              }}
            />
          </View>
          {remindOn ? (
            <View style={{ paddingVertical: theme.space.sm, gap: theme.space.sm }}>
              <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: theme.space.xs, paddingVertical: theme.space.xs }}>
                <FilterChip testID="so-no-entry-preset-1d" accent="green" label={t('modules.so-no.schedule.presetTomorrow')} selected={remindDate === dateText(defaultReminderAt(now, 1, 9, 0))} onPress={() => applyDatePreset(1)} />
                <FilterChip testID="so-no-entry-preset-3d" accent="green" label={t('modules.so-no.schedule.preset3Days')} selected={remindDate === dateText(defaultReminderAt(now, 3, 9, 0))} onPress={() => applyDatePreset(3)} />
                <FilterChip testID="so-no-entry-preset-7d" accent="green" label={t('modules.so-no.schedule.preset7Days')} selected={remindDate === dateText(defaultReminderAt(now, 7, 9, 0))} onPress={() => applyDatePreset(7)} />
                <FilterChip testID="so-no-entry-preset-morning" accent="gold" label={t('modules.so-no.schedule.presetMorning')} selected={remindTime === '09:00'} onPress={() => setRemindTime('09:00')} />
                <FilterChip testID="so-no-entry-preset-evening" accent="gold" label={t('modules.so-no.schedule.presetEvening')} selected={remindTime === '18:00'} onPress={() => setRemindTime('18:00')} />
              </ScrollView>
              <TextField
                testID="so-no-entry-remind-date"
                label={t('modules.so-no.schedule.date')}
                value={remindDate}
                onChangeText={setRemindDate}
                onFocus={scrollToBottom}
                placeholder={t('modules.so-no.entry.datePlaceholder')}
              />
              <TextField
                testID="so-no-entry-remind-time"
                label={t('modules.so-no.schedule.time')}
                value={remindTime}
                onChangeText={setRemindTime}
                onFocus={scrollToBottom}
                placeholder={t('modules.so-no.schedule.timePlaceholder')}
              />
            </View>
          ) : null}
        </GlassCard>
      ) : null}

      {error ? (
        <Text testID="so-no-entry-error" accessibilityLiveRegion="polite" style={[theme.type.notice, { color: theme.colors.negative }]}>
          {t(error)}
        </Text>
      ) : null}
      <Button testID="so-no-entry-save" tone="green" label={t('modules.so-no.entry.save')} disabled={name.trim() === '' || value <= 0} onPress={submit} />
    </ScrollView>
  );
}

/** Tấm đặt hoặc đổi lịch nhắc thông báo cho một khoản nợ cụ thể (chọn ngày + giờ). */
export function ScheduleReminderSheet({
  target,
  now,
  onSave,
  onCancelReminder,
  onClose,
}: {
  target: { person: Person; entry: Entry } | null;
  now: number;
  onSave: (entry: Entry, reminderAt: number) => void;
  onCancelReminder: (entry: Entry) => void;
  onClose: () => void;
}) {
  const title = target
    ? t(target.person.direction === 'iOwe' ? 'modules.so-no.schedule.sheetTitlePay' : 'modules.so-no.schedule.sheetTitleCollect', {
        name: target.person.name,
      })
    : '';
  return (
    <Sheet testID="so-no-schedule-sheet" visible={target !== null} onClose={onClose} title={title}>
      {target ? (
        <ScheduleReminderFields
          key={`${target.entry.id}-${target.entry.reminderAt ?? 'none'}`}
          entry={target.entry}
          now={now}
          onSave={onSave}
          onCancelReminder={onCancelReminder}
        />
      ) : null}
    </Sheet>
  );
}

function ScheduleReminderFields({
  entry,
  now,
  onSave,
  onCancelReminder,
}: {
  entry: Entry;
  now: number;
  onSave: (entry: Entry, reminderAt: number) => void;
  onCancelReminder: (entry: Entry) => void;
}) {
  const theme = useTheme();
  const baseAt = entry.reminderAt && entry.reminderAt > now ? entry.reminderAt : defaultReminderAt(now, 1, 9, 0);
  const [remindDate, setRemindDate] = useState(() => dateText(baseAt));
  const [remindTime, setRemindTime] = useState(() => timeText(baseAt));
  const [error, setError] = useState<TranslationKey | null>(null);

  const applyDatePreset = (daysAhead: number) => {
    setRemindDate(dateText(defaultReminderAt(now, daysAhead, 9, 0)));
  };

  const handleSave = () => {
    const parsed = parseDateTimeText(remindDate, remindTime, now);
    if (parsed === null) {
      setError('modules.so-no.schedule.badDateTime');
      return;
    }
    if (parsed <= now) {
      setError('modules.so-no.schedule.pastTime');
      return;
    }
    setError(null);
    onSave(entry, parsed);
  };

  return (
    <ScrollView keyboardShouldPersistTaps="handled" style={styles.sheetScroll} contentContainerStyle={{ gap: theme.space.md, paddingBottom: theme.space.sm }}>
      <Text style={[theme.type.bodyStrong, { color: theme.colors.tealText }]}>
        {`${formatMoney(entry.amount)}${entry.note ? ` · ${entry.note}` : ''}`}
      </Text>
      <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: theme.space.xs, paddingVertical: theme.space.xs }}>
        <FilterChip testID="so-no-schedule-preset-1d" accent="green" label={t('modules.so-no.schedule.presetTomorrow')} selected={remindDate === dateText(defaultReminderAt(now, 1, 9, 0))} onPress={() => applyDatePreset(1)} />
        <FilterChip testID="so-no-schedule-preset-3d" accent="green" label={t('modules.so-no.schedule.preset3Days')} selected={remindDate === dateText(defaultReminderAt(now, 3, 9, 0))} onPress={() => applyDatePreset(3)} />
        <FilterChip testID="so-no-schedule-preset-7d" accent="green" label={t('modules.so-no.schedule.preset7Days')} selected={remindDate === dateText(defaultReminderAt(now, 7, 9, 0))} onPress={() => applyDatePreset(7)} />
        <FilterChip testID="so-no-schedule-preset-morning" accent="gold" label={t('modules.so-no.schedule.presetMorning')} selected={remindTime === '09:00'} onPress={() => setRemindTime('09:00')} />
        <FilterChip testID="so-no-schedule-preset-evening" accent="gold" label={t('modules.so-no.schedule.presetEvening')} selected={remindTime === '18:00'} onPress={() => setRemindTime('18:00')} />
      </ScrollView>
      <GlassCard separated>
        <TextField testID="so-no-schedule-date" label={t('modules.so-no.schedule.date')} value={remindDate} onChangeText={setRemindDate} placeholder={t('modules.so-no.entry.datePlaceholder')} />
        <TextField testID="so-no-schedule-time" label={t('modules.so-no.schedule.time')} value={remindTime} onChangeText={setRemindTime} placeholder={t('modules.so-no.schedule.timePlaceholder')} />
      </GlassCard>
      {error ? (
        <Text testID="so-no-schedule-error" accessibilityLiveRegion="polite" style={[theme.type.notice, { color: theme.colors.negative }]}>
          {t(error)}
        </Text>
      ) : null}
      <Button testID="so-no-schedule-save" tone="green" label={t('modules.so-no.schedule.save')} onPress={handleSave} />
      {entry.reminderAt ? (
        <Button testID="so-no-schedule-cancel" variant="outline" label={t('modules.so-no.schedule.cancel')} onPress={() => onCancelReminder(entry)} />
      ) : null}
    </ScrollView>
  );
}

/** Soạn lời nhắc (AC 3): điền sẵn tên và số dư, sửa được, chỉ rời app khi người dùng bấm gửi. */
export function RemindSheet({
  name,
  message,
  onSend,
  onSendWithQr,
  onClose,
}: {
  name: string | null;
  message: string;
  onSend: (text: string) => void;
  onSendWithQr: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet testID="so-no-remind-sheet" visible={name !== null} onClose={onClose} title={t('modules.so-no.remind.title', { name: name ?? '' })}>
      {name !== null ? <RemindFields key={message} message={message} onSend={onSend} onSendWithQr={onSendWithQr} /> : null}
    </Sheet>
  );
}

function RemindFields({ message, onSend, onSendWithQr }: { message: string; onSend: (text: string) => void; onSendWithQr: () => void }) {
  const theme = useTheme();
  const [text, setText] = useState(message);
  return (
    <View style={{ gap: theme.space.md }}>
      <GlassCard>
        <TextInput
          testID="so-no-remind-message"
          accessibilityLabel={t('modules.so-no.remind.messageLabel')}
          multiline
          value={text}
          onChangeText={setText}
          selectionColor={theme.colors.primary}
          style={[theme.type.body, { color: theme.colors.text, minHeight: 96, paddingVertical: theme.space.md, textAlignVertical: 'top' }]}
        />
      </GlassCard>
      <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t('modules.so-no.remind.hint')}</Text>
      <Button testID="so-no-remind-send" tone="green" label={t('modules.so-no.remind.send')} disabled={text.trim() === ''} onPress={() => onSend(text.trim())} />
      <Button testID="so-no-remind-send-qr" variant="outline" label={t('modules.so-no.remind.sendQr')} onPress={onSendWithQr} />
    </View>
  );
}

const styles = StyleSheet.create({
  sheetScroll: { flexShrink: 1 },
  grow: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  right: { textAlign: 'right' },
});
