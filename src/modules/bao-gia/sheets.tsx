// Ba tấm trượt của màn Báo giá: chọn khách, bảng giá của tôi, sửa một hạng mục.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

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

import type { Customer, PriceItem, QuoteLine } from './schema';
import { templateIds, templateItems, templateTitle, type TemplateId } from './templates';

const LIST_MAX_HEIGHT = 300;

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
                  <View key={item.id} testID={`bao-gia-price-row-${item.id}`} style={[styles.row, { minHeight: theme.size.twoLineRowMinHeight }]}>
                    {/* Nửa bên trái: chạm để bớt 1 (−1) */}
                    <Pressable
                      testID={`bao-gia-price-minus-${item.id}`}
                      accessibilityRole="button"
                      accessibilityLabel={`−1 ${item.name}`}
                      onPress={() => onSubtract(item)}
                      android_ripple={{ color: theme.colors.piggyCoralTint }}
                      style={[styles.row, styles.halfLeft, { gap: theme.space.sm, paddingVertical: theme.space.xs, paddingRight: theme.space.xs }]}
                    >
                      <View
                        style={[
                          styles.stepPill,
                          {
                            backgroundColor: count > 0 ? theme.colors.piggyCoralTint : theme.liquidGlass.pillFill,
                            borderRadius: theme.radius.pill,
                          },
                        ]}
                      >
                        <Text style={[theme.type.bodyStrong, { color: count > 0 ? theme.colors.negative : theme.colors.textSecondary }]}>−</Text>
                      </View>
                      <View style={styles.grow}>
                        <Text style={[theme.type.body, { color: theme.colors.text }]} numberOfLines={2}>
                          {item.name}
                        </Text>
                        <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{priceCaption}</Text>
                      </View>
                    </Pressable>
                    {/* Nửa bên phải: chạm để thêm 1 (+1) */}
                    <Pressable
                      testID={`bao-gia-price-${item.id}`}
                      accessibilityRole="button"
                      accessibilityLabel={`+1 ${item.name}`}
                      onPress={() => onPick(item)}
                      android_ripple={{ color: theme.colors.primaryTint }}
                      style={[styles.row, styles.halfRight, { gap: theme.space.xs, paddingVertical: theme.space.xs, paddingLeft: theme.space.xs }]}
                    >
                      {count > 0 ? (
                        <Text style={[theme.type.caption, { color: theme.colors.link }]}>
                          {t('modules.bao-gia.priceList.inQuote', { quantity: formatQuantity(count) })}
                        </Text>
                      ) : null}
                      <View
                        style={[
                          styles.stepPill,
                          {
                            backgroundColor: theme.colors.primaryTint,
                            borderRadius: theme.radius.pill,
                          },
                        ]}
                      >
                        <Text style={[theme.type.bodyStrong, { color: theme.colors.primaryDeep }]}>+</Text>
                      </View>
                    </Pressable>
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
  onSaveItem: (item: PriceItem) => void;
  onDeleteItem: (id: string) => void;
  onClose: () => void;
};

/** Quản lý Bảng giá của tôi từ màn danh sách Báo giá: thêm, sửa, xóa hạng mục. */
export function PriceManagerSheet({ visible, items, onSaveItem, onDeleteItem, onClose }: PriceManagerSheetProps) {
  return (
    <Sheet testID="bao-gia-price-manager-sheet" visible={visible} onClose={onClose} title={t('modules.bao-gia.priceList.title')}>
      {visible ? <PriceManagerBody items={items} onSaveItem={onSaveItem} onDeleteItem={onDeleteItem} onClose={onClose} /> : null}
    </Sheet>
  );
}

