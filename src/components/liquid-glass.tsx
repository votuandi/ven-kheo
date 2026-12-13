import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { memo, type ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

const SHEEN_LOCATIONS = [0, 0.45, 1] as const;
const GRADIENT_START = { x: 0.5, y: 0 } as const;
const GRADIENT_END = { x: 0.5, y: 1 } as const;

export type LiquidGlassVariant = 'card' | 'pill' | 'dock' | 'hero';
export type LiquidGlassTone = 'clear' | 'blue' | 'green' | 'gold';

type Props = {
  children: ReactNode;
  variant?: LiquidGlassVariant;
  tone?: LiquidGlassTone;
  radius?: number;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * Bề mặt Liquid Glass nổi khối 3D có hướng ánh sáng (tham khảo luna-calendar):
 * viền mảnh 1px sáng ở cạnh trên, mờ nhẹ hai bên, tối nhẹ cạnh đáy kết hợp ánh phản chiếu đỉnh
 * và bóng đổ mềm tạo chiều sâu tự nhiên.
 */
export const LiquidGlassView = memo(function LiquidGlassView({
  children,
  variant = 'card',
  tone = 'clear',
  radius,
  style,
  contentStyle,
  testID,
}: Props) {
  const theme = useTheme();
  const resolvedRadius =
    radius ??
    (variant === 'dock' || variant === 'pill'
      ? theme.radius.pill
      : variant === 'hero'
        ? theme.radius.card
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
    tone === 'green'
      ? theme.liquidGlass.greenShadow
      : tone === 'gold'
        ? theme.liquidGlass.goldShadow
        : tone === 'blue'
          ? theme.liquidGlass.blueShadow
          : variant === 'dock'
            ? theme.tabBar.dockShadow
            : variant === 'hero'
              ? theme.liquidGlass.heroShadow
              : variant === 'pill'
                ? theme.liquidGlass.pillShadow
                : theme.liquidGlass.cardShadow;

  const baseFill =
    tone === 'green'
      ? theme.liquidGlass.greenFill
      : tone === 'gold'
        ? theme.liquidGlass.goldFill
        : tone === 'blue'
          ? theme.liquidGlass.blueFill
          : variant === 'dock'
            ? Platform.OS === 'ios'
              ? theme.tabBar.dockFill
              : theme.liquidGlass.sheetFill
            : variant === 'pill'
              ? theme.liquidGlass.pillFill
              : theme.liquidGlass.cardFill;

  const sideRim =
    tone === 'green'
      ? theme.liquidGlass.greenSideRimColor
      : tone === 'gold'
        ? theme.liquidGlass.goldSideRimColor
        : tone === 'blue'
          ? theme.liquidGlass.blueSideRimColor
          : theme.liquidGlass.sideRimColor;

  const bottomRim =
    tone === 'green'
      ? theme.liquidGlass.greenBottomRimColor
      : tone === 'gold'
        ? theme.liquidGlass.goldBottomRimColor
        : tone === 'blue'
          ? theme.liquidGlass.blueBottomRimColor
          : theme.liquidGlass.bottomRimColor;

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
            borderLeftColor: sideRim,
            borderRightColor: sideRim,
            borderBottomColor: bottomRim,
          },
        ]}
      >
        {Platform.OS === 'ios' ? (
          <BlurView intensity={blurIntensity} tint="light" style={StyleSheet.absoluteFill} />
        ) : null}
        <LinearGradient
          colors={[...theme.liquidGlass.sheenColors]}
          locations={SHEEN_LOCATIONS}
          start={GRADIENT_START}
          end={GRADIENT_END}
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
        />
        <View
          pointerEvents="none"
          style={[styles.topReflect, { backgroundColor: theme.liquidGlass.rimColor }]}
        />
        <View style={[styles.content, contentStyle]}>{children}</View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  outer: { overflow: 'visible' },
  clip: { overflow: 'hidden' },
  topReflect: {
    position: 'absolute',
    top: 0,
    left: 16,
    right: 16,
    height: 1,
    opacity: 0.7,
  },
  content: { position: 'relative' },
});
