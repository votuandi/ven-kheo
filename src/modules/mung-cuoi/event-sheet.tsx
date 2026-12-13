// Tấm chọn sự kiện của Sổ mừng cưới (US-27): đổi sang sự kiện đã có, hay tạo sự kiện mới (đám cưới, thôi nôi,
// tân gia) kèm ngày.
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { FilterChip } from '@/components/filter-chip';
import { GlassCard } from '@/components/glass-card';
import { GroupLabel } from '@/components/group-label';
import { Sheet } from '@/components/sheet';
import { t } from '@/core/i18n';
import { useTheme } from '@/theme';

import { dateLabel, eventKindLabel, eventLabel, parseDate } from './ledger';
import { eventKinds, type EventKind, type GiftEvent } from './schema';

type Props = {
  visible: boolean;
  events: readonly GiftEvent[];
  selectedId: string | null;
  now: number;
  onSelect: (eventId: string) => void;
  onCreate: (kind: EventKind, at: number, name?: string) => void;
  onClose: () => void;
};

export function EventSheet({ visible, events, selectedId, now, onSelect, onCreate, onClose }: Props) {
  return (
    <Sheet testID="mung-cuoi-event-sheet" visible={visible} onClose={onClose} title={t('modules.mung-cuoi.eventSheet.title')}>
      {visible ? <EventFields events={events} selectedId={selectedId} now={now} onSelect={onSelect} onCreate={onCreate} /> : null}
    </Sheet>
  );
}

function EventFields({ events, selectedId, now, onSelect, onCreate }: Omit<Props, 'visible' | 'onClose'>) {
  const theme = useTheme();
  const [kind, setKind] = useState<EventKind>('wedding');
  const [name, setName] = useState('');
  const [date, setDate] = useState(() => dateLabel(now));
  const [bad, setBad] = useState(false);
  const sorted = [...events].sort((a, b) => b.at - a.at);

  const create = () => {
    const at = parseDate(date, now);
    if (at === null) {
      setBad(true);
      return;
    }
    const trimmed = name.trim();
    const matchedKind = eventKinds.find((item) => eventKindLabel(item) === trimmed);
    onCreate(matchedKind ?? kind, at, trimmed !== '' && !matchedKind ? trimmed : undefined);
  };

  return (
    <ScrollView keyboardShouldPersistTaps="handled" style={styles.scroll} contentContainerStyle={{ gap: theme.space.md, paddingBottom: theme.space.sm }}>
      {sorted.length > 0 ? (
        <View style={[styles.wrap, { gap: theme.space.sm }]}>
          {sorted.map((event) => (
            <FilterChip key={event.id} testID={`mung-cuoi-event-${event.id}`} accent="gold" label={eventLabel(event)} selected={event.id === selectedId} onPress={() => onSelect(event.id)} />
          ))}
        </View>
      ) : null}
      <GroupLabel>{t('modules.mung-cuoi.eventSheet.newTitle')}</GroupLabel>
      <View accessibilityRole="radiogroup" accessibilityLabel={t('modules.mung-cuoi.eventSheet.kind')} style={[styles.wrap, { gap: theme.space.sm }]}>
        {eventKinds.map((item) => {
          const chipLabel = eventKindLabel(item);
          const isSelected = name.trim() === '' ? item === kind : name.trim() === chipLabel;
          return (
            <FilterChip
              key={item}
              testID={`mung-cuoi-kind-${item}`}
              accent="gold"
              label={chipLabel}
              selected={isSelected}
              onPress={() => {
                setKind(item);
                setName(chipLabel);
              }}
            />
          );
        })}
      </View>
      <GlassCard separated>
        <View style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.md }]}>
          <Text style={[theme.type.body, { color: theme.colors.textTertiary }]}>{t('modules.mung-cuoi.eventSheet.name')}</Text>
          <TextInput
            testID="mung-cuoi-event-name"
            accessibilityLabel={t('modules.mung-cuoi.eventSheet.name')}
            value={name}
            onChangeText={setName}
            placeholder={t('modules.mung-cuoi.eventSheet.namePlaceholder')}
            placeholderTextColor={theme.colors.textSecondary}
            selectionColor={theme.colors.primary}
            style={[theme.type.body, styles.grow, styles.right, { color: theme.colors.text, minHeight: theme.size.touchMin }]}
          />
        </View>
        <View style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.md }]}>
          <Text style={[theme.type.body, { color: theme.colors.textTertiary }]}>{t('modules.mung-cuoi.eventSheet.date')}</Text>
          <TextInput
            testID="mung-cuoi-event-date"
            accessibilityLabel={t('modules.mung-cuoi.eventSheet.date')}
            value={date}
            onChangeText={(value) => {
              setDate(value);
              setBad(false);
            }}
            placeholder={t('modules.mung-cuoi.eventSheet.datePlaceholder')}
            placeholderTextColor={theme.colors.textSecondary}
            selectionColor={theme.colors.primary}
            keyboardType="numbers-and-punctuation"
            style={[theme.type.body, styles.grow, styles.right, { color: theme.colors.text, minHeight: theme.size.touchMin }]}
          />
        </View>
      </GlassCard>
      {bad ? (
        <Text testID="mung-cuoi-event-error" accessibilityLiveRegion="polite" style={[theme.type.notice, { color: theme.colors.negative }]}>
          {t('modules.mung-cuoi.eventSheet.badDate')}
        </Text>
      ) : null}
      <Button testID="mung-cuoi-event-create" tone="gold" label={t('modules.mung-cuoi.eventSheet.create')} onPress={create} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexShrink: 1 },
  grow: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  right: { textAlign: 'right' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
});
