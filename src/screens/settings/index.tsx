import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GlassCard } from '@/components/glass-card';
import { LiquidGlassSwitch } from '@/components/liquid-glass-switch';
import { GroupLabel } from '@/components/group-label';
import { ModuleIcon } from '@/components/module-icon';
import { ANALYTICS_CONSENT_KEY, analyticsAllowed } from '@/core/analytics';
import { createBackup, datedFileName, parseBackup, planRestore, serializeBackup, type BackupFile } from '@/core/backup';
import { recordsToCsv } from '@/core/csv';
import { formatDate } from '@/core/fee-notice';
import { formatFeeDate } from '@/core/fee-table';
import { GUIDED_TOUR_KEY, resetGuidedTour } from '@/core/guided-tour';
import { t } from '@/core/i18n';
import { paywallHref } from '@/core/paywall';
import { useEntitlement, useFeeState, useOwnedPacks, usePreference, useServices, useTradeChoice } from '@/core/services';
import { useTheme } from '@/theme';

import { EraseSheet } from './erase-sheet';
import { RestoreSheet } from './restore-sheet';

const CHEVRON = { ios: 'chevron.right', android: 'chevron_right' } as const;
const LOCK = { ios: 'lock.fill', android: 'lock' } as const;

type RowProps = {
  title: string;
  value?: string;
  hint?: string;
  onPress?: () => void;
  /** Thao tác cần gói trả phí: hiện khóa, chạm thì mở màn Mua gói. */
  locked?: boolean;
  testID?: string;
  trailing?: ReactNode;
};

