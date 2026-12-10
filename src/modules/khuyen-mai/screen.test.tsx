import { fireEvent, render, screen, userEvent } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { toCostsParams, type CostsHandoff, type RouteParams } from '@/core/handoff';
import type { SavedRecord } from '@/core/records';
import { fromShareParams } from '@/core/share';
import { makeServices } from '@/test/services';

import { KhuyenMaiScreen } from './screen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

const SHIRT: CostsHandoff = {
  name: 'Áo thun cổ tròn',
  platform: 'TikTok Shop',
  price: 150000,
  cost: 70000,
  percentFees: 0.1,
  fixedFee: 3000,
  adsPerOrder: 12000,
  packaging: 3000,
};

async function setup(options: { params?: RouteParams; records?: SavedRecord[]; recordId?: string } = {}) {
  const services = makeServices({ records: options.records });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={metrics}>
      <services.wrapper>{children}</services.wrapper>
    </SafeAreaProvider>
  );
  await render(<KhuyenMaiScreen params={options.params} recordId={options.recordId} />, { wrapper: Wrapper });
  return services;
}

const type = (testID: string, text: string) => fireEvent.changeText(screen.getByTestId(testID), text);
const chooseType = (name: string) => userEvent.press(screen.getByRole('tab', { name }));
const fromLaiSan = () => setup({ params: toCostsParams(SHIRT) });

const filled = (moduleId: string): SavedRecord[] =>
  [1, 2, 3].map((n) => ({ id: `f${n}`, moduleId, name: `Bản ${n}`, createdAt: n, savedAt: n, inputs: {}, headline: { value: 0, kind: 'amount' } }));


function sharedContent() {
  const call = mockPush.mock.calls.at(-1)?.[0] as { pathname: string; params: { content: string } };
  expect(call.pathname).toBe('/share');
  return fromShareParams(call.params);
}

describe('Khuyến mãi: chia sẻ kết quả thành ảnh (US-09)', () => {
  it('AC 1, AC 3: chạm Chia sẻ mở màn xem trước với đúng các con số sau giảm', async () => {
    await fromLaiSan();
    await type('khuyen-mai-discount-percent', '20');
    await userEvent.press(screen.getByTestId('khuyen-mai-share'));
    const content = sharedContent();
    expect(content).toMatchObject({
      moduleId: 'khuyen-mai',
      title: 'Áo thun cổ tròn',
      context: 'TikTok Shop · Giảm 20%',
      headline: { label: 'Lãi mỗi đơn sau giảm', value: '+20.000 đ', loss: false, secondary: { value: '16,7%' } },
    });
    expect(content?.lines.map((line) => line.value)).toEqual(['150.000 đ', '120.000 đ', '−100.000 đ', '+47.000 đ']);
  });

  it('AC 7: sau giảm bị lỗ thì ảnh mang chữ "Lỗ" và dấu trừ', async () => {
    await fromLaiSan();
    await type('khuyen-mai-discount-percent', '50');
    await userEvent.press(screen.getByTestId('khuyen-mai-share'));
    const headline = sharedContent()?.headline;
    expect(headline).toMatchObject({ label: 'Lỗ mỗi đơn sau giảm', loss: true });
    expect(headline?.value).toMatch(/^−/);
    expect(screen.getByTestId('khuyen-mai-profit-after')).toHaveTextContent(`Lỗ ${headline?.value ?? ''}`);
  });
});

