import { LiquidGlassSegmentedControl as SegmentedControl } from '@/components/liquid-glass-segmented-control';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { GlassCard } from '@/components/glass-card';
import { GroupLabel } from '@/components/group-label';
import { LiquidGlassView } from '@/components/liquid-glass';
import { ModuleBackdrop } from '@/components/module-backdrop';
import { ModuleMascotBanner, type MascotMood } from '@/components/module-mascot';
import { MoneyInputRow } from '@/components/money-input-row';
import { NameSheet } from '@/components/name-sheet';
import { useSaveGate } from '@/hooks/use-save-gate';
import { constructionNormsOf } from '@/core/fee-table';
import { toQuoteLinesParams } from '@/core/handoff';
import { t } from '@/core/i18n';
import type { ModuleScreenProps } from '@/core/module-registry';
import { formatMoney, formatQuantity } from '@/core/money';
import { useFeeState, useServices } from '@/core/services';
import { fontFamilies, useTheme } from '@/theme';

import type { JobResult } from './calc';
import {
  clearSizes,
  computeItem,
  currentItem,
  describeItem,
  draftOf,
  emptyJobTexts,
  estimateQuoteLines,
  fromRecordInputs,
  readField,
  toRecordInputs,
  writeField,
} from './record';
import { JOB_GROUPS, JOB_KINDS, MODULE_ID, type DuToanState, type EstimateItem, type FieldSpec, type JobKind, type JobTexts } from './schema';

/** Mã module Báo giá (US-16): đích của "Chuyển sang báo giá". Chỉ dùng mã, không import module đó. */
const QUOTE_MODULE_ID = 'bao-gia';

