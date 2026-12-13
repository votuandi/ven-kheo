import { LiquidGlassSegmentedControl as SegmentedControl } from '@/components/liquid-glass-segmented-control';
import { useRouter } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { GlassCard } from '@/components/glass-card';
import { LiquidGlassView } from '@/components/liquid-glass';
import { ModuleBackdrop } from '@/components/module-backdrop';
import { ModuleMascotBanner } from '@/components/module-mascot';
import { MoneyInputRow } from '@/components/money-input-row';
import { NameSheet } from '@/components/name-sheet';
import { ResultPanel } from '@/components/result-panel';
import { useSaveGate } from '@/hooks/use-save-gate';
import { formatFeeDate } from '@/core/fee-table';
import { fromPriceParams, toAdsParams, toCostsParams } from '@/core/handoff';
import { t } from '@/core/i18n';
import type { ModuleScreenProps } from '@/core/module-registry';
import { formatMoney, formatMoneyInput, formatPercent, formatSignedMoney, parseMoneyOrZero } from '@/core/money';
import type { RecordDraft } from '@/core/records';
import { toShareParams } from '@/core/share';
import { useFeeState, usePreference, useServices } from '@/core/services';
import { fontFamilies, useTheme } from '@/theme';

import { adsHandoff } from './ads';
import type { LaiSanCosts, LaiSanResult } from './calc';
import { FeeCard } from './fee-card';
import type { FeeOverrides, FeeRow } from './fees';
import { PlatformManagerSheet } from './platform-sheet';
import { deletePlatform, PLATFORMS_KEY, resolvePlatforms, upsertPlatform } from './platforms';
import { promoHandoff } from './promo';
import { ReverseSheet } from './reverse-sheet';
import { laiSanShare } from './share';
import { computeLaiSan, findPlatform, fromRecordInputs, summarizeRecord, toRecordInputs } from './record';
import { EMPTY_TEXTS, FIELDS, MODULE_ID, type MoneyField, type MoneyTexts } from './schema';

/** Lãi lúc lưu và lãi tính lại bằng bảng phí hiện hành, khi bảng phí đã đổi từ lần lưu (US-08, AC 3). */
type FeeChangeNotice = { before: number; after: number };

