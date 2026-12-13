import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AdSlot } from '@/components/ad-slot';
import { GroupLabel } from '@/components/group-label';
import { isFeeNoticeActive } from '@/core/fee-notice';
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
import { BOOK_KEY as EXPENSE_BOOK_KEY, MODULE_ID as EXPENSE_MODULE_ID } from '@/modules/chi-tieu/schema';
import { addBank, addDeposit, readBook as readPiggyBook } from '@/modules/heo-dat/ledger';
import { BOOK_KEY as PIGGY_BOOK_KEY, MODULE_ID as PIGGY_MODULE_ID } from '@/modules/heo-dat/schema';
import { useTheme } from '@/theme';

import { BentoGrid } from './bento-grid';
import { CategoryBar, type CategoryFilter } from './category-bar';
import { FeeBanner } from './fee-banner';
import { HeroSlider } from './hero-slider';
import { QuickPiggySheet } from './quick-piggy-sheet';
import { RecentList } from './recent-list';

const RECENT_LIMIT = 3;
const LAYER3_OVERLAP = 28;
const LAYER3_RADIUS = 34;

/**
 * Trang chủ Vén Khéo 3 lớp Liquid Glass:
 * - Layer 1: Slider hero full-width chiếm ~65% chiều cao màn hình (Chào hỏi, Dashboard chi tiêu, Heo đất nhanh)
 * - Layer 2: Dải phân loại category đặt đè (absolute) lên vùng dưới Layer 1 với nền kính mờ
 * - Layer 3: Khối bo góc trên nổi phủ lên mép dưới Layer 1, chứa các thẻ Bento Grid trong suốt nổi khối kiểu iOS 27
 */
export function Home() {
  const theme = useTheme();
  const router = useRouter();
  const { modules, analytics, preferences, notices, now } = useServices();
  const trades = useTradeSelection();
  const sellerProfile = useSellerProfile();
  const { notice: feeNotice, table: feeTable } = useFeeState();
  const recent = useRecentRecords(RECENT_LIMIT);

  const rawExpense = usePreference(EXPENSE_BOOK_KEY);
  const rawPiggy = usePreference(PIGGY_BOOK_KEY);
  const expenseBook = useMemo(() => readExpenseBook(rawExpense), [rawExpense]);
  const piggyBook = useMemo(() => readPiggyBook(rawPiggy), [rawPiggy]);

  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>(null);
  const [piggySheetOpen, setPiggySheetOpen] = useState(false);

  const { yours, explore } = homeSections(modules, trades);
  const filteredModules = useMemo(() => {
    if (selectedCategory === null) return null;
    return [...yours, ...explore].filter((m) => m.trades.includes(selectedCategory));
  }, [explore, selectedCategory, yours]);

  const openModule = (module: ModuleDefinition) => {
    if (module.status === 'available') {
      router.push({ pathname: '/module/[id]', params: { id: module.id } });
      return;
    }
    analytics.track('module_interest', { module: module.id });
    router.push({ pathname: '/coming-soon/[id]', params: { id: module.id } });
  };

  const openRecord = (record: SavedRecord) =>
    router.push({ pathname: '/module/[id]', params: { id: record.moduleId, record: record.id } });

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
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <ScrollView
        testID="home-scroll"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: theme.space.xxl * 4 }}
      >
        {/* LAYER 1 (Hero full-width ~65% màn) + LAYER 2 (Category mờ đè absolute lên vùng dưới Layer 1) */}
        <View style={styles.heroStage}>
          <HeroSlider
            userName={sellerProfile?.name ?? ''}
            expenseBook={expenseBook}
            piggyBook={piggyBook}
            now={now()}
            onOpenExpense={() => router.push({ pathname: '/module/[id]', params: { id: EXPENSE_MODULE_ID } })}
            onOpenPiggy={() => router.push({ pathname: '/module/[id]', params: { id: PIGGY_MODULE_ID } })}
            onQuickDeposit={() => setPiggySheetOpen(true)}
          />

          <View style={[styles.categoryOverlay, { bottom: LAYER3_OVERLAP + 6 }]}>
            <CategoryBar selected={selectedCategory} onSelect={setSelectedCategory} />
          </View>
        </View>

        {/* LAYER 3: Khối bo góc trên chứa Bento Grid với nền ánh màu mềm giúp thẻ Liquid Glass trong suốt nổi khối */}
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
                backgroundColor: theme.liquidGlass.sheetFill,
                paddingTop: theme.space.sm,
                paddingBottom: theme.space.xl,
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
            <View
              pointerEvents="none"
              style={[styles.orb, styles.orbTopRight, { backgroundColor: theme.colors.canvasOrbMint }]}
            />
            <View
              pointerEvents="none"
              style={[styles.orb, styles.orbMidLeft, { backgroundColor: theme.colors.canvasOrbSky }]}
            />
            <View
              pointerEvents="none"
              style={[styles.orb, styles.orbBottomRight, { backgroundColor: theme.colors.canvasOrbGold }]}
            />

            {/* Thanh kéo mảnh gợi ý mặt kính bo góc trên */}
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
      </ScrollView>

      {piggySheetOpen ? (
        <QuickPiggySheet
          visible={piggySheetOpen}
          banks={piggyBook.banks}
          onClose={() => setPiggySheetOpen(false)}
          onSubmit={handleQuickDeposit}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  heroStage: { position: 'relative' },
  categoryOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 15,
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
  orb: {
    position: 'absolute',
    borderRadius: 999,
  },
  orbTopRight: { width: 250, height: 250, top: -30, right: -70 },
  orbMidLeft: { width: 260, height: 260, top: 210, left: -90 },
  orbBottomRight: { width: 240, height: 240, bottom: 80, right: -60 },
});
