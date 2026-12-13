import { fireEvent, render, screen, userEvent } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { bundledFeeTable, bundledSalaryTaxParams } from '@/core/fee-table';
import { fromShareParams } from '@/core/share';
import { makeServices } from '@/test/services';

import { draftOf } from './record';
import { LuongGrossNetScreen } from './screen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
beforeEach(() => mockPush.mockClear());

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

async function setup({ recordId, ...overrides }: { recordId?: string } & Parameters<typeof makeServices>[0] = {}) {
  const services = makeServices(overrides);
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={metrics}>
      <services.wrapper>{children}</services.wrapper>
    </SafeAreaProvider>
  );
  await render(<LuongGrossNetScreen recordId={recordId} />, { wrapper: Wrapper });
  return services;
}

const type = (testID: string, text: string) => fireEvent.changeText(screen.getByTestId(testID), text);
const byId = (testID: string) => screen.getByTestId(testID);

describe('Lương gross/net: gross ra net', () => {
  it('chưa nhập lương thì nói cần nhập gì, vẫn hiện ngày hiệu lực', async () => {
    await setup();
    expect(byId('luong-gross-net-need-inputs')).toHaveTextContent('Nhập lương gross để xem lương thực nhận.');
    expect(screen.queryByTestId('luong-gross-net-lines')).toBeNull();
    expect(byId('luong-gross-net-effective')).toHaveTextContent('Bộ tham số áp dụng từ 01/01/2026', { exact: false });
  });

  it('AC1: gross 20.000.000 đ, không người phụ thuộc: từng dòng và lương nhận 17.780.000 đ', async () => {
    await setup();
    await type('luong-gross-net-amount', '20000000');
    expect(byId('luong-gross-net-insurance-value')).toHaveTextContent('−2.100.000 đ');
    expect(byId('luong-gross-net-insurance-caption')).toHaveTextContent('10,5% lương đóng bảo hiểm');
    expect(byId('luong-gross-net-before-tax-value')).toHaveTextContent('17.900.000 đ');
    expect(byId('luong-gross-net-personal-value')).toHaveTextContent('−15.500.000 đ');
    expect(byId('luong-gross-net-taxable-value')).toHaveTextContent('2.400.000 đ');
    expect(byId('luong-gross-net-tax-value')).toHaveTextContent('−120.000 đ');
    expect(byId('luong-gross-net-tax-caption')).toHaveTextContent('Bậc 1 · 5%');
    expect(byId('luong-gross-net-employer-value')).toHaveTextContent('24.300.000 đ');
    expect(byId('luong-gross-net-headline')).toHaveTextContent('17.780.000 đ');
    expect(byId('luong-gross-net-kept')).toHaveTextContent('88,9%');
    expect(byId('luong-gross-net-hint')).toHaveTextContent('Thêm 1 người phụ thuộc thì thuế về 0 và lương nhận là 17.900.000 đ.');
  });

  it('thêm một người phụ thuộc thì thuế về 0 (hành trình người dùng)', async () => {
    await setup();
    await type('luong-gross-net-amount', '20000000');
    await userEvent.press(screen.getByRole('button', { name: 'Thêm một người phụ thuộc' }));
    expect(byId('luong-gross-net-dependants')).toHaveTextContent('1');
    expect(byId('luong-gross-net-dependant-deduction-value')).toHaveTextContent('−6.200.000 đ');
    expect(byId('luong-gross-net-tax-value')).toHaveTextContent('0 đ');
    expect(byId('luong-gross-net-tax-caption')).toHaveTextContent('Chưa phải nộp thuế');
    expect(byId('luong-gross-net-headline')).toHaveTextContent('17.900.000 đ');
    expect(screen.queryByTestId('luong-gross-net-hint')).toBeNull();
    await userEvent.press(screen.getByRole('button', { name: 'Bớt một người phụ thuộc' }));
    expect(byId('luong-gross-net-headline')).toHaveTextContent('17.780.000 đ');
  });

  it('AC3: lương vượt mức trần thì bảo hiểm dừng ở mức trần và nói rõ', async () => {
    await setup();
    await type('luong-gross-net-amount', '200000000');
    expect(byId('luong-gross-net-insurance-value')).toHaveTextContent('−5.508.000 đ');
    expect(byId('luong-gross-net-insurance-caption')).toHaveTextContent('Đã dừng ở mức trần đóng bảo hiểm');
    await type('luong-gross-net-amount', '300000000');
    expect(byId('luong-gross-net-insurance-value')).toHaveTextContent('−5.508.000 đ');
  });

  it('AC4: hiện ngày hiệu lực của bộ tham số đang dùng, đổi theo bản tải về', async () => {
    const table = { ...bundledFeeTable, version: bundledFeeTable.version + 1, salaryTax: { ...bundledSalaryTaxParams, effectiveFrom: '2027-07-01', sample: false } };
    await setup({ fees: { table } });
    await type('luong-gross-net-amount', '20000000');
    expect(byId('luong-gross-net-effective')).toHaveTextContent('Bộ tham số áp dụng từ 01/07/2027. Kết quả chỉ để tham khảo.');
  });

  it('chọn mức đóng BHXH tối thiểu (5.310.000 đ) hoặc tự nhập thì tính bảo hiểm theo mức đã chọn', async () => {
    await setup();
    await type('luong-gross-net-amount', '20000000');
    await userEvent.press(screen.getByRole('tab', { name: 'Tối thiểu' }));
    expect(byId('luong-gross-net-insurance-min-hint')).toHaveTextContent(/5\.310\.000 đ/);
    expect(byId('luong-gross-net-insurance-value')).toHaveTextContent('−557.550 đ');

    await userEvent.press(screen.getByRole('tab', { name: 'Tự nhập' }));
    await type('luong-gross-net-insurance-base', '10000000');
    expect(byId('luong-gross-net-insurance-value')).toHaveTextContent('−1.050.000 đ');
  });
});

