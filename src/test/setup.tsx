import type { SegmentedControlProps as MockSegmentedControlProps } from '@expo/ui/community/segmented-control';

// Thiết lập chung cho Jest.
// expo-symbols nạp font biểu tượng bất đồng bộ rồi mới vẽ; trong test chỉ cần một ô giữ chỗ.
jest.mock('expo-symbols', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { SymbolView: (props: object) => <View {...props} /> };
});

// Thanh phân đoạn native của @expo/ui không vẽ được trong Jest; thay bằng các nút có cùng hợp đồng
// `values`, `selectedIndex`, `onChange` để test chọn sàn như người dùng.
jest.mock('@expo/ui/community/segmented-control', () => {
  const { Pressable, Text, View } = jest.requireActual<typeof import('react-native')>('react-native');
  function SegmentedControl({ values = [], selectedIndex, onChange, onValueChange, accessibilityLabel, testID }: MockSegmentedControlProps) {
    return (
      <View testID={testID} accessibilityLabel={accessibilityLabel} accessibilityRole="tablist">
        {values.map((value, index) => (
          <Pressable
            key={value}
            accessibilityRole="tab"
            accessibilityState={{ selected: index === selectedIndex }}
            onPress={() => {
              onValueChange?.(value);
              onChange?.({ nativeEvent: { selectedSegmentIndex: index, value } });
            }}
          >
            <Text>{value}</Text>
          </Pressable>
        ))}
      </View>
    );
  }
  return { __esModule: true, default: SegmentedControl, SegmentedControl };
});

jest.mock('expo-blur', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { BlurView: ({ children, ...props }: { children?: React.ReactNode }) => <View {...props}>{children}</View> };
});

jest.mock('expo-linear-gradient', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { LinearGradient: ({ children, ...props }: { children?: React.ReactNode }) => <View {...props}>{children}</View> };
});

jest.mock('react-native-svg', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  const Stub = ({ children, ...props }: { children?: React.ReactNode }) => <View {...props}>{children}</View>;
  return { __esModule: true, default: Stub, Svg: Stub, Circle: Stub, G: Stub, Path: Stub, Rect: Stub };
});

jest.mock('react-native-reanimated', () => {
  const { ScrollView, View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    __esModule: true,
    default: { View, ScrollView },
    Easing: {
      inOut: (fn: unknown) => fn,
      out: (fn: unknown) => fn,
      linear: (x: number) => x,
      quad: (x: number) => x,
      sin: (x: number) => x,
    },
    Extrapolation: { CLAMP: 'clamp' },
    interpolate: (_value: number, _input: number[], output: number[]) => output[0] ?? 0,
    useReducedMotion: () => false,
    useSharedValue: <T,>(initial: T) => ({ value: initial }),
    useAnimatedStyle: (factory: () => object) => factory(),
    useAnimatedScrollHandler: () => undefined,
    withDelay: <T,>(_ms: number, value: T) => value,
    withRepeat: <T,>(value: T) => value,
    withSequence: <T,>(...values: T[]) => values[0],
    withSpring: <T,>(value: T) => value,
    withTiming: <T,>(value: T) => value,
  };
});
