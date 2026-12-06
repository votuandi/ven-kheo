import { act, fireEvent, render, screen, userEvent, within } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { FeeConfig } from '@/core/fee-config';
import type { SavedRecord } from '@/core/records';
import { tiktokCommissionChange } from '@/test/fee-tables';
import { makeFeeConfig, makeServices } from '@/test/services';
import { themes } from '@/theme';

import { LaiSanScreen } from './screen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));

beforeEach(() => mockPush.mockClear());

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

async function setup(options: { records?: SavedRecord[]; recordId?: string; feeConfig?: FeeConfig } = {}) {
  const services = makeServices({ records: options.records, ...(options.feeConfig ? { feeConfig: options.feeConfig } : {}) });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={metrics}>
      <services.wrapper>{children}</services.wrapper>
    </SafeAreaProvider>
  );
  await render(<LaiSanScreen recordId={options.recordId} />, { wrapper: Wrapper });
  return services;
}

async function type(testID: string, text: string) {
  await fireEvent.changeText(screen.getByTestId(testID), text);
}

async function choosePlatform(name: string) {
  await userEvent.press(screen.getByRole('tab', { name }));
}

const resultValue = () => screen.getByTestId('lai-san-result-value');

async function fillJourney() {
  await choosePlatform('TikTok Shop');
  await type('lai-san-price', '150000');
  await type('lai-san-cost', '70000');
  await type('lai-san-voucher', '10000');
  await type('lai-san-adsPerOrder', '12000');
  await type('lai-san-packaging', '3000');
}

