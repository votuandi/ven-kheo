import { LiquidGlassSegmentedControl as SegmentedControl } from '@/components/liquid-glass-segmented-control';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { GlassCard } from '@/components/glass-card';
import { GroupLabel } from '@/components/group-label';
import { ModuleBackdrop } from '@/components/module-backdrop';
import { ModuleMascotBanner } from '@/components/module-mascot';
import { MoneyInputRow } from '@/components/money-input-row';
import { NameSheet } from '@/components/name-sheet';
import { useSaveGate } from '@/hooks/use-save-gate';
import { toPriceParams } from '@/core/handoff';
import { t } from '@/core/i18n';
import type { ModuleScreenProps } from '@/core/module-registry';
import { formatDecimal, formatMoney, formatPercent, formatQuantity } from '@/core/money';
import { useServices } from '@/core/services';
import { useTheme } from '@/theme';

import type { Allocation, NhapHangResult } from './calc';
import { computeNhapHang, draftOf, fromRecordInputs, newLotState, readField, readItemField, readLast, toRecordInputs } from './record';
import { EMPTY_ITEM, FIELDS, ITEM_FIELDS, LAST_KEY, MODULE_ID, type Field, type ItemField, type NhapHangState } from './schema';

const ALLOCATIONS: readonly Allocation[] = ['value', 'weight'];

const inputsKeyOf = (state: NhapHangState) => JSON.stringify(toRecordInputs(state));

/** Kiểu ô nhập của MoneyInputRow cho từng loại trường. */
const inputKind = (kind: (typeof FIELDS)[Field]['kind']) => (kind === 'count' ? 'money' : kind);

