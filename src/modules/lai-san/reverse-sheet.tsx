import { LiquidGlassSegmentedControl as SegmentedControl } from '@/components/liquid-glass-segmented-control';
import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { GlassCard } from '@/components/glass-card';
import { LiquidGlassView } from '@/components/liquid-glass';
import { MoneyInputRow } from '@/components/money-input-row';
import { Sheet } from '@/components/sheet';
import { t } from '@/core/i18n';
import { formatMoney, formatPercent, formatRateInput, formatRateTyping, formatSignedMoney, parseMoney, parseRateInput } from '@/core/money';
import { fontFamilies, useTheme } from '@/theme';

import { reverseLaiSan, type LaiSanCosts, type ReverseTarget } from './calc';
import { DEFAULT_TARGET_MARGIN, MARGIN_PRESETS } from './schema';

type Mode = 'margin' | 'profit';
const MODES: readonly Mode[] = ['margin', 'profit'];

type Props = {
  visible: boolean;
  onClose: () => void;
  /** Chi phí đang nhập ở màn Lãi sàn. `null` khi chưa nhập giá vốn (AC 6). */
  costs: LaiSanCosts | null;
  /** Đưa giá gợi ý về ô giá bán ở màn Lãi sàn (AC 5). */
  onUse: (price: number) => void;
};

/** Tấm tính ngược giá bán (US-04): nhập mức lãi mong muốn, app gợi ý giá bán từ chi phí đang mở. */
export function ReverseSheet({ visible, onClose, costs, onUse }: Props) {
  return (
    <Sheet visible={visible} onClose={onClose} title={t('modules.lai-san.reverse.title')} testID="reverse-sheet">
      {/* Chỉ dựng khi mở để mỗi lần mở lấy chi phí mới nhất của màn Lãi sàn. */}
      {visible ? costs ? <ReverseForm costs={costs} onUse={onUse} onClose={onClose} /> : <NeedCost onClose={onClose} /> : null}
    </Sheet>
  );
}

/** Chưa nhập giá vốn thì chưa tính ngược được (AC 6). */
function NeedCost({ onClose }: { onClose: () => void }) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.space.lg }}>
      <Text testID="reverse-need-cost" style={[theme.type.body, { color: theme.colors.textSecondary }]}>
        {t('modules.lai-san.reverse.needCost')}
      </Text>
      <Button testID="reverse-enter-cost" label={t('modules.lai-san.reverse.enterCost')} onPress={onClose} />
    </View>
  );
}

