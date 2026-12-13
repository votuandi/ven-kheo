import { act, fireEvent, render, screen, userEvent, within } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { SavedRecord } from '@/core/records';
import { moduleRegistry } from '@/modules';
import { tiktokCommissionChange } from '@/test/fee-tables';
import { makeServices } from '@/test/services';

import { Saved, UNDO_MS } from '.';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));

beforeEach(() => mockPush.mockClear());

const NOW = new Date(2026, 8, 10, 9).getTime();
const DAY = 24 * 60 * 60 * 1000;
const shirtInputs = { price: 150000, cost: 70000, voucher: 10000, adsPerOrder: 12000, packaging: 3000, platform: 'tiktok' };

const records: SavedRecord[] = [
  { id: 'r1', moduleId: 'lai-san', name: 'Áo thun cổ tròn', detail: 'TikTok Shop', createdAt: NOW - 1000, savedAt: NOW - 1000, feeVersion: 1, inputs: shirtInputs, headline: { value: 37000, kind: 'profit' } },
  { id: 'r2', moduleId: 'lai-san', name: 'Quần short kaki', detail: 'Shopee', createdAt: NOW - 3 * DAY, savedAt: NOW - 3 * DAY, feeVersion: 1, inputs: {}, headline: { value: 52000, kind: 'profit' } },
  { id: 'r3', moduleId: 'gia-handmade', name: 'Nến thơm 200 g', createdAt: NOW - 5 * DAY, savedAt: NOW - 5 * DAY, inputs: {}, headline: { value: 213000, kind: 'amount' } },
];

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

async function setup(options: Parameters<typeof makeServices>[0] = {}) {
  const ctx = makeServices({ modules: moduleRegistry.all, records, now: () => NOW, ...options });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={metrics}>
      <ctx.wrapper>{children}</ctx.wrapper>
    </SafeAreaProvider>
  );
  await render(<Saved />, { wrapper: Wrapper });
  return ctx;
}

const rowNames = () =>
  screen.queryAllByTestId(/^saved-row-.*(?<!-value)$/).map((node) => within(node).getAllByText(/./)[0]?.props.children as string);