/** Màn Nhập hàng (US-14): cộng tiền hàng, phí mua hộ, vận chuyển và chi phí khác của một lô ra giá vốn từng sản phẩm. */
export function NhapHangScreen({ recordId }: ModuleScreenProps) {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { analytics, records, preferences } = useServices();
  const gateSave = useSaveGate();
  const [opened] = useState(() => {
    const record = recordId ? records.get(recordId) : undefined;
    return record?.moduleId === MODULE_ID ? { record, state: fromRecordInputs(record.inputs) } : null;
  });
  // Lô mới điền sẵn tỷ giá và đơn giá vận chuyển gần nhất (AC 5).
  const [state, setState] = useState<NhapHangState>(() => opened?.state ?? newLotState(readLast(preferences.get(LAST_KEY))));
  const [current, setCurrent] = useState(() => (opened ? { id: opened.record.id, name: opened.record.name } : null));
  const [saving, setSaving] = useState(false);
  const [savedKey, setSavedKey] = useState(() => (opened ? inputsKeyOf(opened.state) : null));

  const result = computeNhapHang(state);
  const multi = state.items.length > 1;
  const hasResult = result.goods > 0 && result.items.some((item) => item.unitCost !== null);
  const inputsKey = inputsKeyOf(state);

  useEffect(() => {
    if (!hasResult) return;
    // Chỉ mã module, không số tiền (quy tắc 6).
    analytics.trackOnce(`calc_completed:${MODULE_ID}`, 'calc_completed', { module: MODULE_ID });
  }, [analytics, hasResult]);

  const setText = (field: Field) => (text: string) => {
    setState((prev) => ({ ...prev, texts: { ...prev.texts, [field]: text } }));
    // Nhớ tỷ giá và đơn giá vận chuyển người dùng vừa nhập cho lô sau (AC 5).
    if (field === 'exchangeRate' || field === 'shippingPerKg') {
      const value = readField({ ...state.texts, [field]: text }, field);
      if (value !== null && value > 0) {
        const last = readLast(preferences.get(LAST_KEY));
        preferences.set(LAST_KEY, { ...last, [field]: value });
      }
    }
  };

  const setItem = (index: number, change: (item: NhapHangState['items'][number]) => NhapHangState['items'][number]) =>
    setState((prev) => ({ ...prev, items: prev.items.map((item, i) => (i === index ? change(item) : item)) }));

  const row = (field: Field, options: { caption?: string; unit?: string; emphasis?: 'primary' } = {}) => (
    <MoneyInputRow
      key={field}
      testID={`nhap-hang-${field}`}
      label={t(FIELDS[field].label)}
      value={state.texts[field]}
      onChangeText={setText(field)}
      kind={inputKind(FIELDS[field].kind)}
      placeholder={t('modules.nhap-hang.fields.placeholder')}
      {...options}
    />
  );

  const itemRow = (index: number, field: ItemField, unit: string, emphasis?: 'primary') => (
    <MoneyInputRow
      key={`${index}-${field}`}
      testID={`nhap-hang-item-${index}-${field}`}
      label={multi ? `${t(ITEM_FIELDS[field].label)} · ${itemName(index)}` : t(ITEM_FIELDS[field].label)}
      value={state.items[index]?.texts[field] ?? ''}
      onChangeText={(text) => setItem(index, (item) => ({ ...item, texts: { ...item.texts, [field]: text } }))}
      kind={inputKind(ITEM_FIELDS[field].kind)}
      placeholder={t('modules.nhap-hang.fields.placeholder')}
      unit={unit}
      emphasis={emphasis}
    />
  );

  const itemName = (index: number) => state.items[index]?.name.trim() || t('modules.nhap-hang.items.namePlaceholder', { index: index + 1 });

  const toLaiSan = (index: number) => {
    const cost = result.items[index]?.unitCost;
    if (cost == null) return;
    const name = multi ? itemName(index) : current?.name;
    // Giá bán chưa có: Lãi sàn mở với giá vốn điền sẵn, giá bán để trống.
    router.push({ pathname: '/module/[id]', params: { id: 'lai-san', ...toPriceParams({ price: 0, cost, name }) } });
  };

  // Lưu bản mới khi module đã đầy chỗ lưu miễn phí thì mở màn Mua gói (US-11). Lưu đè bản đang mở không tạo bản mới.
  const save = (name: string, mode: 'new' | 'overwrite') => {
    if (mode === 'overwrite' && current) {
      commit(name, mode);
      return;
    }
    setSaving(false);
    gateSave(MODULE_ID, () => commit(name, 'new'));
  };

  const commit = (name: string, mode: 'new' | 'overwrite') => {
    const draft = draftOf(name, state);
    const record = (mode === 'overwrite' && current ? records.update(current.id, draft) : undefined) ?? records.create(draft);
    analytics.track('record_saved', { module: MODULE_ID });
    setCurrent({ id: record.id, name: record.name });
    setSavedKey(inputsKey);
    setSaving(false);
  };

  const unit = (key: 'piece' | 'cny' | 'dong' | 'kg' | 'cm' | 'perKg') => t(`modules.nhap-hang.units.${key}`);

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.root, { backgroundColor: theme.colors.freshEnd }]}>
      <ModuleBackdrop variant="canvas" />
      <ScrollView
        style={styles.root}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingHorizontal: theme.space.screenX, paddingTop: theme.space.xs, paddingBottom: theme.space.xl, gap: theme.space.md }}
      >
        <ModuleMascotBanner
          mascot="sau"
          motion="calc"
          mood={hasResult ? 'positive' : 'default'}
          title={t('modules.nhap-hang.title')}
          subtitle={t('modules.nhap-hang.summary')}
        />
        <GlassCard separated testID="nhap-hang-items">
          {state.items.map((item, index) => (
            <View key={index} testID={`nhap-hang-item-${index}`}>
              {multi ? (
                <View style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.md }]}>
                  <TextInput
                    testID={`nhap-hang-item-${index}-name`}
                    accessibilityLabel={t('modules.nhap-hang.items.itemName', { index: index + 1 })}
                    value={item.name}
                    onChangeText={(name) => setItem(index, (old) => ({ ...old, name }))}
                    placeholder={t('modules.nhap-hang.items.namePlaceholder', { index: index + 1 })}
                    placeholderTextColor={theme.colors.textSecondary}
                    selectionColor={theme.colors.primary}
                    maxLength={60}
                    style={[theme.type.bodyStrong, styles.root, { color: theme.colors.text, minHeight: theme.size.touchMin }]}
                  />
                  <Pressable
                    testID={`nhap-hang-item-${index}-remove`}
                    accessibilityRole="button"
                    accessibilityLabel={`${t('modules.nhap-hang.items.remove')} ${itemName(index)}`}
                    onPress={() => setState((prev) => ({ ...prev, items: prev.items.filter((_, i) => i !== index) }))}
                    style={[styles.center, { minHeight: theme.size.touchMin }]}
                  >
                    <Text style={[theme.type.body, { color: theme.colors.link }]}>{t('modules.nhap-hang.items.remove')}</Text>
                  </Pressable>
                </View>
              ) : null}
              {itemRow(index, 'quantity', unit('piece'), 'primary')}
              {itemRow(index, 'unitPrice', unit('cny'), 'primary')}
              {multi && state.allocation === 'weight' ? itemRow(index, 'itemWeight', unit('kg')) : null}
            </View>
          ))}
          <Pressable
            testID="nhap-hang-add-item"
            accessibilityRole="button"
            onPress={() => setState((prev) => ({ ...prev, items: [...prev.items, EMPTY_ITEM] }))}
            style={[styles.row, { minHeight: theme.size.touchMin, gap: theme.space.sm }]}
          >
            <Text style={[theme.type.bodyStrong, { color: theme.colors.primary }]}>+</Text>
            <Text style={[theme.type.compactTitle, { color: theme.colors.link }]}>{t('modules.nhap-hang.items.add')}</Text>
          </Pressable>
          {multi ? (
            <View style={{ paddingVertical: theme.space.sm, gap: theme.space.xs }}>
              <Text style={[theme.type.body, { color: theme.colors.text }]}>{t('modules.nhap-hang.items.allocation')}</Text>
              <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t('modules.nhap-hang.items.allocationCaption')}</Text>
              <SegmentedControl
                testID="nhap-hang-allocation"
                accent="gold"
                accessibilityLabel={t('modules.nhap-hang.items.allocation')}
                values={[t('modules.nhap-hang.items.byValue'), t('modules.nhap-hang.items.byWeight')]}
                selectedIndex={ALLOCATIONS.indexOf(state.allocation)}
                onChange={(event) => {
                  const allocation = ALLOCATIONS[event.nativeEvent.selectedSegmentIndex];
                  if (allocation) setState((prev) => ({ ...prev, allocation }));
                }}
                appearance="light"
                style={{ minHeight: theme.size.touchMin }}
              />
            </View>
          ) : null}
        </GlassCard>
        <GlassCard separated testID="nhap-hang-rate">
          {row('exchangeRate', { caption: t('modules.nhap-hang.fields.exchangeRateCaption'), unit: unit('dong'), emphasis: 'primary' })}
        </GlassCard>
        <GroupLabel>{t('modules.nhap-hang.groups.fees')}</GroupLabel>
        <GlassCard separated testID="nhap-hang-fees">
          {row('buyingFee', { unit: '%' })}
          {row('domesticShipping', { unit: unit('cny') })}
          {row('weight', { unit: unit('kg') })}
          {row('shippingPerKg', { caption: t('modules.nhap-hang.fields.shippingPerKgCaption'), unit: unit('perKg') })}
          {row('other', { caption: t('modules.nhap-hang.fields.otherCaption'), unit: unit('dong') })}
        </GlassCard>
        <GroupLabel>{t('modules.nhap-hang.groups.volume')}</GroupLabel>
        <GlassCard separated testID="nhap-hang-volume">
          {row('length', { unit: unit('cm') })}
          {row('width', { unit: unit('cm') })}
          {row('height', { unit: unit('cm') })}
          {row('divisor', {
            caption:
              result.volumetricWeightKg === null
                ? t('modules.nhap-hang.fields.divisorCaption')
                : t('modules.nhap-hang.costs.volumetricInfo', { weight: formatDecimal(result.volumetricWeightKg) }),
          })}
        </GlassCard>
        <GroupLabel>{t('modules.nhap-hang.groups.costs')}</GroupLabel>
        <Costs result={result} state={state} />
      </ScrollView>
      <Result
        result={result}
        state={state}
        hasResult={hasResult}
        itemName={itemName}
        bottomInset={insets.bottom}
        saved={savedKey === inputsKey}
        onSave={() => setSaving(true)}
        onHandoff={toLaiSan}
      />
      <NameSheet
        testID="save-sheet"
        visible={saving}
        onClose={() => setSaving(false)}
        title={t('record.saveTitle')}
        hint={current ? t('record.overwriteHint', { name: current.name }) : undefined}
        initialName={current?.name ?? ''}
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

