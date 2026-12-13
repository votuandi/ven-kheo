// Hồ sơ một người trong Sổ mừng cưới (US-27): quan hệ, khoản người đó đã mừng mình qua mọi sự kiện và khoản mình
// đã đi (AC 3); xóa một phong bì có hoàn tác.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { GlassCard } from '@/components/glass-card';
import { GroupLabel } from '@/components/group-label';
import { LiquidGlassView } from '@/components/liquid-glass';
import { t } from '@/core/i18n';
import { formatMoney } from '@/core/money';
import { useTheme } from '@/theme';

import { dateLabel, eventLabel, type PersonProfile } from './ledger';
import type { Gift, Person } from './schema';

type Props = {
  person: Person;
  profile: PersonProfile;
  onBack: () => void;
  onRelation: (relation: string) => void;
  onRemove: (gift: Gift) => void;
};

export function ProfileView({ person, profile, onBack, onRelation, onRemove }: Props) {
  const theme = useTheme();
  const [relation, setRelation] = useState(person.relation);
  const commit = () => {
    if (relation.trim() !== person.relation) onRelation(relation);
  };

  const line = (gift: Gift, title: string) => (
    <View key={gift.id} testID={`mung-cuoi-gift-${gift.id}`} style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.sm, paddingVertical: theme.space.xs }]}>
      <Text style={[theme.type.body, styles.grow, { color: theme.colors.text }]}>{title}</Text>
      <Text style={[theme.type.rowValue, { color: theme.colors.text }]}>{formatMoney(gift.amount)}</Text>
      <Pressable
        testID={`mung-cuoi-delete-${gift.id}`}
        accessibilityRole="button"
        accessibilityLabel={t('modules.mung-cuoi.profile.delete', { amount: formatMoney(gift.amount), date: dateLabel(gift.at) })}
        onPress={() => onRemove(gift)}
        style={[styles.center, { minWidth: theme.size.touchMin, minHeight: theme.size.touchMin }]}
      >
        <Text style={[theme.type.bodyStrong, { color: theme.colors.textTertiary }]}>×</Text>
      </Pressable>
    </View>
  );

  const empty = (text: string) => <Text style={[theme.type.body, { color: theme.colors.textSecondary, paddingVertical: theme.space.md }]}>{text}</Text>;

  return (
    <ScrollView
      testID="mung-cuoi-profile"
      style={styles.grow}
      keyboardShouldPersistTaps="handled"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingHorizontal: theme.space.screenX, paddingTop: theme.space.xs, paddingBottom: theme.space.xxl * 3, gap: theme.space.md }}
    >
      <Pressable testID="mung-cuoi-profile-back" accessibilityRole="button" onPress={onBack} style={[styles.row, { minHeight: theme.size.touchMin }]}>
        <Text style={[theme.type.compactTitle, { color: theme.colors.link }]}>{`‹ ${t('modules.mung-cuoi.profile.back')}`}</Text>
      </Pressable>
      <Text accessibilityRole="header" style={[theme.type.screenTitle, { color: theme.colors.text }]}>
        {person.name}
      </Text>
      <GlassCard>
        <View style={[styles.row, { minHeight: theme.size.rowMinHeight, gap: theme.space.md }]}>
          <Text style={[theme.type.body, { color: theme.colors.textTertiary }]}>{t('modules.mung-cuoi.profile.relation')}</Text>
          <TextInput
            testID="mung-cuoi-profile-relation"
            accessibilityLabel={t('modules.mung-cuoi.profile.relation')}
            value={relation}
            onChangeText={setRelation}
            onEndEditing={commit}
            onSubmitEditing={commit}
            placeholder={t('modules.mung-cuoi.profile.relationPlaceholder')}
            placeholderTextColor={theme.colors.textSecondary}
            selectionColor={theme.colors.primary}
            returnKeyType="done"
            style={[theme.type.body, styles.grow, styles.right, { color: theme.colors.text, minHeight: theme.size.touchMin }]}
          />
        </View>
      </GlassCard>

      <View style={[styles.row, { gap: theme.space.md }]}>
        <LiquidGlassView variant="card" style={styles.grow} contentStyle={{ paddingHorizontal: theme.space.cardX, paddingVertical: theme.space.md, gap: theme.space.xxs }}>
          <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t('modules.mung-cuoi.profile.receivedTotal')}</Text>
          <Text testID="mung-cuoi-profile-received" style={[theme.type.rowValue, { color: theme.colors.text }]}>
            {formatMoney(profile.receivedTotal)}
          </Text>
        </LiquidGlassView>
        <LiquidGlassView variant="card" style={styles.grow} contentStyle={{ paddingHorizontal: theme.space.cardX, paddingVertical: theme.space.md, gap: theme.space.xxs }}>
          <Text style={[theme.type.caption, { color: theme.colors.textSecondary }]}>{t('modules.mung-cuoi.profile.givenTotal')}</Text>
          <Text testID="mung-cuoi-profile-given" style={[theme.type.rowValue, { color: theme.colors.text }]}>
            {formatMoney(profile.givenTotal)}
          </Text>
        </LiquidGlassView>
      </View>

      <GroupLabel>{t('modules.mung-cuoi.profile.received')}</GroupLabel>
      <GlassCard separated testID="mung-cuoi-profile-received-list">
        {profile.received.length === 0 ? empty(t('modules.mung-cuoi.profile.emptyReceived')) : null}
        {profile.received.map(({ gift, event }) => line(gift, event ? eventLabel(event) : dateLabel(gift.at)))}
      </GlassCard>

      <GroupLabel>{t('modules.mung-cuoi.profile.given')}</GroupLabel>
      <GlassCard separated testID="mung-cuoi-profile-given-list">
        {profile.given.length === 0 ? empty(t('modules.mung-cuoi.profile.emptyGiven')) : null}
        {profile.given.map((gift) => line(gift, t('modules.mung-cuoi.profile.givenLine', { date: dateLabel(gift.at) })))}
      </GlassCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  right: { textAlign: 'right' },
  center: { alignItems: 'center', justifyContent: 'center' },
});
