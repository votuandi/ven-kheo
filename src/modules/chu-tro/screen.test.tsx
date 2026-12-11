import { act, fireEvent, render, screen, userEvent, waitFor, within } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Alert, type AlertButton } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { fromDocumentParams } from '@/core/document';
import { createMemoryEntitlements } from '@/core/entitlements';
import type { PreferenceValue } from '@/core/preferences';
import { createMemoryReminders } from '@/core/reminders';
import { makeServices } from '@/test/services';

import { readMonths, readSetup } from './ledger';
import { MONTHS_KEY, REMINDER_ID, SETUP_KEY, type Room, type Setup } from './schema';
import { ChuTroScreen } from './screen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
beforeEach(() => mockPush.mockClear());

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };
const NOV_11 = new Date(2026, 10, 11, 9).getTime();

const room = (id: string, name: string, rent = 2500000, people = 2, electric = 1100): Room => ({ id, name, tenant: '', rent, people, start: { electric, water: 0 } });
const SETUP: Setup = {
  electricRate: 3800,
  waterMode: 'person',
  waterRate: 100000,
  fixedFees: [{ id: 'f', name: 'Rác và internet', amount: 150000 }],
  rooms: [{ ...room('r101', '101'), tenant: 'Anh Nam' }, room('r102', '102', 2000000, 1, 500)],
  reminder: null,
};
/** Tháng 10 đã chốt phòng 101 ở 1.250. */
const OCTOBER = { '2026-10': { r101: { reading: { electric: 1250, water: null }, restart: { electric: null, water: null }, skipped: false, sentAt: null, paidAt: 1 } } };

type Options = { setup?: Setup; months?: PreferenceValue; paid?: boolean; notificationsAllowed?: boolean };

async function open({ setup, months, paid = false, notificationsAllowed = true }: Options = {}) {
  const reminders = createMemoryReminders(notificationsAllowed);
  const built = makeServices({ entitlements: createMemoryEntitlements(paid ? ['all'] : []), reminders, now: () => NOV_11 });
  const { preferences } = built.services;
  if (setup) preferences.set(SETUP_KEY, setup);
  if (months) preferences.set(MONTHS_KEY, months);
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={metrics}>
      <built.wrapper>{children}</built.wrapper>
    </SafeAreaProvider>
  );
  await render(<ChuTroScreen />, { wrapper: Wrapper });
  const savedSetup = () => readSetup(preferences.get(SETUP_KEY));
  const savedMonths = () => readMonths(preferences.get(MONTHS_KEY));
  return { ...built, reminders, savedSetup, savedMonths };
}

const byId = (testID: string) => screen.getByTestId(testID);