/** Màn Dự toán sửa nhà (US-19): chọn loại việc, nhập kích thước, ra vật tư theo đơn vị mua; cộng nhiều việc rồi đưa sang Báo giá. */
export function DuToanScreen({ recordId }: ModuleScreenProps) {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { analytics, records } = useServices();
  const norms = constructionNormsOf(useFeeState().table);
  const gateSave = useSaveGate();
  const [opened] = useState(() => {
    const record = recordId ? records.get(recordId) : undefined;
    return record?.moduleId === MODULE_ID ? { record, state: fromRecordInputs(record.inputs, norms) } : null;
  });
  const [kind, setKind] = useState<JobKind>(() => opened?.state.kind ?? 'floor');
  const [texts, setTexts] = useState<JobTexts>(() => opened?.state.texts ?? emptyJobTexts(norms));
  const [items, setItems] = useState<readonly EstimateItem[]>(() => opened?.state.items ?? []);
  const [current, setCurrent] = useState(() => (opened ? { id: opened.record.id, name: opened.record.name } : null));
  const [saving, setSaving] = useState(false);

  const state: DuToanState = { kind, texts, items };
  const outcome = computeItem(currentItem(state));
  const inputsKey = JSON.stringify(toRecordInputs(state));
  const [savedKey, setSavedKey] = useState(() => (opened ? JSON.stringify(toRecordInputs(opened.state)) : null));
  const ready = outcome.ready && !outcome.openingsInvalid;

  useEffect(() => {
    if (!ready) return;
    // Chỉ mã module, không số đo hay số tiền (quy tắc 6).
    analytics.trackOnce(`calc_completed:${MODULE_ID}`, 'calc_completed', { module: MODULE_ID });
  }, [analytics, ready]);

  const setField = (key: string, text: string) => setTexts((prev) => ({ ...prev, [kind]: { ...prev[kind], [key]: text } }));

  const row = (spec: FieldSpec) => {
    const value = texts[kind][spec.key] ?? '';
    const input = (
      <MoneyInputRow
        key={spec.key}
        testID={`du-toan-${spec.key}`}
        label={t(spec.label)}
        value={value}
        onChangeText={(text) => setField(spec.key, text)}
        kind={spec.kind}
        unit={spec.unit ? t(spec.unit) : undefined}
        caption={spec.norm ? normCaption(spec, value) : undefined}
        placeholder={t('modules.du-toan.fields.placeholder')}
      />
    );
    if (!spec.norm) return input;
    const fallback = writeField(spec, norms[spec.norm]);
    const edited = readField(spec, value) !== norms[spec.norm];
    return (
      <View key={spec.key} testID={`du-toan-norm-${spec.key}`}>
        {input}
        {edited ? (
          <Pressable
            testID={`du-toan-restore-${spec.key}`}
            accessibilityRole="button"
            accessibilityLabel={t('modules.du-toan.norm.restoreLabel', { name: t(spec.label), value: withUnit(spec, fallback) })}
            onPress={() => setField(spec.key, fallback)}
            hitSlop={theme.space.xs}
            style={[styles.restore, { minHeight: theme.size.touchMin, marginTop: -theme.space.xs }]}
          >
            <Text style={[theme.type.compactTitle, { color: theme.colors.link }]}>{t('modules.du-toan.norm.restore')}</Text>
          </Pressable>
        ) : null}
      </View>
    );
  };

  /** Dòng phụ của ô định mức: mặc định thì nói rõ là định mức sửa được; đã sửa thì hiện giá trị mặc định (AC 4). */
  const normCaption = (spec: FieldSpec, value: string) => {
    if (!spec.norm) return undefined;
    const fallback = norms[spec.norm];
    return readField(spec, value) === fallback
      ? t('modules.du-toan.norm.default')
      : t('modules.du-toan.norm.edited', { value: withUnit(spec, writeField(spec, fallback)) });
  };

  const add = () => {
    setItems((prev) => [...prev, currentItem(state)]);
    setTexts((prev) => ({ ...prev, [kind]: clearSizes(kind, prev[kind]) }));
  };
  const remove = (index: number) => setItems((prev) => prev.filter((_, i) => i !== index));

  const lines = estimateQuoteLines(state);
  const toQuote = lines.length > 0 ? () => router.push({ pathname: '/module/[id]', params: { id: QUOTE_MODULE_ID, ...toQuoteLinesParams(lines) } }) : undefined;

  const commit = (name: string, mode: 'new' | 'overwrite') => {
    const draft = draftOf(name, state);
    const saved = (mode === 'overwrite' && current ? records.update(current.id, draft) : undefined) ?? records.create(draft);
    analytics.track('record_saved', { module: MODULE_ID });
    setCurrent({ id: saved.id, name: saved.name });
    setSavedKey(inputsKey);
    setSaving(false);
  };
  const save = (name: string, mode: 'new' | 'overwrite') => {
    if (mode === 'overwrite' && current) {
      commit(name, mode);
      return;
    }
    setSaving(false);
    gateSave(MODULE_ID, () => commit(name, 'new'));
  };

  const [sizeGroup, ...materialGroups] = JOB_GROUPS[kind];
  const estimate = items.map((item) => ({ item, outcome: computeItem(item) }));
  const estimateTotal = estimate.reduce((sum, entry) => sum + entry.outcome.cost, 0);
  const mascotMood: MascotMood = ready || estimate.length > 0 ? 'positive' : 'default';

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.grow, { backgroundColor: theme.colors.freshEnd }]}>
      <ModuleBackdrop variant="canvas" />
      <ScrollView
        style={styles.grow}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingHorizontal: theme.space.screenX, paddingTop: theme.space.xs, paddingBottom: theme.space.xl, gap: theme.space.sm }}
      >
        <ModuleMascotBanner
          mascot="sau"
          motion="calc"
          mood={mascotMood}
          title={t('modules.du-toan.title')}
          subtitle={t('modules.du-toan.summary')}
        />
        <LiquidGlassView variant="pill" contentStyle={{ padding: theme.space.xs }}>
          <SegmentedControl
            testID="du-toan-kind"
            accessibilityLabel={t('modules.du-toan.jobPicker')}
            values={JOB_KINDS.map((k) => t(`modules.du-toan.jobs.${k}`))}
            selectedIndex={JOB_KINDS.indexOf(kind)}
            onChange={(event) => {
              const next = JOB_KINDS[event.nativeEvent.selectedSegmentIndex];
              if (next) setKind(next);
            }}
            tintColor={theme.colors.onPrimary}
            appearance="light"
            style={{ minHeight: theme.size.touchMin }}
          />
        </LiquidGlassView>
        {sizeGroup ? (
          <>
            <GroupLabel style={{ marginTop: theme.space.sm }}>{t(sizeGroup.label)}</GroupLabel>
            <GlassCard separated testID="du-toan-size">
              {sizeGroup.fields.map(row)}
              <MeasureRow outcome={outcome} />
            </GlassCard>
          </>
        ) : null}
        {outcome.openingsInvalid ? (
          <LiquidGlassView variant="card" contentStyle={{ backgroundColor: theme.colors.piggyCoralTint, paddingHorizontal: theme.space.cardX, paddingVertical: theme.space.sm + 2 }}>
            <Text testID="du-toan-openings-error" accessibilityRole="alert" style={[theme.type.caption, { color: theme.colors.negative }]}>
              {t('modules.du-toan.openingsTooLarge')}
            </Text>
          </LiquidGlassView>
        ) : null}
        {materialGroups.map((group) => (
          <View key={group.label} style={{ gap: theme.space.sm }}>
            <GroupLabel style={{ marginTop: theme.space.sm }}>{t(group.label)}</GroupLabel>
            <GlassCard separated>{group.fields.map(row)}</GlassCard>
          </View>
        ))}
        {estimate.length > 0 ? (
          <>
            <GroupLabel style={{ marginTop: theme.space.sm }}>{t('modules.du-toan.groups.estimate')}</GroupLabel>
            <GlassCard separated testID="du-toan-estimate">
              {estimate.map(({ item, outcome: itemOutcome }, index) => {
                const { title, detail, quantity } = describeItem(item, itemOutcome);
                return (
                  <View key={index} testID={`du-toan-item-${index}`} style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.md, paddingVertical: theme.space.xs }]}>
                    <View style={styles.grow}>
                      <Text style={[theme.type.body, { color: theme.colors.text }]}>{title}</Text>
                      <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{detail}</Text>
                    </View>
                    <Text style={[theme.type.rowValue, styles.number, { color: theme.colors.text }]}>{quantity}</Text>
                    <Pressable
                      testID={`du-toan-item-${index}-remove`}
                      accessibilityRole="button"
                      accessibilityLabel={t('modules.du-toan.estimate.remove', { name: title })}
                      onPress={() => remove(index)}
                      style={[styles.center, { minWidth: theme.size.touchMin, minHeight: theme.size.touchMin }]}
                    >
                      <Text style={[theme.type.bodyStrong, { color: theme.colors.textSecondary }]}>×</Text>
                    </Pressable>
                  </View>
                );
              })}
              <View style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.md }]}>
                <Text style={[theme.type.body, styles.grow, { color: theme.colors.textTertiary }]}>{t('modules.du-toan.estimate.total')}</Text>
                <Text testID="du-toan-estimate-total" style={[theme.type.rowValue, styles.number, { color: theme.colors.text }]}>
                  {formatMoney(estimateTotal)}
                </Text>
              </View>
            </GlassCard>
          </>
        ) : null}
      </ScrollView>
      <ResultBlock
        outcome={outcome}
        item={currentItem(state)}
        bottomInset={insets.bottom}
        saved={savedKey === inputsKey}
        onSave={() => setSaving(true)}
        onAdd={ready ? add : undefined}
        onQuote={toQuote}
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