/** Màn Lãi sàn (US-03): chọn sàn, nhập giá, xem phí sàn và lãi thật mỗi đơn. */
export function LaiSanScreen({ recordId, params }: ModuleScreenProps) {
  const theme = useTheme();
  const router = useRouter();
  const { analytics, preferences, records } = useServices();
  const gateSave = useSaveGate();
  // Bản mới tải về ở nền thì màn vẽ lại với mức mới; mức người dùng đã sửa giữ nguyên (US-10, AC 2, AC 7).
  const { table: baseTable } = useFeeState();
  const customPlatformsRaw = usePreference(PLATFORMS_KEY);
  const platforms = resolvePlatforms(customPlatformsRaw, baseTable.platforms);
  const table = { ...baseTable, platforms };
  // Mở lại bản ghi: số đã nhập, sàn và mức phí đã sửa như lúc lưu; kết quả tính lại bằng bảng phí hiện hành (US-08, AC 2).
  const [opened] = useState(() => {
    const record = recordId ? records.get(recordId) : undefined;
    if (!record) return null;
    const state = fromRecordInputs(record.inputs);
    const feeChanged = record.feeVersion !== undefined && record.feeVersion !== table.version;
    const notice: FeeChangeNotice | null = feeChanged ? { before: record.headline.value, after: summarizeRecord(record.inputs, table).value } : null;
    return { record, state, notice };
  });
  const [platformId, setPlatformId] = useState(() => findPlatform(table, opened?.state.platformId).id);
  // Mở từ module khác với giá bán và giá vốn đã có, ví dụ Giá handmade (US-07, AC 9).
  const [handoff] = useState(() => (opened ? null : fromPriceParams(params)));
  const [texts, setTexts] = useState<MoneyTexts>(
    () =>
      opened?.state.texts ??
      (handoff
        ? // Giá bán 0 là module gửi chưa có giá bán (Nhập hàng, US-14): để trống cho người dùng nhập.
          { ...EMPTY_TEXTS, price: handoff.price > 0 ? formatMoneyInput(String(handoff.price)) : '', cost: formatMoneyInput(String(handoff.cost)) }
        : { ...EMPTY_TEXTS }),
  );
  // Mức phí sửa tay giữ riêng cho từng sàn, để đổi qua lại không mất (AC 5, AC 6).
  const [overrides, setOverrides] = useState<Readonly<Record<string, FeeOverrides>>>(() =>
    opened ? { [platformId]: opened.state.overrides } : {},
  );
  const [editingFees, setEditingFees] = useState(false);
  const [showLines, setShowLines] = useState(false);
  // Bản ghi đang sửa: bản vừa mở hoặc bản vừa lưu trên màn này.
  const [current, setCurrent] = useState(() => (opened ? { id: opened.record.id, name: opened.record.name } : null));
  const [feeNotice, setFeeNotice] = useState(() => opened?.notice ?? null);
  const [saving, setSaving] = useState(false);
  const [reversing, setReversing] = useState(false);
  const [managingPlatforms, setManagingPlatforms] = useState(false);

  // Tính lại ngay trong lần vẽ khi một ô đổi, không cần nút Tính (AC 3). Ô bỏ trống tính là 0 (AC 2).
  const { platform, rows, result } = computeLaiSan(table, { platformId, texts, overrides: overrides[platformId] ?? {} });
  const money = (field: MoneyField) => parseMoneyOrZero(texts[field]);
  const hasResult = money('price') > 0;
  const completed = hasResult && texts.cost !== '';
  const inputs = toRecordInputs(platform.id, texts, overrides[platform.id] ?? {});
  const inputsKey = JSON.stringify(inputs);
  const [savedKey, setSavedKey] = useState(() => (opened ? JSON.stringify(toRecordInputs(platformId, opened.state.texts, opened.state.overrides)) : null));
  const upToDate = savedKey === inputsKey;
  // Tấm tính ngược dùng đúng chi phí và mức phí đang mở; chưa nhập giá vốn thì yêu cầu nhập trước (US-04, AC 6).
  const reverseCosts: LaiSanCosts | null =
    texts.cost === ''
      ? null
      : {
          cost: money('cost'),
          voucher: money('voucher'),
          adsPerOrder: money('adsPerOrder'),
          packaging: money('packaging'),
          fees: rows.map((row) => row.fee),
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
    const draft: RecordDraft = {
      moduleId: MODULE_ID,
      name,
      detail: platform.name,
      feeVersion: table.version,
      inputs,
      headline: { value: result.profit, kind: 'profit' },
    };
    const saved = (mode === 'overwrite' && current ? records.update(current.id, draft) : undefined) ?? records.create(draft);
    // Chỉ mã module, không tên hay số tiền (AC 10).
    analytics.track('record_saved', { module: MODULE_ID });
    setCurrent({ id: saved.id, name: saved.name });
    setSavedKey(inputsKey);
    setFeeNotice(null);
    setSaving(false);
  };

  useEffect(() => {
    if (!completed) return;
    // Chỉ mã module và mã sàn, không số tiền (quy tắc 6).
    analytics.trackOnce(`calc_completed:${MODULE_ID}`, 'calc_completed', { module: MODULE_ID, platform: platformId });
  }, [analytics, completed, platformId]);

  const setText = (field: MoneyField) => (text: string) => setTexts((prev) => ({ ...prev, [field]: text }));
  const setFee = (code: string, text: string) =>
    setOverrides((prev) => ({ ...prev, [platform.id]: { ...prev[platform.id], [code]: text } }));
  const restoreFee = (code: string) =>
    setOverrides((prev) => {
      const { [code]: _removed, ...rest } = prev[platform.id] ?? {};
      return { ...prev, [platform.id]: rest };
    });

  return (
    // Bàn phím đẩy khối kết quả lên, để con số luôn thấy được khi đang nhập.
    <KeyboardAvoidingView behavior="padding" style={[styles.root, { backgroundColor: theme.colors.freshStart }]}>
      <ModuleBackdrop variant="fresh" />
      <ScrollView
        style={styles.root}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          paddingHorizontal: theme.space.screenX,
          paddingTop: theme.space.xs,
          paddingBottom: theme.space.xl,
          gap: theme.space.md,
        }}
      >
        <ModuleMascotBanner
          mascot="both"
          motion="cheer"
          mood={hasResult ? (result.profit < 0 ? 'negative' : 'positive') : 'default'}
          title={t('modules.lai-san.title')}
          subtitle={t('modules.lai-san.summary')}
          badge={platform.name}
        />
        {feeNotice ? <FeeChangedNotice notice={feeNotice} /> : null}
        <View style={{ gap: theme.space.xs }}>
          <SegmentedControl
            testID="lai-san-platform"
            accent="green"
            accessibilityLabel={t('modules.lai-san.platformPicker')}
            values={table.platforms.map((p) => p.name)}
            selectedIndex={Math.max(0, table.platforms.findIndex((p) => p.id === platform.id))}
            onChange={(event) => {
              const next = table.platforms[event.nativeEvent.selectedSegmentIndex];
              if (next) setPlatformId(next.id);
            }}
            style={{ minHeight: theme.size.touchMin }}
          />
          <Pressable
            testID="lai-san-manage-platforms"
            accessibilityRole="button"
            onPress={() => setManagingPlatforms(true)}
            style={styles.manageBtn}
          >
            <Text style={[theme.type.caption, { color: theme.colors.link }]}>{t('modules.lai-san.platforms.manage')}</Text>
          </Pressable>
        </View>
        <GlassCard separated testID="lai-san-inputs">
          {FIELDS.map((field) => (
            <MoneyInputRow
              key={field.key}
              testID={`lai-san-${field.key}`}
              label={t(field.label)}
              value={texts[field.key]}
              onChangeText={setText(field.key)}
              emphasis={field.required ? 'primary' : 'secondary'}
              placeholder={t('modules.lai-san.fields.placeholder')}
            />
          ))}
        </GlassCard>
        <FeeCard
          platformName={platform.name}
          updatedAt={formatFeeDate(table.updatedAt)}
          rows={rows}
          amounts={result.feeLines.map((line) => line.amount)}
          editing={editingFees}
          onToggleEditing={() => setEditingFees((v) => !v)}
          onChangeFee={setFee}
          onRestoreFee={restoreFee}
          onOpenTable={() => router.push('/fees')}
        />
        {completed && reverseCosts ? (
          <Button
            testID="lai-san-promo"
            variant="outline"
            label={t('modules.lai-san.promo')}
            // Mở Khuyến mãi với giá và chi phí đang có, qua tham số điều hướng (US-05, AC 6).
            onPress={() =>
              router.push({
                pathname: '/module/[id]',
                params: { id: 'khuyen-mai', ...toCostsParams(promoHandoff({ ...reverseCosts, price: money('price') }, platform.name, current?.name)) },
              })
            }
          />
        ) : null}
        {completed && reverseCosts ? (
          <Button
            testID="lai-san-ads"
            variant="outline"
            label={t('modules.lai-san.ads')}
            // Mở Quảng cáo với giá bán và lãi trước quảng cáo, qua tham số điều hướng (US-06).
            onPress={() =>
              router.push({
                pathname: '/module/[id]',
                params: { id: 'quang-cao', ...toAdsParams(adsHandoff({ ...reverseCosts, price: money('price') }, current?.name)) },
              })
            }
          />
        ) : null}
      </ScrollView>
      <Result
        result={result}
        rows={rows}
        texts={texts}
        hasResult={hasResult}
        showLines={showLines}
        onToggleLines={() => setShowLines((v) => !v)}
        actions={
          <>
            {hasResult ? (
              <Button
                testID="lai-san-save"
                variant="accent"
                label={t(upToDate ? 'record.savedLabel' : 'record.save')}
                onPress={() => setSaving(true)}
                style={styles.root}
              />
            ) : null}
            {hasResult ? (
              <Button
                testID="lai-san-share"
                variant="outlineOnPrimary"
                label={t('share.open')}
                // Ảnh dựng từ đúng kết quả đang hiện (US-09, AC 1, AC 3).
                onPress={() =>
                  router.push({
                    pathname: '/share',
                    params: toShareParams(laiSanShare({ result, texts, platformName: platform.name, name: current?.name ?? handoff?.name })),
                  })
                }
                style={styles.root}
              />
            ) : null}
            <Button
              testID="lai-san-reverse"
              variant="outlineOnPrimary"
              label={t('modules.lai-san.reverse.open')}
              onPress={() => setReversing(true)}
              style={styles.root}
            />
          </>
        }
      />
      <ReverseSheet
        visible={reversing}
        onClose={() => setReversing(false)}
        costs={reverseCosts}
        onUse={(price) => {
          // Giá gợi ý vào ô giá bán; kết quả ở màn này tính lại ngay trong lần vẽ sau (US-04, AC 5).
          setTexts((prev) => ({ ...prev, price: formatMoneyInput(String(price)) }));
          setReversing(false);
        }}
      />
      <PlatformManagerSheet
        visible={managingPlatforms}
        platforms={table.platforms}
        updatedAt={table.updatedAt}
        hasCustom={Array.isArray(customPlatformsRaw)}
        onUpsert={(nextPlatform) => {
          const nextList = upsertPlatform(table.platforms, nextPlatform);
          preferences.set(PLATFORMS_KEY, nextList);
          setPlatformId(nextPlatform.id);
        }}
        onDelete={(id) => {
          const nextList = deletePlatform(table.platforms, id);
          if (!nextList) return false;
          preferences.set(PLATFORMS_KEY, nextList);
          if (platformId === id && nextList[0]) setPlatformId(nextList[0].id);
          return true;
        }}
        onReset={() => {
          preferences.set(PLATFORMS_KEY, null);
          setPlatformId(baseTable.platforms[0].id);
        }}
        onClose={() => setManagingPlatforms(false)}
      />
      <NameSheet
        testID="save-sheet"
        visible={saving}
        onClose={() => setSaving(false)}
        title={t('record.saveTitle')}
        // Đang sửa một bản ghi đã lưu: hỏi lưu đè hay lưu thành bản mới (AC 4).
        hint={current ? t('record.overwriteHint', { name: current.name }) : undefined}
        initialName={current?.name ?? handoff?.name ?? ''}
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

