import { act, render, screen, userEvent } from '@testing-library/react-native';
import { StrictMode, type ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { createMemoryEntitlements, type PackId } from '@/core/entitlements';
import type { ModuleDefinition } from '@/core/module-registry';
import type { PaywallIntent, PaywallSource } from '@/core/paywall';
import type { PurchaseClient } from '@/core/purchases';
import { t } from '@/core/i18n';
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

async function setup(options: { source?: PaywallSource; module?: string; purchases?: PurchaseClient; owned?: readonly PackId[]; strict?: boolean; hold?: PaywallIntent } = {}) {
  const services = makeServices({
    modules: [laiSan],
    entitlements: createMemoryEntitlements(options.owned ?? []),
    ...(options.purchases ? { purchases: options.purchases } : {}),
  });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={metrics}>
      <services.wrapper>{children}</services.wrapper>
    </SafeAreaProvider>
  );
  if (options.hold) services.services.paywall.hold(options.hold);
  const element = <PurchaseScreen source={options.source ?? 'record-limit'} module={options.module ?? 'lai-san'} />;
  // StrictMode phải ở gốc cây thì React mới chạy hiệu ứng hai lần.
  const view = options.strict
    ? await render(
        <StrictMode>
          <Wrapper>{element}</Wrapper>
        </StrictMode>,
      )
    : await render(element, { wrapper: Wrapper });
  return { ...services, view };
}

const client = (overrides: Partial<PurchaseClient>): PurchaseClient => ({
  prices: jest.fn(async () => ({})),
  purchase: jest.fn(async () => ({ kind: 'unavailable' as const })),
  restore: jest.fn(async () => ({ kind: 'unavailable' as const })),
  owned: jest.fn(async () => null),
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
    ['pending', 'Cửa hàng đang chờ bạn thanh toán xong. Gói sẽ mở khi giao dịch hoàn tất.'],
    ['failed', 'Chưa thanh toán được. Kiểm tra mạng rồi thử lại.'],
    ['unavailable', 'Chưa kết nối được cửa hàng. Thử lại sau.'],
  ] as const)('AC 3: mua %s thì quay lại màn trước, báo lý do một câu, vẫn là bản miễn phí', async (kind, text) => {
    const { services, analytics } = await setup({ purchases: client({ purchase: jest.fn(async () => ({ kind })) }) });
    await userEvent.press(screen.getByTestId('purchase-buy'));
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(services.notices.current()?.message && t(services.notices.current()!.message)).toBe(text);
    expect(services.entitlements.owned()).toEqual([]);
    expect(analytics.entries().slice(1)).toEqual([
      { event: 'purchase_started', props: { pack: 'seller' } },
      { event: 'purchase_failed', props: { pack: 'seller', reason: kind } },
    ]);
  });

  it('AC 3: cửa hàng ném lỗi bất ngờ thì coi như thanh toán lỗi', async () => {
    const { services } = await setup({ purchases: client({ purchase: jest.fn(async () => Promise.reject(new Error('boom'))) }) });
    await userEvent.press(screen.getByTestId('purchase-buy'));
    expect(services.notices.current()?.message).toBe('purchase.failed');
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('AC 11: mua xong gửi purchase_started và purchase_completed kèm mã gói, không giá', async () => {
    const purchases = client({
      prices: jest.fn(async () => ({ seller: '49.000 đ', all: '99.000 đ' })),
      purchase: jest.fn(async () => ({ kind: 'purchased' as const, owned: ['all' as const] })),
    });
    const { analytics } = await setup({ purchases });
    await userEvent.press(screen.getByTestId('purchase-pack-all'));
    await userEvent.press(screen.getByTestId('purchase-buy'));
    expect(analytics.entries().slice(1)).toEqual([
      { event: 'purchase_started', props: { pack: 'all' } },
      { event: 'purchase_completed', props: { pack: 'all' } },
    ]);
  });

  it('AC 7: giá hiện đúng chuỗi store trả về, kể cả giá khuyến mãi', async () => {
    await setup({ purchases: client({ prices: jest.fn(async () => ({ seller: '39.000 ₫', all: '99.000 ₫' })) }) });
    expect(await screen.findByTestId('purchase-price-seller')).toHaveTextContent('39.000 ₫');
    expect(screen.getByTestId('purchase-price-all')).toHaveTextContent('99.000 ₫');
    expect(screen.getByTestId('purchase-buy')).toHaveTextContent('Mua gói Người bán · 39.000 ₫');
  });

  it('AC 7: store chưa trả giá thì không hiện giá nào, vẫn mua được', async () => {
    await setup();
    expect(screen.queryByTestId('purchase-price-seller')).toBeNull();
    expect(screen.getByTestId('purchase-buy')).toHaveTextContent(/^Mua gói Người bán$/);
  });

  it('AC 10: đã có gói Người bán thì chỉ còn lựa chọn nâng lên Trọn bộ', async () => {
    const purchases = client({
      prices: jest.fn(async () => ({ upgrade: '50.000 ₫' })),
      purchase: jest.fn(async () => ({ kind: 'purchased' as const, owned: ['seller' as const, 'all' as const] })),
    });
    const { services } = await setup({ source: 'settings', module: '', owned: ['seller'], purchases });
    expect(screen.queryByTestId('purchase-pack-seller')).toBeNull();
    expect(screen.getByTestId('purchase-pack-upgrade')).toBeChecked();
    expect(await screen.findByTestId('purchase-buy')).toHaveTextContent('Nâng lên Trọn bộ · 50.000 ₫');
    await userEvent.press(screen.getByTestId('purchase-buy'));
    expect(purchases.purchase).toHaveBeenCalledWith('upgrade');
    expect(services.entitlements.owned()).toEqual(['seller', 'all']);
  });

  it('đã có Trọn bộ thì không còn gì để mua', async () => {
    await setup({ source: 'settings', module: '', owned: ['all'] });
    expect(screen.getByTestId('purchase-owned-all')).toBeOnTheScreen();
    expect(screen.queryByTestId('purchase-buy')).toBeNull();
  });

  it('AC 4: khôi phục lỗi thì ở lại màn và báo một câu', async () => {
    await setup({ purchases: client({ restore: jest.fn(async () => ({ kind: 'failed' as const })) }) });
    await userEvent.press(screen.getByTestId('purchase-restore'));
    expect(screen.getByTestId('purchase-message')).toHaveTextContent('Chưa khôi phục được. Kiểm tra mạng rồi thử lại.');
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
    await act(async () => {});
    expect(resume).toHaveBeenCalledTimes(1);
  });

  it('Strict Mode: gửi paywall_shown một lần và giữ thao tác đang dở tới khi màn đóng', async () => {
    const resume = jest.fn();
    // Thao tác được giữ trước khi màn mở, như khi bị chặn lưu.
    const { analytics, view } = await setup({ strict: true, hold: { canResume: () => true, resume } });
    await act(async () => {});
    expect(resume).not.toHaveBeenCalled();
    expect(analytics.entries().filter((entry) => entry.event === 'paywall_shown')).toHaveLength(1);
    await view.unmount();
    await act(async () => {});
    expect(resume).toHaveBeenCalledTimes(1);
  });
});
