import { act, render, screen, userEvent, within } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { FeeConfig } from '@/core/fee-config';
import { LaiSanScreen } from '@/modules/lai-san/screen';
import { FeesScreen } from '@/screens/fees';
import { tiktokCommissionChange } from '@/test/fee-tables';
import { makeFeeConfig, makeServices } from '@/test/services';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

async function renderWith(node: ReactNode, feeConfig: FeeConfig) {
  const { wrapper: Services } = makeServices({ feeConfig });
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <Services>{node}</Services>
    </SafeAreaProvider>,
  );
}

/** Kéo xuống để làm mới: RefreshControl không vẽ trong Jest, gọi đúng handler mà ScrollView nhận. */
async function pullToRefresh() {
  const control: { props: { onRefresh: () => Promise<void> } } = screen.getByTestId('fees-scroll').props.refreshControl;
  await act(() => control.props.onRefresh());
}

describe('Bảng phí', () => {
  it('hiện ngày cập nhật, phiên bản và từng dòng phí với cách tính và ngày áp dụng', async () => {
    await renderWith(<FeesScreen />, makeFeeConfig().config);
    expect(screen.getByTestId('fees-updated')).toHaveTextContent('Cập nhật 03/08/2026 · phiên bản 1');
    await userEvent.press(screen.getByRole('tab', { name: 'TikTok Shop' }));
    const commission = screen.getByTestId('fees-rule-commission');
    expect(within(commission).getByText('Hoa hồng nền tảng')).toBeOnTheScreen();
    expect(within(commission).getByText('Tính trên giá bán · từ 03/07/2026')).toBeOnTheScreen();
    expect(screen.getByTestId('fees-rule-commission-value')).toHaveTextContent('4%');
    expect(within(screen.getByTestId('fees-rule-handling')).getByText('Cố định mỗi đơn · từ 27/10/2025')).toBeOnTheScreen();
    expect(screen.getByTestId('fees-rule-handling-value')).toHaveTextContent('3.000 đ');
    expect(screen.getByText('Chưa có lần đổi phí nào của sàn này.')).toBeOnTheScreen();
  });

  it('AC 5: màn Bảng phí và thẻ phí trong màn tính hiện cùng một ngày cập nhật, kể cả sau khi bản mới về', async () => {
    const fees = makeFeeConfig();
    await renderWith(
      <>
        <FeesScreen />
        <LaiSanScreen />
      </>,
      fees.config,
    );
    expect(screen.getByTestId('fees-updated')).toHaveTextContent('Cập nhật 03/08/2026 · phiên bản 1');
    expect(screen.getByTestId('lai-san-fees-updated')).toHaveTextContent('Bảng phí cập nhật 03/08/2026');
    await act(() => fees.update({ table: tiktokCommissionChange().table }));
    expect(screen.getByTestId('fees-updated')).toHaveTextContent('Cập nhật 01/09/2026 · phiên bản 2');
    expect(screen.getByTestId('lai-san-fees-updated')).toHaveTextContent('Bảng phí cập nhật 01/09/2026');
  });

  it('AC 6: mục "Thay đổi gần đây" hiện mức cũ, mức mới và ngày áp dụng', async () => {
    const { table, change } = tiktokCommissionChange();
    await renderWith(<FeesScreen />, makeFeeConfig({ table, changes: [change] }).config);
    // Thay đổi chỉ hiện ở đúng sàn.
    expect(screen.queryByTestId('fees-change-commission')).toBeNull();
    await userEvent.press(screen.getByRole('tab', { name: 'TikTok Shop' }));
    const row = screen.getByTestId('fees-change-commission');
    expect(within(row).getByText('01/09/2026')).toBeOnTheScreen();
    expect(within(row).getByText('Hoa hồng nền tảng tăng từ 4% lên 5%.')).toBeOnTheScreen();
    expect(screen.getByTestId('fees-rule-commission-value')).toHaveTextContent('5%');
  });

  it('AC 4: kéo để làm mới thì kiểm bản mới ngay, bỏ qua nhịp 24 giờ', async () => {
    const fees = makeFeeConfig();
    await renderWith(<FeesScreen />, fees.config);
    await pullToRefresh();
    expect(fees.refresh).toHaveBeenCalledWith({ force: true });
  });

  it('kéo để làm mới khi mất mạng thì báo vẫn dùng bảng phí trên máy', async () => {
    const fees = makeFeeConfig();
    fees.refresh.mockResolvedValueOnce('offline');
    await renderWith(<FeesScreen />, fees.config);
    await pullToRefresh();
    expect(screen.getByTestId('fees-offline')).toHaveTextContent('Chưa tải được bản mới. App vẫn dùng bảng phí trên máy.');
    expect(screen.getByTestId('fees-updated')).toHaveTextContent('Cập nhật 03/08/2026 · phiên bản 1');
  });
});