describe('Lãi sàn: màn tính', () => {
  it('AC 1: TikTok Shop ra lãi 37.000 đ, biên lãi 24,7%, tổng chi phí 113.000 đ', async () => {
    await setup();
    await fillJourney();
    expect(screen.getByText('Lãi thật mỗi đơn')).toBeOnTheScreen();
    expect(resultValue()).toHaveTextContent('+37.000 đ');
    expect(screen.getByTestId('lai-san-result-secondary')).toHaveTextContent('24,7%');
    expect(screen.getByTestId('lai-san-total-cost')).toHaveTextContent('Tổng chi phí 113.000 đ');
    // Thẻ phí sàn như mockup: tên sàn, mức phần trăm và số tiền từng khoản.
    expect(screen.getByText('Phí TikTok Shop')).toBeOnTheScreen();
    expect(screen.getByText('Hoa hồng nền tảng 4%')).toBeOnTheScreen();
    expect(screen.getByText('Phí giao dịch 6%')).toBeOnTheScreen();
    expect(screen.getByTestId('lai-san-fee-commission-amount')).toHaveTextContent('−6.000 đ');
    expect(screen.getByTestId('lai-san-fee-transaction-amount')).toHaveTextContent('−9.000 đ');
    expect(screen.getByTestId('lai-san-fee-handling-amount')).toHaveTextContent('−3.000 đ');
  });

  it('AC 2: chỉ nhập giá bán và giá vốn đã có kết quả, ô bỏ trống tính là 0', async () => {
    await setup();
    await choosePlatform('TikTok Shop');
    await type('lai-san-price', '150000');
    await type('lai-san-cost', '70000');
    expect(screen.getByTestId('lai-san-price')).toHaveDisplayValue('150.000');
    // 150.000 − 70.000 − 6.000 − 9.000 − 3.000 = 62.000; biên lãi 41,3%.
    expect(resultValue()).toHaveTextContent('+62.000 đ');
    expect(screen.getByTestId('lai-san-result-secondary')).toHaveTextContent('41,3%');
  });

  it('AC 3: sửa một ô thì kết quả đổi ngay, không có nút Tính', async () => {
    await setup();
    await fillJourney();
    await type('lai-san-adsPerOrder', '15000');
    expect(resultValue()).toHaveTextContent('+34.000 đ');
    await type('lai-san-cost', '');
    expect(resultValue()).toHaveTextContent('+104.000 đ');
    expect(screen.queryByRole('button', { name: 'Tính' })).toBeNull();
  });

  it('AC 4: lãi âm thì hiện chữ Lỗ, dấu trừ và nền màu cảnh báo', async () => {
    await setup();
    await choosePlatform('TikTok Shop');
    await type('lai-san-price', '50000');
    await type('lai-san-cost', '40000');
    await type('lai-san-voucher', '5000');
    await type('lai-san-adsPerOrder', '3000');
    await type('lai-san-packaging', '2000');
    expect(screen.getByText('Lỗ mỗi đơn')).toBeOnTheScreen();
    expect(resultValue()).toHaveTextContent('−8.000 đ');
    expect(screen.getByTestId('lai-san-result')).toHaveStyle({ backgroundColor: themes.light.colors.negative });
    await type('lai-san-cost', '20000');
    expect(screen.queryByText('Lỗ mỗi đơn')).toBeNull();
    expect(screen.getByTestId('lai-san-result')).toHaveStyle({ backgroundColor: themes.light.colors.primarySurface });
  });

  it('AC 5: đổi sàn thì bộ phí đổi, số đã nhập giữ nguyên', async () => {
    await setup();
    await fillJourney();
    await choosePlatform('Lazada');
    expect(screen.getByRole('tab', { name: 'Lazada' })).toBeSelected();
    expect(screen.getByText('Phí Lazada')).toBeOnTheScreen();
    expect(screen.queryByText('Phí TikTok Shop')).toBeNull();
    expect(screen.getByTestId('lai-san-fee-service')).toBeOnTheScreen();
    for (const [id, value] of [
      ['lai-san-price', '150.000'],
      ['lai-san-cost', '70.000'],
      ['lai-san-voucher', '10.000'],
      ['lai-san-adsPerOrder', '12.000'],
      ['lai-san-packaging', '3.000'],
    ] as const) {
      expect(screen.getByTestId(id)).toHaveDisplayValue(value);
    }
    // Lazada minh họa: 6% giá bán, 3% và 2% giá sau voucher, xử lý 0: phí 9.000 + 4.200 + 2.800 = 16.000.
    expect(resultValue()).toHaveTextContent('+39.000 đ');
    expect(screen.getByTestId('lai-san-total-cost')).toHaveTextContent('Tổng chi phí 111.000 đ');
  });

  it('AC 6: sửa một mức phí thì dòng đó có nhãn "đã sửa" và nút khôi phục', async () => {
    await setup();
    await fillJourney();
    await userEvent.press(screen.getByRole('button', { name: 'Sửa mức phí' }));
    expect(screen.getByTestId('lai-san-fee-transaction-input')).toHaveDisplayValue('6');
    await type('lai-san-fee-transaction-input', '5');
    const row = screen.getByTestId('lai-san-fee-transaction');
    expect(within(row).getByText('đã sửa')).toBeOnTheScreen();
    expect(screen.queryByTestId('lai-san-fee-commission-edited')).toBeNull();
    expect(resultValue()).toHaveTextContent('+38.500 đ');

    await userEvent.press(screen.getByRole('button', { name: 'Xong' }));
    expect(screen.getByText('Phí giao dịch 5%')).toBeOnTheScreen();
    expect(within(row).getByText('đã sửa')).toBeOnTheScreen();

    // Mức sửa chỉ thuộc sàn đó; quay lại vẫn còn.
    await choosePlatform('Shopee');
    expect(screen.queryByText('đã sửa')).toBeNull();
    await choosePlatform('TikTok Shop');
    expect(screen.getByText('Phí giao dịch 5%')).toBeOnTheScreen();

    await userEvent.press(screen.getByRole('button', { name: 'Khôi phục mức mặc định của Phí giao dịch' }));
    expect(screen.queryByText('đã sửa')).toBeNull();
    expect(screen.getByText('Phí giao dịch 6%')).toBeOnTheScreen();
    expect(resultValue()).toHaveTextContent('+37.000 đ');
  });

  it('AC 6: sửa phí cố định theo tiền đồng', async () => {
    await setup();
    await fillJourney();
    await userEvent.press(screen.getByRole('button', { name: 'Sửa mức phí' }));
    await type('lai-san-fee-handling-input', '1500');
    expect(screen.getByTestId('lai-san-fee-handling-input')).toHaveDisplayValue('1.500');
    expect(screen.getByTestId('lai-san-fee-handling-edited')).toBeOnTheScreen();
    expect(resultValue()).toHaveTextContent('+38.500 đ');
  });

  it('AC 7: giá bán bỏ trống hoặc bằng 0 thì khối kết quả hướng dẫn nhập giá bán', async () => {
    await setup();
    expect(screen.getByTestId('lai-san-result-message')).toHaveTextContent('Nhập giá bán và giá vốn để xem lãi thật.');
    expect(screen.queryByTestId('lai-san-result-value')).toBeNull();
    await type('lai-san-cost', '70000');
    expect(screen.queryByTestId('lai-san-result-value')).toBeNull();
    await type('lai-san-price', '0');
    expect(screen.getByTestId('lai-san-result-message')).toBeOnTheScreen();
    await type('lai-san-price', '150000');
    expect(screen.queryByTestId('lai-san-result-message')).toBeNull();
    expect(resultValue()).toBeOnTheScreen();
  });

  it('AC 8: thẻ phí sàn hiện ngày cập nhật của bảng phí đang dùng', async () => {
    await setup();
    expect(screen.getByTestId('lai-san-fees-updated')).toHaveTextContent('Bảng phí cập nhật 03/08/2026');
    await choosePlatform('Lazada');
    expect(screen.getByTestId('lai-san-fees-updated')).toHaveTextContent('Bảng phí cập nhật 03/08/2026');
  });

  it('US-10 AC 2: bản mới tải về ở nền thì màn đang mở tính lại theo mức mới', async () => {
    const fees = makeFeeConfig();
    await setup({ feeConfig: fees.config });
    await fillJourney();
    expect(resultValue()).toHaveTextContent('+37.000 đ');
    await act(() => fees.update({ table: tiktokCommissionChange().table }));
    // Hoa hồng 5% thay cho 4% của 150.000: lãi giảm 1.500.
    expect(screen.getByText('Hoa hồng nền tảng 5%')).toBeOnTheScreen();
    expect(resultValue()).toHaveTextContent('+35.500 đ');
    expect(screen.getByTestId('lai-san-fees-updated')).toHaveTextContent('Bảng phí cập nhật 01/09/2026');
  });

  it('US-10 AC 7: mức người dùng sửa không bị bản cập nhật ghi đè, dòng phí hiện cả mức của sàn', async () => {
    const fees = makeFeeConfig();
    await setup({ feeConfig: fees.config });
    await fillJourney();
    await userEvent.press(screen.getByRole('button', { name: 'Sửa mức phí' }));
    await type('lai-san-fee-commission-input', '3');
    await userEvent.press(screen.getByRole('button', { name: 'Xong' }));
    expect(screen.getByTestId('lai-san-fee-commission-platform')).toHaveTextContent('Sàn: 4%');

    await act(() => fees.update({ table: tiktokCommissionChange().table }));
    expect(screen.getByText('Hoa hồng nền tảng 3%')).toBeOnTheScreen();
    expect(screen.getByTestId('lai-san-fee-commission-platform')).toHaveTextContent('Sàn: 5%');
    // 3% của 150.000 = 4.500 thay cho 6.000 mặc định cũ: lãi 38.500.
    expect(resultValue()).toHaveTextContent('+38.500 đ');
  });

  it('US-10: liên kết "Xem bảng phí" mở màn Bảng phí', async () => {
    await setup();
    await userEvent.press(screen.getByRole('link', { name: 'Xem bảng phí' }));
    expect(mockPush).toHaveBeenCalledWith('/fees');
  });

  it('chạm khối kết quả thì hiện từng dòng cộng trừ', async () => {
    await setup();
    await fillJourney();
    expect(screen.queryByTestId('lai-san-lines')).toBeNull();
    await userEvent.press(screen.getByTestId('lai-san-result-toggle'));
    const lines = screen.getByTestId('lai-san-lines');
    expect(within(lines).getByTestId('lai-san-line-price')).toHaveTextContent('+150.000 đ');
    expect(within(lines).getByTestId('lai-san-line-cost')).toHaveTextContent('−70.000 đ');
    expect(within(lines).getByTestId('lai-san-line-fee-transaction')).toHaveTextContent('−9.000 đ');
    expect(within(lines).getByTestId('lai-san-line-packaging')).toHaveTextContent('−3.000 đ');
    expect(screen.getByText('Ẩn từng dòng')).toBeOnTheScreen();
    await userEvent.press(screen.getByTestId('lai-san-result-toggle'));
    expect(screen.queryByTestId('lai-san-lines')).toBeNull();
  });

  it('AC 10: gửi calc_completed một lần trong phiên, chỉ mang mã module và mã sàn', async () => {
    const { analytics } = await setup();
    await choosePlatform('TikTok Shop');
    await type('lai-san-price', '150000');
    expect(analytics.entries()).toEqual([]);
    await type('lai-san-cost', '70000');
    await type('lai-san-voucher', '10000');
    await choosePlatform('Shopee');
    expect(analytics.entries()).toEqual([{ event: 'calc_completed', props: { module: 'lai-san', platform: 'tiktok' } }]);
  });

});

