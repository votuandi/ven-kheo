import { Platform, Pressable, StyleSheet, Text } from 'react-native';

import { ModuleIcon } from '@/components/module-icon';
import { formatDate, type FeeNotice } from '@/core/fee-notice';
import { t } from '@/core/i18n';
import { useTheme } from '@/theme';

/** Dải báo bảng phí vừa đổi; chạm để mở màn Bảng phí (US-10). */
export function FeeBanner({ notice, onPress }: { notice: FeeNotice; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      testID="fee-banner"
      accessibilityRole="button"
      accessibilityHint={t('home.feeNoticeHint')}
      onPress={onPress}
      android_ripple={{ color: theme.colors.goldTint, foreground: true }}
      style={({ pressed }) => [
        styles.banner,
        pressed && Platform.OS === 'ios' ? { opacity: 0.85 } : null,
        {
          overflow: 'hidden',
          backgroundColor: theme.colors.goldTint,
          borderRadius: theme.radius.button - 2,
          minHeight: theme.size.touchMin,
          paddingHorizontal: theme.space.cardX,
          paddingVertical: theme.space.sm,
          gap: theme.space.sm,
        },
      ]}
    >
      <ModuleIcon icon={{ ios: 'info.circle', android: 'info' }} color={theme.colors.goldText} size={18} />
      <Text style={[theme.type.notice, styles.text, { color: theme.colors.goldText }]}>
        {t('home.feeNotice', { platform: notice.platform, date: formatDate(notice.changedAt) })}
      </Text>
      <ModuleIcon icon={{ ios: 'chevron.right', android: 'chevron_right' }} color={theme.colors.goldText} size={14} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center' },
  text: { flex: 1 },
});
