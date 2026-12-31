// Các tấm trượt của Quản lý chi tiêu: tạo/sửa khoản chi và quản lý nhóm chi tiêu + tags.
import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { FilterChip } from '@/components/filter-chip';
import { GlassCard } from '@/components/glass-card';
import { GroupLabel } from '@/components/group-label';
import { LiquidGlassSegmentedControl as SegmentedControl } from '@/components/liquid-glass-segmented-control';
import { MoneyInputRow } from '@/components/money-input-row';
import { Sheet } from '@/components/sheet';
import { t, type TranslationKey } from '@/core/i18n';
import { formatNumber, parseMoney } from '@/core/money';
import { useTheme } from '@/theme';

import { formatDateTime, parseDateTime } from './calc';
import { itemKinds, type ExpenseCategory, type ExpenseItem, type ExpenseTag, type ItemKind } from './schema';

function TextField({
  label,
  value,
  onChangeText,
  placeholder,
  testID,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  testID: string;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.md }]}>
      <Text style={[theme.type.body, { color: theme.colors.textTertiary }]}>{label}</Text>
      <TextInput
        testID={testID}
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.textSecondary}
        selectionColor={theme.colors.primary}
        style={[theme.type.body, styles.grow, styles.right, { color: theme.colors.text, minHeight: theme.size.touchMin }]}
      />
    </View>
  );
}

export type ExpenseForm = {
  id?: string;
  kind: ItemKind;
  title: string;
  amount: number;
  categoryId: string;
  tagIds: string[];
  note: string;
  location: string;
  at: number;
};

export function ExpenseSheet({
  visible,
  editing,
  categories,
  tags,
  now,
  onCreateCategory,
  onCreateTag,
  onSubmit,
  onClose,
}: {
  visible: boolean;
  editing: ExpenseItem | null;
  categories: readonly ExpenseCategory[];
  tags: readonly ExpenseTag[];
  now: number;
  onCreateCategory: (name: string) => ExpenseCategory | null;
  onCreateTag: (name: string) => ExpenseTag | null;
  onSubmit: (form: ExpenseForm) => TranslationKey | null;
  onClose: () => void;
}) {
  const title = editing ? t('modules.chi-tieu.form.editTitle') : t('modules.chi-tieu.form.addTitle');
  return (
    <Sheet testID="chi-tieu-expense-sheet" visible={visible} onClose={onClose} title={title}>
      {visible ? (
        <ExpenseFields
          key={editing?.id ?? 'new'}
          editing={editing}
          categories={categories}
          tags={tags}
          now={now}
          onCreateCategory={onCreateCategory}
          onCreateTag={onCreateTag}
          onSubmit={onSubmit}
        />
      ) : null}
    </Sheet>
  );
}

