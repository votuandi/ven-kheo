import { LiquidGlassSegmentedControl as SegmentedControl } from '@/components/liquid-glass-segmented-control';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { GlassCard } from '@/components/glass-card';
import { LiquidGlassSwitch } from '@/components/liquid-glass-switch';
import { MaterialSheet, type MaterialSheetFollowUp } from '@/components/material-sheet';
import { ModuleBackdrop } from '@/components/module-backdrop';
import { ModuleMascotBanner, type MascotMood } from '@/components/module-mascot';
import { MoneyInputRow } from '@/components/money-input-row';
import { NameSheet } from '@/components/name-sheet';
import { useSaveGate } from '@/hooks/use-save-gate';
import { t } from '@/core/i18n';
import { applyItem, describeAmount, lineCostOf, readLibrary, UNITS, upsertLibrary, type LibraryItem, type MaterialLine } from '@/core/materials';
import type { ModuleScreenProps } from '@/core/module-registry';
import { formatMoney, formatPercent, formatSignedMoney } from '@/core/money';
import { usePreference, useRecords, useServices } from '@/core/services';
import { toShareParams } from '@/core/share';
import { fontFamilies, useTheme } from '@/theme';

import type { GiaVonMonResult } from './calc';
import { isSubDishId, repriceDishes, subDishCandidates, subDishItem } from './library';
import { computeGiaVonMon, draftOf, fromRecordInputs, readField, toRecordInputs } from './record';
import { EMPTY_STATE, FIELDS, LIBRARY_KEY, MODULE_ID, type Field, type GiaVonMonState } from './schema';
import { giaVonMonShare } from './share';

/** Dòng đang mở trong tấm nhập: số thứ tự, hoặc `'new'` khi thêm dòng mới. */
type Editing = number | 'new';

