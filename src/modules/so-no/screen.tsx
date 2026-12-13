// Màn Sổ nợ (US-26): tổng đang nợ, danh sách người xếp theo số tiền, ghi nợ, ghi trả, nhắc nợ; mở một người
// thấy lịch sử ghi và xóa dòng có hoàn tác.
import { LiquidGlassSegmentedControl as SegmentedControl } from '@/components/liquid-glass-segmented-control';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { GlassCard } from '@/components/glass-card';
import { GroupLabel } from '@/components/group-label';
import { LiquidGlassView } from '@/components/liquid-glass';
import { ModuleBackdrop } from '@/components/module-backdrop';
import { ModuleMascotBanner, type MascotMood } from '@/components/module-mascot';
import { UndoBar } from '@/components/undo-bar';
import { toDocumentParams } from '@/core/document';
import { t, type TranslationKey } from '@/core/i18n';
import type { ModuleScreenProps } from '@/core/module-registry';
import { formatMoney, formatSignedMoney } from '@/core/money';
import { paywallHref } from '@/core/paywall';
import { usePreference, useServices } from '@/core/services';
import { fontFamilies, useTheme } from '@/theme';

import { balanceOf, checkPayment } from './calc';
import { DetailView } from './detail';
import {
  activePeopleCount,
  addEntry,
  balanceOfPerson,
  directionTotal,
  entriesOf,
  entryReminderId,
  findPerson,
  openPeople,
  personCaption,
  readBook,
  reminderDocument,
  reminderMessage,
  removeEntry,
  restoreEntry,
  setEntryReminder,
  todayEntries,
} from './ledger';
import { BOOK_KEY, directions, MODULE_ID, UNDO_MS, type Book, type Direction, type Entry, type Person } from './schema';
import { EntrySheet, RemindSheet, ScheduleReminderSheet, type EntryForm, type EntryRequest } from './sheets';