/** Bảng chi phí của lô (mockup): từng khoản kèm nguồn tính, rồi tổng lô (AC 1, AC 3). */
function Costs({ result, state }: { result: NhapHangResult; state: NhapHangState }) {
  const theme = useTheme();
  const rate = readField(state.texts, 'exchangeRate') ?? 0;
  const cny = state.items.reduce((sum, item) => sum + (readItemField(item, 'quantity') ?? 0) * (readItemField(item, 'unitPrice') ?? 0), 0);
  const perKg = formatMoney(readField(state.texts, 'shippingPerKg') ?? 0);
  const actual = readField(state.texts, 'weight') ?? 0;
  const lines: { key: string; label: string; caption?: string; amount: number }[] = [
    {
      key: 'goods',
      label: t('modules.nhap-hang.costs.goods'),
      caption: rate > 0 ? t('modules.nhap-hang.costs.goodsCaption', { amount: formatDecimal(cny) }) : undefined,
      amount: result.goods,
    },
    {
      key: 'buying-fee',
      label: t('modules.nhap-hang.costs.buyingFee'),
      caption: t('modules.nhap-hang.costs.buyingFeeCaption', { rate: formatPercent(readField(state.texts, 'buyingFee') ?? 0) }),
      amount: result.buyingFee,
    },
    {
      key: 'domestic',
      label: t('modules.nhap-hang.costs.domestic'),
      caption: t('modules.nhap-hang.costs.domesticCaption', { amount: formatQuantity(readField(state.texts, 'domesticShipping') ?? 0) }),
      amount: result.domesticShipping,
    },
    {
      key: 'international',
      label: t('modules.nhap-hang.costs.international'),
      // Cân quy đổi lớn hơn cân thật thì ghi rõ cước đang tính theo cân quy đổi (AC 3).
      caption: result.usesVolumetric
        ? t('modules.nhap-hang.costs.volumetricCaption', { weight: formatDecimal(result.chargeableWeightKg), price: perKg, actual: formatDecimal(actual) })
        : t('modules.nhap-hang.costs.internationalCaption', { weight: formatDecimal(result.chargeableWeightKg), price: perKg }),
      amount: result.internationalShipping,
    },
  ];
  if (result.otherCosts > 0) lines.push({ key: 'other', label: t('modules.nhap-hang.costs.other'), amount: result.otherCosts });
  return (
    <GlassCard separated testID="nhap-hang-costs">
      {lines.map((line) => (
        <View key={line.key} style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.md, paddingVertical: theme.space.xs }]}>
          <View style={styles.root}>
            <Text style={[theme.type.body, { color: theme.colors.text }]}>{line.label}</Text>
            {line.caption ? (
              <Text testID={`nhap-hang-cost-${line.key}-caption`} style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
                {line.caption}
              </Text>
            ) : null}
          </View>
          <Text testID={`nhap-hang-cost-${line.key}`} style={[theme.type.rowValue, styles.number, { color: theme.colors.text }]}>
            {formatMoney(line.amount)}
          </Text>
        </View>
      ))}
      <View style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.md }]}>
        <Text style={[theme.type.bodyStrong, styles.root, { color: theme.colors.text }]}>{t('modules.nhap-hang.costs.total')}</Text>
        <Text testID="nhap-hang-cost-total" style={[theme.type.compactTitle, styles.number, { color: theme.colors.text }]}>
          {formatMoney(result.total)}
        </Text>
      </View>
    </GlassCard>
  );
}

