import { fireEvent, render, screen, userEvent } from '@testing-library/react-native';
import { useState } from 'react';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { GlassCard } from '@/components/glass-card';
import { GroupLabel } from '@/components/group-label';
import { MoneyInputRow } from '@/components/money-input-row';
import { ResultPanel } from '@/components/result-panel';
import { themes } from '@/theme';

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

describe('GlassCard', () => {
  it('ngăn các dòng bằng đường mảnh khi separated', async () => {
    await render(
      <GlassCard separated>
        <Text>Một</Text>
        <Text>Hai</Text>
        <Text>Ba</Text>
      </GlassCard>,
    );
    expect(screen.getAllByTestId('glass-card-divider')).toHaveLength(2);
    expect(screen.getByText('Ba')).toBeOnTheScreen();
  });

  it('không có đường ngăn khi không separated', async () => {
    await render(
      <GlassCard>
        <Text>Một</Text>
        <Text>Hai</Text>
      </GlassCard>,
    );
    expect(screen.queryByTestId('glass-card-divider')).toBeNull();
  });
});

describe('MoneyInputRow', () => {
  it('ô nhập có nhãn đọc được, bàn phím số và báo chữ đã gõ', async () => {
    const onChangeText = jest.fn();
    function Field() {
      const [text, setText] = useState('');
      return (
        <MoneyInputRow
          label="Giá bán"
          value={text}
          onChangeText={(next) => {
            setText(next);
            onChangeText(next);
          }}
          emphasis="primary"
        />
      );
    }
    await render(<Field />);
    const input = screen.getByLabelText('Giá bán');
    expect(input).toHaveProp('keyboardType', 'number-pad');
    await userEvent.setup().type(input, '150');
    expect(onChangeText).toHaveBeenLastCalledWith('150');
    expect(input).toHaveDisplayValue('150');
    await userEvent.setup().type(input, '000');
    expect(onChangeText).toHaveBeenLastCalledWith('150.000');
    expect(input).toHaveDisplayValue('150.000');
  });

  it('hiện giá trị được truyền vào', async () => {
    await render(<MoneyInputRow label="Giá vốn" value="70.000 đ" onChangeText={() => {}} />);
    expect(screen.getByLabelText('Giá vốn')).toHaveDisplayValue('70.000 đ');
  });
});

describe('Button', () => {
  it('gọi onPress khi chạm', async () => {
    const onPress = jest.fn();
    await render(<Button label="Lưu" variant="accent" onPress={onPress} />);
    await userEvent.setup().press(screen.getByRole('button', { name: 'Lưu' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('không gọi onPress khi bị tắt', async () => {
    const onPress = jest.fn();
    await render(<Button label="Bắt đầu" onPress={onPress} disabled />);
    const button = screen.getByRole('button', { name: 'Bắt đầu' });
    expect(button).toBeDisabled();
    fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('nút chính cao đúng tokens', async () => {
    await render(<Button label="Bắt đầu" onPress={() => {}} />);
    expect(screen.getByRole('button', { name: 'Bắt đầu' })).toHaveStyle({
      minHeight: themes.light.size.primaryButtonHeight,
      backgroundColor: themes.light.colors.primarySurface,
    });
  });
});

describe('GroupLabel', () => {
  it('là tiêu đề nhóm, in hoa theo tokens', async () => {
    await render(<GroupLabel>Phí TikTok Shop</GroupLabel>);
    expect(screen.getByRole('header', { name: 'Phí TikTok Shop' })).toHaveStyle({ textTransform: 'uppercase' });
  });
});

describe('ResultPanel', () => {
  it('hiện nhãn, số chính, chỉ số phụ và hàng nút', async () => {
    await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <ResultPanel
          testID="result"
          label="Lãi thật mỗi đơn"
          value="+37.000 đ"
          secondary={{ label: 'Biên lãi', value: '24,7%' }}
          actions={<Button label="Lưu" variant="accent" onPress={() => {}} />}
        />
      </SafeAreaProvider>,
    );
    expect(screen.getByText('Lãi thật mỗi đơn')).toBeOnTheScreen();
    expect(screen.getByTestId('result-value')).toHaveTextContent('+37.000 đ');
    expect(screen.getByText('24,7%')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeOnTheScreen();
  });

  it('chừa vùng an toàn dưới đáy màn', async () => {
    await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <ResultPanel testID="result" label="Lãi" value="+1 đ" />
      </SafeAreaProvider>,
    );
    expect(screen.getByTestId('result')).toHaveStyle({ paddingBottom: 34 + themes.light.space.md });
  });
});
