import { useRef, type ComponentRef } from 'react';
import { Pressable, StyleSheet, Text, TextInput, type TextInputProps } from 'react-native';

import { formatMoneyInput, formatRateTyping } from '@/core/money';
import { fontFamilies, useTheme } from '@/theme';

type Props = {
  label: string;
  /** Chuỗi đang hiển thị trong ô. Đọc ra số bằng `parseMoney` trong src/core/money.ts. */
  value: string;
  /** Nhận chuỗi đã định dạng lại khi gõ (`150000` → `150.000`), chỉ gồm chữ số không âm. */
  onChangeText: (text: string) => void;
  /** Ô chính (giá bán, giá vốn) đậm hơn ô phụ. */
  emphasis?: 'primary' | 'secondary';
  /** `percent`: ô phần trăm (`4,5`), bàn phím có dấu phẩy, đơn vị % sau số. Mặc định ô tiền. */
  kind?: 'money' | 'percent';
  /** Đơn vị hiện sau số, ví dụ `%`. */
  unit?: string;
  placeholder?: string;
  testID?: string;
  returnKeyType?: TextInputProps['returnKeyType'];
  onSubmitEditing?: TextInputProps['onSubmitEditing'];
};

/** Một dòng nhập tiền: nhãn bên trái, số bên phải, chạm cả dòng để nhập. */
export function MoneyInputRow({
  label,
  value,
  onChangeText,
  emphasis = 'secondary',
  kind = 'money',
  unit,
  placeholder,
  testID,
  returnKeyType,
  onSubmitEditing,
}: Props) {
  const theme = useTheme();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const primary = emphasis === 'primary';

  return (
    <Pressable
      accessible={false}
      onPress={() => input.current?.focus()}
      style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.md }]}
    >
      <Text
        style={[
          theme.type.body,
          // Nhãn ô chính trong mockup đậm 500.
          primary ? { fontFamily: fontFamilies[500] } : null,
          styles.label,
          { color: primary ? theme.colors.text : theme.colors.textTertiary },
        ]}
      >
        {label}
      </Text>
      <TextInput
        ref={input}
        testID={testID}
        accessibilityLabel={label}
        value={value}
        onChangeText={(text) => onChangeText(kind === 'percent' ? formatRateTyping(text) : formatMoneyInput(text))}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.textSecondary}
        keyboardType={kind === 'percent' ? 'decimal-pad' : 'number-pad'}
        inputMode={kind === 'percent' ? 'decimal' : 'numeric'}
        returnKeyType={returnKeyType}
        onSubmitEditing={onSubmitEditing}
        selectionColor={theme.colors.primary}
        style={[
          primary ? theme.type.moneyStrong : theme.type.money,
          styles.input,
          { color: theme.colors.text, minHeight: theme.size.touchMin },
        ]}
      />
      {unit ? <Text style={[theme.type.money, { color: theme.colors.textSecondary }]}>{unit}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  label: { flexShrink: 1, flexGrow: 1 },
  input: { minWidth: 130, textAlign: 'right', paddingVertical: 0 },
});
