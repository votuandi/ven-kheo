import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { GlassCard } from '@/components/glass-card';
import { GroupLabel } from '@/components/group-label';
import { ModuleBackdrop } from '@/components/module-backdrop';
import { ModuleMascotBanner, type MascotMood } from '@/components/module-mascot';
import { MoneyInputRow } from '@/components/money-input-row';
import { NameSheet } from '@/components/name-sheet';
import { useSaveGate } from '@/hooks/use-save-gate';
import { toQuoteLineParams } from '@/core/handoff';
import { t } from '@/core/i18n';
import type { ModuleScreenProps } from '@/core/module-registry';
import { formatMoney, formatPercent, formatQuantity, parseMoneyOrZero, parseRateInput } from '@/core/money';
import { useServices } from '@/core/services';
import { fontFamilies, useTheme } from '@/theme';

import type { GiaCongResult } from './calc';
import { computeGiaCong, draftOf, fromRecordInputs, phaseOf, quoteLineOf, toRecordInputs, type Phase } from './record';
import { EMPTY_TEXTS, FIELDS, MODULE_ID, MONTH_FIELDS, PROJECT_FIELDS, type Field, type GiaCongState, type Texts } from './schema';

/** Mã module Báo giá (US-16): đích của "Đưa vào báo giá". Chỉ dùng mã, không import module đó. */
const QUOTE_MODULE_ID = 'bao-gia';

/** Màn Giá công freelancer (US-18): giá mỗi giờ từ thu nhập mong muốn, rồi ước tính một dự án. */
export function GiaCongScreen({ recordId }: ModuleScreenProps) {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { analytics, records } = useServices();
  const gateSave = useSaveGate();
  const [opened] = useState(() => {
    const record = recordId ? records.get(recordId) : undefined;
    return record?.moduleId === MODULE_ID ? { record, state: fromRecordInputs(record.inputs) } : null;
  });
  const [texts, setTexts] = useState<Texts>(() => opened?.state.texts ?? { ...EMPTY_TEXTS });
  const [projectName, setProjectName] = useState(() => opened?.state.projectName ?? '');
  const [current, setCurrent] = useState(() => (opened ? { id: opened.record.id, name: opened.record.name } : null));
  const [saving, setSaving] = useState(false);

  const state: GiaCongState = { texts, projectName };
  const result = computeGiaCong(texts);
  const phase = phaseOf(texts, result);
  const mascotMood: MascotMood = phase === 'invalid-hours' ? 'negative' : phase === 'ready' ? 'positive' : 'default';
  const inputsKey = JSON.stringify(toRecordInputs(state));
  const [savedKey, setSavedKey] = useState(() => (opened ? JSON.stringify(toRecordInputs(opened.state)) : null));

  useEffect(() => {
    if (phase !== 'ready') return;
    // Chỉ mã module, không số tiền (quy tắc 6).
    analytics.trackOnce(`calc_completed:${MODULE_ID}`, 'calc_completed', { module: MODULE_ID });
  }, [analytics, phase]);

  const row = (field: Field) => {
    const spec = FIELDS[field];
    return (
      <MoneyInputRow
        key={field}
        testID={`gia-cong-${field}`}
        label={t(spec.label)}
        value={texts[field]}
        onChangeText={(text) => setTexts((prev) => ({ ...prev, [field]: text }))}
        kind={spec.kind}
        caption={spec.caption ? t(spec.caption) : undefined}
        unit={spec.unit ? t(spec.unit) : undefined}
        placeholder={t('modules.gia-cong.fields.placeholder')}
      />
    );
  };

  // Lưu bản mới khi module đã đầy chỗ lưu miễn phí thì mở màn Mua gói (US-11). Lưu đè bản đang mở không tạo bản mới.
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

  const line = quoteLineOf(state, result);
  // Mở Báo giá với đúng một hạng mục: tên dự án và giá đã tính, qua tham số điều hướng (AC 4).
  const toQuote = line
    ? () => router.push({ pathname: '/module/[id]', params: { id: QUOTE_MODULE_ID, ...toQuoteLineParams(line) } })
    : undefined;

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
          mascot="shoe"
          motion="wave"
          mood={mascotMood}
          title={t('modules.gia-cong.title')}
          subtitle={t('modules.gia-cong.summary')}
        />
        <GroupLabel>{t('modules.gia-cong.month.label')}</GroupLabel>
        <GlassCard separated testID="gia-cong-month">
          {MONTH_FIELDS.map(row)}
          <View style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.md }]}>
            <Text style={[theme.type.body, styles.grow, { color: theme.colors.text }]}>{t('modules.gia-cong.month.billableHours')}</Text>
            <Text testID="gia-cong-billable-hours" style={[theme.type.rowValue, styles.number, { color: theme.colors.text }]}>
              {t('modules.gia-cong.hoursValue', { hours: formatQuantity(result.billableHours) })}
            </Text>
          </View>
        </GlassCard>
        {phase === 'invalid-hours' ? (
          <Text testID="gia-cong-hours-error" accessibilityRole="alert" style={[theme.type.caption, { color: theme.colors.negative }]}>
            {t('modules.gia-cong.invalidHours')}
          </Text>
        ) : null}
        <GroupLabel style={{ marginTop: theme.space.sm }}>{t('modules.gia-cong.project.label')}</GroupLabel>
        <GlassCard separated testID="gia-cong-project">
          <View style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.md }]}>
            <Text style={[theme.type.body, { color: theme.colors.textTertiary }]}>{t('modules.gia-cong.fields.projectName')}</Text>
            <TextInput
              testID="gia-cong-projectName"
              accessibilityLabel={t('modules.gia-cong.fields.projectName')}
              value={projectName}
              onChangeText={setProjectName}
              placeholder={t('modules.gia-cong.fields.projectNamePlaceholder')}
              placeholderTextColor={theme.colors.textSecondary}
              selectionColor={theme.colors.primary}
              style={[theme.type.body, styles.grow, styles.name, { color: theme.colors.text, minHeight: theme.size.touchMin }]}
            />
          </View>
          {PROJECT_FIELDS.map(row)}
        </GlassCard>
      </ScrollView>
      <ResultBlock
        phase={phase}
        result={result}
        texts={texts}
        bottomInset={insets.bottom}
        saved={savedKey === inputsKey}
        onSave={() => setSaving(true)}
        onQuote={toQuote}
      />
      <NameSheet
        testID="save-sheet"
        visible={saving}
        onClose={() => setSaving(false)}
        title={t('record.saveTitle')}
        hint={current ? t('record.overwriteHint', { name: current.name }) : undefined}
        initialName={current?.name ?? projectName.trim()}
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

