import { LiquidGlassSegmentedControl as SegmentedControl } from '@/components/liquid-glass-segmented-control';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { GlassCard } from '@/components/glass-card';
import { LiquidGlassView } from '@/components/liquid-glass';
import { ModuleBackdrop } from '@/components/module-backdrop';
import { ModuleMascotBanner, type MascotMood } from '@/components/module-mascot';
import { MoneyInputRow } from '@/components/money-input-row';
import { NameSheet } from '@/components/name-sheet';
import { useSaveGate } from '@/hooks/use-save-gate';
import { fromCostsParams } from '@/core/handoff';
import { t } from '@/core/i18n';
import type { ModuleScreenProps } from '@/core/module-registry';
import {
  formatDecimal,
  formatMoney,
  formatMoneyInput,
  formatPercent,
  formatRateInput,
  formatRateTyping,
  formatSignedMoney,
  parseMoney,
  parseMoneyOrZero,
  parseRateInput,
} from '@/core/money';
import type { RecordDraft } from '@/core/records';
import { toShareParams } from '@/core/share';
import { useServices } from '@/core/services';
import { fontFamilies, useTheme } from '@/theme';

import type { DiscountType, KhuyenMaiResult } from './calc';
import { computeKhuyenMai, costsFromHandoff, DISCOUNT_RATE_OPTIONS, fromRecordInputs, toRecordInputs, type KhuyenMaiState } from './record';
import {
  COST_FIELDS,
  DEFAULT_DISCOUNT,
  DISCOUNT_TYPES,
  EMPTY_COSTS,
  MAX_ITEMS_DIGITS,
  MODULE_ID,
  type CostField,
  type CostTexts,
  type DiscountTexts,
} from './schema';
import { khuyenMaiShare } from './share';

/** Tên sản phẩm và sàn của số liệu điền sẵn, hiện ở thẻ đầu màn như mockup. */
type Source = { name?: string; platform?: string };

