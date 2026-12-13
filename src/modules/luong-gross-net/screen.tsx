import { LiquidGlassSegmentedControl as SegmentedControl } from '@/components/liquid-glass-segmented-control';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { GlassCard } from '@/components/glass-card';
import { GroupLabel } from '@/components/group-label';
import { ModuleBackdrop } from '@/components/module-backdrop';
import { ModuleMascotBanner } from '@/components/module-mascot';
import { MoneyInputRow } from '@/components/money-input-row';
import { NameSheet } from '@/components/name-sheet';
import { useSaveGate } from '@/hooks/use-save-gate';
import { salaryTaxParamsOf } from '@/core/fee-table';
import { t } from '@/core/i18n';
import type { ModuleScreenProps } from '@/core/module-registry';
import { formatMoney, formatPercent, formatSignedMoney } from '@/core/money';
import { useFeeState, useServices } from '@/core/services';
import { toShareParams } from '@/core/share';
import { useTheme } from '@/theme';

import type { SalaryBreakdown } from './calc';
import { computeLuong, draftOf, effectiveDateOf, fromRecordInputs, toRecordInputs, withOneMoreDependant } from './record';
import { directions, EMPTY_STATE, insuranceModes, MAX_DEPENDANTS, MODULE_ID, type Direction, type InsuranceMode, type LuongState } from './schema';
import { luongShare } from './share';

const COPY = 'modules.luong-gross-net';

