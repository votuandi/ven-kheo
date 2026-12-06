import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { t } from '@/core/i18n';
import { useTheme } from '@/theme';

type Props = {
  visible: boolean;
  /** Chạm nền mờ, nút Back của Android hoặc vuốt đóng. */
  onClose: () => void;
  title: string;
  children: ReactNode;
  testID?: string;
};

/**
 * Tấm trượt từ đáy màn cho thao tác ngắn (đặt tên, chọn thao tác trên bản ghi). Không dùng hộp thoại giữa
 * màn; bàn phím đẩy tấm lên để ô nhập luôn thấy được.
 */
export function Sheet({ visible, onClose, title, children, testID }: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.root}>
        <Pressable
          testID={testID ? `${testID}-backdrop` : undefined}
          accessibilityRole="button"
          accessibilityLabel={t('record.close')}
          onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: theme.overlay.scrim }]}
        />
        <View
          testID={testID}
          accessibilityViewIsModal
          style={[
            styles.panel,
            {
              backgroundColor: theme.colors.background,
              borderTopLeftRadius: theme.radius.resultPanelTop,
              borderTopRightRadius: theme.radius.resultPanelTop,
              paddingHorizontal: theme.space.screenX,
              paddingTop: theme.space.sm,
              paddingBottom: Math.max(theme.space.xl, insets.bottom + theme.space.md),
              gap: theme.space.md,
              boxShadow: theme.elevation.raised,
            },
          ]}
        >
          <View style={[styles.grabber, { backgroundColor: theme.colors.divider, borderRadius: theme.radius.pill }]} />
          <Text accessibilityRole="header" numberOfLines={2} style={[theme.type.screenTitle, { color: theme.colors.text }]}>
            {title}
          </Text>
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  panel: { marginTop: 'auto' },
  grabber: { alignSelf: 'center', width: 36, height: 5 },
});
