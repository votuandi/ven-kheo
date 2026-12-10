import { SegmentedControl } from '@expo/ui/community/segmented-control';
import { useEffect, useState } from 'react';
import { Keyboard, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';

import { Button } from '@/components/button';
import { GlassCard } from '@/components/glass-card';
import { GroupLabel } from '@/components/group-label';
import { MoneyInputRow } from '@/components/money-input-row';
import { Sheet } from '@/components/sheet';
import { t } from '@/core/i18n';
import { formatMoney, formatMoneyInput, formatQuantity, parseDecimalInput, parseMoney, QUANTITY_INPUT } from '@/core/money';
import { useTheme } from '@/theme';

import { calcMaterialLine, compatibleUnits, UNITS, type Unit } from './calc';
import { describeAmount } from './labels';
import { searchLibrary } from './library';
import type { LibraryItem, MaterialLine } from './schema';

/** Câu hỏi sau khi sửa giá một vật tư trong kho mà sản phẩm đã lưu khác đang dùng (AC 7). */
export type UpdateQuestion = { name: string; count: number };

type Props = {
  visible: boolean;
  /** Dòng đang sửa; `null` khi thêm dòng mới. */
  line: MaterialLine | null;
  library: readonly LibraryItem[];
  question: UpdateQuestion | null;
  onDone: (line: MaterialLine) => void;
  onDelete: () => void;
  onAnswer: (update: boolean) => void;
  onClose: () => void;
};

/** Số vật tư gợi ý từ kho hiện cùng lúc. */
const MAX_SUGGESTIONS = 4;
/** Phần chiều cao màn tấm nhập được chiếm; phần còn lại cuộn. */
const MAX_HEIGHT = 0.72;
/** Phần màn chừa cho tiêu đề tấm và mép trên khi bàn phím đang mở. */
const KEYBOARD_GAP = 140;

/** Chiều cao bàn phím đang mở trên Android; iOS đã có KeyboardAvoidingView của tấm trượt nên luôn 0. */
function useAndroidKeyboardHeight(): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', (event) => setHeight(event.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return height;
}

/** Tấm thêm hoặc sửa một dòng vật tư: tên (chọn từ kho), giá và lượng cả gói, lượng dùng cho một sản phẩm. */
export function MaterialSheet({ visible, line, library, question, onDone, onDelete, onAnswer, onClose }: Props) {
  const title = question ? t('modules.gia-handmade.sheet.updateTitle') : t(line ? 'modules.gia-handmade.sheet.editTitle' : 'modules.gia-handmade.sheet.addTitle');
  return (
    <Sheet testID="material-sheet" visible={visible} onClose={onClose} title={title}>
      {visible && question ? <Question question={question} onAnswer={onAnswer} /> : null}
      {/* Chỉ dựng khi mở để ô nhập lấy lại số của dòng mỗi lần. */}
      {visible && !question ? <MaterialForm line={line} library={library} onDone={onDone} onDelete={onDelete} /> : null}
    </Sheet>
  );
}

type Draft = { materialId: string; name: string; packPrice: string; packSize: string; packUnit: Unit; used: string; usedUnit: Unit };

const EMPTY_DRAFT: Draft = { materialId: '', name: '', packPrice: '', packSize: '', packUnit: 'g', used: '', usedUnit: 'g' };

function draftOf(line: MaterialLine | null): Draft {
  if (!line) return EMPTY_DRAFT;
  return {
    materialId: line.materialId,
    name: line.name,
    packPrice: formatMoneyInput(String(line.packPrice)),
    packSize: formatQuantity(line.packSize),
    packUnit: line.packUnit,
    used: formatQuantity(line.used),
    usedUnit: line.usedUnit,
  };
}

