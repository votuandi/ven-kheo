import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Image, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { TourStep } from '@/core/guided-tour';
import { t } from '@/core/i18n';
import { useTheme } from '@/theme';

const SAU_SPRITE = require('../../assets/mascots/sau-solo.png');
const SHOE_SPRITE = require('../../assets/mascots/shoe-solo.png');

const EASE_OUT = Easing.out(Easing.quad);

type Props = {
  visible: boolean;
  steps: readonly TourStep[];
  /** Hoàn tất bước cuối của hướng dẫn. */
  onComplete: () => void;
  /** Bỏ qua sớm hoặc bấm nút Back của Android. */
  onSkip: () => void;
  testID?: string;
};

/**
 * Lớp phủ Guided Tour Liquid Glass với hai nhân vật dẫn tour luân phiên là Sâu và Shoe.
 * Hỗ trợ chuyển bước mượt trên UI thread, tôn trọng cài đặt giảm chuyển động (Reduced Motion).
 */
export function GuidedTourModal(props: Props) {
  if (!props.visible || props.steps.length === 0) return null;
  return <GuidedTourOverlay key={props.steps[0]?.id ?? 'tour'} {...props} />;
}

function GuidedTourOverlay({ visible, steps, onComplete, onSkip, testID = 'guided-tour' }: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const [stepIndex, setStepIndex] = useState(0);

  const mascotPhase = useSharedValue(0);
  const cardReveal = useSharedValue(1);

  const safeIndex = Math.min(stepIndex, Math.max(steps.length - 1, 0));
  const step = steps[safeIndex];
  const isFirst = safeIndex === 0;
  const isLast = safeIndex >= steps.length - 1;

  // Chuyển động nhún nhẹ của Sâu / Shoe trên UI thread.
  useEffect(() => {
    if (!visible || reducedMotion) {
      mascotPhase.value = 0;
      return;
    }
    const smooth = Easing.inOut(Easing.sin);
    const halfDuration = step?.guider === 'sau' ? 950 : 1080;
    mascotPhase.value = withRepeat(
      withSequence(
        withTiming(1, { duration: halfDuration, easing: smooth }),
        withTiming(0, { duration: halfDuration, easing: smooth }),
      ),
      -1,
      false,
    );
  }, [mascotPhase, reducedMotion, step?.guider, visible]);

  // Chuyển cảnh thẻ hội thoại mỗi khi đổi bước (scale 0.96 -> 1 + opacity 0 -> 1).
  useEffect(() => {
    if (!visible) return;
    if (reducedMotion) {
      cardReveal.value = 1;
      return;
    }
    cardReveal.value = 0;
    cardReveal.value = withTiming(1, { duration: 220, easing: EASE_OUT });
  }, [cardReveal, reducedMotion, safeIndex, visible]);

  const mascotStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(mascotPhase.value, [0, 1], [0, -5]) },
      { rotate: `${interpolate(mascotPhase.value, [0, 1], [-2, 2.5])}deg` },
    ],
  }));

  const cardStyle = useAnimatedStyle(() => ({
    opacity: cardReveal.value,
    transform: [
      { translateY: interpolate(cardReveal.value, [0, 1], [8, 0]) },
      { scale: interpolate(cardReveal.value, [0, 1], [0.96, 1]) },
    ],
  }));

  if (!visible || !step) return null;

  const isSau = step.guider === 'sau';
  const guiderName = t(isSau ? 'guidedTour.guiders.sau' : 'guidedTour.guiders.shoe');
  const guiderRole = t(isSau ? 'guidedTour.guiderRole.sau' : 'guidedTour.guiderRole.shoe');
  const accentBg = isSau ? theme.colors.freshAccentTint : theme.colors.primaryTint;
  const accentText = isSau ? theme.colors.freshAccent : theme.colors.primaryDeep;
  const primaryBtnBg = isSau ? theme.colors.greenSurface : theme.colors.primarySurface;
  const sprite = isSau ? SAU_SPRITE : SHOE_SPRITE;

  const placementStyle =
    step.placement === 'top'
      ? { justifyContent: 'flex-start' as const, paddingTop: Math.max(insets.top, theme.space.lg) + 72 }
      : step.placement === 'bottom'
        ? { justifyContent: 'flex-end' as const, paddingBottom: Math.max(insets.bottom, theme.space.lg) + 96 }
        : { justifyContent: 'center' as const };

  const handleNext = () => {
    if (isLast) {
      onComplete();
      return;
    }
    setStepIndex((prev) => Math.min(prev + 1, steps.length - 1));
  };

  const handleBack = () => {
    setStepIndex((prev) => Math.max(prev - 1, 0));
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onSkip}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <View
        testID={testID}
        accessibilityViewIsModal
        style={[
          styles.overlay,
          placementStyle,
          {
            backgroundColor: theme.overlay.scrim,
            paddingHorizontal: theme.space.screenX,
          },
        ]}
      >
        <Animated.View
          testID={`${testID}-card`}
          style={[
            styles.card,
            cardStyle,
            {
              backgroundColor: theme.liquidGlass.sheetFill,
              borderRadius: theme.radius.card,
              borderWidth: theme.liquidGlass.rimWidth,
              borderColor: theme.liquidGlass.rimColor,
              boxShadow: theme.liquidGlass.heroShadow,
            },
          ]}
        >
          {Platform.OS === 'ios' ? (
            <BlurView intensity={theme.liquidGlass.blurHero} tint="light" style={StyleSheet.absoluteFill} />
          ) : null}
          <LinearGradient
            colors={[...theme.gradients.canvas]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, styles.tintLayer]}
          />
          <LinearGradient
            colors={[...theme.liquidGlass.topReflectColors]}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            pointerEvents="none"
            style={styles.topReflect}
          />

          <View style={[styles.body, { padding: theme.space.lg, gap: theme.space.md }]}>
            {/* Hàng đầu: Linh vật Sâu / Shoe + Nhãn vai trò + Đếm bước + Nút Bỏ qua */}
            <View style={[styles.headerRow, { gap: theme.space.md }]}>
              <View
                testID={`${testID}-mascot-${step.guider}`}
                accessibilityLabel={guiderRole}
                style={[
                  styles.avatarFrame,
                  {
                    backgroundColor: accentBg,
                    borderRadius: theme.radius.tile,
                    borderWidth: theme.liquidGlass.rimWidth,
                    borderColor: theme.liquidGlass.rimColor,
                  },
                ]}
              >
                <Animated.View style={[styles.spriteWrap, mascotStyle]}>
                  <Image source={sprite} resizeMode="contain" style={styles.sprite} />
                </Animated.View>
              </View>

              <View style={[styles.headerMeta, { gap: theme.space.xs }]}>
                <View style={styles.topMetaRow}>
                  <View
                    testID={`${testID}-guider-badge`}
                    style={[
                      styles.guiderBadge,
                      {
                        backgroundColor: accentBg,
                        borderRadius: theme.radius.pill,
                      },
                    ]}
                  >
                    <Text style={[theme.type.badge, { color: accentText }]}>{guiderName}</Text>
                  </View>
                  <Text testID={`${testID}-counter`} style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
                    {t('guidedTour.stepCounter', { current: safeIndex + 1, total: steps.length })}
                  </Text>
                </View>

                <Text
                  testID={`${testID}-title`}
                  accessibilityRole="header"
                  style={[theme.type.screenTitle, { color: theme.colors.text }]}
                >
                  {step.title}
                </Text>
              </View>

              <Pressable
                testID={`${testID}-skip`}
                accessibilityRole="button"
                accessibilityLabel={t('guidedTour.skip')}
                hitSlop={10}
                onPress={onSkip}
                style={({ pressed }) => [styles.skipBtn, pressed ? styles.pressed : null]}
              >
                <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
                  {t('guidedTour.skip')}
                </Text>
              </Pressable>
            </View>

            {/* Nội dung hướng dẫn */}
            <Text testID={`${testID}-body`} style={[theme.type.lead, { color: theme.colors.textSecondary }]}>
              {step.body}
            </Text>

            {/* Chấm tiến độ + Nút Quay lại / Tiếp theo */}
            <View style={[styles.footerRow, { marginTop: theme.space.xs }]}>
              <View style={[styles.dots, { gap: theme.space.xs }]} accessible={false}>
                {steps.map((item, idx) => {
                  const active = idx === safeIndex;
                  return (
                    <View
                      key={item.id}
                      style={[
                        styles.dot,
                        {
                          width: active ? 18 : 6,
                          backgroundColor: active ? primaryBtnBg : theme.colors.primaryTint,
                          borderRadius: theme.radius.pill,
                        },
                      ]}
                    />
                  );
                })}
              </View>

              <View style={[styles.actions, { gap: theme.space.sm }]}>
                {!isFirst ? (
                  <Pressable
                    testID={`${testID}-back`}
                    accessibilityRole="button"
                    onPress={handleBack}
                    style={({ pressed }) => [
                      styles.secondaryBtn,
                      {
                        minHeight: theme.size.touchMin,
                        borderRadius: theme.radius.button,
                        backgroundColor: theme.liquidGlass.pillFill,
                        borderWidth: theme.liquidGlass.rimWidth,
                        borderColor: theme.liquidGlass.rimColor,
                        paddingHorizontal: theme.space.md,
                      },
                      pressed ? styles.pressed : null,
                    ]}
                  >
                    <Text style={[theme.type.bodyStrong, { color: theme.colors.text }]}>
                      {t('guidedTour.back')}
                    </Text>
                  </Pressable>
                ) : null}

                <Pressable
                  testID={`${testID}-next`}
                  accessibilityRole="button"
                  onPress={handleNext}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    {
                      minHeight: theme.size.touchMin,
                      borderRadius: theme.radius.button,
                      backgroundColor: primaryBtnBg,
                      paddingHorizontal: theme.space.lg,
                    },
                    pressed ? styles.pressed : null,
                  ]}
                >
                  <Text style={[theme.type.bodyStrong, { color: theme.colors.onPrimary }]}>
                    {t(isLast ? 'guidedTour.done' : 'guidedTour.next')}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
  },
  card: {
    overflow: 'hidden',
    position: 'relative',
  },
  tintLayer: {
    opacity: 0.78,
  },
  topReflect: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 22,
  },
  body: {
    position: 'relative',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  avatarFrame: {
    width: 64,
    height: 70,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  spriteWrap: {
    width: 58,
    height: 66,
  },
  sprite: {
    width: '100%',
    height: '100%',
  },
  headerMeta: {
    flex: 1,
    justifyContent: 'center',
  },
  topMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  guiderBadge: {
    paddingHorizontal: 10,
    paddingVertical: 2,
  },
  skipBtn: {
    paddingVertical: 4,
    paddingHorizontal: 4,
    alignSelf: 'flex-start',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  dots: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dot: {
    height: 6,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  secondaryBtn: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtn: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.72,
  },
});
