import { act, fireEvent, render, screen, userEvent, within } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Alert, Share, type AlertButton } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { documentTotal, fromDocumentParams } from '@/core/document';
import { createMemoryEntitlements } from '@/core/entitlements';
import { createMemoryReminders } from '@/core/reminders';
import { makeServices } from '@/test/services';

import { readBook } from './ledger';
import { BOOK_KEY, UNDO_MS, type Book, type Entry, type Person } from './schema';
import { SoNoScreen } from './screen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };
const NOW = new Date(2026, 11, 11, 9).getTime();
const DEC_1 = new Date(2026, 11, 1, 12).getTime();

const person = (id: string, name: string, direction: Person['direction'] = 'owedToMe'): Person => ({ id, name, direction });
const entry = (id: string, personId: string, kind: Entry['kind'], amount: number, at = DEC_1, note = ''): Entry => ({ id, personId, kind, amount, note, at });

/** Ba khách đang nợ 1.250.000, 430.000 và 1.500.000 đ (AC 2). */
const BOOK: Book = {
  people: [person('lan', 'Chị Lan'), person('ba', 'Cô Ba'), person('tu', 'Anh Tư')],
  entries: [entry('1', 'lan', 'debt', 1000000), entry('2', 'lan', 'debt', 250000, NOW, 'Gạo, dầu ăn'), entry('3', 'ba', 'debt', 630000), entry('4', 'ba', 'payment', 200000), entry('5', 'tu', 'debt', 1500000)],
};

let alert: jest.SpyInstance;
let share: jest.SpyInstance;
beforeEach(() => {
  mockPush.mockClear();
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
});
afterEach(() => {
  alert.mockRestore();
  share.mockRestore();
});

async function open({ book, paid = false }: { book?: Book; paid?: boolean } = {}) {
  const reminders = createMemoryReminders();
  const built = makeServices({ entitlements: createMemoryEntitlements(paid ? ['all'] : []), reminders, now: () => NOW });
  const { preferences } = built.services;
  if (book) preferences.set(BOOK_KEY, book);
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={metrics}>
      <built.wrapper>{children}</built.wrapper>
    </SafeAreaProvider>
  );
  await render(<SoNoScreen />, { wrapper: Wrapper });
  return { ...built, reminders, saved: () => readBook(preferences.get(BOOK_KEY)) };
}

const byId = (testID: string) => screen.getByTestId(testID);
const pressAlert = async (style: AlertButton['style'] | 'confirm') => {
  const buttons = (alert.mock.calls.at(-1)?.[2] ?? []) as AlertButton[];
  const button = style === 'confirm' ? buttons.find((item) => item.style !== 'cancel') : buttons.find((item) => item.style === style);
  await act(() => button?.onPress?.());
};

async function record(kind: 'debt' | 'payment', name: string, amount: string) {
  await userEvent.press(byId(kind === 'debt' ? 'so-no-add-debt' : 'so-no-add-payment'));
  await fireEvent.changeText(byId('so-no-entry-name'), name);
  await fireEvent.changeText(byId('so-no-entry-amount'), amount);
  await userEvent.press(byId('so-no-entry-save'));
}

