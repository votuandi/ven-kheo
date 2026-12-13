import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Children, Fragment, isValidElement, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

type Props = {
  children: ReactNode;
  /** Ngăn các dòng bằng đường mảnh, như nhóm ô nhập trong mockup. */
  separated?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * Thẻ kính Liquid Glass: gom các dòng liên quan vào một bề mặt trong mờ có ánh kính nhẹ
 * và viền sáng nổi khối trên nền tươi của app.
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
            backgroundColor: theme.glass.fill,
            borderColor: theme.liquidGlass.rimColor,
            borderWidth: theme.liquidGlass.rimWidth,
            borderRadius: theme.radius.card,
            paddingHorizontal: theme.space.cardX,
          },
        ]}
      >
        <BlurView intensity={theme.liquidGlass.blurCard} tint="light" style={StyleSheet.absoluteFill} />
        <LinearGradient
          colors={[...theme.liquidGlass.sheenColors]}
          locations={[0, 0.5, 1]}
          start={{ x: 0.1, y: 0 }}
          end={{ x: 0.9, y: 1 }}
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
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
  clip: { overflow: 'hidden' },
});