const newId = (prefix: string, time: number) => `${prefix}-${time.toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

export function SoNoScreen(_props: ModuleScreenProps) {
  const theme = useTheme();
  const router = useRouter();
  const { preferences, entitlements, paywall, analytics, reminders, notices, now } = useServices();
  const book = readBook(usePreference(BOOK_KEY));
  const [direction, setDirection] = useState<Direction>('owedToMe');
  const [detail, setDetail] = useState<string | null>(null);
  const [entry, setEntry] = useState<EntryRequest | null>(null);
  const [remind, setRemind] = useState<string | null>(null);
  const [scheduleTarget, setScheduleTarget] = useState<{ person: Person; entry: Entry } | null>(null);
  const [undo, setUndo] = useState<{ entry: Entry; index: number } | null>(null);

  // Hoàn tác xóa trong 5 giây (AC 4).
  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), UNDO_MS);
    return () => clearTimeout(timer);
  }, [undo]);

  const current = () => readBook(preferences.get(BOOK_KEY));
  const save = (change: (prev: Book) => Book) => preferences.set(BOOK_KEY, change(current()));
  const limit = entitlements.recordLimit(MODULE_ID);

  const scheduleNotification = async (person: Person, targetEntry: Entry, at: number, notifySaved = false) => {
    const isPay = person.direction === 'iOwe';
    const note = targetEntry.note.trim();
    const title = t(isPay ? 'modules.so-no.schedule.notifPayTitle' : 'modules.so-no.schedule.notifCollectTitle', { name: person.name });
    const body = note
      ? t(isPay ? 'modules.so-no.schedule.notifPayBodyNote' : 'modules.so-no.schedule.notifCollectBodyNote', {
          name: person.name,
          amount: formatMoney(targetEntry.amount),
          note,
        })
      : t(isPay ? 'modules.so-no.schedule.notifPayBody' : 'modules.so-no.schedule.notifCollectBody', {
          name: person.name,
          amount: formatMoney(targetEntry.amount),
        });
    const outcome = await reminders.scheduleAt(entryReminderId(targetEntry.id), { at, title, body });
    if (outcome === 'denied') {
      notices.show('modules.so-no.schedule.deniedNotice');
    } else if (notifySaved) {
      notices.show('modules.so-no.schedule.savedNotice');
    }
  };

  const submit = (form: EntryForm): TranslationKey | null => {
    const book = current();
    const existing = findPerson(book, direction, form.name);
    if (form.kind === 'payment' && !existing) return 'modules.so-no.entry.unknownPerson';
    const person = existing ?? { id: newId('p', now()), name: form.name, direction };
    const balance = existing ? balanceOfPerson(book, existing.id) : 0;
    const write = () => {
      const created: Entry = {
        id: newId('e', now()),
        personId: person.id,
        kind: form.kind,
        amount: form.amount,
        note: form.note,
        at: form.at,
        ...(form.reminderAt !== undefined ? { reminderAt: form.reminderAt } : {}),
      };
      save((prev) => addEntry(prev, created, person));
      analytics.track('record_saved', { module: MODULE_ID });
      if (form.reminderAt !== undefined) {
        void scheduleNotification(person, created, form.reminderAt, true);
      }
      setEntry(null);
    };
    // Bản miễn phí ghi tối đa 3 người đang có nợ (AC 5): người mới, hay người đã trả hết được ghi lại, chiếm thêm một chỗ.
    const canWrite = () => balance !== 0 || entitlements.canCreateRecord(MODULE_ID, activePeopleCount(current()));
    const gated = () => {
      if (canWrite()) {
        write();
        return;
      }
      setEntry(null);
      paywall.hold({ canResume: canWrite, resume: write });
      router.push(paywallHref('record-limit', MODULE_ID));
    };
    // Trả quá số đang nợ thì hỏi lại; chỉ ghi khi người dùng xác nhận trả dư (AC 1).
    if (form.kind === 'payment' && checkPayment(balance, form.amount) === 'overpay') {
      Alert.alert(
        t('modules.so-no.entry.overpayTitle'),
        t('modules.so-no.entry.overpayMessage', {
          name: person.name,
          balance: formatMoney(Math.max(balance, 0)),
          amount: formatMoney(form.amount),
          extra: formatMoney(form.amount - Math.max(balance, 0)),
        }),
        [
          { text: t('modules.so-no.entry.cancel'), style: 'cancel' },
          { text: t('modules.so-no.entry.overpayConfirm'), onPress: gated },
        ],
      );
      return null;
    }
    gated();
    return null;
  };

  const removeLine = (line: Entry) => {
    const book = current();
    const index = book.entries.findIndex((item) => item.id === line.id);
    if (index < 0) return;
    const go = () => {
      save((prev) => removeEntry(prev, line.id));
      if (line.reminderAt !== undefined) {
        void reminders.cancel(entryReminderId(line.id));
      }
      setUndo({ entry: line, index });
    };
    const before = balanceOfPerson(book, line.personId);
    const after = balanceOf(entriesOf(removeEntry(book, line.id), line.personId));
    // Bỏ một dòng ghi nợ mà thành trả dư thì hỏi lại, để số dư không âm ngoài ý muốn (AC 1).
    if (after < 0 && after < before) {
      const name = book.people.find((person) => person.id === line.personId)?.name ?? '';
      Alert.alert(t('modules.so-no.deleteOverpayTitle'), t('modules.so-no.deleteOverpayMessage', { name, extra: formatMoney(-after) }), [
        { text: t('modules.so-no.entry.cancel'), style: 'cancel' },
        { text: t('modules.so-no.deleteConfirm'), style: 'destructive', onPress: go },
      ]);
      return;
    }
    go();
  };

  const remindPerson = remind ? book.people.find((person) => person.id === remind) : undefined;
  const remindBalance = remindPerson ? balanceOfPerson(book, remindPerson.id) : 0;
  const sendReminder = (message: string) => {
    setRemind(null);
    // Bảng chia sẻ của hệ điều hành: người dùng chọn Zalo hay tin nhắn và bấm gửi ở đó (AC 3).
    void Share.share({ message }).catch(() => undefined);
  };
  const sendWithQr = () => {
    if (!remindPerson) return;
    setRemind(null);
    router.push({ pathname: '/document', params: toDocumentParams(reminderDocument(remindPerson, entriesOf(book, remindPerson.id), now())) });
  };

  const detailPerson = detail ? book.people.find((person) => person.id === detail) : undefined;
  const people = openPeople(book, direction);
  const total = directionTotal(book, direction);
  const today = todayEntries(book, direction, now());
  const hasPeopleInDirection = book.people.some((person) => person.direction === direction);
  const mascotMood: MascotMood = total.total > 0 ? 'negative' : hasPeopleInDirection ? 'positive' : 'default';
  const suggestions = book.people
    .filter((person) => person.direction === direction && (entry?.kind !== 'payment' || balanceOfPerson(book, person.id) > 0))
    .map((person) => person.name);

  return (
    <View style={[styles.grow, { backgroundColor: theme.colors.piggyStart }]}>
      <ModuleBackdrop variant="warm" />
      {detailPerson ? (
        <DetailView
          person={detailPerson}
          entries={entriesOf(book, detailPerson.id)}
          onBack={() => setDetail(null)}
          onAdd={(kind) => setEntry({ kind, name: detailPerson.name })}
          onRemind={() => setRemind(detailPerson.id)}
          onScheduleReminder={(targetEntry) => setScheduleTarget({ person: detailPerson, entry: targetEntry })}
          onRemove={removeLine}
        />
      ) : (
        <ScrollView
          testID="so-no"
          style={styles.grow}
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={{ paddingTop: theme.space.xs, paddingBottom: theme.space.xl, gap: theme.space.md }}
        >
          <View style={{ paddingHorizontal: theme.space.screenX }}>
            <ModuleMascotBanner
              mascot="shoe"
              motion="coin"
              mood={mascotMood}
              title={t('modules.so-no.title')}
              subtitle={t('modules.so-no.summary')}
            />
          </View>

          <View style={{ paddingHorizontal: theme.space.screenX }}>
            <SegmentedControl
              testID="so-no-direction"
              accent="green"
              accessibilityLabel={t('modules.so-no.directionLabel')}
              values={directions.map((item) => t(`modules.so-no.direction.${item}`))}
              selectedIndex={directions.indexOf(direction)}
              onChange={(event) => {
                const next = directions[event.nativeEvent.selectedSegmentIndex];
                if (next) setDirection(next);
              }}
              appearance="light"
              style={{ minHeight: theme.size.touchMin }}
            />
          </View>

          <View style={{ paddingHorizontal: theme.space.screenX }}>
            <LiquidGlassView
              testID="so-no-summary"
              variant="hero"
              tone="green"
              contentStyle={[styles.summary, { paddingHorizontal: theme.space.lg, paddingVertical: theme.space.md, gap: theme.space.md }]}
            >
              <View style={styles.grow}>
                <Text style={[theme.type.caption, { color: theme.colors.tealText }]}>{t(`modules.so-no.total.${direction}`)}</Text>
                <Text testID="so-no-total" style={[theme.type.display, { color: theme.colors.tealText, fontVariant: ['tabular-nums'] }]}>
                  {formatMoney(total.total)}
                </Text>
              </View>
              <Text style={[theme.type.caption, { color: theme.colors.textSecondary, paddingBottom: theme.space.xs }]}>
                {t('modules.so-no.people', { count: total.count })}
              </Text>
            </LiquidGlassView>
          </View>

          <View style={{ paddingHorizontal: theme.space.screenX, gap: theme.space.sm }}>
            <GroupLabel>{t('modules.so-no.sorted')}</GroupLabel>
            <GlassCard separated testID="so-no-people">
              {people.length === 0 ? (
                <Text style={[theme.type.body, { color: theme.colors.textSecondary, paddingVertical: theme.space.md }]}>{t(`modules.so-no.empty.${direction}`)}</Text>
              ) : null}
              {people.map(({ person, balance, entries }) => (
                <View key={person.id} style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.sm }]}>
                  <Pressable
                    testID={`so-no-person-${person.id}`}
                    accessibilityRole="button"
                    onPress={() => setDetail(person.id)}
                    style={[styles.row, styles.grow, { minHeight: theme.size.touchMin, gap: theme.space.md, paddingVertical: theme.space.xs }]}
                  >
                    <View style={styles.grow}>
                      <Text style={[theme.type.rowTitle, { color: theme.colors.text }]}>{person.name}</Text>
                      <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>
                        {balance < 0 ? t('modules.so-no.overpaid', { amount: formatMoney(-balance) }) : personCaption(entries, now())}
                      </Text>
                    </View>
                    <Text testID={`so-no-balance-${person.id}`} style={[theme.type.rowValue, { color: balance < 0 ? theme.colors.tealText : theme.colors.text }]}>
                      {formatMoney(balance)}
                    </Text>
                  </Pressable>
                  {direction === 'owedToMe' && balance > 0 ? (
                    <Pressable
                      testID={`so-no-remind-${person.id}`}
                      accessibilityRole="button"
                      accessibilityLabel={t('modules.so-no.remindLabel', { name: person.name })}
                      onPress={() => setRemind(person.id)}
                      style={[
                        styles.center,
                        {
                          minHeight: theme.size.touchMin,
                          paddingHorizontal: theme.space.md,
                          borderRadius: theme.radius.pill,
                          backgroundColor: theme.colors.goldTint,
                          borderWidth: theme.liquidGlass.rimWidth,
                          borderTopColor: theme.liquidGlass.rimColor,
                          borderLeftColor: theme.liquidGlass.sideRimColor,
                          borderRightColor: theme.liquidGlass.sideRimColor,
                          borderBottomColor: theme.liquidGlass.bottomRimColor,
                          boxShadow: theme.liquidGlass.pillShadow,
                        },
                      ]}
                    >
                      <Text style={[theme.type.compactTitle, { color: theme.colors.goldText }]}>{t('modules.so-no.remindButton')}</Text>
                    </Pressable>
                  ) : null}
                </View>
              ))}
            </GlassCard>
          </View>

          {today.length > 0 ? (
            <View style={{ paddingHorizontal: theme.space.screenX, gap: theme.space.sm }}>
              <GroupLabel>{t('modules.so-no.today')}</GroupLabel>
              <GlassCard separated testID="so-no-today">
                {today.map(({ entry: line, person }) => {
                  const cleared = line.kind === 'payment' && balanceOfPerson(book, person.id) === 0;
                  const key = `${line.kind}${direction === 'iOwe' ? 'IOwe' : ''}` as const;
                  return (
                    <View key={line.id} style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.md, paddingVertical: theme.space.xs }]}>
                      <View style={styles.grow}>
                        <Text style={[theme.type.body, { color: theme.colors.text }]}>{t(`modules.so-no.todayLine.${key}`, { name: person.name })}</Text>
                        {cleared || line.note ? (
                          <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{cleared ? t('modules.so-no.todayLine.cleared') : line.note}</Text>
                        ) : null}
                      </View>
                      <Text style={[theme.type.rowValue, { color: line.kind === 'payment' ? theme.colors.tealText : theme.colors.text }]}>
                        {formatSignedMoney(line.kind === 'payment' ? -line.amount : line.amount)}
                      </Text>
                    </View>
                  );
                })}
              </GlassCard>
            </View>
          ) : null}

          <Text style={[theme.type.notice, { color: theme.colors.textSecondary, paddingHorizontal: theme.space.screenX, fontFamily: fontFamilies[400] }]}>
            {limit === null ? t('modules.so-no.remindHint') : t('modules.so-no.freeHint', { limit })}
          </Text>
        </ScrollView>
      )}

      {detailPerson ? null : (
        <View
          style={[
            styles.row,
            {
              paddingHorizontal: theme.space.screenX,
              paddingTop: theme.space.sm,
              paddingBottom: theme.space.lg,
              gap: theme.space.sm,
              backgroundColor: theme.liquidGlass.cardFill,
              borderTopWidth: theme.liquidGlass.rimWidth,
              borderTopColor: theme.liquidGlass.rimColor,
              boxShadow: theme.liquidGlass.sheetShadow,
            },
          ]}
        >
          <Button testID="so-no-add-debt" tone="green" label={t('modules.so-no.addDebt')} onPress={() => setEntry({ kind: 'debt', name: '' })} style={styles.grow} />
          <Button testID="so-no-add-payment" variant="outline" label={t('modules.so-no.addPayment')} onPress={() => setEntry({ kind: 'payment', name: '' })} style={styles.grow} />
        </View>
      )}

      {undo ? (
        <UndoBar
          testID="so-no-undo"
          message={t('modules.so-no.detail.deleted', { amount: formatMoney(undo.entry.amount) })}
          onUndo={() => {
            save((prev) => restoreEntry(prev, undo.entry, undo.index));
            const restoredPerson = current().people.find((p) => p.id === undo.entry.personId);
            if (restoredPerson && undo.entry.reminderAt && undo.entry.reminderAt > now()) {
              void scheduleNotification(restoredPerson, undo.entry, undo.entry.reminderAt);
            }
            setUndo(null);
          }}
        />
      ) : null}

      <EntrySheet request={entry} direction={direction} suggestions={suggestions} now={now()} onSubmit={submit} onClose={() => setEntry(null)} />
      <ScheduleReminderSheet
        target={scheduleTarget}
        now={now()}
        onSave={(targetEntry, reminderAt) => {
          const person = scheduleTarget?.person;
          save((prev) => setEntryReminder(prev, targetEntry.id, reminderAt));
          if (person) {
            void scheduleNotification(person, targetEntry, reminderAt, true);
          }
          setScheduleTarget(null);
        }}
        onCancelReminder={(targetEntry) => {
          save((prev) => setEntryReminder(prev, targetEntry.id, undefined));
          void reminders.cancel(entryReminderId(targetEntry.id));
          notices.show('modules.so-no.schedule.canceledNotice');
          setScheduleTarget(null);
        }}
        onClose={() => setScheduleTarget(null)}
      />
      <RemindSheet
        name={remindPerson?.name ?? null}
        message={remindPerson ? reminderMessage(remindPerson.name, remindBalance) : ''}
        onSend={sendReminder}
        onSendWithQr={sendWithQr}
        onClose={() => setRemind(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
  summary: { flexDirection: 'row', alignItems: 'flex-end' },
});
