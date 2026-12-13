import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { fontFamilies, useTheme } from '@/theme';

export type FilterChipAccent = 'blue' | 'green' | 'gold';

type Props = {
  label: string;
  selected: boolean;
  onPress: () => void;
  testID: string;
  /** Tông màu chủ đề khi chọn (xanh dương, xanh lá, vàng cam đồng tiền) để phân biệt khi có nhiều hàng chip liên tiếp. */
  accent?: FilterChipAccent;
};

/** Một chip lọc Liquid Glass nổi khối trong suốt: viền bắt sáng mảnh tự nhiên, không đổ bóng gắt. */
export function FilterChip({ label, selected, onPress, testID, accent = 'blue' }: Props) {
  const theme = useTheme();
  const activeBg =
    accent === 'green'
      ? theme.colors.freshAccent
      : accent === 'gold'
        ? theme.colors.gold
        : theme.colors.primarySurface;
  const activeText = accent === 'gold' ? theme.colors.text : theme.colors.onPrimary;
  const idleSideRim =
    accent === 'green'
      ? theme.colors.freshAccentTint
      : accent === 'gold'
        ? theme.colors.goldTint
        : theme.liquidGlass.sideRimColor;

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      android_ripple={{ color: theme.colors.primaryTint, borderless: false }}
      style={({ pressed }) => [
        styles.chip,
        {
          minHeight: theme.size.touchMin - 4,
          paddingHorizontal: theme.space.md + 4,
          borderRadius: theme.radius.pill,
          borderWidth: theme.liquidGlass.rimWidth,
        },
        selected
          ? {
              backgroundColor: activeBg,
              borderTopColor: theme.liquidGlass.rimColor,
              borderLeftColor: theme.liquidGlass.sideRimColor,
              borderRightColor: theme.liquidGlass.sideRimColor,
              borderBottomColor: theme.liquidGlass.bottomRimColor,
              boxShadow: theme.liquidGlass.pillShadow,
            }
          : {
              backgroundColor: theme.liquidGlass.pillFill,
              borderTopColor: theme.liquidGlass.rimColor,
              borderLeftColor: idleSideRim,
              borderRightColor: idleSideRim,
              borderBottomColor: theme.liquidGlass.bottomRimColor,
              boxShadow: theme.liquidGlass.pillShadow,
            },
        pressed ? styles.pressed : null,
      ]}
    >
      {!selected && Platform.OS === 'ios' ? (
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
        style={[styles.topGleam, { backgroundColor: theme.liquidGlass.rimColor }]}
      />
      <Text
        style={[
          theme.type.notice,
          { fontFamily: fontFamilies[selected ? 600 : 500], color: selected ? activeText : theme.colors.text },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { justifyContent: 'center', overflow: 'hidden', position: 'relative' },
  topGleam: { position: 'absolute', top: 0, left: 12, right: 12, height: 1, opacity: 0.65 },
  pressed: { opacity: 0.88, transform: [{ scale: 0.96 }] },
});
