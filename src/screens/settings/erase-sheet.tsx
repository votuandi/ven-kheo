import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { GlassCard } from '@/components/glass-card';
import { Sheet } from '@/components/sheet';
import { planErase } from '@/core/backup';
import { t } from '@/core/i18n';
import { useServices } from '@/core/services';
import { useTheme } from '@/theme';

/** Chữ phải gõ đúng mới xóa được; không phân biệt hoa thường, bỏ khoảng trắng hai đầu. */
export function eraseConfirmed(text: string): boolean {
  return text.trim().toUpperCase() === t('settings.eraseFlow.word');
}

/**
 * Xóa toàn bộ dữ liệu (AC 8): phải gõ chữ XOA để xác nhận. Bản ghi, kho vật tư và cài đặt mất hết; gói đã mua và
 * lựa chọn gửi số liệu được giữ. Lựa chọn nghề cũng mất nên app quay về màn Chọn nghề như bản cài mới.
 */
export function EraseSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <Sheet visible={visible} onClose={onClose} title={t('settings.eraseFlow.title')} testID="erase-sheet">
      {visible ? <EraseForm onDone={onClose} /> : null}
    </Sheet>
  );
}

function EraseForm({ onDone }: { onDone: () => void }) {
  const theme = useTheme();
  const { records, preferences, notices } = useServices();
  const [text, setText] = useState('');
  const confirmed = eraseConfirmed(text);

  const erase = () => {
    if (!confirmed) return;
    const next = planErase({ records: records.list(), preferences: preferences.all() });
    records.replaceAll(next.records);
    preferences.replaceAll(next.preferences);
    onDone();
    notices.show('settings.eraseFlow.done');
  };

  return (
    <View style={{ gap: theme.space.md }}>
      <Text style={[theme.type.body, { color: theme.colors.textSecondary }]}>{t('settings.eraseFlow.hint')}</Text>
      <GlassCard>
        <View style={{ minHeight: theme.size.rowMinHeight, justifyContent: 'center', gap: theme.space.xxs, paddingVertical: theme.space.sm }}>
          <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t('settings.eraseFlow.label')}</Text>
          <TextInput
            testID="erase-input"
            accessibilityLabel={t('settings.eraseFlow.label')}
            value={text}
            onChangeText={setText}
            autoCapitalize="characters"
            autoCorrect={false}
            autoFocus
            maxLength={10}
            placeholder={t('settings.eraseFlow.word')}
            placeholderTextColor={theme.colors.textTertiary}
            selectionColor={theme.colors.negative}
            returnKeyType="done"
            onSubmitEditing={erase}
            style={[theme.type.rowTitle, styles.input, { color: theme.colors.text }]}
          />
        </View>
      </GlassCard>
      <Pressable
        testID="erase-confirm"
        accessibilityRole="button"
        accessibilityState={{ disabled: !confirmed }}
        disabled={!confirmed}
        onPress={erase}
        style={({ pressed }) => [
          styles.button,
          {
            minHeight: theme.size.primaryButtonHeight,
            borderRadius: theme.radius.button,
            backgroundColor: theme.colors.negative,
          },
          !confirmed ? styles.disabled : null,
          pressed ? styles.pressed : null,
        ]}
      >
        <Text style={[theme.type.buttonLarge, { color: theme.colors.onPrimary }]}>{t('settings.eraseFlow.confirm')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  input: { paddingVertical: 0 },
  button: { alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.8 },
});
