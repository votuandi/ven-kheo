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
 * Bề mặt Liquid Glass: kết hợp lớp làm mờ nền (BlurView), ánh phản chiếu đỉnh kính (LinearGradient)
 * và viền sáng hai lớp tạo chiều sâu nổi khối mượt mà trên cả iOS lẫn Android.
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
            borderColor: theme.liquidGlass.rimColor,
            borderWidth: theme.liquidGlass.rimWidth,
          },
        ]}
      >
        {Platform.OS === 'ios' || variant === 'dock' ? (
          <BlurView intensity={blurIntensity} tint="light" style={StyleSheet.absoluteFill} />
        ) : null}
        <LinearGradient
          colors={[...theme.liquidGlass.sheenColors]}
          locations={[0, 0.42, 1]}
          start={{ x: 0.05, y: 0 }}
          end={{ x: 0.95, y: 1 }}
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
        />
        <View style={[styles.content, contentStyle]}>{children}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { overflow: 'visible' },
  clip: { overflow: 'hidden' },
  content: { position: 'relative' },
});
