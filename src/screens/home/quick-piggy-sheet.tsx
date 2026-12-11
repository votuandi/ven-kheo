import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { FilterChip } from '@/components/filter-chip';
import { MoneyInputRow } from '@/components/money-input-row';
import { Sheet } from '@/components/sheet';
import { t } from '@/core/i18n';
import { formatMoney, formatMoneyInput, parseMoney } from '@/core/money';
import type { PiggyBank } from '@/modules/heo-dat/schema';
import { useTheme } from '@/theme';

const QUICK_AMOUNTS = [20_000, 50_000, 100_000, 200_000] as const;

type Props = {
  visible: boolean;
  banks: readonly PiggyBank[];
  onClose: () => void;
  onSubmit: (payload: { bankId: string | null; amount: number; note: string }) => void;
};

/** Tấm bỏ ống heo nhanh ngay từ slide Heo đất trên Trang chủ. */
export function QuickPiggySheet({ visible, banks, onClose, onSubmit }: Props) {
  const theme = useTheme();
  const [selectedBankId, setSelectedBankId] = useState<string | null>(banks[0]?.id ?? null);
  const [amountText, setAmountText] = useState(formatMoneyInput('50000'));
  const [note, setNote] = useState('');

  const resolvedBankId =
    selectedBankId && banks.some((b) => b.id === selectedBankId) ? selectedBankId : (banks[0]?.id ?? null);
  const parsedAmount = parseMoney(amountText);
  const canSubmit = parsedAmount !== null && parsedAmount > 0;

  const resetAndClose = () => {
    setAmountText(formatMoneyInput('50000'));
    setNote('');
    onClose();
  };

  return (
    <Sheet visible={visible} title={t('home.hero.piggySheetTitle')} onClose={resetAndClose} testID="quick-piggy-sheet">
      <View style={{ gap: theme.space.md }}>
        {banks.length > 0 ? (
          <View style={{ gap: theme.space.xs }}>
            <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
              {t('home.hero.piggySheetBank')}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: theme.space.xs }}>
              {banks.map((bank) => (
                <FilterChip
                  key={bank.id}
                  testID={`quick-piggy-bank-${bank.id}`}
                  label={bank.name}
                  selected={resolvedBankId === bank.id}
                  onPress={() => setSelectedBankId(bank.id)}
                />
              ))}
            </ScrollView>
          </View>
        ) : null}

        <View
          style={{
            backgroundColor: theme.colors.background,
            borderRadius: theme.radius.button,
            paddingHorizontal: theme.space.md,
          }}
        >
          <MoneyInputRow
            testID="quick-piggy-amount"
            label={t('home.hero.piggySheetAmount')}
            value={amountText}
            onChangeText={setAmountText}
          />
        </View>

        <View style={[styles.presets, { gap: theme.space.xs }]}>
          {QUICK_AMOUNTS.map((preset) => {
            const active = parsedAmount === preset;
            return (
              <Pressable
                key={preset}
                testID={`quick-piggy-preset-${preset}`}
                accessibilityRole="button"
                onPress={() => setAmountText(formatMoneyInput(String(preset)))}
                style={[
                  styles.presetBtn,
                  {
                    borderRadius: theme.radius.pill,
                    backgroundColor: active ? theme.colors.primary : theme.colors.primaryTint,
                    paddingHorizontal: theme.space.md,
                    paddingVertical: theme.space.xs + 2,
                  },
                ]}
              >
                <Text
                  style={[
                    theme.type.caption,
                    { color: active ? theme.colors.onPrimary : theme.colors.primaryDeep },
                  ]}
                >
                  {formatMoney(preset)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={{ gap: theme.space.xs }}>
          <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
            {t('home.hero.piggySheetNote')}
          </Text>
          <TextInput
            testID="quick-piggy-note"
            value={note}
            onChangeText={setNote}
            placeholder={t('home.hero.piggySheetNotePlaceholder')}
            placeholderTextColor={theme.colors.textSecondary}
            style={[
              theme.type.body,
              {
                color: theme.colors.text,
                backgroundColor: theme.colors.background,
                borderRadius: theme.radius.button,
                paddingHorizontal: theme.space.md,
                paddingVertical: theme.space.sm + 2,
                minHeight: theme.size.touchMin,
              },
            ]}
          />
        </View>

        <Button
          testID="quick-piggy-submit"
          variant="primary"
          label={t('home.hero.piggySheetSubmit')}
          disabled={!canSubmit}
          onPress={() => {
            if (!canSubmit || parsedAmount === null) return;
            onSubmit({ bankId: resolvedBankId, amount: parsedAmount, note: note.trim() });
            setAmountText(formatMoneyInput('50000'));
            setNote('');
          }}
        />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  presets: { flexDirection: 'row', flexWrap: 'wrap' },
  presetBtn: { alignItems: 'center', justifyContent: 'center' },
});
