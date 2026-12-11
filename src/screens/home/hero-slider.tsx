import { LinearGradient } from 'expo-linear-gradient';
import { SymbolView } from 'expo-symbols';
import { useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LiquidGlassView } from '@/components/liquid-glass';
import { t } from '@/core/i18n';
import { formatMoney } from '@/core/money';
import { periodSummary } from '@/modules/chi-tieu/calc';
import type { ExpenseBook } from '@/modules/chi-tieu/schema';
import { savingsTotal } from '@/modules/heo-dat/calc';
import type { PiggyBook } from '@/modules/heo-dat/schema';
import { useTheme } from '@/theme';

import { MiniDonutChart, type DonutSlice } from './mini-donut-chart';

const HERO_HELLO = require('../../../assets/mascots/hero-hello.jpg');
const HERO_CHI_TIEU = require('../../../assets/mascots/hero-chi-tieu.jpg');
const HERO_HEO_DAT = require('../../../assets/mascots/hero-heo-dat.jpg');

/** Khoảng trống cuối Layer 1 để Layer 2 (Category overlay) và viền bo trên Layer 3 không che nội dung. */
export const HERO_BOTTOM_OVERLAY_RESERVE = 112;

type Props = {
  userName: string;
  expenseBook: ExpenseBook;
  piggyBook: PiggyBook;
  now: number;
  onOpenExpense: () => void;
  onOpenPiggy: () => void;
  onQuickDeposit: () => void;
};

/**
 * Layer 1 — Slider hero full-width chiếm ~65% chiều cao màn hình với 3 màn hình:
 * 1) Chào hỏi tươi mới cùng Shoe & Sâu
 * 2) Dashboard nhanh Quản lý chi tiêu cùng Sâu
 * 3) Tiện ích nhanh Heo đất cùng Shoe và nút Bỏ ống heo
 */