/** Dòng hoàn chỉnh từ các ô; thiếu hoặc sai một ô thì `null`. */
function lineOf(draft: Draft): MaterialLine | null {
  const name = draft.name.trim();
  const packPrice = parseMoney(draft.packPrice);
  const packSize = parseDecimalInput(draft.packSize, QUANTITY_INPUT);
  const used = parseDecimalInput(draft.used, QUANTITY_INPUT);
  if (name === '' || packPrice === null || packSize === null || used === null || packSize <= 0) return null;
  const line = { materialId: draft.materialId, name, packPrice, packSize, packUnit: draft.packUnit, used, usedUnit: draft.usedUnit };
  return calcMaterialLine(line).error === null ? line : null;
}

function MaterialForm({ line, library, onDone, onDelete }: Pick<Props, 'line' | 'library' | 'onDone' | 'onDelete'>) {
  const theme = useTheme();
  const { height } = useWindowDimensions();
  const keyboard = useAndroidKeyboardHeight();
  const [draft, setDraft] = useState(() => draftOf(line));
  const complete = lineOf(draft);
  const cost = complete ? calcMaterialLine(complete).lineCost : null;
  // Chưa chọn vật tư nào trong kho thì gợi ý theo tên đang gõ (AC 6).
  const suggestions = draft.materialId === '' ? searchLibrary(library, draft.name).slice(0, MAX_SUGGESTIONS) : [];
  const usedUnits = compatibleUnits(draft.packUnit);

  const set = (patch: Partial<Draft>) => setDraft((prev) => ({ ...prev, ...patch }));
  const choose = (item: LibraryItem) =>
    setDraft((prev) => ({
      ...prev,
      materialId: item.id,
      name: item.name,
      packPrice: formatMoneyInput(String(item.packPrice)),
      packSize: formatQuantity(item.packSize),
      packUnit: item.packUnit,
      usedUnit: compatibleUnits(item.packUnit).includes(prev.usedUnit) ? prev.usedUnit : item.packUnit,
    }));
  // Đổi đơn vị gói sang loại khác thì đơn vị lượng dùng theo gói: không trộn g với ml trong một dòng (AC 4).
  const setPackUnit = (unit: Unit) =>
    setDraft((prev) => ({ ...prev, packUnit: unit, usedUnit: compatibleUnits(unit).includes(prev.usedUnit) ? prev.usedUnit : unit }));

  return (
    <>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        style={[styles.scroll, { maxHeight: Math.min(height * MAX_HEIGHT, height - keyboard - KEYBOARD_GAP) }]}
        contentContainerStyle={{ gap: theme.space.md }}
      >
      <GlassCard>
        <View style={{ minHeight: theme.size.rowMinHeight, justifyContent: 'center', gap: theme.space.xxs, paddingVertical: theme.space.sm }}>
          <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t('modules.gia-handmade.sheet.name')}</Text>
          <TextInput
            testID="material-sheet-name"
            accessibilityLabel={t('modules.gia-handmade.sheet.name')}
            value={draft.name}
            // Sửa tên thì không còn là vật tư đã chọn trong kho.
            onChangeText={(name) => set({ name, materialId: '' })}
            placeholder={t('modules.gia-handmade.sheet.namePlaceholder')}
            placeholderTextColor={theme.colors.textTertiary}
            selectionColor={theme.colors.primary}
            maxLength={60}
            style={[theme.type.rowTitle, styles.input, { color: theme.colors.text }]}
          />
        </View>
      </GlassCard>
      {suggestions.length > 0 ? (
        <View style={{ gap: theme.space.xs }}>
          <GroupLabel>{t('modules.gia-handmade.sheet.library')}</GroupLabel>
          <GlassCard separated testID="material-sheet-library">
            {suggestions.map((item) => (
              <Pressable
                key={item.id}
                testID={`material-sheet-suggestion-${item.id}`}
                accessibilityRole="button"
                onPress={() => choose(item)}
                style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.md }]}
              >
                <Text style={[theme.type.body, styles.grow, { color: theme.colors.text }]}>{item.name}</Text>
                <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
                  {t('modules.gia-handmade.sheet.libraryItem', { pack: describeAmount(item.packSize, item.packUnit), price: formatMoney(item.packPrice) })}
                </Text>
              </Pressable>
            ))}
          </GlassCard>
        </View>
      ) : null}
      <GlassCard separated>
        <MoneyInputRow
          testID="material-sheet-packPrice"
          label={t('modules.gia-handmade.sheet.packPrice')}
          value={draft.packPrice}
          onChangeText={(packPrice) => set({ packPrice })}
          placeholder={t('modules.gia-handmade.fields.placeholder')}
        />
        <MoneyInputRow
          testID="material-sheet-packSize"
          kind="quantity"
          label={t('modules.gia-handmade.sheet.packSize')}
          value={draft.packSize}
          onChangeText={(packSize) => set({ packSize })}
          unit={unitLabel(draft.packUnit)}
          placeholder={t('modules.gia-handmade.fields.placeholder')}
        />
        <SegmentedControl
          testID="material-sheet-pack-unit"
          accessibilityLabel={t('modules.gia-handmade.sheet.packUnit')}
          values={UNITS.map(unitLabel)}
          selectedIndex={UNITS.indexOf(draft.packUnit)}
          onChange={(event) => {
            const unit = UNITS[event.nativeEvent.selectedSegmentIndex];
            if (unit) setPackUnit(unit);
          }}
          appearance="light"
          style={{ minHeight: theme.size.touchMin, marginVertical: theme.space.sm }}
        />
        <MoneyInputRow
          testID="material-sheet-used"
          kind="quantity"
          label={t('modules.gia-handmade.sheet.used')}
          value={draft.used}
          onChangeText={(used) => set({ used })}
          unit={unitLabel(draft.usedUnit)}
          placeholder={t('modules.gia-handmade.fields.placeholder')}
        />
        {usedUnits.length > 1 ? (
          <SegmentedControl
            testID="material-sheet-used-unit"
            accessibilityLabel={t('modules.gia-handmade.sheet.usedUnit')}
            values={usedUnits.map(unitLabel)}
            selectedIndex={usedUnits.indexOf(draft.usedUnit)}
            onChange={(event) => {
              const unit = usedUnits[event.nativeEvent.selectedSegmentIndex];
              if (unit) set({ usedUnit: unit });
            }}
            appearance="light"
            style={{ minHeight: theme.size.touchMin, marginVertical: theme.space.sm }}
          />
        ) : null}
      </GlassCard>
      <View style={styles.row}>
        <Text style={[theme.type.body, styles.grow, { color: theme.colors.textSecondary }]}>
          {cost === null ? t('modules.gia-handmade.sheet.needInputs') : t('modules.gia-handmade.sheet.cost')}
        </Text>
        {cost !== null ? (
          <Text testID="material-sheet-cost" style={[theme.type.rowValue, { color: theme.colors.text }]}>
            {formatMoney(cost)}
          </Text>
        ) : null}
      </View>
      <Button testID="material-sheet-done" label={t('modules.gia-handmade.sheet.done')} disabled={!complete} onPress={() => complete && onDone(complete)} />
      {line ? <Button testID="material-sheet-delete" variant="outline" label={t('modules.gia-handmade.sheet.delete')} onPress={onDelete} /> : null}
      </ScrollView>
      {/* Tấm trượt là Modal tràn viền: Android không co cửa sổ khi bàn phím mở, nên chừa chỗ để ô nhập không bị che. */}
      <View style={{ height: keyboard }} />
    </>
  );
}

function Question({ question, onAnswer }: { question: UpdateQuestion; onAnswer: (update: boolean) => void }) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.space.md }}>
      <Text testID="material-sheet-question" style={[theme.type.body, { color: theme.colors.textSecondary }]}>
        {t('modules.gia-handmade.sheet.updateHint', { name: question.name, count: question.count })}
      </Text>
      <Button testID="material-sheet-update" label={t('modules.gia-handmade.sheet.update', { count: question.count })} onPress={() => onAnswer(true)} />
      <Button testID="material-sheet-keep" variant="outline" label={t('modules.gia-handmade.sheet.keep')} onPress={() => onAnswer(false)} />
    </View>
  );
}

const unitLabel = (unit: Unit) => describeAmount(null, unit);

const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  row: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
  input: { paddingVertical: 0 },
});
