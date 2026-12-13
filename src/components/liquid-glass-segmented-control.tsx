import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Platform, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { fontFamilies, useTheme } from '@/theme';

type ChangeEvent = { nativeEvent: { selectedSegmentIndex: number; value: string } };

export type LiquidGlassSegmentedControlProps = {
  values: string[];
  selectedIndex?: number;
  onChange?: (event: ChangeEvent) => void;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  /** Chế độ tông nút đang chọn: mặc định xanh dương chủ đạo, hoặc vàng cam đồng tiền. */
  accent?: 'primary' | 'gold';
  /** Giữ tương thích drop-in với @expo/ui SegmentedControl. */
  appearance?: 'light' | 'dark';
  tintColor?: string;
  backgroundColor?: string;
  fontStyle?: Record<string, unknown>;
  activeFontStyle?: Record<string, unknown>;
};

/**
 * Thanh chọn phân đoạn / radio group Liquid Glass trong suốt nổi khối 3D (tham khảo luna-calendar):
 * vỏ kính mờ vát sáng 4 cạnh, mục đang chọn nổi khối có ánh kính phản chiếu và chữ đậm sắc nét.
 * Giữ tương thích hoàn toàn props `values` / `selectedIndex` / `onChange` / `onValueChange`.
 */
export function LiquidGlassSegmentedControl({
  values,
  selectedIndex = 0,
  onChange,
  onValueChange,
  disabled = false,
  accessibilityLabel,
  testID,
  style,
  accent = 'primary',
}: LiquidGlassSegmentedControlProps) {
  const theme = useTheme();
  const activeBg = accent === 'gold' ? theme.colors.gold : theme.colors.primarySurface;
  const activeText = accent === 'gold' ? theme.colors.text : theme.colors.onPrimary;

  return (
    <View
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="tablist"
      style={[
        styles.outer,
        {
          borderRadius: theme.radius.pill,
          boxShadow: theme.liquidGlass.pillShadow,
        },
        style,
      ]}
    >
      <View
        style={[
          styles.track,
          {
            borderRadius: theme.radius.pill,
            backgroundColor: theme.liquidGlass.pillFill,
            borderWidth: theme.liquidGlass.rimWidth,
            borderTopColor: theme.liquidGlass.rimColor,
            borderLeftColor: theme.liquidGlass.sideRimColor,
            borderRightColor: theme.liquidGlass.sideRimColor,
            borderBottomColor: theme.liquidGlass.bottomRimColor,
          },
        ]}
      >
        {Platform.OS === 'ios' ? (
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
        <View
          pointerEvents="none"
          style={[styles.topSheen, { backgroundColor: theme.liquidGlass.rimColor }]}
        />
        <View style={styles.row}>
          {values.map((label, index) => {
            const selected = index === selectedIndex;
            return (
              <Pressable
                key={`${label}-${index}`}
                disabled={disabled}
                accessibilityRole="tab"
                accessibilityState={{ selected, disabled }}
                onPress={() => {
                  onValueChange?.(label);
                  onChange?.({ nativeEvent: { selectedSegmentIndex: index, value: label } });
                }}
                style={({ pressed }) => [
                  styles.segment,
                  {
                    borderRadius: theme.radius.pill,
                    opacity: disabled ? 0.45 : pressed ? 0.84 : 1,
                    transform: [{ scale: pressed && !disabled ? 0.97 : 1 }],
                  },
                ]}
              >
                {selected ? (
                  <View
                    pointerEvents="none"
                    style={[
                      StyleSheet.absoluteFill,
                      styles.activePill,
                      {
                        borderRadius: theme.radius.pill,
                        backgroundColor: activeBg,
                        borderWidth: theme.liquidGlass.rimWidth,
                        borderTopColor: theme.liquidGlass.rimColor,
                        borderLeftColor: theme.liquidGlass.sideRimColor,
                        borderRightColor: theme.liquidGlass.sideRimColor,
                        borderBottomColor: theme.liquidGlass.bottomRimColor,
                        boxShadow: theme.liquidGlass.pillSelectedShadow,
                      },
                    ]}
                  >
                    <LinearGradient
                      colors={[...theme.liquidGlass.sheenColors]}
                      locations={[0, 0.5, 1]}
                      start={{ x: 0.1, y: 0 }}
                      end={{ x: 0.9, y: 1 }}
                      style={StyleSheet.absoluteFill}
                    />
                    <LinearGradient
                      colors={[...theme.liquidGlass.topReflectColors]}
                      start={{ x: 0.5, y: 0 }}
                      end={{ x: 0.5, y: 1 }}
                      style={styles.activeReflect}
                    />
                  </View>
                ) : null}
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.82}
                  style={[
                    theme.type.notice,
                    {
                      fontFamily: fontFamilies[selected ? 700 : 500],
                      color: selected ? activeText : theme.colors.text,
                    },
                  ]}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    overflow: 'visible',
  },
  track: {
    overflow: 'hidden',
    padding: 3,
    position: 'relative',
  },
  topSheen: {
    position: 'absolute',
    top: 0,
    left: 16,
    right: 16,
    height: 1,
    opacity: 0.72,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  segment: {
    flex: 1,
    minHeight: 38,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  activePill: {
    overflow: 'hidden',
  },
  activeReflect: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 14,
  },
});
