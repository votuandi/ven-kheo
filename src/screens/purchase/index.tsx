import { SymbolView } from 'expo-symbols';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { type PackId, type PurchaseOption } from '@/core/entitlements';
import { t, type TranslationKey } from '@/core/i18n';
import type { PaywallSource } from '@/core/paywall';
import type { PurchaseOutcome, StorePrices } from '@/core/purchases';
import { useServices } from '@/core/services';
import { fontFamilies, useTheme } from '@/theme';

const BENEFITS = ['records', 'logo', 'ads', 'backup'] as const;

/** Lý do một câu khi khôi phục không xong; ở lại màn để thử lại (AC 4). */
type Message = Extract<TranslationKey, 'purchase.unavailable' | 'purchase.restoreFailed' | 'purchase.nothingToRestore'>;

type FailedPurchase = Exclude<PurchaseOutcome, { kind: 'purchased' }>['kind'];

type Props = {
  source: PaywallSource;
  /** Mã module đã đầy chỗ lưu miễn phí, khi mở vì giới hạn bản ghi. */
  module?: string;
};

/**
 * Màn Mua gói (US-11, mockup 11): lý do mở, quyền lợi, hai gói mua một lần, khôi phục giao dịch.
 * Đóng màn (mua xong, Để sau, nút Đóng hay vuốt về) thì thao tác đang dở được hoàn tất nếu đã được phép (AC 2).
 * Mua hủy hoặc lỗi thì quay lại màn trước và báo lý do một câu ở đó (AC 3). Giá lấy từ store, không viết cứng (AC 7).
 * Đã có gói Người bán thì chỉ còn lựa chọn nâng lên Trọn bộ (AC 10).
 */
