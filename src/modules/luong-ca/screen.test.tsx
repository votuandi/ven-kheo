import { fireEvent, render, screen, userEvent, within } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { bundledShiftPayFactors } from '@/core/fee-table';
import type { PreferenceValue } from '@/core/preferences';
import { fromShareParams } from '@/core/share';
import { makeServices } from '@/test/services';

import { readMonths, readTerms, shiftMonth, weekdayOf } from './ledger';
import { MONTHS_KEY, TERMS_KEY, type DayEntry, type TermsEntry } from './schema';
import { LuongCaScreen } from './screen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
beforeEach(() => mockPush.mockClear());

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };
const DEC_11 = new Date(2026, 11, 11, 20).getTime();
const { sample: _sample, ...FACTORS } = bundledShiftPayFactors;

const TERMS: TermsEntry = { from: '2026-10', mode: 'monthly', salary: 7800000, standardDays: 26, hoursPerDay: 8, allowance: 500000, factors: FACTORS };

const day = (overtime = 0): DayEntry => ({ shift: 'day', kind: 'normal', overtime });

/** Tháng 12/2026 theo user journey: 26 ngày công, 5 ca đêm, 10 giờ tăng ca, làm Chủ nhật 20/12. */
function decemberDays(): Record<string, DayEntry> {
  const days: Record<string, DayEntry> = {};
  for (let d = 1; d <= 31; d += 1) {
    const sunday = weekdayOf('2026-12', d) === 6;
    if (d === 20) days[d] = { shift: 'day', kind: 'rest', overtime: 0 };
    else if (sunday || d === 28) days[d] = { shift: 'off', kind: sunday ? 'rest' : 'normal', overtime: 0 };
    else if (d >= 7 && d <= 11) days[d] = { shift: 'night', kind: 'normal', overtime: 0 };
    else days[d] = day([1, 3, 15, 17, 22].includes(d) ? 2 : 0);
  }
  return days;
}

type Options = { terms?: TermsEntry[]; months?: PreferenceValue };

async function open({ terms, months }: Options = {}) {
  const built = makeServices({ now: () => DEC_11 });
  const { preferences } = built.services;
  if (terms) preferences.set(TERMS_KEY, terms);
  if (months) preferences.set(MONTHS_KEY, months);
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={metrics}>
      <built.wrapper>{children}</built.wrapper>
    </SafeAreaProvider>
  );
  await render(<LuongCaScreen />, { wrapper: Wrapper });
  return {
    ...built,
    savedTerms: () => readTerms(preferences.get(TERMS_KEY), FACTORS),
    savedMonths: () => readMonths(preferences.get(MONTHS_KEY)),
  };
}

const byId = (testID: string) => screen.getByTestId(testID);
const pickTab = (testID: string, name: string) => userEvent.press(within(byId(testID)).getByRole('tab', { name }));

describe('Lương ca: thiết lập', () => {
  it('lần đầu vào thiết lập; AC 1: lương 7.800.000 đ cho 26 ngày công, 8 giờ mỗi ca là 37.500 đ mỗi giờ', async () => {
    const { savedTerms } = await open();
    expect(byId('luong-ca-terms')).toBeOnTheScreen();
    expect(byId('luong-ca-terms-save')).toBeDisabled();
    // Hệ số điền sẵn từ tệp cấu hình.
    expect(byId('luong-ca-factor-overtimeWeekday')).toHaveDisplayValue('150');
    expect(byId('luong-ca-factor-nightExtra')).toHaveDisplayValue('30');

    await fireEvent.changeText(byId('luong-ca-salary'), '7800000');
    await fireEvent.changeText(byId('luong-ca-allowance'), '500000');
    expect(byId('luong-ca-hourly-preview')).toHaveTextContent('Lương giờ 37.500 đ');
    await userEvent.press(byId('luong-ca-terms-save'));

    expect(savedTerms()).toEqual([{ ...TERMS, from: '2026-12' }]);
    expect(byId('luong-ca-rate')).toHaveTextContent('Lương ca · 37.500 đ mỗi giờ');
    expect(byId('luong-ca-month-title')).toHaveTextContent('Tháng 12/2026');
    expect(byId('luong-ca-result-message')).toHaveTextContent('Chấm ca để xem lương dự kiến tháng này.');
  });
});

