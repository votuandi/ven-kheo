import { act, render, screen, userEvent, within } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { ModuleDefinition } from '@/core/module-registry';
import type { SavedRecord } from '@/core/records';
import { SELLER_PROFILE_KEY } from '@/core/seller-profile';
import { BOOK_KEY as EXPENSE_BOOK_KEY } from '@/modules/chi-tieu/schema';
import { BOOK_KEY as PIGGY_BOOK_KEY } from '@/modules/heo-dat/schema';
import { Home } from '@/screens/home';
import { modulesWithComingSoon } from '@/test/modules';
import { makeFeeConfig, makeServices } from '@/test/services';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));

beforeEach(() => mockPush.mockClear());

const records: SavedRecord[] = [
  {
    id: 'r1',
    moduleId: 'lai-san',
    name: 'Áo thun cổ tròn',
    detail: 'TikTok Shop',
    createdAt: 0,
    savedAt: 3,
    inputs: { giaBan: 150000 },
    headline: { value: 37000, kind: 'profit' },
  },
  { id: 'r2', moduleId: 'gia-handmade', name: 'Nến thơm 200 g', createdAt: 0, savedAt: 2, inputs: {}, headline: { value: 213000, kind: 'amount' } },
  { id: 'r3', moduleId: 'lai-san', name: 'Ốp lưng', createdAt: 0, savedAt: 1, inputs: {}, headline: { value: -4000, kind: 'profit' } },
  { id: 'r0', moduleId: 'lai-san', name: 'Bản cũ nhất', createdAt: 0, savedAt: 0, inputs: {}, headline: { value: 1000, kind: 'profit' } },
];

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

async function renderHome(options: Parameters<typeof makeServices>[0] = {}) {
  const ctx = makeServices({ modules: modulesWithComingSoon, ...options });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <ctx.wrapper>{children}</ctx.wrapper>
    </SafeAreaProvider>
  );
  await render(<Home />, { wrapper: Wrapper });
  return ctx;
}

const allVisibleTileIds = () =>
  screen
    .queryAllByTestId(/^(module-tile|explore-tile)-/)
    .map((node) => String(node.props.testID).replace(/^(module-tile|explore-tile)-/, ''));

