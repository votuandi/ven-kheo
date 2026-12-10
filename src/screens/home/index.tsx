import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AdSlot } from '@/components/ad-slot';
import { GroupLabel } from '@/components/group-label';
import { isFeeNoticeActive } from '@/core/fee-notice';
import { t } from '@/core/i18n';
import { homeSections, type ModuleDefinition } from '@/core/module-registry';
import type { SavedRecord } from '@/core/records';
import { useFeeState, useRecentRecords, useServices, useTradeSelection } from '@/core/services';
import { useTheme } from '@/theme';

import { ExploreTile } from './explore-tile';
import { FeeBanner } from './fee-banner';
import { ModuleTile } from './module-tile';
import { RecentList } from './recent-list';

const RECENT_LIMIT = 3;

function pairs<T>(items: readonly T[]): [T, T | undefined][] {
  const rows: [T, T | undefined][] = [];
  for (let i = 0; i < items.length; i += 2) rows.push([items[i] as T, items[i + 1]]);
  return rows;
}

/** Trang chủ (US-02): đọc mọi module từ sổ, không biết tên module cụ thể. */
export function Home() {
  const theme = useTheme();
  const router = useRouter();
  const { modules, analytics, now } = useServices();
  const trades = useTradeSelection();
  const { notice: feeNotice, table: feeTable } = useFeeState();
  const recent = useRecentRecords(RECENT_LIMIT);
  const { yours, explore } = homeSections(modules, trades);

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

  const section = (label: string, testID: string, children: ReactNode) => (
    <View testID={testID} style={{ gap: theme.space.cardGap, marginTop: theme.space.xl }}>
      <GroupLabel>{label}</GroupLabel>
      {children}
    </View>
  );
  const grid = (items: readonly ModuleDefinition[], cell: (m: ModuleDefinition, index: number) => ReactNode) =>
    pairs(items).map(([left, right], row) => (
      <View key={left.id} style={[styles.row, { gap: theme.space.cardGap }]}>
        {cell(left, row * 2)}
        {right ? cell(right, row * 2 + 1) : <View style={styles.spacer} />}
      </View>
    ));

  return (
    <SafeAreaView edges={['top']} style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <ScrollView
        testID="home-scroll"
        contentContainerStyle={{ paddingHorizontal: theme.space.screenX, paddingTop: theme.space.lg, paddingBottom: theme.space.xxl }}
      >
        <View style={{ gap: theme.space.xs + 2 }}>
          <Text testID="app-title" style={[theme.type.brand, { color: theme.colors.link }]}>
            {t('app.name')}
          </Text>
          <Text accessibilityRole="header" style={[theme.type.screenTitleLarge, { color: theme.colors.text }]}>
            {t('home.title')}
          </Text>
        </View>

        {isFeeNoticeActive(feeNotice, now()) ? (
          <View style={{ marginTop: theme.space.md + 2 }}>
            <FeeBanner notice={feeNotice} onPress={() => router.push('/fees')} />
          </View>
        ) : null}

        {section(
          t('home.yours'),
          'home-yours',
          grid(yours, (module, index) => (
            <ModuleTile key={module.id} module={module} featured={index === 0} onPress={() => openModule(module)} />
          )),
        )}

        {recent.length > 0
          ? section(t('home.recent'), 'home-recent', <RecentList records={recent} modules={modules} fees={feeTable} onOpen={openRecord} />)
          : null}

        {explore.length > 0
          ? section(
              t('home.explore'),
              'home-explore',
              grid(explore, (module) => (
                <ExploreTile key={module.id} module={module} onPress={() => openModule(module)} />
              )),
            )
          : null}

        {/* Banner quảng cáo của bản miễn phí, cuối Trang chủ (US-11). */}
        <AdSlot placement="home" style={{ marginTop: theme.space.xl }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  row: { flexDirection: 'row' },
  spacer: { flex: 1 },
});