/** Báo bảng phí đã đổi từ lần lưu và mức chênh lệch lãi (US-08, AC 3). */
function FeeChangedNotice({ notice }: { notice: FeeChangeNotice }) {
  const theme = useTheme();
  const delta = notice.after - notice.before;
  return (
    <LiquidGlassView testID="lai-san-fee-changed" variant="card" radius={theme.radius.button}>
      <View
        accessibilityRole="alert"
        style={{ backgroundColor: theme.colors.goldTint, paddingHorizontal: theme.space.cardX, paddingVertical: theme.space.md, gap: theme.space.xxs }}
      >
        <Text style={[theme.type.notice, { fontFamily: fontFamilies[600], color: theme.colors.goldText }]}>{t('modules.lai-san.feeChanged.title')}</Text>
        <Text testID="lai-san-fee-changed-delta" style={[theme.type.notice, { color: theme.colors.goldText }]}>
          {delta === 0
            ? t('modules.lai-san.feeChanged.same')
            : t('modules.lai-san.feeChanged.delta', {
                delta: formatSignedMoney(delta),
                before: formatSignedMoney(notice.before),
                after: formatSignedMoney(notice.after),
              })}
        </Text>
      </View>
    </LiquidGlassView>
  );
}

type ResultProps = {
  actions: ReactNode;
  result: LaiSanResult;
  rows: readonly FeeRow[];
  texts: MoneyTexts;
  hasResult: boolean;
  showLines: boolean;
  onToggleLines: () => void;
};

