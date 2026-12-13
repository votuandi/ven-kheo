import { useRef, type ComponentRef } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { GlassCard } from '@/components/glass-card';
import { formatFeeValue } from '@/core/fee-table';
import { t } from '@/core/i18n';
import { formatMoneyInput, formatRateTyping, formatSignedMoney } from '@/core/money';
import { fontFamilies, useTheme } from '@/theme';

import type { FeeRow } from './fees';

// Tên loại phí lấy từ bảng phí, nên sàn hay loại phí mới chỉ cần sửa tệp JSON (US-10, AC 8).
function rowLabel(row: FeeRow): string {
  if (row.fee.type !== 'percent') return row.rule.name;
  return t('modules.lai-san.fees.withRate', { fee: row.rule.name, rate: row.text === '' ? '0' : formatRate(row) });
}

function formatRate(row: FeeRow): string {
  // Chuỗi đang gõ có thể dở dang ("4,"); nhãn chỉ hiện phần đã đủ nghĩa.
  return row.text.replace(/,$/, '');
}

type Props = {
  platformName: string;
  /** Ngày cập nhật bảng phí đã định dạng `03/08/2026` (AC 8). */
  updatedAt: string;
  rows: readonly FeeRow[];
  /** Số tiền từng khoản phí, cùng thứ tự `rows`. */
  amounts: readonly number[];
  editing: boolean;
  onToggleEditing: () => void;
  onChangeFee: (code: string, text: string) => void;
  onRestoreFee: (code: string) => void;
  /** Mở màn Bảng phí (US-10). */
  onOpenTable: () => void;
};

/** Thẻ phí sàn do app tự tính; người dùng sửa được từng mức cho riêng phép tính này (AC 6). */
export function FeeCard({ platformName, updatedAt, rows, amounts, editing, onToggleEditing, onChangeFee, onRestoreFee, onOpenTable }: Props) {
  const theme = useTheme();

  return (
    <GlassCard testID="lai-san-fees">
      <View style={{ paddingVertical: theme.space.md, gap: theme.space.sm }}>
        <View style={styles.header}>
        <Text accessibilityRole="header" style={[theme.type.groupLabel, styles.grow, { color: theme.colors.textSecondary }]}>
          {t('modules.lai-san.fees.title', { platform: platformName })}
        </Text>
        <Pressable
          testID="lai-san-fees-edit"
          accessibilityRole="button"
          onPress={onToggleEditing}
          hitSlop={theme.space.sm}
          style={[styles.headerButton, { minHeight: theme.size.touchMin, paddingLeft: theme.space.md }]}
        >
          <Text style={[theme.type.notice, { fontFamily: fontFamilies[600], color: theme.colors.link }]}>
            {t(editing ? 'modules.lai-san.fees.done' : 'modules.lai-san.fees.edit')}
          </Text>
        </Pressable>
      </View>
      {rows.map((row, index) => (
        <FeeLineRow
          key={row.rule.code}
          row={row}
          amount={amounts[index] ?? 0}
          editing={editing}
          onChange={(text) => onChangeFee(row.rule.code, text)}
          onRestore={() => onRestoreFee(row.rule.code)}
        />
      ))}
      <View style={[styles.line, { gap: theme.space.sm }]}>
        <Text testID="lai-san-fees-updated" style={[theme.type.caption, styles.grow, { color: theme.colors.textSecondary }]}>
          {t('modules.lai-san.fees.updatedAt', { date: updatedAt })}
        </Text>
        <Pressable
          testID="lai-san-fees-table"
          accessibilityRole="link"
          onPress={onOpenTable}
          hitSlop={theme.space.sm}
          style={[styles.headerButton, { minHeight: theme.size.touchMin, paddingLeft: theme.space.md }]}
        >
          <Text style={[theme.type.caption, { fontFamily: fontFamilies[600], color: theme.colors.link }]}>
            {t('modules.lai-san.fees.openTable')}
          </Text>
        </Pressable>
      </View>
      </View>
    </GlassCard>
  );
}

type RowProps = {
  row: FeeRow;
  amount: number;
  editing: boolean;
  onChange: (text: string) => void;
  onRestore: () => void;
};

