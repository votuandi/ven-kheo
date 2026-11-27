import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

// Màn chờ của Sprint 0. Trang chủ thật là US-02. Tên app chuyển vào tệp ngôn ngữ ở task i18n.
export function Home() {
  const theme = useTheme();
  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <View style={styles.center}>
        <Text accessibilityRole="header" testID="app-title" style={[theme.type.display, { color: theme.colors.text }]}>
          Vén Khéo
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
