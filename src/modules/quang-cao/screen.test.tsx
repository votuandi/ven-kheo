import { fireEvent, render, screen, userEvent } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { toAdsParams, type RouteParams } from '@/core/handoff';
import type { SavedRecord } from '@/core/records';
import { fromShareParams } from '@/core/share';
import { makeServices } from '@/test/services';

import { QuangCaoScreen } from './screen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

async function setup(options: { params?: RouteParams; records?: SavedRecord[]; recordId?: string } = {}) {
  const services = makeServices({ records: options.records });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={metrics}>
      <services.wrapper>{children}</services.wrapper>
    </SafeAreaProvider>
  );
  await render(<QuangCaoScreen params={options.params} recordId={options.recordId} />, { wrapper: Wrapper });
  return services;
}

const type = (testID: string, text: string) => fireEvent.changeText(screen.getByTestId(testID), text);
const filled = (moduleId: string): SavedRecord[] =>
  [1, 2, 3].map((n) => ({ id: `f${n}`, moduleId, name: `Bản ${n}`, createdAt: n, savedAt: n, inputs: {}, headline: { value: 0, kind: 'amount' } }));

const fromShirt = (profitBeforeAds = 49000) => setup({ params: toAdsParams({ name: 'Áo thun cổ tròn', price: 150000, profitBeforeAds }) });

function sharedContent() {
  const call = mockPush.mock.calls.at(-1)?.[0] as { pathname: string; params: { content: string } };
  expect(call.pathname).toBe('/share');
  return fromShareParams(call.params);
}

describe('Quảng cáo: chia sẻ kết quả thành ảnh (US-09)', () => {
  it('AC 1, AC 3: chạm Chia sẻ mở màn xem trước với ROAS hòa vốn, chi tối đa và kết quả chiến dịch', async () => {
    await fromShirt();
    await type('quang-cao-targetProfit', '20000');
    await type('quang-cao-runningRoas', '4,0');
    await type('quang-cao-dailyBudget', '500000');
    await userEvent.press(screen.getByTestId('quang-cao-share'));
    const content = sharedContent();
    expect(content).toMatchObject({
      moduleId: 'quang-cao',
      title: 'Áo thun cổ tròn',
      headline: { label: 'ROAS hòa vốn', value: '3,06', secondary: { label: 'Chi tối đa mỗi đơn', value: '49.000 đ' } },
    });
    const values = Object.fromEntries(content?.lines.map((line) => [line.key, line.value]) ?? []);
    expect(values).toMatchObject({ 'actual-spend': '37.500 đ', 'profit-after': '+11.500 đ', daily: '≈153.000 đ' });
  });

  it('AC 7: chiến dịch lỗ thì ảnh có dòng "Lỗ mỗi đơn sau quảng cáo" với dấu trừ', async () => {
    await fromShirt();
    await type('quang-cao-runningRoas', '2,5');
    await userEvent.press(screen.getByTestId('quang-cao-share'));
    const line = sharedContent()?.lines.find((item) => item.key === 'profit-after');
    expect(line).toMatchObject({ label: 'Lỗ mỗi đơn sau quảng cáo', value: '−11.000 đ' });
  });

  it('lỗ trước quảng cáo thì chưa có nút Chia sẻ', async () => {
    await fromShirt(-21000);
    expect(screen.queryByTestId('quang-cao-share')).toBeNull();
  });
});

