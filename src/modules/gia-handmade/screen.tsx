import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { GlassCard } from '@/components/glass-card';
import { MaterialSheet } from '@/components/material-sheet';
import { ModuleBackdrop } from '@/components/module-backdrop';
import { ModuleMascotBanner, type MascotMood } from '@/components/module-mascot';
import { MoneyInputRow } from '@/components/money-input-row';
import { NameSheet } from '@/components/name-sheet';
import { useSaveGate } from '@/hooks/use-save-gate';
import { toPriceParams } from '@/core/handoff';
import { t } from '@/core/i18n';
import type { ModuleScreenProps } from '@/core/module-registry';
import { formatDecimal, formatMoney, formatPercent, parseDecimalInput, parseMoneyOrZero } from '@/core/money';
import { usePreference, useServices } from '@/core/services';
import { toShareParams } from '@/core/share';
import { fontFamilies, useTheme } from '@/theme';

import type { GiaHandmadeResult } from './calc';
import { describeAmount } from './labels';
import { applyItem, productsUsing, readLibrary, repricedDraft, upsertLibrary } from './library';
import { computeGiaHandmade, draftOf, fromRecordInputs, lineCostOf, readSettings, rememberField, textsFromSettings, toRecordInputs } from './record';
import { FIELDS, LIBRARY_KEY, MODULE_ID, SETTINGS_KEY, type Field, type LibraryItem, type MaterialLine, type Texts } from './schema';
import { giaHandmadeShare } from './share';

/** Dòng đang mở trong tấm nhập: số thứ tự, hoặc `'new'` khi thêm dòng mới. */
type Editing = number | 'new';