/** Màn Khuyến mãi (US-05): lãi trước và sau giảm, mức giảm tối đa trước khi lỗ. */
export function KhuyenMaiScreen({ recordId, params }: ModuleScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { analytics, records } = useServices();
  const gateSave = useSaveGate();
  // Mở lại bản ghi Khuyến mãi, hoặc nhận giá và chi phí từ Lãi sàn (AC 6). Mở từ Trang chủ thì để trống.
  const [opened] = useState(() => {
    const record = recordId ? records.get(recordId) : undefined;
    if (record?.moduleId === MODULE_ID) {
      return { state: fromRecordInputs(record.inputs), source: { name: record.name } as Source, record };
    }
    const handoff = fromCostsParams(params);
    if (handoff) {
      const state: KhuyenMaiState = { costs: costsFromHandoff(handoff), type: 'percent', discount: { ...DEFAULT_DISCOUNT } };
      return { state, source: { name: handoff.name, platform: handoff.platform }, record: undefined };
    }
    return null;
  });
  const [costs, setCosts] = useState<CostTexts>(() => opened?.state.costs ?? { ...EMPTY_COSTS });
  const [type, setType] = useState<DiscountType>(() => opened?.state.type ?? 'percent');
  const [discount, setDiscount] = useState<DiscountTexts>(() => opened?.state.discount ?? { ...DEFAULT_DISCOUNT });
  // Có số điền sẵn thì gọn lại thành một thẻ, chạm "Sửa chi phí" để mở; mở từ Trang chủ thì nhập ngay.
  const [editingCosts, setEditingCosts] = useState(opened === null);
  // Lần gõ vừa bị từ chối vì vượt giới hạn (AC 7): hiện một dòng nói giới hạn.
  const [rejected, setRejected] = useState(false);
  const [current, setCurrent] = useState(() => (opened?.record ? { id: opened.record.id, name: opened.record.name } : null));
  const [saving, setSaving] = useState(false);

  const state: KhuyenMaiState = { costs, type, discount };
  const result = computeKhuyenMai(state);
  const price = parseMoneyOrZero(costs.price);
  const hasResult = price > 0 && costs.cost !== '';
  const inputs = toRecordInputs(state);
  const inputsKey = JSON.stringify(inputs);
  const [savedKey, setSavedKey] = useState(() => (opened?.record ? JSON.stringify(toRecordInputs(opened.state)) : null));

  useEffect(() => {
    if (!hasResult) return;
    // Chỉ mã module, không số tiền (quy tắc 6).
    analytics.trackOnce(`calc_completed:${MODULE_ID}`, 'calc_completed', { module: MODULE_ID });
  }, [analytics, hasResult]);

  const setCost = (field: CostField) => (text: string) => setCosts((prev) => ({ ...prev, [field]: text }));

  // Mức giảm % chỉ nhận 0–100; mức giảm tiền không vượt giá gốc (AC 7). Gõ hay dán số vượt thì đưa về mức
  // tối đa và hiện một dòng nói giới hạn.
  const setPercent = (text: string) => {
    const next = formatRateTyping(text, DISCOUNT_RATE_OPTIONS);
    const ok = next === '' || parseRateInput(next, DISCOUNT_RATE_OPTIONS) !== null;
    setRejected(!ok);
    setDiscount((prev) => ({ ...prev, percent: ok ? next : formatRateInput(1) }));
  };
  const setAmount = (text: string) => {
    const next = formatMoneyInput(text);
    const ok = price === 0 || (parseMoney(next) ?? 0) <= price;
    setRejected(!ok);
    setDiscount((prev) => ({ ...prev, amount: ok ? next : formatMoneyInput(String(price)) }));
  };
  const setCount = (key: 'x' | 'y') => (text: string) =>
    setDiscount((prev) => ({ ...prev, [key]: text.replace(/\D/g, '').slice(0, MAX_ITEMS_DIGITS) }));

  const detail = () => {
    const d = discount;
    if (type === 'percent') return t('modules.khuyen-mai.detail.percent', { rate: formatPercent(parseRateInput(d.percent, DISCOUNT_RATE_OPTIONS) ?? 0) });
    if (type === 'amount') return t('modules.khuyen-mai.detail.amount', { amount: formatMoney(parseMoneyOrZero(d.amount)) });
    return t('modules.khuyen-mai.detail.buyXgetY', { x: d.x || '1', y: d.y || '0' });
  };

  // Lưu bản mới khi module đã đầy chỗ lưu miễn phí thì mở màn Mua gói; số đã nhập giữ nguyên và

  // mua xong thì lưu luôn (US-11, AC 1, AC 2). Lưu đè bản đang mở không tạo bản mới.

  const save = (name: string, mode: 'new' | 'overwrite') => {

    if (mode === 'overwrite' && current) {

      commit(name, mode);

      return;

    }

    setSaving(false);

    gateSave(MODULE_ID, () => commit(name, 'new'));

  };


  const commit = (name: string, mode: 'new' | 'overwrite') => {
    const draft: RecordDraft = { moduleId: MODULE_ID, name, detail: detail(), inputs, headline: { value: result.profitAfter, kind: 'profit' } };
    const saved = (mode === 'overwrite' && current ? records.update(current.id, draft) : undefined) ?? records.create(draft);
    analytics.track('record_saved', { module: MODULE_ID });
    setCurrent({ id: saved.id, name: saved.name });
    setSavedKey(inputsKey);
    setSaving(false);
  };

  const typeIndex = DISCOUNT_TYPES.findIndex((item) => item.type === type);
  const mascotMood: MascotMood = !hasResult ? 'default' : result.isLoss ? 'negative' : result.profitAfter > 0 ? 'positive' : 'default';

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.root, { backgroundColor: theme.colors.freshStart }]}>
      <ModuleBackdrop variant="fresh" />
      <ScrollView
        style={styles.root}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingHorizontal: theme.space.screenX, paddingTop: theme.space.xs, paddingBottom: theme.space.xl, gap: theme.space.md }}
      >
        <ModuleMascotBanner
          mascot="sau"
          motion="calc"
          mood={mascotMood}
          title={t('modules.khuyen-mai.title')}
          subtitle={t('modules.khuyen-mai.summary')}
        />
        {opened && !editingCosts ? (
          <SourceCard source={opened.source} price={price} onEdit={() => setEditingCosts(true)} />
        ) : (
          <GlassCard separated testID="khuyen-mai-costs">
            {COST_FIELDS.map((field) => (
              <MoneyInputRow
                key={field.key}
                testID={`khuyen-mai-${field.key}`}
                label={t(field.label)}
                value={costs[field.key]}
                onChangeText={setCost(field.key)}
                kind={field.kind}
                unit={field.kind === 'percent' ? t('modules.khuyen-mai.discount.unitPercent') : undefined}
                emphasis={field.required ? 'primary' : 'secondary'}
                placeholder={t('modules.khuyen-mai.fields.placeholder')}
              />
            ))}
          </GlassCard>
        )}
        {opened && editingCosts ? (
          <Pressable testID="khuyen-mai-costs-done" accessibilityRole="button" onPress={() => setEditingCosts(false)} style={[styles.end, { minHeight: theme.size.touchMin, justifyContent: 'center' }]}>
            <Text style={[theme.type.compactTitle, { color: theme.colors.link }]}>{t('modules.khuyen-mai.source.doneCosts')}</Text>
          </Pressable>
        ) : null}
        <SegmentedControl
          testID="khuyen-mai-type"
          accent="gold"
          accessibilityLabel={t('modules.khuyen-mai.typePicker')}
          values={DISCOUNT_TYPES.map((item) => t(item.label))}
          selectedIndex={typeIndex}
          onChange={(event) => {
            const next = DISCOUNT_TYPES[event.nativeEvent.selectedSegmentIndex];
            if (next) {
              // Đổi kiểu chỉ đổi ô mức giảm; giá gốc và chi phí giữ nguyên (AC 5).
              setType(next.type);
              setRejected(false);
            }
          }}
          tintColor={theme.colors.onPrimary}
          appearance="light"
          style={{ minHeight: theme.size.touchMin }}
        />
        <DiscountInput
          type={type}
          discount={discount}
          onPercent={setPercent}
          onAmount={setAmount}
          onX={setCount('x')}
          onY={setCount('y')}
          hint={rejected ? (type === 'amount' ? t('modules.khuyen-mai.discount.maxAmount', { price: formatMoney(price) }) : t('modules.khuyen-mai.discount.maxPercent')) : null}
        />
        {hasResult ? (
          <>
            <Compare result={result} type={type} />
            {type === 'buyXgetY' ? null : <MaxDiscount result={result} type={type} />}
            <Outlook result={result} />
          </>
        ) : (
          <LiquidGlassView variant="card" contentStyle={{ paddingHorizontal: theme.space.cardX, paddingVertical: theme.space.md }}>
            <Text testID="khuyen-mai-need-price" style={[theme.type.body, { color: theme.colors.textSecondary }]}>
              {t('modules.khuyen-mai.needPrice')}
            </Text>
          </LiquidGlassView>
        )}
      </ScrollView>
      {hasResult ? (
        <View
          style={[
            styles.row,
            { gap: theme.space.sm, paddingHorizontal: theme.space.xl, paddingTop: theme.space.sm, paddingBottom: Math.max(theme.space.xxl, insets.bottom + theme.space.md) },
          ]}
        >
          <Button
            testID="khuyen-mai-save"
            label={t(savedKey === inputsKey ? 'record.savedLabel' : 'modules.khuyen-mai.save')}
            onPress={() => setSaving(true)}
            style={styles.root}
          />
          <Button
            testID="khuyen-mai-share"
            variant="outline"
            label={t('share.open')}
            // Ảnh dựng từ đúng kết quả đang hiện (US-09, AC 1, AC 3).
            onPress={() =>
              router.push({
                pathname: '/share',
                params: toShareParams(
                  khuyenMaiShare({ result, type, detail: detail(), platform: opened?.source.platform, name: current?.name ?? opened?.source.name }),
                ),
              })
            }
            style={styles.shareButton}
          />
        </View>
      ) : null}
      <NameSheet
        testID="save-sheet"
        visible={saving}
        onClose={() => setSaving(false)}
        title={t('record.saveTitle')}
        hint={current ? t('record.overwriteHint', { name: current.name }) : undefined}
        initialName={current?.name ?? opened?.source.name ?? ''}
        actions={
          current
            ? [
                { key: 'overwrite', label: t('record.overwrite'), variant: 'primary', onPress: (name) => save(name, 'overwrite') },
                { key: 'new', label: t('record.saveNew'), variant: 'outline', onPress: (name) => save(name, 'new') },
              ]
            : [{ key: 'confirm', label: t('record.confirm'), variant: 'primary', onPress: (name) => save(name, 'new') }]
        }
      />
    </KeyboardAvoidingView>
  );
}