function withUnit(spec: FieldSpec, value: string): string {
  if (!spec.unit) return value;
  const unit = t(spec.unit);
  return unit === '%' ? `${value}%` : `${value} ${unit}`;
}

/** Dòng cuối thẻ kích thước: diện tích (sau khi trừ cửa) hoặc thể tích bê tông. */
function MeasureRow({ outcome }: { outcome: JobResult }) {
  const theme = useTheme();
  let label: string;
  let value: string;
  switch (outcome.kind) {
    case 'floor':
      label = t('modules.du-toan.area');
      value = t('modules.du-toan.areaValue', { area: formatQuantity(outcome.result.area) });
      break;
    case 'wall':
      label = t('modules.du-toan.netArea');
      value = t('modules.du-toan.areaValue', { area: formatQuantity(outcome.result.netArea) });
      break;
    case 'paint':
      label = t('modules.du-toan.netArea');
      value = t('modules.du-toan.areaValue', { area: formatQuantity(outcome.result.paintArea) });
      break;
    case 'concrete':
      label = t('modules.du-toan.volume');
      value = t('modules.du-toan.volumeValue', { volume: formatQuantity(outcome.result.volume) });
      break;
  }
  return (
    <View style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.md }]}>
      <Text style={[theme.type.body, styles.grow, { color: theme.colors.text }]}>{label}</Text>
      <Text testID="du-toan-measure" style={[theme.type.rowValue, styles.number, { color: theme.colors.text }]}>
        {value}
      </Text>
    </View>
  );
}

type ResultProps = {
  outcome: JobResult;
  item: EstimateItem;
  bottomInset: number;
  saved: boolean;
  onSave: () => void;
  /** Bỏ trống khi việc đang nhập chưa ra số. */
  onAdd?: () => void;
  /** Bỏ trống khi chưa có hạng mục nào để chuyển. */
  onQuote?: () => void;
};

