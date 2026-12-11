import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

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

/**
 * Trang chủ Vén Khéo phong cách Liquid Glass:
 * - Slider 3 màn hình cùng Shoe & Sâu (Chào hỏi, Dashboard chi tiêu, Heo đất nhanh)
 * - Bộ lọc phân loại tính năng (không chọn hiện tất cả)
 * - Lưới Bento Grid cho các ứng dụng và tiện ích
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
      {/* Nền màu tươi có ánh sáng mềm để hiệu ứng Liquid Glass nổi khối tự nhiên */}
      <LinearGradient
        colors={[...theme.gradients.canvas]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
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

      <SafeAreaView edges={['top']} style={styles.root}>
        <ScrollView
          testID="home-scroll"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingTop: theme.space.sm,
            paddingBottom: theme.space.xxl * 4,
          }}
        >
          <HeroSlider
            userName={sellerProfile?.name ?? ''}
            expenseBook={expenseBook}
            piggyBook={piggyBook}
            now={now()}
            onOpenExpense={() => router.push({ pathname: '/module/[id]', params: { id: EXPENSE_MODULE_ID } })}
            onOpenPiggy={() => router.push({ pathname: '/module/[id]', params: { id: PIGGY_MODULE_ID } })}
            onQuickDeposit={() => setPiggySheetOpen(true)}
          />

          {isFeeNoticeActive(feeNotice, now()) ? (
            <View style={{ marginTop: theme.space.md, paddingHorizontal: theme.space.screenX }}>
              <FeeBanner notice={feeNotice} onPress={() => router.push('/fees')} />
            </View>
          ) : null}

          <View style={{ marginTop: theme.space.lg }}>
            <CategoryBar selected={selectedCategory} onSelect={setSelectedCategory} />
          </View>

          {filteredModules !== null ? (
            section(
              t('home.bentoTitle'),
              'home-bento',
              <BentoGrid items={filteredModules} onOpen={openModule} testIDPrefix="module-tile" />,
            )
          ) : (
            <>
              {section(
                t('home.bentoTitle'),
                'home-bento',
                <BentoGrid items={yours} onOpen={openModule} testIDPrefix="module-tile" />,
              )}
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
        </ScrollView>
      </SafeAreaView>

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
  orb: {
    position: 'absolute',
    borderRadius: 999,
  },
  orbTopRight: { width: 260, height: 260, top: -60, right: -80 },
  orbMidLeft: { width: 240, height: 240, top: 340, left: -90 },
  orbBottomRight: { width: 220, height: 220, bottom: 90, right: -70 },
});