function PriceManagerBody({ items, onSaveItem, onDeleteItem, onClose }: Omit<PriceManagerSheetProps, 'visible'>) {
  const theme = useTheme();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: '', unit: '', price: '' });
  const parsedPrice = parseMoney(form.price);
  const canSave = form.name.trim() !== '' && parsedPrice !== null;

  const startEdit = (item: PriceItem) => {
    setEditingId(item.id);
    setForm({ name: item.name, unit: item.unit, price: formatMoneyInput(String(item.unitPrice)) });
  };

  const resetForm = () => {
    setEditingId(null);
    setForm({ name: '', unit: '', price: '' });
  };

  return (
    <ScrollView style={styles.scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: theme.space.md, paddingBottom: theme.space.sm }}>
      {items.length > 0 ? (
        <GlassCard separated testID="bao-gia-manager-list">
          {items.map((item) => (
            <View key={item.id} testID={`bao-gia-manager-item-${item.id}`} style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.sm }]}>
              <View style={styles.grow}>
                <Text style={[theme.type.body, { color: theme.colors.text }]}>{item.name}</Text>
                <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
                  {t('modules.bao-gia.priceList.item', { price: formatMoney(item.unitPrice), unit: item.unit })}
                </Text>
              </View>
              <Pressable
                testID={`bao-gia-manager-edit-${item.id}`}
                accessibilityRole="button"
                onPress={() => startEdit(item)}
                style={[styles.center, { minHeight: theme.size.touchMin, paddingHorizontal: theme.space.sm }]}
              >
                <Text style={[theme.type.badge, { color: theme.colors.link }]}>{t('modules.bao-gia.priceList.edit')}</Text>
              </Pressable>
              <Pressable
                testID={`bao-gia-manager-delete-${item.id}`}
                accessibilityRole="button"
                onPress={() => {
                  onDeleteItem(item.id);
                  if (editingId === item.id) resetForm();
                }}
                style={[styles.center, { minHeight: theme.size.touchMin, paddingHorizontal: theme.space.sm }]}
              >
                <Text style={[theme.type.badge, { color: theme.colors.negative }]}>{t('modules.bao-gia.priceList.delete')}</Text>
              </Pressable>
            </View>
          ))}
        </GlassCard>
      ) : (
        <LiquidGlassView variant="card" contentStyle={{ paddingHorizontal: theme.space.cardX, paddingVertical: theme.space.md }}>
          <Text testID="bao-gia-manager-empty" style={[theme.type.body, { color: theme.colors.textSecondary }]}>
            {t('modules.bao-gia.priceList.empty')}
          </Text>
        </LiquidGlassView>
      )}
      <GroupLabel>{t(editingId ? 'modules.bao-gia.priceList.editTitle' : 'modules.bao-gia.priceList.new')}</GroupLabel>
      <GlassCard separated>
        <TextField testID="bao-gia-manager-name" label={t('modules.bao-gia.priceList.name')} value={form.name} onChangeText={(name) => setForm((prev) => ({ ...prev, name }))} placeholder={t('modules.bao-gia.priceList.namePlaceholder')} />
        <TextField testID="bao-gia-manager-unit" label={t('modules.bao-gia.priceList.unit')} value={form.unit} onChangeText={(unit) => setForm((prev) => ({ ...prev, unit }))} placeholder={t('modules.bao-gia.priceList.unitPlaceholder')} />
        <MoneyInputRow testID="bao-gia-manager-price" label={t('modules.bao-gia.priceList.price')} value={form.price} onChangeText={(text) => setForm((prev) => ({ ...prev, price: text }))} unit={t('modules.bao-gia.units.dong')} placeholder="0" />
      </GlassCard>
      <Button
        testID="bao-gia-manager-save"
        label={t(editingId ? 'modules.bao-gia.priceList.saveItem' : 'modules.bao-gia.priceList.addItem')}
        disabled={!canSave}
        onPress={() => {
          if (parsedPrice === null) return;
          const id = editingId ?? `g-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
          onSaveItem({ id, name: form.name.trim(), unit: form.unit.trim(), unitPrice: parsedPrice });
          resetForm();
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
  halfLeft: { flex: 1, minHeight: 48 },
  halfRight: { flex: 0.65, minHeight: 48, justifyContent: 'flex-end' },
  stepPill: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  right: { textAlign: 'right', paddingVertical: 0 },
  center: { justifyContent: 'center' },
});
