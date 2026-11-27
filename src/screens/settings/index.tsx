import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { t } from '@/core/i18n';
import { useTheme } from '@/theme';

/** Tab "Cài đặt". Nội dung là US-12. */
export function Settings() {
  const theme = useTheme();
  return (
    <SafeAreaView edges={['top']} style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <View testID="settings-screen" style={{ padding: theme.space.screenX, gap: theme.space.md }}>
        <Text accessibilityRole="header" style={[theme.type.screenTitleLarge, { color: theme.colors.text }]}>
          {t('tabs.settings')}
        </Text>
        <Text style={[theme.type.body, { color: theme.colors.textSecondary }]}>{t('settings.pending')}</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
