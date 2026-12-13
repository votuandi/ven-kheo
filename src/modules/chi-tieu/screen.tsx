// Màn chính Quản lý chi tiêu: chuyển đổi giữa danh sách Khoản chi (lọc nhóm/tag, thêm/sửa/xóa)
// và Dashboard thống kê, so sánh, đối chiếu (ngày, tuần, tháng, quý, năm).
import { LiquidGlassSegmentedControl as SegmentedControl } from '@/components/liquid-glass-segmented-control';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { FilterChip } from '@/components/filter-chip';
import { GlassCard } from '@/components/glass-card';
import { GroupLabel } from '@/components/group-label';
import { LiquidGlassView } from '@/components/liquid-glass';
import { ModuleBackdrop } from '@/components/module-backdrop';
import { ModuleMascotBanner, type MascotMood } from '@/components/module-mascot';
import { UndoBar } from '@/components/undo-bar';
import { t, type TranslationKey } from '@/core/i18n';
import type { ModuleScreenProps } from '@/core/module-registry';
import { formatMoney } from '@/core/money';
import { usePreference, useServices } from '@/core/services';
import { useTheme } from '@/theme';

import { formatDateTime, periodSummary } from './calc';
import { DashboardView } from './dashboard';
import {
  addCategory,
  addTag,
  filteredItems,
  findCategoryByName,
  findTagByName,
  readBook,
  removeCategory,
  removeItem,
  removeTag,
  restoreItem,
  upsertItem,
} from './ledger';
import {
  BOOK_KEY,
  MODULE_ID,
  UNDO_MS,
  type ExpenseBook,
  type ExpenseCategory,
  type ExpenseItem,
  type ExpensePeriod,
  type ExpenseTag,
} from './schema';
import { ExpenseSheet, TaxonomySheet, type ExpenseForm } from './sheets';

