// Màn Sổ mừng cưới (US-27): hai tab Đã nhận và Đã đi, tổng ở đầu mỗi tab, tìm theo tên, nhập liên tiếp ở đáy màn;
// mở một người thấy cả khoản đã nhận và đã đi qua các sự kiện.
import { LiquidGlassSegmentedControl as SegmentedControl } from '@/components/liquid-glass-segmented-control';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { GlassCard } from '@/components/glass-card';
import { LiquidGlassView } from '@/components/liquid-glass';
import { ModuleBackdrop } from '@/components/module-backdrop';
import { ModuleMascotBanner } from '@/components/module-mascot';
import { UndoBar } from '@/components/undo-bar';
import { datedFileName } from '@/core/backup';
import { t } from '@/core/i18n';
import type { ModuleScreenProps } from '@/core/module-registry';
import { formatMoney, formatMoneyInput, parseMoney } from '@/core/money';
import { usePreference, useServices } from '@/core/services';
import { fontFamilies, useTheme } from '@/theme';

import { EventSheet } from './event-sheet';
import {
  addEvent,
  addGift,
  bookCsv,
  eventLabel,
  findPerson,
  latestEvent,
  personProfile,
  readBook,
  receivedSuggestion,
  removeGift,
  restoreGift,
  rowCaption,
  setRelation,
  tabRows,
  tabSummary,
} from './ledger';
import { ProfileView } from './profile';
import { BOOK_KEY, MODULE_ID, tabs, UNDO_MS, type Book, type Gift, type Tab } from './schema';

