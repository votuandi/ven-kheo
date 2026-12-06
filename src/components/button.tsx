import { Platform, Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme, type Theme } from '@/theme';

export type ButtonVariant = 'primary' | 'accent' | 'outlineOnPrimary' | 'outline';

type Props = {
  label: string;
  onPress: () => void;
  /**
   * primary: nút chính trên nền màn (xanh đậm, cao 54).
   * accent: nút vàng trong khối kết quả (Lưu).
   * outlineOnPrimary: nút viền trắng trong khối kết quả (Chia sẻ, Tính ngược).
   * outline: nút phụ viền xanh trên nền màn, đi cùng một nút primary (Lưu thành bản mới).
   */
  variant?: ButtonVariant;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

function variantStyle(theme: Theme, variant: ButtonVariant) {
  switch (variant) {
    case 'primary':
      return {
        container: {
          backgroundColor: theme.colors.primarySurface,
          minHeight: theme.size.primaryButtonHeight,
          boxShadow: theme.elevation.raised,
        },
        text: { ...theme.type.buttonLarge, color: theme.colors.onPrimary },
        ripple: theme.colors.primaryDeep,
      };
    case 'accent':
      return {
        container: { backgroundColor: theme.colors.gold, minHeight: theme.size.buttonHeight },
        text: { ...theme.type.bodyStrong, color: theme.colors.text },
        ripple: theme.colors.goldDeep,
      };
    case 'outlineOnPrimary':
      return {
        container: {
          minHeight: theme.size.buttonHeight,
          borderWidth: theme.glass.onPrimaryBorderWidth,
          borderColor: theme.glass.onPrimaryBorderColor,
        },
        text: { ...theme.type.bodyStrong, color: theme.colors.onPrimary },
        ripple: theme.glass.onPrimaryFill,
      };
    case 'outline':
      return {
        container: {
          minHeight: theme.size.primaryButtonHeight,
          borderWidth: theme.glass.onPrimaryBorderWidth,
          borderColor: theme.colors.primary,
        },
        text: { ...theme.type.buttonLarge, color: theme.colors.link },
        ripple: theme.colors.primaryTint,
      };
  }
}

export function Button({ label, onPress, variant = 'primary', disabled = false, style, testID }: Props) {
  const theme = useTheme();
  const v = variantStyle(theme, variant);

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      android_ripple={{ color: v.ripple }}
      style={({ pressed }) => [
        styles.base,
        { borderRadius: theme.radius.button, paddingHorizontal: theme.space.lg },
        v.container,
        // Android có hiệu ứng gợn sóng; iOS làm mờ nhẹ khi chạm.
        pressed && Platform.OS !== 'android' ? styles.pressed : null,
        disabled ? styles.disabled : null,
        style,
      ]}
    >
      <Text style={[v.text, styles.label]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  label: { textAlign: 'center' },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.5 },
});
