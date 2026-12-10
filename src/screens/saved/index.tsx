import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AdSlot } from '@/components/ad-slot';
import { Button } from '@/components/button';
import { GlassCard } from '@/components/glass-card';
import { GroupLabel } from '@/components/group-label';
import { ModuleIcon } from '@/components/module-icon';
import { NameSheet } from '@/components/name-sheet';
import { RecordRow } from '@/components/record-row';
import { useSaveGate } from '@/hooks/use-save-gate';
import { Sheet } from '@/components/sheet';
import { formatEdited } from '@/core/edited';
import { t } from '@/core/i18n';
import { currentHeadline, feeChangedSince, homeSections, type ModuleDefinition } from '@/core/module-registry';
import { matchesRecordName, type SavedRecord } from '@/core/records';
import { paywallHref } from '@/core/paywall';
import { countModuleRecords, useFeeState, useOwnedPacks, useRecords, useServices, useTradeSelection } from '@/core/services';
import { fontFamilies, useTheme } from '@/theme';

/** "2/3 bản miễn phí" cạnh tên nhóm; đầy thì tô vàng. Không giới hạn thì không hiện. */
function QuotaLabel({ moduleId, quota }: { moduleId: string; quota: { used: number; limit: number; full: boolean } | null }) {
  const theme = useTheme();
  if (!quota) return null;
  return (
    <Text
      testID={`saved-quota-${moduleId}`}
      style={[
        theme.type.caption,
        quota.full ? { fontFamily: fontFamilies[600], color: theme.colors.goldText } : { color: theme.colors.textSecondary },
      ]}
    >
      {t('saved.quota', { used: quota.used, limit: quota.limit })}
    </Text>
  );
}

/** Thời gian nút "Hoàn tác" còn hiện sau khi xóa (AC 5). */
export const UNDO_MS = 5000;

const SEARCH_ICON = { ios: 'magnifyingglass', android: 'search' } as const;

type Group = { module: ModuleDefinition; records: SavedRecord[] };

