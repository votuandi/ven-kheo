// Các tấm trượt của Heo đất: tạo heo đất mới, bỏ tiền vào heo, đổi tên heo.
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { GlassCard } from '@/components/glass-card';
import { MoneyInputRow } from '@/components/money-input-row';
import { Sheet } from '@/components/sheet';
import { t, type TranslationKey } from '@/core/i18n';
import { parseMoney } from '@/core/money';
import { useTheme } from '@/theme';

import { formatDateTime, parseDateTime } from './calc';
import type { PiggyBank } from './schema';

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

export type CreateBankForm = { name: string; initialAmount: number };

export function CreateBankSheet({
  visible,
  onSubmit,
  onClose,
}: {
  visible: boolean;
  onSubmit: (form: CreateBankForm) => TranslationKey | null;
  onClose: () => void;
}) {
  return (
    <Sheet testID="heo-dat-create-sheet" visible={visible} onClose={onClose} title={t('modules.heo-dat.create.title')}>
      {visible ? <CreateBankFields onSubmit={onSubmit} /> : null}
    </Sheet>
  );
}

function CreateBankFields({ onSubmit }: { onSubmit: (form: CreateBankForm) => TranslationKey | null }) {
  const theme = useTheme();
  const [name, setName] = useState('');
  const [initialText, setInitialText] = useState('');
  const [error, setError] = useState<TranslationKey | null>(null);

  const submit = () => {
    const trimmed = name.trim();
    if (trimmed === '') {
      setError('modules.heo-dat.create.emptyName');
      return;
    }
    const parsed = initialText.trim() === '' ? 0 : parseMoney(initialText);
    if (parsed === null || parsed < 0) {
      setError('modules.heo-dat.create.badInitial');
      return;
    }
    setError(onSubmit({ name: trimmed, initialAmount: parsed }));
  };

  return (
    <ScrollView keyboardShouldPersistTaps="handled" style={styles.sheetScroll} contentContainerStyle={{ gap: theme.space.md }}>
      <GlassCard separated>
        <TextField
          testID="heo-dat-create-name"
          label={t('modules.heo-dat.create.name')}
          value={name}
          onChangeText={setName}
          placeholder={t('modules.heo-dat.create.namePlaceholder')}
        />
        <MoneyInputRow
          testID="heo-dat-create-initial"
          label={t('modules.heo-dat.create.initial')}
          value={initialText}
          onChangeText={setInitialText}
          placeholder={t('modules.heo-dat.create.initialPlaceholder')}
          unit={t('modules.heo-dat.dong')}
        />
      </GlassCard>
      <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t('modules.heo-dat.create.initialHint')}</Text>
      {error ? (
        <Text testID="heo-dat-create-error" accessibilityLiveRegion="polite" style={[theme.type.notice, { color: theme.colors.negative }]}>
          {t(error)}
        </Text>
      ) : null}
      <Button testID="heo-dat-create-save" tone="gold" label={t('modules.heo-dat.create.save')} onPress={submit} />
    </ScrollView>
  );
}

export type DepositForm = { bankId: string; amount: number; note: string; at: number };

export function DepositSheet({
  bank,
  now,
  onSubmit,
  onClose,
}: {
  bank: PiggyBank | null;
  now: number;
  onSubmit: (form: DepositForm) => TranslationKey | null;
  onClose: () => void;
}) {
  const title = bank ? t('modules.heo-dat.deposit.titleWithName', { name: bank.name }) : t('modules.heo-dat.deposit.title');
  return (
    <Sheet testID="heo-dat-deposit-sheet" visible={bank !== null} onClose={onClose} title={title}>
      {bank ? <DepositFields key={bank.id} bank={bank} now={now} onSubmit={onSubmit} /> : null}
    </Sheet>
  );
}

