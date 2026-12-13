import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Platform, Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme, type Theme } from '@/theme';

export type ButtonVariant = 'primary' | 'accent' | 'outlineOnPrimary' | 'outline';

type Props = {
  label: string;
  onPress: () => void;
  /**
   * primary: nút chính Liquid Glass xanh dương nổi khối (cao 54).
   * accent: nút Liquid Glass vàng cam đồng tiền nổi khối trong khối kết quả (Lưu).
   * outlineOnPrimary: nút kính mờ viền sáng trong khối kết quả (Chia sẻ, Tính ngược).
   * outline: nút phụ kính mờ trong suốt trên nền màn, đi cùng nút primary.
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
          borderWidth: theme.liquidGlass.rimWidth,
          borderTopColor: theme.liquidGlass.rimColor,
          borderLeftColor: theme.liquidGlass.sideRimColor,
          borderRightColor: theme.liquidGlass.sideRimColor,
          borderBottomColor: theme.liquidGlass.bottomRimColor,
          boxShadow: theme.elevation.raised,
        },
        text: { ...theme.type.buttonLarge, color: theme.colors.onPrimary },
        ripple: theme.colors.primaryDeep,
        blur: false,
      };
    case 'accent':
      return {
        container: {
          backgroundColor: theme.colors.gold,
          minHeight: theme.size.buttonHeight,
          borderWidth: theme.liquidGlass.rimWidth,
          borderTopColor: theme.liquidGlass.rimColor,
          borderLeftColor: theme.liquidGlass.sideRimColor,
          borderRightColor: theme.liquidGlass.sideRimColor,
          borderBottomColor: theme.liquidGlass.bottomRimColor,
          boxShadow: theme.liquidGlass.pillShadow,
        },
        text: { ...theme.type.bodyStrong, color: theme.colors.text },
        ripple: theme.colors.goldDeep,
        blur: false,
      };
    case 'outlineOnPrimary':
      return {
        container: {
          backgroundColor: theme.glass.onPrimaryFill,
          minHeight: theme.size.buttonHeight,
          borderWidth: theme.liquidGlass.rimWidth,
          borderTopColor: theme.liquidGlass.rimColor,
          borderLeftColor: theme.glass.onPrimaryBorderColor,
          borderRightColor: theme.glass.onPrimaryBorderColor,
          borderBottomColor: theme.liquidGlass.bottomRimColor,
        },
        text: { ...theme.type.bodyStrong, color: theme.colors.onPrimary },
        ripple: theme.glass.onPrimaryFill,
        blur: true,
      };
    case 'outline':
      return {
        container: {
          backgroundColor: theme.liquidGlass.pillFill,
          minHeight: theme.size.primaryButtonHeight,
          borderWidth: theme.liquidGlass.rimWidth,
          borderTopColor: theme.liquidGlass.rimColor,
          borderLeftColor: theme.liquidGlass.pillSelectedBorder,
          borderRightColor: theme.liquidGlass.pillSelectedBorder,
          borderBottomColor: theme.liquidGlass.bottomRimColor,
          boxShadow: theme.liquidGlass.pillShadow,
        },
        text: { ...theme.type.buttonLarge, color: theme.colors.link },
        ripple: theme.colors.primaryTint,
        blur: true,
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
        pressed && !disabled ? styles.pressed : null,
        disabled ? styles.disabled : null,
        style,
      ]}
    >
      {v.blur && Platform.OS === 'ios' ? (
        <BlurView intensity={theme.liquidGlass.blurPill} tint="light" style={StyleSheet.absoluteFill} />
      ) : null}
      <LinearGradient
        colors={[...theme.liquidGlass.sheenColors]}
        locations={[0, 0.48, 1]}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={[...theme.liquidGlass.topReflectColors]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        pointerEvents="none"
        style={styles.topReflect}
      />
      <Text style={[v.text, styles.label]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', position: 'relative' },
  topReflect: { position: 'absolute', top: 0, left: 0, right: 0, height: 16 },
  label: { textAlign: 'center' },
  pressed: { opacity: 0.86, transform: [{ scale: 0.97 }] },
  disabled: { opacity: 0.5 },
});