/** Tab "Đã lưu" (US-08): tìm theo tên, lọc theo module, bản ghi nhóm theo module. */
export function Saved() {
  const theme = useTheme();
  const router = useRouter();
  const { modules, records: store, entitlements, now } = useServices();
  // Vẽ lại chỗ lưu miễn phí khi mua hoặc khôi phục gói (US-11).
  useOwnedPacks();
  const trades = useTradeSelection();
  const { table } = useFeeState();
  const records = useRecords();
  const gateSave = useSaveGate();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<string | null>(null);
  const [selected, setSelected] = useState<SavedRecord | null>(null);
  const [renaming, setRenaming] = useState<SavedRecord | null>(null);
  const [undo, setUndo] = useState<SavedRecord | null>(null);

  // Nút Hoàn tác chỉ hiện 5 giây; sau đó bản ghi mất hẳn (AC 5).
  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), UNDO_MS);
    return () => clearTimeout(timer);
  }, [undo]);

  // Bộ lọc chỉ gồm module đang có bản ghi, theo thứ tự trong sổ module (AC 7).
  const withRecords = modules.all.filter((module) => records.some((record) => record.moduleId === module.id));
  const activeFilter = filter !== null && withRecords.some((m) => m.id === filter) ? filter : null;
  const groups: Group[] = withRecords
    .filter((module) => activeFilter === null || module.id === activeFilter)
    .map((module) => ({ module, records: records.filter((r) => r.moduleId === module.id && matchesRecordName(r.name, query)) }))
    .filter((group) => group.records.length > 0);

  const open = (record: SavedRecord) =>
    router.push({ pathname: '/module/[id]', params: { id: record.moduleId, record: record.id } });
  // Nhân bản tạo bản ghi mới: đã đầy chỗ lưu miễn phí thì mở màn Mua gói trước (US-11, AC 1).
  const duplicate = (record: SavedRecord) =>
    gateSave(record.moduleId, () => store.duplicate(record.id, t('saved.copyName', { name: record.name })));
  const remove = (record: SavedRecord) => {
    const removed = store.remove(record.id);
    if (removed) setUndo(removed);
  };
  const act = (action: (record: SavedRecord) => void) => () => {
    const record = selected;
    setSelected(null);
    if (record) action(record);
  };

  // Chỗ lưu miễn phí của từng module theo lớp quyền; module đầu tiên đã đầy được nhắc ở cuối danh sách (US-11).
  const quotaOf = (moduleId: string) => {
    const limit = entitlements.recordLimit(moduleId);
    const used = countModuleRecords(records, moduleId);
    return limit === null ? null : { used, limit, full: used >= limit };
  };
  const fullModule = withRecords.find((module) => quotaOf(module.id)?.full);

  const empty = records.length === 0;
  const firstModule = homeSections(modules, trades).yours[0];

  return (
    <SafeAreaView edges={['top']} style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <ScrollView
        testID="saved-screen"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingHorizontal: theme.space.screenX, paddingTop: theme.space.lg, paddingBottom: theme.space.xxl * 3 }}
      >
        <Text accessibilityRole="header" style={[theme.type.screenTitleLarge, { color: theme.colors.text }]}>
          {t('tabs.saved')}
        </Text>

        {empty ? (
          // Chưa có bản ghi: hướng dẫn và nút mở module đầu tiên của nghề (AC 8).
          <View testID="saved-empty" style={{ gap: theme.space.lg, marginTop: theme.space.md }}>
            <Text style={[theme.type.body, { color: theme.colors.textSecondary }]}>{t('saved.empty')}</Text>
            {firstModule ? (
              <Button
                testID="saved-empty-action"
                label={t('saved.emptyAction', { module: t(firstModule.title) })}
                onPress={() => router.push({ pathname: '/module/[id]', params: { id: firstModule.id } })}
              />
            ) : null}
          </View>
        ) : (
          <>
            <GlassCard style={[styles.search, { marginTop: theme.space.md, gap: theme.space.sm, borderRadius: theme.radius.button }]}>
              <ModuleIcon icon={SEARCH_ICON} color={theme.colors.textSecondary} size={20} />
              <TextInput
                testID="saved-search"
                accessibilityLabel={t('saved.searchLabel')}
                value={query}
                onChangeText={setQuery}
                placeholder={t('saved.searchPlaceholder')}
                placeholderTextColor={theme.colors.textTertiary}
                selectionColor={theme.colors.primary}
                returnKeyType="search"
                autoCorrect={false}
                clearButtonMode="while-editing"
                style={[theme.type.body, styles.searchInput, { color: theme.colors.text, minHeight: theme.size.rowMinHeight }]}
              />
            </GlassCard>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              accessibilityLabel={t('saved.filterLabel')}
              style={{ marginTop: theme.space.sm + 2, marginHorizontal: -theme.space.screenX }}
              contentContainerStyle={{ paddingHorizontal: theme.space.screenX, gap: theme.space.sm }}
            >
              <FilterChip testID="saved-filter-all" label={t('saved.all')} selected={activeFilter === null} onPress={() => setFilter(null)} />
              {withRecords.map((module) => (
                <FilterChip
                  key={module.id}
                  testID={`saved-filter-${module.id}`}
                  label={t(module.title)}
                  selected={activeFilter === module.id}
                  onPress={() => setFilter(module.id)}
                />
              ))}
            </ScrollView>

            {groups.length === 0 ? (
              <Text testID="saved-no-match" style={[theme.type.body, { color: theme.colors.textSecondary, marginTop: theme.space.lg }]}>
                {t('saved.noMatch', { query: query.trim() })}
              </Text>
            ) : (
              groups.map(({ module, records: items }) => (
                <View key={module.id} testID={`saved-group-${module.id}`} style={{ marginTop: theme.space.lg, gap: theme.space.sm }}>
                  <View style={[styles.row, { alignItems: 'baseline' }]}>
                    <GroupLabel style={styles.root}>{t(module.title)}</GroupLabel>
                    <QuotaLabel moduleId={module.id} quota={quotaOf(module.id)} />
                  </View>
                  <GlassCard separated style={{ paddingHorizontal: 0, overflow: 'hidden' }}>
                    {items.map((record) => (
                      <RecordRow
                        key={record.id}
                        testID={`saved-row-${record.id}`}
                        name={record.name}
                        subtitle={subtitle(record, feeChangedSince(record, table), now())}
                        headline={currentHeadline(record, modules, table)}
                        onPress={() => open(record)}
                        onLongPress={() => setSelected(record)}
                        accessibilityHint={t('saved.rowHint')}
                      />
                    ))}
                  </GlassCard>
                </View>
              ))
            )}
            {fullModule ? (
              <Pressable
                testID="saved-quota-full"
                accessibilityRole="button"
                onPress={() => router.push(paywallHref('record-limit', fullModule.id))}
                android_ripple={{ color: theme.colors.goldDeep }}
                style={{
                  marginTop: theme.space.lg,
                  backgroundColor: theme.colors.goldTint,
                  borderRadius: theme.radius.button,
                  paddingHorizontal: theme.space.cardX,
                  paddingVertical: theme.space.md,
                  gap: theme.space.xxs,
                }}
              >
                <Text style={[theme.type.notice, { fontFamily: fontFamilies[600], color: theme.colors.goldText }]}>
                  {t('purchase.full', { module: t(fullModule.title), limit: entitlements.recordLimit(fullModule.id) ?? 0 })}
                </Text>
                <Text style={[theme.type.notice, { color: theme.colors.goldText }]}>{t('saved.unlockHint')}</Text>
              </Pressable>
            ) : null}
          </>
        )}
        {/* Banner quảng cáo của bản miễn phí, cuối Đã lưu (US-11). */}
        <AdSlot placement="saved" style={{ marginTop: theme.space.xl }} />
      </ScrollView>

      {undo ? (
        <UndoBar
          record={undo}
          onUndo={() => {
            store.restore(undo);
            setUndo(null);
          }}
        />
      ) : null}

      <Sheet visible={selected !== null} onClose={() => setSelected(null)} title={selected?.name ?? ''} testID="record-actions">
        <GlassCard separated style={{ paddingHorizontal: 0, overflow: 'hidden' }}>
          <ActionRow testID="record-actions-open" label={t('saved.actions.open')} onPress={act(open)} />
          <ActionRow testID="record-actions-rename" label={t('saved.actions.rename')} onPress={act(setRenaming)} />
          <ActionRow testID="record-actions-duplicate" label={t('saved.actions.duplicate')} onPress={act(duplicate)} />
          <ActionRow testID="record-actions-delete" label={t('saved.actions.delete')} destructive onPress={act(remove)} />
        </GlassCard>
      </Sheet>

      <NameSheet
        testID="rename-sheet"
        visible={renaming !== null}
        onClose={() => setRenaming(null)}
        title={t('record.renameTitle')}
        initialName={renaming?.name ?? ''}
        actions={[
          {
            key: 'confirm',
            label: t('record.confirm'),
            variant: 'primary',
            onPress: (name) => {
              if (renaming) store.rename(renaming.id, name);
              setRenaming(null);
            },
          },
        ]}
      />
    </SafeAreaView>
  );
}