function DepositFields({
  bank,
  now,
  onSubmit,
}: {
  bank: PiggyBank;
  now: number;
  onSubmit: (form: DepositForm) => TranslationKey | null;
}) {
  const theme = useTheme();
  const [amountText, setAmountText] = useState('');
  const [note, setNote] = useState('');
  const [dateTimeText, setDateTimeText] = useState(() => formatDateTime(now));
  const [error, setError] = useState<TranslationKey | null>(null);

  const submit = () => {
    const amount = parseMoney(amountText);
    if (amount === null || amount <= 0) {
      setError('modules.heo-dat.deposit.badAmount');
      return;
    }
    const at = parseDateTime(dateTimeText, now);
    if (at === null) {
      setError('modules.heo-dat.deposit.badDateTime');
      return;
    }
    setError(onSubmit({ bankId: bank.id, amount, note: note.trim(), at }));
  };

  return (
    <ScrollView keyboardShouldPersistTaps="handled" style={styles.sheetScroll} contentContainerStyle={{ gap: theme.space.md }}>
      <GlassCard separated>
        <MoneyInputRow
          testID="heo-dat-deposit-amount"
          emphasis="primary"
          label={t('modules.heo-dat.deposit.amount')}
          value={amountText}
          onChangeText={setAmountText}
          unit={t('modules.heo-dat.dong')}
        />
        <TextField
          testID="heo-dat-deposit-note"
          label={t('modules.heo-dat.deposit.note')}
          value={note}
          onChangeText={setNote}
          placeholder={t('modules.heo-dat.deposit.notePlaceholder')}
        />
        <TextField
          testID="heo-dat-deposit-datetime"
          label={t('modules.heo-dat.deposit.dateTime')}
          value={dateTimeText}
          onChangeText={setDateTimeText}
          placeholder={t('modules.heo-dat.deposit.dateTimePlaceholder')}
        />
      </GlassCard>
      {error ? (
        <Text testID="heo-dat-deposit-error" accessibilityLiveRegion="polite" style={[theme.type.notice, { color: theme.colors.negative }]}>
          {t(error)}
        </Text>
      ) : null}
      <Button testID="heo-dat-deposit-save" tone="gold" label={t('modules.heo-dat.deposit.save')} onPress={submit} />
    </ScrollView>
  );
}

export function RenameBankSheet({
  bank,
  onSubmit,
  onClose,
}: {
  bank: PiggyBank | null;
  onSubmit: (bankId: string, name: string) => TranslationKey | null;
  onClose: () => void;
}) {
  return (
    <Sheet testID="heo-dat-rename-sheet" visible={bank !== null} onClose={onClose} title={t('modules.heo-dat.rename.title')}>
      {bank ? <RenameBankFields key={bank.id} bank={bank} onSubmit={onSubmit} /> : null}
    </Sheet>
  );
}

function RenameBankFields({
  bank,
  onSubmit,
}: {
  bank: PiggyBank;
  onSubmit: (bankId: string, name: string) => TranslationKey | null;
}) {
  const theme = useTheme();
  const [name, setName] = useState(bank.name);
  const [error, setError] = useState<TranslationKey | null>(null);

  const submit = () => {
    const trimmed = name.trim();
    if (trimmed === '') {
      setError('modules.heo-dat.create.emptyName');
      return;
    }
    setError(onSubmit(bank.id, trimmed));
  };

  return (
    <View style={{ gap: theme.space.md }}>
      <GlassCard>
        <TextField
          testID="heo-dat-rename-input"
          label={t('modules.heo-dat.create.name')}
          value={name}
          onChangeText={setName}
          placeholder={t('modules.heo-dat.create.namePlaceholder')}
        />
      </GlassCard>
      {error ? (
        <Text testID="heo-dat-rename-error" accessibilityLiveRegion="polite" style={[theme.type.notice, { color: theme.colors.negative }]}>
          {t(error)}
        </Text>
      ) : null}
      <Button testID="heo-dat-rename-save" tone="gold" label={t('modules.heo-dat.rename.save')} onPress={submit} />
    </View>
  );
}

const styles = StyleSheet.create({
  sheetScroll: { maxHeight: 560 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  grow: { flex: 1 },
  right: { textAlign: 'right' },
});
