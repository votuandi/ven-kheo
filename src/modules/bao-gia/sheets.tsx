// Ba tấm trượt của màn Báo giá: chọn khách, bảng giá của tôi, sửa một hạng mục.
import { useState, type ReactNode } from 'react';
import { Animated, PanResponder, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { FilterChip } from '@/components/filter-chip';
import { GlassCard } from '@/components/glass-card';
import { LiquidGlassSwitch } from '@/components/liquid-glass-switch';
import { GroupLabel } from '@/components/group-label';
import { LiquidGlassView } from '@/components/liquid-glass';
import { MoneyInputRow } from '@/components/money-input-row';
import { Sheet } from '@/components/sheet';
import { t } from '@/core/i18n';
import { formatMoney, formatMoneyInput, formatQuantity, parseDecimalInput, parseMoney, QUANTITY_INPUT } from '@/core/money';
import { useTheme } from '@/theme';

import type { Customer, PriceCategory, PriceItem, QuoteLine } from './schema';
import { templateIds, templateItems, templateTitle, type TemplateId } from './templates';

const LIST_MAX_HEIGHT = 300;
const SWIPE_DELETE_WIDTH = 76;

/** Hàng kéo sang trái để hiện nút Xóa kiểu iOS; chạm khi đang đóng sẽ mở sửa. */
function SwipeToDeleteRow({
  children,
  deleteTestID,
  deleteLabel,
  onDelete,
  onPress,
  rowTestID,
}: {
  children: ReactNode;
  deleteTestID: string;
  deleteLabel: string;
  onDelete: () => void;
  onPress: () => void;
  rowTestID: string;
}) {
  const theme = useTheme();
  const [swipe] = useState(() => {
    const translateX = new Animated.Value(0);
    let open = false;
    const snapTo = (nextOpen: boolean) => {
      open = nextOpen;
      Animated.spring(translateX, {
        toValue: nextOpen ? -SWIPE_DELETE_WIDTH : 0,
        useNativeDriver: true,
        bounciness: 4,
        speed: 18,
      }).start();
    };
    const panResponder = PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dx) > 10 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.4,
      onPanResponderMove: (_, gesture) => {
        const base = open ? -SWIPE_DELETE_WIDTH : 0;
        const next = Math.max(-SWIPE_DELETE_WIDTH - 16, Math.min(0, base + gesture.dx));
        translateX.setValue(next);
      },
      onPanResponderRelease: (_, gesture) => {
        const shouldOpen = open ? gesture.dx < SWIPE_DELETE_WIDTH * 0.35 : gesture.dx < -SWIPE_DELETE_WIDTH * 0.4;
        snapTo(shouldOpen);
      },
      onPanResponderTerminate: () => {
        snapTo(open);
      },
    });
    return { translateX, snapTo, panResponder, isOpen: () => open };
  });

  return (
    <View style={styles.swipeWrap}>
      <Pressable
        testID={deleteTestID}
        accessibilityRole="button"
        accessibilityLabel={deleteLabel}
        onPress={() => {
          swipe.snapTo(false);
          onDelete();
        }}
        style={[
          styles.swipeDelete,
          {
            width: SWIPE_DELETE_WIDTH,
            backgroundColor: theme.colors.negative,
            borderRadius: theme.radius.button,
          },
        ]}
      >
        <Text style={[theme.type.badge, { color: theme.colors.onPrimary }]}>{deleteLabel}</Text>
      </Pressable>
      <Animated.View
        {...swipe.panResponder.panHandlers}
        style={[
          styles.swipeFront,
          {
            backgroundColor: theme.liquidGlass.sheetFill,
            transform: [{ translateX: swipe.translateX }],
          },
        ]}
      >
        <Pressable
          testID={rowTestID}
          accessibilityRole="button"
          onPress={() => {
            if (swipe.isOpen()) {
              swipe.snapTo(false);
              return;
            }
            onPress();
          }}
          android_ripple={{ color: theme.colors.primaryTint }}
        >
          {children}
        </Pressable>
      </Animated.View>
    </View>
  );
}

