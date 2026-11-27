import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// Màn chờ của Sprint 0. Trang chủ thật là US-02; theme và chuỗi dịch có ở các task
// Sprint 0 tiếp theo, nên màn này chưa đặt màu hay cỡ chữ riêng.
export function Home() {
  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.center}>
        <Text accessibilityRole="header" testID="app-title">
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
