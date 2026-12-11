import { Pressable, StyleSheet, Text } from 'react-native';

import { fontFamilies, useTheme } from '@/theme';

type Props = { label: string; selected: boolean; onPress: () => void; testID: string };

/** Một chip lọc trong hàng cuộn ngang: đang chọn thì nền xanh đậm, còn lại viền mảnh. */
export function FilterChip({ label, selected, onPress, testID }: Props) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      android_ripple={{ color: theme.colors.primaryTint, borderless: false }}
      style={[
        styles.chip,
        {
          minHeight: theme.size.touchMin,
          paddingHorizontal: theme.space.md + 2,
          borderRadius: theme.radius.pill,
        },
        selected
          ? { backgroundColor: theme.colors.primarySurface, boxShadow: theme.elevation.raised }
          : { borderWidth: theme.glass.onPrimaryBorderWidth / 1.5, borderColor: theme.colors.primaryTint },
      ]}
    >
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

const styles = StyleSheet.create({ chip: { justifyContent: 'center' } });