describe('Lương gross/net: net ra gross (AC 2)', () => {
  it('net 17.780.000 đ ra gross 20.000.000 đ, kèm từng dòng', async () => {
    await setup();
    await userEvent.press(screen.getByRole('tab', { name: 'Net ra gross' }));
    expect(byId('luong-gross-net-need-inputs')).toHaveTextContent('Nhập lương muốn nhận để xem lương gross cần thỏa thuận.');
    await type('luong-gross-net-amount', '17780000');
    expect(byId('luong-gross-net-headline')).toHaveTextContent('20.000.000 đ');
    expect(byId('luong-gross-net-gross-value')).toHaveTextContent('20.000.000 đ');
    expect(byId('luong-gross-net-check')).toHaveTextContent('Với mức này bạn nhận 17.780.000 đ.');
    expect(byId('luong-gross-net-tax-value')).toHaveTextContent('−120.000 đ');
  });
});

describe('Lương gross/net: lưu và chia sẻ', () => {
  it('lưu bản ghi chỉ có số đã nhập, kèm phiên bản bảng phí', async () => {
    const services = await setup();
    await type('luong-gross-net-amount', '20000000');
    await userEvent.press(screen.getByRole('button', { name: 'Thêm một người phụ thuộc' }));
    await userEvent.press(byId('luong-gross-net-save'));
    await type('save-sheet-name', 'Lời mời công ty A');
    await userEvent.press(byId('save-sheet-confirm'));
    const [saved] = services.services.records.list();
    expect(saved?.moduleId).toBe('luong-gross-net');
    expect(saved?.name).toBe('Lời mời công ty A');
    expect(saved?.inputs).toEqual({ direction: 'grossToNet', amount: 20000000, dependants: 1 });
    expect(saved?.headline).toEqual({ value: 17900000, kind: 'amount' });
    expect(saved?.feeVersion).toBe(bundledFeeTable.version);
  });

  it('mở lại bản ghi đã lưu ra đúng chiều tính và số', async () => {
    const draft = draftOf('Mức muốn nhận', { direction: 'netToGross', amount: '17.780.000', dependants: 0 }, bundledFeeTable);
    await setup({ records: [{ id: 'l1', createdAt: 1, savedAt: 1, ...draft }], recordId: 'l1' });
    expect(byId('luong-gross-net-amount')).toHaveDisplayValue('17.780.000');
    expect(byId('luong-gross-net-headline')).toHaveTextContent('20.000.000 đ');
  });

  it('chia sẻ ảnh dựng từ đúng kết quả đang hiện', async () => {
    await setup();
    await type('luong-gross-net-amount', '20000000');
    await userEvent.press(byId('luong-gross-net-share'));
    const call = mockPush.mock.calls[0]?.[0] as { pathname: string; params: Record<string, string> };
    expect(call.pathname).toBe('/share');
    const content = fromShareParams(call.params);
    expect(content?.headline).toMatchObject({ label: 'Lương thực nhận', value: '17.780.000 đ' });
    expect(content?.lines.map((line) => line.value)).toEqual(['20.000.000 đ', '−2.100.000 đ', '−120.000 đ', '24.300.000 đ']);
  });

  it('tấm Lưu phép tính hiển thị nhãn "Tên phép tính" thay vì "Tên sản phẩm"', async () => {
    await setup();
    await type('luong-gross-net-amount', '20000000');
    await userEvent.press(byId('luong-gross-net-save'));
    expect(screen.getByText('Tên phép tính')).toBeOnTheScreen();
    expect(screen.queryByText('Tên sản phẩm')).toBeNull();
  });
});
