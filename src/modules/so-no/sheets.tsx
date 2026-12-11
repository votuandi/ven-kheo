// Hai tấm trượt của Sổ nợ (US-26): ghi nợ hay ghi trả cho một người, và soạn lời nhắc nợ trước khi gửi.
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { FilterChip } from '@/components/filter-chip';
import { GlassCard } from '@/components/glass-card';
import { MoneyInputRow } from '@/components/money-input-row';
import { Sheet } from '@/components/sheet';
import { t, type TranslationKey } from '@/core/i18n';
import { parseMoney } from '@/core/money';
import { useTheme } from '@/theme';

import { dateText, parseDateText } from './ledger';
import type { EntryKind } from './schema';

export type EntryRequest = { kind: EntryKind; name: string };
export type EntryForm = { kind: EntryKind; name: string; amount: number; note: string; at: number };

function TextField({
  label,
  value,
  onChangeText,
  placeholder,
  testID,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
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
 * `onSubmit` trả khóa lỗi để hiện dưới form, hoặc `null` khi đã nhận.
 */
export function EntrySheet({
  request,
  suggestions,
  now,
  onSubmit,
  onClose,
}: {
  request: EntryRequest | null;
  suggestions: readonly string[];
  now: number;
  onSubmit: (form: EntryForm) => TranslationKey | null;
  onClose: () => void;
}) {
  const title = request?.kind === 'payment' ? t('modules.so-no.entry.paymentTitle') : t('modules.so-no.entry.debtTitle');
  return (
    <Sheet testID="so-no-entry-sheet" visible={request !== null} onClose={onClose} title={title}>
      {request ? <EntryFields key={`${request.kind}-${request.name}`} request={request} suggestions={suggestions} now={now} onSubmit={onSubmit} /> : null}
    </Sheet>
  );
}

function EntryFields({
  request,
  suggestions,
  now,
  onSubmit,
}: {
  request: EntryRequest;
  suggestions: readonly string[];
  now: number;
  onSubmit: (form: EntryForm) => TranslationKey | null;
}) {
  const theme = useTheme();
  const [name, setName] = useState(request.name);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(() => dateText(now));
  const [error, setError] = useState<TranslationKey | null>(null);
  const value = parseMoney(amount) ?? 0;

  const submit = () => {
    const at = parseDateText(date, now);
    if (at === null) {
      setError('modules.so-no.entry.badDate');
      return;
    }
    setError(onSubmit({ kind: request.kind, name: name.trim(), amount: value, note: note.trim(), at }));
  };

  return (
    <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 560 }} contentContainerStyle={{ gap: theme.space.md }}>
      {suggestions.length > 0 ? (
        <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: theme.space.sm }}>
          {suggestions.map((item, index) => (
            <FilterChip key={item} testID={`so-no-suggest-${index}`} label={item} selected={item === name.trim()} onPress={() => setName(item)} />
          ))}
        </ScrollView>
      ) : null}
      <GlassCard separated>
        <TextField testID="so-no-entry-name" label={t('modules.so-no.entry.name')} value={name} onChangeText={setName} placeholder={t('modules.so-no.entry.namePlaceholder')} />
        <MoneyInputRow testID="so-no-entry-amount" emphasis="primary" label={t('modules.so-no.entry.amount')} value={amount} onChangeText={setAmount} unit={t('modules.so-no.dong')} />
        <TextField testID="so-no-entry-note" label={t('modules.so-no.entry.note')} value={note} onChangeText={setNote} placeholder={t('modules.so-no.entry.notePlaceholder')} />
        <TextField testID="so-no-entry-date" label={t('modules.so-no.entry.date')} value={date} onChangeText={setDate} placeholder={t('modules.so-no.entry.datePlaceholder')} />
      </GlassCard>
      {error ? (
        <Text testID="so-no-entry-error" accessibilityLiveRegion="polite" style={[theme.type.notice, { color: theme.colors.negative }]}>
          {t(error)}
        </Text>
      ) : null}
      <Button testID="so-no-entry-save" label={t('modules.so-no.entry.save')} disabled={name.trim() === '' || value <= 0} onPress={submit} />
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
      <Button testID="so-no-remind-send" label={t('modules.so-no.remind.send')} disabled={text.trim() === ''} onPress={() => onSend(text.trim())} />
      <Button testID="so-no-remind-send-qr" variant="outline" label={t('modules.so-no.remind.sendQr')} onPress={onSendWithQr} />
    </View>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  right: { textAlign: 'right' },
});
