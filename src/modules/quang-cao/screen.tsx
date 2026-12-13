import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from 'react-native';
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
import { fromAdsParams } from '@/core/handoff';
import { t, type TranslationKey } from '@/core/i18n';
import type { ModuleScreenProps } from '@/core/module-registry';
import { formatMoney, formatRatio, formatSignedMoney, parseMoney } from '@/core/money';
import type { RecordDraft } from '@/core/records';
import { toShareParams } from '@/core/share';
import { useServices } from '@/core/services';
import { useTheme } from '@/theme';

import type { CampaignStatus, QuangCaoResult } from './calc';
import { computeQuangCao, fromRecordInputs, headlineOf, textsFromHandoff, toRecordInputs } from './record';
import { EMPTY_TEXTS, FIELDS, MODULE_ID, type Field, type QuangCaoTexts } from './schema';
import { quangCaoShare } from './share';

/** Màn Quảng cáo (US-06): ROAS hòa vốn, chi tối đa mỗi đơn, ROAS mục tiêu và kiểm chiến dịch đang chạy. */
export function QuangCaoScreen({ recordId, params }: ModuleScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { analytics, records } = useServices();
  const gateSave = useSaveGate();
  // Mở lại bản ghi Quảng cáo, hoặc nhận giá bán và lãi trước quảng cáo từ Lãi sàn. Mở từ Trang chủ thì để trống.
  const [opened] = useState(() => {
    const record = recordId ? records.get(recordId) : undefined;
    if (record?.moduleId === MODULE_ID) return { texts: fromRecordInputs(record.inputs), sourceName: undefined, record };
    const handoff = fromAdsParams(params);
    if (handoff) return { texts: textsFromHandoff(handoff), sourceName: handoff.name, record: undefined };
    return null;
  });
  const [texts, setTexts] = useState<QuangCaoTexts>(() => opened?.texts ?? { ...EMPTY_TEXTS });
  const [current, setCurrent] = useState(() => (opened?.record ? { id: opened.record.id, name: opened.record.name } : null));
  const [saving, setSaving] = useState(false);

  const result = computeQuangCao(texts);
  const hasResult = (parseMoney(texts.price) ?? 0) > 0 && parseMoney(texts.profitBeforeAds) !== null;
  const inputs = toRecordInputs(texts);
  const inputsKey = JSON.stringify(inputs);
  const [savedKey, setSavedKey] = useState(() => (opened?.record ? JSON.stringify(toRecordInputs(opened.texts)) : null));

  useEffect(() => {
    if (!hasResult) return;
    // Chỉ mã module, không số tiền (quy tắc 6).
    analytics.trackOnce(`calc_completed:${MODULE_ID}`, 'calc_completed', { module: MODULE_ID });
  }, [analytics, hasResult]);

  const setText = (field: Field) => (text: string) => setTexts((prev) => ({ ...prev, [field]: text }));
  const row = (field: Field, emphasis: 'primary' | 'secondary', caption?: string) => (
    <MoneyInputRow
      key={field}
      testID={`quang-cao-${field}`}
      label={t(FIELDS[field].label)}
      value={texts[field]}
      onChangeText={setText(field)}
      kind={FIELDS[field].kind}
      emphasis={emphasis}
      caption={caption}
      placeholder={t('modules.quang-cao.fields.placeholder')}
    />
  );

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
    const detail = result.breakEvenRoas === null ? t('modules.quang-cao.detailLoss') : t('modules.quang-cao.detail', { roas: formatRatio(result.breakEvenRoas) });
    const draft: RecordDraft = { moduleId: MODULE_ID, name, detail, inputs, headline: headlineOf(result) };
    const saved = (mode === 'overwrite' && current ? records.update(current.id, draft) : undefined) ?? records.create(draft);
    analytics.track('record_saved', { module: MODULE_ID });
    setCurrent({ id: saved.id, name: saved.name });
    setSavedKey(inputsKey);
    setSaving(false);
  };

  const showDetails = hasResult && !result.lossBeforeAds;
  const mascotMood: MascotMood = !hasResult
    ? 'default'
    : result.lossBeforeAds || result.status === 'LOSS'
      ? 'negative'
      : result.status === 'PROFIT' || result.status === 'PROFIT_AT_TARGET' || result.status === 'PROFIT_BELOW_TARGET'
        ? 'positive'
        : 'default';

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
          mascot="shoe"
          motion="coin"
          mood={mascotMood}
          title={t('modules.quang-cao.title')}
          subtitle={t('modules.quang-cao.summary')}
        />
        <GlassCard separated testID="quang-cao-base">
          {row('price', 'primary')}
          {row('profitBeforeAds', 'primary', opened?.sourceName ? t('modules.quang-cao.source', { name: opened.sourceName }) : undefined)}
        </GlassCard>
        {!hasResult ? (
          <LiquidGlassView variant="card" contentStyle={{ paddingHorizontal: theme.space.cardX, paddingVertical: theme.space.md }}>
            <Text testID="quang-cao-need-inputs" style={[theme.type.body, { color: theme.colors.textSecondary }]}>
              {t('modules.quang-cao.needInputs')}
            </Text>
          </LiquidGlassView>
        ) : null}
        {hasResult && result.lossBeforeAds ? (
          <Notice testID="quang-cao-loss-before-ads" text={t('modules.quang-cao.lossBeforeAds')} />
        ) : null}
        {showDetails ? (
          <>
            <BreakEven result={result} />
            <GlassCard separated testID="quang-cao-target">
              {row('targetProfit', 'secondary')}
              {result.targetRoas !== null && result.targetSpendPerOrder !== null ? (
                <View style={{ paddingVertical: theme.space.md, gap: theme.space.xs }}>
                  <View style={styles.row}>
                    <Text style={[theme.type.body, styles.root, { color: theme.colors.text }]}>{t('modules.quang-cao.target.roas')}</Text>
                    <Text testID="quang-cao-target-roas" style={[theme.type.screenTitle, styles.number, { color: theme.colors.text }]}>
                      {formatRatio(result.targetRoas)}
                    </Text>
                  </View>
                  <View style={styles.row}>
                    <Text style={[theme.type.feeLine, styles.root, { color: theme.colors.textTertiary }]}>{t('modules.quang-cao.target.spend')}</Text>
                    <Text testID="quang-cao-target-spend" style={[theme.type.feeAmount, { color: theme.colors.textTertiary }]}>
                      {formatMoney(result.targetSpendPerOrder)}
                    </Text>
                  </View>
                  <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t('modules.quang-cao.target.hint')}</Text>
                </View>
              ) : null}
            </GlassCard>
            {result.targetUnreachable ? (
              <Notice
                testID="quang-cao-target-unreachable"
               
                text={t('modules.quang-cao.target.unreachable', { profit: formatMoney(result.maxSpendPerOrder) })}
              />
            ) : null}
            <GroupLabel>{t('modules.quang-cao.campaign.label')}</GroupLabel>
            <GlassCard separated testID="quang-cao-campaign">
              {row('runningRoas', 'secondary', t('modules.quang-cao.campaign.roasHint'))}
              {row('dailyBudget', 'secondary')}
            </GlassCard>
            {result.status !== null ? <Campaign result={result} status={result.status} /> : null}
          </>
        ) : null}
      </ScrollView>
      {hasResult ? (
        <View
          style={[
            styles.row,
            { gap: theme.space.sm, paddingHorizontal: theme.space.xl, paddingTop: theme.space.sm, paddingBottom: Math.max(theme.space.xxl, insets.bottom + theme.space.md) },
          ]}
        >
          <Button
            testID="quang-cao-save"
            label={t(savedKey === inputsKey ? 'record.savedLabel' : 'modules.quang-cao.save')}
            onPress={() => setSaving(true)}
            style={styles.root}
          />
          {showDetails ? (
            <Button
              testID="quang-cao-share"
              variant="outline"
              label={t('share.open')}
              // Ảnh dựng từ đúng kết quả đang hiện (US-09, AC 1, AC 3); lỗ trước quảng cáo thì chưa có kết quả để gửi.
              onPress={() =>
                router.push({
                  pathname: '/share',
                  params: toShareParams(
                    quangCaoShare({
                      result,
                      price: parseMoney(texts.price) ?? 0,
                      profitBeforeAds: parseMoney(texts.profitBeforeAds) ?? 0,
                      name: current?.name ?? opened?.sourceName,
                    }),
                  ),
                })
              }
              style={styles.shareButton}
            />
          ) : null}
        </View>
      ) : null}
      <NameSheet
        testID="save-sheet"
        visible={saving}
        onClose={() => setSaving(false)}
        title={t('record.saveTitle')}
        hint={current ? t('record.overwriteHint', { name: current.name }) : undefined}
        initialName={current?.name ?? opened?.sourceName ?? ''}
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

