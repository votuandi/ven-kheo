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
  onCreate: (kind: EventKind, at: number) => void;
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
  const [date, setDate] = useState(() => dateLabel(now));
  const [bad, setBad] = useState(false);
  const sorted = [...events].sort((a, b) => b.at - a.at);

  const create = () => {
    const at = parseDate(date, now);
    if (at === null) {
      setBad(true);
      return;
    }
    onCreate(kind, at);
  };

  return (
    <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 560 }} contentContainerStyle={{ gap: theme.space.md }}>
      {sorted.length > 0 ? (
        <View style={[styles.wrap, { gap: theme.space.sm }]}>
          {sorted.map((event) => (
            <FilterChip key={event.id} testID={`mung-cuoi-event-${event.id}`} label={eventLabel(event)} selected={event.id === selectedId} onPress={() => onSelect(event.id)} />
          ))}
        </View>
      ) : null}
      <GroupLabel>{t('modules.mung-cuoi.eventSheet.newTitle')}</GroupLabel>
      <View accessibilityRole="radiogroup" accessibilityLabel={t('modules.mung-cuoi.eventSheet.kind')} style={[styles.wrap, { gap: theme.space.sm }]}>
        {eventKinds.map((item) => (
          <FilterChip key={item} testID={`mung-cuoi-kind-${item}`} label={eventKindLabel(item)} selected={item === kind} onPress={() => setKind(item)} />
        ))}
      </View>
      <GlassCard>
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
      <Button testID="mung-cuoi-event-create" label={t('modules.mung-cuoi.eventSheet.create')} onPress={create} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  right: { textAlign: 'right' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
});