describe('Trang chủ Liquid Glass', () => {
  it('hiện slider 4 màn hình theo thứ tự lời chào, dashboard chi tiêu, heo đất và lịch chi tiêu', async () => {
    await renderHome({ records });
    expect(screen.getByTestId('hero-hello-greeting')).toHaveTextContent('Xin chào bạn, hôm nay của bạn thế nào?');
    expect(screen.getAllByTestId(/^hero-slide-/).map((slide) => slide.props.testID)).toEqual([
      'hero-slide-hello',
      'hero-slide-chi-tieu',
      'hero-slide-heo-dat',
      'hero-slide-lich',
    ]);
    expect(screen.getAllByTestId(/^hero-dot-/)).toHaveLength(4);
    expect(screen.getByTestId('hero-expense-title')).toHaveTextContent('Chi tiêu tháng này của bạn');
    expect(screen.getByTestId('hero-expense-donut')).toBeOnTheScreen();
    expect(screen.getByTestId('hero-expense-trend')).toBeOnTheScreen();
    expect(screen.getByTestId('hero-piggy-question')).toHaveTextContent('Hôm nay bạn tiết kiệm được bao nhiêu?');
    expect(screen.queryByTestId('hero-expense-open-btn')).toBeNull();
    expect(screen.queryByTestId('hero-piggy-deposit-btn')).toBeNull();
    expect(screen.queryByRole('header', { name: 'Tiện ích' })).toBeNull();
    expect(screen.queryByTestId('app-title')).toBeNull();
    expect(screen.getByRole('header', { name: 'Gần đây' })).toBeOnTheScreen();
  });

  it('hiện tên người dùng từ hồ sơ trong lời chào slide 1', async () => {
    const { services } = await renderHome();
    await act(async () => {
      services.preferences.set(SELLER_PROFILE_KEY, { name: 'Minh Anh', phone: '', address: '', logo: null, bank: null });
    });
    expect(screen.getByTestId('hero-hello-greeting')).toHaveTextContent('Xin chào Minh Anh, hôm nay của bạn thế nào?');
  });

  it('slide lịch chi tiêu hiện thu chi từng ngày, đổi tháng tại chỗ và mở tab Lịch khi chạm lưới', async () => {
    const now = new Date(2026, 11, 11, 10, 0).getTime();
    const { services } = await renderHome({ now: () => now });
    await act(async () => {
      services.preferences.set(EXPENSE_BOOK_KEY, {
        categories: [],
        tags: [],
        items: [
          { id: 'e1', title: 'Cà phê', amount: 45000, categoryId: '', tagIds: [], note: '', location: '', at: now },
          { id: 'e2', title: 'Bán hàng', kind: 'income', amount: 300000, categoryId: '', tagIds: [], note: '', location: '', at: now },
        ],
      });
    });
    expect(screen.getByTestId('hero-calendar-income-11')).toHaveTextContent('+300.000');
    expect(screen.getByTestId('hero-calendar-expense-11')).toHaveTextContent('−45.000');

    await userEvent.press(screen.getByTestId('hero-calendar-nav-prev'));
    expect(screen.getByTestId('hero-calendar-nav-label')).toHaveTextContent('11/2026');
    expect(screen.getByTestId('hero-calendar-income-11')).toHaveTextContent('');
    expect(mockPush).not.toHaveBeenCalled();

    await userEvent.press(screen.getByTestId('hero-calendar-open'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/module/[id]', params: { id: 'chi-tieu', tab: 'calendar' } });
  });

  it('slide 2 đọc dữ liệu Quản lý chi tiêu thật và mở module khi chạm Xem chi tiết', async () => {
    const now = new Date(2026, 11, 11, 10, 0).getTime();
    const { services } = await renderHome({ now: () => now });
    await act(async () => {
      services.preferences.set(EXPENSE_BOOK_KEY, {
        categories: [{ id: 'cat-food', name: 'Ăn uống' }],
        tags: [],
        items: [{ id: 'e1', title: 'Cà phê', amount: 45000, categoryId: 'cat-food', tagIds: [], note: '', location: '', at: now }],
      });
    });
    expect(screen.getByTestId('hero-expense-total')).toHaveTextContent('45.000 đ');
    await userEvent.press(screen.getByTestId('hero-slide-chi-tieu'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/module/[id]', params: { id: 'chi-tieu' } });
  });

  it('slide 3 cho phép bỏ ống heo nhanh ngay từ Trang chủ và cập nhật tổng tiền', async () => {
    const now = new Date(2026, 11, 11, 10, 0).getTime();
    await renderHome({ now: () => now });
    expect(screen.getByTestId('hero-piggy-total')).toHaveTextContent('0 đ');

    await userEvent.press(screen.getByTestId('hero-slide-heo-dat'));
    expect(screen.getByTestId('quick-piggy-sheet')).toBeOnTheScreen();

    await userEvent.press(screen.getByTestId('quick-piggy-preset-100000'));
    await userEvent.press(screen.getByTestId('quick-piggy-submit'));

    expect(screen.getByTestId('hero-piggy-total')).toHaveTextContent('100.000 đ');
  });

  it('slide 3 cập nhật theo dữ liệu Heo đất có sẵn và mở module Heo đất khi chạm tổng tiền', async () => {
    const now = new Date(2026, 11, 11, 10, 0).getTime();
    const { services } = await renderHome({ now: () => now });
    await act(async () => {
      services.preferences.set(PIGGY_BOOK_KEY, {
        banks: [{ id: 'b1', name: 'Mua xe', initialAmount: 250000, createdAt: now }],
        deposits: [{ id: 'd1', bankId: 'b1', amount: 50000, note: '', at: now }],
      });
    });
    expect(screen.getByTestId('hero-piggy-total')).toHaveTextContent('300.000 đ');
    await userEvent.press(screen.getByTestId('hero-piggy-open-btn'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/module/[id]', params: { id: 'heo-dat' } });
  });

  it('bộ lọc category: không có nút Tất cả và không có Handmade, mặc định hiện tất cả, chạm Bán hàng có cả Giá handmade', async () => {
    await renderHome({ trades: { kind: 'skipped' } });
    expect(screen.queryByTestId('category-chip-all')).toBeNull();
    expect(screen.queryByTestId('category-chip-handmade')).toBeNull();
    const allCount = allVisibleTileIds().length;
    expect(allCount).toBe(11);

    await userEvent.press(screen.getByTestId('category-chip-ban-hang'));
    expect(allVisibleTileIds()).toContain('lai-san');
    expect(allVisibleTileIds()).toContain('gia-handmade');

    // Chạm lại chính category đang chọn để bỏ lọc -> hiện tất cả
    await userEvent.press(screen.getByTestId('category-chip-ban-hang'));
    expect(allVisibleTileIds()).toHaveLength(allCount);
  });

  it('chạm thẻ module đang có thì mở màn tính của module đó', async () => {
    const { analytics } = await renderHome();
    await userEvent.press(screen.getByRole('button', { name: /^Quảng cáo\./ }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/module/[id]', params: { id: 'quang-cao' } });
    expect(analytics.entries()).toEqual([]);
  });

  it('chạm module sắp có thì mở tấm mô tả và gửi module_interest kèm mã module', async () => {
    const { analytics } = await renderHome();
    await userEvent.press(screen.getByRole('button', { name: /^Nhập hàng\./ }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/coming-soon/[id]', params: { id: 'nhap-hang' } });
    expect(analytics.entries()).toEqual([{ event: 'module_interest', props: { module: 'nhap-hang' } }]);
  });

  it('chưa có bản ghi nào thì mục "Gần đây" ẩn hoàn toàn', async () => {
    await renderHome({ records: [] });
    expect(screen.queryByText('Gần đây')).toBeNull();
    expect(screen.queryByTestId('home-recent')).toBeNull();
  });

  it('"Gần đây" hiện 3 bản ghi mới nhất kèm con số kết quả chính và mở đúng bản ghi khi chạm', async () => {
    await renderHome({ records });
    const list = within(screen.getByTestId('recent-list'));
    expect(list.getAllByRole('button').map((row) => row.props.testID)).toEqual(['recent-r1', 'recent-r2', 'recent-r3']);
    expect(list.getByText('Lãi sàn · TikTok Shop')).toBeOnTheScreen();
    expect(list.getByText('+37.000 đ')).toBeOnTheScreen();

    await userEvent.press(screen.getByRole('button', { name: /^Áo thun cổ tròn\./ }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/module/[id]', params: { id: 'lai-san', record: 'r1' } });
  });

  it('dải báo bảng phí chỉ hiện trong 7 ngày sau khi bảng phí đổi', async () => {
    const changedAt = new Date(2026, 7, 3).getTime();
    const notice = { platform: 'TikTok Shop', changedAt };
    await renderHome({ fees: { notice }, now: () => changedAt + 24 * 3600 * 1000 });
    expect(screen.getByText('Phí TikTok Shop vừa đổi. Bảng phí cập nhật 03/08/2026')).toBeOnTheScreen();
    await screen.unmount();
    await renderHome({ fees: { notice }, now: () => changedAt + 8 * 24 * 3600 * 1000 });
    expect(screen.queryByTestId('fee-banner')).toBeNull();
  });

  it('US-10: bản phí mới tải về ở nền thì dải báo hiện ngay, chạm để mở Bảng phí', async () => {
    const changedAt = new Date(2026, 8, 1).getTime();
    const fees = makeFeeConfig();
    await renderHome({ feeConfig: fees.config, now: () => changedAt + 3600 * 1000 });
    expect(screen.queryByTestId('fee-banner')).toBeNull();
    await act(() => fees.update({ notice: { platform: 'TikTok Shop', changedAt } }));
    await userEvent.press(screen.getByRole('button', { name: 'Phí TikTok Shop vừa đổi. Bảng phí cập nhật 01/09/2026' }));
    expect(mockPush).toHaveBeenCalledWith('/fees');
  });

  it('module giả đăng ký vào sổ thì hiện trên Trang chủ, không đổi mã vỏ app', async () => {
    const FakeScreen = () => <Text>Màn giả</Text>;
    const fake: ModuleDefinition = {
      id: 'module-gia',
      title: 'modules.quang-cao.title',
      summary: 'modules.khuyen-mai.summary',
      icon: { ios: 'star', android: 'star' },
      trades: ['tho'],
      status: 'available',
      Screen: FakeScreen,
    };
    await renderHome({ modules: [fake], trades: { kind: 'chosen', trades: ['tho'] } });
    expect(allVisibleTileIds()).toEqual(['module-gia']);
    await userEvent.press(screen.getByTestId('module-tile-module-gia'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/module/[id]', params: { id: 'module-gia' } });
  });

  it('hiện Guided Tour lần đầu vào app với Sâu và Shoe luân phiên, hoàn tất thì không hiện lại', async () => {
    await renderHome({ guidedTourSeen: false });
    expect(screen.getByTestId('home-guided-tour')).toBeOnTheScreen();
    expect(screen.getByTestId('home-guided-tour-guider-badge')).toHaveTextContent('Sâu');

    await userEvent.press(screen.getByTestId('home-guided-tour-next'));
    expect(screen.getByTestId('home-guided-tour-guider-badge')).toHaveTextContent('Shoe');

    await userEvent.press(screen.getByTestId('home-guided-tour-next'));
    expect(screen.getByTestId('home-guided-tour-guider-badge')).toHaveTextContent('Sâu');

    await userEvent.press(screen.getByTestId('home-guided-tour-next'));
    expect(screen.getByTestId('home-guided-tour-guider-badge')).toHaveTextContent('Shoe');

    await userEvent.press(screen.getByTestId('home-guided-tour-next'));
    expect(screen.queryByTestId('home-guided-tour')).toBeNull();
  });
});