function TextField({ label, value, onChangeText, placeholder, testID }: { label: string; value: string; onChangeText: (text: string) => void; placeholder?: string; testID: string }) {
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

function ChoiceRow({ title, caption, trailing, onPress, testID }: { title: string; caption?: string; trailing?: string; onPress: () => void; testID: string }) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      android_ripple={{ color: theme.colors.primaryTint }}
      style={[styles.row, { minHeight: theme.size.touchMin, gap: theme.space.md, paddingVertical: theme.space.xs }]}
    >
      <View style={styles.grow}>
        <Text style={[theme.type.body, { color: theme.colors.text }]}>{title}</Text>
        {caption ? <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{caption}</Text> : null}
      </View>
      {trailing ? <Text style={[theme.type.caption, { color: theme.colors.link }]}>{trailing}</Text> : null}
    </Pressable>
  );
}

type CustomerSheetProps = {
  visible: boolean;
  customers: readonly Customer[];
  /** Số khách tối đa ở bản miễn phí; `null` là không giới hạn (AC 6). */
  limit: number | null;
  onPick: (customer: Customer) => void;
  onAdd: (customer: Omit<Customer, 'id'>) => void;
  onClose: () => void;
};

/** Chọn lại khách đã lưu hoặc thêm khách mới vào danh bạ. */
export function CustomerSheet({ visible, customers, limit, onPick, onAdd, onClose }: CustomerSheetProps) {
  const theme = useTheme();
  const [form, setForm] = useState({ name: '', phone: '', address: '' });
  const set = (key: keyof typeof form) => (text: string) => setForm((prev) => ({ ...prev, [key]: text }));
  const close = () => {
    setForm({ name: '', phone: '', address: '' });
    onClose();
  };
  return (
    <Sheet testID="bao-gia-customer-sheet" visible={visible} onClose={close} title={t('modules.bao-gia.customer.sheetTitle')}>
      <ScrollView style={{ maxHeight: LIST_MAX_HEIGHT * 1.6 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: theme.space.md }}>
        {customers.length > 0 ? (
          <>
            <GroupLabel>{t('modules.bao-gia.customer.saved')}</GroupLabel>
            <GlassCard separated>
              {customers.map((customer) => (
                <ChoiceRow
                  key={customer.id}
                  testID={`bao-gia-customer-${customer.id}`}
                  title={customer.name}
                  caption={[customer.phone, customer.address].filter(Boolean).join(' · ') || undefined}
                  onPress={() => onPick(customer)}
                />
              ))}
            </GlassCard>
          </>
        ) : null}
        <GroupLabel>{t('modules.bao-gia.customer.add')}</GroupLabel>
        <GlassCard separated>
          <TextField testID="bao-gia-customer-name" label={t('modules.bao-gia.customer.name')} value={form.name} onChangeText={set('name')} placeholder={t('modules.bao-gia.customer.namePlaceholder')} />
          <TextField testID="bao-gia-customer-phone" label={t('modules.bao-gia.customer.phone')} value={form.phone} onChangeText={set('phone')} />
          <TextField testID="bao-gia-customer-address" label={t('modules.bao-gia.customer.address')} value={form.address} onChangeText={set('address')} />
        </GlassCard>
        {limit !== null ? (
          <Text testID="bao-gia-customer-quota" style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
            {t('modules.bao-gia.customer.quota', { limit })}
          </Text>
        ) : null}
        <Button
          testID="bao-gia-customer-save"
          label={t('modules.bao-gia.customer.save')}
          disabled={form.name.trim() === ''}
          onPress={() => {
            onAdd({ name: form.name.trim(), phone: form.phone.trim(), address: form.address.trim() });
            setForm({ name: '', phone: '', address: '' });
          }}
        />
      </ScrollView>
    </Sheet>
  );
}

type PriceListSheetProps = {
  visible: boolean;
  items: readonly PriceItem[];
  lines: readonly QuoteLine[];
  onPick: (item: PriceItem) => void;
  onSubtract: (item: PriceItem) => void;
  onAddNew: (item: Omit<PriceItem, 'id'>) => void;
  onClose: () => void;
};