const savedShirt = (extra: Partial<SavedRecord> = {}): SavedRecord => ({
  id: 'r1',
  moduleId: 'lai-san',
  name: 'Áo thun cổ tròn',
  detail: 'TikTok Shop',
  createdAt: 0,
  savedAt: 1,
  feeVersion: 1,
  inputs: { price: 150000, cost: 70000, voucher: 10000, adsPerOrder: 12000, packaging: 3000, platform: 'tiktok' },
  headline: { value: 37000, kind: 'profit' },
  ...extra,
});

describe('Lãi sàn: lưu và mở lại bản ghi (US-08)', () => {
  it('AC 1, AC 10: chạm Lưu, đặt tên thì bản ghi đứng đầu danh sách; sự kiện chỉ mang mã module', async () => {
    const { services, analytics } = await setup();
    // Chưa có kết quả thì chưa có nút Lưu.
    expect(screen.queryByTestId('lai-san-save')).toBeNull();
    await fillJourney();
    await userEvent.press(screen.getByRole('button', { name: 'Lưu' }));
    expect(screen.getByText('Lưu phép tính')).toBeOnTheScreen();
    // Tên trống thì không lưu được.
    expect(screen.getByTestId('save-sheet-confirm')).toBeDisabled();
    await type('save-sheet-name', 'Áo thun cổ tròn');
    await userEvent.press(screen.getByTestId('save-sheet-confirm'));

    const [saved] = services.records.list();
    expect(saved).toMatchObject({
      moduleId: 'lai-san',
      name: 'Áo thun cổ tròn',
      detail: 'TikTok Shop',
      feeVersion: 1,
      inputs: { platform: 'tiktok', price: 150000, cost: 70000, voucher: 10000, adsPerOrder: 12000, packaging: 3000 },
      headline: { value: 37000, kind: 'profit' },
    });
    expect(services.records.listRecent(3)[0]?.id).toBe(saved?.id);
    expect(screen.queryByText('Lưu phép tính')).toBeNull();
    expect(screen.getByTestId('lai-san-save')).toHaveTextContent('Đã lưu');
    const saves = analytics.entries().filter((entry) => entry.event === 'record_saved');
    expect(saves).toEqual([{ event: 'record_saved', props: { module: 'lai-san' } }]);
    expect(JSON.stringify(analytics.entries())).not.toMatch(/Áo|150000|37000/);
  });

  it('AC 2: mở bản ghi thì mọi ô hiện đúng số đã lưu, mức phí đã sửa vẫn còn (US-10 AC 7)', async () => {
    await setup({ records: [savedShirt({ inputs: { ...savedShirt().inputs, 'fee.commission': '3' } })], recordId: 'r1' });
    expect(screen.getByRole('tab', { name: 'TikTok Shop' })).toBeSelected();
    expect(screen.getByTestId('lai-san-price')).toHaveDisplayValue('150.000');
    expect(screen.getByTestId('lai-san-cost')).toHaveDisplayValue('70.000');
    expect(screen.getByTestId('lai-san-voucher')).toHaveDisplayValue('10.000');
    expect(screen.getByTestId('lai-san-adsPerOrder')).toHaveDisplayValue('12.000');
    expect(screen.getByTestId('lai-san-packaging')).toHaveDisplayValue('3.000');
    expect(screen.getByTestId('lai-san-fee-commission-edited')).toBeOnTheScreen();
    // Hoa hồng 3% thay cho 4%: lãi tăng 1.500.
    expect(resultValue()).toHaveTextContent('+38.500 đ');
    expect(screen.queryByTestId('lai-san-fee-changed')).toBeNull();
  });

  it('AC 2, AC 3: bảng phí đã đổi từ lúc lưu thì tính lại bằng bảng mới và báo mức chênh lệch lãi', async () => {
    const fees = makeFeeConfig({ table: tiktokCommissionChange().table });
    await setup({ records: [savedShirt()], recordId: 'r1', feeConfig: fees.config });
    expect(resultValue()).toHaveTextContent('+35.500 đ');
    expect(screen.getByText('Phí sàn đã đổi từ lần lưu trước')).toBeOnTheScreen();
    expect(screen.getByTestId('lai-san-fee-changed-delta')).toHaveTextContent('Lãi mỗi đơn −1.500 đ so với lần lưu: +37.000 đ → +35.500 đ.');
  });

  it('AC 4: sửa bản ghi đã lưu rồi chạm Lưu thì hỏi lưu đè hay lưu thành bản mới', async () => {
    const fees = makeFeeConfig({ table: tiktokCommissionChange().table });
    const { services, analytics } = await setup({ records: [savedShirt()], recordId: 'r1', feeConfig: fees.config });
    expect(screen.getByTestId('lai-san-save')).toHaveTextContent('Đã lưu');
    await type('lai-san-price', '160000');
    expect(screen.getByTestId('lai-san-save')).toHaveTextContent('Lưu');
    await userEvent.press(screen.getByTestId('lai-san-save'));
    expect(screen.getByText('Bạn đang sửa “Áo thun cổ tròn”. Lưu đè bản cũ hay lưu thành bản mới?')).toBeOnTheScreen();
    expect(screen.getByTestId('save-sheet-name')).toHaveDisplayValue('Áo thun cổ tròn');
    await userEvent.press(screen.getByRole('button', { name: 'Lưu đè' }));
    expect(services.records.list()).toHaveLength(1);
    expect(services.records.get('r1')).toMatchObject({ inputs: { price: 160000 }, feeVersion: 2 });
    // Lưu xong theo bảng phí mới thì thôi báo phí đổi.
    expect(screen.queryByTestId('lai-san-fee-changed')).toBeNull();

    await type('lai-san-cost', '80000');
    await userEvent.press(screen.getByTestId('lai-san-save'));
    await type('save-sheet-name', 'Áo thun giá mới');
    await userEvent.press(screen.getByRole('button', { name: 'Lưu thành bản mới' }));
    expect(services.records.list().map((r) => r.name)).toEqual(['Áo thun giá mới', 'Áo thun cổ tròn']);
    expect(services.records.get('r1')?.inputs).toMatchObject({ cost: 70000 });
    expect(analytics.entries().filter((entry) => entry.event === 'record_saved')).toHaveLength(2);
  });
});
