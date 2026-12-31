import { LinearGradient } from 'expo-linear-gradient';
import { useMemo, useRef, useState, type ComponentRef } from 'react';
import {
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

import { HeroCalendarSlide } from './hero-calendar-slide';
import { ExpenseSauStage, HelloMascotStage, PiggyShoeStage } from './hero-mascots';
import { MiniDonutChart, type DonutSlice } from './mini-donut-chart';

/** Khoảng trống cuối Layer 1 để Layer 2 (Category overlay) và viền bo trên Layer 3 không che nội dung. */
export const HERO_BOTTOM_OVERLAY_RESERVE = 116;

/** Chấm trang nằm ngay trên dải Category, nội dung cao phải dừng phía trên chúng. */
const PAGINATION_RESERVE = HERO_BOTTOM_OVERLAY_RESERVE + 16;
const SLIDES = [0, 1, 2, 3] as const;

export function getHeroHeight(windowHeight: number): number {
  return Math.min(Math.max(Math.round(windowHeight * 0.65), 490), 620);
}

type Props = {
  userName: string;
  expenseBook: ExpenseBook;
  piggyBook: PiggyBook;
  now: number;
  onOpenExpense: () => void;
  onOpenCalendar: () => void;
  onOpenPiggy: () => void;
  onQuickDeposit: () => void;
};

/**
 * Layer 1 — Slider hero full-width chiếm ~65% chiều cao màn hình với 4 màn hình:
 * 1) Hello: Shoe tung nhẹ đồng xu vàng & Sâu nhấn máy tính độc lập trên nền đồi cỏ tĩnh
 * 2) Quản lý chi tiêu: Dashboard 3 biểu đồ + Sâu lớn nhấn phím máy tính; chạm mở module
 * 3) Heo đất: Shoe tung đồng xu bay theo đường cong vào khe heo đất làm heo nảy vui; chạm mở bỏ ống heo
 * 4) Lịch chi tiêu: lưới tháng có thu, chi từng ngày; đổi tháng tại chỗ, chạm lưới mở tab Lịch
 */
export function HeroSlider({
  userName,
  expenseBook,
  piggyBook,
  now,
  onOpenExpense,
  onOpenCalendar,
  onOpenPiggy,
  onQuickDeposit,
}: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const slideWidth = Math.max(windowWidth, 320);
  const heroHeight = getHeroHeight(windowHeight);
  const topInset = Math.max(insets.top, theme.space.md) + theme.space.sm;
  const fullArtHeight = Math.round(slideWidth * (4 / 3));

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

  const maxTrend = useMemo(
    () => Math.max(...expenseSummary.trend.map((bar) => bar.total), 1),
    [expenseSummary.trend],
  );

  const piggyTotal = useMemo(() => savingsTotal(piggyBook.banks, piggyBook.deposits).total, [piggyBook]);

  const handleScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = event.nativeEvent.contentOffset.x;
    const next = Math.round(x / slideWidth);
    if (next >= 0 && next < SLIDES.length && next !== activeIndex) {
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
        {/* SLIDE 1: HELLO — SHOE & SÂU HOẠT ĐỘNG ĐỘC LẬP TRÊN NỀN ĐỒI CỎ TĨNH */}
        <View testID="hero-slide-hello" style={{ width: slideWidth, height: heroHeight }}>
          <LinearGradient
            colors={[...theme.gradients.helloHero]}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={styles.heroInner}
          >
            <HelloMascotStage slideWidth={slideWidth} fullArtHeight={fullArtHeight} active={activeIndex === 0} />
            <View
              style={{
                paddingHorizontal: theme.space.screenX,
                paddingTop: topInset + theme.space.sm,
              }}
            >
              <Text
                accessibilityRole="header"
                testID="hero-hello-greeting"
                style={[theme.type.screenTitleLarge, { color: theme.colors.text }]}
              >
                {t('home.hero.helloGreeting', { name: displayName })}
              </Text>
            </View>
          </LinearGradient>
        </View>

        {/* SLIDE 2: CHI TIÊU THÁNG NÀY CỦA BẠN — 3 BIỂU ĐỒ + SÂU NHẤN MÁY TÍNH */}
        <Pressable
          testID="hero-slide-chi-tieu"
          accessibilityRole="button"
          accessibilityLabel={t('home.hero.expenseTitle')}
          onPress={onOpenExpense}
          style={{ width: slideWidth, height: heroHeight }}
        >
          <LinearGradient
            colors={[...theme.gradients.chiTieuHero]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.heroInner}
          >
            <ExpenseSauStage bottom={HERO_BOTTOM_OVERLAY_RESERVE - 12} active={activeIndex === 1} />

            <View
              style={{
                paddingHorizontal: theme.space.screenX,
                paddingTop: topInset + theme.space.sm,
                gap: theme.space.md,
              }}
            >
              <View style={styles.expenseTitleRow}>
                <Text
                  testID="hero-expense-title"
                  style={[theme.type.screenTitleLarge, { flex: 1, color: theme.colors.text }]}
                >
                  {t('home.hero.expenseTitle')}
                </Text>
                <LiquidGlassView
                  variant="pill"
                  contentStyle={{ paddingHorizontal: theme.space.md, paddingVertical: theme.space.xs + 1 }}
                >
                  <Text testID="hero-expense-total" style={[theme.type.rowValue, { color: theme.colors.primaryDeep }]}>
                    {formatMoney(expenseSummary.total)}
                  </Text>
                </LiquidGlassView>
              </View>

              <View style={[styles.chartsGrid, { gap: theme.space.sm }]}>
                <LiquidGlassView
                  variant="card"
                  radius={theme.radius.card}
                  style={styles.chartCardHalf}
                  contentStyle={{ padding: theme.space.sm + 2, alignItems: 'center', gap: theme.space.xs }}
                >
                  <MiniDonutChart
                    slices={donutSlices}
                    total={expenseSummary.total}
                    size={84}
                    strokeWidth={11}
                    centerLabel={String(expenseSummary.count)}
                    centerSublabel={expenseSummary.label}
                  />
                </LiquidGlassView>

                <LiquidGlassView
                  variant="card"
                  radius={theme.radius.card}
                  style={styles.chartCardHalf}
                  contentStyle={{ padding: theme.space.sm + 2, minHeight: 104, justifyContent: 'space-between', gap: theme.space.xs }}
                >
                  <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
                    {t('home.hero.expenseTrend')}
                  </Text>
                  <View testID="hero-expense-trend" style={styles.trendRow}>
                    {expenseSummary.trend.slice(-6).map((bar) => {
                      const ratio = bar.total > 0 ? Math.max(bar.total / maxTrend, 0.14) : 0.1;
                      return (
                        <View key={bar.anchorAt} style={styles.trendCol}>
                          <View style={styles.trendTrack}>
                            <View
                              style={{
                                width: '72%',
                                height: Math.round(ratio * 46),
                                borderRadius: 4,
                                backgroundColor: bar.isCurrent ? theme.colors.primary : theme.colors.cyan,
                                opacity: bar.total > 0 ? (bar.isCurrent ? 1 : 0.65) : 0.25,
                              }}
                            />
                          </View>
                          <Text numberOfLines={1} style={[theme.type.tabLabel, { color: theme.colors.textSecondary }]}>
                            {bar.label}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                </LiquidGlassView>
              </View>

              <LiquidGlassView
                variant="card"
                radius={theme.radius.card}
                style={{ width: '58%' }}
                contentStyle={{ padding: theme.space.sm + 2, gap: theme.space.xs + 1 }}
              >
                <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
                  {t('home.hero.expenseTopCats')}
                </Text>
                {donutSlices.length > 0 ? (
                  donutSlices.slice(0, 3).map((slice) => {
                    const pct = expenseSummary.total > 0 ? Math.round((slice.value / expenseSummary.total) * 100) : 0;
                    return (
                      <View key={slice.id} style={{ gap: 2 }}>
                        <View style={styles.catBarLabelRow}>
                          <Text numberOfLines={1} style={[theme.type.tabLabel, { flex: 1, color: theme.colors.text }]}>
                            {slice.label}
                          </Text>
                          <Text style={[theme.type.tabLabel, { color: theme.colors.textSecondary }]}>{`${pct}%`}</Text>
                        </View>
                        <View style={[styles.catTrack, { backgroundColor: theme.colors.divider }]}>
                          <View
                            style={{
                              width: `${Math.min(Math.max(pct, 8), 100)}%`,
                              height: 5,
                              borderRadius: 999,
                              backgroundColor: slice.color,
                            }}
                          />
                        </View>
                      </View>
                    );
                  })
                ) : (
                  <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
                    {t('home.hero.expenseEmpty')}
                  </Text>
                )}
              </LiquidGlassView>
            </View>
          </LinearGradient>
        </Pressable>

        {/* SLIDE 3: HEO ĐẤT — SHOE TUNG XU VÀO HEO ĐẤT LÀM HEO NẢY VUI */}
        <Pressable
          testID="hero-slide-heo-dat"
          accessibilityRole="button"
          accessibilityLabel={t('home.hero.piggyQuestion')}
          onPress={onQuickDeposit}
          style={{ width: slideWidth, height: heroHeight }}
        >
          <LinearGradient
            colors={[...theme.gradients.heoDatHero]}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={styles.heroInner}
          >
            <PiggyShoeStage slideWidth={slideWidth} fullArtHeight={fullArtHeight} active={activeIndex === 2} />

            <View
              style={{
                paddingHorizontal: theme.space.screenX,
                paddingTop: topInset + theme.space.sm,
                gap: theme.space.sm,
              }}
            >
              <Text
                testID="hero-piggy-question"
                style={[theme.type.screenTitleLarge, { color: theme.colors.text }]}
              >
                {t('home.hero.piggyQuestion')}
              </Text>

              <View style={styles.piggyMetaRow}>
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
                      { paddingHorizontal: theme.space.md, paddingVertical: theme.space.xs + 1, gap: theme.space.xs },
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
              </View>
            </View>
          </LinearGradient>
        </Pressable>

        {/* SLIDE 4: LỊCH CHI TIÊU */}
        <HeroCalendarSlide
          items={expenseBook.items}
          now={now}
          width={slideWidth}
          height={heroHeight}
          topInset={topInset}
          bottomReserve={PAGINATION_RESERVE}
          onOpen={onOpenCalendar}
        />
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
          {SLIDES.map((index) => {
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
  expenseTitleRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  chartsGrid: { flexDirection: 'row', alignItems: 'stretch' },
  chartCardHalf: { flex: 1 },
  trendRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 4 },
  trendCol: { flex: 1, alignItems: 'center', gap: 2 },
  trendTrack: { height: 48, width: '100%', alignItems: 'center', justifyContent: 'flex-end' },
  catBarLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  catTrack: { height: 5, width: '100%', borderRadius: 999, overflow: 'hidden' },
  piggyMetaRow: { flexDirection: 'row', alignItems: 'center' },
  piggyStatPill: { flexDirection: 'row', alignItems: 'center' },
  paginationOverlay: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 10 },
  paginationPill: { flexDirection: 'row', alignItems: 'center' },
  dot: { height: 7, borderRadius: 4 },
});