/** Hai con số chính cạnh nhau (mockup): ROAS hòa vốn nổi bật, chi tối đa mỗi đơn trên thẻ kính (AC 1, AC 8). */
function BreakEven({ result }: { result: QuangCaoResult }) {
  const theme = useTheme();
  if (result.breakEvenRoas === null) return null;
  const tileRadius = theme.radius.tile + 2;
  const tileContent = { padding: theme.space.lg, gap: theme.space.xs };
  return (
    <View style={[styles.row, styles.stretch, { gap: theme.space.sm + 2 }]}>
      <View
        testID="quang-cao-break-even"
        style={[
          styles.root,
          tileContent,
          {
            borderRadius: tileRadius,
            backgroundColor: theme.colors.primarySurface,
            borderWidth: theme.liquidGlass.rimWidth,
            borderTopColor: theme.liquidGlass.pillSelectedTopBorder,
            borderLeftColor: theme.liquidGlass.pillSelectedBorder,
            borderRightColor: theme.liquidGlass.pillSelectedBorder,
            borderBottomColor: theme.liquidGlass.pillSelectedBottomBorder,
            boxShadow: theme.liquidGlass.pillSelectedShadow,
          },
        ]}
      >
        <Text style={[theme.type.resultLabel, { color: theme.colors.onPrimaryMuted }]}>{t('modules.quang-cao.breakEven.label')}</Text>
        <Text testID="quang-cao-break-even-roas" style={[theme.type.display, styles.number, { color: theme.colors.onPrimary }]} adjustsFontSizeToFit numberOfLines={1}>
          {formatRatio(result.breakEvenRoas)}
        </Text>
        <Text style={[theme.type.tileSummary, { color: theme.colors.onPrimaryMuted }]}>{t('modules.quang-cao.breakEven.hint')}</Text>
      </View>
      <LiquidGlassView
        testID="quang-cao-max-spend"
        variant="card"
        radius={tileRadius}
        style={styles.root}
        contentStyle={tileContent}
      >
        <Text style={[theme.type.resultLabel, { color: theme.colors.textSecondary }]}>{t('modules.quang-cao.maxSpend.label')}</Text>
        <Text testID="quang-cao-max-spend-value" style={[theme.type.screenTitleLarge, styles.number, styles.tall, { color: theme.colors.text }]} adjustsFontSizeToFit numberOfLines={1}>
          {formatMoney(result.maxSpendPerOrder)}
        </Text>
        <Text style={[theme.type.tileSummary, { color: theme.colors.textSecondary }]}>{t('modules.quang-cao.maxSpend.hint')}</Text>
      </LiquidGlassView>
    </View>
  );
}