function FeeLineRow({ row, amount, editing, onChange, onRestore }: RowProps) {
  const theme = useTheme();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const code = row.rule.code;
  const percent = row.rule.type === 'percent';
  const name = row.rule.name;

  return (
    <View testID={`lai-san-fee-${code}`} style={{ gap: theme.space.xxs }}>
      <View style={[styles.line, { gap: theme.space.sm }]}>
        <Text style={[theme.type.feeLine, styles.grow, { color: theme.colors.text }]}>
          {editing ? name : rowLabel(row)}
        </Text>
        {editing ? (
          <Pressable
            accessible={false}
            onPress={() => input.current?.focus()}
            style={[styles.editBox, { gap: theme.space.xs, minHeight: theme.size.touchMin }]}
          >
            <TextInput
              ref={input}
              testID={`lai-san-fee-${code}-input`}
              accessibilityLabel={name}
              value={row.text}
              onChangeText={(text) => onChange(percent ? formatRateTyping(text) : formatMoneyInput(text))}
              keyboardType={percent ? 'decimal-pad' : 'number-pad'}
              inputMode={percent ? 'decimal' : 'numeric'}
              selectionColor={theme.colors.primary}
              style={[
                theme.type.moneyStrong,
                styles.feeInput,
                {
                  color: theme.colors.text,
                  borderBottomColor: theme.colors.primary,
                  borderBottomWidth: StyleSheet.hairlineWidth * 2,
                  minWidth: percent ? 48 : 88,
                },
              ]}
            />
            <Text style={[theme.type.money, { color: theme.colors.textSecondary }]}>{t(percent ? 'modules.lai-san.fees.unitPercent' : 'modules.lai-san.fees.unitMoney')}</Text>
          </Pressable>
        ) : (
          <Text testID={`lai-san-fee-${code}-amount`} style={[theme.type.feeAmount, { color: theme.colors.text }]}>
            {formatSignedMoney(-amount)}
          </Text>
        )}
      </View>
      {row.edited ? (
        <View style={[styles.line, { gap: theme.space.sm }]}>
          <Text
            testID={`lai-san-fee-${code}-edited`}
            style={[
              theme.type.caption,
              styles.tag,
              {
                fontFamily: fontFamilies[600],
                color: theme.colors.goldText,
                backgroundColor: theme.colors.goldTint,
                borderWidth: theme.liquidGlass.rimWidth,
                borderColor: theme.liquidGlass.rimColor,
                borderRadius: theme.radius.pill,
                paddingHorizontal: theme.space.sm,
                paddingVertical: theme.space.xxs,
              },
            ]}
          >
            {t('modules.lai-san.fees.edited')}
          </Text>
          {/* Mức người dùng sửa giữ nguyên khi bảng phí cập nhật; mức của sàn hiện bên cạnh (US-10, AC 7). */}
          <Text testID={`lai-san-fee-${code}-platform`} style={[theme.type.caption, styles.grow, { color: theme.colors.textSecondary }]}>
            {t('modules.lai-san.fees.platformRate', { rate: formatFeeValue(row.rule) })}
          </Text>
          <Pressable
            testID={`lai-san-fee-${code}-restore`}
            accessibilityRole="button"
            accessibilityLabel={t('modules.lai-san.fees.restoreLabel', { fee: name })}
            onPress={onRestore}
            hitSlop={theme.space.sm}
            style={[styles.restore, { minHeight: theme.size.touchMin, paddingHorizontal: theme.space.xs }]}
          >
            <Text style={[theme.type.caption, { fontFamily: fontFamilies[600], color: theme.colors.link }]}>
              {t('modules.lai-san.fees.restore')}
            </Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center' },
  headerButton: { justifyContent: 'center' },
  grow: { flexGrow: 1, flexShrink: 1 },
  line: { flexDirection: 'row', alignItems: 'center' },
  editBox: { flexDirection: 'row', alignItems: 'center' },
  feeInput: { textAlign: 'right', paddingVertical: 0 },
  tag: { overflow: 'hidden' },
  restore: { justifyContent: 'center' },
});