function SourceCard({ source, price, onEdit }: { source: Source; price: number; onEdit: () => void }) {
  const theme = useTheme();
  const summary = source.platform
    ? t('modules.khuyen-mai.source.withPlatform', { price: formatMoney(price), platform: source.platform })
    : t('modules.khuyen-mai.source.summary', { price: formatMoney(price) });
  return (
    <GlassCard testID="khuyen-mai-source">
      <View style={[styles.row, { minHeight: theme.size.twoLineRowMinHeight, gap: theme.space.md }]}>
        <View style={[styles.root, { gap: theme.space.xxs }]}>
          <Text style={[theme.type.rowTitle, { color: theme.colors.text }]}>{source.name ?? t('modules.khuyen-mai.source.untitled')}</Text>
          <Text testID="khuyen-mai-source-summary" style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
            {summary}
          </Text>
        </View>
        <Pressable
          testID="khuyen-mai-edit-costs"
          accessibilityRole="button"
          onPress={onEdit}
          style={{ minHeight: theme.size.touchMin, justifyContent: 'center', paddingLeft: theme.space.md }}
        >
          <Text style={[theme.type.compactTitle, { color: theme.colors.link }]}>{t('modules.khuyen-mai.source.editCosts')}</Text>
        </Pressable>
      </View>
    </GlassCard>
  );
}