const STATUS_KEYS: Record<CampaignStatus, TranslationKey> = {
  LOSS: 'modules.quang-cao.status.LOSS',
  BREAK_EVEN: 'modules.quang-cao.status.BREAK_EVEN',
  PROFIT_BELOW_TARGET: 'modules.quang-cao.status.PROFIT_BELOW_TARGET',
  PROFIT_AT_TARGET: 'modules.quang-cao.status.PROFIT_AT_TARGET',
  PROFIT: 'modules.quang-cao.status.PROFIT',
};

/** Khối kết quả chiến dịch đang chạy: trạng thái, chi thực tế, lãi hoặc lỗ mỗi đơn và mỗi ngày (AC 3, AC 4, AC 5). */
function Campaign({ result, status }: { result: QuangCaoResult; status: CampaignStatus }) {
  const theme = useTheme();
  const loss = status === 'LOSS';
  const good = status === 'PROFIT' || status === 'PROFIT_AT_TARGET';
  const background = loss ? theme.colors.negative : good ? theme.colors.tealTint : theme.colors.goldTint;
  const color = loss ? theme.colors.onPrimary : good ? theme.colors.tealText : theme.colors.goldText;
  const profit = result.profitAfterAds ?? 0;
  const daily = result.dailyProfitApprox;
  const line = (testID: string, label: TranslationKey, value: string, strong: boolean) => (
    <View style={styles.row}>
      <Text style={[theme.type.feeLine, styles.root, { color }]}>{t(label)}</Text>
      <Text testID={testID} style={[strong ? theme.type.rowValue : theme.type.feeAmount, { color }]}>
        {value}
      </Text>
    </View>
  );
  const content = (
    <View
      testID="quang-cao-campaign-result"
      accessibilityLiveRegion="polite"
      style={{
        backgroundColor: background,
        padding: theme.space.lg - 2,
        gap: theme.space.sm,
        ...(loss
          ? {
              borderRadius: theme.radius.card,
              borderWidth: theme.liquidGlass.rimWidth,
              borderColor: theme.glass.onPrimaryBorderColor,
              boxShadow: theme.liquidGlass.cardShadow,
            }
          : null),
      }}
    >
      <Text testID="quang-cao-status" style={[theme.type.bodyStrong, { color }]}>
        {t(STATUS_KEYS[status])}
      </Text>
      {line('quang-cao-actual-spend', 'modules.quang-cao.rows.actualSpend', formatMoney(result.actualSpendPerOrder ?? 0), false)}
      {line('quang-cao-profit-after', profit < 0 ? 'modules.quang-cao.rows.lossAfter' : 'modules.quang-cao.rows.profitAfter', formatSignedMoney(profit), true)}
      {daily !== null
        ? line(
            'quang-cao-daily',
            daily < 0 ? 'modules.quang-cao.rows.dailyLoss' : 'modules.quang-cao.rows.daily',
            t('modules.quang-cao.rows.approx', { amount: formatSignedMoney(daily).replace(/^\+/, '') }),
            true,
          )
        : null}
    </View>
  );
  if (loss) return content;
  return <LiquidGlassView variant="card">{content}</LiquidGlassView>;
}

/** Dòng báo không có kết quả (AC 6, AC 7): nền đỏ, nói cách sửa. */
function Notice({ text, testID }: { text: string; testID: string }) {
  const theme = useTheme();
  return (
    <View
      testID={testID}
      accessibilityLiveRegion="polite"
      style={{
        backgroundColor: theme.colors.negative,
        borderRadius: theme.radius.button,
        borderWidth: theme.liquidGlass.rimWidth,
        borderColor: theme.glass.onPrimaryBorderColor,
        boxShadow: theme.liquidGlass.cardShadow,
        paddingHorizontal: theme.space.cardX,
        paddingVertical: theme.space.md,
      }}
    >
      <Text style={[theme.type.notice, { color: theme.colors.onPrimary }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  stretch: { alignItems: 'stretch' },
  number: { fontVariant: ['tabular-nums'] },
  tall: { lineHeight: 42 },
  shareButton: { width: 120 },
});