function subtitle(record: SavedRecord, feeChanged: boolean, now: number): string {
  const status = feeChanged ? t('saved.feeChanged') : formatEdited(record.savedAt, now);
  return record.detail ? t('saved.subtitle', { detail: record.detail, edited: status }) : status;
}

function FilterChip({ label, selected, onPress, testID }: { label: string; selected: boolean; onPress: () => void; testID: string }) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      android_ripple={{ color: theme.colors.primaryTint, borderless: false }}
      style={[
        styles.chip,
        {
          minHeight: theme.size.touchMin,
          paddingHorizontal: theme.space.md + 2,
          borderRadius: theme.radius.pill,
        },
        selected
          ? { backgroundColor: theme.colors.primarySurface, boxShadow: theme.elevation.raised }
          : { borderWidth: theme.glass.onPrimaryBorderWidth / 1.5, borderColor: theme.colors.primaryTint },
      ]}
    >
      <Text
        style={[
          theme.type.notice,
          { fontFamily: fontFamilies[selected ? 600 : 500], color: selected ? theme.colors.onPrimary : theme.colors.text },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function ActionRow({ label, onPress, destructive = false, testID }: { label: string; onPress: () => void; destructive?: boolean; testID: string }) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      android_ripple={{ color: theme.colors.primaryTint }}
      style={({ pressed }) => [
        styles.action,
        { minHeight: theme.size.rowMinHeight + 4, paddingHorizontal: theme.space.cardX },
        pressed && Platform.OS !== 'android' ? { backgroundColor: theme.colors.primaryTint } : null,
      ]}
    >
      <Text style={[theme.type.rowTitle, { color: destructive ? theme.colors.negative : theme.colors.text }]}>{label}</Text>
    </Pressable>
  );
}

/** Thanh báo đã xóa kèm nút Hoàn tác, nằm trên thanh tab (AC 5). */
function UndoBar({ record, onUndo }: { record: SavedRecord; onUndo: () => void }) {
  const theme = useTheme();
  return (
    <View
      testID="saved-undo"
      accessibilityLiveRegion="polite"
      style={[
        styles.undo,
        {
          left: theme.space.screenX,
          right: theme.space.screenX,
          bottom: theme.space.md,
          gap: theme.space.md,
          paddingLeft: theme.space.lg,
          paddingRight: theme.space.xs,
          minHeight: theme.size.buttonHeight + theme.space.xs,
          borderRadius: theme.radius.button,
          backgroundColor: theme.colors.text,
          boxShadow: theme.elevation.raised,
        },
      ]}
    >
      <Text numberOfLines={1} style={[theme.type.body, styles.grow, { color: theme.colors.onPrimary }]}>
        {t('saved.deleted', { name: record.name })}
      </Text>
      <Pressable
        testID="saved-undo-button"
        accessibilityRole="button"
        onPress={onUndo}
        style={[styles.undoButton, { minHeight: theme.size.touchMin, paddingHorizontal: theme.space.md }]}
      >
        <Text style={[theme.type.bodyStrong, { color: theme.colors.onPrimaryHighlight }]}>{t('saved.undo')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  row: { flexDirection: 'row' },
  search: { flexDirection: 'row', alignItems: 'center' },
  searchInput: { flex: 1, paddingVertical: 0 },
  chip: { justifyContent: 'center' },
  action: { justifyContent: 'center' },
  undo: { position: 'absolute', flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
  undoButton: { justifyContent: 'center' },
});
