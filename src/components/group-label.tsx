import { Text, type StyleProp, type TextStyle } from 'react-native';

import { useTheme } from '@/theme';

type Props = {
  children: string;
  style?: StyleProp<TextStyle>;
};

/** Nhãn nhóm: chữ in hoa nhỏ đặt trên một thẻ hoặc đầu một nhóm dòng. */
export function GroupLabel({ children, style }: Props) {
  const theme = useTheme();
  return (
    <Text accessibilityRole="header" style={[theme.type.groupLabel, { color: theme.colors.textSecondary }, style]}>
      {children}
    </Text>
  );
}
