import { useEffect } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { useTheme } from '@/theme';

const BG_FRESH_HILLS = require('../../../assets/mascots/bg-fresh-hills.jpg');
const SHOE_SPRITE = require('../../../assets/mascots/shoe-solo.png');
const SAU_SPRITE = require('../../../assets/mascots/sau-solo.png');
const PIGGY_SPRITE = require('../../../assets/mascots/piggy-solo.png');

/** Đồng xu vàng vector để Shoe cầm và tung vào heo đất. */
function GoldenCoin({ size = 34 }: { size?: number }) {
  const theme = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 36 36">
      <Circle cx="18" cy="18" r="16" fill={theme.colors.gold} stroke={theme.colors.goldDeep} strokeWidth="2.4" />
      <Circle cx="18" cy="18" r="11.5" fill={theme.colors.onPrimaryHighlight} stroke={theme.colors.goldDeep} strokeWidth="1.4" />
      <Path
        d="M14 13.5 C16 11, 21 11.5, 22.5 14"
        stroke={theme.colors.onPrimary}
        strokeWidth="2.2"
        strokeLinecap="round"
        fill="none"
      />
    </Svg>
  );
}

/** Ngôi sao lấp lánh nhỏ bật lên khi nhấn máy tính hoặc bỏ xu vào heo đất. */
function SparkStar({ size = 14, color }: { size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20">
      <Path
        d="M10 1 L12.2 7.8 L19 10 L12.2 12.2 L10 19 L7.8 12.2 L1 10 L7.8 7.8 Z"
        fill={color}
      />
    </Svg>
  );
}

/**
 * Hero 1: Nền đồi cỏ tĩnh; Shoe bên trái nhún vui tung nhẹ đồng xu vàng,
 * Sâu bên phải hoạt động độc lập nhịp nhấn máy tính kèm tín hiệu tính toán bay lên.
 */
export function HelloMascotStage({
  slideWidth,
  fullArtHeight,
  active = true,
}: {
  slideWidth: number;
  fullArtHeight: number;
  active?: boolean;
}) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();

  const shoePhase = useSharedValue(0);
  const coinFloat = useSharedValue(0);
  const sauTap = useSharedValue(0);
  const calcPop = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion || !active) {
      shoePhase.value = 0;
      coinFloat.value = 0;
      sauTap.value = 0;
      calcPop.value = 0;
      return;
    }

    const smooth = Easing.inOut(Easing.sin);

    // Shoe: nhún vui & nghiêng nhẹ theo chu kỳ riêng 2.3s
    shoePhase.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1150, easing: smooth }),
        withTiming(0, { duration: 1150, easing: smooth }),
      ),
      -1,
      false,
    );

    // Đồng xu phía trên tay Shoe: nhấp nhô & xoay lấp lánh
    coinFloat.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 950, easing: smooth }),
        withTiming(0, { duration: 950, easing: smooth }),
      ),
      -1,
      false,
    );

    // Sâu: nhịp nhấn phím máy tính "tách - tách - tách" độc lập với Shoe
    sauTap.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 140, easing: smooth }),
        withTiming(0, { duration: 140, easing: smooth }),
        withTiming(1, { duration: 140, easing: smooth }),
        withTiming(0, { duration: 140, easing: smooth }),
        withTiming(1, { duration: 150, easing: smooth }),
        withTiming(0, { duration: 170, easing: smooth }),
        withTiming(0, { duration: 1100 }),
      ),
      -1,
      false,
    );

    // Tia tính toán bay lên từ máy tính của Sâu
    calcPop.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 900, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: 0 }),
        withDelay(1080, withTiming(0, { duration: 0 })),
      ),
      -1,
      false,
    );
  }, [active, calcPop, coinFloat, reducedMotion, sauTap, shoePhase]);

  const shoeStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(shoePhase.value, [0, 1], [0, -7]) },
      { rotate: `${interpolate(shoePhase.value, [0, 1], [-1.5, 2.2])}deg` },
    ],
  }));

  const coinStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(coinFloat.value, [0, 1], [0, -10]) },
      { scaleX: interpolate(coinFloat.value, [0, 0.5, 1], [1, 0.72, 1]) },
      { rotate: `${interpolate(coinFloat.value, [0, 1], [-8, 10])}deg` },
    ],
  }));

  const sauStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(sauTap.value, [0, 1], [0, 3.5]) },
      { scaleY: interpolate(sauTap.value, [0, 1], [1, 0.975]) },
      { rotate: `${interpolate(sauTap.value, [0, 1], [0, -2.2])}deg` },
    ],
  }));

  const calcSparkStyle = useAnimatedStyle(() => ({
    opacity: interpolate(calcPop.value, [0, 0.25, 0.85, 1], [0, 1, 0.8, 0], Extrapolation.CLAMP),
    transform: [
      { translateY: interpolate(calcPop.value, [0, 1], [4, -22]) },
      { scale: interpolate(calcPop.value, [0, 0.4, 1], [0.6, 1.05, 0.8]) },
    ],
  }));

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Image
        source={BG_FRESH_HILLS}
        resizeMode="contain"
        style={{
          position: 'absolute',
          bottom: 24,
          left: 0,
          width: slideWidth,
          height: fullArtHeight,
        }}
      />

      <View style={styles.duoRow}>
        {/* Shoe bên trái + đồng xu vàng xoay phía trên tay */}
        <View style={styles.actorSlot}>
          <View style={[styles.groundShadow, { backgroundColor: theme.colors.divider }]} />
          <Animated.View style={[styles.shoeWrap, shoeStyle]}>
            <Image source={SHOE_SPRITE} resizeMode="contain" style={styles.spriteImg} />
            <Animated.View style={[styles.shoeCoinBadge, coinStyle]}>
              <GoldenCoin size={30} />
            </Animated.View>
          </Animated.View>
        </View>

        {/* Sâu bên phải nhấn máy tính độc lập */}
        <View style={styles.actorSlot}>
          <View style={[styles.groundShadow, { backgroundColor: theme.colors.divider }]} />
          <Animated.View style={[styles.sauWrap, sauStyle]}>
            <Image source={SAU_SPRITE} resizeMode="contain" style={styles.spriteImg} />
            <Animated.View style={[styles.calcSpark, calcSparkStyle]}>
              <Text style={[theme.type.badge, { color: theme.colors.primaryDeep }]}>+₫</Text>
            </Animated.View>
          </Animated.View>
        </View>
      </View>
    </View>
  );
}