/** Màn Giá handmade (US-07): vật tư, công làm, chi phí chung ra giá vốn, giá sỉ và giá lẻ. */
export function GiaHandmadeScreen({ recordId }: ModuleScreenProps) {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { analytics, records, preferences, now } = useServices();
  const gateSave = useSaveGate();
  const library = readLibrary(usePreference(LIBRARY_KEY));
  // Mở lại bản ghi, hoặc sản phẩm mới với giá công, chi phí chung và hệ số đã nhớ (AC 8).
  const [opened] = useState(() => {
    const record = recordId ? records.get(recordId) : undefined;
    return record?.moduleId === MODULE_ID ? { record, state: fromRecordInputs(record.inputs) } : null;
  });
  const [lines, setLines] = useState<readonly MaterialLine[]>(() => opened?.state.lines ?? []);
  const [texts, setTexts] = useState<Texts>(() => opened?.state.texts ?? textsFromSettings(readSettings(preferences.get(SETTINGS_KEY))));
  const [current, setCurrent] = useState(() => (opened ? { id: opened.record.id, name: opened.record.name } : null));
  const [editing, setEditing] = useState<Editing | null>(null);
  const [question, setQuestion] = useState<{ item: LibraryItem; ids: string[] } | null>(null);
  const [saving, setSaving] = useState(false);

  // Tính lại ngay trong lần vẽ khi thêm, sửa, xóa dòng hay đổi một ô (AC 5).
  const state = { lines, texts };
  const result = computeGiaHandmade(state);
  const hasResult = result.unitCost > 0;
  const inputsKey = JSON.stringify(toRecordInputs(state));
  const [savedKey, setSavedKey] = useState(() => (opened ? JSON.stringify(toRecordInputs(opened.state)) : null));

  useEffect(() => {
    if (!hasResult) return;
    // Chỉ mã module, không số tiền (quy tắc 6).
    analytics.trackOnce(`calc_completed:${MODULE_ID}`, 'calc_completed', { module: MODULE_ID });
  }, [analytics, hasResult]);

  const setText = (field: Field) => (text: string) => {
    const next = { ...texts, [field]: text };
    setTexts(next);
    // Giá công, chi phí chung và hệ số nhớ cho sản phẩm sau (AC 8).
    const remembered = rememberField(readSettings(preferences.get(SETTINGS_KEY)), next, field);
    if (remembered) preferences.set(SETTINGS_KEY, remembered);
  };

  const row = (field: Field, caption?: string, unit?: string) => (
    <MoneyInputRow
      key={field}
      testID={`gia-handmade-${field}`}
      label={t(FIELDS[field].label)}
      value={texts[field]}
      onChangeText={setText(field)}
      kind={FIELDS[field].kind}
      caption={caption}
      unit={unit}
      placeholder={t('modules.gia-handmade.fields.placeholder')}
    />
  );

  const finishLine = (line: MaterialLine) => {
    // Vật tư đã nhập vào kho dùng chung; sửa giá một vật tư trong kho thì hỏi về sản phẩm đã lưu (AC 7).
    const update = upsertLibrary(library, line, `m-${now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`);
    preferences.set(LIBRARY_KEY, update.items);
    const { changed } = update;
    setLines((prev) => {
      const next = editing === 'new' || editing === null ? [...prev, update.line] : prev.map((old, i) => (i === editing ? update.line : old));
      return changed ? next.map((other) => (other.materialId === changed.id ? applyItem(other, changed) : other)) : next;
    });
    const affected = changed ? productsUsing(records.list(), changed, current?.id) : [];
    if (changed && affected.length > 0) setQuestion({ item: changed, ids: affected.map((record) => record.id) });
    else setEditing(null);
  };

  const answer = (update: boolean) => {
    if (update && question) {
      for (const id of question.ids) {
        const record = records.get(id);
        if (record) records.update(id, repricedDraft(record, question.item));
      }
    }
    setQuestion(null);
    setEditing(null);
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
    const draft = draftOf(name, state);
    const saved = (mode === 'overwrite' && current ? records.update(current.id, draft) : undefined) ?? records.create(draft);
    analytics.track('record_saved', { module: MODULE_ID });
    setCurrent({ id: saved.id, name: saved.name });
    setSavedKey(inputsKey);
    setSaving(false);
  };

  const minutes = texts.laborMinutes === '' ? '0' : texts.laborMinutes;
  const mascotMood: MascotMood = !hasResult
    ? 'default'
    : result.retailProfit < 0
      ? 'negative'
      : result.retailProfit > 0
        ? 'positive'
        : 'default';

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.root, { backgroundColor: theme.colors.piggyStart }]}>
      <ModuleBackdrop variant="warm" />
      <ScrollView
        style={styles.root}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingHorizontal: theme.space.screenX, paddingTop: theme.space.xs, paddingBottom: theme.space.xl, gap: theme.space.md }}
      >
        <ModuleMascotBanner
          mascot="both"
          motion="wave"
          mood={mascotMood}
          title={t('modules.gia-handmade.title')}
          subtitle={t('modules.gia-handmade.summary')}
        />
        <GlassCard separated testID="gia-handmade-materials">
          <View style={[styles.row, { paddingTop: theme.space.md, paddingBottom: theme.space.sm - 2 }]}>
            <Text accessibilityRole="header" style={[theme.type.groupLabel, styles.root, { color: theme.colors.textSecondary }]}>
              {t('modules.gia-handmade.materials.label')}
            </Text>
            <Text testID="gia-handmade-material-total" style={[theme.type.rowValue, { color: theme.colors.text }]}>
              {formatMoney(result.materialTotal)}
            </Text>
          </View>
          {lines.length === 0 ? (
            <Text style={[theme.type.body, { color: theme.colors.textSecondary, paddingVertical: theme.space.md }]}>{t('modules.gia-handmade.materials.empty')}</Text>
          ) : null}
          {lines.map((line, index) => (
            <Pressable
              key={`${line.materialId}-${index}`}
              testID={`gia-handmade-line-${index}`}
              accessibilityRole="button"
              onPress={() => setEditing(index)}
              style={[styles.row, { minHeight: theme.size.touchMin, gap: theme.space.md, paddingVertical: theme.space.xs }]}
            >
              <View style={styles.root}>
                <Text style={[theme.type.body, { color: theme.colors.text }]}>{line.name}</Text>
                <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
                  {t('modules.gia-handmade.materials.caption', {
                    used: describeAmount(line.used, line.usedUnit),
                    pack: describeAmount(line.packSize, line.packUnit),
                    price: formatMoney(line.packPrice),
                  })}
                </Text>
              </View>
              <Text testID={`gia-handmade-line-${index}-cost`} style={[theme.type.body, styles.number, { color: theme.colors.text }]}>
                {formatMoney(lineCostOf(line))}
              </Text>
            </Pressable>
          ))}
          <Pressable
            testID="gia-handmade-add-material"
            accessibilityRole="button"
            onPress={() => setEditing('new')}
            style={[styles.row, { minHeight: theme.size.touchMin, gap: theme.space.sm }]}
          >
            <Text style={[theme.type.bodyStrong, { color: theme.colors.primary }]}>+</Text>
            <Text style={[theme.type.compactTitle, { color: theme.colors.link }]}>{t('modules.gia-handmade.materials.add')}</Text>
          </Pressable>
        </GlassCard>
        <GlassCard separated testID="gia-handmade-labor">
          {row('laborMinutes')}
          {row('laborRate')}
          <SumRow
            testID="gia-handmade-labor-amount"
            label={t('modules.gia-handmade.labor.label')}
            caption={t('modules.gia-handmade.labor.caption', { minutes, rate: formatMoney(parseMoneyOrZero(texts.laborRate)) })}
            value={formatMoney(result.labor)}
          />
          {row('overhead', t('modules.gia-handmade.overhead.caption', { amount: formatMoney(result.overhead) }), '%')}
        </GlassCard>
        <GlassCard separated testID="gia-handmade-factors">
          {row('wholesaleFactor')}
          {row('retailFactor', t('modules.gia-handmade.factors.hint'))}
        </GlassCard>
      </ScrollView>
      <Prices
        result={result}
        hasResult={hasResult}
        texts={texts}
        bottomInset={insets.bottom}
        saved={savedKey === inputsKey}
        onSave={() => setSaving(true)}
        // Ảnh dựng từ đúng kết quả đang hiện (US-09, AC 1, AC 3).
        onShare={() =>
          router.push({
            pathname: '/share',
            params: toShareParams(
              giaHandmadeShare({
                result,
                wholesaleFactor: formatDecimal(parseDecimalInput(texts.wholesaleFactor) ?? 0),
                retailFactor: formatDecimal(parseDecimalInput(texts.retailFactor) ?? 0),
                name: current?.name,
              }),
            ),
          })
        }
        // Mở Lãi sàn với giá vốn và giá lẻ, qua tham số điều hướng (AC 9).
        onLaiSan={() =>
          router.push({
            pathname: '/module/[id]',
            params: { id: 'lai-san', ...toPriceParams({ price: result.retailPrice, cost: result.unitCost, name: current?.name }) },
          })
        }
      />
      <MaterialSheet
        visible={editing !== null}
        line={typeof editing === 'number' ? (lines[editing] ?? null) : null}
        library={library}
        copy="modules.gia-handmade.sheet"
        followUp={
          question
            ? {
                title: t('modules.gia-handmade.sheet.updateTitle'),
                content: <UpdateQuestion name={question.item.name} count={question.ids.length} onAnswer={answer} />,
              }
            : null
        }
        onDone={finishLine}
        onDelete={() => {
          setLines((prev) => prev.filter((_, i) => i !== editing));
          setEditing(null);
        }}
        onClose={() => (question ? answer(false) : setEditing(null))}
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

