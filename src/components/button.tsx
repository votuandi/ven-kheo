import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Platform, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme, type Theme } from '@/theme';

export type ButtonVariant = 'primary' | 'accent' | 'outlineOnPrimary' | 'outline';
export type ButtonTone = 'blue' | 'green' | 'gold';

type Props = {
  label: string;
  onPress: () => void;
  /**
   * primary: nút chính Liquid Glass nổi khối theo tông màu tiện ích (mặc định xanh dương, cao 54).
   * accent: nút Liquid Glass vàng cam đồng tiền nổi khối trong khối kết quả (Lưu).
   * outlineOnPrimary: nút kính mờ viền sáng trong khối kết quả (Chia sẻ, Tính ngược).
   * outline: nút phụ kính mờ trong suốt trên nền màn, đi cùng nút primary.
   */
  variant?: ButtonVariant;
  /** Tông màu của nút `primary` (xanh dương, xanh lá, vàng cam). */
  tone?: ButtonTone;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

function variantStyle(theme: Theme, variant: ButtonVariant, tone: ButtonTone) {
  switch (variant) {
    case 'primary': {
      const surface =
        tone === 'green' ? theme.colors.greenSurface : tone === 'gold' ? theme.colors.goldSurface : theme.colors.primarySurface;
      const ripple =
        tone === 'green' ? theme.colors.greenDeep : tone === 'gold' ? theme.colors.goldDeep : theme.colors.primaryDeep;
      const shadow =
        tone === 'green'
          ? theme.liquidGlass.greenShadow
          : tone === 'gold'
            ? theme.liquidGlass.goldShadow
            : theme.liquidGlass.pillSelectedShadow;
      return {
        container: {
          backgroundColor: surface,
          minHeight: theme.size.primaryButtonHeight,
          borderWidth: theme.liquidGlass.rimWidth,
          borderTopColor: theme.liquidGlass.rimColor,
          borderLeftColor: theme.liquidGlass.sideRimColor,
          borderRightColor: theme.liquidGlass.sideRimColor,
          borderBottomColor: theme.liquidGlass.bottomRimColor,
          boxShadow: shadow,
        },
        text: { ...theme.type.buttonLarge, color: theme.colors.onPrimary },
        ripple,
        blur: false,
      };
    }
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

export function Button({ label, onPress, variant = 'primary', tone = 'blue', disabled = false, style, testID }: Props) {
  const theme = useTheme();
  const v = variantStyle(theme, variant, tone);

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
        locations={[0, 0.45, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
      />
      <View
        pointerEvents="none"
        style={[styles.topEdgeGleam, { backgroundColor: theme.liquidGlass.rimColor }]}
      />
      <Text style={[v.text, styles.label]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', position: 'relative' },
  topEdgeGleam: { position: 'absolute', top: 0, left: 14, right: 14, height: 1, opacity: 0.65 },
  label: { textAlign: 'center' },
  pressed: { opacity: 0.88, transform: [{ scale: 0.97 }] },
  disabled: { opacity: 0.5 },
});