/**
 * Hero 2: Sâu lớn đứng dưới góc phải, nhấn phím máy tính theo nhịp "tách - tách - tách"
 * kèm các ký hiệu tính toán (+, ₫, sao) bật lên từ màn hình máy tính.
 */
export function ExpenseSauStage({ bottom, active = true }: { bottom: number; active?: boolean }) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();

  const tap = useSharedValue(0);
  const particleA = useSharedValue(0);
  const particleB = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion || !active) {
      tap.value = 0;
      particleA.value = 0;
      particleB.value = 0;
      return;
    }

    const sharp = Easing.inOut(Easing.quad);
    tap.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 130, easing: sharp }),
        withTiming(0, { duration: 130, easing: sharp }),
        withTiming(1, { duration: 130, easing: sharp }),
        withTiming(0, { duration: 130, easing: sharp }),
        withTiming(1, { duration: 140, easing: sharp }),
        withTiming(0, { duration: 160, easing: sharp }),
        withTiming(0, { duration: 900 }),
      ),
      -1,
      false,
    );

    particleA.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 850, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: 0 }),
        withDelay(870, withTiming(0, { duration: 0 })),
      ),
      -1,
      false,
    );

    particleB.value = withRepeat(
      withSequence(
        withDelay(280, withTiming(1, { duration: 850, easing: Easing.out(Easing.quad) })),
        withTiming(0, { duration: 0 }),
        withDelay(590, withTiming(0, { duration: 0 })),
      ),
      -1,
      false,
    );
  }, [active, particleA, particleB, reducedMotion, tap]);

  const sauAnim = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(tap.value, [0, 1], [0, 4]) },
      { scaleY: interpolate(tap.value, [0, 1], [1, 0.968]) },
      { scaleX: interpolate(tap.value, [0, 1], [1, 1.02]) },
      { rotate: `${interpolate(tap.value, [0, 1], [0.8, -2.8])}deg` },
    ],
  }));

  const sparkAStyle = useAnimatedStyle(() => ({
    opacity: interpolate(particleA.value, [0, 0.2, 0.8, 1], [0, 1, 0.85, 0], Extrapolation.CLAMP),
    transform: [
      { translateY: interpolate(particleA.value, [0, 1], [0, -34]) },
      { translateX: interpolate(particleA.value, [0, 1], [0, -10]) },
      { scale: interpolate(particleA.value, [0, 0.35, 1], [0.5, 1.1, 0.85]) },
    ],
  }));

  const sparkBStyle = useAnimatedStyle(() => ({
    opacity: interpolate(particleB.value, [0, 0.2, 0.8, 1], [0, 1, 0.85, 0], Extrapolation.CLAMP),
    transform: [
      { translateY: interpolate(particleB.value, [0, 1], [0, -38]) },
      { translateX: interpolate(particleB.value, [0, 1], [0, 8]) },
      { scale: interpolate(particleB.value, [0, 0.35, 1], [0.5, 1.05, 0.8]) },
    ],
  }));

  return (
    <View pointerEvents="none" style={[styles.expenseSauBox, { bottom }]}>
      <View style={[styles.groundShadow, { backgroundColor: theme.colors.divider, width: 120 }]} />
      <Animated.View style={[styles.expenseSauInner, sauAnim]}>
        <Image source={SAU_SPRITE} resizeMode="contain" style={styles.spriteImg} />
        <Animated.View style={[styles.expenseSparkA, sparkAStyle]}>
          <Text style={[theme.type.badge, { color: theme.colors.primary }]}>₫</Text>
        </Animated.View>
        <Animated.View style={[styles.expenseSparkB, sparkBStyle]}>
          <SparkStar size={14} color={theme.colors.gold} />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

/**
 * Hero 3: Nền đồi cỏ tĩnh; Shoe bên trái tung đồng xu vàng bay theo đường cong parabol
 * rơi đúng khe heo đất bên phải; ngay lúc xu rơi vào, heo đất nhún nảy vui vẻ kèm sao lấp lánh.
 */
export function PiggyShoeStage({
  slideWidth,
  fullArtHeight,
  active = true,
}: {
  slideWidth: number;
  fullArtHeight: number;
  active?: boolean;
}) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();

  // Chu trình liên hoàn 2.4 giây (0 -> 1): Shoe tung xu (0..0.58) -> xu rơi vào khe (0.58..0.68) -> Heo đất nảy vui + sao (0.58..0.95)
  const cycle = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion || !active) {
      cycle.value = 0;
      return;
    }

    cycle.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 2400, easing: Easing.linear }),
        withTiming(0, { duration: 0 }),
      ),
      -1,
      false,
    );
  }, [active, cycle, reducedMotion]);

  // Shoe hất tay tung đồng xu ở đầu chu kỳ
  const shoeThrowStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateY: interpolate(cycle.value, [0, 0.14, 0.28, 0.45, 1], [0, -7, -2, 0, 0], Extrapolation.CLAMP),
      },
      {
        rotate: `${interpolate(cycle.value, [0, 0.1, 0.22, 0.4, 1], [-2, -4, 4.5, 0, -2], Extrapolation.CLAMP)}deg`,
      },
    ],
  }));

  // Đồng xu vàng bay theo quỹ đạo cong từ tay Shoe rơi thẳng vào khe heo đất
  const coinArcStyle = useAnimatedStyle(() => {
    const t = cycle.value;
    const tx = interpolate(t, [0.12, 0.36, 0.56, 0.68], [0, 56, 108, 112], Extrapolation.CLAMP);
    const ty = interpolate(t, [0.12, 0.32, 0.54, 0.68], [0, -56, -4, 34], Extrapolation.CLAMP);
    const opacity = interpolate(t, [0, 0.08, 0.16, 0.58, 0.68, 1], [0, 1, 1, 1, 0, 0], Extrapolation.CLAMP);
    const scale = interpolate(t, [0.08, 0.32, 0.56, 0.68], [0.75, 1.08, 0.92, 0.45], Extrapolation.CLAMP);
    const rot = interpolate(t, [0.12, 0.64], [0, 220], Extrapolation.CLAMP);
    return {
      opacity,
      transform: [{ translateX: tx }, { translateY: ty }, { scale }, { rotate: `${rot}deg` }],
    };
  });

  // Heo đất nhún nén rồi bật nảy vui vẻ ngay khoảnh khắc nhận xu (0.58 -> 0.88)
  const piggySquishStyle = useAnimatedStyle(() => {
    const t = cycle.value;
    const scaleX = interpolate(t, [0, 0.56, 0.64, 0.74, 0.84, 1], [1, 1, 1.11, 0.95, 1.02, 1], Extrapolation.CLAMP);
    const scaleY = interpolate(t, [0, 0.56, 0.64, 0.74, 0.84, 1], [1, 1, 0.88, 1.06, 0.99, 1], Extrapolation.CLAMP);
    const ty = interpolate(t, [0, 0.56, 0.64, 0.74, 0.84, 1], [0, 0, 5, -7, 0, 0], Extrapolation.CLAMP);
    return {
      transform: [{ translateY: ty }, { scaleX }, { scaleY }],
    };
  });

  // Sao vàng bật lên từ khe heo đất khi xu rơi vào
  const impactSparkLeft = useAnimatedStyle(() => {
    const t = cycle.value;
    return {
      opacity: interpolate(t, [0.56, 0.64, 0.84, 0.94], [0, 1, 0.9, 0], Extrapolation.CLAMP),
      transform: [
        { translateX: interpolate(t, [0.58, 0.92], [0, -18], Extrapolation.CLAMP) },
        { translateY: interpolate(t, [0.58, 0.92], [0, -28], Extrapolation.CLAMP) },
        { scale: interpolate(t, [0.58, 0.72, 0.92], [0.4, 1.15, 0.6], Extrapolation.CLAMP) },
      ],
    };
  });

  const impactSparkRight = useAnimatedStyle(() => {
    const t = cycle.value;
    return {
      opacity: interpolate(t, [0.58, 0.66, 0.86, 0.96], [0, 1, 0.9, 0], Extrapolation.CLAMP),
      transform: [
        { translateX: interpolate(t, [0.6, 0.94], [0, 20], Extrapolation.CLAMP) },
        { translateY: interpolate(t, [0.6, 0.94], [0, -32], Extrapolation.CLAMP) },
        { scale: interpolate(t, [0.6, 0.74, 0.94], [0.4, 1.1, 0.55], Extrapolation.CLAMP) },
      ],
    };
  });

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Image
        source={BG_FRESH_HILLS}
        resizeMode="contain"
        style={{
          position: 'absolute',
          bottom: 24,
          left: 0,
          width: slideWidth,
          height: fullArtHeight,
        }}
      />

      <View style={styles.piggyRow}>
        {/* Shoe bên trái tung đồng xu */}
        <View style={styles.piggyShoeSlot}>
          <View style={[styles.groundShadow, { backgroundColor: theme.colors.divider }]} />
          <Animated.View style={[styles.shoeWrap, shoeThrowStyle]}>
            <Image source={SHOE_SPRITE} resizeMode="contain" style={styles.spriteImg} />
          </Animated.View>
          {/* Đồng xu bay theo đường cong sang heo đất */}
          <Animated.View style={[styles.flyingCoin, coinArcStyle]}>
            <GoldenCoin size={30} />
          </Animated.View>
        </View>

        {/* Heo đất bên phải nhún nảy khi nhận xu */}
        <View style={styles.piggyBankSlot}>
          <View style={[styles.groundShadow, { backgroundColor: theme.colors.divider, width: 124 }]} />
          <Animated.View style={[styles.piggyWrap, piggySquishStyle]}>
            <Image source={PIGGY_SPRITE} resizeMode="contain" style={styles.spriteImg} />
          </Animated.View>
          <Animated.View style={[styles.impactSpark, impactSparkLeft]}>
            <SparkStar size={15} color={theme.colors.gold} />
          </Animated.View>
          <Animated.View style={[styles.impactSpark, impactSparkRight]}>
            <SparkStar size={12} color={theme.colors.piggyCoral} />
          </Animated.View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  duoRow: {
    position: 'absolute',
    bottom: 132,
    left: 14,
    right: 14,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
  },
  actorSlot: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    position: 'relative',
  },
  shoeWrap: {
    width: 158,
    height: 192,
    position: 'relative',
  },
  sauWrap: {
    width: 156,
    height: 196,
    position: 'relative',
  },
  spriteImg: {
    width: '100%',
    height: '100%',
  },
  groundShadow: {
    position: 'absolute',
    bottom: 2,
    width: 112,
    height: 14,
    borderRadius: 999,
  },
  shoeCoinBadge: {
    position: 'absolute',
    top: 46,
    right: -6,
  },
  calcSpark: {
    position: 'absolute',
    top: 86,
    left: 12,
  },
  expenseSauBox: {
    position: 'absolute',
    right: 8,
    width: 168,
    height: 204,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  expenseSauInner: {
    width: 162,
    height: 200,
    position: 'relative',
  },
  expenseSparkA: {
    position: 'absolute',
    top: 88,
    left: 12,
  },
  expenseSparkB: {
    position: 'absolute',
    top: 78,
    left: 28,
  },
  piggyRow: {
    position: 'absolute',
    bottom: 132,
    left: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
  },
  piggyShoeSlot: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    position: 'relative',
  },
  flyingCoin: {
    position: 'absolute',
    top: 52,
    right: -8,
    zIndex: 10,
  },
  piggyBankSlot: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    position: 'relative',
  },
  piggyWrap: {
    width: 156,
    height: 130,
  },
  impactSpark: {
    position: 'absolute',
    top: -6,
    left: 66,
  },
});
