import { fireEvent, render, screen, userEvent } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { fromQuoteLineParams } from '@/core/handoff';
import type { SavedRecord } from '@/core/records';
import { makeServices } from '@/test/services';

import { draftOf } from './record';
import { EMPTY_TEXTS } from './schema';
import { GiaCongScreen } from './screen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
beforeEach(() => mockPush.mockClear());

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

async function setup(options: { records?: SavedRecord[]; recordId?: string } = {}) {
  const services = makeServices({ records: options.records });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={metrics}>
      <services.wrapper>{children}</services.wrapper>
    </SafeAreaProvider>
  );
  await render(<GiaCongScreen recordId={options.recordId} />, { wrapper: Wrapper });
  return services;
}

const type = (testID: string, text: string) => fireEvent.changeText(screen.getByTestId(testID), text);
const text = (testID: string) => screen.getByTestId(testID);

/** Hành trình của story: muốn thu 20 triệu, chi phí 3 triệu, 20 ngày, 5 giờ tính tiền mỗi ngày. */
async function journey() {
  await type('gia-cong-targetIncome', '20000000');
  await type('gia-cong-fixedCosts', '3000000');
  await type('gia-cong-workDays', '20');
  await type('gia-cong-billableHoursPerDay', '5');
}

describe('Giá công freelancer: giá mỗi giờ', () => {
  it('chưa nhập gì thì nói cần nhập gì, không hiện giá', async () => {
    await setup();
    expect(text('gia-cong-need-inputs')).toHaveTextContent('Nhập thu nhập mong muốn, số ngày làm và giờ tính tiền để xem giá mỗi giờ.');
    expect(screen.queryByTestId('gia-cong-hourly')).toBeNull();
  });

  it('AC1: số liệu của hành trình ra 100 giờ tính tiền, giá giờ 230.000 đ', async () => {
    await setup();
    await journey();
    expect(text('gia-cong-billable-hours')).toHaveTextContent('100 giờ');
    expect(text('gia-cong-hourly')).toHaveTextContent('230.000 đ');
    expect(text('gia-cong-hourly-hint')).toHaveTextContent('23.000.000 đ chia cho 100 giờ tính tiền');
    expect(text('gia-cong-need-project')).toBeOnTheScreen();
    expect(screen.queryByTestId('gia-cong-to-quote')).toBeNull();
  });

  it('AC1: dự án 30 giờ, dự phòng 20% ra 6.900.000 đ và 8.280.000 đ', async () => {
    await setup();
    await journey();
    await type('gia-cong-projectHours', '30');
    await type('gia-cong-contingency', '20');
    expect(text('gia-cong-project-base')).toHaveTextContent('Dự án 30 giờ', { exact: false });
    expect(text('gia-cong-project-base-value')).toHaveTextContent('6.900.000 đ');
    expect(text('gia-cong-project-price')).toHaveTextContent('Có dự phòng 20%', { exact: false });
    expect(text('gia-cong-project-price-value')).toHaveTextContent('8.280.000 đ');
  });

  it.each([
    ['giờ mỗi ngày', 'gia-cong-billableHoursPerDay'],
    ['số ngày làm', 'gia-cong-workDays'],
  ])('AC2: %s bằng 0 thì yêu cầu nhập lại, không hiện giá', async (_, field) => {
    await setup();
    await journey();
    await type('gia-cong-projectHours', '30');
    await type(field, '0');
    expect(text('gia-cong-hours-error')).toHaveTextContent('Giờ tính tiền đang bằng 0. Nhập lại số ngày làm và số giờ tính tiền mỗi ngày.');
    expect(text('gia-cong-need-inputs')).toHaveTextContent('Giờ tính tiền đang bằng 0', { exact: false });
    expect(screen.queryByTestId('gia-cong-hourly')).toBeNull();
    expect(screen.queryByTestId('gia-cong-to-quote')).toBeNull();
    await type(field, '4');
    expect(screen.queryByTestId('gia-cong-hours-error')).toBeNull();
    expect(text('gia-cong-hourly')).toBeOnTheScreen();
  });

  it('AC3: giá dự án làm tròn đến 10.000 đ, hiện cả số trước khi làm tròn', async () => {
    await setup();
    await journey();
    await type('gia-cong-projectHours', '33');
    await type('gia-cong-contingency', '15');
    expect(text('gia-cong-project-base-value')).toHaveTextContent('7.590.000 đ');
    expect(text('gia-cong-project-price-value')).toHaveTextContent('8.730.000 đ');
    expect(text('gia-cong-project-price-note')).toHaveTextContent('Chưa làm tròn 8.728.500 đ');
  });
});

