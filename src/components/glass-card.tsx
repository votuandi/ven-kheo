import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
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
 * Thẻ kính Liquid Glass nổi khối 3D đồng bộ với Trang chủ:
 * bề mặt trong suốt, viền mảnh 1px bắt sáng 4 cạnh (sáng đỉnh, mềm hai bên, tối nhẹ đáy),
 * dải phản chiếu cong phía trên và bóng đổ mềm tạo chiều sâu.
 */
export function GlassCard({ children, separated = false, style, testID }: Props) {
  const theme = useTheme();
  const items = Children.toArray(children).filter(isValidElement);

  return (
    <View
      testID={testID}
      style={[
        styles.outer,
        {
          borderRadius: theme.radius.card,
          boxShadow: theme.liquidGlass.cardShadow,
        },
        style,
      ]}
    >
      <View
        style={[
          styles.clip,
          {
            backgroundColor: theme.liquidGlass.cardFill,
            borderWidth: theme.liquidGlass.rimWidth,
            borderTopColor: theme.liquidGlass.rimColor,
            borderLeftColor: theme.liquidGlass.sideRimColor,
            borderRightColor: theme.liquidGlass.sideRimColor,
            borderBottomColor: theme.liquidGlass.bottomRimColor,
            borderRadius: theme.radius.card,
            paddingHorizontal: theme.space.cardX,
          },
        ]}
      >
        {Platform.OS === 'ios' ? (
          <BlurView intensity={theme.liquidGlass.blurCard} tint="light" style={StyleSheet.absoluteFill} />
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
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { overflow: 'visible' },
  clip: { overflow: 'hidden', position: 'relative' },
  topReflect: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 18,
  },
});
