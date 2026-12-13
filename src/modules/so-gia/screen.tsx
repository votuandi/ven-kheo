import { LiquidGlassSegmentedControl as SegmentedControl } from '@/components/liquid-glass-segmented-control';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FilterChip } from '@/components/filter-chip';
import { GlassCard } from '@/components/glass-card';
import { LiquidGlassView } from '@/components/liquid-glass';
import { ModuleBackdrop } from '@/components/module-backdrop';
import { ModuleMascotBanner, type MascotMood } from '@/components/module-mascot';
import { t } from '@/core/i18n';
import { formatDecimalTyping, formatMoney, formatMoneyInput, formatPercent, parseDecimalInput, QUANTITY_INPUT } from '@/core/money';
import { useServices } from '@/core/services';
import { fontFamilies, useTheme } from '@/theme';

import type { SoGiaResult, Unit } from './calc';
import {
  computeSoGia,
  dimensions,
  emptyOption,
  INITIAL_STATE,
  MAX_OPTIONS,
  MIN_OPTIONS,
  MODULE_ID,
  optionLetter,
  UNITS_OF,
  withDimension,
  type OptionDraft,
  type SoGiaState,
} from './schema';

const COPY = 'modules.so-gia';

/** Màn So giá đơn vị (US-28): 2 đến 4 gói, quy về cùng một đơn vị, gói rẻ hơn được làm nổi. Không lưu bản ghi. */
export function SoGiaScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { analytics } = useServices();
  const [state, setState] = useState<SoGiaState>(INITIAL_STATE);
  const result = computeSoGia(state);
  const decided = result.tied || result.cheaperIndex !== null;

  useEffect(() => {
    if (!decided) return;
    // Chỉ mã module, không số tiền (quy tắc 6).
    analytics.trackOnce(`calc_completed:${MODULE_ID}`, 'calc_completed', { module: MODULE_ID });
  }, [analytics, decided]);

  const update = (index: number, change: Partial<OptionDraft>) =>
    setState((prev) => ({ ...prev, options: prev.options.map((option, i) => (i === index ? { ...option, ...change } : option)) }));
  const add = () => setState((prev) => (prev.options.length >= MAX_OPTIONS ? prev : { ...prev, options: [...prev.options, emptyOption(prev.dimension)] }));
  const remove = (index: number) => setState((prev) => ({ ...prev, options: prev.options.filter((_, i) => i !== index) }));

  const mascotMood: MascotMood = result.cheaperIndex !== null ? 'positive' : 'default';

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.grow, { backgroundColor: theme.colors.freshStart }]}>
      <ModuleBackdrop variant="fresh" />
      <ScrollView
        style={styles.grow}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingHorizontal: theme.space.screenX, paddingTop: theme.space.xs, paddingBottom: theme.space.xl, gap: theme.space.md }}
      >
        <ModuleMascotBanner
          mascot="sau"
          motion="wave"
          mood={mascotMood}
          title={t(`${COPY}.title`)}
          subtitle={t(`${COPY}.summary`)}
        />
        <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t(`${COPY}.intro`)}</Text>
        <LiquidGlassView variant="pill" contentStyle={{ padding: theme.space.xs }}>
          <SegmentedControl
            testID="so-gia-dimension"
            accessibilityLabel={t(`${COPY}.dimensionPicker`)}
            values={dimensions.map((d) => t(`${COPY}.dimensions.${d}`))}
            selectedIndex={dimensions.indexOf(state.dimension)}
            onChange={(event) => {
              const next = dimensions[event.nativeEvent.selectedSegmentIndex];
              if (next) setState((prev) => withDimension(prev, next));
            }}
            appearance="light"
            style={{ minHeight: theme.size.touchMin }}
          />
        </LiquidGlassView>
        <View style={[styles.cards, { gap: theme.space.sm + 2 }]}>
          {state.options.map((option, index) => (
            <OptionCard
              // Gói chỉ thêm vào cuối hoặc bỏ đi; vị trí cũng là tên gói (Gói A, Gói B).
              key={index}
              index={index}
              option={option}
              units={UNITS_OF[state.dimension]}
              result={result}
              removable={state.options.length > MIN_OPTIONS}
              onChange={(change) => update(index, change)}
              onRemove={() => remove(index)}
            />
          ))}
        </View>
        {state.options.length < MAX_OPTIONS ? (
          <Pressable
            testID="so-gia-add"
            accessibilityRole="button"
            onPress={add}
            android_ripple={{ color: theme.colors.primaryTint }}
            style={[
              styles.center,
              {
                minHeight: theme.size.touchMin + 4,
                borderRadius: theme.radius.button,
                backgroundColor: theme.liquidGlass.pillFill,
                borderWidth: 1.5,
                borderStyle: 'dashed',
                borderColor: theme.colors.primaryTint,
                boxShadow: theme.liquidGlass.pillShadow,
              },
            ]}
          >
            <Text style={[theme.type.bodyStrong, { color: theme.colors.link }]}>{t(`${COPY}.add`)}</Text>
          </Pressable>
        ) : null}
      </ScrollView>
      <ResultBlock result={result} state={state} bottomInset={insets.bottom} />
    </KeyboardAvoidingView>
  );
}