type ResultProps = {
  result: NhapHangResult;
  state: NhapHangState;
  hasResult: boolean;
  itemName: (index: number) => string;
  bottomInset: number;
  saved: boolean;
  onSave: () => void;
  onHandoff: (index: number) => void;
};

/** Khối kết quả dính đáy (mockup): giá vốn mỗi sản phẩm là con số lớn nhất (AC 2, AC 4). */
function Result({ result, state, hasResult, itemName, bottomInset, saved, onSave, onHandoff }: ResultProps) {
  const theme = useTheme();
  const muted = { color: theme.colors.onPrimaryMuted };
  const multi = state.items.length > 1;
  const only = result.items[0];
  return (
    <View
      testID="nhap-hang-result"
      accessibilityLiveRegion="polite"
      style={[
        styles.resultPanel,
        {
          backgroundColor: theme.colors.primarySurface,
          borderTopLeftRadius: theme.radius.resultPanelTop,
          borderTopRightRadius: theme.radius.resultPanelTop,
          borderTopWidth: theme.liquidGlass.rimWidth,
          borderLeftWidth: StyleSheet.hairlineWidth,
          borderRightWidth: StyleSheet.hairlineWidth,
          borderTopColor: theme.liquidGlass.rimColor,
          borderLeftColor: theme.liquidGlass.sideRimColor,
          borderRightColor: theme.liquidGlass.sideRimColor,
          paddingHorizontal: theme.space.xl,
          paddingTop: theme.space.lg + 2,
          paddingBottom: Math.max(theme.space.xxl, bottomInset + theme.space.md),
          gap: theme.space.md,
          boxShadow: theme.elevation.raised,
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
      {!hasResult ? (
        <Text testID="nhap-hang-need-inputs" style={[theme.type.bodyStrong, { color: theme.colors.onPrimary }]}>
          {t(multi && !result.allocationReady ? 'modules.nhap-hang.result.needWeights' : 'modules.nhap-hang.result.needInputs')}
        </Text>
      ) : multi ? (
        <>
          <View>
            <Text style={[theme.type.feeLine, muted]}>{t('modules.nhap-hang.result.total')}</Text>
            <Text testID="nhap-hang-total" style={[theme.type.screenTitle, styles.number, { color: theme.colors.onPrimary }]}>
              {formatMoney(result.total)}
            </Text>
          </View>
          <View style={{ gap: theme.space.xxs }}>
            {result.items.map((item, index) => (
              <Pressable
                key={index}
                testID={`nhap-hang-result-item-${index}`}
                accessibilityRole="button"
                accessibilityLabel={t('modules.nhap-hang.result.toLaiSanItem', { name: itemName(index) })}
                disabled={item.unitCost === null}
                onPress={() => onHandoff(index)}
                style={[styles.row, { minHeight: theme.size.touchMin, gap: theme.space.md }]}
              >
                <Text style={[theme.type.body, styles.root, { color: theme.colors.onPrimary }]} numberOfLines={1}>
                  {itemName(index)}
                </Text>
                <Text testID={`nhap-hang-result-item-${index}-cost`} style={[theme.type.bodyStrong, styles.number, { color: theme.colors.gold }]}>
                  {item.unitCost === null ? '' : t('modules.nhap-hang.result.itemCost', { cost: formatMoney(item.unitCost) })}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text style={[theme.type.caption, muted]}>{t('modules.nhap-hang.result.itemHint')}</Text>
          <Button testID="nhap-hang-save" variant="accent" label={t(saved ? 'record.savedLabel' : 'record.save')} onPress={onSave} />
        </>
      ) : only && only.unitCost !== null ? (
        <>
          <View style={[styles.row, styles.baseline, { gap: theme.space.md }]}>
            <View style={styles.root}>
              <Text style={[theme.type.feeLine, muted]}>{t('modules.nhap-hang.result.unitCost')}</Text>
              <Text testID="nhap-hang-unit-cost" style={[theme.type.screenTitle, styles.number, { color: theme.colors.onPrimary }]}>
                {formatMoney(only.unitCost)}
              </Text>
            </View>
            {only.extraPercent !== null ? (
              <View style={styles.end}>
                <Text style={[theme.type.feeLine, muted]}>{t('modules.nhap-hang.result.compare')}</Text>
                <Text testID="nhap-hang-extra-percent" style={[theme.type.compactTitle, styles.number, { color: theme.colors.gold }]}>
                  {`${only.extraPercent > 0 ? '+' : ''}${formatPercent(only.extraPercent / 100)}`}
                </Text>
              </View>
            ) : null}
          </View>
          {only.extraPerUnit !== null ? (
            <Text testID="nhap-hang-explain" style={[theme.type.body, muted]}>
              {t(result.otherCosts > 0 ? 'modules.nhap-hang.result.explainOther' : 'modules.nhap-hang.result.explain', {
                naive: formatMoney(only.naiveUnitCost),
                extra: formatMoney(only.extraPerUnit),
              })}
            </Text>
          ) : null}
          <View style={[styles.row, { gap: theme.space.sm }]}>
            <Button testID="nhap-hang-save" variant="accent" label={t(saved ? 'record.savedLabel' : 'record.save')} onPress={onSave} style={{ width: 96 }} />
            <Button
              testID="nhap-hang-to-lai-san"
              variant="outlineOnPrimary"
              label={t('modules.nhap-hang.result.toLaiSan')}
              onPress={() => onHandoff(0)}
              style={styles.root}
            />
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  center: { justifyContent: 'center' },
  baseline: { alignItems: 'flex-end' },
  end: { alignItems: 'flex-end' },
  number: { fontVariant: ['tabular-nums'] },
  resultPanel: { overflow: 'hidden', position: 'relative' },
  topReflect: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 18,
  },
});