function ReverseForm({ costs, onUse, onClose }: { costs: LaiSanCosts; onUse: (price: number) => void; onClose: () => void }) {
  const theme = useTheme();
  const [mode, setMode] = useState<Mode>('margin');
  const [marginText, setMarginText] = useState(() => formatRateInput(DEFAULT_TARGET_MARGIN));
  const [profitText, setProfitText] = useState('');

  const target = readTarget(mode, marginText, profitText);
  const result = target ? reverseLaiSan(costs, target) : null;
  // Chi phí cố định và phí phần trăm không phụ thuộc mục tiêu; tính với mục tiêu 0 khi ô còn trống.
  const basis = result ?? reverseLaiSan(costs, { targetProfit: 0 });
  const muted = { color: theme.colors.textTertiary };

  return (
    <View style={{ gap: theme.space.lg }}>
      <Text style={[theme.type.body, { color: theme.colors.textSecondary }]}>{t('modules.lai-san.reverse.intro')}</Text>
      <LiquidGlassView variant="pill" contentStyle={{ padding: theme.space.xs }}>
        <SegmentedControl
          testID="reverse-mode"
          accessibilityLabel={t('modules.lai-san.reverse.modePicker')}
          values={MODES.map((m) => t(m === 'margin' ? 'modules.lai-san.reverse.byMargin' : 'modules.lai-san.reverse.byProfit'))}
          selectedIndex={MODES.indexOf(mode)}
          onChange={(event) => setMode(MODES[event.nativeEvent.selectedSegmentIndex] ?? 'margin')}
          tintColor={theme.colors.onPrimary}
          appearance="light"
          style={{ minHeight: theme.size.touchMin }}
        />
      </LiquidGlassView>
      {mode === 'margin' ? (
        <View style={{ gap: theme.space.sm }}>
          <MarginInput value={marginText} onChangeText={setMarginText} />
          <View style={[styles.row, { gap: theme.space.sm }]}>
            {MARGIN_PRESETS.map((rate) => {
              const text = formatRateInput(rate);
              const selected = parseRateInput(marginText) === rate;
              return (
                <Pressable
                  key={text}
                  testID={`reverse-preset-${text}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setMarginText(text)}
                  style={[
                    styles.preset,
                    {
                      minHeight: theme.size.touchMin,
                      borderRadius: theme.radius.pill,
                      borderWidth: theme.liquidGlass.rimWidth,
                      borderTopColor: selected ? theme.liquidGlass.pillSelectedTopBorder : theme.liquidGlass.rimColor,
                      borderLeftColor: selected ? theme.liquidGlass.pillSelectedBorder : theme.liquidGlass.sideRimColor,
                      borderRightColor: selected ? theme.liquidGlass.pillSelectedBorder : theme.liquidGlass.sideRimColor,
                      borderBottomColor: selected ? theme.liquidGlass.pillSelectedBottomBorder : theme.liquidGlass.bottomRimColor,
                      backgroundColor: selected ? theme.colors.primarySurface : theme.liquidGlass.pillFill,
                      boxShadow: selected ? theme.liquidGlass.pillSelectedShadow : theme.liquidGlass.pillShadow,
                    },
                  ]}
                >
                  <Text style={[theme.type.compactTitle, { color: selected ? theme.colors.onPrimary : theme.colors.text }]}>
                    {formatPercent(rate)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : (
        <GlassCard>
          <MoneyInputRow
            testID="reverse-profit"
            label={t('modules.lai-san.reverse.targetProfit')}
            value={profitText}
            onChangeText={setProfitText}
            emphasis="primary"
            placeholder={t('modules.lai-san.fields.placeholder')}
          />
        </GlassCard>
      )}
      <LiquidGlassView variant="card" contentStyle={{ paddingHorizontal: theme.space.cardX, paddingVertical: theme.space.md, gap: theme.space.sm }}>
        <View style={styles.row}>
          <Text style={[theme.type.feeLine, styles.grow, muted]}>{t('modules.lai-san.reverse.fixedCost')}</Text>
          <Text testID="reverse-fixed-cost" style={[theme.type.feeAmount, { color: theme.colors.text }]}>
            {formatMoney(basis.fixedCost)}
          </Text>
        </View>
        <View style={styles.row}>
          <Text style={[theme.type.feeLine, styles.grow, muted]}>{t('modules.lai-san.reverse.percentFees')}</Text>
          <Text testID="reverse-percent-fees" style={[theme.type.feeAmount, { color: theme.colors.text }]}>
            {formatPercent(basis.percentFees)}
          </Text>
        </View>
      </LiquidGlassView>
      <View
        testID="reverse-result"
        accessibilityLiveRegion="polite"
        style={{
          backgroundColor: theme.colors.primarySurface,
          borderRadius: theme.radius.card,
          borderWidth: theme.liquidGlass.rimWidth,
          borderTopColor: theme.liquidGlass.rimColor,
          borderLeftColor: theme.liquidGlass.sideRimColor,
          borderRightColor: theme.liquidGlass.sideRimColor,
          borderBottomColor: theme.liquidGlass.bottomRimColor,
          paddingHorizontal: theme.space.lg,
          paddingVertical: theme.space.lg,
          gap: theme.space.xs,
          boxShadow: theme.elevation.raised,
        }}
      >
        <Text style={[theme.type.resultLabel, { color: theme.colors.onPrimaryMuted }]}>{t('modules.lai-san.reverse.suggested')}</Text>
        {result?.ok ? (
          <>
            <Text
              testID="reverse-price"
              adjustsFontSizeToFit
              numberOfLines={1}
              style={[theme.type.display, styles.number, { color: theme.colors.onPrimary }]}
            >
              {formatMoney(result.suggestedPrice)}
            </Text>
            <View style={[styles.row, { gap: theme.space.lg }]}>
              <Text testID="reverse-profit-result" style={[theme.type.feeLine, { color: theme.colors.onPrimary }]}>
                {t('modules.lai-san.reverse.profit')}{' '}
                <Text style={[styles.number, { fontFamily: fontFamilies[600], color: theme.colors.onPrimaryHighlight }]}>
                  {formatSignedMoney(result.profit)}
                </Text>
              </Text>
              <Text testID="reverse-margin-result" style={[theme.type.feeLine, { color: theme.colors.onPrimary }]}>
                {t('modules.lai-san.reverse.margin')}{' '}
                <Text style={[styles.number, { fontFamily: fontFamilies[600], color: theme.colors.onPrimaryHighlight }]}>
                  {result.marginPercent === null ? '' : formatPercent(result.marginPercent / 100)}
                </Text>
              </Text>
            </View>
            {result.rawPrice < result.suggestedPrice ? (
              <Text testID="reverse-rounded" style={[theme.type.caption, { color: theme.colors.onPrimaryMuted }]}>
                {t('modules.lai-san.reverse.roundedFrom', { amount: formatMoney(result.rawPrice) })}
              </Text>
            ) : null}
          </>
        ) : (
          // Không có nghiệm (AC 3) hoặc chưa nhập mục tiêu: chỉ có chữ, không có con số.
          <Text testID="reverse-message" style={[theme.type.bodyStrong, { color: theme.colors.onPrimary }]}>
            {t(result ? 'modules.lai-san.reverse.noPrice' : 'modules.lai-san.reverse.needTarget')}
          </Text>
        )}
      </View>
      <View style={{ gap: theme.space.xs }}>
        <Button
          testID="reverse-use"
          variant="accent"
          label={t('modules.lai-san.reverse.use')}
          disabled={!result?.ok}
          onPress={() => {
            if (result?.ok) onUse(result.suggestedPrice);
          }}
        />
        <Pressable
          testID="reverse-close"
          accessibilityRole="button"
          onPress={onClose}
          style={[styles.center, { minHeight: theme.size.touchMin }]}
        >
          <Text style={[theme.type.rowTitle, { color: theme.colors.text }]}>{t('modules.lai-san.reverse.close')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** Mục tiêu đang nhập, hoặc `null` khi ô còn trống hay sai dạng. */
function readTarget(mode: Mode, marginText: string, profitText: string): ReverseTarget | null {
  if (mode === 'margin') {
    const rate = parseRateInput(marginText);
    return rate === null ? null : { targetMargin: rate };
  }
  const amount = parseMoney(profitText);
  return amount === null ? null : { targetProfit: amount };
}

/** Ô biên lãi mong muốn: nhãn bên trái, số lớn bên phải kèm dấu %. Viền đậm vì đây là ô duy nhất cần nhập. */
function MarginInput({ value, onChangeText }: { value: string; onChangeText: (text: string) => void }) {
  const theme = useTheme();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const label = t('modules.lai-san.reverse.targetMargin');
  return (
    <LiquidGlassView variant="card">
      <Pressable
        accessible={false}
        onPress={() => input.current?.focus()}
        style={[
          styles.row,
          {
            minHeight: theme.size.rowMinHeight,
            gap: theme.space.md,
            paddingHorizontal: theme.space.lg,
            paddingVertical: theme.space.md,
            borderRadius: theme.radius.card,
            borderWidth: 2,
            borderColor: theme.colors.primary,
          },
        ]}
      >
        <Text style={[theme.type.rowTitle, styles.grow, { color: theme.colors.text }]}>{label}</Text>
        <TextInput
          ref={input}
          testID="reverse-margin"
          accessibilityLabel={label}
          value={value}
          onChangeText={(text) => onChangeText(formatRateTyping(text))}
          keyboardType="decimal-pad"
          inputMode="decimal"
          placeholder="0"
          placeholderTextColor={theme.colors.textTertiary}
          selectionColor={theme.colors.primary}
          style={[theme.type.screenTitle, styles.number, styles.input, { color: theme.colors.text }]}
        />
        <Text style={[theme.type.screenTitle, { color: theme.colors.text }]}>{t('modules.lai-san.fees.unitPercent')}</Text>
      </Pressable>
    </LiquidGlassView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  preset: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  number: { fontVariant: ['tabular-nums'] },
  input: { paddingVertical: 0, textAlign: 'right', minWidth: 48 },
});
