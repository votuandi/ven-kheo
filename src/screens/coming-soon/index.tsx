import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { ModuleIcon } from '@/components/module-icon';
import { t } from '@/core/i18n';
import { useServices } from '@/core/services';
import { useTheme } from '@/theme';

/**
 * Tấm trượt của module sắp có (US-02, AC 4): mô tả ngắn và nút "Báo tôi khi có".
 * Sự kiện module_interest gửi lúc chạm thẻ ở Trang chủ.
 */
export function ComingSoon({ id }: { id: string }) {
  const theme = useTheme();
  const { modules } = useServices();
  const [notified, setNotified] = useState(false);
  const module = modules.get(id);

  return (
    <View
      testID="coming-soon-sheet"
      style={[styles.root, { padding: theme.space.screenX, paddingTop: theme.space.xxl, gap: theme.space.lg }]}
    >
      {module ? (
        <>
          <View style={[styles.heading, { gap: theme.space.md }]}>
            <ModuleIcon icon={module.icon} color={theme.colors.primary} size={28} />
            <View style={[styles.flex, { gap: theme.space.xxs }]}>
              <Text accessibilityRole="header" style={[theme.type.screenTitle, { color: theme.colors.text }]}>
                {t(module.title)}
              </Text>
              <Text style={[theme.type.caption, { color: theme.colors.goldText }]}>{t('home.comingSoon')}</Text>
            </View>
          </View>
          <Text style={[theme.type.body, { color: theme.colors.textSecondary }]}>{t(module.summary)}</Text>
          {notified ? (
            <Text
              testID="coming-soon-confirmed"
              accessibilityLiveRegion="polite"
              style={[theme.type.bodyStrong, styles.confirmed, { color: theme.colors.positive, minHeight: theme.size.primaryButtonHeight }]}
            >
              {t('comingSoon.willNotify')}
            </Text>
          ) : (
            <Button testID="coming-soon-notify" label={t('comingSoon.notify')} onPress={() => setNotified(true)} />
          )}
        </>
      ) : (
        <Text style={[theme.type.body, { color: theme.colors.text }]}>{t('module.notFound')}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  heading: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  confirmed: { textAlign: 'center', textAlignVertical: 'center' },
});