/** Câu hỏi sau khi sửa giá một vật tư trong kho mà sản phẩm đã lưu khác đang dùng (AC 7). */
function UpdateQuestion({ name, count, onAnswer }: { name: string; count: number; onAnswer: (update: boolean) => void }) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.space.md }}>
      <Text testID="material-sheet-question" style={[theme.type.body, { color: theme.colors.textSecondary }]}>
        {t('modules.gia-handmade.sheet.updateHint', { name, count })}
      </Text>
      <Button testID="material-sheet-update" label={t('modules.gia-handmade.sheet.update', { count })} onPress={() => onAnswer(true)} />
      <Button testID="material-sheet-keep" variant="outline" label={t('modules.gia-handmade.sheet.keep')} onPress={() => onAnswer(false)} />
    </View>
  );
}

/** Dòng tổng của một nhóm: nhãn, chú thích và số tiền (mockup: Công làm, Chi phí chung). */
function SumRow({ label, caption, value, testID }: { label: string; caption: string; value: string; testID: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.md }]}>
      <View style={styles.root}>
        <Text style={[theme.type.body, { fontFamily: fontFamilies[500], color: theme.colors.text }]}>{label}</Text>
        <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{caption}</Text>
      </View>
      <Text testID={testID} style={[theme.type.rowValue, { color: theme.colors.text }]}>
        {value}
      </Text>
    </View>
  );
}

type PricesProps = {
  result: GiaHandmadeResult;
  hasResult: boolean;
  texts: Texts;
  bottomInset: number;
  saved: boolean;
  onSave: () => void;
  onShare: () => void;
  onLaiSan: () => void;
};