const newId = (prefix: string, time: number) => `${prefix}-${time.toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

export function MungCuoiScreen(_props: ModuleScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { preferences, analytics, dataFiles, notices, now } = useServices();
  const book = readBook(usePreference(BOOK_KEY));
  const [tab, setTab] = useState<Tab>('received');
  const [chosenEvent, setChosenEvent] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [profileId, setProfileId] = useState<string | null>(null);
  const [eventSheet, setEventSheet] = useState(false);
  const [undo, setUndo] = useState<{ gift: Gift; index: number } | null>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const nameInput = useRef<ComponentRef<typeof TextInput>>(null);
  const amountInput = useRef<ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const showSub = Keyboard.addListener('keyboardDidShow', (e) => {
      setKeyboardHeight(e.endCoordinates?.height ?? 0);
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const androidKeyboardHeight = Platform.OS === 'android' ? keyboardHeight : 0;

  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), UNDO_MS);
    return () => clearTimeout(timer);
  }, [undo]);

  const current = () => readBook(preferences.get(BOOK_KEY));
  const save = (change: (prev: Book) => Book) => preferences.set(BOOK_KEY, change(current()));

  const event = book.events.find((item) => item.id === chosenEvent) ?? latestEvent(book);
  const rows = tabRows(book, tab, event?.id ?? null, query);
  const summary = tabSummary(rows);
  const value = parseMoney(amount) ?? 0;
  const suggestion = tab === 'given' && name.trim() !== '' ? receivedSuggestion(book, name) : null;

  const add = () => {
    const trimmed = name.trim();
    if (trimmed === '' || value <= 0) return;
    const at = now();
    let book = current();
    // Ghi phong bì đầu tiên khi chưa có sự kiện: tạo sẵn đám cưới hôm nay, đổi được ở dòng sự kiện.
    let eventId = tab === 'received' ? (book.events.find((item) => item.id === event?.id)?.id ?? null) : null;
    if (tab === 'received' && eventId === null) {
      const created = { id: newId('s', at), kind: 'wedding' as const, at };
      book = addEvent(book, created);
      eventId = created.id;
      setChosenEvent(created.id);
    }
    const existing = findPerson(book, trimmed);
    const person = existing ?? { id: newId('p', at), name: trimmed, relation: '' };
    preferences.set(BOOK_KEY, addGift(book, { id: newId('g', at), personId: person.id, direction: tab, eventId, amount: value, at }, person));
    analytics.track('record_saved', { module: MODULE_ID });
    setName('');
    setAmount('');
    // Nhập liên tiếp: lưu xong một dòng, con trỏ quay lại ô tên (AC 1).
    nameInput.current?.focus();
  };

  const removeLine = (gift: Gift) => {
    const index = current().gifts.findIndex((item) => item.id === gift.id);
    if (index < 0) return;
    save((prev) => removeGift(prev, gift.id));
    setUndo({ gift, index });
  };

  const exportCsv = () => {
    dataFiles.share(datedFileName(t('modules.mung-cuoi.fileName'), 'csv', now()), bookCsv(current()), 'csv').catch(() => notices.show('modules.mung-cuoi.exportFailed'));
  };

  const profilePerson = profileId ? book.people.find((person) => person.id === profileId) : undefined;
  const hasEntries = book.events.length > 0 || book.gifts.length > 0;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={insets.top + 44}
      style={[
        styles.grow,
        { backgroundColor: theme.colors.piggyStart },
        androidKeyboardHeight > 0 ? { paddingBottom: androidKeyboardHeight } : null,
      ]}
    >
      <ModuleBackdrop variant="warm" />
      {profilePerson ? (
        <ProfileView
          key={profilePerson.id}
          person={profilePerson}
          profile={personProfile(book, profilePerson.id)}
          onBack={() => setProfileId(null)}
          onRelation={(relation) => save((prev) => setRelation(prev, profilePerson.id, relation))}
          onRemove={removeLine}
        />
      ) : (
        <>
          <ScrollView
            testID="mung-cuoi"
            style={styles.grow}
            keyboardShouldPersistTaps="handled"
            contentInsetAdjustmentBehavior="automatic"
            contentContainerStyle={{ paddingTop: theme.space.xs, paddingBottom: theme.space.xl, gap: theme.space.md }}
          >
            <View style={{ paddingHorizontal: theme.space.screenX }}>
              <ModuleMascotBanner
                mascot="both"
                motion="cheer"
                mood={hasEntries ? 'positive' : 'default'}
                title={t('modules.mung-cuoi.title')}
                subtitle={t('modules.mung-cuoi.summary')}
              />
            </View>

            <View style={{ paddingHorizontal: theme.space.screenX, alignItems: 'flex-start' }}>
              <LiquidGlassView variant="pill">
                <Pressable
                  testID="mung-cuoi-event"
                  accessibilityRole="button"
                  accessibilityLabel={event ? t('modules.mung-cuoi.eventChange', { event: eventLabel(event) }) : t('modules.mung-cuoi.eventCreate')}
                  onPress={() => setEventSheet(true)}
                  style={[styles.row, { minHeight: theme.size.touchMin, paddingHorizontal: theme.space.lg, gap: theme.space.xs }]}
                >
                  <Text style={[theme.type.compactTitle, { color: theme.colors.link }]}>
                    {event ? eventLabel(event) : `${t('modules.mung-cuoi.noEvent')} · ${t('modules.mung-cuoi.eventCreate')}`}
                  </Text>
                  <Text style={[theme.type.compactTitle, { color: theme.colors.link }]}>›</Text>
                </Pressable>
              </LiquidGlassView>
            </View>

            <View style={{ paddingHorizontal: theme.space.screenX }}>
              <SegmentedControl
                testID="mung-cuoi-tab"
                accent="gold"
                accessibilityLabel={t('modules.mung-cuoi.tabLabel')}
                values={tabs.map((item) => t(`modules.mung-cuoi.tab.${item}`))}
                selectedIndex={tabs.indexOf(tab)}
                onChange={(change) => {
                  const next = tabs[change.nativeEvent.selectedSegmentIndex];
                  if (next) setTab(next);
                }}
                appearance="light"
                style={{ minHeight: theme.size.touchMin }}
              />
            </View>

            <View
              testID="mung-cuoi-summary"
              style={[
                styles.summary,
                styles.summaryCard,
                {
                  marginHorizontal: theme.space.screenX,
                  padding: theme.space.lg,
                  gap: theme.space.md,
                  borderRadius: theme.radius.card,
                  backgroundColor: theme.colors.goldSurface,
                  borderWidth: theme.liquidGlass.rimWidth,
                  borderTopColor: theme.liquidGlass.rimColor,
                  borderLeftColor: theme.liquidGlass.sideRimColor,
                  borderRightColor: theme.liquidGlass.sideRimColor,
                  borderBottomColor: theme.liquidGlass.bottomRimColor,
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
              <View style={styles.grow}>
                <Text style={[theme.type.caption, { color: theme.colors.onPrimaryMuted }]}>{t(`modules.mung-cuoi.total.${tab}`)}</Text>
                <Text testID="mung-cuoi-total" style={[theme.type.display, { color: theme.colors.onPrimary, fontVariant: ['tabular-nums'] }]}>
                  {formatMoney(summary.total)}
                </Text>
              </View>
              <Text testID="mung-cuoi-count" style={[theme.type.caption, { color: theme.colors.onPrimaryMuted, paddingBottom: theme.space.xs }]}>
                {t('modules.mung-cuoi.count', { count: summary.count })}
              </Text>
            </View>

            <View style={{ paddingHorizontal: theme.space.screenX }}>
              <GlassCard>
                <TextInput
                  testID="mung-cuoi-search"
                  accessibilityLabel={t('modules.mung-cuoi.search')}
                  value={query}
                  onChangeText={setQuery}
                  placeholder={t('modules.mung-cuoi.search')}
                  placeholderTextColor={theme.colors.textSecondary}
                  selectionColor={theme.colors.primary}
                  returnKeyType="search"
                  clearButtonMode="while-editing"
                  style={[theme.type.body, { color: theme.colors.text, minHeight: theme.size.touchMin }]}
                />
              </GlassCard>
            </View>

            <View style={{ paddingHorizontal: theme.space.screenX }}>
              <GlassCard separated testID="mung-cuoi-rows">
                {rows.length === 0 ? (
                  <Text style={[theme.type.body, { color: theme.colors.textSecondary, paddingVertical: theme.space.md }]}>
                    {query.trim() !== '' ? t('modules.mung-cuoi.noMatch', { query: query.trim() }) : t(`modules.mung-cuoi.empty.${tab}`)}
                  </Text>
                ) : null}
                {rows.map((row) => {
                  const caption = rowCaption(book, row);
                  return (
                    <Pressable
                      key={row.gift.id}
                      testID={`mung-cuoi-row-${row.gift.id}`}
                      accessibilityRole="button"
                      onPress={() => setProfileId(row.person.id)}
                      style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.md, paddingVertical: theme.space.xs }]}
                    >
                      <View style={styles.grow}>
                        <Text style={[theme.type.rowTitle, { color: theme.colors.text }]}>{row.person.name}</Text>
                        {caption ? <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{caption}</Text> : null}
                      </View>
                      <Text style={[theme.type.rowValue, { color: theme.colors.text }]}>{formatMoney(row.gift.amount)}</Text>
                    </Pressable>
                  );
                })}
              </GlassCard>
            </View>

            <Text style={[theme.type.notice, { color: theme.colors.textSecondary, paddingHorizontal: theme.space.screenX, fontFamily: fontFamilies[400] }]}>
              {t('modules.mung-cuoi.hint')}
            </Text>
            {book.gifts.length > 0 ? (
              <View style={{ paddingHorizontal: theme.space.screenX }}>
                <Button testID="mung-cuoi-export" variant="outline" label={t('modules.mung-cuoi.export')} onPress={exportCsv} />
              </View>
            ) : null}
          </ScrollView>

          <View
            style={{
              paddingHorizontal: theme.space.screenX,
              paddingTop: theme.space.sm,
              paddingBottom: androidKeyboardHeight > 0 ? theme.space.sm : Math.max(theme.space.lg, insets.bottom),
              gap: theme.space.sm,
            }}
          >
            {suggestion && value !== suggestion.amount ? (
              <LiquidGlassView variant="pill">
                <Pressable
                  testID="mung-cuoi-suggest"
                  accessibilityRole="button"
                  onPress={() => setAmount(formatMoneyInput(String(suggestion.amount)))}
                  style={[styles.row, { minHeight: theme.size.touchMin, paddingHorizontal: theme.space.md, gap: theme.space.sm }]}
                >
                  <Text style={[theme.type.caption, styles.grow, { color: theme.colors.textSecondary }]}>
                    {t('modules.mung-cuoi.suggest', { name: suggestion.name, amount: formatMoney(suggestion.amount) })}
                  </Text>
                  <Text style={[theme.type.compactTitle, { color: theme.colors.link }]}>{t('modules.mung-cuoi.suggestUse')}</Text>
                </Pressable>
              </LiquidGlassView>
            ) : null}
            <GlassCard>
              <View style={[styles.row, { gap: theme.space.sm, paddingVertical: theme.space.sm }]}>
                <TextInput
                  ref={nameInput}
                  testID="mung-cuoi-name"
                  accessibilityLabel={t(`modules.mung-cuoi.bar.nameLabel.${tab}`)}
                  value={name}
                  onChangeText={setName}
                  placeholder={t('modules.mung-cuoi.bar.name')}
                  placeholderTextColor={theme.colors.textSecondary}
                  selectionColor={theme.colors.primary}
                  returnKeyType="next"
                  submitBehavior="submit"
                  onSubmitEditing={() => amountInput.current?.focus()}
                  autoCapitalize="words"
                  style={[theme.type.body, styles.name, { color: theme.colors.text, minHeight: theme.size.touchMin }]}
                />
                <TextInput
                  ref={amountInput}
                  testID="mung-cuoi-amount"
                  accessibilityLabel={t('modules.mung-cuoi.bar.amount')}
                  value={amount}
                  onChangeText={(text) => setAmount(formatMoneyInput(text))}
                  placeholder={t('modules.mung-cuoi.bar.amount')}
                  placeholderTextColor={theme.colors.textSecondary}
                  selectionColor={theme.colors.primary}
                  keyboardType="number-pad"
                  returnKeyType="done"
                  submitBehavior="submit"
                  onSubmitEditing={add}
                  style={[theme.type.body, styles.grow, styles.right, { color: theme.colors.text, minHeight: theme.size.touchMin, fontVariant: ['tabular-nums'] }]}
                />
                <Button testID="mung-cuoi-add" variant="accent" label={t('modules.mung-cuoi.bar.add')} disabled={name.trim() === '' || value <= 0} onPress={add} />
              </View>
            </GlassCard>
          </View>
        </>
      )}

      {undo ? (
        <UndoBar
          testID="mung-cuoi-undo"
          message={t('modules.mung-cuoi.profile.deleted', { amount: formatMoney(undo.gift.amount) })}
          onUndo={() => {
            save((prev) => restoreGift(prev, undo.gift, undo.index));
            setUndo(null);
          }}
        />
      ) : null}

      <EventSheet
        visible={eventSheet}
        events={book.events}
        selectedId={event?.id ?? null}
        now={now()}
        onSelect={(id) => {
          setChosenEvent(id);
          setEventSheet(false);
        }}
        onCreate={(kind, at, customName) => {
          const created = customName ? { id: newId('s', now()), kind, name: customName, at } : { id: newId('s', now()), kind, at };
          save((prev) => addEvent(prev, created));
          setChosenEvent(created.id);
          setTab('received');
          setEventSheet(false);
        }}
        onClose={() => setEventSheet(false)}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  name: { flex: 1.3 },
  row: { flexDirection: 'row', alignItems: 'center' },
  right: { textAlign: 'right' },
  summary: { flexDirection: 'row', alignItems: 'flex-end' },
  summaryCard: { overflow: 'hidden', position: 'relative' },
  topReflect: { position: 'absolute', top: 0, left: 0, right: 0, height: 18 },
});
