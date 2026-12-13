import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Platform, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

type Props = {
  value: boolean;
  onValueChange: (next: boolean) => void;
  disabled?: boolean;
  testID?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  accent?: 'green' | 'primary' | 'gold';
};

/**
 * Công tắc Liquid Glass trong suốt nổi khối 3D (tham khảo luna-calendar):
 * rãnh kính mờ vát sáng 4 cạnh, bật lên sắc xanh lá tươi chủ đạo,
 * nút trượt tròn trắng nổi khối có điểm bắt sáng phía trên và bóng đổ mềm.
 */
export function LiquidGlassSwitch({
  value,
  onValueChange,
  disabled = false,
  testID,
  accessibilityLabel,
  style,
  accent = 'green',
}: Props) {
  const theme = useTheme();
  // Truyền kèm value & onValueChange để các test dùng fireEvent(el, 'valueChange', ...) tiếp tục hoạt động.
  const compatProps = { value, onValueChange } as Record<string, unknown>;

  const activeTrack =
    accent === 'gold'
      ? theme.colors.goldSurface
      : accent === 'primary'
        ? theme.colors.primarySurface
        : theme.colors.greenSurface;
  const trackBg = value ? activeTrack : theme.liquidGlass.pillFill;

  return (
    <Pressable
      {...compatProps}
      testID={testID}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled }}
      onPress={() => onValueChange(!value)}
      style={({ pressed }) => [
        styles.shell,
        {
          borderTopColor: value ? theme.liquidGlass.rimColor : theme.liquidGlass.rimColor,
          borderLeftColor: value ? theme.liquidGlass.sideRimColor : theme.liquidGlass.sideRimColor,
          borderRightColor: value ? theme.liquidGlass.sideRimColor : theme.liquidGlass.sideRimColor,
          borderBottomColor: theme.liquidGlass.bottomRimColor,
          boxShadow: value ? theme.liquidGlass.pillSelectedShadow : theme.liquidGlass.pillShadow,
          opacity: disabled ? 0.45 : pressed ? 0.88 : 1,
          transform: [{ scale: pressed && !disabled ? 0.96 : 1 }],
        },
        style,
      ]}
    >
      <View style={[styles.track, { backgroundColor: trackBg }]}>
        {Platform.OS === 'ios' ? (
          <BlurView intensity={26} tint="light" style={StyleSheet.absoluteFill} />
        ) : null}
        <LinearGradient
          colors={[...theme.liquidGlass.sheenColors]}
          locations={[0, 0.5, 1]}
          start={{ x: 0.1, y: 0 }}
          end={{ x: 0.9, y: 1 }}
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
        />
        <View
          pointerEvents="none"
          style={[styles.trackSheen, { backgroundColor: theme.liquidGlass.rimColor }]}
        />
        <View
          pointerEvents="none"
          style={[
            styles.thumb,
            {
              backgroundColor: theme.colors.onPrimary,
              borderTopColor: theme.colors.onPrimary,
              borderLeftColor: theme.liquidGlass.rimColor,
              borderRightColor: theme.liquidGlass.sideRimColor,
              borderBottomColor: theme.liquidGlass.bottomRimColor,
              boxShadow: theme.liquidGlass.pillShadow,
              transform: [{ translateX: value ? 22 : 0 }],
            },
          ]}
        >
          <View
            style={[
              styles.thumbSpecular,
              { backgroundColor: theme.colors.onPrimaryMuted },
            ]}
          />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shell: {
    width: 54,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  track: {
    flex: 1,
    borderRadius: 16,
    paddingHorizontal: 2,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  trackSheen: {
    position: 'absolute',
    top: 0,
    left: 8,
    right: 8,
    height: 1.5,
    borderRadius: 1,
    opacity: 0.72,
  },
  thumb: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: 2,
  },
  thumbSpecular: {
    width: 12,
    height: 4,
    borderRadius: 2,
    opacity: 0.7,
  },
});