describe('Chủ trọ: thiết lập', () => {
  it('chưa có phòng thì vào thiết lập; thêm giá điện nước, khoản cố định, phòng rồi mở tháng hiện tại', async () => {
    const { savedSetup } = await open();
    expect(byId('chu-tro-setup')).toBeOnTheScreen();
    expect(byId('chu-tro-setup-done')).toBeDisabled();

    await fireEvent.changeText(byId('chu-tro-electric-rate'), '3800');
    await fireEvent.changeText(byId('chu-tro-water-rate'), '100000');
    await userEvent.press(byId('chu-tro-add-fee'));
    await fireEvent.changeText(byId('chu-tro-fee-name'), 'Rác và internet');
    await fireEvent.changeText(byId('chu-tro-fee-amount'), '150000');
    await userEvent.press(byId('chu-tro-fee-save'));

    await userEvent.press(byId('chu-tro-add-room'));
    await fireEvent.changeText(byId('chu-tro-room-name'), '101');
    await fireEvent.changeText(byId('chu-tro-room-rent'), '2500000');
    await fireEvent.changeText(byId('chu-tro-room-people'), '2');
    await fireEvent.changeText(byId('chu-tro-room-electric'), '1250');
    await userEvent.press(byId('chu-tro-room-save'));

    expect(savedSetup()).toMatchObject({
      electricRate: 3800,
      waterMode: 'person',
      waterRate: 100000,
      fixedFees: [{ name: 'Rác và internet', amount: 150000 }],
      rooms: [{ name: '101', rent: 2500000, people: 2, start: { electric: 1250, water: 0 } }],
    });
    await userEvent.press(byId('chu-tro-setup-done'));
    expect(byId('chu-tro-month-title')).toHaveTextContent('Tháng 11/2026');
    expect(byId('chu-tro-electric-old')).toHaveTextContent('1.250');
  });

  it('xóa phòng hỏi lại; xác nhận thì xóa cả số liệu các tháng của phòng', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const { savedSetup, savedMonths } = await open({ setup: SETUP, months: OCTOBER });
    await userEvent.press(byId('chu-tro-open-setup'));
    await userEvent.press(byId('chu-tro-room-r101'));
    await userEvent.press(byId('chu-tro-room-remove'));
    expect(alert).toHaveBeenCalledWith('Xóa phòng 101?', expect.stringMatching(/không hoàn tác/), expect.any(Array));
    expect(savedSetup().rooms).toHaveLength(2);
    const buttons = (alert.mock.calls.at(-1)?.[2] ?? []) as AlertButton[];
    await act(() => buttons.find((button) => button.style === 'destructive')?.onPress?.());
    expect(savedSetup().rooms.map((item) => item.id)).toEqual(['r102']);
    expect(savedMonths()).toEqual({});
    alert.mockRestore();
  });

  it('nước theo khối thì hỏi chỉ số nước và giá mỗi khối', async () => {
    await open({ setup: SETUP });
    await userEvent.press(byId('chu-tro-open-setup'));
    await userEvent.press(within(byId('chu-tro-water-mode')).getByRole('tab', { name: 'Theo khối' }));
    expect(screen.getByText('Giá nước mỗi khối')).toBeOnTheScreen();
    await userEvent.press(byId('chu-tro-setup-done'));
    expect(byId('chu-tro-water-new')).toBeOnTheScreen();
  });

  it('AC7: bản miễn phí quản lý tối đa 3 phòng; phòng thứ 4 mở màn Mua gói', async () => {
    const three = { ...SETUP, rooms: [room('a', '101'), room('b', '102'), room('c', '103')] };
    await open({ setup: three });
    await userEvent.press(byId('chu-tro-open-setup'));
    expect(byId('chu-tro-quota')).toHaveTextContent('Bản miễn phí quản lý tối đa 3 phòng.');
    await userEvent.press(byId('chu-tro-add-room'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/purchase', params: { source: 'record-limit', module: 'chu-tro' } });
    expect(screen.queryByTestId('chu-tro-room-name')).toBeNull();
  });

  it('AC7: có gói thì thêm phòng thứ 4', async () => {
    const three = { ...SETUP, rooms: [room('a', '101'), room('b', '102'), room('c', '103')] };
    const { savedSetup } = await open({ setup: three, paid: true });
    await userEvent.press(byId('chu-tro-open-setup'));
    expect(screen.queryByTestId('chu-tro-quota')).toBeNull();
    await userEvent.press(byId('chu-tro-add-room'));
    await fireEvent.changeText(byId('chu-tro-room-name'), '104');
    await userEvent.press(byId('chu-tro-room-save'));
    expect(savedSetup().rooms.map((item) => item.name)).toEqual(['101', '102', '103', '104']);
  });

  it('AC6: bật nhắc chốt số giao lịch hàng tháng cho hệ điều hành; đổi ngày thì thay lịch; tắt thì hủy', async () => {
    const { reminders, savedSetup } = await open({ setup: SETUP });
    await userEvent.press(byId('chu-tro-open-setup'));
    await fireEvent(byId('chu-tro-reminder'), 'valueChange', true);
    await waitFor(() => expect(reminders.scheduled.get(REMINDER_ID)).toMatchObject({ day: 1, hour: 8, minute: 0, title: 'Đến ngày chốt số điện nước' }));
    await fireEvent.changeText(byId('chu-tro-reminder-day'), '5');
    await waitFor(() => expect(reminders.scheduled.get(REMINDER_ID)?.day).toBe(5));
    expect(savedSetup().reminder).toEqual({ day: 5, hour: 8 });
    expect(byId('chu-tro-reminder-on')).toHaveTextContent('Sẽ nhắc ngày 5 hằng tháng.');
    // Ngày không có ở mọi tháng thì giữ lịch cũ.
    await fireEvent.changeText(byId('chu-tro-reminder-day'), '31');
    expect(reminders.scheduled.get(REMINDER_ID)?.day).toBe(5);

    await fireEvent(byId('chu-tro-reminder'), 'valueChange', false);
    await waitFor(() => expect(reminders.scheduled.has(REMINDER_ID)).toBe(false));
    expect(savedSetup().reminder).toBeNull();
  });

  it('AC6: chưa cho phép thông báo thì không bật nhắc và nói cách bật', async () => {
    const { savedSetup } = await open({ setup: SETUP, notificationsAllowed: false });
    await userEvent.press(byId('chu-tro-open-setup'));
    await fireEvent(byId('chu-tro-reminder'), 'valueChange', true);
    expect(await screen.findByTestId('chu-tro-reminder-denied')).toHaveTextContent(/Mở Cài đặt của máy/);
    expect(savedSetup().reminder).toBeNull();
  });
});

describe('Chủ trọ: tháng', () => {
  it('AC1: phòng 101 từ 1.250 lên 1.338 ra phiếu 3.184.400 đ; gửi phiếu PDF và đánh dấu đã thu', async () => {
    const { savedMonths } = await open({ setup: SETUP, months: OCTOBER });
    expect(byId('chu-tro-month-title')).toHaveTextContent('Tháng 11/2026');
    expect(byId('chu-tro-tile-r101-status')).toHaveTextContent('Chưa nhập');
    expect(byId('chu-tro-electric-old')).toHaveTextContent('1.250');
    expect(byId('chu-tro-result-message')).toHaveTextContent('Nhập chỉ số tháng này để ra phiếu.');

    await fireEvent.changeText(byId('chu-tro-electric-new'), '1338');
    expect(byId('chu-tro-electric-new')).toHaveDisplayValue('1.338');
    expect(byId('chu-tro-electric-used')).toHaveTextContent('88 kWh');
    expect(byId('chu-tro-bill-rent')).toHaveTextContent('2.500.000 đ');
    expect(byId('chu-tro-bill-electric')).toHaveTextContent('334.400 đ');
    expect(screen.getByText('88 kWh × 3.800 đ')).toBeOnTheScreen();
    expect(byId('chu-tro-bill-water')).toHaveTextContent('200.000 đ');
    expect(screen.getByText('2 người × 100.000 đ')).toBeOnTheScreen();
    expect(byId('chu-tro-bill-fee-f')).toHaveTextContent('150.000 đ');
    expect(byId('chu-tro-result-value')).toHaveTextContent('3.184.400 đ');
    expect(byId('chu-tro-tile-r101-status')).toHaveTextContent('Đã nhập');

    await userEvent.press(byId('chu-tro-send'));
    const push = mockPush.mock.calls.at(-1)?.[0] as { pathname: string; params: Record<string, string> };
    expect(push.pathname).toBe('/document');
    const doc = fromDocumentParams(push.params);
    expect(doc).toMatchObject({ kind: 'rent', customer: 'Anh Nam', number: '101-112026' });
    expect(doc?.lines.reduce((sum, line) => sum + line.amount, 0)).toBe(3184400);
    expect(byId('chu-tro-tile-r101-status')).toHaveTextContent('Đã gửi');

    await userEvent.press(byId('chu-tro-paid'));
    expect(byId('chu-tro-tile-r101-status')).toHaveTextContent('Đã thu');
    expect(byId('chu-tro-result-note')).toHaveTextContent('Đã thu ngày 11/11/2026');
    expect(savedMonths()['2026-11']?.r101).toMatchObject({ reading: { electric: 1338 }, sentAt: NOV_11, paidAt: NOV_11 });
  });

  it('AC5: phiếu đã gửi giữ giá cũ khi sửa giá điện trong thiết lập', async () => {
    await open({ setup: SETUP, months: OCTOBER });
    await fireEvent.changeText(byId('chu-tro-electric-new'), '1338');
    await userEvent.press(byId('chu-tro-send'));
    await userEvent.press(byId('chu-tro-open-setup'));
    await fireEvent.changeText(byId('chu-tro-electric-rate'), '4000');
    await userEvent.press(byId('chu-tro-setup-done'));
    expect(byId('chu-tro-result-value')).toHaveTextContent('3.184.400 đ');
    expect(screen.getByText('88 kWh × 3.800 đ')).toBeOnTheScreen();
    await userEvent.press(byId('chu-tro-tile-r102'));
    await fireEvent.changeText(byId('chu-tro-electric-new'), '600');
    expect(screen.getByText('100 kWh × 4.000 đ')).toBeOnTheScreen();
  });

  it('AC2: chỉ số mới nhỏ hơn chỉ số cũ thì báo lỗi và hỏi có phải thay công tơ', async () => {
    const { savedMonths } = await open({ setup: SETUP, months: OCTOBER });
    await fireEvent.changeText(byId('chu-tro-electric-new'), '30');
    expect(byId('chu-tro-electric-error')).toHaveTextContent(/^Chỉ số điện mới nhỏ hơn tháng trước \(1\.250\)\. Có phải đã thay công tơ\?/);
    expect(byId('chu-tro-result-message')).toHaveTextContent('Sửa chỉ số để ra phiếu.');
    expect(byId('chu-tro-tile-r101-status')).toHaveTextContent('Xem lại số');

    await userEvent.press(byId('chu-tro-electric-replaced'));
    expect(screen.queryByTestId('chu-tro-electric-error')).toBeNull();
    expect(byId('chu-tro-electric-restart')).toBeOnTheScreen();
    expect(byId('chu-tro-electric-used')).toHaveTextContent('30 kWh');
    expect(byId('chu-tro-result-value')).toHaveTextContent('2.964.000 đ'); // 2.500.000 + 114.000 + 200.000 + 150.000
    expect(savedMonths()['2026-11']?.r101?.restart.electric).toBe(0);

    // Không phải thay công tơ: bỏ, nhập lại.
    await userEvent.press(byId('chu-tro-electric-undo-restart'));
    expect(byId('chu-tro-electric-error')).toBeOnTheScreen();
    await userEvent.press(byId('chu-tro-electric-retype'));
    expect(byId('chu-tro-electric-new')).toHaveDisplayValue('');
    expect(screen.queryByTestId('chu-tro-electric-error')).toBeNull();
  });

  it('AC3: chỉ số mới tháng này thành chỉ số cũ tháng sau', async () => {
    await open({ setup: SETUP, months: OCTOBER });
    await fireEvent.changeText(byId('chu-tro-electric-new'), '1338');
    await userEvent.press(byId('chu-tro-next-month'));
    expect(byId('chu-tro-month-title')).toHaveTextContent('Tháng 12/2026');
    expect(byId('chu-tro-electric-old')).toHaveTextContent('1.338');
    expect(byId('chu-tro-electric-new')).toHaveDisplayValue('');
    await userEvent.press(byId('chu-tro-prev-month'));
    expect(byId('chu-tro-electric-new')).toHaveDisplayValue('1.338');
  });

  it('AC4: phòng trống tháng này được bỏ qua, chỉ số giữ nguyên sang tháng sau', async () => {
    const { savedMonths } = await open({ setup: SETUP, months: OCTOBER });
    await fireEvent(byId('chu-tro-skip'), 'valueChange', true);
    expect(byId('chu-tro-tile-r101-status')).toHaveTextContent('Phòng trống');
    expect(byId('chu-tro-result-message')).toHaveTextContent('Phòng 101 để trống tháng này, không lập phiếu.');
    expect(savedMonths()['2026-11']?.r101?.skipped).toBe(true);
    await userEvent.press(byId('chu-tro-next-month'));
    expect(byId('chu-tro-electric-old')).toHaveTextContent('1.250');
  });

  it('AC5: tổng tháng hiện số phòng đã thu, chưa thu và tổng tiền hai nhóm', async () => {
    const months = {
      '2026-11': {
        r101: { reading: { electric: 1188, water: null }, paidAt: 5 }, // 88 kWh: 3.184.400 đ, đã thu
        r102: { reading: { electric: 600, water: null } }, // 100 kWh: 2.630.000 đ, chưa thu
      },
    };
    const three = { ...SETUP, rooms: [...SETUP.rooms, room('r103', '103')] };
    await open({ setup: three, months });
    expect(byId('chu-tro-collected')).toHaveTextContent('Đã thu 1 · còn 2');
    await userEvent.press(byId('chu-tro-tile-summary'));
    expect(byId('chu-tro-summary-paid-count')).toHaveTextContent('1 phòng');
    expect(byId('chu-tro-summary-paid-total')).toHaveTextContent('3.184.400 đ');
    expect(byId('chu-tro-summary-unpaid-count')).toHaveTextContent('2 phòng');
    expect(byId('chu-tro-summary-unpaid-total')).toHaveTextContent('2.630.000 đ');
    expect(byId('chu-tro-summary-not-entered')).toHaveTextContent('1 phòng chưa nhập chỉ số, chưa tính vào tổng.');
    await userEvent.press(byId('chu-tro-summary-room-r102'));
    expect(byId('chu-tro-result-value')).toHaveTextContent('2.630.000 đ');
  });
});
