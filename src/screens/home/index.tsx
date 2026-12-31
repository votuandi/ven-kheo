import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AdSlot } from '@/components/ad-slot';
import { GroupLabel } from '@/components/group-label';
import { GuidedTourModal } from '@/components/guided-tour';
import { isFeeNoticeActive } from '@/core/fee-notice';
import {
  buildHomeTourSteps,
  GUIDED_TOUR_KEY,
  isHomeTourNeeded,
  markHomeTourSeen,
  parseGuidedTourState,
} from '@/core/guided-tour';
import { t } from '@/core/i18n';
import { homeSections, type ModuleDefinition } from '@/core/module-registry';
import type { SavedRecord } from '@/core/records';
import {
  useFeeState,
  usePreference,
  useRecentRecords,
  useSellerProfile,
  useServices,
  useTradeSelection,
} from '@/core/services';
import { readBook as readExpenseBook } from '@/modules/chi-tieu/ledger';
import { BOOK_KEY as EXPENSE_BOOK_KEY, MODULE_ID as EXPENSE_MODULE_ID, TAB_PARAM as EXPENSE_TAB_PARAM } from '@/modules/chi-tieu/schema';
import { addBank, addDeposit, readBook as readPiggyBook } from '@/modules/heo-dat/ledger';
import { BOOK_KEY as PIGGY_BOOK_KEY, MODULE_ID as PIGGY_MODULE_ID } from '@/modules/heo-dat/schema';
import { useTheme } from '@/theme';

import { BentoGrid } from './bento-grid';
import { CategoryBar, type CategoryFilter } from './category-bar';
import { FeeBanner } from './fee-banner';
import { getHeroHeight, HeroSlider } from './hero-slider';
import { QuickPiggySheet } from './quick-piggy-sheet';
import { RecentList } from './recent-list';

const RECENT_LIMIT = 3;
const LAYER3_OVERLAP = 28;
const LAYER3_RADIUS = 34;
const CATEGORY_BAR_HEIGHT = 58;
const LAYER3_CAP_HEIGHT = 22;

/**
 * Trang chủ Vén Khéo 3 lớp Clear Liquid Glass:
 * - Layer 1: Slider hero full-width chiếm ~65% chiều cao màn hình
 * - Layer 2: Dải nút Category nổi trên vùng dưới Layer 1; khi cuộn lên tới đỉnh màn hình sẽ dừng lại,
 *   không cuộn qua khỏi Category buttons — cuộn tiếp chỉ cuộn nội dung trong Layer 3
 * - Layer 3: Khối bo góc trên đồng tông Hero 1 chứa Bento Grid 3–4 thẻ/hàng trong suốt nổi khối
 */
