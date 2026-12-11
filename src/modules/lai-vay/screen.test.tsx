import { fireEvent, render, screen, userEvent } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { makeServices } from '@/test/services';

import { draftOf } from './record';
import { EMPTY_LOAN } from './schema';
import { LaiVayScreen } from './screen';

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

async function setup({ recordId, ...overrides }: { recordId?: string } & Parameters<typeof makeServices>[0] = {}) {
  const services = makeServices(overrides);
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={metrics}>
      <services.wrapper>{children}</services.wrapper>
    </SafeAreaProvider>
  );
  await render(<LaiVayScreen recordId={recordId} />, { wrapper: Wrapper });
  return services;
}

const type = (testID: string, text: string) => fireEvent.changeText(screen.getByTestId(testID), text);
const byId = (testID: string) => screen.getByTestId(testID);

async function fillJourney() {
  await type('lai-vay-principal', '12000000');
  await type('lai-vay-months', '12');
  await type('lai-vay-rate', '1,5');
}

describe('Lãi vay thật: lãi phẳng', () => {
  it('chưa nhập thì nói cần nhập gì, luôn có câu không phải lời khuyên tài chính', async () => {
    await setup();
    expect(byId('lai-vay-need-inputs')).toHaveTextContent('Nhập số tiền vay, kỳ hạn và lãi suất để xem lãi suất thực.');
    expect(screen.queryByTestId('lai-vay-pay')).toBeNull();
    expect(byId('lai-vay-disclaimer')).toHaveTextContent('Công cụ tính để so sánh, không phải lời khuyên tài chính.');
  });

  it('AC1: 12.000.000 đ, 12 tháng, 1,5% mỗi tháng', async () => {
    await setup();
    await fillJourney();
    expect(byId('lai-vay-monthly-value')).toHaveTextContent('1.180.000 đ');
    expect(byId('lai-vay-interest-value')).toHaveTextContent('2.160.000 đ');
    expect(byId('lai-vay-total-value')).toHaveTextContent('14.160.000 đ');
    expect(byId('lai-vay-headline')).toHaveTextContent('36,8%');
    expect(byId('lai-vay-monthly-rate')).toHaveTextContent('Tương đương 2,64% mỗi tháng trên dư nợ còn lại');
    expect(byId('lai-vay-quoted-quoted')).toHaveTextContent('18%');
    expect(byId('lai-vay-quoted-actual')).toHaveTextContent('36,8%');
    expect(screen.queryByTestId('lai-vay-before-fees')).toBeNull();
  });

  it('AC2: cộng phí thì lãi thực tăng, hiện cả con số trước phí', async () => {
    await setup();
    await fillJourney();
    await type('lai-vay-fees', '600000');
    expect(byId('lai-vay-headline')).toHaveTextContent('51,2%');
    expect(byId('lai-vay-monthly-rate')).toHaveTextContent('3,5% mỗi tháng', { exact: false });
    expect(byId('lai-vay-before-fees')).toHaveTextContent('Chưa tính phí: 36,8% mỗi năm, 2,64% mỗi tháng');
    expect(byId('lai-vay-fees-line-value')).toHaveTextContent('600.000 đ');
    expect(byId('lai-vay-total-value')).toHaveTextContent('14.760.000 đ');
  });

  it('AC3: lãi 0%, không phí thì lãi thực 0%', async () => {
    await setup();
    await type('lai-vay-principal', '12000000');
    await type('lai-vay-months', '12');
    await type('lai-vay-rate', '0');
    expect(byId('lai-vay-headline')).toHaveTextContent('0%');
    expect(byId('lai-vay-interest-value')).toHaveTextContent('0 đ');
  });

  it('AC4: dữ liệu vô lý thì báo lỗi rõ ràng, không hiện kết quả', async () => {
    await setup();
    await type('lai-vay-principal', '12000000');
    await type('lai-vay-months', '400');
    await type('lai-vay-rate', '1,5');
    expect(byId('lai-vay-error')).toHaveTextContent('Kỳ hạn phải là số tháng tròn, từ 1 đến 360 tháng.');
    expect(screen.queryByTestId('lai-vay-headline')).toBeNull();
    await type('lai-vay-months', '12');
    await type('lai-vay-fees', '12000000');
    expect(byId('lai-vay-error')).toHaveTextContent('Phí phải nhỏ hơn số tiền vay.');
  });

  it('xem lịch trả từng tháng', async () => {
    await setup();
    await fillJourney();
    await userEvent.press(byId('lai-vay-schedule-toggle'));
    expect(byId('lai-vay-schedule-1-value')).toHaveTextContent('1.180.000 đ');
    expect(byId('lai-vay-schedule-12')).toHaveTextContent('Gốc 1.000.000 đ · Lãi 180.000 đ · Còn nợ 0 đ', { exact: false });
  });
});

