import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { GlassCard } from '@/components/glass-card';
import { GroupLabel } from '@/components/group-label';
import { t } from '@/core/i18n';
import type { ModuleScreenProps } from '@/core/module-registry';
import { formatNumber } from '@/core/money';
import type { RecordValue } from '@/core/records';
import { useServices } from '@/core/services';
import { useTheme } from '@/theme';

function display(value: RecordValue): string {
  return typeof value === 'number' && Number.isSafeInteger(value) ? formatNumber(value) : String(value);
}

/**
 * Màn tạm cho module đã đăng ký nhưng chưa có màn tính (US-03 đến US-07 thay bằng màn thật).
 * Mở từ "Gần đây" thì hiện đủ số đã nhập của bản ghi.
 */
export function ModulePlaceholder({ recordId }: ModuleScreenProps) {
  const theme = useTheme();
  const { records } = useServices();
  const record = recordId ? records.get(recordId) : undefined;

  return (
    <ScrollView
      style={{ backgroundColor: theme.colors.background }}
      contentContainerStyle={{ padding: theme.space.screenX, gap: theme.space.xl }}
      contentInsetAdjustmentBehavior="automatic"
    >
      <Text style={[theme.type.body, { color: theme.colors.textSecondary }]}>{t('module.pending')}</Text>
      {recordId && !record ? (
        <Text style={[theme.type.body, { color: theme.colors.text }]}>{t('module.recordNotFound')}</Text>
      ) : null}
      {record ? (
        <View style={{ gap: theme.space.md }}>
          <GroupLabel>{record.name}</GroupLabel>
          <GlassCard separated testID="record-inputs">
            {Object.entries(record.inputs).map(([key, value]) => (
              <View key={key} style={[styles.row, { minHeight: theme.size.rowMinHeight }]}>
                <Text style={[theme.type.body, styles.label, { color: theme.colors.textSecondary }]}>{key}</Text>
                <Text testID={`record-input-${key}`} style={[theme.type.moneyStrong, { color: theme.colors.text }]}>
                  {display(value)}
                </Text>
              </View>
            ))}
          </GlassCard>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { flexShrink: 1 },
});
