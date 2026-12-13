import { LiquidGlassSegmentedControl as SegmentedControl } from '@/components/liquid-glass-segmented-control';
import { useEffect, useState, type ReactNode } from 'react';
import { Keyboard, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';

import { Button } from '@/components/button';
import { GlassCard } from '@/components/glass-card';
import { GroupLabel } from '@/components/group-label';
import { MoneyInputRow } from '@/components/money-input-row';
import { Sheet } from '@/components/sheet';
import { t } from '@/core/i18n';
import { calcMaterialLine, compatibleUnits, describeAmount, searchLibrary, UNITS, type LibraryItem, type MaterialLine, type Unit } from '@/core/materials';
import { formatMoney, formatMoneyInput, formatQuantity, parseDecimalInput, parseMoney, QUANTITY_INPUT } from '@/core/money';
import { useTheme } from '@/theme';

/** Nhóm chuỗi của tấm nhập trong tệp ngôn ngữ; mỗi module có cùng các khóa con. */
export type MaterialSheetCopy = 'modules.gia-handmade.sheet' | 'modules.gia-von-mon.sheet';

/** Nội dung thay cho ô nhập sau khi sửa giá một mục trong kho: câu hỏi (US-07) hay danh sách món đã tính lại (US-13). */
export type MaterialSheetFollowUp = { title: string; content: ReactNode };

type Props = {
  visible: boolean;
  copy: MaterialSheetCopy;
  /** Dòng đang sửa; `null` khi thêm dòng mới. */
  line: MaterialLine | null;
  library: readonly LibraryItem[];
  /** Mục trong kho có giá tính từ chỗ khác (món làm thành phần): không sửa giá và gói trong tấm này. */
  fixedPackIds?: ReadonlySet<string>;
  /** Chú thích của một mục gợi ý từ kho; mặc định "Gói 500 g giá 150.000 đ". */
  describeItem?: (item: LibraryItem) => string;
  followUp: MaterialSheetFollowUp | null;
  onDone: (line: MaterialLine) => void;
  onDelete: () => void;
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

/**
 * Tấm thêm hoặc sửa một dòng của kho dùng chung (vật tư US-07, nguyên liệu US-13): tên (chọn từ kho), giá và
 * lượng cả gói, lượng dùng cho một sản phẩm.
 */
export function MaterialSheet({ visible, copy, line, library, fixedPackIds, describeItem, followUp, onDone, onDelete, onClose }: Props) {
  const title = followUp ? followUp.title : t(line ? `${copy}.editTitle` : `${copy}.addTitle`);
  return (
    <Sheet testID="material-sheet" visible={visible} onClose={onClose} title={title}>
      {visible && followUp ? followUp.content : null}
      {/* Chỉ dựng khi mở để ô nhập lấy lại số của dòng mỗi lần. */}
      {visible && !followUp ? (
        <MaterialForm copy={copy} line={line} library={library} fixedPackIds={fixedPackIds} describeItem={describeItem} onDone={onDone} onDelete={onDelete} />
      ) : null}
    </Sheet>
  );
}

type Draft = { materialId: string; name: string; packPrice: string; packSize: string; packUnit: Unit; used: string; usedUnit: Unit };

const EMPTY_ITEM: LibraryItem = { id: '', name: '', packPrice: 0, packSize: 0, packUnit: 'g' };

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

type FormProps = Pick<Props, 'copy' | 'line' | 'library' | 'fixedPackIds' | 'describeItem' | 'onDone' | 'onDelete'>;

function MaterialForm({ copy, line, library, fixedPackIds, describeItem, onDone, onDelete }: FormProps) {
  const theme = useTheme();
  const { height } = useWindowDimensions();
  const keyboard = useAndroidKeyboardHeight();
  const [draft, setDraft] = useState(() => draftOf(line));
  const complete = lineOf(draft);
  const cost = complete ? calcMaterialLine(complete).lineCost : null;
  // Chưa chọn vật tư nào trong kho thì gợi ý theo tên đang gõ (AC 6).
  const suggestions = draft.materialId === '' ? searchLibrary(library, draft.name).slice(0, MAX_SUGGESTIONS) : [];
  const usedUnits = compatibleUnits(draft.packUnit);
  const fixed = fixedPackIds?.has(draft.materialId) ?? false;
  const caption = (item: LibraryItem) =>
    describeItem ? describeItem(item) : t(`${copy}.libraryItem`, { pack: describeAmount(item.packSize, item.packUnit), price: formatMoney(item.packPrice) });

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
          <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t(`${copy}.name`)}</Text>
          <TextInput
            testID="material-sheet-name"
            accessibilityLabel={t(`${copy}.name`)}
            value={draft.name}
            // Sửa tên thì không còn là vật tư đã chọn trong kho.
            onChangeText={(name) => set({ name, materialId: '' })}
            placeholder={t(`${copy}.namePlaceholder`)}
            placeholderTextColor={theme.colors.textTertiary}
            selectionColor={theme.colors.primary}
            maxLength={60}
            style={[theme.type.rowTitle, styles.input, { color: theme.colors.text }]}
          />
        </View>
      </GlassCard>
      {suggestions.length > 0 ? (
        <View style={{ gap: theme.space.xs }}>
          <GroupLabel>{t(`${copy}.library`)}</GroupLabel>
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
                  {caption(item)}
                </Text>
              </Pressable>
            ))}
          </GlassCard>
        </View>
      ) : null}
      <GlassCard separated>
        {fixed ? (
          <View testID="material-sheet-fixed-pack" style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.md }]}>
            <Text style={[theme.type.body, styles.grow, { color: theme.colors.textSecondary }]}>{caption({
                ...EMPTY_ITEM,
                name: draft.name,
                packPrice: parseMoney(draft.packPrice) ?? 0,
                packSize: parseDecimalInput(draft.packSize, QUANTITY_INPUT) ?? 0,
                packUnit: draft.packUnit,
              })}</Text>
          </View>
        ) : (
          <>
        <MoneyInputRow
          testID="material-sheet-packPrice"
          label={t(`${copy}.packPrice`)}
          value={draft.packPrice}
          onChangeText={(packPrice) => set({ packPrice })}
          placeholder={t(`${copy}.placeholder`)}
        />
        <MoneyInputRow
          testID="material-sheet-packSize"
          kind="quantity"
          label={t(`${copy}.packSize`)}
          value={draft.packSize}
          onChangeText={(packSize) => set({ packSize })}
          unit={unitLabel(draft.packUnit)}
          placeholder={t(`${copy}.placeholder`)}
        />
        <SegmentedControl
          testID="material-sheet-pack-unit"
          accessibilityLabel={t(`${copy}.packUnit`)}
          values={UNITS.map(unitLabel)}
          selectedIndex={UNITS.indexOf(draft.packUnit)}
          onChange={(event) => {
            const unit = UNITS[event.nativeEvent.selectedSegmentIndex];
            if (unit) setPackUnit(unit);
          }}
          appearance="light"
          style={{ minHeight: theme.size.touchMin, marginVertical: theme.space.sm }}
        />
          </>
        )}
        <MoneyInputRow
          testID="material-sheet-used"
          kind="quantity"
          label={t(`${copy}.used`)}
          value={draft.used}
          onChangeText={(used) => set({ used })}
          unit={unitLabel(draft.usedUnit)}
          placeholder={t(`${copy}.placeholder`)}
        />
        {usedUnits.length > 1 ? (
          <SegmentedControl
            testID="material-sheet-used-unit"
            accessibilityLabel={t(`${copy}.usedUnit`)}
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
          {cost === null ? t(`${copy}.needInputs`) : t(`${copy}.cost`)}
        </Text>
        {cost !== null ? (
          <Text testID="material-sheet-cost" style={[theme.type.rowValue, { color: theme.colors.text }]}>
            {formatMoney(cost)}
          </Text>
        ) : null}
      </View>
      <Button testID="material-sheet-done" label={t(`${copy}.done`)} disabled={!complete} onPress={() => complete && onDone(complete)} />
      {line ? <Button testID="material-sheet-delete" variant="outline" label={t(`${copy}.delete`)} onPress={onDelete} /> : null}
      </ScrollView>
      {/* Tấm trượt là Modal tràn viền: Android không co cửa sổ khi bàn phím mở, nên chừa chỗ để ô nhập không bị che. */}
      <View style={{ height: keyboard }} />
    </>
  );
}

const unitLabel = (unit: Unit) => describeAmount(null, unit);

const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  row: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
  input: { paddingVertical: 0 },
});
