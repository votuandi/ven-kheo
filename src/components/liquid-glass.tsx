import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

export type LiquidGlassVariant = 'card' | 'pill' | 'dock' | 'hero';

type Props = {
  children: ReactNode;
  variant?: LiquidGlassVariant;
  radius?: number;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * Bề mặt Liquid Glass nổi khối 3D có hướng ánh sáng (tham khảo luna-calendar):
 * viền mảnh 1px sáng ở cạnh trên, mờ nhẹ hai bên, tối nhẹ cạnh đáy kết hợp dải phản chiếu cong phía trên
 * và bóng đổ mềm tạo chiều sâu mà không cần viền dày.
 */
export function LiquidGlassView({ children, variant = 'card', radius, style, contentStyle, testID }: Props) {
  const theme = useTheme();
  const resolvedRadius =
    radius ??
    (variant === 'dock' || variant === 'pill'
      ? theme.radius.pill
      : variant === 'hero'
        ? theme.radius.resultPanelTop
        : theme.radius.card);

  const blurIntensity =
    variant === 'dock'
      ? theme.liquidGlass.blurDock
      : variant === 'hero'
        ? theme.liquidGlass.blurHero
        : variant === 'pill'
          ? theme.liquidGlass.blurPill
          : theme.liquidGlass.blurCard;

  const boxShadow =
    variant === 'dock'
      ? theme.tabBar.dockShadow
      : variant === 'hero'
        ? theme.liquidGlass.heroShadow
        : variant === 'pill'
          ? theme.liquidGlass.pillShadow
          : theme.liquidGlass.cardShadow;

  const baseFill =
    variant === 'dock'
      ? theme.tabBar.dockFill
      : variant === 'pill'
        ? theme.liquidGlass.pillFill
        : theme.liquidGlass.cardFill;

  return (
    <View
      testID={testID}
      style={[
        styles.outer,
        {
          borderRadius: resolvedRadius,
          boxShadow,
        },
        style,
      ]}
    >
      <View
        style={[
          styles.clip,
          {
            borderRadius: resolvedRadius,
            backgroundColor: baseFill,
            borderWidth: theme.liquidGlass.rimWidth,
            borderTopColor: theme.liquidGlass.rimColor,
            borderLeftColor: theme.liquidGlass.sideRimColor,
            borderRightColor: theme.liquidGlass.sideRimColor,
            borderBottomColor: theme.liquidGlass.bottomRimColor,
          },
        ]}
      >
        {Platform.OS === 'ios' || variant === 'dock' ? (
          <BlurView intensity={blurIntensity} tint="light" style={StyleSheet.absoluteFill} />
        ) : null}
        <LinearGradient
          colors={[...theme.liquidGlass.sheenColors]}
          locations={[0, 0.48, 1]}
          start={{ x: 0.1, y: 0 }}
          end={{ x: 0.9, y: 1 }}
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
        />
        {/* Dải phản chiếu ánh sáng cong trên đỉnh bề mặt kính kiểu luna-calendar */}
        <LinearGradient
          colors={[...theme.liquidGlass.topReflectColors]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          pointerEvents="none"
          style={styles.topReflect}
        />
        <View style={[styles.content, contentStyle]}>{children}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { overflow: 'visible' },
  clip: { overflow: 'hidden' },
  topReflect: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 18,
  },
  content: { position: 'relative' },
});
