// Ba tấm trượt của màn Báo giá: chọn khách, bảng giá của tôi, sửa một hạng mục.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { GlassCard } from '@/components/glass-card';
import { GroupLabel } from '@/components/group-label';
import { LiquidGlassView } from '@/components/liquid-glass';
import { MoneyInputRow } from '@/components/money-input-row';
import { Sheet } from '@/components/sheet';
import { t } from '@/core/i18n';
import { formatMoney, formatMoneyInput, formatQuantity, parseDecimalInput, parseMoney, QUANTITY_INPUT } from '@/core/money';
import { useTheme } from '@/theme';

import type { Customer, PriceItem, QuoteLine } from './schema';
import { templateIds, templateTitle, type TemplateId } from './templates';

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
  onTemplate: (id: TemplateId) => void;
  onAddNew: (item: Omit<PriceItem, 'id'>) => void;
  onClose: () => void;
};

/** Bảng giá của tôi: chạm một hạng mục để thêm vào báo giá; bộ mẫu theo nghề khi bảng giá còn trống. */
export function PriceListSheet({ visible, items, lines, onPick, onTemplate, onAddNew, onClose }: PriceListSheetProps) {
  const theme = useTheme();
  const [form, setForm] = useState({ name: '', unit: '', price: '' });
  const price = parseMoney(form.price);
  const canAdd = form.name.trim() !== '' && price !== null;
  const countOf = (id: string) => lines.reduce((sum, line) => (line.priceItemId === id ? sum + line.quantity : sum), 0);
  return (
    <Sheet testID="bao-gia-price-sheet" visible={visible} onClose={onClose} title={t('modules.bao-gia.priceList.title')}>
      <ScrollView style={{ maxHeight: LIST_MAX_HEIGHT * 1.6 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: theme.space.md }}>
        {items.length > 0 ? (
          <>
            <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t('modules.bao-gia.priceList.hint')}</Text>
            <GlassCard separated>
              {items.map((item) => {
                const count = countOf(item.id);
                return (
                  <ChoiceRow
                    key={item.id}
                    testID={`bao-gia-price-${item.id}`}
                    title={item.name}
                    caption={t('modules.bao-gia.priceList.item', { price: formatMoney(item.unitPrice), unit: item.unit })}
                    trailing={count > 0 ? t('modules.bao-gia.priceList.inQuote', { quantity: formatQuantity(count) }) : undefined}
                    onPress={() => onPick(item)}
                  />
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
        <GroupLabel>{t('modules.bao-gia.priceList.templates')}</GroupLabel>
        <View style={[styles.row, styles.wrap, { gap: theme.space.sm }]}>
          {templateIds.map((id) => (
            <Pressable
              key={id}
              testID={`bao-gia-template-${id}`}
              accessibilityRole="button"
              onPress={() => onTemplate(id)}
              style={[
                styles.center,
                {
                  minHeight: theme.size.touchMin,
                  paddingHorizontal: theme.space.md,
                  borderRadius: theme.radius.pill,
                  backgroundColor: theme.liquidGlass.pillFill,
                  borderWidth: theme.liquidGlass.rimWidth,
                  borderTopColor: theme.liquidGlass.rimColor,
                  borderLeftColor: theme.liquidGlass.sideRimColor,
                  borderRightColor: theme.liquidGlass.sideRimColor,
                  borderBottomColor: theme.liquidGlass.bottomRimColor,
                  boxShadow: theme.liquidGlass.pillShadow,
                },
              ]}
            >
              <Text style={[theme.type.notice, { color: theme.colors.link }]}>{t(templateTitle(id))}</Text>
            </Pressable>
          ))}
        </View>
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
        <Button testID="bao-gia-price-done" label={t('modules.bao-gia.priceList.done')} onPress={onClose} />
      </ScrollView>
    </Sheet>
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
            <Switch
              testID="bao-gia-line-update-list"
              accessibilityLabel={t('modules.bao-gia.line.updateList')}
              value={updateList}
              onValueChange={setUpdateList}
              trackColor={{ false: theme.colors.divider, true: theme.colors.primary }}
              thumbColor={theme.colors.onPrimary}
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
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexWrap: 'wrap' },
  grow: { flex: 1 },
  right: { textAlign: 'right', paddingVertical: 0 },
  center: { justifyContent: 'center' },
});
