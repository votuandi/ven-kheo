import { act, fireEvent, render, screen, userEvent, within } from '@testing-library/react-native';
import { createRef, type ComponentRef, type ReactNode } from 'react';
import { TextInput } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { makeServices } from '@/test/services';

import { readBook } from './ledger';
import { BOOK_KEY, UNDO_MS, type Book, type Gift, type GiftEvent, type Person } from './schema';
import { MungCuoiScreen } from './screen';

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };
const day = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).getTime();
const NOW = new Date(2026, 11, 11, 9).getTime();

const WEDDING: GiftEvent = { id: 'w', kind: 'wedding', at: day(2026, 11, 8) };
const HOUSE: GiftEvent = { id: 'h', kind: 'housewarming', at: day(2024, 3, 2) };
const person = (id: string, name: string, relation = ''): Person => ({ id, name, relation });
const gift = (id: string, personId: string, direction: Gift['direction'], amount: number, eventId: string | null, at: number): Gift => ({ id, personId, direction, amount, eventId, at });

/** Mockup 27: năm phong bì của đám cưới 08/11/2026, tổng 4.300.000 đ. */
const BOOK: Book = {
  events: [HOUSE, WEDDING],
  people: [
    person('ut', 'Cô Út', 'Họ hàng bên nội'),
    person('trang', 'Thu Trang', 'Bạn đại học'),
    person('nam', 'Hoàng Nam', 'Đồng nghiệp'),
    person('duc', 'Đức Anh', 'Bạn cấp ba'),
    person('mai', 'Mai Phương', 'Hàng xóm'),
  ],
  gifts: [
    gift('1', 'ut', 'received', 2000000, 'w', WEDDING.at),
    gift('2', 'trang', 'received', 1000000, 'w', WEDDING.at),
    gift('3', 'nam', 'received', 500000, 'w', WEDDING.at),
    gift('4', 'duc', 'received', 500000, 'w', WEDDING.at),
    gift('5', 'mai', 'received', 300000, 'w', WEDDING.at),
    gift('6', 'nam', 'given', 500000, null, day(2024, 6, 1)),
    gift('7', 'nam', 'received', 200000, 'h', HOUSE.at),
  ],
};

/** `focus` của TextInput trong Jest là hàm giả dùng chung; lấy nó để biết ô nào vừa được trỏ vào. */
async function focusSpy(): Promise<jest.Mock> {
  const ref = createRef<ComponentRef<typeof TextInput>>();
  const probe = await render(<TextInput ref={ref} />);
  const focus = (ref.current as unknown as { focus: jest.Mock }).focus;
  await probe.unmount();
  focus.mockClear();
  return focus;
}
const focusedTestIds = (focus: jest.Mock) => focus.mock.contexts.map((ctx) => (ctx as { props: { testID?: string } }).props.testID);

async function open(book?: Book) {
  const built = makeServices({ now: () => NOW });
  const { preferences } = built.services;
  if (book) preferences.set(BOOK_KEY, book);
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={metrics}>
      <built.wrapper>{children}</built.wrapper>
    </SafeAreaProvider>
  );
  await render(<MungCuoiScreen />, { wrapper: Wrapper });
  return { ...built, saved: () => readBook(preferences.get(BOOK_KEY)) };
}

const byId = (testID: string) => screen.getByTestId(testID);
const rowIds = () =>
  within(byId('mung-cuoi-rows'))
    .queryAllByTestId(/^mung-cuoi-row-/)
    .map((row) => row.props.testID as string);
const pickTab = (label: 'Đã nhận' | 'Đã đi') => userEvent.press(within(byId('mung-cuoi-tab')).getByRole('tab', { name: label }));

async function type(name: string, amount: string) {
  await fireEvent.changeText(byId('mung-cuoi-name'), name);
  await fireEvent.changeText(byId('mung-cuoi-amount'), amount);
}

afterEach(() => jest.useRealTimers());

