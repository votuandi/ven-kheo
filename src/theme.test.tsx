import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import tokens from '../design/tokens.json';
import { colorSchemes, ThemeProvider, themes, useTheme } from '@/theme';

function Probe() {
  const theme = useTheme();
  return <Text testID="probe">{`${theme.scheme}:${theme.colors.background}`}</Text>;
}

describe('theme', () => {
  it('bảng sáng lấy mọi màu từ design/tokens.json theo tên vai trò', () => {
    for (const [role, value] of Object.entries(tokens.color)) {
      expect(themes.light.colors[role as keyof typeof themes.light.colors]).toBe(value);
    }
  });

  it('mọi bảng màu có cùng bộ vai trò, để thêm bảng tối không phải sửa màn nào', () => {
    const roles = Object.keys(themes.light.colors).sort();
    for (const scheme of colorSchemes) {
      expect(Object.keys(themes[scheme].colors).sort()).toEqual(roles);
    }
  });

  it('chữ lấy cỡ và độ đậm từ tokens, số tiền dùng chữ số cùng độ rộng', () => {
    expect(themes.light.type.body.fontSize).toBe(tokens.type.body.size);
    expect(themes.light.type.groupLabel.textTransform).toBe('uppercase');
    expect(themes.light.type.groupLabel.letterSpacing).toBe(tokens.type.groupLabel.letterSpacing);
    expect(themes.light.type.display.lineHeight).toBe(tokens.type.display.lineHeight);
    expect(themes.light.type.money.fontVariant).toEqual(['tabular-nums']);
  });

  it('viền kính được tách từ chuỗi CSS trong tokens', () => {
    expect(themes.light.glass.borderWidth).toBe(1);
    expect(themes.light.glass.borderColor).toBe('rgba(255,255,255,0.90)');
  });

  it('useTheme trả bảng sáng khi không có provider', async () => {
    await render(<Probe />);
    expect(screen.getByTestId('probe')).toHaveTextContent(`light:${tokens.color.background}`);
  });

  it('ThemeProvider chọn bảng theo scheme', async () => {
    await render(
      <ThemeProvider scheme="light">
        <Probe />
      </ThemeProvider>,
    );
    expect(screen.getByTestId('probe')).toHaveTextContent(`light:${themes.light.colors.background}`);
  });
});