function ExpenseFields({
  editing,
  categories,
  tags,
  now,
  onCreateCategory,
  onCreateTag,
  onSubmit,
}: {
  editing: ExpenseItem | null;
  categories: readonly ExpenseCategory[];
  tags: readonly ExpenseTag[];
  now: number;
  onCreateCategory: (name: string) => ExpenseCategory | null;
  onCreateTag: (name: string) => ExpenseTag | null;
  onSubmit: (form: ExpenseForm) => TranslationKey | null;
}) {
  const theme = useTheme();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [kind, setKind] = useState<ItemKind>(editing?.kind ?? 'expense');
  const [title, setTitle] = useState(editing?.title ?? '');
  const [amountText, setAmountText] = useState(editing ? formatNumber(editing.amount) : '');
  const [categoryId, setCategoryId] = useState(editing?.categoryId ?? (categories[0]?.id ?? ''));
  const [tagIds, setTagIds] = useState<string[]>(() => [...(editing?.tagIds ?? [])]);
  const [location, setLocation] = useState(editing?.location ?? '');
  const [note, setNote] = useState(editing?.note ?? '');
  const [dateTimeText, setDateTimeText] = useState(() => formatDateTime(editing?.at ?? now));
  const [quickCat, setQuickCat] = useState('');
  const [quickTag, setQuickTag] = useState('');
  const [error, setError] = useState<TranslationKey | null>(null);

  const toggleTag = (id: string) => {
    setTagIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const handleQuickAddCategory = () => {
    const created = onCreateCategory(quickCat);
    if (created) {
      setCategoryId(created.id);
      setQuickCat('');
    }
  };

  const handleQuickAddTag = () => {
    const created = onCreateTag(quickTag);
    if (created) {
      setTagIds((prev) => (prev.includes(created.id) ? prev : [...prev, created.id]));
      setQuickTag('');
    }
  };

  const submit = () => {
    const trimmedTitle = title.trim();
    if (trimmedTitle === '') {
      setError('modules.chi-tieu.form.emptyTitle');
      return;
    }
    const amount = parseMoney(amountText);
    if (amount === null || amount <= 0) {
      setError('modules.chi-tieu.form.badAmount');
      return;
    }
    const at = parseDateTime(dateTimeText, now);
    if (at === null) {
      setError('modules.chi-tieu.form.badDateTime');
      return;
    }
    setError(
      onSubmit({
        ...(editing ? { id: editing.id } : {}),
        kind,
        title: trimmedTitle,
        amount,
        // Nhóm chỉ dành cho khoản chi.
        categoryId: kind === 'income' ? '' : categoryId,
        tagIds,
        note: note.trim(),
        location: location.trim(),
        at,
      }),
    );
  };

  const scrollToBottom = () => {
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 140);
  };

  return (
    <ScrollView
      ref={scrollRef}
      keyboardShouldPersistTaps="handled"
      style={styles.sheetScroll}
      contentContainerStyle={{ gap: theme.space.md, paddingBottom: theme.space.sm }}
    >
      <SegmentedControl
        testID="chi-tieu-form-kind"
        accent="green"
        values={itemKinds.map((item) => t(`modules.chi-tieu.kind.${item}`))}
        selectedIndex={itemKinds.indexOf(kind)}
        onChange={(event) => {
          const next = itemKinds[event.nativeEvent.selectedSegmentIndex];
          if (next) setKind(next);
        }}
      />
      <GlassCard separated>
        <TextField
          testID="chi-tieu-form-title"
          label={t('modules.chi-tieu.form.title')}
          value={title}
          onChangeText={setTitle}
          placeholder={t('modules.chi-tieu.form.titlePlaceholder')}
        />
        <MoneyInputRow
          testID="chi-tieu-form-amount"
          emphasis="primary"
          label={t('modules.chi-tieu.form.amount')}
          value={amountText}
          onChangeText={setAmountText}
          unit={t('modules.chi-tieu.dong')}
        />
        <TextField
          testID="chi-tieu-form-datetime"
          label={t('modules.chi-tieu.form.dateTime')}
          value={dateTimeText}
          onChangeText={setDateTimeText}
          placeholder={t('modules.chi-tieu.form.dateTimePlaceholder')}
        />
        <TextField
          testID="chi-tieu-form-location"
          label={t('modules.chi-tieu.form.location')}
          value={location}
          onChangeText={setLocation}
          placeholder={t('modules.chi-tieu.form.locationPlaceholder')}
        />
        <TextField
          testID="chi-tieu-form-note"
          label={t('modules.chi-tieu.form.note')}
          value={note}
          onChangeText={setNote}
          placeholder={t('modules.chi-tieu.form.notePlaceholder')}
        />
      </GlassCard>

      {kind === 'expense' ? (
        <View style={{ gap: theme.space.xs }}>
          <GroupLabel>{t('modules.chi-tieu.form.category')}</GroupLabel>
          <View style={[styles.chipWrap, { gap: theme.space.xs }]}>
            {categories.map((cat) => (
              <FilterChip
                key={cat.id}
                testID={`chi-tieu-form-cat-${cat.id}`}
                label={cat.name}
                accent="green"
                selected={categoryId === cat.id}
                onPress={() => setCategoryId(categoryId === cat.id ? '' : cat.id)}
              />
            ))}
          </View>
          <View style={[styles.inlineAdd, { gap: theme.space.sm }]}>
            <TextInput
              testID="chi-tieu-quick-cat-input"
              value={quickCat}
              onChangeText={setQuickCat}
              onFocus={scrollToBottom}
              placeholder={t('modules.chi-tieu.form.quickCatPlaceholder')}
              placeholderTextColor={theme.colors.textSecondary}
              selectionColor={theme.colors.primary}
              style={[
                theme.type.body,
                styles.grow,
                styles.inlineInput,
                {
                  color: theme.colors.text,
                  backgroundColor: theme.liquidGlass.cardFill,
                  borderColor: theme.liquidGlass.sideRimColor,
                  borderRadius: theme.radius.button,
                  paddingHorizontal: theme.space.md,
                  minHeight: theme.size.touchMin,
                },
              ]}
            />
            <Pressable
              testID="chi-tieu-quick-cat-add"
              accessibilityRole="button"
              onPress={handleQuickAddCategory}
              style={[
                styles.smallBtn,
                {
                  backgroundColor: theme.colors.primaryTint,
                  borderRadius: theme.radius.button,
                  borderWidth: theme.liquidGlass.rimWidth,
                  borderColor: theme.liquidGlass.rimColor,
                  paddingHorizontal: theme.space.md,
                  minHeight: theme.size.touchMin,
                  boxShadow: theme.liquidGlass.pillShadow,
                },
              ]}
            >
              <Text style={[theme.type.badge, { color: theme.colors.primaryDeep }]}>{t('modules.chi-tieu.actions.addShort')}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <View style={{ gap: theme.space.xs }}>
        <GroupLabel>{t('modules.chi-tieu.form.tags')}</GroupLabel>
        <View style={[styles.chipWrap, { gap: theme.space.xs }]}>
          {tags.map((tag) => (
            <FilterChip
              key={tag.id}
              testID={`chi-tieu-form-tag-${tag.id}`}
              label={tag.name}
              accent="gold"
              selected={tagIds.includes(tag.id)}
              onPress={() => toggleTag(tag.id)}
            />
          ))}
        </View>
        <View style={[styles.inlineAdd, { gap: theme.space.sm }]}>
          <TextInput
            testID="chi-tieu-quick-tag-input"
            value={quickTag}
            onChangeText={setQuickTag}
            onFocus={scrollToBottom}
            placeholder={t('modules.chi-tieu.form.quickTagPlaceholder')}
            placeholderTextColor={theme.colors.textSecondary}
            selectionColor={theme.colors.primary}
            style={[
              theme.type.body,
              styles.grow,
              styles.inlineInput,
              {
                color: theme.colors.text,
                backgroundColor: theme.liquidGlass.cardFill,
                borderColor: theme.liquidGlass.sideRimColor,
                borderRadius: theme.radius.button,
                paddingHorizontal: theme.space.md,
                minHeight: theme.size.touchMin,
              },
            ]}
          />
          <Pressable
            testID="chi-tieu-quick-tag-add"
            accessibilityRole="button"
            onPress={handleQuickAddTag}
            style={[
              styles.smallBtn,
              {
                backgroundColor: theme.colors.primaryTint,
                borderRadius: theme.radius.button,
                borderWidth: theme.liquidGlass.rimWidth,
                borderColor: theme.liquidGlass.rimColor,
                paddingHorizontal: theme.space.md,
                minHeight: theme.size.touchMin,
                boxShadow: theme.liquidGlass.pillShadow,
              },
            ]}
          >
            <Text style={[theme.type.badge, { color: theme.colors.primaryDeep }]}>{t('modules.chi-tieu.actions.addShort')}</Text>
          </Pressable>
        </View>
      </View>

      {error ? (
        <Text testID="chi-tieu-form-error" accessibilityLiveRegion="polite" style={[theme.type.notice, { color: theme.colors.negative }]}>
          {t(error)}
        </Text>
      ) : null}
      <Button testID="chi-tieu-form-save" tone="green" label={t('modules.chi-tieu.form.save')} onPress={submit} />
    </ScrollView>
  );
}

export function TaxonomySheet({
  visible,
  categories,
  tags,
  onAddCategory,
  onRemoveCategory,
  onAddTag,
  onRemoveTag,
  onClose,
}: {
  visible: boolean;
  categories: readonly ExpenseCategory[];
  tags: readonly ExpenseTag[];
  onAddCategory: (name: string) => ExpenseCategory | null;
  onRemoveCategory: (id: string) => void;
  onAddTag: (name: string) => ExpenseTag | null;
  onRemoveTag: (id: string) => void;
  onClose: () => void;
}) {
  return (
    <Sheet testID="chi-tieu-taxonomy-sheet" visible={visible} onClose={onClose} title={t('modules.chi-tieu.taxonomy.title')}>
      {visible ? (
        <TaxonomyFields
          categories={categories}
          tags={tags}
          onAddCategory={onAddCategory}
          onRemoveCategory={onRemoveCategory}
          onAddTag={onAddTag}
          onRemoveTag={onRemoveTag}
          onClose={onClose}
        />
      ) : null}
    </Sheet>
  );
}

function TaxonomyFields({
  categories,
  tags,
  onAddCategory,
  onRemoveCategory,
  onAddTag,
  onRemoveTag,
  onClose,
}: {
  categories: readonly ExpenseCategory[];
  tags: readonly ExpenseTag[];
  onAddCategory: (name: string) => ExpenseCategory | null;
  onRemoveCategory: (id: string) => void;
  onAddTag: (name: string) => ExpenseTag | null;
  onRemoveTag: (id: string) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [catName, setCatName] = useState('');
  const [tagName, setTagName] = useState('');

  const scrollToBottom = () => {
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 140);
  };

  const addCat = () => {
    if (onAddCategory(catName)) setCatName('');
  };
  const addTg = () => {
    if (onAddTag(tagName)) setTagName('');
  };

  return (
    <ScrollView
      ref={scrollRef}
      keyboardShouldPersistTaps="handled"
      style={styles.sheetScroll}
      contentContainerStyle={{ gap: theme.space.lg, paddingBottom: theme.space.sm }}
    >
      <View style={{ gap: theme.space.sm }}>
        <GroupLabel>{t('modules.chi-tieu.taxonomy.categoriesTitle')}</GroupLabel>
        <View style={[styles.inlineAdd, { gap: theme.space.sm }]}>
          <TextInput
            testID="chi-tieu-tax-cat-input"
            value={catName}
            onChangeText={setCatName}
            placeholder={t('modules.chi-tieu.taxonomy.categoryPlaceholder')}
            placeholderTextColor={theme.colors.textSecondary}
            selectionColor={theme.colors.primary}
            style={[
              theme.type.body,
              styles.grow,
              styles.inlineInput,
              {
                color: theme.colors.text,
                backgroundColor: theme.liquidGlass.cardFill,
                borderColor: theme.liquidGlass.sideRimColor,
                borderRadius: theme.radius.button,
                paddingHorizontal: theme.space.md,
                minHeight: theme.size.touchMin,
              },
            ]}
          />
          <Pressable
            testID="chi-tieu-tax-cat-add"
            accessibilityRole="button"
            onPress={addCat}
            style={[
              styles.smallBtn,
              {
                backgroundColor: theme.colors.primary,
                borderRadius: theme.radius.button,
                borderWidth: theme.liquidGlass.rimWidth,
                borderColor: theme.liquidGlass.rimColor,
                paddingHorizontal: theme.space.md,
                minHeight: theme.size.touchMin,
                boxShadow: theme.liquidGlass.pillShadow,
              },
            ]}
          >
            <Text style={[theme.type.badge, { color: theme.colors.onPrimary }]}>{t('modules.chi-tieu.actions.addShort')}</Text>
          </Pressable>
        </View>
        {categories.length === 0 ? (
          <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t('modules.chi-tieu.taxonomy.emptyCategories')}</Text>
        ) : (
          <GlassCard separated>
            {categories.map((cat) => (
              <View key={cat.id} testID={`chi-tieu-tax-cat-${cat.id}`} style={[styles.row, { minHeight: theme.size.rowMinHeight }]}>
                <Text style={[theme.type.body, { color: theme.colors.text }]}>{cat.name}</Text>
                <Pressable
                  testID={`chi-tieu-tax-cat-del-${cat.id}`}
                  accessibilityRole="button"
                  onPress={() => onRemoveCategory(cat.id)}
                  style={[styles.smallBtn, { minHeight: theme.size.touchMin, minWidth: theme.size.touchMin }]}
                >
                  <Text style={[theme.type.caption, { color: theme.colors.negative }]}>{t('modules.chi-tieu.actions.delete')}</Text>
                </Pressable>
              </View>
            ))}
          </GlassCard>
        )}
      </View>

      <View style={{ gap: theme.space.sm }}>
        <GroupLabel>{t('modules.chi-tieu.taxonomy.tagsTitle')}</GroupLabel>
        <View style={[styles.inlineAdd, { gap: theme.space.sm }]}>
          <TextInput
            testID="chi-tieu-tax-tag-input"
            value={tagName}
            onChangeText={setTagName}
            onFocus={scrollToBottom}
            placeholder={t('modules.chi-tieu.taxonomy.tagPlaceholder')}
            placeholderTextColor={theme.colors.textSecondary}
            selectionColor={theme.colors.primary}
            style={[
              theme.type.body,
              styles.grow,
              styles.inlineInput,
              {
                color: theme.colors.text,
                backgroundColor: theme.liquidGlass.cardFill,
                borderColor: theme.liquidGlass.sideRimColor,
                borderRadius: theme.radius.button,
                paddingHorizontal: theme.space.md,
                minHeight: theme.size.touchMin,
              },
            ]}
          />
          <Pressable
            testID="chi-tieu-tax-tag-add"
            accessibilityRole="button"
            onPress={addTg}
            style={[
              styles.smallBtn,
              {
                backgroundColor: theme.colors.primary,
                borderRadius: theme.radius.button,
                borderWidth: theme.liquidGlass.rimWidth,
                borderColor: theme.liquidGlass.rimColor,
                paddingHorizontal: theme.space.md,
                minHeight: theme.size.touchMin,
                boxShadow: theme.liquidGlass.pillShadow,
              },
            ]}
          >
            <Text style={[theme.type.badge, { color: theme.colors.onPrimary }]}>{t('modules.chi-tieu.actions.addShort')}</Text>
          </Pressable>
        </View>
        {tags.length === 0 ? (
          <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t('modules.chi-tieu.taxonomy.emptyTags')}</Text>
        ) : (
          <GlassCard separated>
            {tags.map((tag) => (
              <View key={tag.id} testID={`chi-tieu-tax-tag-${tag.id}`} style={[styles.row, { minHeight: theme.size.rowMinHeight }]}>
                <Text style={[theme.type.body, { color: theme.colors.text }]}>{tag.name}</Text>
                <Pressable
                  testID={`chi-tieu-tax-tag-del-${tag.id}`}
                  accessibilityRole="button"
                  onPress={() => onRemoveTag(tag.id)}
                  style={[styles.smallBtn, { minHeight: theme.size.touchMin, minWidth: theme.size.touchMin }]}
                >
                  <Text style={[theme.type.caption, { color: theme.colors.negative }]}>{t('modules.chi-tieu.actions.delete')}</Text>
                </Pressable>
              </View>
            ))}
          </GlassCard>
        )}
      </View>

      <Button testID="chi-tieu-taxonomy-done" tone="green" label={t('modules.chi-tieu.actions.done')} onPress={onClose} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  sheetScroll: { flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  grow: { flex: 1 },
  right: { textAlign: 'right' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap' },
  inlineAdd: { flexDirection: 'row', alignItems: 'center' },
  inlineInput: { borderWidth: 1 },
  smallBtn: { alignItems: 'center', justifyContent: 'center' },
});
