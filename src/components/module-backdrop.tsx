import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';

export type ModuleBackdropVariant = 'fresh' | 'canvas' | 'warm';

/**
 * Nền gradient Liquid Glass đồng nhất cho tất cả tiện ích: tông nền mát dịu
 * kèm các hình tròn xanh lá và xanh dương mờ nhẹ cho dịu mắt.
 */
export function ModuleBackdrop({ variant: _variant = 'canvas' }: { variant?: ModuleBackdropVariant }) {
  const theme = useTheme();
  const colors = theme.gradients.canvas;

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
            backgroundColor: theme.colors.canvasOrbMint,
          },
        ]}
      />
      <View
        style={[
          styles.orbMidLeft,
          {
            backgroundColor: theme.colors.canvasOrbSky,
          },
        ]}
      />
      <View
        style={[
          styles.orbBottomRight,
          {
            backgroundColor: theme.colors.canvasOrbMint,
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
