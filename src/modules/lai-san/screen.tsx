import { SegmentedControl } from '@expo/ui/community/segmented-control';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from 'react-native';

import { GlassCard } from '@/components/glass-card';
import { MoneyInputRow } from '@/components/money-input-row';
import { ResultPanel } from '@/components/result-panel';
import { formatFeeDate, type FeeTable, type PlatformFees } from '@/core/fee-table';
import { t } from '@/core/i18n';
import type { ModuleScreenProps } from '@/core/module-registry';
import { formatMoney, formatMoneyInput, formatPercent, formatSignedMoney, parseMoneyOrZero } from '@/core/money';
import type { SavedRecord } from '@/core/records';
import { useFeeState, useServices } from '@/core/services';
import { useTheme } from '@/theme';

import { calcLaiSan, type LaiSanResult } from './calc';
import { FeeCard } from './fee-card';
import { resolveFees, type FeeOverrides, type FeeRow } from './fees';
import { EMPTY_TEXTS, FIELDS, isMoneyField, MODULE_ID, PLATFORM_KEY, type MoneyField, type MoneyTexts } from './schema';

function initialTexts(record: SavedRecord | undefined): MoneyTexts {
  const texts = { ...EMPTY_TEXTS };
  if (!record) return texts;
  for (const [key, value] of Object.entries(record.inputs)) {
    if (isMoneyField(key) && typeof value === 'number') texts[key] = formatMoneyInput(String(value));
  }
  return texts;
}

function findPlatform(table: FeeTable, id: string | undefined): PlatformFees {
  return table.platforms.find((p) => p.id === id) ?? table.platforms[0];
}

/** Màn Lãi sàn (US-03): chọn sàn, nhập giá, xem phí sàn và lãi thật mỗi đơn. */
export function LaiSanScreen({ recordId }: ModuleScreenProps) {
  const theme = useTheme();
  const router = useRouter();
  const { analytics, records } = useServices();
  // Bản mới tải về ở nền thì màn vẽ lại với mức mới; mức người dùng đã sửa giữ nguyên (US-10, AC 2, AC 7).
  const { table } = useFeeState();
  const [record] = useState(() => (recordId ? records.get(recordId) : undefined));
  const [platformId, setPlatformId] = useState(() => {
    const saved = record?.inputs[PLATFORM_KEY];
    return findPlatform(table, typeof saved === 'string' ? saved : undefined).id;
  });
  const [texts, setTexts] = useState<MoneyTexts>(() => initialTexts(record));
  // Mức phí sửa tay giữ riêng cho từng sàn, để đổi qua lại không mất (AC 5, AC 6).
  const [overrides, setOverrides] = useState<Readonly<Record<string, FeeOverrides>>>({});
  const [editingFees, setEditingFees] = useState(false);
  const [showLines, setShowLines] = useState(false);

  const platform = findPlatform(table, platformId);
  const rows = resolveFees(platform.fees, overrides[platform.id] ?? {});
  const money = (field: MoneyField) => parseMoneyOrZero(texts[field]);
  // Tính lại ngay trong lần vẽ khi một ô đổi, không cần nút Tính (AC 3). Ô bỏ trống tính là 0 (AC 2).
  const result = calcLaiSan({
    price: money('price'),
    cost: money('cost'),
    voucher: money('voucher'),
    adsPerOrder: money('adsPerOrder'),
    packaging: money('packaging'),
    fees: rows.map((row) => row.fee),
  });
  const hasResult = money('price') > 0;
  const completed = hasResult && texts.cost !== '';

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
    <KeyboardAvoidingView behavior="padding" style={[styles.root, { backgroundColor: theme.colors.background }]}>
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
        <SegmentedControl
          testID="lai-san-platform"
          accessibilityLabel={t('modules.lai-san.platformPicker')}
          values={table.platforms.map((p) => p.name)}
          selectedIndex={table.platforms.findIndex((p) => p.id === platform.id)}
          onChange={(event) => {
            const next = table.platforms[event.nativeEvent.selectedSegmentIndex];
            if (next) setPlatformId(next.id);
          }}
          tintColor={theme.colors.onPrimary}
          appearance="light"
          style={{ minHeight: theme.size.touchMin }}
        />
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
      </ScrollView>
      <Result result={result} rows={rows} texts={texts} hasResult={hasResult} showLines={showLines} onToggleLines={() => setShowLines((v) => !v)} />
    </KeyboardAvoidingView>
  );
}

type ResultProps = {
  result: LaiSanResult;
  rows: readonly FeeRow[];
  texts: MoneyTexts;
  hasResult: boolean;
  showLines: boolean;
  onToggleLines: () => void;
};

function Result({ result, rows, texts, hasResult, showLines, onToggleLines }: ResultProps) {
  const theme = useTheme();
  const muted = { color: theme.colors.onPrimaryMuted };

  if (!hasResult) {
    // Giá bán bằng 0 hoặc bỏ trống: hướng dẫn thay cho con số (AC 7).
    return <ResultPanel testID="lai-san-result" label={t('modules.lai-san.result.profit')} message={t('modules.lai-san.result.needPrice')} />;
  }

  const margin = result.marginPercent === null ? '' : formatPercent(result.marginPercent / 100);
  return (
    <ResultPanel
      testID="lai-san-result"
      tone={result.isLoss ? 'negative' : 'default'}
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
  line: { flexDirection: 'row', alignItems: 'center' },
  number: { fontVariant: ['tabular-nums'] },
});
