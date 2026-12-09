import { useRef, type ComponentRef } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { formatDecimalTyping, formatMoneyInput, formatRateTyping, QUANTITY_INPUT } from '@/core/money';
import { fontFamilies, useTheme } from '@/theme';

type Props = {
  label: string;
  /** Chuỗi đang hiển thị trong ô. Đọc ra số bằng `parseMoney` trong src/core/money.ts. */
  value: string;
  /** Nhận chuỗi đã định dạng lại khi gõ (`150000` → `150.000`), chỉ gồm chữ số không âm. */
  onChangeText: (text: string) => void;
  /** Ô chính (giá bán, giá vốn) đậm hơn ô phụ. */
  emphasis?: 'primary' | 'secondary';
  /** `percent`: ô phần trăm (`4,5`), bàn phím có dấu phẩy, đơn vị % sau số. `decimal`: số thập phân không phải
   * tiền (ROAS `4,0`). `quantity`: lượng hoặc số phút (`1000`, `0,125`). Mặc định ô tiền. */
  kind?: 'money' | 'percent' | 'decimal' | 'quantity';
  /** Dòng phụ dưới nhãn, ví dụ nguồn của số điền sẵn. */
  caption?: string;
  /** Đơn vị hiện sau số, ví dụ `%`. */
  unit?: string;
  placeholder?: string;
  testID?: string;
  returnKeyType?: TextInputProps['returnKeyType'];
  onSubmitEditing?: TextInputProps['onSubmitEditing'];
};

const FORMATTERS = {
  money: formatMoneyInput,
  percent: formatRateTyping,
  decimal: (text: string) => formatDecimalTyping(text),
  quantity: (text: string) => formatDecimalTyping(text, QUANTITY_INPUT),
} as const;

/** Một dòng nhập tiền: nhãn bên trái, số bên phải, chạm cả dòng để nhập. */
export function MoneyInputRow({
  label,
  value,
  onChangeText,
  emphasis = 'secondary',
  kind = 'money',
  unit,
  caption,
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
      <View style={styles.label}>
        <Text
          style={[
            theme.type.body,
            // Nhãn ô chính trong mockup đậm 500.
            primary ? { fontFamily: fontFamilies[500] } : null,
            { color: primary ? theme.colors.text : theme.colors.textTertiary },
          ]}
        >
          {label}
        </Text>
        {caption ? <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{caption}</Text> : null}
      </View>
      <TextInput
        ref={input}
        testID={testID}
        accessibilityLabel={label}
        value={value}
        onChangeText={(text) => onChangeText(FORMATTERS[kind](text))}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.textSecondary}
        keyboardType={kind === 'money' ? 'number-pad' : 'decimal-pad'}
        inputMode={kind === 'money' ? 'numeric' : 'decimal'}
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