describe('Sổ nợ', () => {
  it('AC 2: ba người nợ 1.250.000, 430.000 và 1.500.000 đ thì tổng khách nợ 3.180.000 đ, xếp theo số tiền', async () => {
    await open({ book: BOOK });
    expect(byId('so-no-total')).toHaveTextContent('3.180.000 đ');
    expect(byId('so-no-summary')).toHaveTextContent(/3 người/);
    const names = within(byId('so-no-people'))
      .getAllByTestId(/^so-no-person-/)
      .map((row) => row.props.testID);
    expect(names).toEqual(['so-no-person-tu', 'so-no-person-lan', 'so-no-person-ba']);
    expect(byId('so-no-person-lan')).toHaveTextContent(/Hôm nay thêm 250\.000 đ/);
    expect(byId('so-no-today')).toHaveTextContent(/Chị Lan mua chịu.*Gạo, dầu ăn/);
  });

  it('AC 1: ghi nợ cộng vào số dư; ghi trả trừ ra; tên gõ khác hoa thường vẫn là cùng người', async () => {
    const { saved } = await open({ book: BOOK });
    await record('debt', 'chị lan', '250000');
    expect(byId('so-no-balance-lan')).toHaveTextContent('1.500.000 đ');
    await record('payment', 'Chị Lan', '500000');
    expect(byId('so-no-balance-lan')).toHaveTextContent('1.000.000 đ');
    expect(alert).not.toHaveBeenCalled();
    expect(saved().people).toHaveLength(3);
    expect(byId('so-no-total')).toHaveTextContent('2.930.000 đ');
  });

  it('AC 1: trả quá số đang nợ thì hỏi lại; không xác nhận thì không ghi, xác nhận thì số dư âm', async () => {
    const { saved } = await open({ book: BOOK });
    await record('payment', 'Cô Ba', '500000');
    expect(alert).toHaveBeenCalledWith('Trả nhiều hơn số đang nợ?', expect.stringMatching(/430\.000 đ.*500\.000 đ.*70\.000 đ/), expect.any(Array));
    await pressAlert('cancel');
    expect(saved().entries).toHaveLength(5);
    expect(byId('so-no-balance-ba')).toHaveTextContent('430.000 đ');

    await userEvent.press(byId('so-no-entry-save'));
    await pressAlert('confirm');
    expect(saved().entries).toHaveLength(6);
    expect(byId('so-no-balance-ba')).toHaveTextContent('-70.000 đ');
    expect(byId('so-no-person-ba')).toHaveTextContent(/Trả dư 70\.000 đ/);
    expect(byId('so-no-total')).toHaveTextContent('2.750.000 đ');
  });

  it('ghi trả cho người chưa có trong sổ thì báo, không ghi', async () => {
    const { saved } = await open({ book: BOOK });
    await record('payment', 'Chú Bảy', '10000');
    expect(byId('so-no-entry-error')).toHaveTextContent(/Chưa có ai tên này/);
    expect(saved().entries).toHaveLength(5);
  });

  it('hai chiều: tôi nợ người khác tính riêng, không vào tổng khách nợ', async () => {
    const { saved } = await open({ book: BOOK, paid: true });
    await userEvent.press(within(byId('so-no-direction')).getByRole('tab', { name: 'Tôi nợ' }));
    expect(byId('so-no-total')).toHaveTextContent('0 đ');
    await record('debt', 'Mối sỉ', '2000000');
    expect(byId('so-no-total')).toHaveTextContent('2.000.000 đ');
    expect(screen.queryByTestId(/^so-no-remind-/)).toBeNull();
    expect(saved().people.at(-1)).toMatchObject({ name: 'Mối sỉ', direction: 'iOwe' });
    await userEvent.press(within(byId('so-no-direction')).getByRole('tab', { name: 'Khách nợ tôi' }));
    expect(byId('so-no-total')).toHaveTextContent('3.180.000 đ');
  });

  it('AC 3: lời nhắc điền sẵn tên và số dư, chỉ gửi khi bấm Gửi', async () => {
    await open({ book: BOOK });
    await userEvent.press(byId('so-no-remind-lan'));
    const message = byId('so-no-remind-message');
    expect(message.props.value).toMatch(/Chị Lan.*1\.250\.000 đ/);
    expect(share).not.toHaveBeenCalled();

    await fireEvent.changeText(message, `${message.props.value} Hẹn chị cuối tuần.`);
    expect(share).not.toHaveBeenCalled();
    await userEvent.press(byId('so-no-remind-send'));
    expect(share).toHaveBeenCalledTimes(1);
    expect(share.mock.calls[0][0].message).toMatch(/Chị Lan.*1\.250\.000 đ.*Hẹn chị cuối tuần\.$/);
  });

  it('AC 3: gửi kèm mã chuyển khoản mở giấy nhắc nợ có tổng đúng bằng số dư', async () => {
    await open({ book: BOOK });
    await userEvent.press(byId('so-no-remind-ba'));
    await userEvent.press(byId('so-no-remind-send-qr'));
    expect(share).not.toHaveBeenCalled();
    const call = mockPush.mock.calls.at(-1)?.[0] as { pathname: string; params: Record<string, string> };
    expect(call.pathname).toBe('/document');
    const doc = fromDocumentParams(call.params);
    expect(doc).toMatchObject({ kind: 'debt', customer: 'Cô Ba' });
    expect(doc && documentTotal(doc)).toBe(430000);
  });

  it('AC 4: xóa một dòng ghi nợ có Hoàn tác trong 5 giây', async () => {
    jest.useFakeTimers();
    try {
      const { saved } = await open({ book: BOOK });
      await fireEvent.press(byId('so-no-person-lan'));
      expect(byId('so-no-detail-balance')).toHaveTextContent('1.250.000 đ');
      await fireEvent.press(byId('so-no-delete-2'));
      expect(byId('so-no-detail-balance')).toHaveTextContent('1.000.000 đ');
      expect(byId('so-no-undo')).toHaveTextContent(/Đã xóa dòng 250\.000 đ/);
      await act(() => jest.advanceTimersByTime(UNDO_MS - 100));
      await fireEvent.press(byId('so-no-undo-button'));
      expect(saved()).toEqual(BOOK);
      expect(byId('so-no-detail-balance')).toHaveTextContent('1.250.000 đ');
      expect(screen.queryByTestId('so-no-undo')).toBeNull();

      // Không chạm Hoàn tác: sau 5 giây thanh biến mất, dòng mất hẳn.
      await fireEvent.press(byId('so-no-delete-2'));
      await act(() => jest.advanceTimersByTime(UNDO_MS));
      expect(screen.queryByTestId('so-no-undo')).toBeNull();
      expect(saved().entries.map((item) => item.id)).toEqual(['1', '3', '4', '5']);
    } finally {
      jest.useRealTimers();
    }
  });

  it('AC 1: xóa dòng ghi nợ mà thành trả dư thì hỏi lại', async () => {
    const { saved } = await open({ book: BOOK });
    await userEvent.press(byId('so-no-person-ba'));
    await userEvent.press(byId('so-no-delete-3'));
    expect(alert).toHaveBeenCalledWith('Xóa dòng này?', expect.stringMatching(/Cô Ba thành trả dư 200\.000 đ/), expect.any(Array));
    expect(saved().entries).toHaveLength(5);
    await pressAlert('destructive');
    expect(saved().entries).toHaveLength(4);
  });

  it('AC 5: bản miễn phí ghi tối đa 3 người; người thứ tư mở màn Mua gói', async () => {
    const { saved } = await open({ book: BOOK });
    expect(screen.getByText(/Bản miễn phí ghi được 3 người/)).toBeOnTheScreen();
    await record('debt', 'Chị Lan', '10000');
    expect(saved().entries).toHaveLength(6);
    await record('debt', 'Chú Bảy', '10000');
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/purchase', params: { source: 'record-limit', module: 'so-no' } });
    expect(saved().people).toHaveLength(3);
  });

  it('AC 5: có gói thì ghi người thứ tư bình thường', async () => {
    const { saved } = await open({ book: BOOK, paid: true });
    await record('debt', 'Chú Bảy', '10000');
    expect(mockPush).not.toHaveBeenCalled();
    expect(saved().people).toHaveLength(4);
  });

  it('hẹn nhắc đòi nợ và nhắc trả nợ theo ngày giờ cho từng khoản nợ và hủy được lịch nhắc', async () => {
    const { saved, reminders } = await open({ book: BOOK, paid: true });
    // Khách nợ tôi: hẹn nhắc đòi nợ cho khoản nợ id=1 của Chị Lan
    await userEvent.press(byId('so-no-person-lan'));
    await userEvent.press(byId('so-no-schedule-1'));
    await fireEvent.changeText(byId('so-no-schedule-date'), '15/12/2026');
    await fireEvent.changeText(byId('so-no-schedule-time'), '09:30');
    await userEvent.press(byId('so-no-schedule-save'));

    const expectedAt = new Date(2026, 11, 15, 9, 30, 0, 0).getTime();
    expect(saved().entries.find((e) => e.id === '1')?.reminderAt).toBe(expectedAt);
    expect(reminders.scheduledAt.get('so-no:1')).toMatchObject({
      at: expectedAt,
      title: 'Nhắc đòi nợ · Chị Lan',
    });
    expect(byId('so-no-reminder-badge-1')).toHaveTextContent('Nhắc 15/12 · 09:30');

    // Hủy lịch nhắc
    await userEvent.press(byId('so-no-schedule-1'));
    await userEvent.press(byId('so-no-schedule-cancel'));
    expect(saved().entries.find((e) => e.id === '1')?.reminderAt).toBeUndefined();
    expect(reminders.scheduledAt.has('so-no:1')).toBe(false);

    // Chuyển sang "Tôi nợ": ghi nợ mới kèm bật hẹn nhắc trả nợ ngay trong form
    await userEvent.press(byId('so-no-detail-back'));
    await userEvent.press(screen.getByRole('tab', { name: 'Tôi nợ' }));
    await userEvent.press(byId('so-no-add-debt'));
    await fireEvent.changeText(byId('so-no-entry-name'), 'Mối gạo');
    await fireEvent.changeText(byId('so-no-entry-amount'), '500000');
    await userEvent.press(byId('so-no-entry-remind-toggle'));
    await fireEvent.changeText(byId('so-no-entry-remind-date'), '18/12/2026');
    await fireEvent.changeText(byId('so-no-entry-remind-time'), '18:00');
    await userEvent.press(byId('so-no-entry-save'));

    const payAt = new Date(2026, 11, 18, 18, 0, 0, 0).getTime();
    const created = saved().entries.find((e) => e.amount === 500000);
    expect(created?.reminderAt).toBe(payAt);
    expect(reminders.scheduledAt.get(`so-no:${created!.id}`)).toMatchObject({
      at: payAt,
      title: 'Nhắc trả nợ · Mối gạo',
    });
  });
});