/** Nhãn trên thẻ: gói rẻ hơn (hoặc rẻ nhất), bằng nhau, hay thứ hạng khi so từ 3 gói. */
function tagOf(index: number, result: SoGiaResult, count: number): { label: string; win: boolean } {
  const letter = optionLetter(index);
  const rank = result.options[index]?.rank ?? null;
  if (result.cheaperIndex === index) return { label: t(count > MIN_OPTIONS ? `${COPY}.cheapest` : `${COPY}.cheaper`, { letter }), win: true };
  if (result.tied && rank === 1) return { label: t(`${COPY}.equal`, { letter }), win: true };
  if (rank !== null && count > MIN_OPTIONS) return { label: t(`${COPY}.ranked`, { letter, rank: String(rank) }), win: false };
  return { label: t(`${COPY}.option`, { letter }), win: false };
}

type CardProps = {
  index: number;
  option: OptionDraft;
  units: readonly Unit[];
  result: SoGiaResult;
  removable: boolean;
  onChange: (change: Partial<OptionDraft>) => void;
  onRemove: () => void;
};

/** Thẻ một gói (mockup): nhãn, ô giá, ô lượng kèm đơn vị, giá đơn vị. Thẻ rẻ hơn viền xanh ngọc. */
function OptionCard({ index, option, units, result, removable, onChange, onRemove }: CardProps) {
  const theme = useTheme();
  const letter = optionLetter(index);
  const { label, win } = tagOf(index, result, result.options.length);
  const unitPrice = result.options[index]?.unitPrice ?? null;
  const per = result.basis ? t(`${COPY}.per.${result.basis.unit}`) : null;
  const id = `so-gia-${index}`;
  const field = (key: 'price' | 'amount', format: (text: string) => string, suffix?: string) => (
    <View style={[styles.field, { gap: theme.space.xxs, paddingBottom: theme.space.sm, borderBottomColor: theme.colors.divider }]}>
      <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t(`${COPY}.fields.${key}`)}</Text>
      <View style={[styles.row, { gap: theme.space.xs }]}>
        <TextInput
          testID={`${id}-${key}`}
          accessibilityLabel={`${t(`${COPY}.option`, { letter })}, ${t(`${COPY}.fields.${key}`)}`}
          value={option[key]}
          onChangeText={(text) => onChange({ [key]: format(text) })}
          keyboardType={key === 'price' ? 'number-pad' : 'decimal-pad'}
          placeholder={t(`${COPY}.fields.placeholder`)}
          placeholderTextColor={theme.colors.textSecondary}
          selectionColor={theme.colors.primary}
          style={[theme.type.screenTitle, styles.input, styles.grow, { color: theme.colors.text, minHeight: theme.size.touchMin }]}
        />
        {suffix ? <Text style={[theme.type.bodyStrong, { color: theme.colors.text }]}>{suffix}</Text> : null}
      </View>
    </View>
  );
  return (
    <GlassCard
      testID={id}
      style={[
        styles.card,
        { paddingVertical: theme.space.lg, gap: theme.space.sm + 2 },
        win ? { borderColor: theme.colors.teal, borderWidth: 2 } : null,
      ]}
    >
      <View style={[styles.row, styles.between]}>
        <Text
          testID={`${id}-tag`}
          style={[
            theme.type.badge,
            styles.tag,
            {
              fontFamily: fontFamilies[700],
              paddingHorizontal: theme.space.sm + 2,
              paddingVertical: theme.space.xxs,
              borderRadius: theme.radius.pill,
              color: win ? theme.colors.tealText : theme.colors.textSecondary,
              backgroundColor: win ? theme.colors.tealTint : theme.colors.divider,
            },
          ]}
        >
          {label}
        </Text>
        {removable ? (
          <Pressable testID={`${id}-remove`} accessibilityRole="button" accessibilityLabel={t(`${COPY}.remove`, { letter })} onPress={onRemove} hitSlop={12}>
            <Text style={[theme.type.bodyStrong, { color: theme.colors.textSecondary }]}>×</Text>
          </Pressable>
        ) : null}
      </View>
      {field('price', formatMoneyInput, t(`${COPY}.currency`))}
      {field('amount', (text) => formatDecimalTyping(text, QUANTITY_INPUT), units.length === 1 ? t(`${COPY}.units.${option.unit}`) : undefined)}
      {units.length > 1 ? (
        <View testID={`${id}-units`} accessibilityLabel={t(`${COPY}.unitPicker`, { letter })} style={[styles.row, { gap: theme.space.xs }]}>
          {units.map((unit) => (
            <FilterChip key={unit} testID={`${id}-unit-${unit}`} label={t(`${COPY}.units.${unit}`)} selected={option.unit === unit} onPress={() => onChange({ unit })} />
          ))}
        </View>
      ) : null}
      {per && unitPrice !== null ? (
        <View style={{ gap: 2 }}>
          <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{per}</Text>
          <Text
            testID={`${id}-unit-price`}
            style={[theme.type.cardValue, { color: win ? theme.colors.tealText : theme.colors.text }]}
            adjustsFontSizeToFit
            numberOfLines={1}
          >
            {formatMoney(unitPrice)}
          </Text>
        </View>
      ) : null}
    </GlassCard>
  );
}