function Result({ result, rows, texts, hasResult, showLines, onToggleLines, actions }: ResultProps) {
  const theme = useTheme();
  const muted = { color: theme.colors.onPrimaryMuted };

  if (!hasResult) {
    // Giá bán bằng 0 hoặc bỏ trống: hướng dẫn thay cho con số (AC 7).
    return (
      <ResultPanel
        testID="lai-san-result"
        accent="green"
        label={t('modules.lai-san.result.profit')}
        message={t('modules.lai-san.result.needPrice')}
        actions={actions}
      />
    );
  }

  const margin = result.marginPercent === null ? '' : formatPercent(result.marginPercent / 100);
  return (
    <ResultPanel
      testID="lai-san-result"
      tone={result.isLoss ? 'negative' : 'default'}
      accent="green"
      label={t(result.isLoss ? 'modules.lai-san.result.loss' : 'modules.lai-san.result.profit')}
      value={formatSignedMoney(result.profit)}
      secondary={{ label: t('modules.lai-san.result.margin'), value: margin }}
      onPress={onToggleLines}
      expanded={showLines}
      summary={
        <>
          <Text testID="lai-san-total-cost" style={[theme.type.resultLabel, styles.root, muted]}>
            {t('modules.lai-san.result.totalCost', { amount: formatMoney(result.totalCost) })}
          </Text>
          <Text style={[theme.type.resultLabel, muted]}>
            {t(showLines ? 'modules.lai-san.result.hideLines' : 'modules.lai-san.result.showLines')}
          </Text>
        </>
      }
      details={showLines ? <Lines result={result} rows={rows} texts={texts} /> : null}
      actions={actions}
    />
  );
}

