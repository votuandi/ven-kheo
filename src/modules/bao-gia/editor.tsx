import { LiquidGlassSegmentedControl as SegmentedControl } from '@/components/liquid-glass-segmented-control';
import { useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { GlassCard } from '@/components/glass-card';
import { GroupLabel } from '@/components/group-label';
import { LiquidGlassView } from '@/components/liquid-glass';
import { ModuleBackdrop } from '@/components/module-backdrop';
import { ModuleMascotBanner } from '@/components/module-mascot';
import { MoneyInputRow } from '@/components/money-input-row';
import { QrCode } from '@/components/qr-code';
import { documentView, toDocumentParams } from '@/core/document';
import { t } from '@/core/i18n';
import { formatMoney, formatMoneyInput, formatQuantity, formatRateInput, parseDecimalInput, parseMoney, parseRateInput, QUANTITY_INPUT } from '@/core/money';
import { paywallHref } from '@/core/paywall';
import { qrMatrix } from '@/core/qr-matrix';
import { usePreference, useSellerProfile, useServices } from '@/core/services';
import { formatShareDate } from '@/core/share';
import { useTheme } from '@/theme';

import { lineAmount } from './calc';
import { addFromPriceList, computeQuote, editLine, formatQuoteNumber, readCustomers, readPriceList, removeLine, setStatus, updatePriceItem, upsertCustomer, validUntil } from './quote';
import { draftOf, quoteDocument, quoteOfRecord, quoteTitle, receiptDocument } from './record';
import { CUSTOMERS_KEY, MODULE_ID, PRICE_LIST_KEY, quoteStatuses, type Customer, type PriceItem, type Quote } from './schema';
import { CustomerSheet, LineSheet, PriceListSheet, type LineChange } from './sheets';
import { mergeTemplate, type TemplateId } from './templates';

type SheetState = { kind: 'customer' } | { kind: 'prices' } | { kind: 'line'; index: number } | null;

const newId = (prefix: string, time: number) => `${prefix}-${time.toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

const discountText = (quote: Quote) =>
  quote.discount.value === 0 ? '' : quote.discount.kind === 'amount' ? formatMoneyInput(String(quote.discount.value)) : formatRateInput(quote.discount.value);

/** Màn một báo giá (mockup 16): khách, hạng mục từ bảng giá, giảm giá, hiệu lực, tổng và xuất PDF. Tự lưu khi sửa. */
export function QuoteEditor({ recordId }: { recordId: string }) {
  const theme = useTheme();
  const { records } = useServices();
  const [record] = useState(() => records.get(recordId));
  if (!record || record.moduleId !== MODULE_ID) {
    return (
      <View style={[styles.grow, { backgroundColor: theme.colors.freshStart, padding: theme.space.screenX }]}>
        <ModuleBackdrop variant="fresh" />
        <LiquidGlassView variant="card" contentStyle={{ paddingHorizontal: theme.space.cardX, paddingVertical: theme.space.lg }}>
          <Text style={[theme.type.body, { color: theme.colors.text }]}>{t('modules.bao-gia.notFound')}</Text>
        </LiquidGlassView>
      </View>
    );
  }
  return <Editor recordId={recordId} initial={quoteOfRecord(record)} />;
}

function Editor({ recordId, initial }: { recordId: string; initial: Quote }) {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { records, preferences, entitlements, paywall, now } = useServices();
  const priceList = readPriceList(usePreference(PRICE_LIST_KEY));
  const customers = readCustomers(usePreference(CUSTOMERS_KEY));
  const profile = useSellerProfile();
  const [quote, setQuote] = useState(initial);
  const latest = useRef(initial);
  const [texts, setTexts] = useState(() => ({ discount: discountText(initial), validDays: String(initial.validDays) }));
  const [sheet, setSheet] = useState<SheetState>(null);

  const result = computeQuote(quote);
  const doc = useMemo(() => quoteDocument(quote), [quote]);
  // Mã VietQR cùng số tiền với tổng báo giá, từ hồ sơ người bán (US-15).
  const payment = useMemo(() => documentView(doc, profile, { branding: false }).payment, [doc, profile]);
  const matrix = useMemo(() => (payment ? qrMatrix(payment.payload) : null), [payment]);

  // Mọi thay đổi lưu ngay vào bản ghi; số đã nhập không mất khi rời màn.
  const apply = (change: (prev: Quote) => Quote) => {
    const next = change(latest.current);
    latest.current = next;
    setQuote(next);
    records.update(recordId, draftOf(next));
  };

  // Bản miễn phí lưu tối đa 3 khách (AC 6): cùng giới hạn của lớp quyền với số báo giá.
  const canAddCustomer = () => entitlements.canCreateRecord(MODULE_ID, readCustomers(preferences.get(CUSTOMERS_KEY)).length);

  const addCustomer = (fields: Omit<Customer, 'id'>) => {
    const customer: Customer = { id: newId('k', now()), ...fields };
    const commit = () => {
      preferences.set(CUSTOMERS_KEY, upsertCustomer(readCustomers(preferences.get(CUSTOMERS_KEY)), customer));
      apply((prev) => ({ ...prev, customer }));
    };
    setSheet(null);
    if (canAddCustomer()) {
      commit();
      return;
    }
    paywall.hold({ canResume: canAddCustomer, resume: commit });
    router.push(paywallHref('record-limit', MODULE_ID));
  };

  const pickPrice = (item: PriceItem) => apply((prev) => ({ ...prev, lines: addFromPriceList(prev.lines, item) }));

  const addPrice = (fields: Omit<PriceItem, 'id'>) => {
    const item: PriceItem = { id: newId('g', now()), ...fields };
    preferences.set(PRICE_LIST_KEY, [...readPriceList(preferences.get(PRICE_LIST_KEY)), item]);
    pickPrice(item);
  };

  const applyTemplate = (id: TemplateId) => preferences.set(PRICE_LIST_KEY, mergeTemplate(readPriceList(preferences.get(PRICE_LIST_KEY)), id));

  const editing = sheet?.kind === 'line' ? (quote.lines[sheet.index] ?? null) : null;
  const finishLine = ({ quantity, unitPrice, updateList }: LineChange) => {
    if (sheet?.kind !== 'line' || !editing) return;
    apply((prev) => ({ ...prev, lines: editLine(prev.lines, sheet.index, { quantity, unitPrice }) }));
    // Chỉ ghi vào bảng giá gốc khi người dùng chọn cập nhật (AC 2).
    if (updateList && editing.priceItemId) {
      preferences.set(PRICE_LIST_KEY, updatePriceItem(readPriceList(preferences.get(PRICE_LIST_KEY)), editing.priceItemId, unitPrice));
    }
    setSheet(null);
  };

  const setDiscount = (text: string) => {
    setTexts((prev) => ({ ...prev, discount: text }));
    apply((prev) => ({
      ...prev,
      discount: { kind: prev.discount.kind, value: (prev.discount.kind === 'amount' ? parseMoney(text) : parseRateInput(text)) ?? 0 },
    }));
  };

  const setDiscountKind = (kind: Quote['discount']['kind']) => {
    if (kind === latest.current.discount.kind) return;
    setTexts((prev) => ({ ...prev, discount: '' }));
    apply((prev) => ({ ...prev, discount: { kind, value: 0 } }));
  };

  const setValidDays = (text: string) => {
    setTexts((prev) => ({ ...prev, validDays: text }));
    const days = parseDecimalInput(text, QUANTITY_INPUT);
    apply((prev) => ({ ...prev, validDays: days === null ? 0 : Math.trunc(days) }));
  };

  const exportQuote = () => {
    // Gửi báo giá nháp thì chuyển sang đã gửi.
    if (latest.current.status === 'draft') apply((prev) => setStatus(prev, 'sent', now()));
    router.push({ pathname: '/document', params: toDocumentParams(quoteDocument(latest.current)) });
  };

  // Chuyển thành phiếu thu bằng một nút: ghi ngày thu, giữ nguyên hạng mục (AC 4).
  const collect = () => {
    if (latest.current.status !== 'paid') apply((prev) => setStatus(prev, 'paid', now()));
    const paid = latest.current;
    router.push({ pathname: '/document', params: toDocumentParams(receiptDocument(paid, paid.paidAt ?? now())) });
  };

  const hasItems = quote.lines.length > 0;
  const customerLine = quote.customer ? [quote.customer.phone, quote.customer.address].filter(Boolean).join(' · ') : '';
  const rowStyle = [styles.row, { minHeight: theme.size.touchMin, gap: theme.space.md, paddingVertical: theme.space.xs }];

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.grow, { backgroundColor: theme.colors.freshStart }]}>
      <ModuleBackdrop variant="fresh" />
      <ScrollView
        testID="bao-gia-editor"
        style={styles.grow}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingHorizontal: theme.space.screenX, paddingTop: theme.space.xs, paddingBottom: theme.space.xl, gap: theme.space.md }}
      >
        <ModuleMascotBanner
          mascot="both"
          motion="tally"
          mood={quote.status === 'paid' || quote.status === 'accepted' ? 'positive' : 'default'}
          title={t('modules.bao-gia.title')}
          subtitle={t('modules.bao-gia.summary')}
          badge={t(`modules.bao-gia.status.${quote.status}`)}
        />
        <LiquidGlassView variant="card" contentStyle={{ paddingHorizontal: theme.space.cardX, paddingVertical: theme.space.md, gap: theme.space.xxs }}>
          <Text testID="bao-gia-meta" style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
            {t('modules.bao-gia.meta', { number: formatQuoteNumber(quote.number), date: formatShareDate(quote.issuedAt) })}
          </Text>
          <Text testID="bao-gia-title" accessibilityRole="header" style={[theme.type.screenTitle, { color: theme.colors.text }]}>
            {quoteTitle(quote)}
          </Text>
        </LiquidGlassView>

        <View style={{ gap: theme.space.sm }}>
          <GroupLabel>{t('modules.bao-gia.status.label')}</GroupLabel>
          <LiquidGlassView variant="pill" contentStyle={{ padding: theme.space.xs }}>
            <SegmentedControl
              testID="bao-gia-status"
              accessibilityLabel={t('modules.bao-gia.status.label')}
              values={quoteStatuses.map((status) => t(`modules.bao-gia.status.${status}`))}
              selectedIndex={quoteStatuses.indexOf(quote.status)}
              onChange={(event) => {
                const status = quoteStatuses[event.nativeEvent.selectedSegmentIndex];
                if (status) apply((prev) => setStatus(prev, status, now()));
              }}
              appearance="light"
              style={{ minHeight: theme.size.touchMin }}
            />
          </LiquidGlassView>
        </View>

        <GlassCard separated testID="bao-gia-customer">
          <View style={rowStyle}>
            <View style={styles.grow}>
              <Text style={[theme.type.body, { color: quote.customer ? theme.colors.text : theme.colors.textSecondary }]}>
                {quote.customer?.name ?? t('modules.bao-gia.customer.none')}
              </Text>
              {customerLine ? <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{customerLine}</Text> : null}
            </View>
            <Pressable testID="bao-gia-customer-open" accessibilityRole="button" onPress={() => setSheet({ kind: 'customer' })} style={[styles.center, { minHeight: theme.size.touchMin, paddingLeft: theme.space.md }]}>
              <Text style={[theme.type.compactTitle, { color: theme.colors.link }]}>
                {t(quote.customer ? 'modules.bao-gia.customer.change' : 'modules.bao-gia.customer.choose')}
              </Text>
            </Pressable>
          </View>
        </GlassCard>

        <GroupLabel>{t('modules.bao-gia.items.label')}</GroupLabel>
        <GlassCard separated testID="bao-gia-items">
          {hasItems ? null : <Text style={[theme.type.body, { color: theme.colors.textSecondary, paddingVertical: theme.space.md }]}>{t('modules.bao-gia.items.empty')}</Text>}
          {quote.lines.map((line, index) => (
            <Pressable key={`${line.priceItemId ?? line.name}-${index}`} testID={`bao-gia-line-${index}`} accessibilityRole="button" onPress={() => setSheet({ kind: 'line', index })} style={rowStyle}>
              <View style={styles.grow}>
                <Text style={[theme.type.body, { color: theme.colors.text }]}>{line.name}</Text>
                <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
                  {t('modules.bao-gia.items.caption', { quantity: formatQuantity(line.quantity), unit: line.unit, price: formatMoney(line.unitPrice) })}
                </Text>
              </View>
              <Text testID={`bao-gia-line-${index}-amount`} style={[theme.type.rowValue, styles.number, { color: theme.colors.text }]}>
                {formatMoney(lineAmount(line))}
              </Text>
            </Pressable>
          ))}
          <Pressable testID="bao-gia-add-item" accessibilityRole="button" onPress={() => setSheet({ kind: 'prices' })} style={[styles.row, { minHeight: theme.size.touchMin, gap: theme.space.sm }]}>
            <Text style={[theme.type.bodyStrong, { color: theme.colors.primary }]}>+</Text>
            <Text style={[theme.type.compactTitle, { color: theme.colors.link }]}>{t('modules.bao-gia.items.add')}</Text>
          </Pressable>
        </GlassCard>

        <GlassCard separated testID="bao-gia-summary">
          <View style={rowStyle}>
            <Text style={[theme.type.body, styles.grow, { color: theme.colors.text }]}>{t('modules.bao-gia.totals.subtotal')}</Text>
            <Text testID="bao-gia-subtotal" style={[theme.type.rowValue, styles.number, { color: theme.colors.text }]}>
              {formatMoney(result.subtotal)}
            </Text>
          </View>
          <MoneyInputRow
            testID="bao-gia-discount"
            label={t('modules.bao-gia.discount.label')}
            kind={quote.discount.kind === 'amount' ? 'money' : 'percent'}
            value={texts.discount}
            onChangeText={setDiscount}
            unit={quote.discount.kind === 'amount' ? t('modules.bao-gia.units.dong') : '%'}
            caption={quote.discount.kind === 'percent' && result.discount > 0 ? t('modules.bao-gia.discount.caption', { amount: formatMoney(result.discount) }) : undefined}
            placeholder="0"
          />
          <LiquidGlassView variant="pill" style={{ marginVertical: theme.space.sm }} contentStyle={{ padding: theme.space.xs }}>
            <SegmentedControl
              testID="bao-gia-discount-kind"
              accessibilityLabel={t('modules.bao-gia.discount.kind')}
              values={[t('modules.bao-gia.discount.byAmount'), t('modules.bao-gia.discount.byPercent')]}
              selectedIndex={quote.discount.kind === 'amount' ? 0 : 1}
              onChange={(event) => setDiscountKind(event.nativeEvent.selectedSegmentIndex === 1 ? 'percent' : 'amount')}
              appearance="light"
              style={{ minHeight: theme.size.touchMin }}
            />
          </LiquidGlassView>
          <MoneyInputRow
            testID="bao-gia-valid-days"
            kind="quantity"
            label={t('modules.bao-gia.totals.valid')}
            caption={t('modules.bao-gia.totals.validCaption', { date: formatShareDate(validUntil(quote)) })}
            value={texts.validDays}
            onChangeText={setValidDays}
            unit={t('modules.bao-gia.totals.days')}
          />
        </GlassCard>

        <GlassCard testID="bao-gia-note-card">
          <TextInput
            testID="bao-gia-note"
            accessibilityLabel={t('modules.bao-gia.totals.note')}
            value={quote.note}
            onChangeText={(note) => apply((prev) => ({ ...prev, note }))}
            placeholder={t('modules.bao-gia.totals.notePlaceholder')}
            placeholderTextColor={theme.colors.textSecondary}
            selectionColor={theme.colors.primary}
            multiline
            style={[theme.type.body, { color: theme.colors.text, minHeight: theme.size.rowMinHeight, paddingVertical: theme.space.sm }]}
          />
        </GlassCard>
      </ScrollView>

      <View
        testID="bao-gia-result"
        accessibilityLiveRegion="polite"
        style={{
          backgroundColor: theme.colors.primarySurface,
          borderTopLeftRadius: theme.radius.resultPanelTop,
          borderTopRightRadius: theme.radius.resultPanelTop,
          borderTopWidth: theme.liquidGlass.rimWidth,
          borderLeftWidth: theme.liquidGlass.rimWidth,
          borderRightWidth: theme.liquidGlass.rimWidth,
          borderTopColor: theme.liquidGlass.rimColor,
          borderLeftColor: theme.liquidGlass.sideRimColor,
          borderRightColor: theme.liquidGlass.sideRimColor,
          paddingHorizontal: theme.space.xl,
          paddingTop: theme.space.lg + 2,
          paddingBottom: Math.max(theme.space.xxl, insets.bottom + theme.space.md),
          gap: theme.space.md,
          boxShadow: theme.elevation.raised,
        }}
      >
        {hasItems ? (
          <>
            <View style={[styles.row, { gap: theme.space.md }]}>
              <View style={styles.grow}>
                <Text style={[theme.type.feeLine, { color: theme.colors.onPrimaryMuted }]}>{t('modules.bao-gia.result.total')}</Text>
                <Text testID="bao-gia-total" style={[theme.type.screenTitleLarge, styles.number, { color: theme.colors.onPrimary }]} adjustsFontSizeToFit numberOfLines={1}>
                  {formatMoney(result.total)}
                </Text>
                <Text style={[theme.type.caption, { color: theme.colors.onPrimaryMuted }]}>
                  {quote.status === 'paid' && quote.paidAt !== null
                    ? t('modules.bao-gia.result.paidOn', { date: formatShareDate(quote.paidAt) })
                    : t(matrix ? 'modules.bao-gia.result.qrHint' : 'modules.bao-gia.result.noQr')}
                </Text>
              </View>
              {matrix && payment ? (
                <QrCode testID="bao-gia-qr" matrix={matrix} size={84} accessibilityLabel={t('document.qrLabel', { amount: formatMoney(payment.amount) })} />
              ) : null}
            </View>
            <View style={[styles.row, { gap: theme.space.sm }]}>
              <Button testID="bao-gia-export" variant="accent" label={t('modules.bao-gia.result.export')} onPress={exportQuote} style={styles.grow} />
              <Button
                testID="bao-gia-collect"
                variant="outlineOnPrimary"
                label={t(quote.status === 'paid' ? 'modules.bao-gia.result.receipt' : 'modules.bao-gia.result.paid')}
                onPress={collect}
                style={{ width: 124 }}
              />
            </View>
          </>
        ) : (
          <Text testID="bao-gia-need-items" style={[theme.type.bodyStrong, { color: theme.colors.onPrimary }]}>
            {t('modules.bao-gia.result.needItems')}
          </Text>
        )}
      </View>

      <CustomerSheet
        visible={sheet?.kind === 'customer'}
        customers={customers}
        limit={entitlements.recordLimit(MODULE_ID)}
        onPick={(customer) => {
          apply((prev) => ({ ...prev, customer }));
          setSheet(null);
        }}
        onAdd={addCustomer}
        onClose={() => setSheet(null)}
      />
      <PriceListSheet
        visible={sheet?.kind === 'prices'}
        items={priceList}
        lines={quote.lines}
        onPick={pickPrice}
        onTemplate={applyTemplate}
        onAddNew={addPrice}
        onClose={() => setSheet(null)}
      />
      <LineSheet
        line={editing}
        inPriceList={editing?.priceItemId ? priceList.some((item) => item.id === editing.priceItemId) : false}
        onDone={finishLine}
        onRemove={() => {
          if (sheet?.kind === 'line') apply((prev) => ({ ...prev, lines: removeLine(prev.lines, sheet.index) }));
          setSheet(null);
        }}
        onClose={() => setSheet(null)}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  center: { justifyContent: 'center' },
  number: { fontVariant: ['tabular-nums'] },
});
