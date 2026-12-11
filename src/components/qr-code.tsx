import { memo } from 'react';
import { PixelRatio, View } from 'react-native';

import { darkRuns, QR_QUIET_ZONE, type QrMatrix } from '@/core/qr-matrix';
import { useTheme } from '@/theme';

type Props = {
  matrix: QrMatrix;
  /** Cạnh của mã kể cả vùng trắng, tính bằng point. */
  size: number;
  accessibilityLabel: string;
  testID?: string;
};

/** Mã QR vẽ bằng View: mỗi hàng là các đoạn ô đen liền nhau, đủ nét để quét trên màn hình. */
export const QrCode = memo(function QrCode({ matrix, size, accessibilityLabel, testID }: Props) {
  const theme = useTheme();
  const cells = matrix.length + 2 * QR_QUIET_ZONE;
  const cell = PixelRatio.roundToNearestPixel(size / cells);
  const side = cell * cells;
  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={{ width: side, height: side, padding: cell * QR_QUIET_ZONE, backgroundColor: theme.colors.paper }}
    >
      {matrix.map((row, y) => (
        <View key={y} style={{ height: cell }}>
          {darkRuns(row).map(([x, width]) => (
            <View key={x} style={{ position: 'absolute', left: x * cell, width: width * cell, height: cell, backgroundColor: theme.colors.text }} />
          ))}
        </View>
      ))}
    </View>
  );
});