/** Số lớn, dòng phụ và tiền của việc đang nhập (mockup: "15 hộp", "59 viên, đã làm tròn lên. Dư 1 viên."). */
function headline(outcome: JobResult, item: EstimateItem): { big: string; hint: string; costLabel: string } {
  const q = formatQuantity;
  switch (outcome.kind) {
    case 'floor':
    case 'wall': {
      const { boxes, tiles, spare } = outcome.result;
      return {
        big: t('modules.du-toan.result.boxes', { boxes }),
        hint: spare > 0 ? t('modules.du-toan.result.tilesHint', { tiles, spare }) : t('modules.du-toan.result.tilesHintExact', { tiles }),
        costLabel: t('modules.du-toan.result.costTiles'),
      };
    }
    case 'paint': {
      const { litres, cans, paintArea } = outcome.result;
      return {
        big: t('modules.du-toan.result.litres', { litres: q(litres) }),
        hint: t('modules.du-toan.result.cans', { cans, perCan: q(item.values.litresPerCan ?? 0), area: q(paintArea), coats: q(item.values.coats ?? 0) }),
        costLabel: t('modules.du-toan.result.costPaint'),
      };
    }
    case 'concrete': {
      const { cementBags, sandM3, stoneM3, volume } = outcome.result;
      return {
        big: t('modules.du-toan.result.bags', { bags: cementBags }),
        hint: t('modules.du-toan.result.concreteHint', { sand: q(sandM3), stone: q(stoneM3), volume: q(volume) }),
        costLabel: t('modules.du-toan.result.costConcrete'),
      };
    }
  }
}

/** Khối kết quả dính đáy (mockup): số cần mua theo đơn vị bán, tiền vật tư, thêm vào dự toán và chuyển sang báo giá. */
function ResultBlock({ outcome, item, bottomInset, saved, onSave, onAdd, onQuote }: ResultProps) {
  const theme = useTheme();
  const muted = { color: theme.colors.onPrimaryMuted };
  const ready = outcome.ready && !outcome.openingsInvalid;
  const shown = ready ? headline(outcome, item) : null;
  return (
    <View
      testID="du-toan-result"
      accessibilityLiveRegion="polite"
      style={{
        backgroundColor: theme.colors.primarySurface,
        borderTopLeftRadius: theme.radius.resultPanelTop,
        borderTopRightRadius: theme.radius.resultPanelTop,
        borderTopWidth: theme.liquidGlass.rimWidth,
        borderLeftWidth: theme.liquidGlass.rimWidth,
        borderRightWidth: theme.liquidGlass.rimWidth,
        borderTopColor: theme.liquidGlass.pillSelectedTopBorder,
        borderLeftColor: theme.liquidGlass.pillSelectedBorder,
        borderRightColor: theme.liquidGlass.pillSelectedBorder,
        paddingHorizontal: theme.space.xl,
        paddingTop: theme.space.lg + 2,
        paddingBottom: Math.max(theme.space.xxl, bottomInset + theme.space.md),
        gap: theme.space.md,
        boxShadow: theme.liquidGlass.heroShadow,
      }}
    >
      {shown ? (
        <View style={[styles.row, styles.bottom, { gap: theme.space.sm }]}>
          <View style={styles.grow}>
            <Text style={[theme.type.resultLabel, muted]}>{t('modules.du-toan.result.need')}</Text>
            <Text testID="du-toan-big" style={[theme.type.display, styles.number, { color: theme.colors.onPrimary }]} adjustsFontSizeToFit numberOfLines={1}>
              {shown.big}
            </Text>
            <Text testID="du-toan-hint" style={[theme.type.caption, muted]}>
              {shown.hint}
            </Text>
          </View>
          {outcome.cost > 0 ? (
            <View style={[styles.end, { paddingBottom: theme.space.xxs }]}>
              <Text style={[theme.type.caption, muted]}>{shown.costLabel}</Text>
              <Text testID="du-toan-cost" style={[theme.type.rowValue, styles.number, { fontFamily: fontFamilies[700], color: theme.colors.onPrimaryHighlight }]}>
                {formatMoney(outcome.cost)}
              </Text>
            </View>
          ) : null}
        </View>
      ) : (
        <Text testID="du-toan-need-inputs" style={[theme.type.bodyStrong, { color: theme.colors.onPrimary }]}>
          {t(outcome.openingsInvalid ? 'modules.du-toan.openingsTooLarge' : 'modules.du-toan.result.needInputs')}
        </Text>
      )}
      <View style={[styles.row, { gap: theme.space.sm }]}>
        <Button testID="du-toan-save" variant="outlineOnPrimary" label={t(saved ? 'record.savedLabel' : 'record.save')} onPress={onSave} style={{ width: 96 }} />
        {onAdd ? <Button testID="du-toan-add" variant="outlineOnPrimary" label={t('modules.du-toan.add')} onPress={onAdd} style={styles.grow} /> : null}
      </View>
      {onQuote ? <Button testID="du-toan-to-quote" variant="accent" label={t('modules.du-toan.toQuote')} onPress={onQuote} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  bottom: { alignItems: 'flex-end' },
  end: { alignItems: 'flex-end' },
  center: { alignItems: 'center', justifyContent: 'center' },
  restore: { alignSelf: 'flex-end', justifyContent: 'center' },
  number: { fontVariant: ['tabular-nums'] },
});
