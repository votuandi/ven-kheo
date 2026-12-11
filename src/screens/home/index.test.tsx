import { act, render, screen, userEvent, within } from '@testing-library/react-native';
import { Text } from 'react-native';

import type { ModuleDefinition } from '@/core/module-registry';
import type { SavedRecord } from '@/core/records';
import { modulesWithComingSoon } from '@/test/modules';
import { Home } from '@/screens/home';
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
    createdAt: 0, savedAt: 3,
    inputs: { giaBan: 150000 },
    headline: { value: 37000, kind: 'profit' },
  },
  { id: 'r2', moduleId: 'gia-handmade', name: 'Nến thơm 200 g', createdAt: 0, savedAt: 2, inputs: {}, headline: { value: 213000, kind: 'amount' } },
  { id: 'r3', moduleId: 'lai-san', name: 'Ốp lưng', createdAt: 0, savedAt: 1, inputs: {}, headline: { value: -4000, kind: 'profit' } },
  { id: 'r0', moduleId: 'lai-san', name: 'Bản cũ nhất', createdAt: 0, savedAt: 0, inputs: {}, headline: { value: 1000, kind: 'profit' } },
];

async function renderHome(options: Parameters<typeof makeServices>[0] = {}) {
  const ctx = makeServices({ modules: modulesWithComingSoon, ...options });
  await render(<Home />, { wrapper: ctx.wrapper });
  return ctx;
}

const tileIds = (prefix: string) =>
  screen.queryAllByTestId(new RegExp(`^${prefix}-`)).map((node) => String(node.props.testID).slice(prefix.length + 1));

describe('Trang chủ', () => {
  it('hiện tiêu đề và ba mục theo mockup', async () => {
    await renderHome({ records });
    expect(screen.getByRole('header', { name: 'Hôm nay tính gì?' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Của bạn' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Gần đây' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Khám phá' })).toBeOnTheScreen();
  });

  it('AC1: đã chọn nghề thì "Của bạn" chỉ gồm module đang có của nghề đó', async () => {
    await renderHome({ trades: { kind: 'chosen', trades: ['handmade'] } });
    expect(tileIds('module-tile')).toEqual(['lai-san', 'gia-handmade']);
    expect(tileIds('explore-tile')).toEqual(['khuyen-mai', 'quang-cao', 'gia-von-mon', 'bao-gia', 'chu-tro', 'gia-cong', 'du-toan', 'so-no', 'nhap-hang']);
  });

  it('AC2: bỏ qua chọn nghề thì "Của bạn" có mọi module đang có, "Khám phá" chỉ còn module sắp có', async () => {
    await renderHome({ trades: { kind: 'skipped' } });
    expect(tileIds('module-tile')).toEqual(['lai-san', 'khuyen-mai', 'quang-cao', 'gia-handmade', 'gia-von-mon', 'bao-gia', 'chu-tro', 'gia-cong', 'du-toan', 'so-no']);
    expect(tileIds('explore-tile')).toEqual(['nhap-hang']);
    expect(within(screen.getByTestId('home-explore')).getAllByText('Sắp có')).toHaveLength(1);
  });

  it('AC3: chạm thẻ module đang có thì mở màn tính của module đó', async () => {
    const { analytics } = await renderHome();
    await userEvent.press(screen.getByRole('button', { name: /^Quảng cáo\./ }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/module/[id]', params: { id: 'quang-cao' } });
    expect(analytics.entries()).toEqual([]);
  });

  it('AC4: chạm module sắp có thì mở tấm mô tả và gửi module_interest kèm mã module', async () => {
    const { analytics } = await renderHome();
    await userEvent.press(screen.getByRole('button', { name: /^Nhập hàng\./ }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/coming-soon/[id]', params: { id: 'nhap-hang' } });
    expect(analytics.entries()).toEqual([{ event: 'module_interest', props: { module: 'nhap-hang' } }]);
  });

  it('AC5: chưa có bản ghi nào thì mục "Gần đây" ẩn hoàn toàn', async () => {
    await renderHome({ records: [] });
    expect(screen.queryByText('Gần đây')).toBeNull();
    expect(screen.queryByTestId('home-recent')).toBeNull();
  });

  it('"Gần đây" hiện 3 bản ghi mới nhất kèm con số kết quả chính', async () => {
    await renderHome({ records });
    const list = within(screen.getByTestId('recent-list'));
    expect(list.getAllByRole('button').map((row) => row.props.testID)).toEqual(['recent-r1', 'recent-r2', 'recent-r3']);
    expect(list.getByText('Lãi sàn · TikTok Shop')).toBeOnTheScreen();
    expect(list.getByText('+37.000 đ')).toBeOnTheScreen();
    expect(list.getByText('Giá handmade')).toBeOnTheScreen();
    expect(list.getByText('213.000 đ')).toBeOnTheScreen();
    expect(list.getByText('Lỗ −4.000 đ')).toBeOnTheScreen();
  });

  it('AC6: chạm một dòng "Gần đây" thì mở đúng bản ghi', async () => {
    await renderHome({ records });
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

  it('US-01 AC4: chọn hai nghề thì "Của bạn" chỉ ghim module của hai nghề đó', async () => {
    await renderHome({ trades: { kind: 'chosen', trades: ['ban-hang', 'handmade'] } });
    expect(tileIds('module-tile')).toEqual(['lai-san', 'khuyen-mai', 'quang-cao', 'gia-handmade', 'so-no']);
    expect(tileIds('explore-tile')).toEqual(['gia-von-mon', 'bao-gia', 'chu-tro', 'gia-cong', 'du-toan', 'nhap-hang']);
  });

  it('US-01 AC6: chỉ chọn nghề "Sắp có" thì Trang chủ hiện mọi module đang có', async () => {
    await renderHome({ trades: { kind: 'chosen', trades: ['lam-ca'] } });
    expect(tileIds('module-tile')).toEqual(['lai-san', 'khuyen-mai', 'quang-cao', 'gia-handmade', 'gia-von-mon', 'bao-gia', 'chu-tro', 'gia-cong', 'du-toan', 'so-no']);
  });

  it('US-01 AC7: Trang chủ vẽ lại khi lựa chọn nghề đổi', async () => {
    const { services } = await renderHome({ trades: { kind: 'skipped' } });
    await act(async () => services.trades.set({ kind: 'chosen', trades: ['handmade'] }));
    expect(tileIds('module-tile')).toEqual(['lai-san', 'gia-handmade']);
  });

  it('AC8: module giả đăng ký vào sổ thì hiện trên Trang chủ, không đổi mã vỏ app', async () => {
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
    expect(tileIds('module-tile')).toEqual(['module-gia']);
    await userEvent.press(screen.getByTestId('module-tile-module-gia'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/module/[id]', params: { id: 'module-gia' } });
  });
});