describe('Đã lưu', () => {
  it('nhóm bản ghi theo module, mới trước, mỗi dòng có con số chính và lúc sửa', async () => {
    await setup();
    expect(screen.getByRole('header', { name: 'Đã lưu' })).toBeOnTheScreen();
    expect(within(screen.getByTestId('saved-group-lai-san')).getByRole('header', { name: 'Lãi sàn' })).toBeOnTheScreen();
    expect(within(screen.getByTestId('saved-group-gia-handmade')).getByRole('header', { name: 'Giá handmade' })).toBeOnTheScreen();
    expect(rowNames()).toEqual(['Áo thun cổ tròn', 'Quần short kaki', 'Nến thơm 200 g']);
    expect(within(screen.getByTestId('saved-row-r1')).getByText('TikTok Shop · sửa hôm nay')).toBeOnTheScreen();
    expect(within(screen.getByTestId('saved-row-r2')).getByText('Shopee · sửa 3 ngày trước')).toBeOnTheScreen();
    expect(screen.getByTestId('saved-row-r1-value')).toHaveTextContent('+37.000 đ');
    expect(screen.getByTestId('saved-row-r3-value')).toHaveTextContent('213.000 đ');
  });

  it('AC 1: bản ghi vừa lưu xuất hiện đầu danh sách', async () => {
    const { services } = await setup();
    await act(() => {
      services.records.create({ moduleId: 'lai-san', name: 'Túi tote canvas', inputs: {}, headline: { value: 1000, kind: 'profit' } });
    });
    expect(rowNames()[0]).toBe('Túi tote canvas');
  });

  it('bảng phí đã đổi từ lúc lưu: dòng báo phí đổi và con số tính lại', async () => {
    await setup({ fees: { table: tiktokCommissionChange().table } });
    expect(within(screen.getByTestId('saved-row-r1')).getByText('TikTok Shop · phí đã đổi từ lần lưu')).toBeOnTheScreen();
    expect(screen.getByTestId('saved-row-r1-value')).toHaveTextContent('+35.500 đ');
  });

  it('chạm một dòng thì mở màn tính với bản ghi đó', async () => {
    await setup();
    await userEvent.press(screen.getByTestId('saved-row-r1'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/module/[id]', params: { id: 'lai-san', record: 'r1' } });
  });

  it('AC 6: tìm theo tên không phân biệt hoa thường và dấu', async () => {
    await setup();
    await fireEvent.changeText(screen.getByLabelText('Tìm bản ghi'), 'ao thun');
    expect(rowNames()).toEqual(['Áo thun cổ tròn']);
    await fireEvent.changeText(screen.getByLabelText('Tìm bản ghi'), 'NẾN');
    expect(rowNames()).toEqual(['Nến thơm 200 g']);
    await fireEvent.changeText(screen.getByLabelText('Tìm bản ghi'), 'ví da');
    expect(rowNames()).toEqual([]);
    expect(screen.getByTestId('saved-no-match')).toHaveTextContent('Không có bản ghi nào khớp “ví da”.');
  });

  it('AC 7: bộ lọc chỉ hiện module đang có bản ghi', async () => {
    const { services } = await setup();
    const chips = () => screen.queryAllByTestId(/^saved-filter-/).map((node) => String(node.props.testID));
    expect(chips()).toEqual(['saved-filter-all', 'saved-filter-lai-san', 'saved-filter-gia-handmade']);
    await userEvent.press(screen.getByTestId('saved-filter-gia-handmade'));
    expect(screen.getByTestId('saved-filter-gia-handmade')).toBeSelected();
    expect(rowNames()).toEqual(['Nến thơm 200 g']);
    // Xóa bản ghi cuối của module thì bộ lọc của module đó biến mất, danh sách về "Tất cả".
    await act(() => {
      services.records.remove('r3');
    });
    expect(chips()).toEqual(['saved-filter-all', 'saved-filter-lai-san']);
    expect(screen.getByTestId('saved-filter-all')).toBeSelected();
    expect(rowNames()).toEqual(['Áo thun cổ tròn', 'Quần short kaki']);
  });

  it('AC 5: xóa thì hiện Hoàn tác trong 5 giây; chạm Hoàn tác thì bản ghi trở lại', async () => {
    jest.useFakeTimers();
    try {
      const { services } = await setup();
      await fireEvent(screen.getByTestId('saved-row-r2'), 'longPress');
      await fireEvent.press(screen.getByTestId('record-actions-delete'));
      expect(services.records.get('r2')).toBeUndefined();
      expect(rowNames()).toEqual(['Áo thun cổ tròn', 'Nến thơm 200 g']);
      expect(screen.getByTestId('saved-undo')).toHaveTextContent('Đã xóa “Quần short kaki”Hoàn tác');
      await act(() => jest.advanceTimersByTime(UNDO_MS - 100));
      await fireEvent.press(screen.getByRole('button', { name: 'Hoàn tác' }));
      expect(rowNames()).toEqual(['Áo thun cổ tròn', 'Quần short kaki', 'Nến thơm 200 g']);
      expect(screen.queryByTestId('saved-undo')).toBeNull();

      // Không chạm Hoàn tác: sau 5 giây nút biến mất, bản ghi mất hẳn.
      await fireEvent(screen.getByTestId('saved-row-r2'), 'longPress');
      await fireEvent.press(screen.getByTestId('record-actions-delete'));
      await act(() => jest.advanceTimersByTime(UNDO_MS));
      expect(screen.queryByTestId('saved-undo')).toBeNull();
      expect(services.records.get('r2')).toBeUndefined();
    } finally {
      jest.useRealTimers();
    }
  });

  it('đổi tên và nhân bản từ menu thao tác', async () => {
    const { services } = await setup();
    await fireEvent(screen.getByTestId('saved-row-r1'), 'longPress');
    expect(within(screen.getByTestId('record-actions')).getByRole('header', { name: 'Áo thun cổ tròn' })).toBeOnTheScreen();
    await userEvent.press(screen.getByRole('button', { name: 'Đổi tên' }));
    expect(screen.getByTestId('rename-sheet-name')).toHaveDisplayValue('Áo thun cổ tròn');
    await fireEvent.changeText(screen.getByTestId('rename-sheet-name'), 'Áo thun trắng');
    await userEvent.press(screen.getByTestId('rename-sheet-confirm'));
    expect(services.records.get('r1')?.name).toBe('Áo thun trắng');

    await fireEvent(screen.getByTestId('saved-row-r3'), 'longPress');
    await userEvent.press(screen.getByRole('button', { name: 'Nhân bản' }));
    expect(rowNames()).toContain('Nến thơm 200 g (bản sao)');
    expect(services.records.list()).toHaveLength(4);
  });

  it('AC 8: chưa có bản ghi thì hiện hướng dẫn và nút mở module đầu tiên của nghề', async () => {
    await setup({ records: [], trades: { kind: 'chosen', trades: ['ban-hang'] } });
    expect(screen.getByText('Chưa có sản phẩm nào được lưu. Tính thử một sản phẩm rồi chạm Lưu.')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Tìm bản ghi')).toBeNull();
    await userEvent.press(screen.getByRole('button', { name: 'Mở Quản lý chi tiêu' }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/module/[id]', params: { id: 'chi-tieu' } });
  });
});

describe('Đã lưu: giới hạn bản miễn phí (US-11)', () => {
  const full: SavedRecord[] = [
    ...records,
    { id: 'r4', moduleId: 'lai-san', name: 'Túi tote canvas', detail: 'Shopee', createdAt: NOW - 2 * DAY, savedAt: NOW - 2 * DAY, feeVersion: 1, inputs: {}, headline: { value: -4000, kind: 'profit' } },
  ];

  it('mỗi nhóm hiện số chỗ đã dùng; module đầy thì nhắc ở cuối và chạm mở màn Mua gói', async () => {
    await setup({ records: full });
    expect(screen.getByTestId('saved-quota-lai-san')).toHaveTextContent('3/3 bản miễn phí');
    expect(screen.getByTestId('saved-quota-gia-handmade')).toHaveTextContent('1/3 bản miễn phí');
    expect(screen.getByTestId('saved-quota-full')).toHaveTextContent(/^Lãi sàn đã đầy 3 bản miễn phí/);
    await userEvent.press(screen.getByTestId('saved-quota-full'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/purchase', params: { source: 'record-limit', module: 'lai-san' } });
  });

  it('chưa đầy thì không nhắc', async () => {
    await setup();
    expect(screen.getByTestId('saved-quota-lai-san')).toHaveTextContent('2/3 bản miễn phí');
    expect(screen.queryByTestId('saved-quota-full')).toBeNull();
  });

  it('AC 1: nhân bản khi module đã đầy thì mở màn Mua gói, mua xong thì nhân bản luôn', async () => {
    const { services } = await setup({ records: full });
    await fireEvent(screen.getByTestId('saved-row-r1'), 'longPress');
    await userEvent.press(screen.getByRole('button', { name: 'Nhân bản' }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/purchase', params: { source: 'record-limit', module: 'lai-san' } });
    expect(services.records.list()).toHaveLength(4);
    await act(async () => {
      services.entitlements.grant(['seller']);
      services.paywall.settle();
    });
    expect(services.records.list()).toHaveLength(5);
    expect(rowNames()).toContain('Áo thun cổ tròn (bản sao)');
  });

  it('đã mua gói thì không hiện chỗ lưu miễn phí', async () => {
    const { services } = await setup({ records: full });
    await act(async () => services.entitlements.grant(['all']));
    expect(screen.queryByTestId('saved-quota-lai-san')).toBeNull();
    expect(screen.queryByTestId('saved-quota-full')).toBeNull();
  });
});