describe('Quảng cáo: màn tính', () => {
  it('mở từ Lãi sàn: giá bán và lãi trước quảng cáo điền sẵn, ghi nguồn', async () => {
    await fromShirt();
    expect(screen.getByTestId('quang-cao-price')).toHaveDisplayValue('150.000');
    expect(screen.getByTestId('quang-cao-profitBeforeAds')).toHaveDisplayValue('49.000');
    expect(screen.getByText('Lấy từ Áo thun cổ tròn')).toBeOnTheScreen();
  });

  it('AC 1, AC 8: ROAS hòa vốn 3,06 kèm giải thích, chi tối đa 49.000 đ mỗi đơn', async () => {
    await fromShirt();
    expect(screen.getByTestId('quang-cao-break-even-roas')).toHaveTextContent('3,06');
    expect(screen.getByTestId('quang-cao-break-even')).toHaveTextContent(/Doanh thu trên mỗi đồng quảng cáo/);
    expect(screen.getByTestId('quang-cao-max-spend-value')).toHaveTextContent('49.000 đ');
    expect(screen.queryByTestId('quang-cao-campaign-result')).toBeNull();
  });

  it('AC 8: ROAS luôn hai chữ số thập phân', async () => {
    await setup();
    await type('quang-cao-price', '100000');
    await type('quang-cao-profitBeforeAds', '50000');
    expect(screen.getByTestId('quang-cao-break-even-roas')).toHaveTextContent('2,00');
  });

  it('AC 2: lãi mong muốn 20.000 đ ra chi mục tiêu 29.000 đ, ROAS mục tiêu 5,17', async () => {
    await fromShirt();
    await type('quang-cao-targetProfit', '20000');
    expect(screen.getByTestId('quang-cao-target-roas')).toHaveTextContent('5,17');
    expect(screen.getByTestId('quang-cao-target-spend')).toHaveTextContent('29.000 đ');
  });

  it('AC 3, AC 5: ROAS 4,0 và ngân sách 500.000 đ: có lãi, chưa đạt mục tiêu', async () => {
    await fromShirt();
    await type('quang-cao-targetProfit', '20000');
    await type('quang-cao-runningRoas', '4,0');
    await type('quang-cao-dailyBudget', '500000');
    expect(screen.getByTestId('quang-cao-status')).toHaveTextContent('Có lãi, chưa đạt mục tiêu');
    expect(screen.getByTestId('quang-cao-actual-spend')).toHaveTextContent('37.500 đ');
    expect(screen.getByTestId('quang-cao-profit-after')).toHaveTextContent('+11.500 đ');
    expect(screen.getByTestId('quang-cao-daily')).toHaveTextContent('≈153.000 đ');
  });

  it('AC 4: ROAS dưới hòa vốn thì hiện "Đang lỗ" kèm số lỗ mỗi đơn', async () => {
    await fromShirt();
    await type('quang-cao-runningRoas', '2,5');
    expect(screen.getByTestId('quang-cao-status')).toHaveTextContent('Đang lỗ');
    expect(screen.getByTestId('quang-cao-campaign-result')).toHaveTextContent(/Lỗ mỗi đơn sau quảng cáo/);
    expect(screen.getByTestId('quang-cao-profit-after')).toHaveTextContent(/11\.000 đ/);
  });

  it('AC 6: lãi trước quảng cáo từ 0 trở xuống thì báo lỗ trước quảng cáo, không hiện ROAS', async () => {
    await fromShirt(-21000);
    expect(screen.getByTestId('quang-cao-profitBeforeAds')).toHaveDisplayValue('-21.000');
    expect(screen.getByTestId('quang-cao-loss-before-ads')).toHaveTextContent('Sản phẩm đã lỗ trước khi chạy quảng cáo.', { exact: false });
    expect(screen.queryByTestId('quang-cao-break-even-roas')).toBeNull();
    expect(screen.queryByTestId('quang-cao-target-roas')).toBeNull();

    await type('quang-cao-profitBeforeAds', '0');
    expect(screen.getByTestId('quang-cao-loss-before-ads')).toBeOnTheScreen();
  });

  it('AC 7: lãi mong muốn không thấp hơn lãi trước quảng cáo thì báo không đạt được', async () => {
    await fromShirt();
    await type('quang-cao-targetProfit', '49000');
    expect(screen.getByTestId('quang-cao-target-unreachable')).toHaveTextContent(/không đạt được bằng quảng cáo trả tiền/);
    expect(screen.queryByTestId('quang-cao-target-roas')).toBeNull();
  });

  it('chưa nhập thì nói cần nhập gì', async () => {
    await setup();
    expect(screen.getByTestId('quang-cao-need-inputs')).toHaveTextContent('Nhập giá bán và lãi trước quảng cáo để xem ROAS hòa vốn.');
    expect(screen.queryByTestId('quang-cao-save')).toBeNull();
  });

  it('lưu rồi mở lại bản ghi ra đúng số đã nhập', async () => {
    const { services } = await fromShirt();
    await type('quang-cao-runningRoas', '4,0');
    await userEvent.press(screen.getByTestId('quang-cao-save'));
    const confirm = screen.getAllByRole('button', { name: 'Lưu' }).at(-1)!;
    await userEvent.press(confirm);
    const [saved] = services.records.list();
    expect(saved).toMatchObject({ moduleId: 'quang-cao', name: 'Áo thun cổ tròn', detail: 'ROAS hòa vốn 3,06', headline: { value: 49000, kind: 'amount' } });
    expect(screen.getByTestId('quang-cao-save')).toHaveTextContent('Đã lưu');

    await screen.unmount();
    await setup({ records: services.records.list() as SavedRecord[], recordId: saved!.id });
    expect(screen.getByTestId('quang-cao-runningRoas')).toHaveDisplayValue('4');
    expect(screen.getByTestId('quang-cao-profit-after')).toHaveTextContent('+11.500 đ');
  });
});

describe('Quảng cáo: giới hạn bản miễn phí (US-11)', () => {
  it('AC 1: đã có 3 bản thì lưu thêm mở màn Mua gói, chưa lưu, số còn nguyên', async () => {
    const { services } = await setup({ params: toAdsParams({ name: 'Áo thun cổ tròn', price: 150000, profitBeforeAds: 49000 }), records: filled('quang-cao') });
    await type('quang-cao-runningRoas', '4,0');
    await userEvent.press(screen.getByTestId('quang-cao-save'));
    await userEvent.press(screen.getAllByRole('button', { name: 'Lưu' }).at(-1)!);
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/purchase', params: { source: 'record-limit', module: 'quang-cao' } });
    expect(services.records.list()).toHaveLength(3);
    expect(screen.getByTestId('quang-cao-runningRoas')).toHaveDisplayValue('4,0');
  });
});