export function Home() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const { modules, analytics, preferences, notices, now } = useServices();
  const trades = useTradeSelection();
  const sellerProfile = useSellerProfile();
  const { notice: feeNotice, table: feeTable } = useFeeState();
  const recent = useRecentRecords(RECENT_LIMIT);

  const rawExpense = usePreference(EXPENSE_BOOK_KEY);
  const rawPiggy = usePreference(PIGGY_BOOK_KEY);
  const rawTour = usePreference(GUIDED_TOUR_KEY);
  const expenseBook = useMemo(() => readExpenseBook(rawExpense), [rawExpense]);
  const piggyBook = useMemo(() => readPiggyBook(rawPiggy), [rawPiggy]);
  const tourState = useMemo(() => parseGuidedTourState(rawTour), [rawTour]);
  const homeTourSteps = useMemo(() => buildHomeTourSteps(), []);

  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>(null);
  const [piggySheetOpen, setPiggySheetOpen] = useState(false);

  const showHomeTour = isHomeTourNeeded(tourState) && !piggySheetOpen;
  const finishHomeTour = () => preferences.set(GUIDED_TOUR_KEY, markHomeTourSeen(tourState));

  const topSafe = Math.max(insets.top, theme.space.md);
  const heroHeight = getHeroHeight(windowHeight);
  const initialCategoryTop = heroHeight - LAYER3_OVERLAP - CATEGORY_BAR_HEIGHT - 4;
  const pinnedCategoryTop = topSafe + 2;
  const pinThreshold = Math.max(initialCategoryTop - pinnedCategoryTop, 1);

  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
    },
  });

  // Thanh Category trượt theo Hero cho tới khi chạm đỉnh rồi dừng hẳn tại đó.
  const stickyCategoryStyle = useAnimatedStyle(() => {
    const top = Math.max(pinnedCategoryTop, initialCategoryTop - scrollY.value);
    return {
      transform: [{ translateY: top }],
    };
  });

  // Khi cuộn chạm ngưỡng dừng, hiện phần nền + mép bo trên cố định để Layer 3 cuộn gọn bên dưới Category buttons.
  const pinnedMaskStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      scrollY.value,
      [Math.max(pinThreshold - 16, 0), pinThreshold],
      [0, 1],
      Extrapolation.CLAMP,
    ),
  }));

  const { yours, explore } = homeSections(modules, trades);
  const filteredModules = useMemo(() => {
    if (selectedCategory === null) return null;
    return [...yours, ...explore].filter((m) => m.trades.includes(selectedCategory));
  }, [explore, selectedCategory, yours]);

  const openModule = useCallback(
    (module: ModuleDefinition) => {
      if (module.status === 'available') {
        router.push({ pathname: '/module/[id]', params: { id: module.id } });
        return;
      }
      analytics.track('module_interest', { module: module.id });
      router.push({ pathname: '/coming-soon/[id]', params: { id: module.id } });
    },
    [analytics, router],
  );

  const openRecord = useCallback(
    (record: SavedRecord) =>
      router.push({ pathname: '/module/[id]', params: { id: record.moduleId, record: record.id } }),
    [router],
  );

  const handleQuickDeposit = ({ bankId, amount, note }: { bankId: string | null; amount: number; note: string }) => {
    const timestamp = now();
    let nextBook = piggyBook;
    let targetBank = bankId ? nextBook.banks.find((b) => b.id === bankId) : nextBook.banks[0];

    if (!targetBank) {
      const created = {
        id: `bank-${timestamp}`,
        name: t('home.hero.piggyDefaultBank'),
        initialAmount: 0,
        createdAt: timestamp,
      };
      nextBook = addBank(nextBook, created);
      targetBank = created;
    }

    nextBook = addDeposit(nextBook, {
      id: `dep-${timestamp}`,
      bankId: targetBank.id,
      amount,
      note,
      at: timestamp,
    });

    preferences.set(PIGGY_BOOK_KEY, nextBook);
    setPiggySheetOpen(false);
    notices.show('home.hero.piggySavedNotice');
  };

  const section = (label: string, testID: string, children: ReactNode) => (
    <View testID={testID} style={{ gap: theme.space.cardGap, marginTop: theme.space.lg, paddingHorizontal: theme.space.screenX }}>
      <GroupLabel>{label}</GroupLabel>
      {children}
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.freshStart }]}>
      <Animated.ScrollView
        testID="home-scroll"
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        removeClippedSubviews={Platform.OS === 'android'}
        onScroll={onScroll}
        contentContainerStyle={{ paddingBottom: theme.space.xxl * 4 }}
      >
        {/* LAYER 1: Hero full-width ~65% màn hình */}
        <HeroSlider
          userName={sellerProfile?.name ?? ''}
          expenseBook={expenseBook}
          piggyBook={piggyBook}
          now={now()}
          onOpenExpense={() => router.push({ pathname: '/module/[id]', params: { id: EXPENSE_MODULE_ID } })}
          onOpenCalendar={() => router.push({ pathname: '/module/[id]', params: { id: EXPENSE_MODULE_ID, [EXPENSE_TAB_PARAM]: 'calendar' } })}
          onOpenPiggy={() => router.push({ pathname: '/module/[id]', params: { id: PIGGY_MODULE_ID } })}
          onQuickDeposit={() => setPiggySheetOpen(true)}
        />

        {/* LAYER 3: Khối bo góc trên đồng tông Hero 1 chứa Bento Grid 3–4 thẻ/hàng */}
        <View
          testID="home-layer-3"
          style={[
            styles.layer3Outer,
            {
              marginTop: -LAYER3_OVERLAP,
              borderTopLeftRadius: LAYER3_RADIUS,
              borderTopRightRadius: LAYER3_RADIUS,
              boxShadow: theme.liquidGlass.sheetShadow,
            },
          ]}
        >
          <View
            style={[
              styles.layer3Clip,
              {
                borderTopLeftRadius: LAYER3_RADIUS,
                borderTopRightRadius: LAYER3_RADIUS,
                borderTopWidth: theme.liquidGlass.rimWidth,
                borderLeftWidth: StyleSheet.hairlineWidth,
                borderRightWidth: StyleSheet.hairlineWidth,
                borderColor: theme.liquidGlass.rimColor,
                backgroundColor: theme.colors.freshStart,
                paddingTop: theme.space.sm,
                paddingBottom: theme.space.xl,
                minHeight: Math.max(windowHeight - (pinnedCategoryTop + CATEGORY_BAR_HEIGHT), 480),
              },
            ]}
          >
            <LinearGradient
              colors={[...theme.gradients.helloHero]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              pointerEvents="none"
              style={StyleSheet.absoluteFill}
            />

            <View style={styles.handleWrap}>
              <View style={[styles.handle, { backgroundColor: theme.colors.primaryTint }]} />
            </View>

            {isFeeNoticeActive(feeNotice, now()) ? (
              <View style={{ marginTop: theme.space.sm, paddingHorizontal: theme.space.screenX }}>
                <FeeBanner notice={feeNotice} onPress={() => router.push('/fees')} />
              </View>
            ) : null}

            {filteredModules !== null ? (
              <View
                testID="home-bento"
                style={{ marginTop: theme.space.md, paddingHorizontal: theme.space.screenX }}
              >
                <BentoGrid items={filteredModules} onOpen={openModule} testIDPrefix="module-tile" />
              </View>
            ) : (
              <>
                <View
                  testID="home-bento"
                  style={{ marginTop: theme.space.md, paddingHorizontal: theme.space.screenX }}
                >
                  <BentoGrid items={yours} onOpen={openModule} testIDPrefix="module-tile" />
                </View>
                {explore.length > 0
                  ? section(
                      t('home.explore'),
                      'home-explore',
                      <BentoGrid items={explore} onOpen={openModule} testIDPrefix="explore-tile" />,
                    )
                  : null}
              </>
            )}

            {recent.length > 0
              ? section(
                  t('home.recent'),
                  'home-recent',
                  <RecentList records={recent} modules={modules} fees={feeTable} onOpen={openRecord} />,
                )
              : null}

            {/* Banner quảng cáo của bản miễn phí, cuối Trang chủ (US-11). */}
            <View style={{ paddingHorizontal: theme.space.screenX }}>
              <AdSlot placement="home" style={{ marginTop: theme.space.xl }} />
            </View>
          </View>
        </View>
      </Animated.ScrollView>

      {/* Lớp nền + mép bo trên cố định khi đã cuộn chạm đỉnh: giữ Category buttons đứng yên, chỉ Layer 3 cuộn bên dưới */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.pinnedMask,
          {
            height: pinnedCategoryTop + CATEGORY_BAR_HEIGHT + LAYER3_CAP_HEIGHT + 4,
            backgroundColor: theme.colors.freshStart,
          },
          pinnedMaskStyle,
        ]}
      >
        <View style={{ height: pinnedCategoryTop + CATEGORY_BAR_HEIGHT + 4 }} />
        <View
          style={[
            styles.pinnedCap,
            {
              height: LAYER3_CAP_HEIGHT,
              borderTopLeftRadius: LAYER3_RADIUS,
              borderTopRightRadius: LAYER3_RADIUS,
              borderTopWidth: theme.liquidGlass.rimWidth,
              borderLeftWidth: StyleSheet.hairlineWidth,
              borderRightWidth: StyleSheet.hairlineWidth,
              borderColor: theme.liquidGlass.rimColor,
              backgroundColor: theme.colors.freshStart,
              boxShadow: theme.liquidGlass.sheetShadow,
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: theme.colors.primaryTint }]} />
        </View>
      </Animated.View>

      {/* LAYER 2: Category buttons dừng ở đỉnh màn hình khi cuộn tới */}
      <Animated.View
        pointerEvents="box-none"
        style={[styles.stickyCategoryOverlay, stickyCategoryStyle]}
      >
        <CategoryBar selected={selectedCategory} onSelect={setSelectedCategory} />
      </Animated.View>

      {piggySheetOpen ? (
        <QuickPiggySheet
          visible={piggySheetOpen}
          banks={piggyBook.banks}
          onClose={() => setPiggySheetOpen(false)}
          onSubmit={handleQuickDeposit}
        />
      ) : null}

      <GuidedTourModal
        testID="home-guided-tour"
        visible={showHomeTour}
        steps={homeTourSteps}
        onComplete={finishHomeTour}
        onSkip={finishHomeTour}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  pinnedMask: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 30,
  },
  pinnedCap: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  stickyCategoryOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 35,
  },
  layer3Outer: {
    zIndex: 20,
    overflow: 'visible',
  },
  layer3Clip: {
    overflow: 'hidden',
    position: 'relative',
  },
  handleWrap: {
    alignItems: 'center',
    paddingTop: 4,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 999,
  },
});