describe('Sổ hiếu hỷ', () => {
  it('tab Đã nhận của sự kiện mới nhất: tổng 4.300.000 đ, 5 phong bì, nhiều tiền trước', async () => {
    await open(BOOK);
    expect(screen.getByText('Sổ hiếu hỷ')).toBeOnTheScreen();
    expect(byId('mung-cuoi-event')).toHaveTextContent(/Đám cưới 08\/11\/2026/);
    expect(byId('mung-cuoi-total')).toHaveTextContent('4.300.000 đ');
    expect(byId('mung-cuoi-count')).toHaveTextContent('5 phong bì');
    expect(rowIds()).toEqual(['mung-cuoi-row-1', 'mung-cuoi-row-2', 'mung-cuoi-row-4', 'mung-cuoi-row-3', 'mung-cuoi-row-5']);
    expect(byId('mung-cuoi-row-3')).toHaveTextContent(/Đồng nghiệp · mình đã đi 500\.000 đ năm 2024/);
  });

  it('AC 1: lưu xong một dòng thì ô tên trống và con trỏ quay lại ô tên, nhập tiếp được ngay', async () => {
    const focus = await focusSpy();
    const { saved, analytics } = await open();
    await type('Thu Trang', '1000000');
    expect(byId('mung-cuoi-amount')).toHaveProp('value', '1.000.000');
    await userEvent.press(byId('mung-cuoi-add'));
    expect(byId('mung-cuoi-name')).toHaveProp('value', '');
    expect(byId('mung-cuoi-amount')).toHaveProp('value', '');
    expect(focusedTestIds(focus).at(-1)).toBe('mung-cuoi-name');

    // Dòng thứ hai gửi bằng phím Xong trên bàn phím số.
    await type('Cô Út', '2000000');
    await fireEvent(byId('mung-cuoi-amount'), 'submitEditing');
    expect(focusedTestIds(focus).at(-1)).toBe('mung-cuoi-name');

    const book = saved();
    // Chưa có sự kiện thì phong bì đầu tiên tạo sẵn một đám cưới hôm nay.
    expect(book.events).toHaveLength(1);
    expect(book.events[0]?.kind).toBe('wedding');
    expect(book.gifts.map((g) => [g.amount, g.direction, g.eventId])).toEqual([
      [1000000, 'received', book.events[0]?.id],
      [2000000, 'received', book.events[0]?.id],
    ]);
    expect(byId('mung-cuoi-total')).toHaveTextContent('3.000.000 đ');
    expect(byId('mung-cuoi-event')).toHaveTextContent(/Đám cưới 11\/12\/2026/);
    expect(analytics.entries()).toContainEqual({ event: 'record_saved', props: { module: 'mung-cuoi' } });
  });

  it('AC 1: ô tên gửi thì chuyển sang ô tiền; thiếu tên hay số tiền thì chưa lưu', async () => {
    const focus = await focusSpy();
    const { saved } = await open();
    await fireEvent.changeText(byId('mung-cuoi-name'), 'Lan');
    await fireEvent(byId('mung-cuoi-name'), 'submitEditing');
    expect(focusedTestIds(focus).at(-1)).toBe('mung-cuoi-amount');
    expect(byId('mung-cuoi-add')).toBeDisabled();
    await fireEvent(byId('mung-cuoi-amount'), 'submitEditing');
    expect(saved().gifts).toHaveLength(0);
  });

  it('AC 2: tìm không phân biệt hoa thường và dấu', async () => {
    await open(BOOK);
    await fireEvent.changeText(byId('mung-cuoi-search'), 'DUC');
    expect(rowIds()).toEqual(['mung-cuoi-row-4']);
    await fireEvent.changeText(byId('mung-cuoi-search'), 'hoàng');
    expect(rowIds()).toEqual(['mung-cuoi-row-3']);
    await fireEvent.changeText(byId('mung-cuoi-search'), 'phuong');
    expect(rowIds()).toEqual(['mung-cuoi-row-5']);
    await fireEvent.changeText(byId('mung-cuoi-search'), 'Lâm');
    expect(rowIds()).toEqual([]);
    expect(byId('mung-cuoi-rows')).toHaveTextContent(/Không thấy ai tên "Lâm"/);
  });

  it('AC 4: tổng mỗi tab bằng tổng các dòng đang hiển thị', async () => {
    await open(BOOK);
    await fireEvent.changeText(byId('mung-cuoi-search'), 'an');
    expect(rowIds()).toEqual(['mung-cuoi-row-2', 'mung-cuoi-row-4', 'mung-cuoi-row-3']);
    expect(byId('mung-cuoi-total')).toHaveTextContent('2.000.000 đ');
    expect(byId('mung-cuoi-count')).toHaveTextContent('3 phong bì');

    await pickTab('Đã đi');
    expect(rowIds()).toEqual(['mung-cuoi-row-6']);
    expect(byId('mung-cuoi-total')).toHaveTextContent('500.000 đ');
    expect(byId('mung-cuoi-summary')).toHaveTextContent(/Tổng đã đi/);
    await fireEvent.changeText(byId('mung-cuoi-search'), '');
    expect(byId('mung-cuoi-count')).toHaveTextContent('1 phong bì');
  });

  it('AC 3: hồ sơ một người hiện cả khoản đã nhận qua các sự kiện và khoản đã đi', async () => {
    await open(BOOK);
    await userEvent.press(byId('mung-cuoi-row-3'));
    expect(byId('mung-cuoi-profile')).toHaveTextContent(/Hoàng Nam/);
    expect(byId('mung-cuoi-profile-received')).toHaveTextContent('700.000 đ');
    expect(byId('mung-cuoi-profile-given')).toHaveTextContent('500.000 đ');
    const received = byId('mung-cuoi-profile-received-list');
    expect(received).toHaveTextContent(/Đám cưới 08\/11\/2026.*500\.000 đ.*Tân gia 02\/03\/2024.*200\.000 đ/);
    expect(byId('mung-cuoi-profile-given-list')).toHaveTextContent(/Đi mừng · 01\/06\/2024.*500\.000 đ/);
    await userEvent.press(byId('mung-cuoi-profile-back'));
    expect(byId('mung-cuoi-total')).toBeOnTheScreen();
  });

  it('sửa quan hệ trong hồ sơ', async () => {
    const { saved } = await open(BOOK);
    await userEvent.press(byId('mung-cuoi-row-5'));
    await fireEvent.changeText(byId('mung-cuoi-profile-relation'), 'Hàng xóm cũ');
    await fireEvent(byId('mung-cuoi-profile-relation'), 'endEditing');
    expect(saved().people.find((p) => p.id === 'mai')?.relation).toBe('Hàng xóm cũ');
  });

  it('đi mừng: gợi ý số người đó đã mừng mình, chạm để điền rồi ghi vào tab Đã đi', async () => {
    const { saved } = await open(BOOK);
    await pickTab('Đã đi');
    await fireEvent.changeText(byId('mung-cuoi-name'), 'hoàng nam');
    expect(byId('mung-cuoi-suggest')).toHaveTextContent(/Hoàng Nam đã mừng mình 500\.000 đ/);
    await userEvent.press(byId('mung-cuoi-suggest'));
    expect(byId('mung-cuoi-amount')).toHaveProp('value', '500.000');
    expect(screen.queryByTestId('mung-cuoi-suggest')).toBeNull();
    await userEvent.press(byId('mung-cuoi-add'));
    const added = saved().gifts.at(-1);
    expect(added).toMatchObject({ personId: 'nam', direction: 'given', eventId: null, amount: 500000, at: NOW });
    expect(byId('mung-cuoi-total')).toHaveTextContent('1.000.000 đ');
  });

  it('người chưa từng mừng mình thì không gợi ý; tab Đã nhận không gợi ý', async () => {
    await open(BOOK);
    await fireEvent.changeText(byId('mung-cuoi-name'), 'Hoàng Nam');
    expect(screen.queryByTestId('mung-cuoi-suggest')).toBeNull();
    await pickTab('Đã đi');
    await fireEvent.changeText(byId('mung-cuoi-name'), 'Người lạ');
    expect(screen.queryByTestId('mung-cuoi-suggest')).toBeNull();
  });

  it('tạo sự kiện thôi nôi; đổi lại sự kiện cũ', async () => {
    const { saved } = await open(BOOK);
    await userEvent.press(byId('mung-cuoi-event'));
    await userEvent.press(byId('mung-cuoi-kind-firstBirthday'));
    await fireEvent.changeText(byId('mung-cuoi-event-date'), '31/02/2027');
    await userEvent.press(byId('mung-cuoi-event-create'));
    expect(byId('mung-cuoi-event-error')).toBeOnTheScreen();
    await fireEvent.changeText(byId('mung-cuoi-event-date'), '05/01/2027');
    await userEvent.press(byId('mung-cuoi-event-create'));
    expect(saved().events.at(-1)).toMatchObject({ kind: 'firstBirthday', at: day(2027, 1, 5) });
    expect(byId('mung-cuoi-event')).toHaveTextContent(/Thôi nôi 05\/01\/2027/);
    expect(rowIds()).toEqual([]);
    expect(byId('mung-cuoi-total')).toHaveTextContent('0 đ');

    await userEvent.press(byId('mung-cuoi-event'));
    await userEvent.press(byId('mung-cuoi-event-h'));
    expect(byId('mung-cuoi-event')).toHaveTextContent(/Tân gia 02\/03\/2024/);
    expect(rowIds()).toEqual(['mung-cuoi-row-7']);
  });

  it('tạo sự kiện với tên tự nhập', async () => {
    const { saved } = await open(BOOK);
    await userEvent.press(byId('mung-cuoi-event'));
    await fireEvent.changeText(byId('mung-cuoi-event-name'), 'Đám giỗ ông nội');
    await fireEvent.changeText(byId('mung-cuoi-event-date'), '15/08/2027');
    await userEvent.press(byId('mung-cuoi-event-create'));
    expect(saved().events.at(-1)).toMatchObject({ name: 'Đám giỗ ông nội', at: day(2027, 8, 15) });
    expect(byId('mung-cuoi-event')).toHaveTextContent(/Đám giỗ ông nội 15\/08\/2027/);
  });

  it('xuất CSV mở bảng chia sẻ với cả sổ', async () => {
    const { services } = await open(BOOK);
    await userEvent.press(byId('mung-cuoi-export'));
    const share = services.dataFiles.share as jest.Mock;
    expect(share).toHaveBeenCalledWith('ven-kheo-so-mung-2026-12-11.csv', expect.stringContaining('Hoàng Nam,Đồng nghiệp,Đã đi,,500000,01/06/2024'), 'csv');
  });

  it('xóa một phong bì trong hồ sơ rồi hoàn tác', async () => {
    jest.useFakeTimers();
    const { saved } = await open(BOOK);
    await userEvent.press(byId('mung-cuoi-row-3'));
    await userEvent.press(byId('mung-cuoi-delete-7'));
    expect(saved().gifts.map((g) => g.id)).not.toContain('7');
    expect(byId('mung-cuoi-profile-received')).toHaveTextContent('500.000 đ');
    await userEvent.press(within(byId('mung-cuoi-undo')).getByRole('button'));
    expect(saved()).toEqual(BOOK);

    await userEvent.press(byId('mung-cuoi-delete-6'));
    await act(() => jest.advanceTimersByTime(UNDO_MS));
    expect(screen.queryByTestId('mung-cuoi-undo')).toBeNull();
    expect(saved().gifts.map((g) => g.id)).not.toContain('6');
  });
});
