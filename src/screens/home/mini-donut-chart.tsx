import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';

import { useTheme } from '@/theme';

export type DonutSlice = {
  id: string;
  label: string;
  value: number;
  color: string;
};

type Props = {
  slices: readonly DonutSlice[];
  total: number;
  size?: number;
  strokeWidth?: number;
  centerLabel: string;
  centerSublabel?: string;
};

/** Biểu đồ tròn (donut) bằng SVG cho slide Dashboard chi tiêu trên Trang chủ. */
export function MiniDonutChart({
  slices,
  total,
  size = 118,
  strokeWidth = 15,
  centerLabel,
  centerSublabel,
}: Props) {
  const theme = useTheme();
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const cx = size / 2;
  const cy = size / 2;

  const segments = (total > 0 ? slices.filter((s) => s.value > 0) : []).reduce<
    { id: string; color: string; dashLength: number; dashOffset: number; nextStart: number }[]
  >((acc, slice) => {
    const start = acc.length > 0 ? (acc[acc.length - 1]?.nextStart ?? 0) : 0;
    const fraction = slice.value / total;
    acc.push({
      id: slice.id,
      color: slice.color,
      dashLength: Math.max(fraction * circumference - 2, 2),
      dashOffset: -(start * circumference),
      nextStart: start + fraction,
    });
    return acc;
  }, []);

  return (
    <View style={[styles.wrap, { width: size, height: size }]} testID="hero-expense-donut">
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Circle
          cx={cx}
          cy={cy}
          r={radius}
          stroke={theme.colors.divider}
          strokeWidth={strokeWidth}
          fill="none"
        />
        {segments.length > 0 ? (
          <G rotation={-90} origin={`${cx}, ${cy}`}>
            {segments.map((seg) => (
              <Circle
                key={seg.id}
                cx={cx}
                cy={cy}
                r={radius}
                stroke={seg.color}
                strokeWidth={strokeWidth}
                strokeDasharray={`${seg.dashLength} ${circumference}`}
                strokeDashoffset={seg.dashOffset}
                strokeLinecap="round"
                fill="none"
              />
            ))}
          </G>
        ) : null}
      </Svg>
      <View style={styles.center} pointerEvents="none">
        <Text numberOfLines={1} style={[theme.type.compactTitle, { color: theme.colors.text }]}>
          {centerLabel}
        </Text>
        {centerSublabel ? (
          <Text numberOfLines={1} style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
            {centerSublabel}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', position: 'relative' },
  center: { position: 'absolute', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
});
