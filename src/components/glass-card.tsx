import { Children, Fragment, isValidElement, type ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

type Props = {
  children: ReactNode;
  /** Ngăn các dòng bằng đường mảnh, như nhóm ô nhập trong mockup. */
  separated?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * Thẻ kính: gom các dòng liên quan vào một bề mặt.
 * Android dùng nền đặc từ theme vì làm mờ nền tốn hiệu năng; iOS dùng lớp phủ trong suốt
 * của tokens. Hiệu ứng kính thật trên iOS (expo-glass-effect) thêm khi có máy Mac để kiểm.
 */
export function GlassCard({ children, separated = false, style, testID }: Props) {
  const theme = useTheme();
  const items = Children.toArray(children).filter(isValidElement);

  return (
    <View
      testID={testID}
      style={[
        styles.card,
        {
          backgroundColor: Platform.OS === 'android' ? theme.glass.solidFill : theme.glass.fill,
          borderColor: theme.glass.borderColor,
          borderWidth: theme.glass.borderWidth,
          borderRadius: theme.radius.card,
          paddingHorizontal: theme.space.cardX,
          boxShadow: theme.elevation.card,
        },
        style,
      ]}
    >
      {separated
        ? items.map((child, index) => (
            <Fragment key={child.key ?? index}>
              {index > 0 ? (
                <View
                  testID="glass-card-divider"
                  style={{ height: StyleSheet.hairlineWidth, backgroundColor: theme.colors.divider }}
                />
              ) : null}
              {child}
            </Fragment>
          ))
        : children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { overflow: 'visible' },
});
