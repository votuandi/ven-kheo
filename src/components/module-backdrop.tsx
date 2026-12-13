import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';

export type ModuleBackdropVariant = 'fresh' | 'canvas' | 'warm';

/**
 * Nền gradient Liquid Glass đồng bộ Trang chủ kèm các quầng màu mờ nhẹ
 * giúp các thẻ kính trong suốt phía trên nổi khối rõ chiều sâu.
 */
export function ModuleBackdrop({ variant = 'fresh' }: { variant?: ModuleBackdropVariant }) {
  const theme = useTheme();
  const colors =
    variant === 'warm'
      ? theme.gradients.heoDatHero
      : variant === 'canvas'
        ? theme.gradients.canvas
        : theme.gradients.helloHero;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient
        colors={[...colors]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View
        style={[
          styles.orbTopRight,
          {
            backgroundColor: variant === 'warm' ? theme.colors.canvasOrbGold : theme.colors.canvasOrbMint,
          },
        ]}
      />
      <View
        style={[
          styles.orbMidLeft,
          {
            backgroundColor: variant === 'warm' ? theme.colors.piggyCoralTint : theme.colors.canvasOrbSky,
          },
        ]}
      />
      <View
        style={[
          styles.orbBottomRight,
          {
            backgroundColor: variant === 'canvas' ? theme.colors.canvasOrbMint : theme.colors.canvasOrbGold,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  orbTopRight: {
    position: 'absolute',
    top: -40,
    right: -46,
    width: 196,
    height: 196,
    borderRadius: 999,
    opacity: 0.55,
  },
  orbMidLeft: {
    position: 'absolute',
    top: 210,
    left: -68,
    width: 184,
    height: 184,
    borderRadius: 999,
    opacity: 0.45,
  },
  orbBottomRight: {
    position: 'absolute',
    bottom: 96,
    right: -54,
    width: 164,
    height: 164,
    borderRadius: 999,
    opacity: 0.38,
  },
});