type ResultProps = {
  phase: Phase;
  result: GiaCongResult;
  texts: Texts;
  bottomInset: number;
  saved: boolean;
  onSave: () => void;
  /** Bỏ trống khi chưa có giá dự án. */
  onQuote?: () => void;
};

/** Khối kết quả dính đáy (mockup): giá mỗi giờ là con số chính, bên dưới là giá dự án trước và sau dự phòng. */
function ResultBlock({ phase, result, texts, bottomInset, saved, onSave, onQuote }: ResultProps) {
  const theme = useTheme();
  const muted = { color: theme.colors.onPrimaryMuted };
  const total = parseMoneyOrZero(texts.targetIncome) + parseMoneyOrZero(texts.fixedCosts);
  const contingency = formatPercent(parseRateInput(texts.contingency) ?? 0);
  const { hourlyRate, projectBase, projectExact, projectPrice } = result;
  return (
    <View
      testID="gia-cong-result"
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
      {phase === 'ready' && hourlyRate !== null ? (
        <>
          <View style={{ gap: theme.space.xxs }}>
            <Text style={[theme.type.resultLabel, muted]}>{t('modules.gia-cong.result.hourly')}</Text>
            <Text testID="gia-cong-hourly" style={[theme.type.display, styles.number, { color: theme.colors.onPrimary }]} adjustsFontSizeToFit numberOfLines={1}>
              {formatMoney(hourlyRate)}
            </Text>
            <Text testID="gia-cong-hourly-hint" style={[theme.type.caption, muted]}>
              {t('modules.gia-cong.result.hourlyHint', { total: formatMoney(total), hours: formatQuantity(result.billableHours) })}
            </Text>
          </View>
          {projectBase !== null && projectExact !== null && projectPrice !== null ? (
            <View style={[styles.row, styles.stretch, { gap: theme.space.sm }]}>
              <Tile testID="gia-cong-project-base" label={t('modules.gia-cong.result.projectBase', { hours: texts.projectHours })} value={formatMoney(projectBase)} tone="glass" />
              <Tile
                testID="gia-cong-project-price"
                label={t('modules.gia-cong.result.projectPrice', { rate: contingency })}
                value={formatMoney(projectPrice)}
                // Số trước khi làm tròn đến 10.000 đ (AC 3).
                note={t('modules.gia-cong.result.exact', { amount: formatMoney(projectExact) })}
                tone="gold"
              />
            </View>
          ) : (
            <Text testID="gia-cong-need-project" style={[theme.type.caption, muted]}>
              {t('modules.gia-cong.result.needProject')}
            </Text>
          )}
          <View style={[styles.row, { gap: theme.space.sm }]}>
            <Button testID="gia-cong-save" variant="outlineOnPrimary" label={t(saved ? 'record.savedLabel' : 'record.save')} onPress={onSave} style={{ width: 96 }} />
            {onQuote ? <Button testID="gia-cong-to-quote" variant="accent" label={t('modules.gia-cong.toQuote')} onPress={onQuote} style={styles.grow} /> : null}
          </View>
        </>
      ) : (
        <Text testID="gia-cong-need-inputs" style={[theme.type.bodyStrong, { color: theme.colors.onPrimary }]}>
          {t(phase === 'invalid-hours' ? 'modules.gia-cong.invalidHours' : 'modules.gia-cong.result.needInputs')}
        </Text>
      )}
    </View>
  );
}

type TileProps = { label: string; value: string; note?: string; tone: 'glass' | 'gold'; testID: string };

function Tile({ label, value, note, tone, testID }: TileProps) {
  const theme = useTheme();
  const gold = tone === 'gold';
  const soft = gold ? theme.colors.goldText : theme.colors.onPrimaryMuted;
  return (
    <View
      testID={testID}
      style={[
        styles.grow,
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
      <Text
        testID={`${testID}-value`}
        style={[theme.type.rowValue, styles.number, { fontFamily: fontFamilies[700], color: gold ? theme.colors.text : theme.colors.onPrimary }]}
        adjustsFontSizeToFit
        numberOfLines={1}
      >
        {value}
      </Text>
      {note ? (
        <Text testID={`${testID}-note`} style={[theme.type.caption, { color: soft }]}>
          {note}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  panel: { overflow: 'hidden', position: 'relative' },
  tile: { overflow: 'hidden', position: 'relative' },
  topReflect: { position: 'absolute', top: 0, left: 0, right: 0, height: 18 },
  row: { flexDirection: 'row', alignItems: 'center' },
  stretch: { alignItems: 'stretch' },
  number: { fontVariant: ['tabular-nums'] },
  name: { textAlign: 'right', paddingVertical: 0 },
});