describe('Lương ca: lịch tháng', () => {
  it('AC 2: 10 giờ tăng ca, 40 giờ ca đêm, 8 giờ làm ngày nghỉ, phụ cấp 500.000 đ thì tổng là 9.912.500 đ', async () => {
    await open({ terms: [TERMS], months: { '2026-12': { days: decemberDays() } } });
    expect(byId('luong-ca-result-value')).toHaveTextContent('9.912.500 đ');
    expect(byId('luong-ca-line-base')).toHaveTextContent('7.800.000 đ');
    expect(byId('luong-ca-line-overtimeWeekday')).toHaveTextContent('562.500 đ');
    expect(byId('luong-ca-line-night')).toHaveTextContent('450.000 đ');
    expect(byId('luong-ca-line-overtimeRestDay')).toHaveTextContent('600.000 đ');
    expect(byId('luong-ca-line-allowance')).toHaveTextContent('500.000 đ');
    expect(screen.getByText('Tăng ca ngày thường · 10 giờ × 150%')).toBeOnTheScreen();
    expect(screen.getByText('Ca đêm · 40 giờ × 30%')).toBeOnTheScreen();
    expect(screen.getByText('Làm ngày nghỉ · 8 giờ × 200%')).toBeOnTheScreen();
  });

  it('chạm một ngày để chấm ca và giờ tăng ca; lưu ngay vào sổ', async () => {
    const { savedMonths } = await open({ terms: [TERMS] });
    expect(byId('luong-ca-day-2')).toHaveAccessibleName('Ngày 2, chưa chấm');

    await userEvent.press(byId('luong-ca-day-2'));
    expect(screen.getByText('Thứ Tư, 2/12')).toBeOnTheScreen();
    await pickTab('luong-ca-shift', 'Ca đêm');
    await fireEvent.changeText(byId('luong-ca-overtime'), '1,5');
    await userEvent.press(byId('luong-ca-day-save'));

    expect(savedMonths()['2026-12']?.days['2']).toEqual({ shift: 'night', kind: 'normal', overtime: 1.5 });
    expect(byId('luong-ca-day-2')).toHaveAccessibleName('Ngày 2, ca đêm, tăng ca 1,5 giờ');
    expect(byId('luong-ca-day-2-overtime')).toBeOnTheScreen();
    // 300.000 + 8 × 37.500 × 30% + 1,5 × 37.500 × 150% + phụ cấp 500.000
    expect(byId('luong-ca-result-value')).toHaveTextContent('974.375 đ');
  });

  it('Chủ nhật gợi ý là ngày nghỉ; bỏ chấm thì ngày trở lại chưa chấm', async () => {
    const { savedMonths } = await open({ terms: [TERMS] });
    await userEvent.press(byId('luong-ca-day-6'));
    await userEvent.press(byId('luong-ca-day-save'));
    expect(savedMonths()['2026-12']?.days['6']).toEqual({ shift: 'day', kind: 'rest', overtime: 0 });
    expect(byId('luong-ca-day-6')).toHaveAccessibleName('Ngày 6, ca ngày, làm ngày nghỉ');

    await userEvent.press(byId('luong-ca-day-6'));
    await userEvent.press(byId('luong-ca-day-clear'));
    expect(savedMonths()['2026-12']?.days).toEqual({});
    expect(byId('luong-ca-day-6')).toHaveAccessibleName('Ngày 6, chưa chấm');
  });

  it('AC 3: ngày chưa chấm tính là không làm và hiện khác ngày nghỉ đã chấm', async () => {
    await open({ terms: [TERMS], months: { '2026-12': { days: { '1': day(), '2': { shift: 'off', kind: 'normal', overtime: 0 } } } } });
    expect(byId('luong-ca-day-2')).toHaveAccessibleName('Ngày 2, nghỉ');
    expect(byId('luong-ca-day-3')).toHaveAccessibleName('Ngày 3, chưa chấm');
    expect(byId('luong-ca-day-3')).toHaveStyle({ borderStyle: 'dashed' });
    expect(byId('luong-ca-day-2')).not.toHaveStyle({ borderStyle: 'dashed' });
    // Chỉ ngày 1 có công: 7.800.000 / 26 = 300.000 đ, cộng phụ cấp.
    expect(byId('luong-ca-line-base')).toHaveTextContent('300.000 đ');
    expect(screen.getByText('Lương cơ bản · 1 ngày công')).toBeOnTheScreen();
    expect(byId('luong-ca-result-value')).toHaveTextContent('800.000 đ');
  });

  it('AC 4: sửa hệ số ở tháng đang xem không đổi tháng trước', async () => {
    const days = { '2': day(10) };
    const { savedTerms } = await open({ terms: [TERMS], months: { '2026-11': { days }, '2026-12': { days } } });
    expect(byId('luong-ca-line-overtimeWeekday')).toHaveTextContent('562.500 đ');

    await userEvent.press(byId('luong-ca-open-terms'));
    expect(byId('luong-ca-terms-applies')).toHaveTextContent('Áp dụng từ tháng 12/2026 trở đi. Các tháng trước giữ nguyên.');
    await fireEvent.changeText(byId('luong-ca-factor-overtimeWeekday'), '200');
    expect(screen.getByText('Mặc định 150%')).toBeOnTheScreen();
    await userEvent.press(byId('luong-ca-terms-save'));

    expect(byId('luong-ca-line-overtimeWeekday')).toHaveTextContent('750.000 đ');
    expect(savedTerms().map((entry) => [entry.from, entry.factors.overtimeWeekday])).toEqual([
      ['2026-10', 1.5],
      ['2026-12', 2],
    ]);

    await userEvent.press(byId('luong-ca-prev-month'));
    expect(byId('luong-ca-month-title')).toHaveTextContent('Tháng 11/2026');
    expect(byId('luong-ca-line-overtimeWeekday')).toHaveTextContent('562.500 đ');
  });

  it('AC 6: dữ liệu chấm ca 12 tháng gần nhất còn nguyên và xem lại được', async () => {
    const months: Record<string, { days: Record<string, DayEntry> }> = {};
    for (let i = 0; i < 12; i += 1) months[shiftMonth('2026-12', -i)] = { days: { '2': day(i) } };
    await open({ terms: [{ ...TERMS, from: '2025-01' }], months });
    for (let i = 0; i < 11; i += 1) await userEvent.press(byId('luong-ca-prev-month'));
    expect(byId('luong-ca-month-title')).toHaveTextContent('Tháng 01/2026');
    expect(byId('luong-ca-day-2')).toHaveAccessibleName('Ngày 2, ca ngày, tăng ca 11 giờ');
    expect(byId('luong-ca-result')).toHaveTextContent(/Lương dự kiến tháng 01\/2026/);
  });

  it('chia sẻ mở màn ảnh với tổng và từng dòng như trên màn', async () => {
    await open({ terms: [TERMS], months: { '2026-12': { days: decemberDays() } } });
    await userEvent.press(byId('luong-ca-share'));
    const call = mockPush.mock.calls[0]?.[0] as { pathname: string; params: Record<string, string> };
    expect(call.pathname).toBe('/share');
    const content = fromShareParams(call.params);
    expect(content).toMatchObject({ moduleId: 'luong-ca', context: 'Tháng 12/2026', headline: { value: '9.912.500 đ' } });
    expect(content?.lines.map((line) => line.value)).toEqual(['7.800.000 đ', '562.500 đ', '450.000 đ', '600.000 đ', '500.000 đ']);
  });
});

