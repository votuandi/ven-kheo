// Tấm trượt quản lý danh sách sàn cho Lãi sàn: thêm, sửa, xóa sàn từ 3 sàn mặc định hoặc khôi phục mặc định.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { GlassCard } from '@/components/glass-card';
import { GroupLabel } from '@/components/group-label';
import { MoneyInputRow } from '@/components/money-input-row';
import { Sheet } from '@/components/sheet';
import type { PlatformFees } from '@/core/fee-table';
import { t, type TranslationKey } from '@/core/i18n';
import { formatMoneyInput, formatRateInput, parseMoneyOrZero, parseRateInput } from '@/core/money';
import { useTheme } from '@/theme';

import { buildPlatformSpec, extractBasicFees } from './platforms';

const COPY = 'modules.lai-san.platforms';

type Props = {
  visible: boolean;
  platforms: readonly PlatformFees[];
  updatedAt: string;
  hasCustom: boolean;
  onUpsert: (platform: PlatformFees) => void;
  onDelete: (id: string) => boolean;
  onReset: () => void;
  onClose: () => void;
};

export function PlatformManagerSheet({ visible, platforms, updatedAt, hasCustom, onUpsert, onDelete, onReset, onClose }: Props) {
  return (
    <Sheet testID="lai-san-platform-sheet" visible={visible} onClose={onClose} title={t(`${COPY}.title`)}>
      {visible ? (
        <PlatformManagerBody
          platforms={platforms}
          updatedAt={updatedAt}
          hasCustom={hasCustom}
          onUpsert={onUpsert}
          onDelete={onDelete}
          onReset={onReset}
        />
      ) : null}
    </Sheet>
  );
}

function PlatformManagerBody({
  platforms,
  updatedAt,
  hasCustom,
  onUpsert,
  onDelete,
  onReset,
}: Omit<Props, 'visible' | 'onClose'>) {
  const theme = useTheme();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [commission, setCommission] = useState('5');
  const [payment, setPayment] = useState('3');
  const [handling, setHandling] = useState('0');
  const [error, setError] = useState<TranslationKey | null>(null);

  const startEdit = (platform: PlatformFees) => {
    const basic = extractBasicFees(platform);
    setEditingId(platform.id);
    setName(platform.name);
    setCommission(formatRateInput(basic.commissionRate));
    setPayment(formatRateInput(basic.paymentRate));
    setHandling(formatMoneyInput(String(basic.handlingAmount)));
    setError(null);
  };

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setCommission('5');
    setPayment('3');
    setHandling('0');
    setError(null);
  };

  const saveForm = () => {
    const trimmed = name.trim();
    if (trimmed === '') {
      setError(`${COPY}.emptyName`);
      return;
    }
    const id = editingId ?? `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const spec = buildPlatformSpec({
      id,
      name: trimmed,
      commissionRate: parseRateInput(commission) ?? 0,
      paymentRate: parseRateInput(payment) ?? 0,
      handlingAmount: parseMoneyOrZero(handling),
      updatedAt,
    });
    onUpsert(spec);
    resetForm();
  };

  const handleDelete = (id: string) => {
    const ok = onDelete(id);
    if (!ok) {
      setError(`${COPY}.minOne`);
      return;
    }
    if (editingId === id) resetForm();
    setError(null);
  };

  return (
    <ScrollView keyboardShouldPersistTaps="handled" style={styles.scroll} contentContainerStyle={{ gap: theme.space.md, paddingBottom: theme.space.sm }}>
      <GlassCard separated testID="lai-san-platform-list">
        {platforms.map((platform) => (
          <View key={platform.id} testID={`lai-san-platform-item-${platform.id}`} style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.sm }]}>
            <View style={styles.grow}>
              <Text style={[theme.type.bodyStrong, { color: theme.colors.text }]}>{platform.name}</Text>
              <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
                {t(`${COPY}.defaultCount`, { count: String(platform.fees.length) })}
              </Text>
            </View>
            <Pressable
              testID={`lai-san-platform-edit-${platform.id}`}
              accessibilityRole="button"
              onPress={() => startEdit(platform)}
              style={[styles.actionBtn, { minHeight: theme.size.touchMin, paddingHorizontal: theme.space.sm }]}
            >
              <Text style={[theme.type.badge, { color: theme.colors.link }]}>{t(`${COPY}.edit`)}</Text>
            </Pressable>
            <Pressable
              testID={`lai-san-platform-delete-${platform.id}`}
              accessibilityRole="button"
              onPress={() => handleDelete(platform.id)}
              style={[styles.actionBtn, { minHeight: theme.size.touchMin, paddingHorizontal: theme.space.sm }]}
            >
              <Text style={[theme.type.badge, { color: theme.colors.negative }]}>{t(`${COPY}.delete`)}</Text>
            </Pressable>
          </View>
        ))}
      </GlassCard>

      <GroupLabel>{t(editingId ? `${COPY}.editTitle` : `${COPY}.addTitle`)}</GroupLabel>
      <GlassCard separated>
        <View style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.md }]}>
          <Text style={[theme.type.body, { color: theme.colors.textTertiary }]}>{t(`${COPY}.name`)}</Text>
          <TextInput
            testID="lai-san-platform-name-input"
            accessibilityLabel={t(`${COPY}.name`)}
            value={name}
            onChangeText={setName}
            placeholder={t(`${COPY}.namePlaceholder`)}
            placeholderTextColor={theme.colors.textSecondary}
            selectionColor={theme.colors.primary}
            style={[theme.type.body, styles.grow, styles.right, { color: theme.colors.text, minHeight: theme.size.touchMin }]}
          />
        </View>
        <MoneyInputRow
          testID="lai-san-platform-commission-input"
          kind="percent"
          label={t(`${COPY}.commission`)}
          unit="%"
          value={commission}
          onChangeText={setCommission}
        />
        <MoneyInputRow
          testID="lai-san-platform-payment-input"
          kind="percent"
          label={t(`${COPY}.payment`)}
          unit="%"
          value={payment}
          onChangeText={setPayment}
        />
        <MoneyInputRow
          testID="lai-san-platform-handling-input"
          label={t(`${COPY}.handling`)}
          value={handling}
          onChangeText={setHandling}
        />
      </GlassCard>

      {error ? (
        <Text testID="lai-san-platform-error" accessibilityLiveRegion="polite" style={[theme.type.notice, { color: theme.colors.negative }]}>
          {t(error)}
        </Text>
      ) : null}

      <Button testID="lai-san-platform-save" tone="green" label={t(editingId ? `${COPY}.save` : `${COPY}.add`)} onPress={saveForm} />
      {hasCustom ? (
        <Button testID="lai-san-platform-reset" variant="outline" label={t(`${COPY}.reset`)} onPress={() => { onReset(); resetForm(); }} />
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
  right: { textAlign: 'right' },
  actionBtn: { alignItems: 'center', justifyContent: 'center' },
});