type DiscountInputProps = {
  type: DiscountType;
  discount: DiscountTexts;
  onPercent: (text: string) => void;
  onAmount: (text: string) => void;
  onX: (text: string) => void;
  onY: (text: string) => void;
  hint: string | null;
};

/** Ô mức giảm nổi bật như mockup; đổi theo kiểu khuyến mãi (AC 5). */
function DiscountInput({ type, discount, onPercent, onAmount, onX, onY, hint }: DiscountInputProps) {
  const theme = useTheme();
  const box = {
    borderColor: theme.colors.primary,
    borderWidth: 1.5,
    borderRadius: theme.radius.card,
    paddingHorizontal: theme.space.lg,
    paddingVertical: theme.space.md,
    gap: theme.space.sm,
  };
  const big = [theme.type.screenTitleLarge, styles.number, { color: theme.colors.text, minWidth: 90, textAlign: 'right' as const, paddingVertical: 0 }];

  const field = (testID: string, label: string, value: string, onChange: (text: string) => void, unit: string, decimal: boolean) => (
    <View style={[styles.row, { gap: theme.space.sm, minHeight: theme.size.touchMin }]}>
      <Text style={[theme.type.body, styles.root, { fontFamily: fontFamilies[500], color: theme.colors.text }]}>{label}</Text>
      <TextInput
        testID={testID}
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        placeholder="0"
        placeholderTextColor={theme.colors.textSecondary}
        keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
        inputMode={decimal ? 'decimal' : 'numeric'}
        selectionColor={theme.colors.primary}
        style={big}
      />
      <Text style={[theme.type.bodyStrong, { color: theme.colors.textSecondary }]}>{unit}</Text>
    </View>
  );

  return (
    <LiquidGlassView testID="khuyen-mai-discount" variant="card" contentStyle={box}>
      {type === 'percent' ? field('khuyen-mai-discount-percent', t('modules.khuyen-mai.discount.label'), discount.percent, onPercent, t('modules.khuyen-mai.discount.unitPercent'), true) : null}
      {type === 'amount' ? field('khuyen-mai-discount-amount', t('modules.khuyen-mai.discount.label'), discount.amount, onAmount, t('modules.khuyen-mai.discount.unitMoney'), false) : null}
      {type === 'buyXgetY' ? (
        <>
          {field('khuyen-mai-buy-x', t('modules.khuyen-mai.discount.buy'), discount.x, onX, t('modules.khuyen-mai.discount.unitItems'), false)}
          {field('khuyen-mai-get-y', t('modules.khuyen-mai.discount.get'), discount.y, onY, t('modules.khuyen-mai.discount.unitItems'), false)}
        </>
      ) : null}
      {hint ? (
        <Text testID="khuyen-mai-discount-hint" accessibilityRole="alert" style={[theme.type.caption, { color: theme.colors.negative }]}>
          {hint}
        </Text>
      ) : null}
    </LiquidGlassView>
  );
}