/** Màn Lương gross/net (US-21): tính hai chiều, từng dòng khấu trừ và ngày hiệu lực của bộ tham số. */
export function LuongGrossNetScreen({ recordId }: ModuleScreenProps) {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { analytics, records } = useServices();
  const fees = useFeeState().table;
  const gateSave = useSaveGate();
  const [opened] = useState(() => {
    const record = recordId ? records.get(recordId) : undefined;
    return record?.moduleId === MODULE_ID ? { record, state: fromRecordInputs(record.inputs) } : null;
  });
  const [state, setState] = useState<LuongState>(() => opened?.state ?? EMPTY_STATE);
  const [current, setCurrent] = useState(() => (opened ? { id: opened.record.id, name: opened.record.name } : null));
  const [saving, setSaving] = useState(false);

  const result = computeLuong(state, fees);
  const params = salaryTaxParamsOf(fees);
  const effectiveDate = effectiveDateOf(fees);
  const inputsKey = JSON.stringify(toRecordInputs(state));
  const [savedKey, setSavedKey] = useState(() => (opened ? JSON.stringify(toRecordInputs(opened.state)) : null));
  const toNet = state.direction === 'grossToNet';

  useEffect(() => {
    if (!result) return;
    // Chỉ mã module, không số tiền (quy tắc 6).
    analytics.trackOnce(`calc_completed:${MODULE_ID}`, 'calc_completed', { module: MODULE_ID });
  }, [analytics, result]);

  const commit = (name: string, mode: 'new' | 'overwrite') => {
    const draft = draftOf(name, state, fees);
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

  const setDependants = (dependants: number) => setState((prev) => ({ ...prev, dependants: Math.min(MAX_DEPENDANTS, Math.max(0, dependants)) }));
  const muted = { color: theme.colors.textSecondary };

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.grow, { backgroundColor: theme.colors.freshStart }]}>
      <ModuleBackdrop variant="fresh" />
      <ScrollView
        style={styles.grow}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingHorizontal: theme.space.screenX, paddingTop: theme.space.xs, paddingBottom: theme.space.xl, gap: theme.space.sm }}
      >
        <ModuleMascotBanner
          mascot="both"
          motion="calc"
          mood={result ? 'positive' : 'default'}
          title={t('modules.luong-gross-net.title')}
          subtitle={t('modules.luong-gross-net.summary')}
        />
        <SegmentedControl
          testID="luong-gross-net-direction"
          accent="green"
          accessibilityLabel={t(`${COPY}.directionPicker`)}
          values={directions.map((d) => t(`${COPY}.directions.${d}`))}
          selectedIndex={directions.indexOf(state.direction)}
          onChange={(event) => {
            const next: Direction | undefined = directions[event.nativeEvent.selectedSegmentIndex];
            if (next) setState((prev) => ({ ...prev, direction: next }));
          }}
          appearance="light"
          style={{ minHeight: theme.size.touchMin }}
        />
        <GlassCard separated testID="luong-gross-net-inputs">
          <MoneyInputRow
            testID="luong-gross-net-amount"
            label={t(toNet ? `${COPY}.fields.gross` : `${COPY}.fields.net`)}
            caption={t(toNet ? `${COPY}.fields.grossHint` : `${COPY}.fields.netHint`)}
            value={state.amount}
            onChangeText={(amount) => setState((prev) => ({ ...prev, amount }))}
            emphasis="primary"
            placeholder={t(`${COPY}.fields.placeholder`)}
          />
          <View style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.sm }]}>
            <Text style={[theme.type.body, styles.grow, { color: theme.colors.text }]}>{t(`${COPY}.fields.dependants`)}</Text>
            <StepButton testID="luong-gross-net-dependants-minus" label={t(`${COPY}.fields.fewerDependants`)} sign="−" disabled={state.dependants <= 0} onPress={() => setDependants(state.dependants - 1)} />
            <Text testID="luong-gross-net-dependants" style={[theme.type.rowValue, styles.number, styles.count, { color: theme.colors.text }]}>
              {state.dependants}
            </Text>
            <StepButton testID="luong-gross-net-dependants-plus" label={t(`${COPY}.fields.moreDependants`)} sign="+" disabled={state.dependants >= MAX_DEPENDANTS} onPress={() => setDependants(state.dependants + 1)} />
          </View>
          <View style={{ paddingVertical: theme.space.sm, gap: theme.space.xs }}>
            <Text style={[theme.type.body, { color: theme.colors.text }]}>{t(`${COPY}.fields.insuranceMode`)}</Text>
            <SegmentedControl
              testID="luong-gross-net-insurance-mode"
              accessibilityLabel={t(`${COPY}.fields.insuranceMode`)}
              accent="green"
              values={insuranceModes.map((m) => t(`${COPY}.insuranceModes.${m}`))}
              selectedIndex={insuranceModes.indexOf(state.insuranceMode ?? 'full')}
              onChange={(event) => {
                const next: InsuranceMode | undefined = insuranceModes[event.nativeEvent.selectedSegmentIndex];
                if (next) setState((prev) => ({ ...prev, insuranceMode: next }));
              }}
              style={{ minHeight: theme.size.touchMin }}
            />
            {state.insuranceMode === 'minimum' ? (
              <Text testID="luong-gross-net-insurance-min-hint" style={[theme.type.caption, muted]}>
                {t(`${COPY}.fields.insuranceMinHint`, { amount: formatMoney(params.minimumInsuranceBase) })}
              </Text>
            ) : null}
          </View>
          {state.insuranceMode === 'custom' ? (
            <MoneyInputRow
              testID="luong-gross-net-insurance-base"
              label={t(`${COPY}.fields.insuranceBase`)}
              caption={t(`${COPY}.fields.insuranceBaseHint`, { min: formatMoney(params.minimumInsuranceBase) })}
              value={state.insuranceBase ?? ''}
              onChangeText={(insuranceBase) => setState((prev) => ({ ...prev, insuranceBase }))}
              placeholder={t(`${COPY}.fields.placeholder`)}
            />
          ) : null}
        </GlassCard>
        {result ? (
          <>
            <GroupLabel style={{ marginTop: theme.space.sm }}>{t(`${COPY}.breakdown`)}</GroupLabel>
            <GlassCard separated testID="luong-gross-net-lines">
              {toNet ? null : <Line testID="luong-gross-net-gross" label={t(`${COPY}.lines.gross`)} value={formatMoney(result.gross)} />}
              <Line
                testID="luong-gross-net-insurance"
                label={t(`${COPY}.lines.insurance`)}
                caption={
                  (state.insuranceMode ?? 'full') !== 'full'
                    ? t(`${COPY}.lines.insuranceOnBase`, { amount: formatMoney(result.insuranceBase) })
                    : result.insuranceCapped
                      ? t(`${COPY}.lines.insuranceCapped`)
                      : t(`${COPY}.lines.insuranceRate`, { rate: formatPercent(result.insuranceRate) })
                }
                value={formatSignedMoney(-result.insurance)}
              />
              <Line testID="luong-gross-net-before-tax" label={t(`${COPY}.lines.beforeTax`)} value={formatMoney(result.incomeBeforeTax)} />
              <Line testID="luong-gross-net-personal" label={t(`${COPY}.lines.personal`)} value={formatSignedMoney(-result.personalDeduction)} />
              {state.dependants > 0 ? (
                <Line
                  testID="luong-gross-net-dependant-deduction"
                  label={t(`${COPY}.lines.dependants`)}
                  caption={t(`${COPY}.lines.dependantsHint`, { count: String(state.dependants), amount: formatMoney(params.dependantDeduction) })}
                  value={formatSignedMoney(-result.dependantDeduction)}
                />
              ) : null}
              <Line testID="luong-gross-net-taxable" label={t(`${COPY}.lines.taxable`)} value={formatMoney(result.taxableIncome)} />
              <Line
                testID="luong-gross-net-tax"
                label={t(`${COPY}.lines.tax`)}
                caption={
                  result.bracket === 0
                    ? t(`${COPY}.lines.noTax`)
                    : t(`${COPY}.lines.bracket`, { bracket: String(result.bracket), rate: formatPercent(result.bracketRate) })
                }
                value={formatSignedMoney(-result.tax)}
              />
              <Line
                testID="luong-gross-net-employer"
                label={t(`${COPY}.lines.employerCost`)}
                caption={t(`${COPY}.lines.employerHint`, { amount: formatMoney(result.employerInsurance) })}
                value={formatMoney(result.employerCost)}
              />
            </GlassCard>
          </>
        ) : null}
        <Text testID="luong-gross-net-effective" style={[theme.type.caption, muted, { marginHorizontal: theme.space.sm }]}>
          {t(`${COPY}.effectiveNote`, { date: effectiveDate })}
          {params.sample ? ` ${t(`${COPY}.sampleNote`)}` : ''}
        </Text>
      </ScrollView>
      <ResultBlock
        state={state}
        result={result}
        hint={result && toNet ? withOneMoreDependant(state, result, fees) : null}
        bottomInset={insets.bottom}
        saved={savedKey === inputsKey}
        onSave={() => setSaving(true)}
        onShare={
          result
            ? () => router.push({ pathname: '/share', params: toShareParams(luongShare({ direction: state.direction, result, effectiveDate, name: current?.name })) })
            : undefined
        }
      />
      <NameSheet
        testID="save-sheet"
        visible={saving}
        onClose={() => setSaving(false)}
        title={t('record.saveTitle')}
        nameLabel={t('record.calcNameLabel')}
        namePlaceholder={t(`${COPY}.savePlaceholder`)}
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