function Row({ title, value, hint, onPress, locked = false, testID, trailing }: RowProps) {
  const theme = useTheme();
  const content = (
    <>
      <View style={[styles.grow, { gap: theme.space.xxs }]}>
        <Text style={[theme.type.rowTitle, { color: theme.colors.text }]}>{title}</Text>
        {hint ? <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{hint}</Text> : null}
      </View>
      {value ? <Text style={[theme.type.body, styles.value, { color: theme.colors.textSecondary }]}>{value}</Text> : null}
      {trailing}
      {locked ? <ModuleIcon icon={LOCK} color={theme.colors.goldText} size={16} /> : null}
      {onPress ? <ModuleIcon icon={CHEVRON} color={theme.colors.textTertiary} size={18} /> : null}
    </>
  );
  const rowStyle = [styles.row, { minHeight: hint ? theme.size.twoLineRowMinHeight : theme.size.rowMinHeight, gap: theme.space.sm + 2, paddingVertical: theme.space.sm }];
  if (!onPress) {
    return (
      <View testID={testID} accessible accessibilityLabel={[title, hint, value].filter(Boolean).join(', ')} style={rowStyle}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={[title, value, locked ? t('settings.locked') : null].filter(Boolean).join(', ')}
      onPress={onPress}
      android_ripple={{ color: theme.colors.primaryTint }}
      style={({ pressed }) => [rowStyle, pressed ? { backgroundColor: theme.colors.primaryTint } : null]}
    >
      {content}
    </Pressable>
  );
}

/** Thẻ gói đang dùng ở đầu màn: "Miễn phí" kèm nút nâng cấp, hoặc tên gói đã mua (mockup 12). */
function PlanCard({ onUpgrade }: { onUpgrade: () => void }) {
  const theme = useTheme();
  const { entitlements } = useServices();
  const owned = useOwnedPacks();
  const name = owned.includes('all')
    ? t('purchase.packs.all.name')
    : owned.includes('seller')
      ? t('purchase.packs.seller.name')
      : t('settings.plan.free');
  // Lớp quyền quyết định còn gì để mua (quy tắc 9): có Trọn bộ thì không còn nút nâng cấp.
  const canUpgrade = entitlements.purchaseOptions().length > 0;
  return (
    <Pressable
      testID="settings-plan"
      accessibilityRole="button"
      accessibilityLabel={[t('settings.plan.label'), name, canUpgrade ? t('settings.plan.upgrade') : null].filter(Boolean).join(', ')}
      onPress={onUpgrade}
      style={({ pressed }) => [
        styles.plan,
        {
          backgroundColor: theme.colors.primarySurface,
          borderRadius: theme.radius.card,
          paddingHorizontal: theme.space.lg,
          paddingVertical: theme.space.md + 2,
          gap: theme.space.md,
          boxShadow: theme.elevation.raised,
        },
        pressed ? styles.pressed : null,
      ]}
    >
      <View style={[styles.grow, { gap: theme.space.xxs }]}>
        <Text style={[theme.type.caption, { color: theme.colors.onPrimaryMuted }]}>{t('settings.plan.label')}</Text>
        <Text testID="settings-plan-name" style={[theme.type.priceTag, { color: theme.colors.onPrimary }]}>
          {name}
        </Text>
      </View>
      {canUpgrade ? (
        <View style={[styles.upgrade, { backgroundColor: theme.colors.gold, borderRadius: theme.radius.pill, paddingHorizontal: theme.space.md + 2, minHeight: 36 }]}>
          <Text style={[theme.type.compactTitle, { color: theme.colors.text }]}>{t('settings.plan.upgrade')}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/** Tab "Cài đặt" (US-12, mockup 12): gói đang dùng, Cá nhân hóa, Dữ liệu, Giới thiệu, rồi xóa toàn bộ dữ liệu. */
export function Settings() {
  const theme = useTheme();
  const router = useRouter();
  const { modules, records, preferences, paywall, entitlements, notices, dataFiles, appVersion, now } = useServices();
  const trades = useTradeChoice();
  const { table } = useFeeState();
  const canExport = useEntitlement('backupExport');
  const analyticsOn = analyticsAllowed(usePreference(ANALYTICS_CONSENT_KEY));
  const [restoring, setRestoring] = useState<BackupFile | null>(null);
  const [erasing, setErasing] = useState(false);

  const tradesValue =
    trades?.kind === 'chosen' ? trades.trades.map((id) => t(`trades.${id}.title`)).join(', ') : t('settings.tradesAll');

  /** Sao lưu và CSV thuộc gói trả phí (AC 6): bản miễn phí mở màn Mua gói với nguồn là Cài đặt, mua xong thì làm tiếp. */
  const gated = (run: () => void) => () => {
    if (entitlements.has('backupExport')) {
      run();
      return;
    }
    paywall.hold({ canResume: () => entitlements.has('backupExport'), resume: run });
    router.push(paywallHref('settings'));
  };

  const share = (name: string, content: string, kind: 'backup' | 'csv') => {
    dataFiles.share(name, content, kind).catch(() => notices.show('settings.backupFailed'));
  };

  const exportBackup = () => {
    const file = createBackup({ records: records.list(), preferences: preferences.all() }, { now: now(), appVersion });
    share(datedFileName('ven-kheo-sao-luu', 'json', now()), serializeBackup(file), 'backup');
  };

  const exportCsv = () => {
    const csv = recordsToCsv(records.list(), {
      columns: {
        name: t('settings.csvColumns.name'),
        module: t('settings.csvColumns.module'),
        detail: t('settings.csvColumns.detail'),
        result: t('settings.csvColumns.result'),
        savedAt: t('settings.csvColumns.savedAt'),
      },
      moduleTitle: (id) => {
        const module = modules.get(id);
        return module ? t(module.title) : id;
      },
      formatDate,
    });
    share(datedFileName('ven-kheo-danh-sach', 'csv', now()), csv, 'csv');
  };

  /** Khôi phục luôn miễn phí để không ai bị kẹt dữ liệu. Tệp hỏng thì báo một câu, dữ liệu giữ nguyên (AC 4). */
  const pickBackup = async () => {
    let text: string | null;
    try {
      text = await dataFiles.pick();
    } catch {
      notices.show('settings.restoreFlow.failed');
      return;
    }
    if (text === null) return;
    const parsed = parseBackup(text);
    if (!parsed.ok) {
      notices.show(parsed.reason === 'newer' ? 'settings.restoreFlow.newer' : 'settings.restoreFlow.invalid');
      return;
    }
    setRestoring(parsed.backup);
  };

  const applyRestore = (backup: BackupFile, mode: 'merge' | 'replace') => {
    const next = planRestore({ records: records.list(), preferences: preferences.all() }, backup, mode);
    records.replaceAll(next.records);
    preferences.replaceAll(next.preferences);
    setRestoring(null);
    notices.show('settings.restoreFlow.done');
  };

  /** "Thay thế" ghi đè dữ liệu đang có: hỏi xác nhận lần hai bằng hộp thoại của hệ điều hành (AC 5). */
  const confirmReplace = (backup: BackupFile) => {
    Alert.alert(t('settings.restoreFlow.confirmTitle'), t('settings.restoreFlow.confirmMessage'), [
      { text: t('settings.restoreFlow.cancel'), style: 'cancel' },
      { text: t('settings.restoreFlow.confirm'), style: 'destructive', onPress: () => applyRestore(backup, 'replace') },
    ]);
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <ScrollView testID="settings-screen" contentContainerStyle={{ paddingHorizontal: theme.space.screenX, paddingBottom: theme.space.xxl * 3 }}>
        <Text accessibilityRole="header" style={[theme.type.screenTitleLarge, { color: theme.colors.text, marginTop: theme.space.lg }]}>
          {t('tabs.settings')}
        </Text>
        <View style={{ marginTop: theme.space.md }}>
          <PlanCard onUpgrade={() => router.push(paywallHref('settings'))} />
        </View>

        <GroupLabel style={{ marginTop: theme.space.lg, marginBottom: theme.space.sm }}>{t('settings.groups.personal')}</GroupLabel>
        <GlassCard separated>
          <Row testID="settings-trades" title={t('settings.trades')} value={tradesValue} onPress={() => router.push('/trades')} />
          <Row testID="settings-seller-profile" title={t('settings.sellerProfile')} hint={t('settings.sellerProfileHint')} onPress={() => router.push('/seller-profile')} />
          <Row
            testID="settings-replay-tour"
            title={t('guidedTour.resetLabel')}
            hint={t('guidedTour.resetHint')}
            onPress={() => {
              preferences.set(GUIDED_TOUR_KEY, resetGuidedTour());
              notices.show('guidedTour.resetDone');
            }}
          />
          <Row title={t('settings.language')} value={t('settings.languageValue')} />
        </GlassCard>

        <GroupLabel style={{ marginTop: theme.space.lg, marginBottom: theme.space.sm }}>{t('settings.groups.data')}</GroupLabel>
        <GlassCard separated>
          <Row testID="settings-backup" title={t('settings.backup')} locked={!canExport} onPress={gated(exportBackup)} />
          <Row testID="settings-restore" title={t('settings.restore')} onPress={() => void pickBackup()} />
          <Row testID="settings-csv" title={t('settings.csv')} locked={!canExport} onPress={gated(exportCsv)} />
          <Row
            title={t('settings.analytics')}
            hint={t('settings.analyticsHint')}
            trailing={
              <LiquidGlassSwitch
                testID="settings-analytics"
                accessibilityLabel={t('settings.analytics')}
                value={analyticsOn}
                onValueChange={(on) => preferences.set(ANALYTICS_CONSENT_KEY, on)}
              />
            }
          />
        </GlassCard>

        <GroupLabel style={{ marginTop: theme.space.lg, marginBottom: theme.space.sm }}>{t('settings.groups.about')}</GroupLabel>
        <GlassCard separated>
          <Row testID="settings-app-version" title={t('settings.appVersion')} value={appVersion} />
          <Row
            testID="settings-fees"
            title={t('settings.fees')}
            value={t('settings.feesValue', { version: table.version, date: formatFeeDate(table.updatedAt) })}
            onPress={() => router.push('/fees')}
          />
        </GlassCard>

        <Pressable
          testID="settings-erase"
          accessibilityRole="button"
          onPress={() => setErasing(true)}
          style={({ pressed }) => [styles.erase, { minHeight: theme.size.touchMin, marginTop: theme.space.md }, pressed ? styles.pressed : null]}
        >
          <Text style={[theme.type.bodyStrong, { color: theme.colors.negative }]}>{t('settings.erase')}</Text>
        </Pressable>
      </ScrollView>

      <RestoreSheet
        backup={restoring}
        onClose={() => setRestoring(null)}
        onMerge={(backup) => applyRestore(backup, 'merge')}
        onReplace={confirmReplace}
      />
      <EraseSheet visible={erasing} onClose={() => setErasing(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  grow: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  value: { flexShrink: 1, textAlign: 'right' },
  plan: { flexDirection: 'row', alignItems: 'center' },
  upgrade: { alignItems: 'center', justifyContent: 'center' },
  erase: { alignItems: 'flex-start', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
});
