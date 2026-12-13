// Tấm thêm hoặc sửa một người ở của Chia tiền trọ: tên, số ngày ở, số phần khi chia theo tỷ lệ, đứng tên phòng.
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { GlassCard } from '@/components/glass-card';
import { LiquidGlassSwitch } from '@/components/liquid-glass-switch';
import { MoneyInputRow } from '@/components/money-input-row';
import { Sheet } from '@/components/sheet';
import { t } from '@/core/i18n';
import { formatNumber, parseMoney } from '@/core/money';
import { useTheme } from '@/theme';

import { MAX_WEIGHT, type Person } from './schema';

type Props = {
  editing: { person: Person; isNew: boolean } | null;
  /** Số ngày của tháng: số ngày ở không vượt quá. */
  maxDays: number;
  /** Có khoản chia theo tỷ lệ tự nhập: hiện ô số phần. */
  showWeight: boolean;
  isHolder: boolean;
  canRemove: boolean;
  onClose: () => void;
  onSave: (person: Person, makeHolder: boolean) => void;
  onRemove: (id: string) => void;
};

export function PersonSheet({ editing, maxDays, showWeight, isHolder, canRemove, onClose, onSave, onRemove }: Props) {
  return (
    <Sheet
      testID="chia-tien-tro-person-sheet"
      visible={editing !== null}
      onClose={onClose}
      title={t(editing?.isNew ? 'modules.chia-tien-tro.person.titleNew' : 'modules.chia-tien-tro.person.titleEdit')}
    >
      {/* Chỉ dựng khi mở để form lấy lại số của người đang sửa mỗi lần. */}
      {editing ? (
        <PersonForm
          key={editing.person.id}
          person={editing.person}
          maxDays={maxDays}
          showWeight={showWeight}
          isHolder={isHolder}
          canRemove={canRemove}
          onSave={onSave}
          onRemove={onRemove}
        />
      ) : null}
    </Sheet>
  );
}

const countText = (value: number) => (value === 0 ? '' : formatNumber(value));

function PersonForm({
  person,
  maxDays,
  showWeight,
  isHolder,
  canRemove,
  onSave,
  onRemove,
}: Omit<Props, 'editing' | 'onClose'> & { person: Person }) {
  const theme = useTheme();
  const [name, setName] = useState(person.name);
  const [days, setDays] = useState(countText(person.days));
  const [weight, setWeight] = useState(countText(person.weight));
  const [holder, setHolder] = useState(isHolder);
  const valid = name.trim() !== '';

  const save = () => {
    if (!valid) return;
    onSave(
      {
        id: person.id,
        name: name.trim(),
        // Ô trống là 0; số lớn hơn số ngày của tháng về đủ tháng.
        days: Math.min(parseMoney(days) ?? 0, maxDays),
        weight: Math.min(parseMoney(weight) ?? 0, MAX_WEIGHT),
      },
      holder,
    );
  };

  return (
    <View style={{ gap: theme.space.md }}>
      <GlassCard separated>
        <View style={{ minHeight: theme.size.rowMinHeight, justifyContent: 'center', gap: theme.space.xxs, paddingVertical: theme.space.sm }}>
          <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t('modules.chia-tien-tro.person.name')}</Text>
          <TextInput
            testID="chia-tien-tro-person-name"
            accessibilityLabel={t('modules.chia-tien-tro.person.name')}
            value={name}
            onChangeText={setName}
            placeholder={t('modules.chia-tien-tro.person.namePlaceholder')}
            placeholderTextColor={theme.colors.textTertiary}
            selectionColor={theme.colors.primary}
            autoFocus={person.name === ''}
            maxLength={40}
            returnKeyType="done"
            style={[theme.type.rowTitle, styles.input, { color: theme.colors.text }]}
          />
        </View>
        <MoneyInputRow
          testID="chia-tien-tro-person-days"
          label={t('modules.chia-tien-tro.person.days')}
          value={days}
          onChangeText={setDays}
          placeholder="0"
          unit={t('modules.chia-tien-tro.person.daysUnit')}
        />
        {showWeight ? (
          <MoneyInputRow
            testID="chia-tien-tro-person-weight"
            label={t('modules.chia-tien-tro.person.weight')}
            caption={t('modules.chia-tien-tro.person.weightCaption')}
            value={weight}
            onChangeText={setWeight}
            placeholder="0"
            unit={t('modules.chia-tien-tro.person.weightUnit')}
          />
        ) : null}
        <View style={[styles.row, { minHeight: theme.size.twoLineRowMinHeight, gap: theme.space.md }]}>
          <View style={styles.grow}>
            <Text style={[theme.type.body, { color: theme.colors.text }]}>{t('modules.chia-tien-tro.person.holder')}</Text>
            <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t('modules.chia-tien-tro.person.holderCaption')}</Text>
          </View>
          <LiquidGlassSwitch
            testID="chia-tien-tro-person-holder"
            accessibilityLabel={t('modules.chia-tien-tro.person.holder')}
            value={holder}
            onValueChange={setHolder}
          />
        </View>
      </GlassCard>
      <Button testID="chia-tien-tro-person-save" label={t('modules.chia-tien-tro.person.save')} disabled={!valid} onPress={save} />
      {canRemove ? (
        <Button testID="chia-tien-tro-person-remove" variant="outline" label={t('modules.chia-tien-tro.person.remove')} onPress={() => onRemove(person.id)} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  input: { paddingVertical: 0 },
});
