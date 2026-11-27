import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

type Metric = { label: string; value: string };

type Props = {
  /** Nhãn của số chính, ví dụ "Lãi thật mỗi đơn". */
  label: string;
  /** Số chính đã định dạng (kèm dấu + hoặc −) bởi src/core/money.ts. */
  value: string;
  /** Chỉ số phụ bên phải, ví dụ biên lãi. */
  secondary?: Metric;
  /** Dòng tóm tắt dưới số chính. */
  summary?: ReactNode;
  /** Hàng nút, thường là Button variant accent và outlineOnPrimary. */
  actions?: ReactNode;
  testID?: string;
};

/** Khối kết quả xanh dính đáy màn tính: dấu ấn thương hiệu, giữ đúng mockup. */
export function ResultPanel({ label, value, secondary, summary, actions, testID }: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const muted = { color: theme.colors.onPrimaryMuted };

  return (
    <View
      testID={testID}
      accessibilityLiveRegion="polite"
      style={[
        styles.panel,
        {
          backgroundColor: theme.colors.primarySurface,
          borderTopLeftRadius: theme.radius.resultPanelTop,
          borderTopRightRadius: theme.radius.resultPanelTop,
          paddingHorizontal: theme.space.xl,
          paddingTop: theme.space.xl,
          paddingBottom: Math.max(theme.space.xxl, insets.bottom + theme.space.md),
          gap: theme.space.md,
          boxShadow: theme.elevation.raised,
        },
      ]}
    >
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
            <Text style={[theme.type.screenTitle, styles.number, { color: theme.colors.onPrimaryHighlight }]}>
              {secondary.value}
            </Text>
          </View>
        ) : null}
      </View>
      {summary ? <View style={styles.row}>{summary}</View> : null}
      {actions ? <View style={[styles.row, { gap: theme.space.sm }]}>{actions}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { marginTop: 'auto' },
  headline: { flexDirection: 'row', alignItems: 'flex-end' },
  main: { flexGrow: 1, flexShrink: 1 },
  side: { alignItems: 'flex-end' },
  number: { fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row' },
});
