import { StyleSheet, Text, View } from 'react-native';

import { ModuleIcon } from '@/components/module-icon';
import { formatDate, type FeeNotice } from '@/core/fee-notice';
import { t } from '@/core/i18n';
import { fontFamilies, useTheme } from '@/theme';

/** Dải báo bảng phí vừa đổi. Liên kết tới màn Bảng phí thêm ở US-10. */
export function FeeBanner({ notice }: { notice: FeeNotice }) {
  const theme = useTheme();
  return (
    <View
      testID="fee-banner"
      accessibilityRole="alert"
      style={[
        styles.banner,
        {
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
      <Text style={[theme.type.caption, styles.text, { color: theme.colors.goldText }]}>
        {t('home.feeNotice', { platform: notice.platform, date: formatDate(notice.changedAt) })}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center' },
  text: { flex: 1, fontSize: 13, fontFamily: fontFamilies[500] },
});