describe('Lãi vay thật: kiểu vay khác', () => {
  it('dư nợ giảm dần: tháng đầu, tháng cuối và lãi thực bằng lãi được báo', async () => {
    await setup();
    await userEvent.press(screen.getByRole('tab', { name: 'Dư nợ giảm dần' }));
    await fillJourney();
    expect(byId('lai-vay-first-value')).toHaveTextContent('1.180.000 đ');
    expect(byId('lai-vay-last-value')).toHaveTextContent('1.015.000 đ');
    expect(byId('lai-vay-interest-value')).toHaveTextContent('1.170.000 đ');
    expect(byId('lai-vay-monthly-rate')).toHaveTextContent('1,5% mỗi tháng', { exact: false });
  });

  it('biết tiền trả: nhập thẳng tiền trả mỗi tháng, không có thanh "được báo"', async () => {
    await setup();
    await userEvent.press(screen.getByRole('tab', { name: 'Biết tiền trả' }));
    expect(byId('lai-vay-need-inputs')).toHaveTextContent('Nhập số tiền vay, kỳ hạn và tiền trả mỗi tháng để xem lãi suất thực.');
    await type('lai-vay-principal', '12000000');
    await type('lai-vay-months', '12');
    await type('lai-vay-payment', '1180000');
    expect(byId('lai-vay-headline')).toHaveTextContent('36,8%');
    expect(screen.queryByTestId('lai-vay-quoted')).toBeNull();
    await type('lai-vay-payment', '900000');
    expect(byId('lai-vay-error')).toHaveTextContent('Tổng tiền trả ít hơn số tiền vay.', { exact: false });
  });
});

describe('Lãi vay thật: so sánh hai khoản vay', () => {
  it('nhập khoản thứ hai rồi xem khoản nào rẻ hơn', async () => {
    await setup();
    await fillJourney();
    await userEvent.press(byId('lai-vay-compare-toggle'));
    // Khoản 2 mới, trống; khoản 1 giữ nguyên.
    expect(byId('lai-vay-principal')).toHaveDisplayValue('');
    await userEvent.press(screen.getByRole('tab', { name: 'Dư nợ giảm dần' }));
    await fillJourney();
    expect(byId('lai-vay-compare-a')).toHaveTextContent('36,8%');
    expect(byId('lai-vay-compare-b')).toHaveTextContent('19,6%');
    expect(byId('lai-vay-verdict')).toHaveTextContent('Khoản vay 2 rẻ hơn');
    await userEvent.press(screen.getByRole('tab', { name: 'Khoản vay 1' }));
    expect(byId('lai-vay-principal')).toHaveDisplayValue('12.000.000');
    expect(byId('lai-vay-headline')).toHaveTextContent('36,8%');
    await userEvent.press(byId('lai-vay-compare-toggle'));
    expect(screen.queryByTestId('lai-vay-compare')).toBeNull();
    expect(byId('lai-vay-quoted')).toBeOnTheScreen();
  });
});

describe('Lãi vay thật: lưu', () => {
  it('lưu bản ghi chỉ có số đã nhập của cả hai khoản', async () => {
    const services = await setup();
    await fillJourney();
    await type('lai-vay-fees', '600000');
    await userEvent.press(byId('lai-vay-compare-toggle'));
    await type('lai-vay-principal', '12000000');
    await type('lai-vay-months', '12');
    await type('lai-vay-rate', '1');
    await userEvent.press(byId('lai-vay-save'));
    await type('save-sheet-name', 'Mua xe máy');
    await userEvent.press(byId('save-sheet-confirm'));
    const [saved] = services.services.records.list();
    expect(saved?.moduleId).toBe('lai-vay');
    expect(saved?.name).toBe('Mua xe máy');
    expect(saved?.inputs).toEqual({
      kind: 'flat',
      principal: 12000000,
      months: 12,
      rate: 0.015,
      fees: 600000,
      'b.kind': 'flat',
      'b.principal': 12000000,
      'b.months': 12,
      'b.rate': 0.01,
    });
    expect(saved?.headline).toEqual({ value: 2760000, kind: 'amount' });
    expect(saved?.detail).toBe('12.000.000 đ · 12 tháng');
  });

  it('mở lại bản ghi đã lưu ra đúng kiểu vay và số', async () => {
    const draft = draftOf('Vay tiêu dùng', {
      a: { ...EMPTY_LOAN, kind: 'payment', principal: '12.000.000', months: '12', payment: '1.180.000' },
      b: null,
      active: 'a',
    });
    await setup({ records: [{ id: 'v1', createdAt: 1, savedAt: 1, ...draft }], recordId: 'v1' });
    expect(byId('lai-vay-payment')).toHaveDisplayValue('1.180.000');
    expect(byId('lai-vay-headline')).toHaveTextContent('36,8%');
  });
});
