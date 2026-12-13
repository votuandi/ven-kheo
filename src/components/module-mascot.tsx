import { useEffect } from 'react';
import { Image, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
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

import { LiquidGlassView } from '@/components/liquid-glass';
import { useTheme } from '@/theme';

const SHOE_SPRITE = require('../../assets/mascots/shoe-solo.png');
const SAU_SPRITE = require('../../assets/mascots/sau-solo.png');
const PIGGY_SPRITE = require('../../assets/mascots/piggy-solo.png');

export type MascotCast = 'shoe' | 'sau' | 'both' | 'shoe-piggy';
export type MascotMotion = 'calc' | 'coin' | 'cheer' | 'piggy' | 'wave' | 'tally';
export type MascotMood = 'default' | 'positive' | 'negative';

type Props = {
  /** Linh vật xuất hiện trong màn tiện ích: Shoe, Sâu, cả hai hoặc Shoe cùng Heo đất. */
  mascot: MascotCast;
  /** Kiểu chuyển động Reanimated phù hợp ngữ cảnh tiện ích. */
  motion?: MascotMotion;
  /** Phản ứng sắc thái nhẹ theo kết quả (lãi/lỗ hoặc mặc định). */
  mood?: MascotMood;
  /** Tiêu đề ngắn (đã qua `t(...)`), hiện bên trái linh vật. */
  title: string;
  /** Dòng phụ ngắn gọn dưới tiêu đề. */
  subtitle?: string;
  /** Nhãn nhỏ dạng viên kính (ví dụ tên sàn, trạng thái). */
  badge?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

function MiniCoin({ size = 20 }: { size?: number }) {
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

function MiniSpark({ size = 12, color }: { size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20">
      <Path d="M10 1 L12.2 7.8 L19 10 L12.2 12.2 L10 19 L7.8 12.2 L1 10 L7.8 7.8 Z" fill={color} />
    </Svg>
  );
}

/**
 * Thẻ kính Liquid Glass chứa linh vật Sâu, Shoe (hoặc cả 2) kèm chuyển động Reanimated
 * đồng hành cùng người dùng trên mỗi màn hình tiện ích.
 */
export function ModuleMascotBanner({
  mascot,
  motion = 'cheer',
  mood = 'default',
  title,
  subtitle,
  badge,
  style,
  testID,
}: Props) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();

  const shoePhase = useSharedValue(0);
  const sauPhase = useSharedValue(0);
  const sparkPhase = useSharedValue(0);
  const piggyPhase = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) {
      shoePhase.value = 0;
      sauPhase.value = 0;
      sparkPhase.value = 0;
      piggyPhase.value = 0;
      return;
    }

    const smooth = Easing.inOut(Easing.sin);
    const sharp = Easing.inOut(Easing.quad);

    // Chuyển động của Shoe: nhún vui / tung xu / gật chào tùy motion & mood
    const shoeHalf = mood === 'negative' ? 700 : motion === 'coin' || motion === 'piggy' ? 920 : 1120;
    shoePhase.value = withRepeat(
      withSequence(
        withTiming(1, { duration: shoeHalf, easing: smooth }),
        withTiming(0, { duration: shoeHalf, easing: smooth }),
      ),
      -1,
      false,
    );

    // Chuyển động của Sâu: nhịp nhấn phím tách-tách-tách khi calc/tally, hoặc nhún mềm khi wave/cheer
    if (motion === 'calc' || motion === 'tally' || motion === 'cheer') {
      sauPhase.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 140, easing: sharp }),
          withTiming(0, { duration: 140, easing: sharp }),
          withTiming(1, { duration: 140, easing: sharp }),
          withTiming(0, { duration: 140, easing: sharp }),
          withTiming(1, { duration: 150, easing: sharp }),
          withTiming(0, { duration: 170, easing: sharp }),
          withTiming(0, { duration: 960 }),
        ),
        -1,
        false,
      );
    } else {
      sauPhase.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 1200, easing: smooth }),
          withTiming(0, { duration: 1200, easing: smooth }),
        ),
        -1,
        false,
      );
    }

    // Hạt sao / +₫ / đồng xu bay lên
    sparkPhase.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 920, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: 0 }),
        withDelay(880, withTiming(0, { duration: 0 })),
      ),
      -1,
      false,
    );

    // Heo đất nhún nảy đón xu
    piggyPhase.value = withRepeat(
      withSequence(
        withDelay(420, withTiming(1, { duration: 320, easing: sharp })),
        withTiming(0, { duration: 480, easing: smooth }),
        withDelay(620, withTiming(0, { duration: 0 })),
      ),
      -1,
      false,
    );
  }, [mood, motion, piggyPhase, reducedMotion, sauPhase, shoePhase, sparkPhase]);

  const shoeStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(shoePhase.value, [0, 1], [0, motion === 'wave' ? -4 : -6]) },
      {
        rotate: `${interpolate(
          shoePhase.value,
          [0, 1],
          mood === 'negative' ? [-3.5, 3.5] : [-2, 2.8],
        )}deg`,
      },
    ],
  }));

  const sauStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(sauPhase.value, [0, 1], [0, motion === 'wave' ? -4.5 : 3]) },
      { scaleY: interpolate(sauPhase.value, [0, 1], [1, motion === 'wave' ? 1.02 : 0.97]) },
      { rotate: `${interpolate(sauPhase.value, [0, 1], [0.8, -2.5])}deg` },
    ],
  }));

  const coinStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(shoePhase.value, [0, 1], [0, -9]) },
      { scaleX: interpolate(shoePhase.value, [0, 0.5, 1], [1, 0.72, 1]) },
      { rotate: `${interpolate(shoePhase.value, [0, 1], [-10, 12])}deg` },
    ],
  }));

  const sparkStyle = useAnimatedStyle(() => ({
    opacity: interpolate(sparkPhase.value, [0, 0.25, 0.85, 1], [0, 1, 0.85, 0], Extrapolation.CLAMP),
    transform: [
      { translateY: interpolate(sparkPhase.value, [0, 1], [4, -18]) },
      { scale: interpolate(sparkPhase.value, [0, 0.4, 1], [0.55, 1.08, 0.8]) },
    ],
  }));

  const piggyStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(piggyPhase.value, [0, 0.5, 1], [0, 3, -5], Extrapolation.CLAMP) },
      { scaleX: interpolate(piggyPhase.value, [0, 0.5, 1], [1, 1.09, 0.96], Extrapolation.CLAMP) },
      { scaleY: interpolate(piggyPhase.value, [0, 0.5, 1], [1, 0.9, 1.05], Extrapolation.CLAMP) },
    ],
  }));

  const badgeTone =
    mood === 'negative'
      ? { bg: theme.colors.piggyCoralTint, text: theme.colors.negative }
      : mood === 'positive'
        ? { bg: theme.colors.freshAccentTint, text: theme.colors.freshAccent }
        : { bg: theme.colors.primaryTint, text: theme.colors.primaryDeep };

  const sparkColor = mood === 'negative' ? theme.colors.negative : mood === 'positive' ? theme.colors.freshAccent : theme.colors.gold;
  const sparkGlyph = motion === 'tally' ? '✓' : motion === 'coin' ? '₫' : '+₫';

  return (
    <LiquidGlassView testID={testID ?? 'module-mascot-banner'} variant="card" style={style} contentStyle={styles.row}>
      <View style={[styles.copy, { gap: theme.space.xxs }]}>
        {badge ? (
          <View style={[styles.badge, { backgroundColor: badgeTone.bg, borderRadius: theme.radius.pill }]}>
            <Text style={[theme.type.badge, { color: badgeTone.text }]} numberOfLines={1}>
              {badge}
            </Text>
          </View>
        ) : null}
        <Text style={[theme.type.compactTitle, { color: theme.colors.text }]} numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[theme.type.tileSummary, { color: theme.colors.textSecondary }]} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      <View pointerEvents="none" style={styles.stage}>
        {(mascot === 'shoe' || mascot === 'both' || mascot === 'shoe-piggy') ? (
          <View style={styles.actorWrap}>
            <View style={[styles.shadow, { backgroundColor: theme.colors.divider }]} />
            <Animated.View style={[mascot === 'both' || mascot === 'shoe-piggy' ? styles.duoSprite : styles.soloSprite, shoeStyle]}>
              <Image source={SHOE_SPRITE} resizeMode="contain" style={styles.img} />
              {(motion === 'coin' || motion === 'cheer' || motion === 'piggy') ? (
                <Animated.View style={[styles.coinFloat, coinStyle]}>
                  <MiniCoin size={18} />
                </Animated.View>
              ) : (
                <Animated.View style={[styles.sparkFloat, sparkStyle]}>
                  <MiniSpark size={12} color={sparkColor} />
                </Animated.View>
              )}
            </Animated.View>
          </View>
        ) : null}

        {(mascot === 'sau' || mascot === 'both') ? (
          <View style={styles.actorWrap}>
            <View style={[styles.shadow, { backgroundColor: theme.colors.divider }]} />
            <Animated.View style={[mascot === 'both' ? styles.duoSprite : styles.soloSprite, sauStyle]}>
              <Image source={SAU_SPRITE} resizeMode="contain" style={styles.img} />
              <Animated.View style={[styles.calcSpark, sparkStyle]}>
                {motion === 'wave' ? (
                  <MiniSpark size={12} color={sparkColor} />
                ) : (
                  <Text style={[theme.type.badge, { color: mood === 'negative' ? theme.colors.negative : theme.colors.primaryDeep }]}>
                    {sparkGlyph}
                  </Text>
                )}
              </Animated.View>
            </Animated.View>
          </View>
        ) : null}

        {mascot === 'shoe-piggy' ? (
          <View style={styles.actorWrap}>
            <View style={[styles.shadow, { backgroundColor: theme.colors.divider }]} />
            <Animated.View style={[styles.piggySprite, piggyStyle]}>
              <Image source={PIGGY_SPRITE} resizeMode="contain" style={styles.img} />
              <Animated.View style={[styles.piggySpark, sparkStyle]}>
                <MiniSpark size={12} color={theme.colors.gold} />
              </Animated.View>
            </Animated.View>
          </View>
        ) : null}
      </View>
    </LiquidGlassView>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
    minHeight: 84,
  },
  copy: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginBottom: 2,
  },
  stage: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
    gap: 2,
    minHeight: 68,
  },
  actorWrap: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    position: 'relative',
  },
  soloSprite: {
    width: 66,
    height: 74,
    position: 'relative',
  },
  duoSprite: {
    width: 56,
    height: 68,
    position: 'relative',
  },
  piggySprite: {
    width: 60,
    height: 54,
    position: 'relative',
  },
  img: {
    width: '100%',
    height: '100%',
  },
  shadow: {
    position: 'absolute',
    bottom: 1,
    width: 44,
    height: 7,
    borderRadius: 999,
  },
  coinFloat: {
    position: 'absolute',
    top: 4,
    right: -4,
  },
  sparkFloat: {
    position: 'absolute',
    top: 2,
    left: 2,
  },
  calcSpark: {
    position: 'absolute',
    top: 12,
    left: -2,
  },
  piggySpark: {
    position: 'absolute',
    top: -6,
    left: 22,
  },
});