const margin = (value: number | null) => (value === null ? '' : formatPercent(value / 100));

/** Khối so sánh trước và sau giảm (mockup: ba dòng, hai cột). */
function Compare({ result, type }: { result: KhuyenMaiResult; type: DiscountType }) {
  const theme = useTheme();
  const bundle = type === 'buyXgetY';
  const header = [theme.type.groupLabel, styles.cell];
  const label = [theme.type.feeLine, styles.labelCell, { color: theme.colors.textTertiary }];
  const before = [theme.type.rowValue, styles.cell, { fontFamily: fontFamilies[400], color: theme.colors.textSecondary }];
  const after = [theme.type.rowValue, styles.cell, { color: theme.colors.text }];
  const profitColor = result.isLoss ? theme.colors.negative : theme.colors.tealText;

  return (
    <LiquidGlassView variant="hero" tone="gold" testID="khuyen-mai-compare" contentStyle={{ paddingHorizontal: theme.space.cardX, paddingVertical: theme.space.md, gap: theme.space.sm }}>
        <View style={styles.row}>
          <View style={styles.labelCell} />
          <Text style={[header, { color: theme.colors.textSecondary }]}>{t('modules.khuyen-mai.compare.before')}</Text>
          <Text style={[header, { color: theme.colors.goldText }]}>{t('modules.khuyen-mai.compare.after')}</Text>
        </View>
        <View style={styles.row}>
          <Text style={label}>{t(bundle ? 'modules.khuyen-mai.compare.orderRevenue' : 'modules.khuyen-mai.compare.price')}</Text>
          <Text testID="khuyen-mai-price-before" style={before}>{formatMoney(result.priceBefore)}</Text>
          <Text testID="khuyen-mai-price-after" style={after}>{formatMoney(result.priceAfter)}</Text>
        </View>
        <View style={styles.row}>
          <Text style={label}>{t(bundle ? 'modules.khuyen-mai.compare.orderProfit' : 'modules.khuyen-mai.compare.profit')}</Text>
          <Text testID="khuyen-mai-profit-before" style={before}>{formatSignedMoney(result.profitBefore)}</Text>
          <Text testID="khuyen-mai-profit-after" style={[theme.type.screenTitle, styles.cell, styles.number, { color: profitColor }]} adjustsFontSizeToFit numberOfLines={1}>
            {/* Lỗ: chữ "Lỗ" kèm số âm, không chỉ đổi màu (AC 4, design/voice.md). */}
            {result.isLoss ? t('modules.khuyen-mai.compare.loss', { amount: formatSignedMoney(result.profitAfter) }) : formatSignedMoney(result.profitAfter)}
          </Text>
        </View>
        <View style={styles.row}>
          <Text style={label}>{t('modules.khuyen-mai.compare.margin')}</Text>
          <Text testID="khuyen-mai-margin-before" style={before}>{margin(result.marginBeforePercent)}</Text>
          <Text testID="khuyen-mai-margin-after" style={after}>{margin(result.marginAfterPercent)}</Text>
        </View>
    </LiquidGlassView>
  );
}