/** Khối kết quả dính đáy (mockup): giá vốn, rồi giá sỉ và giá lẻ cạnh nhau kèm lãi (AC 1, AC 2). */
function Prices({ result, hasResult, texts, bottomInset, saved, onSave, onShare, onLaiSan }: PricesProps) {
  const theme = useTheme();
  const muted = { color: theme.colors.onPrimaryMuted };
  const factor = (text: string) => formatDecimal(parseDecimalInput(text) ?? 0);
  return (
    <View
      testID="gia-handmade-result"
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
      {hasResult ? (
        <>
          <View style={[styles.row, styles.baseline]}>
            <Text style={[theme.type.feeLine, styles.root, muted]}>{t('modules.gia-handmade.result.unitCost')}</Text>
            <Text testID="gia-handmade-unit-cost" style={[theme.type.screenTitle, styles.number, { color: theme.colors.onPrimary }]}>
              {formatMoney(result.unitCost)}
            </Text>
          </View>
          <View style={[styles.row, styles.stretch, { gap: theme.space.sm + 2 }]}>
            <PriceTile
              testID="gia-handmade-wholesale"
              label={t('modules.gia-handmade.result.wholesale', { factor: factor(texts.wholesaleFactor) })}
              price={result.wholesalePrice}
              profit={result.wholesaleProfit}
              margin={result.wholesaleMarginPercent}
              tone="glass"
            />
            <PriceTile
              testID="gia-handmade-retail"
              label={t('modules.gia-handmade.result.retail', { factor: factor(texts.retailFactor) })}
              price={result.retailPrice}
              profit={result.retailProfit}
              margin={result.retailMarginPercent}
              tone="gold"
            />
          </View>
          <View style={[styles.row, { gap: theme.space.sm }]}>
            <Button testID="gia-handmade-save" variant="outlineOnPrimary" label={t(saved ? 'record.savedLabel' : 'record.save')} onPress={onSave} style={{ width: 96 }} />
            <Button testID="gia-handmade-share" variant="outlineOnPrimary" label={t('share.open')} onPress={onShare} style={{ width: 96 }} />
          </View>
          <Button testID="gia-handmade-lai-san" variant="outlineOnPrimary" label={t('modules.gia-handmade.toLaiSan')} onPress={onLaiSan} />
        </>
      ) : (
        <Text testID="gia-handmade-need-inputs" style={[theme.type.bodyStrong, { color: theme.colors.onPrimary }]}>
          {t('modules.gia-handmade.result.needInputs')}
        </Text>
      )}
    </View>
  );
}

type PriceTileProps = { label: string; price: number; profit: number; margin: number | null; tone: 'glass' | 'gold'; testID: string };

function PriceTile({ label, price, profit, margin, tone, testID }: PriceTileProps) {
  const theme = useTheme();
  const gold = tone === 'gold';
  const strong = gold ? theme.colors.text : theme.colors.onPrimary;
  const soft = gold ? theme.colors.goldText : theme.colors.onPrimaryMuted;
  const marginText = margin === null ? '' : formatPercent(margin / 100);
  // Lỗ ghi chữ "Lỗ" và dấu trừ, không chỉ đổi màu (design/voice.md).
  const profitText =
    profit < 0
      ? t('modules.gia-handmade.result.loss', { profit: `−${formatMoney(-profit)}`, margin: marginText.replace('-', '−') })
      : t('modules.gia-handmade.result.profit', { profit: formatMoney(profit), margin: marginText });
  return (
    <View
      testID={testID}
      style={[
        styles.root,
        {
          backgroundColor: gold ? theme.colors.gold : theme.glass.onPrimaryFill,
          borderRadius: theme.radius.card,
          borderWidth: theme.liquidGlass.rimWidth,
          borderTopColor: theme.liquidGlass.rimColor,
          borderLeftColor: theme.glass.onPrimaryBorderColor,
          borderRightColor: theme.glass.onPrimaryBorderColor,
          borderBottomColor: gold ? theme.liquidGlass.bottomRimColor : theme.glass.onPrimaryBorderColor,
          ...(gold ? { boxShadow: theme.liquidGlass.pillShadow } : null),
          paddingHorizontal: theme.space.cardX,
          paddingVertical: theme.space.md,
          gap: theme.space.xxs,
        },
      ]}
    >
      <Text style={[theme.type.caption, { color: soft }]}>{label}</Text>
      <Text testID={`${testID}-price`} style={[theme.type.screenTitleLarge, styles.number, { color: strong }]} adjustsFontSizeToFit numberOfLines={1}>
        {formatMoney(price)}
      </Text>
      <Text testID={`${testID}-profit`} style={[theme.type.caption, { color: soft }]}>
        {profitText}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  baseline: { alignItems: 'baseline' },
  stretch: { alignItems: 'stretch' },
  number: { fontVariant: ['tabular-nums'] },
});