/** Lượng của gói theo đơn vị chuẩn, chỉ để biết gói rẻ hơn có phải gói lớn nhất không. */
function baseAmount(option: OptionDraft): number {
  const amount = parseDecimalInput(option.amount, QUANTITY_INPUT) ?? 0;
  return option.unit === 'l' || option.unit === 'kg' ? amount * 1000 : amount;
}

type ResultProps = { result: SoGiaResult; state: SoGiaState; bottomInset: number };

/** Khối kết quả dính đáy (mockup): gói nào rẻ hơn bao nhiêu phần trăm, tiết kiệm mỗi đơn vị. */
function ResultBlock({ result, state, bottomInset }: ResultProps) {
  const theme = useTheme();
  const muted = { color: theme.colors.onPrimaryMuted };
  const per = result.basis ? t(`${COPY}.per.${result.basis.unit}`) : '';
  const { cheaperIndex, runnerUpIndex, cheaperByPercent, savingPerBasis } = result;
  const winner = cheaperIndex !== null && runnerUpIndex !== null && cheaperByPercent !== null ? { cheaperIndex, runnerUpIndex, cheaperByPercent } : null;
  const tiedPrice = result.tied ? (result.options[result.ranking[0] ?? -1]?.unitPrice ?? null) : null;
  const bigPack =
    winner !== null &&
    state.options.every((option, index) => index === winner.cheaperIndex || result.options[index]?.unitPrice === null || baseAmount(option) < baseAmount(state.options[winner.cheaperIndex] ?? option));

  return (
    <View
      testID="so-gia-result"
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
        gap: theme.space.sm + 2,
        boxShadow: theme.liquidGlass.heroShadow,
      }}
    >
      <Text style={[theme.type.resultLabel, muted]}>{t(`${COPY}.result.label`)}</Text>
      {winner ? (
        <>
          <Text testID="so-gia-verdict" style={[theme.type.display, { color: theme.colors.onPrimary }]}>
            {state.options.length > MIN_OPTIONS
              ? t(`${COPY}.result.winnerOf`, { letter: optionLetter(winner.cheaperIndex), other: optionLetter(winner.runnerUpIndex) })
              : t(`${COPY}.result.winner`, { letter: optionLetter(winner.cheaperIndex) })}
            <Text style={{ color: theme.colors.onPrimaryHighlight }}>{formatPercent(winner.cheaperByPercent / 100)}</Text>
          </Text>
          <Text testID="so-gia-saving" style={[theme.type.caption, muted]}>
            {t(`${COPY}.result.saving`, { per, amount: formatMoney(savingPerBasis ?? 0) })}
            {bigPack ? ` ${t(`${COPY}.result.bigPackHint`)}` : ''}
          </Text>
        </>
      ) : result.tied && tiedPrice !== null ? (
        <>
          <Text testID="so-gia-verdict" style={[theme.type.display, { color: theme.colors.onPrimary }]}>
            {t(`${COPY}.result.equal`)}
          </Text>
          <Text testID="so-gia-saving" style={[theme.type.caption, muted]}>
            {t(`${COPY}.result.equalHint`, { per, price: formatMoney(tiedPrice) })}
          </Text>
        </>
      ) : (
        <Text testID="so-gia-need-inputs" style={[theme.type.bodyStrong, { color: theme.colors.onPrimary }]}>
          {t(`${COPY}.result.needInputs`)}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  between: { justifyContent: 'space-between' },
  center: { alignItems: 'center', justifyContent: 'center' },
  cards: { flexDirection: 'row', flexWrap: 'wrap' },
  // Hai thẻ cạnh nhau (mockup); gói thứ ba, thứ tư xuống hàng dưới.
  card: { flexBasis: '46%', flexGrow: 1 },
  field: { borderBottomWidth: StyleSheet.hairlineWidth },
  tag: { overflow: 'hidden' },
  // Ô giá và ô lượng cỡ 20 đậm như mockup (theme.type.screenTitle), số cùng độ rộng.
  input: { fontVariant: ['tabular-nums'], paddingVertical: 0 },
});
