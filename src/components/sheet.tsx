import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState, type ReactNode } from 'react';
import { Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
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
 * Tấm trượt Liquid Glass từ đáy màn cho thao tác ngắn (đặt tên, chọn thao tác trên bản ghi).
 * Bàn phím đẩy tấm lên và co chiều cao tối đa theo vùng trống còn lại để ô nhập luôn thấy rõ
 * trên cả iOS lẫn Android (kể cả Modal trong suốt edge-to-edge).
 */
export function Sheet({ visible, onClose, title, children, testID }: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    if (!visible || Platform.OS !== 'android') return;
    const showSub = Keyboard.addListener('keyboardDidShow', (event) => {
      setKeyboardHeight(event.endCoordinates?.height ?? 0);
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [visible]);

  const activeKeyboardHeight = visible && Platform.OS === 'android' ? keyboardHeight : 0;
  const topClearance = Math.max(insets.top, theme.space.lg) + theme.space.md;
  const maxPanelHeight = Math.max(240, windowHeight - activeKeyboardHeight - topClearance);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[styles.root, activeKeyboardHeight > 0 ? { paddingBottom: activeKeyboardHeight } : null]}
      >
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
              maxHeight: maxPanelHeight,
              backgroundColor: theme.liquidGlass.sheetFill,
              borderTopLeftRadius: theme.radius.resultPanelTop,
              borderTopRightRadius: theme.radius.resultPanelTop,
              borderTopWidth: theme.liquidGlass.rimWidth,
              borderLeftWidth: StyleSheet.hairlineWidth,
              borderRightWidth: StyleSheet.hairlineWidth,
              borderTopColor: theme.liquidGlass.rimColor,
              borderLeftColor: theme.liquidGlass.sideRimColor,
              borderRightColor: theme.liquidGlass.sideRimColor,
              paddingHorizontal: theme.space.screenX,
              paddingTop: theme.space.sm,
              paddingBottom: activeKeyboardHeight > 0 ? theme.space.md : Math.max(theme.space.xl, insets.bottom + theme.space.md),
              gap: theme.space.md,
              boxShadow: theme.liquidGlass.sheetShadow,
            },
          ]}
        >
          {Platform.OS === 'ios' ? (
            <BlurView intensity={theme.liquidGlass.blurHero} tint="light" style={StyleSheet.absoluteFill} />
          ) : null}
          <LinearGradient
            colors={[...theme.gradients.canvas]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, styles.tintLayer]}
          />
          <LinearGradient
            colors={[...theme.liquidGlass.topReflectColors]}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            pointerEvents="none"
            style={styles.topReflect}
          />
          <View style={[styles.grabber, { backgroundColor: theme.colors.primaryTint, borderRadius: theme.radius.pill }]} />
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
  panel: { marginTop: 'auto', overflow: 'hidden', position: 'relative' },
  tintLayer: { opacity: 0.72 },
  topReflect: { position: 'absolute', top: 0, left: 0, right: 0, height: 22 },
  grabber: { alignSelf: 'center', width: 38, height: 5 },
});
