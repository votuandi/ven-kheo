import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

type Metric = { label: string; value: string };

type Props = {
  /** Nhãn của số chính, ví dụ "Lãi thật mỗi đơn". */
  label: string;
  /** Số chính đã định dạng (kèm dấu + hoặc −) bởi src/core/money.ts. Bỏ trống thì hiện `message`. */
  value?: string;
  /** Hướng dẫn thay cho con số khi chưa đủ dữ liệu, ví dụ "Nhập giá bán và giá vốn để xem lãi thật." */
  message?: string;
  /** `negative`: kết quả lỗ, nền đổi sang màu cảnh báo. Lỗ còn phải có chữ và dấu trừ, không chỉ màu. */
  tone?: 'default' | 'negative';
  /** Tông màu chủ đạo của tiện ích khi `tone` là `default` (xanh dương, xanh lá hoặc vàng cam). */
  accent?: 'blue' | 'green' | 'gold';
  /** Chạm phần số và tóm tắt, ví dụ để mở từng dòng cộng trừ. */
  onPress?: () => void;
  /** Đang mở phần `details`; báo cho trình đọc màn hình. */
  expanded?: boolean;
  /** Nội dung mở rộng dưới dòng tóm tắt, ví dụ từng dòng cộng trừ. */
  details?: ReactNode;
  /** Chỉ số phụ bên phải, ví dụ biên lãi. */
  secondary?: Metric;
  /** Dòng tóm tắt dưới số chính. */
  summary?: ReactNode;
  /** Hàng nút, thường là Button variant accent và outlineOnPrimary. */
  actions?: ReactNode;
  testID?: string;
};

/** Khối kết quả xanh dính đáy màn tính: dấu ấn thương hiệu, giữ đúng mockup. */
export function ResultPanel({
  label,
  value,
  message,
  tone = 'default',
  accent = 'blue',
  onPress,
  expanded,
  details,
  secondary,
  summary,
  actions,
  testID,
}: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const muted = { color: theme.colors.onPrimaryMuted };
  const hasValue = value !== undefined;

  const headline = hasValue ? (
    <View style={[styles.headline, { gap: theme.space.md }]}>
      <View style={[styles.main, { gap: theme.space.xxs }]}>
        <Text style={[theme.type.resultLabel, muted]}>{label}</Text>
        <Text
          testID={testID ? `${testID}-value` : undefined}
          style={[theme.type.display, styles.number, { color: theme.colors.onPrimary }]}
          adjustsFontSizeToFit
          numberOfLines={1}
        >
          {value}
        </Text>
      </View>
      {secondary ? (
        <View style={[styles.side, { gap: theme.space.xxs, paddingBottom: theme.space.xs }]}>
          <Text style={[theme.type.resultLabel, muted]}>{secondary.label}</Text>
          <Text
            testID={testID ? `${testID}-secondary` : undefined}
            style={[theme.type.screenTitle, styles.number, { color: theme.colors.onPrimaryHighlight }]}
          >
            {secondary.value}
          </Text>
        </View>
      ) : null}
    </View>
  ) : (
    <Text testID={testID ? `${testID}-message` : undefined} style={[theme.type.bodyStrong, { color: theme.colors.onPrimary }]}>
      {message}
    </Text>
  );
  const summaryRow = hasValue && summary ? <View style={styles.row}>{summary}</View> : null;

  return (
    <View
      testID={testID}
      accessibilityLiveRegion="polite"
      style={[
        styles.panel,
        {
          backgroundColor:
            tone === 'negative'
              ? theme.colors.negative
              : accent === 'green'
                ? theme.colors.greenSurface
                : accent === 'gold'
                  ? theme.colors.goldSurface
                  : theme.colors.primarySurface,
          borderTopLeftRadius: theme.radius.resultPanelTop,
          borderTopRightRadius: theme.radius.resultPanelTop,
          borderTopWidth: theme.liquidGlass.rimWidth,
          borderLeftWidth: StyleSheet.hairlineWidth,
          borderRightWidth: StyleSheet.hairlineWidth,
          borderTopColor: theme.liquidGlass.rimColor,
          borderLeftColor: theme.liquidGlass.sideRimColor,
          borderRightColor: theme.liquidGlass.sideRimColor,
          paddingHorizontal: theme.space.xl,
          paddingTop: theme.space.xl,
          paddingBottom: Math.max(theme.space.xxl, insets.bottom + theme.space.md),
          gap: theme.space.md,
          boxShadow: theme.elevation.raised,
        },
      ]}
    >
      <LinearGradient
        colors={[...theme.liquidGlass.sheenColors]}
        locations={[0, 0.45, 1]}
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
      {onPress && hasValue ? (
        <Pressable
          testID={testID ? `${testID}-toggle` : undefined}
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          onPress={onPress}
          style={{ gap: theme.space.md }}
        >
          {headline}
          {summaryRow}
        </Pressable>
      ) : (
        <>
          {headline}
          {summaryRow}
        </>
      )}
      {hasValue && details ? details : null}
      {actions ? <View style={[styles.row, { gap: theme.space.sm }]}>{actions}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { marginTop: 'auto', overflow: 'hidden', position: 'relative' },
  topReflect: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 18,
  },
  headline: { flexDirection: 'row', alignItems: 'flex-end' },
  main: { flexGrow: 1, flexShrink: 1 },
  side: { alignItems: 'flex-end' },
  number: { fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row' },
});