/**
 * Bảng giá của tôi trong lúc lập báo giá:
 * - Chạm bên trái hạng mục để bớt 1 (−), chạm bên phải để thêm 1 (+).
 * - Chạm một bộ bảng giá mẫu chỉ hiển thị danh sách mẫu của bộ đó (không tự thêm vào Bảng giá của tôi);
 *   chạm lại bộ đang chọn để quay về Bảng giá của tôi.
 */
export function PriceListSheet({ visible, items, lines, onPick, onSubtract, onAddNew, onClose }: PriceListSheetProps) {
  const theme = useTheme();
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateId | null>(null);
  const [form, setForm] = useState({ name: '', unit: '', price: '' });
  const price = parseMoney(form.price);
  const canAdd = form.name.trim() !== '' && price !== null;
  const countOf = (id: string) => lines.reduce((sum, line) => (line.priceItemId === id ? sum + line.quantity : sum), 0);
  const displayedItems = selectedTemplate ? templateItems(selectedTemplate) : items;

  const handleClose = () => {
    setSelectedTemplate(null);
    onClose();
  };

  return (
    <Sheet testID="bao-gia-price-sheet" visible={visible} onClose={handleClose} title={t('modules.bao-gia.priceList.title')}>
      <ScrollView style={styles.scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: theme.space.md, paddingBottom: theme.space.sm }}>
        <GroupLabel>{t('modules.bao-gia.priceList.templates')}</GroupLabel>
        <View style={[styles.row, styles.wrap, { gap: theme.space.sm }]}>
          {templateIds.map((id) => (
            <FilterChip
              key={id}
              testID={`bao-gia-template-${id}`}
              accent="green"
              label={t(templateTitle(id))}
              selected={selectedTemplate === id}
              onPress={() => setSelectedTemplate((prev) => (prev === id ? null : id))}
            />
          ))}
        </View>
        {selectedTemplate ? (
          <Text testID="bao-gia-template-note" style={[theme.type.caption, { color: theme.colors.tealText }]}>
            {t('modules.bao-gia.priceList.templateHint', { name: t(templateTitle(selectedTemplate)) })}
          </Text>
        ) : null}
        {displayedItems.length > 0 ? (
          <>
            <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t('modules.bao-gia.priceList.hint')}</Text>
            <GlassCard separated>
              {displayedItems.map((item) => {
                const count = countOf(item.id);
                const priceCaption = t('modules.bao-gia.priceList.item', { price: formatMoney(item.unitPrice), unit: item.unit });
                return (
                  <View
                    key={item.id}
                    testID={`bao-gia-price-row-${item.id}`}
                    style={[styles.row, { minHeight: theme.size.twoLineRowMinHeight, gap: theme.space.sm, paddingVertical: theme.space.xs }]}
                  >
                    <View style={styles.grow}>
                      <Text style={[theme.type.body, { color: theme.colors.text }]} numberOfLines={2}>
                        {item.name}
                      </Text>
                      <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{priceCaption}</Text>
                    </View>
                    <View style={[styles.row, { gap: theme.space.xs }]}>
                      <Pressable
                        testID={`bao-gia-price-minus-${item.id}`}
                        accessibilityRole="button"
                        accessibilityLabel={`−1 ${item.name}`}
                        disabled={count <= 0}
                        onPress={() => onSubtract(item)}
                        android_ripple={{ color: theme.colors.piggyCoralTint }}
                        style={[
                          styles.stepBtn,
                          {
                            backgroundColor: count > 0 ? theme.colors.piggyCoralTint : theme.liquidGlass.pillFill,
                            borderRadius: theme.radius.pill,
                            opacity: count > 0 ? 1 : 0.45,
                          },
                        ]}
                      >
                        <Text style={[theme.type.bodyStrong, { color: count > 0 ? theme.colors.negative : theme.colors.textSecondary }]}>−</Text>
                      </Pressable>
                      <Text
                        testID={`bao-gia-price-qty-${item.id}`}
                        style={[
                          theme.type.rowValue,
                          styles.qtyText,
                          { color: count > 0 ? theme.colors.primaryDeep : theme.colors.textSecondary },
                        ]}
                      >
                        {formatQuantity(count)}
                      </Text>
                      <Pressable
                        testID={`bao-gia-price-${item.id}`}
                        accessibilityRole="button"
                        accessibilityLabel={`+1 ${item.name}`}
                        onPress={() => onPick(item)}
                        android_ripple={{ color: theme.colors.primaryTint }}
                        style={[
                          styles.stepBtn,
                          {
                            backgroundColor: theme.colors.primaryTint,
                            borderRadius: theme.radius.pill,
                          },
                        ]}
                      >
                        <Text style={[theme.type.bodyStrong, { color: theme.colors.primaryDeep }]}>+</Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </GlassCard>
          </>
        ) : (
          <LiquidGlassView variant="card" contentStyle={{ paddingHorizontal: theme.space.cardX, paddingVertical: theme.space.md }}>
            <Text testID="bao-gia-price-empty" style={[theme.type.body, { color: theme.colors.textSecondary }]}>
              {t('modules.bao-gia.priceList.empty')}
            </Text>
          </LiquidGlassView>
        )}
        <GroupLabel>{t('modules.bao-gia.priceList.new')}</GroupLabel>
        <GlassCard separated>
          <TextField testID="bao-gia-price-name" label={t('modules.bao-gia.priceList.name')} value={form.name} onChangeText={(name) => setForm((prev) => ({ ...prev, name }))} placeholder={t('modules.bao-gia.priceList.namePlaceholder')} />
          <TextField testID="bao-gia-price-unit" label={t('modules.bao-gia.priceList.unit')} value={form.unit} onChangeText={(unit) => setForm((prev) => ({ ...prev, unit }))} placeholder={t('modules.bao-gia.priceList.unitPlaceholder')} />
          <MoneyInputRow testID="bao-gia-price-price" label={t('modules.bao-gia.priceList.price')} value={form.price} onChangeText={(text) => setForm((prev) => ({ ...prev, price: text }))} unit={t('modules.bao-gia.units.dong')} placeholder="0" />
        </GlassCard>
        <Button
          testID="bao-gia-price-add"
          variant="outline"
          label={t('modules.bao-gia.priceList.addNew')}
          disabled={!canAdd}
          onPress={() => {
            if (price === null) return;
            onAddNew({ name: form.name.trim(), unit: form.unit.trim(), unitPrice: price });
            setForm({ name: '', unit: '', price: '' });
          }}
        />
        <Button testID="bao-gia-price-done" label={t('modules.bao-gia.priceList.done')} onPress={handleClose} />
      </ScrollView>
    </Sheet>
  );
}

type PriceManagerSheetProps = {
  visible: boolean;
  items: readonly PriceItem[];
  categories: readonly PriceCategory[];
  onSaveItem: (item: PriceItem) => void;
  onDeleteItem: (id: string) => void;
  onSaveCategory: (category: PriceCategory) => void;
  onDeleteCategory: (id: string) => void;
  onClose: () => void;
};

/**
 * Quản lý Bảng giá của tôi từ màn danh sách Báo giá:
 * - Chạm vào hạng mục để sửa ngay tại chỗ; kéo sang trái để xóa (iOS gesture).
 * - Lọc và gắn nhóm hạng mục; thêm, sửa, xóa nhóm hạng mục.
 */
export function PriceManagerSheet({
  visible,
  items,
  categories,
  onSaveItem,
  onDeleteItem,
  onSaveCategory,
  onDeleteCategory,
  onClose,
}: PriceManagerSheetProps) {
  return (
    <Sheet testID="bao-gia-price-manager-sheet" visible={visible} onClose={onClose} title={t('modules.bao-gia.priceList.title')}>
      {visible ? (
        <PriceManagerBody
          items={items}
          categories={categories}
          onSaveItem={onSaveItem}
          onDeleteItem={onDeleteItem}
          onSaveCategory={onSaveCategory}
          onDeleteCategory={onDeleteCategory}
          onClose={onClose}
        />
      ) : null}
    </Sheet>
  );
}

function PriceManagerBody({
  items,
  categories,
  onSaveItem,
  onDeleteItem,
  onSaveCategory,
  onDeleteCategory,
  onClose,
}: Omit<PriceManagerSheetProps, 'visible'>) {
  const theme = useTheme();
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [managingCategories, setManagingCategories] = useState(false);
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState('');
  const [newCatName, setNewCatName] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<{ name: string; unit: string; price: string; categoryId: string | null }>({
    name: '',
    unit: '',
    price: '',
    categoryId: null,
  });

  const [addForm, setAddForm] = useState<{ name: string; unit: string; price: string; categoryId: string | null }>({
    name: '',
    unit: '',
    price: '',
    categoryId: null,
  });

  const activeFilterId = selectedCategoryId && categories.some((c) => c.id === selectedCategoryId) ? selectedCategoryId : null;
  const visibleItems = activeFilterId ? items.filter((item) => item.categoryId === activeFilterId) : items;
  const categoryNameOf = (categoryId?: string | null) => (categoryId ? categories.find((c) => c.id === categoryId)?.name : undefined);

  const editParsedPrice = parseMoney(editForm.price);
  const canSaveEdit = editForm.name.trim() !== '' && editParsedPrice !== null;

  const addParsedPrice = parseMoney(addForm.price);
  const canAdd = addForm.name.trim() !== '' && addParsedPrice !== null;

  const startEdit = (item: PriceItem) => {
    setEditingId(item.id);
    setEditForm({
      name: item.name,
      unit: item.unit,
      price: formatMoneyInput(String(item.unitPrice)),
      categoryId: item.categoryId ?? null,
    });
  };

  return (
    <ScrollView style={styles.scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: theme.space.md, paddingBottom: theme.space.sm }}>
      <GroupLabel>{t('modules.bao-gia.priceList.categories')}</GroupLabel>
      <View style={[styles.row, styles.wrap, { gap: theme.space.sm }]}>
        {categories.map((cat) => (
          <FilterChip
            key={cat.id}
            testID={`bao-gia-cat-filter-${cat.id}`}
            accent="green"
            label={cat.name}
            selected={activeFilterId === cat.id}
            onPress={() => setSelectedCategoryId((prev) => (prev === cat.id ? null : cat.id))}
          />
        ))}
        <FilterChip
          testID="bao-gia-category-manage"
          accent="gold"
          label={t(managingCategories ? 'modules.bao-gia.priceList.closeCategories' : 'modules.bao-gia.priceList.manageCategories')}
          selected={managingCategories}
          onPress={() => {
            setManagingCategories((prev) => !prev);
            setEditingCatId(null);
          }}
        />
      </View>

      {managingCategories ? (
        <GlassCard separated testID="bao-gia-category-manager">
          {categories.map((cat) =>
            editingCatId === cat.id ? (
              <View key={cat.id} style={{ gap: theme.space.sm, paddingVertical: theme.space.xs }}>
                <TextField
                  testID={`bao-gia-category-edit-input-${cat.id}`}
                  label={t('modules.bao-gia.priceList.categoryName')}
                  value={editingCatName}
                  onChangeText={setEditingCatName}
                  placeholder={t('modules.bao-gia.priceList.categoryPlaceholder')}
                />
                <View style={[styles.row, { gap: theme.space.sm }]}>
                  <Button
                    testID={`bao-gia-category-edit-save-${cat.id}`}
                    label={t('modules.bao-gia.priceList.saveCategory')}
                    disabled={editingCatName.trim() === ''}
                    onPress={() => {
                      onSaveCategory({ id: cat.id, name: editingCatName.trim() });
                      setEditingCatId(null);
                    }}
                    style={styles.grow}
                  />
                  <Button variant="outline" label={t('modules.bao-gia.priceList.cancel')} onPress={() => setEditingCatId(null)} />
                </View>
              </View>
            ) : (
              <SwipeToDeleteRow
                key={cat.id}
                rowTestID={`bao-gia-category-row-${cat.id}`}
                deleteTestID={`bao-gia-category-delete-${cat.id}`}
                deleteLabel={t('modules.bao-gia.priceList.delete')}
                onPress={() => {
                  setEditingCatId(cat.id);
                  setEditingCatName(cat.name);
                }}
                onDelete={() => {
                  onDeleteCategory(cat.id);
                  if (selectedCategoryId === cat.id) setSelectedCategoryId(null);
                }}
              >
                <View style={[styles.row, { minHeight: theme.size.touchMin, paddingVertical: theme.space.xs }]}>
                  <Text style={[theme.type.body, styles.grow, { color: theme.colors.text }]}>{cat.name}</Text>
                  <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t('modules.bao-gia.priceList.edit')}</Text>
                </View>
              </SwipeToDeleteRow>
            ),
          )}
          <View style={{ gap: theme.space.sm, paddingVertical: theme.space.xs }}>
            <TextField
              testID="bao-gia-category-new-name"
              label={t('modules.bao-gia.priceList.categoryName')}
              value={newCatName}
              onChangeText={setNewCatName}
              placeholder={t('modules.bao-gia.priceList.categoryPlaceholder')}
            />
            <Button
              testID="bao-gia-category-add"
              variant="outline"
              label={t('modules.bao-gia.priceList.addCategory')}
              disabled={newCatName.trim() === ''}
              onPress={() => {
                const trimmed = newCatName.trim();
                if (!trimmed) return;
                onSaveCategory({ id: `cat-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, name: trimmed });
                setNewCatName('');
              }}
            />
          </View>
        </GlassCard>
      ) : null}

      {visibleItems.length > 0 ? (
        <>
          <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t('modules.bao-gia.priceList.managerHint')}</Text>
          <GlassCard separated testID="bao-gia-manager-list">
            {visibleItems.map((item) => {
              if (editingId === item.id) {
                return (
                  <View key={item.id} testID="bao-gia-manager-inline-edit" style={{ gap: theme.space.sm, paddingVertical: theme.space.sm }}>
                    <TextField
                      testID="bao-gia-manager-edit-name"
                      label={t('modules.bao-gia.priceList.name')}
                      value={editForm.name}
                      onChangeText={(name) => setEditForm((prev) => ({ ...prev, name }))}
                      placeholder={t('modules.bao-gia.priceList.namePlaceholder')}
                    />
                    <TextField
                      testID="bao-gia-manager-edit-unit"
                      label={t('modules.bao-gia.priceList.unit')}
                      value={editForm.unit}
                      onChangeText={(unit) => setEditForm((prev) => ({ ...prev, unit }))}
                      placeholder={t('modules.bao-gia.priceList.unitPlaceholder')}
                    />
                    <MoneyInputRow
                      testID="bao-gia-manager-edit-price"
                      label={t('modules.bao-gia.priceList.price')}
                      value={editForm.price}
                      onChangeText={(price) => setEditForm((prev) => ({ ...prev, price }))}
                      unit={t('modules.bao-gia.units.dong')}
                      placeholder="0"
                    />
                    {categories.length > 0 ? (
                      <View style={[styles.row, styles.wrap, { gap: theme.space.xs, paddingTop: theme.space.xxs }]}>
                        {categories.map((cat) => (
                          <FilterChip
                            key={cat.id}
                            testID={`bao-gia-manager-edit-cat-${cat.id}`}
                            accent="blue"
                            label={cat.name}
                            selected={editForm.categoryId === cat.id}
                            onPress={() => setEditForm((prev) => ({ ...prev, categoryId: prev.categoryId === cat.id ? null : cat.id }))}
                          />
                        ))}
                      </View>
                    ) : null}
                    <View style={[styles.row, { gap: theme.space.sm, paddingTop: theme.space.xs }]}>
                      <Button
                        testID="bao-gia-manager-edit-save"
                        label={t('modules.bao-gia.priceList.saveItem')}
                        disabled={!canSaveEdit}
                        onPress={() => {
                          if (editParsedPrice === null) return;
                          onSaveItem({
                            id: item.id,
                            name: editForm.name.trim(),
                            unit: editForm.unit.trim(),
                            unitPrice: editParsedPrice,
                            categoryId: editForm.categoryId,
                          });
                          setEditingId(null);
                        }}
                        style={styles.grow}
                      />
                      <Button
                        testID="bao-gia-manager-edit-cancel"
                        variant="outline"
                        label={t('modules.bao-gia.priceList.cancel')}
                        onPress={() => setEditingId(null)}
                      />
                    </View>
                  </View>
                );
              }

              const catName = categoryNameOf(item.categoryId);
              const priceLine = t('modules.bao-gia.priceList.item', { price: formatMoney(item.unitPrice), unit: item.unit });
              return (
                <SwipeToDeleteRow
                  key={item.id}
                  rowTestID={`bao-gia-manager-item-${item.id}`}
                  deleteTestID={`bao-gia-manager-delete-${item.id}`}
                  deleteLabel={t('modules.bao-gia.priceList.delete')}
                  onPress={() => startEdit(item)}
                  onDelete={() => onDeleteItem(item.id)}
                >
                  <View style={[styles.row, { minHeight: theme.size.twoLineRowMinHeight, gap: theme.space.sm, paddingVertical: theme.space.xs }]}>
                    <View style={styles.grow}>
                      <Text style={[theme.type.body, { color: theme.colors.text }]}>{item.name}</Text>
                      <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
                        {catName ? `${priceLine} · ${catName}` : priceLine}
                      </Text>
                    </View>
                  </View>
                </SwipeToDeleteRow>
              );
            })}
          </GlassCard>
        </>
      ) : (
        <LiquidGlassView variant="card" contentStyle={{ paddingHorizontal: theme.space.cardX, paddingVertical: theme.space.md }}>
          <Text testID="bao-gia-manager-empty" style={[theme.type.body, { color: theme.colors.textSecondary }]}>
            {t(activeFilterId ? 'modules.bao-gia.priceList.emptyCategory' : 'modules.bao-gia.priceList.empty')}
          </Text>
        </LiquidGlassView>
      )}

      <GroupLabel>{t('modules.bao-gia.priceList.new')}</GroupLabel>
      <GlassCard separated>
        <TextField
          testID="bao-gia-manager-name"
          label={t('modules.bao-gia.priceList.name')}
          value={addForm.name}
          onChangeText={(name) => setAddForm((prev) => ({ ...prev, name }))}
          placeholder={t('modules.bao-gia.priceList.namePlaceholder')}
        />
        <TextField
          testID="bao-gia-manager-unit"
          label={t('modules.bao-gia.priceList.unit')}
          value={addForm.unit}
          onChangeText={(unit) => setAddForm((prev) => ({ ...prev, unit }))}
          placeholder={t('modules.bao-gia.priceList.unitPlaceholder')}
        />
        <MoneyInputRow
          testID="bao-gia-manager-price"
          label={t('modules.bao-gia.priceList.price')}
          value={addForm.price}
          onChangeText={(price) => setAddForm((prev) => ({ ...prev, price }))}
          unit={t('modules.bao-gia.units.dong')}
          placeholder="0"
        />
        {categories.length > 0 ? (
          <View style={[styles.row, styles.wrap, { gap: theme.space.xs, paddingVertical: theme.space.sm }]}>
            {categories.map((cat) => (
              <FilterChip
                key={cat.id}
                testID={`bao-gia-manager-add-cat-${cat.id}`}
                accent="blue"
                label={cat.name}
                selected={(addForm.categoryId ?? activeFilterId) === cat.id}
                onPress={() => setAddForm((prev) => ({ ...prev, categoryId: (prev.categoryId ?? activeFilterId) === cat.id ? null : cat.id }))}
              />
            ))}
          </View>
        ) : null}
      </GlassCard>
      <Button
        testID="bao-gia-manager-save"
        label={t('modules.bao-gia.priceList.addItem')}
        disabled={!canAdd}
        onPress={() => {
          if (addParsedPrice === null) return;
          const id = `g-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
          const categoryId = addForm.categoryId ?? activeFilterId ?? null;
          onSaveItem({ id, name: addForm.name.trim(), unit: addForm.unit.trim(), unitPrice: addParsedPrice, categoryId });
          setAddForm({ name: '', unit: '', price: '', categoryId: null });
        }}
      />
      <Button testID="bao-gia-manager-done" variant="outline" label={t('modules.bao-gia.priceList.done')} onPress={onClose} />
    </ScrollView>
  );
}

export type LineChange = { quantity: number; unitPrice: number; updateList: boolean };

type LineSheetProps = {
  line: QuoteLine | null;
  /** Hạng mục gốc còn trong bảng giá: cho chọn cập nhật giá vào bảng giá (AC 2). */
  inPriceList: boolean;
  onDone: (change: LineChange) => void;
  onRemove: () => void;
  onClose: () => void;
};

/** Sửa số lượng, đơn giá của một hạng mục; mặc định chỉ đổi báo giá này (AC 2). */
export function LineSheet({ line, inPriceList, onDone, onRemove, onClose }: LineSheetProps) {
  return (
    <Sheet testID="bao-gia-line-sheet" visible={line !== null} onClose={onClose} title={line?.name ?? ''}>
      {line ? <LineForm key={`${line.name}-${line.unitPrice}-${line.quantity}`} line={line} inPriceList={inPriceList} onDone={onDone} onRemove={onRemove} /> : null}
    </Sheet>
  );
}

function LineForm({ line, inPriceList, onDone, onRemove }: Omit<LineSheetProps, 'line' | 'onClose'> & { line: QuoteLine }) {
  const theme = useTheme();
  const [quantity, setQuantity] = useState(() => formatQuantity(line.quantity));
  const [price, setPrice] = useState(() => formatMoneyInput(String(line.unitPrice)));
  const [updateList, setUpdateList] = useState(false);
  const parsedQuantity = parseDecimalInput(quantity, QUANTITY_INPUT);
  const parsedPrice = parseMoney(price);
  const valid = parsedQuantity !== null && parsedQuantity > 0 && parsedPrice !== null;
  return (
    <View style={{ gap: theme.space.md }}>
      <GlassCard separated>
        <MoneyInputRow testID="bao-gia-line-quantity" kind="quantity" label={t('modules.bao-gia.line.quantity')} value={quantity} onChangeText={setQuantity} unit={line.unit || undefined} />
        <MoneyInputRow testID="bao-gia-line-price" label={t('modules.bao-gia.line.unitPrice')} value={price} onChangeText={setPrice} unit={t('modules.bao-gia.units.dong')} />
        {inPriceList ? (
          <View style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.md }]}>
            <View style={styles.grow}>
              <Text style={[theme.type.body, { color: theme.colors.text }]}>{t('modules.bao-gia.line.updateList')}</Text>
              <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t('modules.bao-gia.line.updateListCaption')}</Text>
            </View>
            <LiquidGlassSwitch
              testID="bao-gia-line-update-list"
              accessibilityLabel={t('modules.bao-gia.line.updateList')}
              value={updateList}
              onValueChange={setUpdateList}
            />
          </View>
        ) : null}
      </GlassCard>
      <Button
        testID="bao-gia-line-done"
        label={t('modules.bao-gia.line.done')}
        disabled={!valid}
        onPress={() => {
          if (parsedQuantity === null || parsedPrice === null) return;
          onDone({ quantity: parsedQuantity, unitPrice: parsedPrice, updateList: inPriceList && updateList });
        }}
      />
      <Button testID="bao-gia-line-remove" variant="outline" label={t('modules.bao-gia.line.remove')} onPress={onRemove} />
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexWrap: 'wrap' },
  grow: { flex: 1 },
  stepBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  qtyText: { minWidth: 26, textAlign: 'center', fontVariant: ['tabular-nums'] },
  swipeWrap: { position: 'relative', overflow: 'hidden', justifyContent: 'center' },
  swipeDelete: { position: 'absolute', right: 0, top: 2, bottom: 2, alignItems: 'center', justifyContent: 'center' },
  swipeFront: { width: '100%' },
  right: { textAlign: 'right', paddingVertical: 0 },
});
