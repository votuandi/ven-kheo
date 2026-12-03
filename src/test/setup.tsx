// Thiết lập chung cho Jest.
// expo-symbols nạp font biểu tượng bất đồng bộ rồi mới vẽ; trong test chỉ cần một ô giữ chỗ.
jest.mock('expo-symbols', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { SymbolView: (props: object) => <View {...props} /> };
});