/** Mã mới của một nguyên liệu trong kho. */
const newIngredientId = (time: number) => `n-${time.toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

const inputsKeyOf = (state: GiaVonMonState) => JSON.stringify(toRecordInputs(state));

/** Màn Giá vốn món (US-13): nguyên liệu từ kho, hao hụt, bao bì ra giá vốn, tỷ lệ giá vốn và lãi gộp hai kênh. */
export function GiaVonMonScreen({ recordId }: ModuleScreenProps) {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { analytics, records, preferences, now } = useServices();
  const gateSave = useSaveGate();
  const saved = useRecords();
  const library = readLibrary(usePreference(LIBRARY_KEY));
  const [opened] = useState(() => {
    const record = recordId ? records.get(recordId) : undefined;
    return record?.moduleId === MODULE_ID ? { record, state: fromRecordInputs(record.inputs) } : null;
  });
  const [state, setState] = useState<GiaVonMonState>(() => opened?.state ?? EMPTY_STATE);
  const [current, setCurrent] = useState(() => (opened ? { id: opened.record.id, name: opened.record.name } : null));
  const [editing, setEditing] = useState<Editing | null>(null);
  const [updated, setUpdated] = useState<{ name: string; dishes: string[] } | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedKey, setSavedKey] = useState(() => (opened ? inputsKeyOf(opened.state) : null));

  // Tính lại ngay trong lần vẽ khi thêm, sửa, xóa dòng hay đổi một ô.
  const result = computeGiaVonMon(state);
  const hasResult = result.unitCost > 0;
  const hasPrice = (readField(state.texts, 'price') ?? 0) > 0;
  const isLoss = hasResult && hasPrice && (result.grossProfit < 0 || (state.channel && result.grossProfitViaChannel < 0));
  const isProfitable = hasResult && hasPrice && result.grossProfit > 0 && (!state.channel || result.grossProfitViaChannel > 0);
  const mascotMood: MascotMood = isLoss ? 'negative' : isProfitable ? 'positive' : 'default';
  const inputsKey = inputsKeyOf(state);
  // Món đã lưu chọn được làm thành phần, tối đa 2 cấp (AC 6).
  const subDishes = subDishCandidates(saved, current?.id);
  const fixedPackIds = new Set([...subDishes.map((item) => item.id), ...state.lines.map((line) => line.materialId).filter(isSubDishId)]);

  useEffect(() => {
    if (!hasResult) return;
    // Chỉ mã module, không số tiền (quy tắc 6).
    analytics.trackOnce(`calc_completed:${MODULE_ID}`, 'calc_completed', { module: MODULE_ID });
  }, [analytics, hasResult]);

  const setText = (field: Field) => (text: string) => setState((prev) => ({ ...prev, texts: { ...prev.texts, [field]: text } }));

  const row = (field: Field, options: { caption?: string; unit?: string; emphasis?: 'primary' } = {}) => (
    <MoneyInputRow
      key={field}
      testID={`gia-von-mon-${field}`}
      label={t(FIELDS[field].label)}
      value={state.texts[field]}
      onChangeText={setText(field)}
      kind={FIELDS[field].kind}
      placeholder={t('modules.gia-von-mon.fields.placeholder')}
      {...options}
    />
  );

  const putLine = (lines: readonly MaterialLine[], line: MaterialLine) =>
    editing === 'new' || editing === null ? [...lines, line] : lines.map((old, i) => (i === editing ? line : old));

  const finishLine = (line: MaterialLine) => {
    // Món làm thành phần lấy giá vốn từ món đã lưu, không ghi vào kho nguyên liệu.
    if (isSubDishId(line.materialId)) {
      setState((prev) => ({ ...prev, lines: putLine(prev.lines, line) }));
      setEditing(null);
      return;
    }
    const update = upsertLibrary(library, line, newIngredientId(now()));
    preferences.set(LIBRARY_KEY, update.items);
    const { changed } = update;
    const lines = putLine(state.lines, update.line);
    const next = { ...state, lines: changed ? lines.map((other) => (other.materialId === changed.id ? applyItem(other, changed) : other)) : lines };
    setState(next);
    if (!changed) {
      setEditing(null);
      return;
    }
    // Đổi giá một nguyên liệu trong kho: mọi món đã lưu dùng nó tính lại ngay, rồi liệt kê các món đó (AC 4).
    const repriced = repriceDishes(records.list(), [changed]);
    for (const dish of repriced) records.update(dish.id, dish.draft);
    if (current && savedKey === inputsKey && repriced.some((dish) => dish.id === current.id)) setSavedKey(inputsKeyOf(next));
    if (repriced.length > 0) setUpdated({ name: changed.name, dishes: repriced.map((dish) => dish.name) });
    else setEditing(null);
  };

  const closeSheet = () => {
    setUpdated(null);
    setEditing(null);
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
    // Món đang là thành phần của món khác: các món đó tính lại theo giá vốn mới (AC 6).
    if (mode === 'overwrite') {
      for (const dish of repriceDishes(records.list(), [subDishItem(record.id, record.name, state)])) records.update(dish.id, dish.draft);
    }
    analytics.track('record_saved', { module: MODULE_ID });
    setCurrent({ id: record.id, name: record.name });
    setSavedKey(inputsKey);
    setSaving(false);
  };

  const followUp: MaterialSheetFollowUp | null = updated
    ? { title: t('modules.gia-von-mon.sheet.updatedTitle'), content: <UpdatedDishes name={updated.name} dishes={updated.dishes} onDone={closeSheet} /> }
    : null;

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
          motion="tally"
          mood={mascotMood}
          title={t('modules.gia-von-mon.title')}
          subtitle={t('modules.gia-von-mon.summary')}
        />
        <GlassCard separated testID="gia-von-mon-ingredients">
          <View style={[styles.row, { paddingTop: theme.space.md, paddingBottom: theme.space.sm - 2 }]}>
            <Text accessibilityRole="header" style={[theme.type.groupLabel, styles.root, { color: theme.colors.textSecondary }]}>
              {t('modules.gia-von-mon.ingredients.label')}
            </Text>
            <Text testID="gia-von-mon-ingredient-total" style={[theme.type.rowValue, { color: theme.colors.text }]}>
              {formatMoney(result.ingredientTotal)}
            </Text>
          </View>
          {state.lines.length === 0 ? (
            <Text style={[theme.type.body, { color: theme.colors.textSecondary, paddingVertical: theme.space.md }]}>{t('modules.gia-von-mon.ingredients.empty')}</Text>
          ) : null}
          {state.lines.map((line, index) => (
            <Pressable
              key={`${line.materialId}-${index}`}
              testID={`gia-von-mon-line-${index}`}
              accessibilityRole="button"
              onPress={() => setEditing(index)}
              style={[styles.row, { minHeight: theme.size.touchMin, gap: theme.space.md, paddingVertical: theme.space.xs }]}
            >
              <View style={styles.root}>
                <Text style={[theme.type.body, { color: theme.colors.text }]}>{line.name}</Text>
                <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
                  {t(isSubDishId(line.materialId) ? 'modules.gia-von-mon.ingredients.subCaption' : 'modules.gia-von-mon.ingredients.caption', {
                    used: describeAmount(line.used, line.usedUnit),
                    pack: describeAmount(line.packSize, line.packUnit),
                    price: formatMoney(line.packPrice),
                  })}
                </Text>
              </View>
              <Text testID={`gia-von-mon-line-${index}-cost`} style={[theme.type.body, styles.number, { color: theme.colors.text }]}>
                {formatMoney(lineCostOf(line))}
              </Text>
            </Pressable>
          ))}
          <Pressable
            testID="gia-von-mon-add-ingredient"
            accessibilityRole="button"
            onPress={() => setEditing('new')}
            style={[styles.row, { minHeight: theme.size.touchMin, gap: theme.space.sm }]}
          >
            <Text style={[theme.type.bodyStrong, { color: theme.colors.primary }]}>+</Text>
            <Text style={[theme.type.compactTitle, { color: theme.colors.link }]}>{t('modules.gia-von-mon.ingredients.add')}</Text>
          </Pressable>
        </GlassCard>
        <GlassCard separated testID="gia-von-mon-costs">
          {row('waste', { caption: t('modules.gia-von-mon.fields.wasteCaption', { amount: formatMoney(result.waste) }), unit: '%' })}
          {row('packaging', { caption: t('modules.gia-von-mon.fields.packagingCaption') })}
          {row('price', { emphasis: 'primary' })}
        </GlassCard>
        <GlassCard separated testID="gia-von-mon-channel">
          <View style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.md }]}>
            <Text style={[theme.type.body, styles.root, { color: theme.colors.text }]}>{t('modules.gia-von-mon.fields.channel')}</Text>
            <LiquidGlassSwitch
              testID="gia-von-mon-channel-switch"
              accent="gold"
              accessibilityLabel={t('modules.gia-von-mon.fields.channel')}
              value={state.channel}
              onValueChange={(channel) => setState((prev) => ({ ...prev, channel }))}
            />
          </View>
          {state.channel ? row('commission', { unit: '%' }) : null}
          {row('target', { unit: '%' })}
        </GlassCard>
        <GlassCard separated testID="gia-von-mon-yield">
          {row('yieldSize', { caption: t('modules.gia-von-mon.fields.yieldCaption'), unit: describeAmount(null, state.yieldUnit) })}
          <SegmentedControl
            testID="gia-von-mon-yield-unit"
            accent="gold"
            accessibilityLabel={t('modules.gia-von-mon.fields.yieldUnit')}
            values={UNITS.map((unit) => describeAmount(null, unit))}
            selectedIndex={UNITS.indexOf(state.yieldUnit)}
            onChange={(event) => {
              const unit = UNITS[event.nativeEvent.selectedSegmentIndex];
              if (unit) setState((prev) => ({ ...prev, yieldUnit: unit }));
            }}
            appearance="light"
            style={{ minHeight: theme.size.touchMin, marginVertical: theme.space.sm }}
          />
        </GlassCard>
      </ScrollView>
      <Result
        result={result}
        state={state}
        hasResult={hasResult}
        bottomInset={insets.bottom}
        saved={savedKey === inputsKey}
        onSave={() => setSaving(true)}
        // Ảnh dựng từ đúng kết quả đang hiện (US-09).
        onShare={() =>
          router.push({
            pathname: '/share',
            params: toShareParams(giaVonMonShare({ result, commission: state.channel ? (readField(state.texts, 'commission') ?? 0) : null, name: current?.name })),
          })
        }
      />
      <MaterialSheet
        visible={editing !== null}
        copy="modules.gia-von-mon.sheet"
        line={typeof editing === 'number' ? (state.lines[editing] ?? null) : null}
        library={[...library, ...subDishes]}
        fixedPackIds={fixedPackIds}
        describeItem={(item: LibraryItem) =>
          t(isSubDishId(item.id) ? 'modules.gia-von-mon.sheet.subDish' : 'modules.gia-von-mon.sheet.libraryItem', {
            pack: describeAmount(item.packSize, item.packUnit),
            price: formatMoney(item.packPrice),
          })
        }
        followUp={followUp}
        onDone={finishLine}
        onDelete={() => {
          setState((prev) => ({ ...prev, lines: prev.lines.filter((_, i) => i !== editing) }));
          setEditing(null);
        }}
        onClose={closeSheet}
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

/** Các món đã lưu vừa tính lại sau khi đổi giá một nguyên liệu trong kho (AC 4). */
function UpdatedDishes({ name, dishes, onDone }: { name: string; dishes: readonly string[]; onDone: () => void }) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.space.md }}>
      <Text testID="gia-von-mon-updated-hint" style={[theme.type.body, { color: theme.colors.textSecondary }]}>
        {t('modules.gia-von-mon.sheet.updatedHint', { name, count: dishes.length })}
      </Text>
      <GlassCard separated testID="gia-von-mon-updated-list">
        {dishes.map((dish, index) => (
          <View key={`${dish}-${index}`} style={[styles.row, { minHeight: theme.size.touchMin }]}>
            <Text style={[theme.type.body, { color: theme.colors.text }]}>{dish}</Text>
          </View>
        ))}
      </GlassCard>
      <Button testID="gia-von-mon-updated-done" label={t('modules.gia-von-mon.sheet.updatedDone')} onPress={onDone} />
    </View>
  );
}

type ResultProps = {
  result: GiaVonMonResult;
  state: GiaVonMonState;
  hasResult: boolean;
  bottomInset: number;
  saved: boolean;
  onSave: () => void;
  onShare: () => void;
};

/** Khối kết quả dính đáy (mockup): giá vốn và tỷ lệ giá vốn, lãi gộp hai kênh, giá bán gợi ý (AC 1 đến AC 3). */
function Result({ result, state, hasResult, bottomInset, saved, onSave, onShare }: ResultProps) {
  const theme = useTheme();
  const muted = { color: theme.colors.onPrimaryMuted };
  const target = readField(state.texts, 'target');
  const hasPrice = (readField(state.texts, 'price') ?? 0) > 0;
  return (
    <View
      testID="gia-von-mon-result"
      accessibilityLiveRegion="polite"
      style={[
        styles.panel,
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
      {hasResult ? (
        <>
          <View style={[styles.row, styles.baseline, { gap: theme.space.md }]}>
            <View style={styles.root}>
              <Text style={[theme.type.feeLine, muted]}>{t('modules.gia-von-mon.result.unitCost')}</Text>
              <Text testID="gia-von-mon-unit-cost" style={[theme.type.screenTitle, styles.number, { color: theme.colors.onPrimary }]}>
                {formatMoney(result.unitCost)}
              </Text>
            </View>
            {result.costRatioPercent !== null ? (
              <View style={styles.end}>
                <Text style={[theme.type.feeLine, muted]}>{t('modules.gia-von-mon.result.costRatio')}</Text>
                <Text testID="gia-von-mon-cost-ratio" style={[theme.type.screenTitle, styles.number, { color: theme.colors.gold }]}>
                  {formatPercent(result.costRatioPercent / 100)}
                </Text>
              </View>
            ) : null}
          </View>
          {hasPrice ? (
            <View style={[styles.row, styles.stretch, { gap: theme.space.sm + 2 }]}>
              <ProfitTile testID="gia-von-mon-in-store" label={t('modules.gia-von-mon.result.inStore')} profit={result.grossProfit} tone="glass" />
              {state.channel ? (
                <ProfitTile
                  testID="gia-von-mon-via-channel"
                  label={t('modules.gia-von-mon.result.channel', { rate: formatPercent(readField(state.texts, 'commission') ?? 0) })}
                  profit={result.grossProfitViaChannel}
                  tone="gold"
                />
              ) : null}
            </View>
          ) : (
            <Text testID="gia-von-mon-need-price" style={[theme.type.body, muted]}>
              {t('modules.gia-von-mon.result.needPrice')}
            </Text>
          )}
          {result.suggestedPrice !== null && target !== null ? (
            <Text testID="gia-von-mon-suggested" style={[theme.type.body, muted]}>
              {t('modules.gia-von-mon.result.suggested', { rate: formatPercent(target), price: formatMoney(result.suggestedPrice) })}
            </Text>
          ) : null}
          <View style={[styles.row, { gap: theme.space.sm }]}>
            <Button testID="gia-von-mon-save" variant="outlineOnPrimary" label={t(saved ? 'record.savedLabel' : 'record.save')} onPress={onSave} style={{ width: 96 }} />
            <Button testID="gia-von-mon-share" variant="outlineOnPrimary" label={t('share.open')} onPress={onShare} style={{ width: 96 }} />
          </View>
        </>
      ) : (
        <Text testID="gia-von-mon-need-inputs" style={[theme.type.bodyStrong, { color: theme.colors.onPrimary }]}>
          {t('modules.gia-von-mon.result.needInputs')}
        </Text>
      )}
    </View>
  );
}

type ProfitTileProps = { label: string; profit: number; tone: 'glass' | 'gold'; testID: string };

/** Lãi gộp mỗi phần của một kênh bán. Lỗ ghi dấu trừ, không chỉ đổi màu (design/voice.md). */
function ProfitTile({ label, profit, tone, testID }: ProfitTileProps) {
  const theme = useTheme();
  const gold = tone === 'gold';
  const strong = gold ? theme.colors.text : theme.colors.onPrimary;
  const soft = gold ? theme.colors.goldText : theme.colors.onPrimaryMuted;
  return (
    <View
      testID={testID}
      style={[
        styles.root,
        styles.tile,
        {
          backgroundColor: gold ? theme.colors.gold : theme.glass.onPrimaryFill,
          borderRadius: theme.radius.card,
          borderWidth: theme.liquidGlass.rimWidth,
          borderTopColor: theme.liquidGlass.rimColor,
          borderLeftColor: theme.liquidGlass.sideRimColor,
          borderRightColor: theme.liquidGlass.sideRimColor,
          borderBottomColor: theme.liquidGlass.bottomRimColor,
          paddingHorizontal: theme.space.cardX,
          paddingVertical: theme.space.md,
          gap: theme.space.xxs,
          boxShadow: theme.liquidGlass.pillShadow,
        },
      ]}
    >
      <LinearGradient
        colors={[...theme.liquidGlass.sheenColors]}
        locations={[0, 0.48, 1]}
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
      <Text style={[theme.type.caption, { color: soft }]}>{label}</Text>
      <Text testID={`${testID}-profit`} style={[theme.type.screenTitleLarge, styles.number, { color: strong }]} adjustsFontSizeToFit numberOfLines={1}>
        {formatSignedMoney(profit)}
      </Text>
      <Text style={[theme.type.caption, { color: soft, fontFamily: fontFamilies[500] }]}>{t(profit < 0 ? 'modules.gia-von-mon.result.grossLoss' : 'modules.gia-von-mon.result.grossProfit')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  panel: { overflow: 'hidden', position: 'relative' },
  tile: { overflow: 'hidden', position: 'relative' },
  topReflect: { position: 'absolute', top: 0, left: 0, right: 0, height: 18 },
  row: { flexDirection: 'row', alignItems: 'center' },
  baseline: { alignItems: 'flex-end' },
  stretch: { alignItems: 'stretch' },
  end: { alignItems: 'flex-end' },
  number: { fontVariant: ['tabular-nums'] },
});
