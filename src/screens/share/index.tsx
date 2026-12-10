import { SymbolView } from 'expo-symbols';
import { useRouter } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ShareCard } from '@/components/share-card';
import { t } from '@/core/i18n';
import { paywallHref } from '@/core/paywall';
import { useEntitlement, useServices } from '@/core/services';
import { formatShareDate, hasCostLine, hideCost, type ShareContent } from '@/core/share';
import { useTheme } from '@/theme';

/** Khung ảnh xem trước rộng tối đa bằng mockup 09 tính trên màn 390 pt; màn hẹp thì co lại. */
const PREVIEW_MAX_WIDTH = 320;

type Status = { kind: 'saved' } | { kind: 'denied' } | { kind: 'failed' } | null;

/**
 * Màn chia sẻ kết quả thành ảnh (US-09): xem trước tấm ảnh, ẩn giá vốn, bỏ logo (gói trả phí),
 * mở bảng chia sẻ của hệ điều hành hoặc lưu vào thư viện ảnh.
 */
export function ShareScreen({ content }: { content: ShareContent | null }) {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const { ads, analytics, entitlements, imageExport, now, paywall } = useServices();
  const canRemoveLogo = useEntitlement('removeLogo');
  const card = useRef<ComponentRef<typeof View>>(null);
  const [date] = useState(() => formatShareDate(now()));
  const [hidingCost, setHidingCost] = useState(false);
  const [removingLogo, setRemovingLogo] = useState(false);
  // Thưởng của quảng cáo có thưởng: đúng một ảnh kế tiếp không logo (US-11, AC 8).
  const [rewarded, setRewarded] = useState(false);
  const [watching, setWatching] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  if (!content) {
    return (
      <View style={[styles.root, { backgroundColor: theme.colors.primaryDeep, padding: theme.space.screenX }]}>
        <Text style={[theme.type.body, { color: theme.colors.onPrimary }]}>{t('module.notFound')}</Text>
      </View>
    );
  }

  const lines = hidingCost ? hideCost(content.lines, t('share.otherCosts')) : content.lines;
  const previewWidth = Math.min(PREVIEW_MAX_WIDTH, windowWidth - 2 * (theme.space.xxl + theme.space.lg));

  // Mở màn Mua gói; mua xong thì bật luôn Bỏ logo (US-11, AC 2).
  const unlockLogo = () => {
    paywall.hold({ canResume: () => entitlements.has('removeLogo'), resume: () => setRemovingLogo(true) });
    router.push(paywallHref('remove-logo'));
  };

  const watchAd = async () => {
    setWatching(true);
    const outcome = await ads.showRewarded().catch(() => 'unavailable' as const);
    setWatching(false);
    // Bỏ ngang hay không tải được thì không thưởng (AC 8).
    if (outcome === 'rewarded') setRewarded(true);
  };

  // Chụp đúng khung đang xem trước, rồi chia sẻ hoặc lưu. Sự kiện chỉ mang mã module và kiểu (AC 8).
  const run = async (kind: 'share' | 'save') => {
    setBusy(true);
    setStatus(null);
    try {
      const uri = await imageExport.capture(card);
      if (kind === 'share') {
        await imageExport.share(uri);
        setRewarded(false);
      } else if ((await imageExport.save(uri)) === 'denied') {
        setStatus({ kind: 'denied' });
        return;
      } else {
        setStatus({ kind: 'saved' });
        setRewarded(false);
      }
      analytics.track('result_shared', { module: content.moduleId, kind });
    } catch {
      setStatus({ kind: 'failed' });
    } finally {
      setBusy(false);
    }
  };

  const optionRow = { minHeight: theme.size.twoLineRowMinHeight, gap: theme.space.md };
  const optionTitle = [theme.type.rowTitle, { color: theme.colors.onPrimary }];
  const optionHint = [theme.type.caption, { color: theme.colors.onPrimaryMuted }];

  return (
    <View testID="share-screen" style={[styles.root, { backgroundColor: theme.colors.primaryDeep }]}>
      <ScrollView
        style={styles.root}
        contentContainerStyle={{ paddingHorizontal: theme.space.xl, paddingTop: theme.space.md, paddingBottom: theme.space.lg, gap: theme.space.lg }}
      >
        <View style={styles.center}>
          <ShareCard ref={card} content={content} lines={lines} date={date} showLogo={!((canRemoveLogo && removingLogo) || rewarded)} width={previewWidth} />
        </View>
        <View style={{ backgroundColor: theme.glass.onPrimaryFill, borderRadius: theme.radius.card, paddingHorizontal: theme.space.md + 2 }}>
          {hasCostLine(content.lines) ? (
            <View style={[styles.row, optionRow, { borderBottomWidth: theme.glass.onPrimaryBorderWidth, borderBottomColor: theme.glass.onPrimaryBorderColor }]}>
              <View style={styles.root}>
                <Text style={optionTitle}>{t('share.hideCost')}</Text>
                <Text style={optionHint}>{t('share.hideCostHint')}</Text>
              </View>
              <Switch
                testID="share-hide-cost"
                accessibilityLabel={t('share.hideCost')}
                value={hidingCost}
                onValueChange={setHidingCost}
                trackColor={{ false: theme.glass.onPrimaryBorderColor, true: theme.colors.gold }}
                thumbColor={theme.colors.onPrimary}
              />
            </View>
          ) : null}
          {canRemoveLogo ? (
            <View style={[styles.row, optionRow]}>
              <View style={styles.root}>
                <Text style={optionTitle}>{t('share.removeLogo')}</Text>
                <Text style={optionHint}>{t('share.removeLogoHint')}</Text>
              </View>
              <Switch
                testID="share-remove-logo"
                accessibilityLabel={t('share.removeLogo')}
                value={removingLogo}
                onValueChange={setRemovingLogo}
                trackColor={{ false: theme.glass.onPrimaryBorderColor, true: theme.colors.gold }}
                thumbColor={theme.colors.onPrimary}
              />
            </View>
          ) : (
            // Bản miễn phí luôn có logo; chạm để mở màn Mua gói (AC 5). Màn hình không tự kiểm gói (quy tắc 9).
            <Pressable
              testID="share-remove-logo-locked"
              accessibilityRole="button"
              accessibilityLabel={`${t('share.removeLogo')}, ${t('share.locked')}. ${t('share.removeLogoLocked')}`}
              onPress={unlockLogo}
              android_ripple={{ color: theme.glass.onPrimaryFill }}
              style={[styles.row, optionRow]}
            >
              <View style={styles.root}>
                <Text style={optionTitle}>{t('share.removeLogo')}</Text>
                <Text style={optionHint}>{t('share.removeLogoLocked')}</Text>
              </View>
              <SymbolView
                testID="share-logo-lock"
                name={{ ios: 'lock.fill', android: 'lock' }}
                tintColor={theme.colors.gold}
                size={20}
                accessibilityLabel={t('share.locked')}
              />
            </Pressable>
          )}
          {!canRemoveLogo && (rewarded || ads.rewardedAvailable()) ? (
            // Xem hết một quảng cáo có thưởng để xuất một ảnh không logo (AC 8). Chỉ có khi nhà cung cấp có quảng cáo.
            <Pressable
              testID="share-rewarded"
              accessibilityRole="button"
              accessibilityState={{ disabled: rewarded || watching }}
              disabled={rewarded || watching}
              onPress={() => void watchAd()}
              android_ripple={{ color: theme.glass.onPrimaryFill }}
              style={[styles.row, optionRow, { borderTopWidth: theme.glass.onPrimaryBorderWidth, borderTopColor: theme.glass.onPrimaryBorderColor }]}
            >
              <View style={styles.root}>
                <Text style={optionTitle}>{t(rewarded ? 'share.rewardedReady' : 'share.rewarded')}</Text>
                <Text style={optionHint}>{t(rewarded ? 'share.rewardedReadyHint' : 'share.rewardedHint')}</Text>
              </View>
            </Pressable>
          ) : null}
        </View>
        {status ? <StatusNote status={status} onOpenSettings={() => void imageExport.openSettings()} /> : null}
      </ScrollView>
      <View
        style={[
          styles.row,
          { gap: theme.space.sm, paddingHorizontal: theme.space.xl, paddingTop: theme.space.sm, paddingBottom: Math.max(theme.space.xxl, insets.bottom + theme.space.md) },
        ]}
      >
        <Button testID="share-send" variant="accent" label={t('share.share')} disabled={busy} onPress={() => void run('share')} style={styles.root} />
        <Button testID="share-save" variant="outlineOnPrimary" label={t('share.save')} disabled={busy} onPress={() => void run('save')} style={{ width: 124 }} />
      </View>
    </View>
  );
}

/** Kết quả lưu ảnh; bị từ chối quyền thì nói cách mở lại và có nút mở Cài đặt (AC 6). */
function StatusNote({ status, onOpenSettings }: { status: NonNullable<Status>; onOpenSettings: () => void }) {
  const theme = useTheme();
  const text = status.kind === 'saved' ? t('share.saved') : status.kind === 'denied' ? t('share.denied') : t('share.failed');
  return (
    <View
      testID={`share-status-${status.kind}`}
      accessibilityLiveRegion="polite"
      style={{
        backgroundColor: theme.glass.onPrimaryFill,
        borderRadius: theme.radius.button,
        paddingHorizontal: theme.space.cardX,
        paddingVertical: theme.space.md,
        gap: theme.space.sm,
      }}
    >
      <Text style={[theme.type.notice, { color: theme.colors.onPrimary }]}>{text}</Text>
      {status.kind === 'denied' ? (
        <Pressable testID="share-open-settings" accessibilityRole="button" onPress={onOpenSettings} style={{ minHeight: theme.size.touchMin, justifyContent: 'center' }}>
          <Text style={[theme.type.compactTitle, { color: theme.colors.onPrimaryHighlight }]}>{t('share.openSettings')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
});
