import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { t } from '@/core/i18n';
import { useNotice, useServices } from '@/core/services';
import { useTheme } from '@/theme';

/** Thời gian một thông báo còn hiện. */
export const NOTICE_MS = 4000;

/**
 * Thông báo một câu ở đáy màn đang mở (US-11, AC 3), tự ẩn sau NOTICE_MS. Không chặn chạm: thao tác bên dưới
 * vẫn dùng được trong lúc thông báo hiện.
 */
export function NoticeHost() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { notices } = useServices();
  const notice = useNotice();

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => notices.dismiss(notice.id), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice, notices]);

  if (!notice) return null;
  return (
    <View
      pointerEvents="none"
      style={[styles.host, { paddingHorizontal: theme.space.screenX, bottom: insets.bottom + theme.space.xxl * 3 }]}
    >
      <View
        testID="notice"
        accessibilityLiveRegion="polite"
        accessibilityRole="alert"
        style={{
          backgroundColor: theme.colors.text,
          borderRadius: theme.radius.button,
          paddingHorizontal: theme.space.cardX,
          paddingVertical: theme.space.md,
        }}
      >
        <Text style={[theme.type.notice, { color: theme.colors.onPrimary }]}>{t(notice.message)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: 0, right: 0 },
});