describe('Khuyến mãi: màn tính', () => {
  it('AC 1: giảm 20% ra giá 120.000 đ, lãi 47.000 → 20.000 đ, biên lãi 16,7%', async () => {
    await fromLaiSan();
    await type('khuyen-mai-discount-percent', '20');
    expect(screen.getByTestId('khuyen-mai-price-before')).toHaveTextContent('150.000 đ');
    expect(screen.getByTestId('khuyen-mai-price-after')).toHaveTextContent('120.000 đ');
    expect(screen.getByTestId('khuyen-mai-profit-before')).toHaveTextContent('+47.000 đ');
    expect(screen.getByTestId('khuyen-mai-profit-after')).toHaveTextContent('+20.000 đ');
    expect(screen.getByTestId('khuyen-mai-margin-before')).toHaveTextContent('31,3%');
    expect(screen.getByTestId('khuyen-mai-margin-after')).toHaveTextContent('16,7%');
  });

  it('AC 2: giảm tối đa 34,8% và cần bán gấp 2,35 lần', async () => {
    await fromLaiSan();
    await type('khuyen-mai-discount-percent', '20');
    expect(screen.getByTestId('khuyen-mai-max-value')).toHaveTextContent('34,8%');
    expect(screen.getByTestId('khuyen-mai-max-current')).toHaveTextContent('Đang giảm 20%');
    expect(screen.getByLabelText('Đang giảm 20%, điểm lỗ ở 34,8%')).toBeOnTheScreen();
    expect(screen.getByTestId('khuyen-mai-outlook')).toHaveTextContent('Cần bán gấp 2,35 lần số đơn để giữ nguyên tổng lãi.');
  });

  it('AC 3: mua 2 tặng 1 ra lãi cả đơn 42.000 đ', async () => {
    await fromLaiSan();
    await chooseType('Mua X tặng Y');
    expect(screen.getByTestId('khuyen-mai-buy-x')).toHaveDisplayValue('2');
    expect(screen.getByTestId('khuyen-mai-get-y')).toHaveDisplayValue('1');
    expect(screen.getByText('Lãi cả đơn')).toBeOnTheScreen();
    expect(screen.getByTestId('khuyen-mai-price-after')).toHaveTextContent('300.000 đ');
    expect(screen.getByTestId('khuyen-mai-profit-after')).toHaveTextContent('+42.000 đ');
  });

  it('AC 4: giảm quá mức tối đa thì hiện Lỗ kèm số tiền, thay hệ số bằng "Bán càng nhiều càng lỗ"', async () => {
    await fromLaiSan();
    await type('khuyen-mai-discount-percent', '40');
    expect(screen.getByTestId('khuyen-mai-profit-after')).toHaveTextContent('Lỗ −7.000 đ');
    expect(screen.getByTestId('khuyen-mai-outlook')).toHaveTextContent('Bán càng nhiều càng lỗ.');
    expect(screen.queryByText(/Cần bán gấp/)).toBeNull();
  });

  it('AC 5: đổi kiểu thì giá gốc và chi phí giữ nguyên, chỉ ô mức giảm đổi', async () => {
    await setup();
    await type('khuyen-mai-price', '150000');
    await type('khuyen-mai-cost', '70000');
    await type('khuyen-mai-discount-percent', '20');
    await chooseType('Giảm tiền');
    expect(screen.queryByTestId('khuyen-mai-discount-percent')).toBeNull();
    expect(screen.getByTestId('khuyen-mai-discount-amount')).toHaveDisplayValue('');
    expect(screen.getByTestId('khuyen-mai-price')).toHaveDisplayValue('150.000');
    expect(screen.getByTestId('khuyen-mai-cost')).toHaveDisplayValue('70.000');
    await type('khuyen-mai-discount-amount', '30000');
    expect(screen.getByTestId('khuyen-mai-price-after')).toHaveTextContent('120.000 đ');
    // Quay lại Giảm %: mức đã nhập vẫn còn.
    await chooseType('Giảm %');
    expect(screen.getByTestId('khuyen-mai-discount-percent')).toHaveDisplayValue('20');
  });

  it('AC 6: mở từ Trang chủ thì tự nhập giá gốc và chi phí', async () => {
    await setup();
    expect(screen.queryByTestId('khuyen-mai-source')).toBeNull();
    expect(screen.getByTestId('khuyen-mai-price')).toHaveDisplayValue('');
    expect(screen.getByTestId('khuyen-mai-need-price')).toHaveTextContent('Nhập giá gốc và giá vốn để xem lãi sau giảm.');
    await type('khuyen-mai-price', '150000');
    await type('khuyen-mai-cost', '70000');
    await type('khuyen-mai-percentFees', '10');
    await type('khuyen-mai-fixedFee', '3000');
    await type('khuyen-mai-adsPerOrder', '12000');
    await type('khuyen-mai-packaging', '3000');
    await type('khuyen-mai-discount-percent', '20');
    expect(screen.getByTestId('khuyen-mai-profit-after')).toHaveTextContent('+20.000 đ');
  });

  it('AC 6: mở từ bản ghi Lãi sàn thì số điền sẵn và sửa được', async () => {
    await fromLaiSan();
    expect(screen.getByText('Áo thun cổ tròn')).toBeOnTheScreen();
    expect(screen.getByTestId('khuyen-mai-source-summary')).toHaveTextContent('Giá gốc 150.000 đ · TikTok Shop');
    await userEvent.press(screen.getByTestId('khuyen-mai-edit-costs'));
    expect(screen.getByTestId('khuyen-mai-price')).toHaveDisplayValue('150.000');
    expect(screen.getByTestId('khuyen-mai-percentFees')).toHaveDisplayValue('10');
    expect(screen.getByTestId('khuyen-mai-adsPerOrder')).toHaveDisplayValue('12.000');
    await type('khuyen-mai-adsPerOrder', '2000');
    await type('khuyen-mai-discount-percent', '20');
    // Bớt 10.000 đ quảng cáo: lãi sau 30.000 đ.
    expect(screen.getByTestId('khuyen-mai-profit-after')).toHaveTextContent('+30.000 đ');
  });

  it('AC 7: mức giảm % chỉ nhận 0–100, mức giảm tiền không vượt giá gốc', async () => {
    await fromLaiSan();
    await type('khuyen-mai-discount-percent', '100');
    expect(screen.getByTestId('khuyen-mai-discount-percent')).toHaveDisplayValue('100');
    await type('khuyen-mai-discount-percent', '20');
    await type('khuyen-mai-discount-percent', '101');
    expect(screen.getByTestId('khuyen-mai-discount-percent')).toHaveDisplayValue('100');
    expect(screen.getByTestId('khuyen-mai-discount-hint')).toHaveTextContent('Mức giảm tối đa 100%.');
    await chooseType('Giảm tiền');
    await type('khuyen-mai-discount-amount', '30000');
    await type('khuyen-mai-discount-amount', '1500000');
    expect(screen.getByTestId('khuyen-mai-discount-amount')).toHaveDisplayValue('150.000');
    expect(screen.getByTestId('khuyen-mai-discount-hint')).toHaveTextContent('Không giảm quá giá gốc 150.000 đ.');
  });

  it('lưu phương án rồi mở lại bản ghi ra đúng số đã nhập', async () => {
    const { services } = await fromLaiSan();
    await type('khuyen-mai-discount-percent', '20');
    await userEvent.press(screen.getByTestId('khuyen-mai-save'));
    await userEvent.press(screen.getByRole('button', { name: 'Lưu' }));
    const [saved] = services.records.list();
    expect(saved).toMatchObject({ moduleId: 'khuyen-mai', name: 'Áo thun cổ tròn', detail: 'Giảm 20%', headline: { value: 20000, kind: 'profit' } });
    expect(screen.getByTestId('khuyen-mai-save')).toHaveTextContent('Đã lưu');

    await screen.unmount();
    await setup({ records: services.records.list() as SavedRecord[], recordId: saved!.id });
    expect(screen.getByTestId('khuyen-mai-discount-percent')).toHaveDisplayValue('20');
    expect(screen.getByTestId('khuyen-mai-profit-after')).toHaveTextContent('+20.000 đ');
  });
});

describe('Khuyến mãi: giới hạn bản miễn phí (US-11)', () => {
  it('AC 1: đã có 3 phương án thì lưu thêm mở màn Mua gói, chưa lưu, số còn nguyên', async () => {
    const { services } = await setup({ params: toCostsParams(SHIRT), records: filled('khuyen-mai') });
    await type('khuyen-mai-discount-percent', '20');
    await userEvent.press(screen.getByTestId('khuyen-mai-save'));
    await userEvent.press(screen.getByRole('button', { name: 'Lưu' }));
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/purchase', params: { source: 'record-limit', module: 'khuyen-mai' } });
    expect(services.records.list()).toHaveLength(3);
    expect(screen.getByTestId('khuyen-mai-discount-percent')).toHaveDisplayValue('20');
  });
});