describe('Giá công freelancer: đưa vào Báo giá (AC 4)', () => {
  it('mở Báo giá với đúng một hạng mục: tên dự án và giá dự án đã tính', async () => {
    await setup();
    await journey();
    await type('gia-cong-projectName', 'Thiết kế logo quán cà phê');
    await type('gia-cong-projectHours', '30');
    await type('gia-cong-contingency', '20');
    await userEvent.press(screen.getByTestId('gia-cong-to-quote'));
    expect(mockPush).toHaveBeenCalledTimes(1);
    const call = mockPush.mock.calls[0]?.[0] as { pathname: string; params: Record<string, string> };
    expect(call.pathname).toBe('/module/[id]');
    expect(call.params.id).toBe('bao-gia');
    expect(fromQuoteLineParams(call.params)).toEqual({ name: 'Thiết kế logo quán cà phê', unit: 'dự án', unitPrice: 8280000 });
  });

  it('chưa đặt tên dự án thì hạng mục mang tên "Dự án 30 giờ"', async () => {
    await setup();
    await journey();
    await type('gia-cong-projectHours', '30');
    await userEvent.press(screen.getByTestId('gia-cong-to-quote'));
    const call = mockPush.mock.calls[0]?.[0] as { params: Record<string, string> };
    expect(fromQuoteLineParams(call.params)).toEqual({ name: 'Dự án 30 giờ', unit: 'dự án', unitPrice: 6900000 });
  });
});

describe('Giá công freelancer: lưu', () => {
  it('lưu bản ghi chỉ có số đã nhập và tên dự án, mở lại ra đúng số', async () => {
    const services = await setup();
    await journey();
    await type('gia-cong-projectName', 'Logo');
    await type('gia-cong-projectHours', '30');
    await type('gia-cong-contingency', '20');
    await userEvent.press(screen.getByTestId('gia-cong-save'));
    await userEvent.press(screen.getAllByRole('button', { name: 'Lưu' }).at(-1)!);
    const [saved] = services.services.records.list();
    expect(saved?.moduleId).toBe('gia-cong');
    expect(saved?.name).toBe('Logo');
    expect(saved?.inputs).toEqual({ targetIncome: 20000000, fixedCosts: 3000000, workDays: 20, billableHoursPerDay: 5, projectHours: 30, contingency: 0.2, projectName: 'Logo' });
    expect(saved?.headline).toEqual({ value: 230000, kind: 'amount' });
  });

  it('mở lại bản ghi đã lưu', async () => {
    const draft = draftOf('Logo', { texts: { ...EMPTY_TEXTS, targetIncome: '20.000.000', fixedCosts: '3.000.000', workDays: '20', billableHoursPerDay: '5', projectHours: '30', contingency: '20' }, projectName: 'Logo' });
    await setup({ records: [{ id: 'g1', createdAt: 1, savedAt: 1, ...draft }], recordId: 'g1' });
    expect(text('gia-cong-hourly')).toHaveTextContent('230.000 đ');
    expect(text('gia-cong-project-price-value')).toHaveTextContent('8.280.000 đ');
    expect(text('gia-cong-projectName').props.value).toBe('Logo');
    expect(text('gia-cong-save')).toHaveTextContent('Đã lưu');
  });
});