/** Thanh "giảm tối đa": mức đang chọn cách điểm lỗ bao xa (AC 2). */
function MaxDiscount({ result, type }: { result: KhuyenMaiResult; type: DiscountType }) {
  const theme = useTheme();
  if (result.maxDiscountPercent === null) return null;
  const maxRate = result.maxDiscountPercent / 100;
  const currentRate = Math.min(1, result.discountRate);
  // Thang 0–50% như mockup; mức tối đa hoặc mức đang giảm vượt 45% thì giãn ra 0–100%.
  const scale = Math.max(maxRate, currentRate) < 0.45 ? 0.5 : 1;
  const safe = `${(Math.min(maxRate, scale) / scale) * 100}%` as const;
  const marker = `${(Math.min(currentRate, scale) / scale) * 100}%` as const;
  const maxText = formatPercent(maxRate);
  const currentText = formatPercent(currentRate);
  const value = type === 'amount' ? t('modules.khuyen-mai.max.amount', { amount: formatMoney(result.maxDiscountAmount), rate: maxText }) : maxText;
  const MARKER = 20;
  const TRACK = 8;

  return (
    <GlassCard testID="khuyen-mai-max">
      <View style={{ paddingVertical: theme.space.md, gap: theme.space.sm }}>
        <View style={styles.row}>
          <Text style={[theme.type.feeLine, styles.root, { color: theme.colors.textTertiary }]}>{t('modules.khuyen-mai.max.label')}</Text>
          <Text testID="khuyen-mai-max-value" style={[theme.type.screenTitle, styles.number, { color: theme.colors.text }]}>
            {value}
          </Text>
        </View>
        {maxRate === 0 ? (
          <Text style={[theme.type.caption, { color: theme.colors.negative }]}>{t('modules.khuyen-mai.max.alreadyLoss')}</Text>
        ) : null}
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel={t('modules.khuyen-mai.max.barLabel', { rate: currentText, max: maxText })}
          style={{ height: MARKER + theme.space.sm, justifyContent: 'center' }}
        >
          <View style={[styles.track, { height: TRACK, borderRadius: TRACK / 2, backgroundColor: theme.colors.negative, opacity: 0.3 }]} />
          <View style={[styles.fill, { height: TRACK, borderRadius: TRACK / 2, width: safe, backgroundColor: theme.colors.teal }]} />
          <View
            testID="khuyen-mai-max-marker"
            style={{
              position: 'absolute',
              left: marker,
              marginLeft: -MARKER / 2,
              width: MARKER,
              height: MARKER,
              borderRadius: MARKER / 2,
              borderWidth: 3,
              borderColor: theme.colors.onPrimary,
              backgroundColor: theme.colors.primary,
            }}
          />
        </View>
        <View style={styles.row}>
          <Text style={[theme.type.caption, styles.root, { color: theme.colors.textSecondary }]}>{formatPercent(0)}</Text>
          <Text testID="khuyen-mai-max-current" style={[theme.type.caption, styles.root, { color: theme.colors.textSecondary, textAlign: 'center' }]}>
            {t('modules.khuyen-mai.max.current', { rate: currentText })}
          </Text>
          <Text style={[theme.type.caption, styles.root, { color: theme.colors.textSecondary, textAlign: 'right' }]}>{formatPercent(scale)}</Text>
        </View>
      </View>
    </GlassCard>
  );
}

/** Hệ số đơn cần bán để giữ tổng lãi; lỗ thì thay bằng "Bán càng nhiều càng lỗ" (AC 2, AC 4). */
function Outlook({ result }: { result: KhuyenMaiResult }) {
  const theme = useTheme();
  const negative = result.isLoss || result.orderMultiplier === null;
  let text: string;
  if (result.isLoss) text = t('modules.khuyen-mai.moreLoss');
  else if (result.orderMultiplier === null) text = t('modules.khuyen-mai.noProfit');
  else text = t('modules.khuyen-mai.multiplier', { times: formatDecimal(result.orderMultiplier) });
  return (
    <LiquidGlassView
      testID="khuyen-mai-outlook"
      variant="card"
      radius={theme.radius.button}
      contentStyle={{
        backgroundColor: negative ? theme.colors.negative : theme.colors.goldTint,
        paddingHorizontal: theme.space.cardX,
        paddingVertical: theme.space.md,
      }}
    >
      <View accessibilityLiveRegion="polite">
        <Text style={[theme.type.notice, { color: negative ? theme.colors.onPrimary : theme.colors.goldText }]}>{text}</Text>
      </View>
    </LiquidGlassView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  end: { alignSelf: 'flex-end' },
  labelCell: { flex: 1.2 },
  cell: { flex: 1, textAlign: 'right' },
  number: { fontVariant: ['tabular-nums'] },
  shareButton: { width: 120 },
  track: { position: 'absolute', left: 0, right: 0 },
  fill: { position: 'absolute', left: 0 },
});
