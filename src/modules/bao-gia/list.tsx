import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { FilterChip } from '@/components/filter-chip';
import { GlassCard } from '@/components/glass-card';
import { LiquidGlassView } from '@/components/liquid-glass';
import { ModuleBackdrop } from '@/components/module-backdrop';
import { ModuleMascotBanner } from '@/components/module-mascot';
import { RecordRow } from '@/components/record-row';
import { useSaveGate } from '@/hooks/use-save-gate';
import type { QuoteLineHandoff } from '@/core/handoff';
import { t } from '@/core/i18n';
import { usePreference, useRecordQuota, useRecords, useServices } from '@/core/services';
import { useTheme } from '@/theme';

import {
  clearItemCategory,
  computeQuote,
  filterQuotes,
  formatQuoteNumber,
  newQuote,
  nextQuoteNumber,
  readPriceCategories,
  readPriceList,
  removePriceCategory,
  removePriceItem,
  renumberDuplicates,
  upsertPriceCategory,
  upsertPriceItem,
} from './quote';
import { draftOf, quoteOfRecord } from './record';
import { COUNTER_KEY, MODULE_ID, PRICE_CATEGORIES_KEY, PRICE_LIST_KEY, quoteStatuses, type QuoteLine, type QuoteStatus } from './schema';
import { PriceManagerSheet } from './sheets';

const lastIssuedOf = (value: unknown) => (typeof value === 'number' && Number.isSafeInteger(value) ? value : 0);

/**
 * Danh sách báo giá (AC 5): lọc theo trạng thái, tìm theo tên khách, tạo báo giá mới có số tự tăng (AC 3).
 * `incoming`: hạng mục từ module khác; tạo ngay một báo giá mới chỉ có các hạng mục đó rồi mở (US-18 AC 4, US-19).
 */