describe('Lương ca: so với phiếu lương (AC 5)', () => {
  it('nhập phiếu thiếu dòng làm ngày nghỉ thì app chỉ ra dòng đó và tổng thiếu 600.000 đ', async () => {
    const { savedMonths } = await open({ terms: [TERMS], months: { '2026-12': { days: decemberDays() } } });
    await userEvent.press(byId('luong-ca-compare'));
    expect(byId('luong-ca-slip-need')).toBeOnTheScreen();

    await fireEvent.changeText(byId('luong-ca-slip-base'), '7800000');
    await fireEvent.changeText(byId('luong-ca-slip-overtimeWeekday'), '562500');
    await fireEvent.changeText(byId('luong-ca-slip-night'), '450000');
    await fireEvent.changeText(byId('luong-ca-slip-allowance'), '500000');

    expect(byId('luong-ca-slip-diff-overtimeRestDay-diff')).toHaveTextContent('Thiếu 600.000 đ');
    expect(screen.queryByTestId('luong-ca-slip-diff-base')).toBeNull();
    expect(byId('luong-ca-slip-diff-total-diff')).toHaveTextContent('Thiếu 600.000 đ');
    expect(byId('luong-ca-slip-diff-total')).toHaveTextContent(/Phiếu 9\.312\.500 đ · App tính 9\.912\.500 đ/);
    expect(savedMonths()['2026-12']?.slip).toMatchObject({ base: 7800000, overtimeRestDay: null });

    await fireEvent.changeText(byId('luong-ca-slip-overtimeRestDay'), '600000');
    expect(byId('luong-ca-slip-diff-total-diff')).toHaveTextContent('Khớp');
    expect(byId('luong-ca-slip-match')).toBeOnTheScreen();

    await userEvent.press(byId('luong-ca-slip-done'));
    expect(byId('luong-ca-calendar')).toBeOnTheScreen();
  });

  it('phiếu trả dư thì hiện dư kèm số tiền', async () => {
    await open({ terms: [TERMS], months: { '2026-12': { days: { '1': day() } } } });
    await userEvent.press(byId('luong-ca-compare'));
    await fireEvent.changeText(byId('luong-ca-slip-allowance'), '700000');
    expect(byId('luong-ca-slip-diff-allowance-diff')).toHaveTextContent('Dư 200.000 đ');
  });
});