type LineProps = { label: string; value: string; caption?: string; testID: string };

/** Một dòng cộng trừ trong "Cách tính": nhãn và dòng phụ bên trái, số bên phải. */
function Line({ label, value, caption, testID }: LineProps) {
  const theme = useTheme();
  return (
    <View testID={testID} style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.md, paddingVertical: theme.space.xs }]}>
      <View style={styles.grow}>
        <Text style={[theme.type.body, { color: theme.colors.text }]}>{label}</Text>
        {caption ? (
          <Text testID={`${testID}-caption`} style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
            {caption}
          </Text>
        ) : null}
      </View>
      <Text testID={`${testID}-value`} style={[theme.type.rowValue, styles.number, { color: theme.colors.text }]}>
        {value}
      </Text>
    </View>
  );
}

type StepProps = { label: string; sign: string; disabled: boolean; onPress: () => void; testID: string };

function StepButton({ label, sign, disabled, onPress, testID }: StepProps) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      android_ripple={{ color: theme.colors.primaryTint, borderless: true }}
      hitSlop={theme.space.xs}
      style={({ pressed }) => [
        styles.step,
        {
          width: theme.size.touchMin,
          height: theme.size.touchMin,
          borderRadius: theme.size.touchMin / 2,
          backgroundColor: theme.colors.freshAccentTint,
          borderWidth: theme.liquidGlass.rimWidth,
          borderColor: theme.liquidGlass.rimColor,
          opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
        },
      ]}
    >
      <Text style={[theme.type.rowValue, { color: theme.colors.tealText }]}>{sign}</Text>
    </Pressable>
  );
}