const newId = (prefix: string, time: number) =>
  `${prefix}-${time.toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

const tabs = ['list', 'dashboard'] as const;

export function ChiTieuScreen(_props: ModuleScreenProps) {
  const theme = useTheme();
  const { preferences, analytics, now } = useServices();
  const book = readBook(usePreference(BOOK_KEY));

  const [tab, setTab] = useState<(typeof tabs)[number]>('list');
  const [period, setPeriod] = useState<ExpensePeriod>('month');
  const [anchorAt, setAnchorAt] = useState<number>(() => now());
  const [filterCat, setFilterCat] = useState<string | null>(null);
  const [filterTag, setFilterTag] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<ExpenseItem | null>(null);
  const [taxonomyOpen, setTaxonomyOpen] = useState(false);
  const [undo, setUndo] = useState<{ item: ExpenseItem; index: number } | null>(null);

  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), UNDO_MS);
    return () => clearTimeout(timer);
  }, [undo]);

  const current = () => readBook(preferences.get(BOOK_KEY));
  const save = (change: (prev: ExpenseBook) => ExpenseBook) => preferences.set(BOOK_KEY, change(current()));

  const handleCreateCategory = (name: string): ExpenseCategory | null => {
    const trimmed = name.trim();
    if (trimmed === '') return null;
    const prev = current();
    const existing = findCategoryByName(prev, trimmed);
    if (existing) return existing;
    const created: ExpenseCategory = { id: newId('cat', now()), name: trimmed };
    save((latest) => addCategory(latest, created));
    return created;
  };

  const handleCreateTag = (name: string): ExpenseTag | null => {
    const trimmed = name.trim();
    if (trimmed === '') return null;
    const prev = current();
    const existing = findTagByName(prev, trimmed);
    if (existing) return existing;
    const created: ExpenseTag = { id: newId('tag', now()), name: trimmed };
    save((latest) => addTag(latest, created));
    return created;
  };

  const handleRemoveCategory = (id: string) => {
    save((prev) => removeCategory(prev, id));
    if (filterCat === id) setFilterCat(null);
  };

  const handleRemoveTag = (id: string) => {
    save((prev) => removeTag(prev, id));
    if (filterTag === id) setFilterTag(null);
  };

  const handleSaveExpense = (form: ExpenseForm): TranslationKey | null => {
    const item: ExpenseItem = {
      id: form.id ?? newId('exp', now()),
      title: form.title,
      amount: form.amount,
      categoryId: form.categoryId,
      tagIds: form.tagIds,
      note: form.note,
      location: form.location,
      at: form.at,
    };
    save((prev) => upsertItem(prev, item));
    analytics.track('record_saved', { module: MODULE_ID });
    setSheetOpen(false);
    setEditing(null);
    return null;
  };

  const handleRemoveExpense = (item: ExpenseItem) => {
    const prev = current();
    const index = prev.items.findIndex((existing) => existing.id === item.id);
    if (index < 0) return;
    save((latest) => removeItem(latest, item.id));
    setUndo({ item, index });
  };

  const handleUndo = () => {
    if (!undo) return;
    const { item, index } = undo;
    setUndo(null);
    save((prev) => restoreItem(prev, item, index));
  };

  const categoryNameById = new Map(book.categories.map((c) => [c.id, c.name]));
  const tagNameById = new Map(book.tags.map((tg) => [tg.id, tg.name]));
  const visibleItems = filteredItems(book, { categoryId: filterCat, tagId: filterTag });
  const monthSummary = periodSummary(
    book.items,
    book.categories,
    book.tags,
    'month',
    now(),
    t('modules.chi-tieu.uncategorized'),
  );

  const mascotMood: MascotMood =
    monthSummary.previousTotal > 0 && monthSummary.delta > 0
      ? 'negative'
      : monthSummary.count > 0
        ? 'positive'
        : 'default';

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.freshEnd }]}>
      <ModuleBackdrop variant="canvas" />
      <View style={{ paddingHorizontal: theme.space.screenX, paddingTop: theme.space.sm, paddingBottom: theme.space.sm }}>
        <SegmentedControl
          testID="chi-tieu-tabs"
          values={[t('modules.chi-tieu.tabs.list'), t('modules.chi-tieu.tabs.dashboard')]}
          selectedIndex={tabs.indexOf(tab)}
          onChange={(event) => {
            const next = tabs[event.nativeEvent.selectedSegmentIndex];
            if (next) setTab(next);
          }}
        />
      </View>

      {tab === 'dashboard' ? (
        <DashboardView
          book={book}
          period={period}
          anchorAt={anchorAt}
          onChangePeriod={(next) => {
            setPeriod(next);
            setAnchorAt(now());
          }}
          onChangeAnchor={setAnchorAt}
        />
      ) : (
        <ScrollView
          testID="chi-tieu-list-view"
          contentContainerStyle={{
            paddingHorizontal: theme.space.screenX,
            paddingTop: theme.space.xs,
            paddingBottom: theme.space.xxl * 2,
            gap: theme.space.lg,
          }}
        >
          <ModuleMascotBanner
            mascot="sau"
            motion="calc"
            mood={mascotMood}
            title={t('modules.chi-tieu.title')}
            subtitle={t('modules.chi-tieu.summary')}
          />

          <View
            style={[
              styles.summaryCard,
              {
                backgroundColor: theme.colors.primarySurface,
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
              {t('modules.chi-tieu.list.monthTotalLabel', { month: monthSummary.label })}
            </Text>
            <Text testID="chi-tieu-month-total" style={[theme.type.display, { color: theme.colors.onPrimary }]}>
              {formatMoney(monthSummary.total)}
            </Text>
            <Text style={[theme.type.caption, { color: theme.colors.onPrimaryMuted }]}>
              {t('modules.chi-tieu.list.monthSummary', { count: monthSummary.count })}
            </Text>
          </View>

          <View style={[styles.actionRow, { gap: theme.space.sm }]}>
            <View style={styles.grow}>
              <Button
                testID="chi-tieu-add-expense"
                label={t('modules.chi-tieu.actions.addExpense')}
                onPress={() => {
                  setEditing(null);
                  setSheetOpen(true);
                }}
              />
            </View>
            <LiquidGlassView variant="card" radius={theme.radius.button} contentStyle={{ backgroundColor: theme.colors.primaryTint }}>
              <Pressable
                testID="chi-tieu-open-taxonomy"
                accessibilityRole="button"
                onPress={() => setTaxonomyOpen(true)}
                style={[
                  styles.secondaryBtn,
                  {
                    paddingHorizontal: theme.space.md,
                    minHeight: theme.size.primaryButtonHeight,
                  },
                ]}
              >
                <Text style={[theme.type.bodyStrong, { color: theme.colors.primaryDeep }]}>
                  {t('modules.chi-tieu.actions.manageTaxonomy')}
                </Text>
              </Pressable>
            </LiquidGlassView>
          </View>

          {book.categories.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: theme.space.xs }}>
              <FilterChip
                testID="chi-tieu-filter-cat-all"
                label={t('modules.chi-tieu.filter.allCategories')}
                selected={filterCat === null}
                onPress={() => setFilterCat(null)}
              />
              {book.categories.map((cat) => (
                <FilterChip
                  key={cat.id}
                  testID={`chi-tieu-filter-cat-${cat.id}`}
                  label={cat.name}
                  selected={filterCat === cat.id}
                  onPress={() => setFilterCat(filterCat === cat.id ? null : cat.id)}
                />
              ))}
            </ScrollView>
          ) : null}

          {book.tags.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: theme.space.xs }}>
              <FilterChip
                testID="chi-tieu-filter-tag-all"
                label={t('modules.chi-tieu.filter.allTags')}
                selected={filterTag === null}
                onPress={() => setFilterTag(null)}
              />
              {book.tags.map((tag) => (
                <FilterChip
                  key={tag.id}
                  testID={`chi-tieu-filter-tag-${tag.id}`}
                  label={tag.name}
                  selected={filterTag === tag.id}
                  onPress={() => setFilterTag(filterTag === tag.id ? null : tag.id)}
                />
              ))}
            </ScrollView>
          ) : null}

          <View style={{ gap: theme.space.sm }}>
            <GroupLabel>{t('modules.chi-tieu.list.itemsTitle', { count: visibleItems.length })}</GroupLabel>
            {visibleItems.length === 0 ? (
              <GlassCard>
                <Text testID="chi-tieu-empty" style={[theme.type.body, { color: theme.colors.textSecondary, paddingVertical: theme.space.md }]}>
                  {t('modules.chi-tieu.list.empty')}
                </Text>
              </GlassCard>
            ) : (
              <GlassCard testID="chi-tieu-items" separated>
                {visibleItems.map((item) => {
                  const categoryLabel = categoryNameById.get(item.categoryId) ?? t('modules.chi-tieu.uncategorized');
                  const tagLabels = item.tagIds
                    .map((id) => tagNameById.get(id))
                    .filter((name): name is string => Boolean(name));
                  return (
                    <View key={item.id} testID={`chi-tieu-item-${item.id}`} style={[styles.itemRow, { paddingVertical: theme.space.md, gap: theme.space.sm }]}>
                      <Pressable
                        testID={`chi-tieu-edit-${item.id}`}
                        accessibilityRole="button"
                        onPress={() => {
                          setEditing(item);
                          setSheetOpen(true);
                        }}
                        style={styles.grow}
                      >
                        <View style={styles.between}>
                          <Text style={[theme.type.rowTitle, styles.grow, { color: theme.colors.text }]}>{item.title}</Text>
                          <Text style={[theme.type.rowValue, { color: theme.colors.negative }]}>{formatMoney(item.amount)}</Text>
                        </View>
                        <Text style={[theme.type.caption, { color: theme.colors.textSecondary, marginTop: theme.space.xxs }]}>
                          {t('modules.chi-tieu.list.metaLine', {
                            category: categoryLabel,
                            time: formatDateTime(item.at),
                          })}
                        </Text>
                        {item.location !== '' ? (
                          <Text style={[theme.type.caption, { color: theme.colors.textTertiary, marginTop: theme.space.xxs }]}>
                            {t('modules.chi-tieu.list.locationLine', { location: item.location })}
                          </Text>
                        ) : null}
                        {item.note !== '' ? (
                          <Text style={[theme.type.caption, { color: theme.colors.textSecondary, marginTop: theme.space.xxs }]}>
                            {item.note}
                          </Text>
                        ) : null}
                        {tagLabels.length > 0 ? (
                          <View style={[styles.tagRow, { gap: theme.space.xs, marginTop: theme.space.xs }]}>
                            {tagLabels.map((name) => (
                              <View
                                key={name}
                                style={[
                                  styles.tagPill,
                                  {
                                    backgroundColor: theme.colors.tealTint,
                                    borderRadius: theme.radius.pill,
                                    borderWidth: StyleSheet.hairlineWidth,
                                    borderColor: theme.liquidGlass.rimColor,
                                    paddingHorizontal: theme.space.sm,
                                    paddingVertical: theme.space.xxs,
                                  },
                                ]}
                              >
                                <Text style={[theme.type.caption, { color: theme.colors.tealText }]}>{name}</Text>
                              </View>
                            ))}
                          </View>
                        ) : null}
                      </Pressable>
                      <Pressable
                        testID={`chi-tieu-delete-${item.id}`}
                        accessibilityRole="button"
                        onPress={() => handleRemoveExpense(item)}
                        style={[styles.deleteBtn, { minHeight: theme.size.touchMin, minWidth: theme.size.touchMin }]}
                      >
                        <Text style={[theme.type.caption, { color: theme.colors.negative }]}>{t('modules.chi-tieu.actions.delete')}</Text>
                      </Pressable>
                    </View>
                  );
                })}
              </GlassCard>
            )}
          </View>
        </ScrollView>
      )}

      <ExpenseSheet
        visible={sheetOpen}
        editing={editing}
        categories={book.categories}
        tags={book.tags}
        now={now()}
        onCreateCategory={handleCreateCategory}
        onCreateTag={handleCreateTag}
        onSubmit={handleSaveExpense}
        onClose={() => {
          setSheetOpen(false);
          setEditing(null);
        }}
      />

      <TaxonomySheet
        visible={taxonomyOpen}
        categories={book.categories}
        tags={book.tags}
        onAddCategory={handleCreateCategory}
        onRemoveCategory={handleRemoveCategory}
        onAddTag={handleCreateTag}
        onRemoveTag={handleRemoveTag}
        onClose={() => setTaxonomyOpen(false)}
      />

      {undo ? (
        <UndoBar
          testID="chi-tieu-undo"
          message={t('modules.chi-tieu.undo.deleted', { title: undo.item.title })}
          onUndo={handleUndo}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  summaryCard: { overflow: 'hidden', position: 'relative' },
  topReflect: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 18,
  },
  actionRow: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
  secondaryBtn: { alignItems: 'center', justifyContent: 'center' },
  itemRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap' },
  tagPill: {},
  deleteBtn: { alignItems: 'flex-end', justifyContent: 'center' },
});
