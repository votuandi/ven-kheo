import { act, render, screen, userEvent } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { ModuleDefinition } from '@/core/module-registry';
import type { PaywallSource } from '@/core/paywall';
import type { PurchaseClient } from '@/core/purchases';
import { makeServices } from '@/test/services';

import { PurchaseScreen } from '.';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ back: mockBack }) }));

beforeEach(() => mockBack.mockClear());

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

const laiSan: ModuleDefinition = {
  id: 'lai-san',
  title: 'modules.lai-san.title',
  summary: 'modules.lai-san.summary',
  icon: { ios: 'tag', android: 'sell' },
  trades: ['ban-hang'],
  status: 'coming-soon',
};

async function setup(options: { source?: PaywallSource; module?: string; purchases?: PurchaseClient } = {}) {
  const services = makeServices({ modules: [laiSan], ...(options.purchases ? { purchases: options.purchases } : {}) });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={metrics}>
      <services.wrapper>{children}</services.wrapper>
    </SafeAreaProvider>
  );
  const view = await render(<PurchaseScreen source={options.source ?? 'record-limit'} module={options.module ?? 'lai-san'} />, { wrapper: Wrapper });
  return { ...services, view };
}

const client = (overrides: Partial<PurchaseClient>): PurchaseClient => ({
  purchase: jest.fn(async () => ({ kind: 'unavailable' as const })),
  restore: jest.fn(async () => ({ kind: 'unavailable' as const })),
  ...overrides,
});

describe('Màn Mua gói (US-11)', () => {
  it('AC 1: ghi rõ lý do mở, hai gói xếp dọc, gói Người bán chọn sẵn', async () => {
    await setup();
    expect(screen.getByTestId('purchase-reason')).toHaveTextContent('Lãi sàn đã đầy 3 bản miễn phí');
    expect(screen.getByText('Mua một lần, dùng mãi. Không thuê bao.')).toBeOnTheScreen();
    expect(screen.getByTestId('purchase-pack-seller')).toBeChecked();
    expect(screen.getByTestId('purchase-pack-all')).not.toBeChecked();
    expect(screen.getByTestId('purchase-buy')).toHaveTextContent('Mua gói Người bán');
    await userEvent.press(screen.getByTestId('purchase-pack-all'));
    expect(screen.getByTestId('purchase-buy')).toHaveTextContent('Mua gói Trọn bộ');
    expect(screen.getByText('Khôi phục giao dịch đã mua')).toBeOnTheScreen();
  });

  it('mở từ chỗ khác thì không có dòng lý do đầy chỗ lưu', async () => {
    await setup({ source: 'remove-logo', module: '' });
    expect(screen.queryByTestId('purchase-reason')).toBeNull();
  });

  it('AC 11: gửi paywall_shown kèm nơi mở, chỉ mã module', async () => {
    const { analytics } = await setup();
    expect(analytics.entries()).toEqual([{ event: 'paywall_shown', props: { source: 'record-limit', module: 'lai-san' } }]);
  });

  it('AC 2: mua xong thì ghi gói vào lớp quyền và đóng màn', async () => {
    const purchases = client({ purchase: jest.fn(async () => ({ kind: 'purchased' as const, owned: ['seller' as const] })) });
    const { services } = await setup({ purchases });
    await userEvent.press(screen.getByTestId('purchase-buy'));
    expect(purchases.purchase).toHaveBeenCalledWith('seller');
    expect(services.entitlements.owned()).toEqual(['seller']);
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['cancelled', 'Bạn đã hủy, chưa mua gói nào.'],
    ['failed', 'Chưa thanh toán được. Kiểm tra mạng rồi thử lại.'],
    ['unavailable', 'Chưa kết nối được cửa hàng. Thử lại sau.'],
  ] as const)('AC 3: mua %s thì ở lại màn, báo lý do một câu, vẫn là bản miễn phí', async (kind, text) => {
    const { services } = await setup({ purchases: client({ purchase: jest.fn(async () => ({ kind })) }) });
    await userEvent.press(screen.getByTestId('purchase-buy'));
    expect(screen.getByTestId('purchase-message')).toHaveTextContent(text);
    expect(services.entitlements.owned()).toEqual([]);
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('AC 4: khôi phục được gói thì mở lại gói và đóng màn; không có gói thì báo', async () => {
    const restore = jest
      .fn<ReturnType<PurchaseClient['restore']>, []>()
      .mockResolvedValueOnce({ kind: 'restored', owned: [] })
      .mockResolvedValueOnce({ kind: 'restored', owned: ['all'] });
    const { services } = await setup({ purchases: client({ restore }) });
    await userEvent.press(screen.getByTestId('purchase-restore'));
    expect(screen.getByTestId('purchase-message')).toHaveTextContent('Tài khoản cửa hàng này chưa mua gói nào.');
    await userEvent.press(screen.getByTestId('purchase-restore'));
    expect(services.entitlements.owned()).toEqual(['all']);
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('đang mua thì khóa nút, chạm hai lần chỉ mua một lần', async () => {
    let resolve: (value: { kind: 'cancelled' }) => void = () => {};
    const purchase = jest.fn(() => new Promise<{ kind: 'cancelled' }>((done) => (resolve = done)));
    await setup({ purchases: client({ purchase }) });
    await userEvent.press(screen.getByTestId('purchase-buy'));
    expect(screen.getByTestId('purchase-buy')).toBeDisabled();
    await userEvent.press(screen.getByTestId('purchase-buy'));
    await act(async () => resolve({ kind: 'cancelled' }));
    expect(purchase).toHaveBeenCalledTimes(1);
  });

  it('Để sau và nút Đóng quay về màn trước', async () => {
    await setup();
    await userEvent.press(screen.getByTestId('purchase-later'));
    await userEvent.press(screen.getByTestId('purchase-close'));
    expect(mockBack).toHaveBeenCalledTimes(2);
  });

  it('đóng màn thì giải quyết thao tác đang chờ', async () => {
    const { services, view } = await setup();
    const resume = jest.fn();
    services.paywall.hold({ canResume: () => true, resume });
    await view.unmount();
    expect(resume).toHaveBeenCalledTimes(1);
  });
});