export function PurchaseScreen({ source, module }: Props) {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { analytics, entitlements, modules, notices, paywall, purchases } = useServices();
  const [options] = useState(() => entitlements.purchaseOptions());
  const [selected, setSelected] = useState<PurchaseOption | undefined>(options[0]);
  const [prices, setPrices] = useState<StorePrices>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  const shown = useRef(false);

  useEffect(() => {
    // Chỉ nơi mở và mã module, không tên sản phẩm hay số tiền (AC 11, quy tắc 6). Strict Mode chạy hiệu ứng hai
    // lần: ghi sự kiện một lần, và chỉ giải quyết thao tác đang dở khi màn thật sự đóng.
    if (!shown.current) {
      shown.current = true;
      analytics.track('paywall_shown', module ? { source, module } : { source });
    }
    paywall.retain();
    return () => paywall.release();
  }, [analytics, module, paywall, source]);

  useEffect(() => {
    let active = true;
    purchases
      .prices()
      .then((next) => active && setPrices(next))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [purchases]);

  const fullModule = source === 'record-limit' && module ? modules.get(module) : undefined;
  const limit = module ? entitlements.recordLimit(module) : null;

  const finish = (owned: readonly PackId[]) => {
    entitlements.grant(owned);
    router.back();
  };

  const buy = async () => {
    if (!selected) return;
    setBusy(true);
    setMessage(null);
    analytics.track('purchase_started', { pack: selected });
    const outcome = await purchases.purchase(selected).catch((): PurchaseOutcome => ({ kind: 'failed' }));
    setBusy(false);
    if (outcome.kind === 'purchased') {
      analytics.track('purchase_completed', { pack: selected });
      finish(outcome.owned);
      return;
    }
    const reason: FailedPurchase = outcome.kind;
    analytics.track('purchase_failed', { pack: selected, reason });
    // Quay lại màn trước, số đã nhập còn nguyên ở đó; lý do hiện ở màn trước (AC 3).
    notices.show(`purchase.${reason}`);
    router.back();
  };

  const restore = async () => {
    setBusy(true);
    setMessage(null);
    const outcome = await purchases.restore().catch(() => ({ kind: 'failed' as const }));
    setBusy(false);
    if (outcome.kind === 'restored') {
      if (outcome.owned.length > 0) finish(outcome.owned);
      else setMessage('purchase.nothingToRestore');
    } else {
      setMessage(outcome.kind === 'failed' ? 'purchase.restoreFailed' : 'purchase.unavailable');
    }
  };

  const selectedPrice = selected ? prices[selected] : undefined;
  const buyLabel = selected
    ? selectedPrice
      ? t('purchase.buyWithPrice', { action: t(`purchase.buy.${selected}`), price: selectedPrice })
      : t(`purchase.buy.${selected}`)
    : '';

  const onPrimary = { color: theme.colors.onPrimary };
  const muted = { color: theme.colors.onPrimaryMuted };

  return (
    <View testID="purchase-screen" style={[styles.root, { backgroundColor: theme.colors.primarySurface, paddingTop: insets.top }]}>
      <View style={[styles.closeRow, { paddingHorizontal: theme.space.sm }]}>
        <Pressable
          testID="purchase-close"
          accessibilityRole="button"
          accessibilityLabel={t('purchase.close')}
          onPress={() => router.back()}
          hitSlop={theme.space.sm}
          style={[styles.center, { width: theme.size.touchMin, height: theme.size.touchMin }]}
        >
          <SymbolView name={{ ios: 'xmark', android: 'close' }} tintColor={theme.colors.onPrimary} size={24} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: theme.space.screenX, paddingBottom: theme.space.lg, gap: theme.space.xl }}>
        <View style={{ gap: theme.space.sm }}>
          {fullModule && limit !== null ? (
            <Text
              testID="purchase-reason"
              style={[
                theme.type.badge,
                styles.pill,
                {
                  color: theme.colors.text,
                  backgroundColor: theme.colors.gold,
                  paddingHorizontal: theme.space.md - 2,
                  paddingVertical: theme.space.xs,
                  borderRadius: theme.radius.pill,
                },
              ]}
            >
              {t('purchase.full', { module: t(fullModule.title), limit })}
            </Text>
          ) : null}
          <Text accessibilityRole="header" style={[theme.type.screenTitleLarge, onPrimary]}>
            {t('purchase.headline')}
          </Text>
          <Text style={[theme.type.lead, muted]}>{t('purchase.subtitle')}</Text>
        </View>

        <View style={{ gap: theme.space.md }}>
          {BENEFITS.map((benefit) => (
            <View key={benefit} style={[styles.row, { gap: theme.space.md }]}>
              <SymbolView name={{ ios: 'checkmark', android: 'check' }} tintColor={theme.colors.gold} size={20} />
              <Text style={[theme.type.body, onPrimary, styles.root]}>{t(`purchase.benefits.${benefit}`)}</Text>
            </View>
          ))}
        </View>

        <View accessibilityRole="radiogroup" accessibilityLabel={t('purchase.choose')} style={{ gap: theme.space.sm + 2 }}>
          {options.length === 0 ? (
            <Text testID="purchase-owned-all" style={[theme.type.body, onPrimary]}>
              {t('purchase.ownedAll')}
            </Text>
          ) : null}
          {options.map((pack) => {
            const checked = pack === selected;
            const price = prices[pack];
            return (
              <Pressable
                key={pack}
                testID={`purchase-pack-${pack}`}
                accessibilityRole="radio"
                accessibilityState={{ checked }}
                accessibilityLabel={[t(`purchase.packs.${pack}.name`), price].filter(Boolean).join(', ')}
                onPress={() => setSelected(pack)}
                style={[
                  styles.row,
                  {
                    gap: theme.space.md + 2,
                    paddingHorizontal: theme.space.lg,
                    paddingVertical: theme.space.md + 2,
                    borderRadius: theme.radius.card,
                    borderWidth: theme.size.optionBorderWidth,
                    backgroundColor: checked ? theme.colors.onPrimary : theme.glass.onPrimaryFill,
                    borderColor: checked ? theme.colors.gold : theme.glass.onPrimaryFill,
                  },
                ]}
              >
                <SymbolView
                  name={checked ? { ios: 'largecircle.fill.circle', android: 'radio_button_checked' } : { ios: 'circle', android: 'radio_button_unchecked' }}
                  tintColor={checked ? theme.colors.primary : theme.colors.onPrimaryMuted}
                  size={24}
                />
                <View style={[styles.root, { gap: theme.space.xxs }]}>
                  <Text style={[theme.type.tileTitle, { color: checked ? theme.colors.text : theme.colors.onPrimary }]}>
                    {t(`purchase.packs.${pack}.name`)}
                  </Text>
                  <Text style={[theme.type.optionSummary, { color: checked ? theme.colors.textTertiary : theme.colors.onPrimaryMuted }]}>
                    {t(`purchase.packs.${pack}.summary`)}
                  </Text>
                </View>
                {price ? (
                  <Text testID={`purchase-price-${pack}`} style={[theme.type.priceTag, { color: checked ? theme.colors.text : theme.colors.onPrimary }]}>
                    {price}
                  </Text>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      <View style={{ paddingHorizontal: theme.space.xl, paddingBottom: insets.bottom + theme.space.lg, gap: theme.space.xs }}>
        {message ? (
          <Text testID="purchase-message" accessibilityLiveRegion="polite" style={[theme.type.notice, styles.centerText, onPrimary]}>
            {t(message)}
          </Text>
        ) : null}
        {selected ? (
          <Pressable
            testID="purchase-buy"
            accessibilityRole="button"
            accessibilityState={{ disabled: busy, busy }}
            disabled={busy}
            onPress={buy}
            android_ripple={{ color: theme.colors.goldDeep }}
            style={[
              styles.center,
              { minHeight: theme.size.primaryButtonHeight, borderRadius: theme.radius.button, backgroundColor: theme.colors.gold, opacity: busy ? 0.6 : 1 },
            ]}
          >
            <Text style={[theme.type.buttonLarge, { fontFamily: fontFamilies[700], color: theme.colors.text }]}>
              {buyLabel}
            </Text>
          </Pressable>
        ) : null}
        <TextButton testID="purchase-restore" label={t('purchase.restore')} onPress={restore} disabled={busy} color={theme.colors.onPrimary} />
        <TextButton testID="purchase-later" label={t('purchase.later')} onPress={() => router.back()} color={theme.colors.onPrimaryMuted} />
      </View>
    </View>
  );
}

function TextButton({ label, onPress, color, disabled, testID }: { label: string; onPress: () => void; color: string; disabled?: boolean; testID: string }) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.center, { minHeight: theme.size.touchMin }]}
    >
      <Text style={[theme.type.notice, { fontSize: 14, color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  closeRow: { flexDirection: 'row', justifyContent: 'flex-end' },
  row: { flexDirection: 'row', alignItems: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
  centerText: { textAlign: 'center' },
  pill: { alignSelf: 'flex-start', overflow: 'hidden' },
});