export function QuoteList({ incoming = null }: { incoming?: readonly QuoteLineHandoff[] | null }) {
  const theme = useTheme();
  const router = useRouter();
  const { records, preferences, analytics, now } = useServices();
  const gateSave = useSaveGate();
  const saved = useRecords();
  const quota = useRecordQuota(MODULE_ID);
  const [status, setStatus] = useState<QuoteStatus | null>(null);
  const [query, setQuery] = useState('');
  const [priceManagerOpen, setPriceManagerOpen] = useState(false);
  const priceList = readPriceList(usePreference(PRICE_LIST_KEY));
  const priceCategories = readPriceCategories(usePreference(PRICE_CATEGORIES_KEY));

  const quotes = useMemo(
    () => saved.filter((record) => record.moduleId === MODULE_ID).map((record) => ({ record, quote: quoteOfRecord(record) })),
    [saved],
  );
  const shown = filterQuotes(quotes, status, query);

  // Báo giá trùng số (nhân bản ở màn Đã lưu, khôi phục từ tệp): bản tạo sau nhận số mới để số không trùng (AC 3).
  useEffect(() => {
    const { changes, lastIssued } = renumberDuplicates(
      quotes.map(({ record, quote }) => ({ id: record.id, number: quote.number, createdAt: record.createdAt })),
      lastIssuedOf(preferences.get(COUNTER_KEY)),
    );
    if (changes.size === 0) return;
    preferences.set(COUNTER_KEY, lastIssued);
    for (const { record, quote } of quotes) {
      const number = changes.get(record.id);
      if (number !== undefined) records.update(record.id, draftOf({ ...quote, number }));
    }
  }, [quotes, preferences, records]);

  const create = (lines: readonly QuoteLine[] = [], open: 'push' | 'replace' = 'push') =>
    gateSave(MODULE_ID, () => {
      const used = records.list().filter((record) => record.moduleId === MODULE_ID).map((record) => quoteOfRecord(record).number);
      const number = nextQuoteNumber(lastIssuedOf(preferences.get(COUNTER_KEY)), used);
      preferences.set(COUNTER_KEY, number);
      const record = records.create(draftOf({ ...newQuote(number, now()), lines }));
      analytics.track('record_saved', { module: MODULE_ID });
      // Báo giá tạo từ module khác thay chỗ màn danh sách: quay lại thì về module đã gửi.
      router[open]({ pathname: '/module/[id]', params: { id: MODULE_ID, record: record.id } });
    });

  // Tạo đúng một lần cho mỗi lần mở, kể cả khi hiệu ứng chạy lại.
  const received = useRef(false);
  useEffect(() => {
    if (!incoming || received.current) return;
    received.current = true;
    create(
      incoming.map((line) => ({ priceItemId: null, name: line.name, unit: line.unit, quantity: line.quantity ?? 1, unitPrice: line.unitPrice })),
      'replace',
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ chạy theo hạng mục nhận được
  }, [incoming]);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.freshStart }]}>
      <ModuleBackdrop variant="fresh" />
      <ScrollView
        testID="bao-gia-list"
        style={styles.root}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingHorizontal: theme.space.screenX, paddingTop: theme.space.sm, paddingBottom: theme.space.xxl, gap: theme.space.md }}
      >
        <ModuleMascotBanner
          mascot="both"
          motion="tally"
          mood={quotes.length > 0 ? 'positive' : 'default'}
          title={t('modules.bao-gia.title')}
          subtitle={t('modules.bao-gia.summary')}
        />
        <View style={[styles.actionRow, { gap: theme.space.sm }]}>
          <Button testID="bao-gia-create" label={t('modules.bao-gia.list.create')} onPress={() => create()} style={styles.root} />
          <Button
            testID="bao-gia-manage-prices"
            variant="outline"
            label={t('modules.bao-gia.list.priceList')}
            onPress={() => setPriceManagerOpen(true)}
          />
        </View>
        {quota.limit !== null ? (
          <Text testID="bao-gia-quota" style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
            {t('modules.bao-gia.list.quota', { used: Math.min(quota.used, quota.limit), limit: quota.limit })}
          </Text>
        ) : null}
        {quotes.length === 0 ? (
          <LiquidGlassView variant="card" contentStyle={{ paddingHorizontal: theme.space.cardX, paddingVertical: theme.space.lg }}>
            <Text testID="bao-gia-empty" style={[theme.type.body, { color: theme.colors.textSecondary }]}>
              {t('modules.bao-gia.list.empty')}
            </Text>
          </LiquidGlassView>
        ) : (
          <>
            <LiquidGlassView variant="pill" contentStyle={{ paddingHorizontal: theme.space.cardX }}>
              <TextInput
                testID="bao-gia-search"
                accessibilityLabel={t('modules.bao-gia.list.searchLabel')}
                value={query}
                onChangeText={setQuery}
                placeholder={t('modules.bao-gia.list.searchPlaceholder')}
                placeholderTextColor={theme.colors.textTertiary}
                selectionColor={theme.colors.primary}
                returnKeyType="search"
                autoCorrect={false}
                clearButtonMode="while-editing"
                style={[theme.type.body, styles.input, { color: theme.colors.text, minHeight: theme.size.rowMinHeight }]}
              />
            </LiquidGlassView>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              accessibilityLabel={t('modules.bao-gia.list.filterLabel')}
              style={{ marginHorizontal: -theme.space.screenX }}
              contentContainerStyle={{ paddingHorizontal: theme.space.screenX, gap: theme.space.sm }}
            >
              <FilterChip testID="bao-gia-filter-all" label={t('modules.bao-gia.list.all')} selected={status === null} onPress={() => setStatus(null)} />
              {quoteStatuses.map((item) => (
                <FilterChip
                  key={item}
                  testID={`bao-gia-filter-${item}`}
                  label={t(`modules.bao-gia.status.${item}`)}
                  selected={status === item}
                  onPress={() => setStatus(item)}
                />
              ))}
            </ScrollView>
            {shown.length === 0 ? (
              <LiquidGlassView variant="card" contentStyle={{ paddingHorizontal: theme.space.cardX, paddingVertical: theme.space.lg }}>
                <Text testID="bao-gia-no-match" style={[theme.type.body, { color: theme.colors.textSecondary }]}>
                  {t('modules.bao-gia.list.noMatch')}
                </Text>
              </LiquidGlassView>
            ) : (
              <GlassCard separated>
                {shown.map(({ record, quote }) => (
                  <RecordRow
                    key={record.id}
                    testID={`bao-gia-row-${record.id}`}
                    name={record.name}
                    subtitle={t('modules.bao-gia.detail', { number: formatQuoteNumber(quote.number), status: t(`modules.bao-gia.status.${quote.status}`) })}
                    headline={{ value: computeQuote(quote).total, kind: 'amount' }}
                    onPress={() => router.push({ pathname: '/module/[id]', params: { id: MODULE_ID, record: record.id } })}
                  />
                ))}
              </GlassCard>
            )}
          </>
        )}
      </ScrollView>
      <PriceManagerSheet
        visible={priceManagerOpen}
        items={priceList}
        categories={priceCategories}
        onSaveItem={(item) => preferences.set(PRICE_LIST_KEY, upsertPriceItem(readPriceList(preferences.get(PRICE_LIST_KEY)), item))}
        onDeleteItem={(id) => preferences.set(PRICE_LIST_KEY, removePriceItem(readPriceList(preferences.get(PRICE_LIST_KEY)), id))}
        onSaveCategory={(category) =>
          preferences.set(PRICE_CATEGORIES_KEY, upsertPriceCategory(readPriceCategories(preferences.get(PRICE_CATEGORIES_KEY)), category))
        }
        onDeleteCategory={(id) => {
          preferences.set(PRICE_CATEGORIES_KEY, removePriceCategory(readPriceCategories(preferences.get(PRICE_CATEGORIES_KEY)), id));
          preferences.set(PRICE_LIST_KEY, clearItemCategory(readPriceList(preferences.get(PRICE_LIST_KEY)), id));
        }}
        onClose={() => setPriceManagerOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  actionRow: { flexDirection: 'row', alignItems: 'center' },
  input: { paddingVertical: 0 },
});
