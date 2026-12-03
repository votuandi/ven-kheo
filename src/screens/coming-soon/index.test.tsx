import { render, screen, userEvent } from '@testing-library/react-native';

import { moduleRegistry } from '@/modules';
import { ComingSoon } from '@/screens/coming-soon';
import { makeServices } from '@/test/services';

describe('Tấm module sắp có', () => {
  it('AC4: hiện mô tả ngắn và nút "Báo tôi khi có"; chạm nút thì xác nhận', async () => {
    const { wrapper, analytics } = makeServices({ modules: moduleRegistry.all });
    await render(<ComingSoon id="nhap-hang" />, { wrapper });
    expect(screen.getByRole('header', { name: 'Nhập hàng' })).toBeOnTheScreen();
    expect(screen.getByText('Cộng mọi chi phí một lô hàng ra giá vốn từng sản phẩm')).toBeOnTheScreen();
    await userEvent.press(screen.getByRole('button', { name: 'Báo tôi khi có' }));
    expect(screen.getByText('Sẽ báo bạn khi có')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Báo tôi khi có' })).toBeNull();
    // Sự kiện gửi lúc chạm thẻ ở Trang chủ, không gửi lại ở đây.
    expect(analytics.entries()).toEqual([]);
  });
});
