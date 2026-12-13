import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, type ButtonVariant } from '@/components/button';
import { GlassCard } from '@/components/glass-card';
import { Sheet } from '@/components/sheet';
import { t } from '@/core/i18n';
import { useTheme } from '@/theme';

export type NameAction = {
  key: string;
  label: string;
  /** `primary` cho thao tác chính, `outline` cho thao tác thứ hai. */
  variant: Extract<ButtonVariant, 'primary' | 'outline'>;
  onPress: (name: string) => void;
};

type Props = {
  visible: boolean;
  title: string;
  /** Một câu giải thích dưới tiêu đề, ví dụ hỏi lưu đè hay lưu bản mới. */
  hint?: string;
  initialName: string;
  /** Nhãn ô nhập tên; mặc định "Tên sản phẩm". */
  nameLabel?: string;
  /** Gợi ý trong ô nhập tên; mặc định "Ví dụ: Áo thun cổ tròn". */
  namePlaceholder?: string;
  actions: readonly NameAction[];
  onClose: () => void;
  testID?: string;
};

/** Tấm đặt tên bản ghi: dùng khi lưu (US-08, AC 1, AC 4) và khi đổi tên. Tên trống thì không lưu được. */
export function NameSheet({ visible, title, hint, initialName, nameLabel, namePlaceholder, actions, onClose, testID }: Props) {
  return (
    <Sheet visible={visible} onClose={onClose} title={title} testID={testID}>
      {/* Chỉ dựng khi mở để ô tên lấy lại tên ban đầu mỗi lần. */}
      {visible ? <NameForm hint={hint} initialName={initialName} nameLabel={nameLabel} namePlaceholder={namePlaceholder} actions={actions} testID={testID} /> : null}
    </Sheet>
  );
}

function NameForm({
  hint,
  initialName,
  nameLabel,
  namePlaceholder,
  actions,
  testID,
}: Pick<Props, 'hint' | 'initialName' | 'nameLabel' | 'namePlaceholder' | 'actions' | 'testID'>) {
  const theme = useTheme();
  const [name, setName] = useState(initialName);
  const valid = name.trim() !== '';
  const [first] = actions;
  const label = nameLabel ?? t('record.nameLabel');
  const placeholder = namePlaceholder ?? t('record.namePlaceholder');

  return (
    <View style={{ gap: theme.space.md }}>
      {hint ? <Text style={[theme.type.body, { color: theme.colors.textSecondary }]}>{hint}</Text> : null}
      <GlassCard>
        <View style={{ minHeight: theme.size.rowMinHeight, justifyContent: 'center', gap: theme.space.xxs, paddingVertical: theme.space.sm }}>
          <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{label}</Text>
          <TextInput
            testID={testID ? `${testID}-name` : undefined}
            accessibilityLabel={label}
            value={name}
            onChangeText={setName}
            placeholder={placeholder}
            placeholderTextColor={theme.colors.textTertiary}
            selectionColor={theme.colors.primary}
            autoFocus
            selectTextOnFocus
            maxLength={80}
            returnKeyType="done"
            onSubmitEditing={() => {
              if (valid && first) first.onPress(name.trim());
            }}
            style={[theme.type.rowTitle, styles.input, { color: theme.colors.text }]}
          />
        </View>
      </GlassCard>
      {actions.map((action) => (
        <Button
          key={action.key}
          testID={testID ? `${testID}-${action.key}` : undefined}
          label={action.label}
          variant={action.variant}
          disabled={!valid}
          onPress={() => action.onPress(name.trim())}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ input: { paddingVertical: 0 } });
