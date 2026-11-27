import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { t } from '@/core/i18n';
import { useTheme } from '@/theme';

/** Tab "Đã lưu". Danh sách bản ghi là US-08. */
export function Saved() {
  const theme = useTheme();
  return (
    <SafeAreaView edges={['top']} style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <View testID="saved-screen" style={{ padding: theme.space.screenX, gap: theme.space.md }}>
        <Text accessibilityRole="header" style={[theme.type.screenTitleLarge, { color: theme.colors.text }]}>
          {t('tabs.saved')}
        </Text>
        <Text style={[theme.type.body, { color: theme.colors.textSecondary }]}>{t('saved.empty')}</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
