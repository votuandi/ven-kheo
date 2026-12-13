import type { Tabs } from 'expo-router';
import { SymbolView, type AndroidSymbol } from 'expo-symbols';
import { useEffect, useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import type { SFSymbol } from 'sf-symbols-typescript';

import { LiquidGlassView } from '@/components/liquid-glass';
import { t, type TranslationKey } from '@/core/i18n';
import { useTheme } from '@/theme';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

type TabMeta = {
  labelKey: TranslationKey;
  icon: { ios: SFSymbol; iosActive: SFSymbol; android: AndroidSymbol };
};

const TAB_META: Record<string, TabMeta> = {
  index: {
    labelKey: 'tabs.home',
    icon: { ios: 'house', iosActive: 'house.fill', android: 'home' },
  },
  saved: {
    labelKey: 'tabs.saved',
    icon: { ios: 'bookmark', iosActive: 'bookmark.fill', android: 'bookmark' },
  },
  settings: {
    labelKey: 'tabs.settings',
    icon: { ios: 'gearshape', iosActive: 'gearshape.fill', android: 'settings' },
  },
};

const SPRING_CONFIG = { damping: 20, stiffness: 220, mass: 0.85 };

/**
 * Thanh dock nổi phong cách iOS 27 Liquid Glass:
 * viên thuốc kính mờ lơ lửng phía dưới màn hình với thấu kính trượt mượt theo tab đang chọn.
 */
export function LiquidGlassTabBar({ state, emitter, navigateToTab, insets }: TabBarProps) {
  const theme = useTheme();
  const [innerWidth, setInnerWidth] = useState(0);
  const tabCount = state.routes.length;
  const itemWidth = tabCount > 0 ? innerWidth / tabCount : 0;

  const activeOffset = useSharedValue(0);

  useEffect(() => {
    if (itemWidth > 0) {
      activeOffset.value = withSpring(state.index * itemWidth, SPRING_CONFIG);
    }
  }, [activeOffset, itemWidth, state.index]);

  const lensStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: activeOffset.value }],
  }));

  const handleLayout = (event: LayoutChangeEvent) => {
    const nextWidth = event.nativeEvent.layout.width;
    if (nextWidth !== innerWidth) {
      setInnerWidth(nextWidth);
    }
  };

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrapper,
        {
          left: theme.tabBar.dockMarginX,
          right: theme.tabBar.dockMarginX,
          bottom: Math.max(insets.bottom, theme.space.sm) + theme.space.xs,
        },
      ]}
    >
      <LiquidGlassView
        testID="liquid-glass-dock"
        variant="dock"
        contentStyle={{ padding: theme.tabBar.dockPadding }}
      >
        <View
          style={[styles.row, { height: theme.tabBar.dockHeight - theme.tabBar.dockPadding * 2 }]}
          onLayout={handleLayout}
        >
          {itemWidth > 0 ? (
            <Animated.View
              pointerEvents="none"
              testID="liquid-glass-dock-lens"
              style={[
                styles.lens,
                {
                  width: itemWidth,
                  borderRadius: theme.radius.pill,
                  backgroundColor: theme.tabBar.dockActiveGlass,
                  borderWidth: theme.liquidGlass.rimWidth,
                  borderTopColor: theme.tabBar.dockActiveBorder,
                  borderLeftColor: theme.liquidGlass.pillSelectedBorder,
                  borderRightColor: theme.liquidGlass.pillSelectedBorder,
                  borderBottomColor: theme.liquidGlass.bottomRimColor,
                  boxShadow: theme.tabBar.dockLensShadow,
                },
                lensStyle,
              ]}
            />
          ) : null}

          {state.routes.map((route, index) => {
            const focused = state.index === index;
            const meta = TAB_META[route.name] ?? {
              labelKey: 'tabs.home' as TranslationKey,
              icon: { ios: 'circle' as SFSymbol, iosActive: 'circle.fill' as SFSymbol, android: 'circle' as AndroidSymbol },
            };
            const label = t(meta.labelKey);
            const tint = focused ? theme.colors.primaryDeep : theme.colors.textSecondary;

            const onPress = () => {
              const event = emitter.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!focused && !event.defaultPrevented) {
                navigateToTab(route.key);
              }
            };

            const onLongPress = () => {
              emitter.emit({
                type: 'tabLongPress',
                target: route.key,
              });
            };

            return (
              <Pressable
                key={route.key}
                testID={`dock-tab-${route.name}`}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={label}
                onPress={onPress}
                onLongPress={onLongPress}
                style={styles.tab}
              >
                <SymbolView
                  name={{ ios: focused ? meta.icon.iosActive : meta.icon.ios, android: meta.icon.android }}
                  size={21}
                  tintColor={tint}
                  weight={focused ? 'semibold' : 'regular'}
                />
                <Text
                  numberOfLines={1}
                  style={[
                    theme.type.tabLabel,
                    {
                      color: tint,
                      marginTop: 2,
                      opacity: focused ? 1 : 0.85,
                    },
                  ]}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </LiquidGlassView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    zIndex: 40,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
  },
  lens: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
  },
  tab: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