export function HeroSlider({
  userName,
  expenseBook,
  piggyBook,
  now,
  onOpenExpense,
  onOpenPiggy,
  onQuickDeposit,
}: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const slideWidth = Math.max(windowWidth, 320);
  const heroHeight = Math.min(Math.max(Math.round(windowHeight * 0.65), 490), 620);
  const topInset = Math.max(insets.top, theme.space.md) + theme.space.sm;

  const expenseSummary = useMemo(
    () =>
      periodSummary(
        expenseBook.items,
        expenseBook.categories,
        expenseBook.tags,
        'month',
        now,
        t('modules.chi-tieu.uncategorized'),
      ),
    [expenseBook, now],
  );

  const donutSlices: DonutSlice[] = useMemo(() => {
    const palette = theme.chartPalette;
    return expenseSummary.byCategory.slice(0, 5).map((cat, idx) => ({
      id: cat.categoryId || `cat-${idx}`,
      label: cat.name,
      value: cat.total,
      color: palette[idx % palette.length] as string,
    }));
  }, [expenseSummary.byCategory, theme.chartPalette]);

  const piggyTotal = useMemo(() => savingsTotal(piggyBook.banks, piggyBook.deposits).total, [piggyBook]);

  const handleScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = event.nativeEvent.contentOffset.x;
    const next = Math.round(x / slideWidth);
    if (next >= 0 && next <= 2 && next !== activeIndex) {
      setActiveIndex(next);
    }
  };

  const scrollToSlide = (index: number) => {
    setActiveIndex(index);
    scrollRef.current?.scrollTo({ x: index * slideWidth, animated: true });
  };

  const displayName = userName.trim() !== '' ? userName.trim() : t('home.hero.defaultName');

  return (
    <View testID="home-hero-slider" style={[styles.container, { height: heroHeight }]}>
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        onMomentumScrollEnd={handleScrollEnd}
        testID="home-hero-pager"
      >
        {/* SLIDE 1: HELLO + SHOE & SÂU (FULL-WIDTH) */}
        <View testID="hero-slide-hello" style={{ width: slideWidth, height: heroHeight }}>
          <LinearGradient
            colors={[...theme.gradients.helloHero]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.heroInner}
          >
            <View
              style={[
                styles.topHeader,
                { paddingHorizontal: theme.space.screenX, paddingTop: topInset },
              ]}
            >
              <LiquidGlassView
                variant="pill"
                contentStyle={[
                  styles.brandPill,
                  { paddingHorizontal: theme.space.md, paddingVertical: theme.space.xs + 1, gap: theme.space.xs + 2 },
                ]}
              >
                <View style={[styles.freshDot, { backgroundColor: theme.colors.freshAccent }]} />
                <Text testID="app-title" style={[theme.type.brand, { color: theme.colors.freshAccent }]}>
                  {t('app.name')}
                </Text>
              </LiquidGlassView>
            </View>

            <View style={{ paddingHorizontal: theme.space.screenX, gap: theme.space.xs, marginTop: theme.space.md }}>
              <Text
                accessibilityRole="header"
                testID="hero-hello-greeting"
                style={[theme.type.screenTitleLarge, { color: theme.colors.text }]}
              >
                {t('home.hero.helloGreeting', { name: displayName })}
              </Text>
              <Text style={[theme.type.body, { color: theme.colors.textSecondary }]}>
                {t('home.hero.helloSub')}
              </Text>
            </View>

            <View style={[styles.helloArtStage, { marginTop: theme.space.sm }]}>
              <Image source={HERO_HELLO} resizeMode="cover" style={styles.helloArt} />
            </View>
          </LinearGradient>
        </View>

        {/* SLIDE 2: DASHBOARD QUẢN LÝ CHI TIÊU + SÂU (FULL-WIDTH) */}
        <View testID="hero-slide-chi-tieu" style={{ width: slideWidth, height: heroHeight }}>
          <LinearGradient
            colors={[...theme.gradients.chiTieuHero]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[
              styles.heroInner,
              {
                paddingHorizontal: theme.space.screenX,
                paddingTop: topInset,
                paddingBottom: HERO_BOTTOM_OVERLAY_RESERVE + theme.space.md,
                justifyContent: 'space-between',
              },
            ]}
          >
            <View style={[styles.expenseHeader, { gap: theme.space.md }]}>
              <View
                style={[
                  styles.mascotAvatarWrap,
                  {
                    borderColor: theme.liquidGlass.rimColor,
                    backgroundColor: theme.colors.background,
                    boxShadow: theme.liquidGlass.pillShadow,
                  },
                ]}
              >
                <Image source={HERO_CHI_TIEU} resizeMode="cover" style={styles.mascotAvatar} />
              </View>

              <View style={{ flex: 1, gap: theme.space.xs }}>
                <Text style={[theme.type.caption, { color: theme.colors.primaryDeep }]}>
                  {t('home.hero.expenseMonth')}
                </Text>
                <Text style={[theme.type.screenTitle, { color: theme.colors.text }]}>
                  {t('home.hero.expenseTitle')}
                </Text>
              </View>
            </View>

            <LiquidGlassView
              variant="card"
              radius={theme.radius.card + 4}
              contentStyle={{ padding: theme.space.lg, gap: theme.space.md }}
            >
              <View style={[styles.chartRow, { gap: theme.space.md }]}>
                <MiniDonutChart
                  slices={donutSlices}
                  total={expenseSummary.total}
                  size={126}
                  centerLabel={expenseSummary.count > 0 ? String(expenseSummary.count) : '0'}
                  centerSublabel={t('modules.chi-tieu.dashboard.countLabel')}
                />

                <View style={{ flex: 1, gap: theme.space.xs }}>
                  <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
                    {expenseSummary.label}
                  </Text>
                  <Text
                    testID="hero-expense-total"
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    style={[theme.type.cardValue, { color: theme.colors.text }]}
                  >
                    {formatMoney(expenseSummary.total)}
                  </Text>

                  {donutSlices.length > 0 ? (
                    <View style={{ gap: theme.space.xs, marginTop: theme.space.xs }}>
                      {donutSlices.slice(0, 3).map((slice) => (
                        <View key={slice.id} style={styles.legendRow}>
                          <View style={[styles.legendDot, { backgroundColor: slice.color }]} />
                          <Text numberOfLines={1} style={[theme.type.caption, { flex: 1, color: theme.colors.text }]}>
                            {slice.label}
                          </Text>
                          <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
                            {formatMoney(slice.value)}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : (
                    <Text style={[theme.type.caption, { color: theme.colors.textSecondary, marginTop: theme.space.xs }]}>
                      {t('home.hero.expenseEmpty')}
                    </Text>
                  )}
                </View>
              </View>
            </LiquidGlassView>

            <Pressable
              testID="hero-expense-open-btn"
              accessibilityRole="button"
              onPress={onOpenExpense}
              style={({ pressed }) => [pressed ? { opacity: 0.85 } : null]}
            >
              <LiquidGlassView
                variant="pill"
                contentStyle={[
                  styles.actionPill,
                  {
                    minHeight: theme.size.buttonHeight,
                    paddingHorizontal: theme.space.lg,
                    gap: theme.space.xs,
                  },
                ]}
              >
                <Text style={[theme.type.bodyStrong, { color: theme.colors.primaryDeep }]}>
                  {t('home.hero.expenseOpen')}
                </Text>
                <SymbolView
                  name={{ ios: 'arrow.right', android: 'arrow_forward' }}
                  size={16}
                  tintColor={theme.colors.primaryDeep}
                />
              </LiquidGlassView>
            </Pressable>
          </LinearGradient>
        </View>

        {/* SLIDE 3: HEO ĐẤT NHANH + SHOE (FULL-WIDTH) */}
        <View testID="hero-slide-heo-dat" style={{ width: slideWidth, height: heroHeight }}>
          <LinearGradient
            colors={[...theme.gradients.heoDatHero]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[
              styles.heroInner,
              {
                paddingHorizontal: theme.space.screenX,
                paddingTop: topInset,
                paddingBottom: HERO_BOTTOM_OVERLAY_RESERVE + theme.space.md,
                justifyContent: 'space-between',
              },
            ]}
          >
            <View style={styles.piggyTopRow}>
              <Pressable
                testID="hero-piggy-open-btn"
                accessibilityRole="button"
                onPress={onOpenPiggy}
                style={({ pressed }) => [pressed ? { opacity: 0.85 } : null]}
              >
                <LiquidGlassView
                  variant="pill"
                  contentStyle={[
                    styles.piggyStatPill,
                    { paddingHorizontal: theme.space.md, paddingVertical: theme.space.xs + 2, gap: theme.space.xs },
                  ]}
                >
                  <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
                    {t('home.hero.piggyTotal')}:
                  </Text>
                  <Text testID="hero-piggy-total" style={[theme.type.rowValue, { color: theme.colors.piggyCoral }]}>
                    {formatMoney(piggyTotal)}
                  </Text>
                </LiquidGlassView>
              </Pressable>

              {piggyBook.banks.length > 0 ? (
                <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
                  {t('home.hero.piggyBanksCount', { count: piggyBook.banks.length })}
                </Text>
              ) : null}
            </View>

            <View style={styles.piggyArtWrap}>
              <Image source={HERO_HEO_DAT} resizeMode="contain" style={styles.piggyArt} />
            </View>

            <View style={{ gap: theme.space.md }}>
              <Text
                testID="hero-piggy-question"
                style={[theme.type.screenTitle, { color: theme.colors.text, textAlign: 'center' }]}
              >
                {t('home.hero.piggyQuestion')}
              </Text>

              <Pressable
                testID="hero-piggy-deposit-btn"
                accessibilityRole="button"
                onPress={onQuickDeposit}
                style={({ pressed }) => [
                  styles.piggyCta,
                  {
                    minHeight: theme.size.primaryButtonHeight,
                    borderRadius: theme.radius.pill,
                    backgroundColor: theme.colors.primary,
                    borderColor: theme.liquidGlass.rimColor,
                    borderWidth: 1.25,
                    gap: theme.space.sm,
                    boxShadow: theme.elevation.raised,
                  },
                  pressed ? { opacity: 0.9, transform: [{ scale: 0.985 }] } : null,
                ]}
              >
                <SymbolView
                  name={{ ios: 'plus.circle.fill', android: 'savings' }}
                  size={20}
                  tintColor={theme.colors.onPrimary}
                />
                <Text style={[theme.type.buttonLarge, { color: theme.colors.onPrimary }]}>
                  {t('home.hero.piggyAction')}
                </Text>
              </Pressable>
            </View>
          </LinearGradient>
        </View>
      </ScrollView>

      {/* Pagination dots nổi trên Layer 1, ngay trên dải Category */}
      <View
        pointerEvents="box-none"
        style={[styles.paginationOverlay, { bottom: HERO_BOTTOM_OVERLAY_RESERVE - 12 }]}
      >
        <LiquidGlassView
          variant="pill"
          contentStyle={[
            styles.paginationPill,
            { paddingHorizontal: theme.space.md, paddingVertical: theme.space.xs + 1, gap: theme.space.xs + 2 },
          ]}
        >
          {[0, 1, 2].map((index) => {
            const active = activeIndex === index;
            return (
              <Pressable
                key={index}
                testID={`hero-dot-${index}`}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => scrollToSlide(index)}
                hitSlop={8}
                style={[
                  styles.dot,
                  {
                    width: active ? 22 : 7,
                    backgroundColor: active ? theme.colors.primary : theme.colors.primaryTint,
                  },
                ]}
              />
            );
          })}
        </LiquidGlassView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%', position: 'relative' },
  heroInner: { flex: 1 },
  topHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brandPill: { flexDirection: 'row', alignItems: 'center' },
  freshDot: { width: 8, height: 8, borderRadius: 4 },
  helloArtStage: { flex: 1, overflow: 'hidden' },
  helloArt: { width: '100%', height: '100%' },
  expenseHeader: { flexDirection: 'row', alignItems: 'center' },
  mascotAvatarWrap: { width: 68, height: 68, borderRadius: 22, borderWidth: 2, overflow: 'hidden' },
  mascotAvatar: { width: '100%', height: '100%' },
  chartRow: { flexDirection: 'row', alignItems: 'center' },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  actionPill: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  piggyTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  piggyStatPill: { flexDirection: 'row', alignItems: 'center' },
  piggyArtWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', marginVertical: 4 },
  piggyArt: { width: '100%', height: '100%', borderRadius: 20 },
  piggyCta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  paginationOverlay: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 10 },
  paginationPill: { flexDirection: 'row', alignItems: 'center' },
  dot: { height: 7, borderRadius: 4 },
});
