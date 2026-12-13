// Dashboard thống kê, so sánh và đối chiếu chi tiêu: hàng ngày, hàng tuần, hằng tháng, hằng quý, hằng năm.
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { FilterChip } from '@/components/filter-chip';
import { GlassCard } from '@/components/glass-card';
import { GroupLabel } from '@/components/group-label';
import { LiquidGlassView } from '@/components/liquid-glass';
import { t, type TranslationKey } from '@/core/i18n';
import { formatMoney, formatSignedMoney } from '@/core/money';
import { useTheme } from '@/theme';

import { periodSummary, shiftPeriod } from './calc';
import { periods, type ExpenseBook, type ExpensePeriod } from './schema';

const PERIOD_LABEL_KEYS: Record<ExpensePeriod, TranslationKey> = {
  day: 'modules.chi-tieu.period.day',
  week: 'modules.chi-tieu.period.week',
  month: 'modules.chi-tieu.period.month',
  quarter: 'modules.chi-tieu.period.quarter',
  year: 'modules.chi-tieu.period.year',
};

function formatPercentVi(value: number): string {
  return `${String(value).replace('.', ',')}%`;
}

export function DashboardView({
  book,
  period,
  anchorAt,
  onChangePeriod,
  onChangeAnchor,
}: {
  book: ExpenseBook;
  period: ExpensePeriod;
  anchorAt: number;
  onChangePeriod: (next: ExpensePeriod) => void;
  onChangeAnchor: (nextAnchor: number) => void;
}) {
  const theme = useTheme();
  const summary = periodSummary(
    book.items,
    book.categories,
    book.tags,
    period,
    anchorAt,
    t('modules.chi-tieu.uncategorized'),
  );

  const maxTrend = Math.max(...summary.trend.map((bar) => bar.total), 1);

  const comparisonText = (() => {
    if (summary.previousTotal === 0 && summary.total === 0) {
      return t('modules.chi-tieu.dashboard.noComparison');
    }
    if (summary.deltaPercent === null) {
      return t('modules.chi-tieu.dashboard.compareNoPrev', {
        prevLabel: summary.previousLabel,
        delta: formatSignedMoney(summary.delta),
      });
    }
    const signedPct = summary.deltaPercent > 0 ? `+${formatPercentVi(summary.deltaPercent)}` : formatPercentVi(summary.deltaPercent);
    return t('modules.chi-tieu.dashboard.compareWithPrev', {
      prevLabel: summary.previousLabel,
      delta: formatSignedMoney(summary.delta),
      percent: signedPct,
    });
  })();

  return (
    <ScrollView
      testID="chi-tieu-dashboard"
      contentContainerStyle={{
        paddingHorizontal: theme.space.screenX,
        paddingTop: theme.space.sm,
        paddingBottom: theme.space.xxl * 2,
        gap: theme.space.lg,
      }}
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: theme.space.xs }}>
        {periods.map((item) => (
          <FilterChip
            key={item}
            testID={`chi-tieu-period-${item}`}
            accent="green"
            label={t(PERIOD_LABEL_KEYS[item])}
            selected={period === item}
            onPress={() => onChangePeriod(item)}
          />
        ))}
      </ScrollView>

      <View style={[styles.navRow, { gap: theme.space.sm }]}>
        <LiquidGlassView variant="pill" contentStyle={{ backgroundColor: theme.colors.freshAccentTint }}>
          <Pressable
            testID="chi-tieu-period-prev"
            accessibilityRole="button"
            onPress={() => onChangeAnchor(shiftPeriod(period, anchorAt, -1))}
            style={[
              styles.navBtn,
              {
                minHeight: theme.size.touchMin,
                paddingHorizontal: theme.space.md,
              },
            ]}
          >
            <Text style={[theme.type.badge, { color: theme.colors.tealText }]}>{t('modules.chi-tieu.dashboard.prev')}</Text>
          </Pressable>
        </LiquidGlassView>
        <Text testID="chi-tieu-period-label" style={[theme.type.bodyStrong, styles.navLabel, { color: theme.colors.text }]}>
          {summary.label}
        </Text>
        <LiquidGlassView variant="pill" contentStyle={{ backgroundColor: theme.colors.freshAccentTint }}>
          <Pressable
            testID="chi-tieu-period-next"
            accessibilityRole="button"
            onPress={() => onChangeAnchor(shiftPeriod(period, anchorAt, 1))}
            style={[
              styles.navBtn,
              {
                minHeight: theme.size.touchMin,
                paddingHorizontal: theme.space.md,
              },
            ]}
          >
            <Text style={[theme.type.badge, { color: theme.colors.tealText }]}>{t('modules.chi-tieu.dashboard.next')}</Text>
          </Pressable>
        </LiquidGlassView>
      </View>

      <View
        style={[
          styles.heroCard,
          {
            backgroundColor: theme.colors.greenSurface,
            borderRadius: theme.radius.card,
            borderWidth: theme.liquidGlass.rimWidth,
            borderTopColor: theme.liquidGlass.rimColor,
            borderLeftColor: theme.liquidGlass.sideRimColor,
            borderRightColor: theme.liquidGlass.sideRimColor,
            borderBottomColor: theme.liquidGlass.bottomRimColor,
            padding: theme.space.lg,
            gap: theme.space.xs,
            boxShadow: theme.liquidGlass.heroShadow,
          },
        ]}
      >
        <LinearGradient
          colors={[...theme.liquidGlass.sheenColors]}
          locations={[0, 0.45, 1]}
          start={{ x: 0.1, y: 0 }}
          end={{ x: 0.9, y: 1 }}
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
        />
        <LinearGradient
          colors={[...theme.liquidGlass.topReflectColors]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          pointerEvents="none"
          style={styles.topReflect}
        />
        <Text style={[theme.type.resultLabel, { color: theme.colors.onPrimaryMuted }]}>
          {t('modules.chi-tieu.dashboard.totalLabel', { period: summary.label })}
        </Text>
        <Text testID="chi-tieu-dash-total" style={[theme.type.display, { color: theme.colors.onPrimary }]}>
          {formatMoney(summary.total)}
        </Text>
        <Text testID="chi-tieu-dash-compare" style={[theme.type.caption, { color: theme.colors.onPrimaryHighlight }]}>
          {comparisonText}
        </Text>
        <View style={[styles.metaRow, { gap: theme.space.lg, marginTop: theme.space.sm }]}>
          <View>
            <Text style={[theme.type.caption, { color: theme.colors.onPrimaryMuted }]}>{t('modules.chi-tieu.dashboard.countLabel')}</Text>
            <Text testID="chi-tieu-dash-count" style={[theme.type.moneyStrong, { color: theme.colors.onPrimary }]}>
              {String(summary.count)}
            </Text>
          </View>
          <View>
            <Text style={[theme.type.caption, { color: theme.colors.onPrimaryMuted }]}>{t('modules.chi-tieu.dashboard.avgLabel')}</Text>
            <Text testID="chi-tieu-dash-avg" style={[theme.type.moneyStrong, { color: theme.colors.onPrimary }]}>
              {formatMoney(summary.average)}
            </Text>
          </View>
          <View>
            <Text style={[theme.type.caption, { color: theme.colors.onPrimaryMuted }]}>{t('modules.chi-tieu.dashboard.prevTotalLabel')}</Text>
            <Text testID="chi-tieu-dash-prev-total" style={[theme.type.moneyStrong, { color: theme.colors.onPrimary }]}>
              {formatMoney(summary.previousTotal)}
            </Text>
          </View>
        </View>
      </View>

      <View style={{ gap: theme.space.sm }}>
        <GroupLabel>{t('modules.chi-tieu.dashboard.trendTitle')}</GroupLabel>
        <GlassCard testID="chi-tieu-dash-trend">
          <View style={[styles.chartRow, { paddingVertical: theme.space.md, gap: theme.space.xs }]}>
            {summary.trend.map((bar) => {
              const heightRatio = bar.total > 0 ? Math.max(bar.total / maxTrend, 0.08) : 0.03;
              const barHeight = Math.round(heightRatio * 96);
              return (
                <Pressable
                  key={bar.anchorAt}
                  accessibilityRole="button"
                  onPress={() => onChangeAnchor(bar.anchorAt)}
                  style={styles.barCol}
                >
                  <View style={styles.barTrack}>
                    <View
                      style={{
                        height: barHeight,
                        width: '72%',
                        borderRadius: theme.radius.segment,
                        backgroundColor: bar.isCurrent ? theme.colors.primary : theme.colors.cyan,
                        opacity: bar.total > 0 ? (bar.isCurrent ? 1 : 0.55) : 0.2,
                      }}
                    />
                  </View>
                  <Text
                    style={[
                      theme.type.caption,
                      {
                        color: bar.isCurrent ? theme.colors.primaryDeep : theme.colors.textSecondary,
                        marginTop: theme.space.xs,
                      },
                    ]}
                  >
                    {bar.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </GlassCard>
      </View>

      <View style={{ gap: theme.space.sm }}>
        <GroupLabel>{t('modules.chi-tieu.dashboard.byCategoryTitle')}</GroupLabel>
        {summary.byCategory.length === 0 ? (
          <GlassCard>
            <Text style={[theme.type.body, { color: theme.colors.textSecondary, paddingVertical: theme.space.md }]}>
              {t('modules.chi-tieu.dashboard.emptyPeriod')}
            </Text>
          </GlassCard>
        ) : (
          <GlassCard testID="chi-tieu-dash-categories" separated>
            {summary.byCategory.map((row) => (
              <View key={row.categoryId || 'uncategorized'} style={{ paddingVertical: theme.space.md, gap: theme.space.xs }}>
                <View style={styles.between}>
                  <Text style={[theme.type.rowTitle, { color: theme.colors.text }]}>{row.name}</Text>
                  <Text style={[theme.type.rowValue, { color: theme.colors.text }]}>{formatMoney(row.total)}</Text>
                </View>
                <View style={[styles.progressTrack, { backgroundColor: theme.colors.divider, borderRadius: theme.radius.pill }]}>
                  <View
                    style={{
                      width: `${Math.min(Math.max(row.share, 0), 100)}%`,
                      height: 6,
                      borderRadius: theme.radius.pill,
                      backgroundColor: theme.colors.primary,
                    }}
                  />
                </View>
                <View style={styles.between}>
                  <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
                    {t('modules.chi-tieu.dashboard.categoryMeta', {
                      share: formatPercentVi(row.share),
                      count: row.count,
                    })}
                  </Text>
                  <Text
                    style={[
                      theme.type.caption,
                      {
                        color:
                          row.delta > 0
                            ? theme.colors.negative
                            : row.delta < 0
                              ? theme.colors.positive
                              : theme.colors.textSecondary,
                      },
                    ]}
                  >
                    {t('modules.chi-tieu.dashboard.categoryDelta', { delta: formatSignedMoney(row.delta) })}
                  </Text>
                </View>
              </View>
            ))}
          </GlassCard>
        )}
      </View>

      <View style={{ gap: theme.space.sm }}>
        <GroupLabel>{t('modules.chi-tieu.dashboard.byTagTitle')}</GroupLabel>
        {summary.byTag.length === 0 ? (
          <GlassCard>
            <Text style={[theme.type.body, { color: theme.colors.textSecondary, paddingVertical: theme.space.md }]}>
              {t('modules.chi-tieu.dashboard.emptyTags')}
            </Text>
          </GlassCard>
        ) : (
          <GlassCard testID="chi-tieu-dash-tags" separated>
            {summary.byTag.map((row) => (
              <View key={row.tagId} style={[styles.between, { paddingVertical: theme.space.md }]}>
                <View>
                  <Text style={[theme.type.rowTitle, { color: theme.colors.text }]}>{row.name}</Text>
                  <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
                    {t('modules.chi-tieu.dashboard.tagCount', { count: row.count })}
                  </Text>
                </View>
                <Text style={[theme.type.rowValue, { color: theme.colors.primary }]}>{formatMoney(row.total)}</Text>
              </View>
            ))}
          </GlassCard>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  navRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  navBtn: { alignItems: 'center', justifyContent: 'center' },
  navLabel: { flex: 1, textAlign: 'center' },
  heroCard: { overflow: 'hidden', position: 'relative' },
  topReflect: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 18,
  },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap' },
  chartRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  barCol: { flex: 1, alignItems: 'center' },
  barTrack: { height: 100, width: '100%', alignItems: 'center', justifyContent: 'flex-end' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  progressTrack: { height: 6, width: '100%', overflow: 'hidden' },
});
