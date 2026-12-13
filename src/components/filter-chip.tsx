import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Platform, Pressable, StyleSheet, Text } from 'react-native';

import { fontFamilies, useTheme } from '@/theme';

type Props = { label: string; selected: boolean; onPress: () => void; testID: string };

/** Một chip lọc Liquid Glass nổi khối trong suốt: đang chọn đổi sắc xanh dương nổi khối, còn lại kính mờ vát sáng 4 cạnh. */
export function FilterChip({ label, selected, onPress, testID }: Props) {
  const theme = useTheme();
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
          minHeight: theme.size.touchMin,
          paddingHorizontal: theme.space.md + 4,
          borderRadius: theme.radius.pill,
          borderWidth: theme.liquidGlass.rimWidth,
        },
        selected
          ? {
              backgroundColor: theme.colors.primarySurface,
              borderTopColor: theme.liquidGlass.rimColor,
              borderLeftColor: theme.liquidGlass.sideRimColor,
              borderRightColor: theme.liquidGlass.sideRimColor,
              borderBottomColor: theme.liquidGlass.bottomRimColor,
              boxShadow: theme.liquidGlass.pillSelectedShadow,
            }
          : {
              backgroundColor: theme.liquidGlass.pillFill,
              borderTopColor: theme.liquidGlass.rimColor,
              borderLeftColor: theme.liquidGlass.sideRimColor,
              borderRightColor: theme.liquidGlass.sideRimColor,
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
      <Text
        style={[
          theme.type.notice,
          { fontFamily: fontFamilies[selected ? 600 : 500], color: selected ? theme.colors.onPrimary : theme.colors.text },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { justifyContent: 'center', overflow: 'hidden', position: 'relative' },
  topReflect: { position: 'absolute', top: 0, left: 0, right: 0, height: 14 },
  pressed: { opacity: 0.86, transform: [{ scale: 0.96 }] },
});