/** Từng dòng cộng trừ ra lãi, để người dùng tự kiểm. */
function Lines({ result, rows, texts }: { result: LaiSanResult; rows: readonly FeeRow[]; texts: MoneyTexts }) {
  const theme = useTheme();
  const lines: { key: string; label: string; amount: number }[] = [];
  for (const field of FIELDS) {
    const value = parseMoneyOrZero(texts[field.key]);
    if (field.key === 'price') lines.push({ key: field.key, label: t(field.label), amount: value });
    else if (field.required || value !== 0) lines.push({ key: field.key, label: t(field.label), amount: -value });
    if (field.key === 'cost') {
      rows.forEach((row, index) => {
        lines.push({ key: `fee-${row.rule.code}`, label: row.rule.name, amount: -(result.feeLines[index]?.amount ?? 0) });
      });
    }
  }
  const text = { color: theme.colors.onPrimaryMuted };

  return (
    <View testID="lai-san-lines" style={{ gap: theme.space.xs, paddingTop: theme.space.sm, borderTopWidth: theme.glass.onPrimaryBorderWidth, borderTopColor: theme.glass.onPrimaryBorderColor }}>
      {lines.map((line) => (
        <View key={line.key} style={styles.line}>
          <Text style={[theme.type.resultLabel, styles.root, text]}>{line.label}</Text>
          <Text testID={`lai-san-line-${line.key}`} style={[theme.type.resultLabel, styles.number, text]}>
            {formatSignedMoney(line.amount)}
          </Text>
        </View>
      ))}
      <View style={styles.line}>
        <Text style={[theme.type.bodyStrong, styles.root, { color: theme.colors.onPrimary }]}>
          {t(result.isLoss ? 'modules.lai-san.result.lineLoss' : 'modules.lai-san.result.lineProfit')}
        </Text>
        <Text style={[theme.type.bodyStrong, styles.number, { color: theme.colors.onPrimary }]}>{formatSignedMoney(result.profit)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  manageBtn: { alignSelf: 'flex-end', paddingVertical: 2, paddingHorizontal: 4 },
  line: { flexDirection: 'row', alignItems: 'center' },
  number: { fontVariant: ['tabular-nums'] },
});