type ResultProps = {
  state: LuongState;
  result: SalaryBreakdown | null;
  /** Kết quả khi thêm một người phụ thuộc; `null` thì không hiện gợi ý. */
  hint: SalaryBreakdown | null;
  bottomInset: number;
  saved: boolean;
  onSave: () => void;
  onShare?: () => void;
};

/** Khối kết quả dính đáy: lương nhận (hoặc gross cần thỏa thuận) và tỷ lệ giữ lại. */
function ResultBlock({ state, result, hint, bottomInset, saved, onSave, onShare }: ResultProps) {
  const theme = useTheme();
  const muted = { color: theme.colors.onPrimaryMuted };
  const toNet = state.direction === 'grossToNet';
  return (
    <View
      testID="luong-gross-net-result"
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
      {result ? (
        <>
          <View style={[styles.row, styles.bottom, { gap: theme.space.md }]}>
            <View style={[styles.grow, { gap: theme.space.xxs }]}>
              <Text style={[theme.type.resultLabel, muted]}>{t(toNet ? `${COPY}.result.net` : `${COPY}.result.gross`)}</Text>
              <Text testID="luong-gross-net-headline" style={[theme.type.display, styles.number, { color: theme.colors.onPrimary }]} adjustsFontSizeToFit numberOfLines={1}>
                {formatMoney(toNet ? result.net : result.gross)}
              </Text>
            </View>
            <View style={[styles.end, { paddingBottom: theme.space.xs }]}>
              <Text style={[theme.type.caption, muted]}>{t(`${COPY}.result.kept`)}</Text>
              <Text testID="luong-gross-net-kept" style={[theme.type.rowValue, styles.number, { color: theme.colors.gold }]}>
                {formatPercent(result.net / result.gross)}
              </Text>
            </View>
          </View>
          {toNet ? null : (
            <Text testID="luong-gross-net-check" style={[theme.type.caption, muted]}>
              {t(`${COPY}.result.check`, { net: formatMoney(result.net) })}
            </Text>
          )}
          {hint ? (
            <Text testID="luong-gross-net-hint" style={[theme.type.caption, muted]}>
              {hint.tax === 0
                ? t(`${COPY}.result.hintZero`, { net: formatMoney(hint.net) })
                : t(`${COPY}.result.hintLower`, { tax: formatMoney(hint.tax), net: formatMoney(hint.net) })}
            </Text>
          ) : null}
          <View style={[styles.row, { gap: theme.space.sm }]}>
            <Button testID="luong-gross-net-save" variant="accent" label={t(saved ? 'record.savedLabel' : 'record.save')} onPress={onSave} style={styles.grow} />
            {onShare ? <Button testID="luong-gross-net-share" variant="outlineOnPrimary" label={t('share.open')} onPress={onShare} style={styles.grow} /> : null}
          </View>
        </>
      ) : (
        <Text testID="luong-gross-net-need-inputs" style={[theme.type.bodyStrong, { color: theme.colors.onPrimary }]}>
          {t(toNet ? `${COPY}.result.needGross` : `${COPY}.result.needNet`)}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  bottom: { alignItems: 'flex-end' },
  end: { alignItems: 'flex-end' },
  number: { fontVariant: ['tabular-nums'] },
  count: { minWidth: 28, textAlign: 'center' },
  step: { alignItems: 'center', justifyContent: 'center' },
  resultPanel: { overflow: 'hidden', position: 'relative' },
  topReflect: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 18,
  },
});
