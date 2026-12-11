import { fireEvent, render, screen, userEvent, within } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { PreferenceStore } from '@/core/preferences';
import { fromShareParams } from '@/core/share';
import { makeServices } from '@/test/services';

import { BILLS_KEY, SETUP_KEY } from './schema';
import { ChiaTienTroScreen } from './screen';
import { readSavedBills, readSetup } from './setup';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
beforeEach(() => mockPush.mockClear());

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };
const NOV_20 = new Date(2026, 10, 20, 9).getTime();
const DEC_5 = new Date(2026, 11, 5, 9).getTime();

async function open({ now = NOV_20, preferences }: { now?: number; preferences?: PreferenceStore } = {}) {
  const built = makeServices({ now: () => now, ...(preferences ? { preferences } : {}) });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={metrics}>
      <built.wrapper>{children}</built.wrapper>
    </SafeAreaProvider>
  );
  const view = await render(<ChiaTienTroScreen />, { wrapper: Wrapper });
  return { ...built, view };
}

const byId = (testID: string) => screen.getByTestId(testID);

/** Sửa người có sẵn hoặc thêm người mới qua tấm người ở. */
async function editPerson(rowTestID: string, name: string, days: string) {
  await userEvent.press(byId(rowTestID));
  await fireEvent.changeText(byId('chia-tien-tro-person-name'), name);
  await fireEvent.changeText(byId('chia-tien-tro-person-days'), days);
  await userEvent.press(byId('chia-tien-tro-person-save'));
}

/** Journey: An (người có sẵn, đứng tên) 30 ngày, Bình 30 ngày, Chi 15 ngày. */
async function addJourneyPeople() {
  await editPerson('chia-tien-tro-person-person-1', 'An', '30');
  await editPerson('chia-tien-tro-add-person', 'Bình', '30');
  await editPerson('chia-tien-tro-add-person', 'Chi', '15');
}

describe('Chia tiền trọ', () => {
  it('AC 1: tổng 5.000.000 đ chia theo ngày ở 30, 30, 15 thì An 2.000.000 đ, Bình 2.000.000 đ, Chi 1.000.000 đ', async () => {
    await open();
    expect(byId('chia-tien-tro-month')).toHaveTextContent('Tháng 11/2026');
    expect(byId('chia-tien-tro-result-message')).toHaveTextContent('Nhập các khoản của tháng để chia.');

    await addJourneyPeople();
    await fireEvent.changeText(byId('chia-tien-tro-bill-room'), '5000000');

    expect(byId('chia-tien-tro-share-person-1')).toHaveTextContent('2.000.000 đ');
    expect(byId('chia-tien-tro-share-person-2')).toHaveTextContent('2.000.000 đ');
    expect(byId('chia-tien-tro-share-person-3')).toHaveTextContent('1.000.000 đ');
    expect(byId('chia-tien-tro-result-value')).toHaveTextContent('5.000.000 đ');
    expect(byId('chia-tien-tro-summary')).toHaveTextContent('Chia theo 75 ngày ở · tổng các phần khớp hóa đơn');
    expect(screen.getByText('Ở 15 ngày')).toBeOnTheScreen();
  });

  it('AC 2: tổng các phần sau làm tròn bằng đúng tổng hóa đơn, phần lẻ dồn cho người đứng tên phòng', async () => {
    await open();
    await addJourneyPeople();
    await fireEvent.changeText(byId('chia-tien-tro-bill-room'), '1000000');
    await fireEvent.changeText(byId('chia-tien-tro-bill-water'), '100500');

    // Tiền phòng 1.000.000 đ: 400.000, 400.000, 200.000. Nước 100.500 đ: Bình 40.000, Chi 20.000, An nhận 40.500.
    expect(byId('chia-tien-tro-share-person-1')).toHaveTextContent('440.500 đ');
    expect(byId('chia-tien-tro-share-person-2')).toHaveTextContent('440.000 đ');
    expect(byId('chia-tien-tro-share-person-3')).toHaveTextContent('220.000 đ');
    expect(byId('chia-tien-tro-result-value')).toHaveTextContent('1.100.500 đ');
    expect(byId('chia-tien-tro-remainder')).toHaveTextContent('Làm tròn đến 1.000 đ, phần lẻ dồn cho An');

    // Đổi người đứng tên sang Chi: phần lẻ chuyển sang Chi.
    await userEvent.press(byId('chia-tien-tro-person-person-3'));
    await fireEvent(byId('chia-tien-tro-person-holder'), 'valueChange', true);
    await userEvent.press(byId('chia-tien-tro-person-save'));
    expect(byId('chia-tien-tro-share-person-1')).toHaveTextContent('440.000 đ');
    expect(byId('chia-tien-tro-share-person-3')).toHaveTextContent('220.500 đ');
    expect(byId('chia-tien-tro-remainder')).toHaveTextContent('Làm tròn đến 1.000 đ, phần lẻ dồn cho Chi');
  });

  it('AC 3: mỗi khoản có cách chia riêng và kết quả hiện chi tiết theo khoản', async () => {
    await open();
    await addJourneyPeople();
    await fireEvent.changeText(byId('chia-tien-tro-bill-room'), '3000000');
    await fireEvent.changeText(byId('chia-tien-tro-bill-internet'), '300000');

    await userEvent.press(byId('chia-tien-tro-per-bill'));
    await userEvent.press(within(byId('chia-tien-tro-method-internet')).getByText('Chia đều'));
    await userEvent.press(byId('chia-tien-tro-per-bill-done'));

    expect(screen.getByText('Mỗi khoản đang chia một cách.')).toBeOnTheScreen();
    expect(byId('chia-tien-tro-detail-room')).toHaveTextContent('3.000.000 đ · Theo ngày ở', { exact: false });
    expect(byId('chia-tien-tro-detail-room-person-3')).toHaveTextContent('600.000 đ');
    expect(byId('chia-tien-tro-detail-internet')).toHaveTextContent('300.000 đ · Chia đều', { exact: false });
    expect(byId('chia-tien-tro-detail-internet-person-3')).toHaveTextContent('100.000 đ');
    expect(byId('chia-tien-tro-share-person-3')).toHaveTextContent('700.000 đ');
    expect(byId('chia-tien-tro-share-person-1')).toHaveTextContent('1.300.000 đ');

    // Tỷ lệ tự nhập cho mọi khoản: An 2 phần, Bình 1 phần, Chi 1 phần.
    await userEvent.press(within(byId('chia-tien-tro-method')).getByText('Tự nhập'));
    await userEvent.press(byId('chia-tien-tro-person-person-1'));
    await fireEvent.changeText(byId('chia-tien-tro-person-weight'), '2');
    await userEvent.press(byId('chia-tien-tro-person-save'));
    expect(byId('chia-tien-tro-share-person-1')).toHaveTextContent('1.650.000 đ');
    expect(byId('chia-tien-tro-share-person-2')).toHaveTextContent('825.000 đ');
    expect(byId('chia-tien-tro-summary')).toHaveTextContent('Tổng các phần khớp hóa đơn');
  });

  it('AC 4: người ở và cách chia được nhớ cho tháng sau; tháng mới điền sẵn tiền phòng và internet', async () => {
    const first = await open();
    await addJourneyPeople();
    await fireEvent.changeText(byId('chia-tien-tro-bill-room'), '3500000');
    await fireEvent.changeText(byId('chia-tien-tro-bill-electricity'), '900000');
    await userEvent.press(byId('chia-tien-tro-per-bill'));
    await userEvent.press(within(byId('chia-tien-tro-method-electricity')).getByText('Chia đều'));
    await userEvent.press(byId('chia-tien-tro-per-bill-done'));
    await userEvent.press(byId('chia-tien-tro-save'));
    expect(byId('chia-tien-tro-save')).toHaveTextContent('Đã lưu');

    const { preferences } = first.services;
    expect(readSavedBills(preferences.get(BILLS_KEY))).toEqual({
      month: '2026-11',
      amounts: { room: 3500000, electricity: 900000, water: 0, internet: 0, other: 0 },
    });
    expect(readSetup(preferences.get(SETUP_KEY), 'Bạn', 30)).toMatchObject({
      people: [
        { name: 'An', days: 30 },
        { name: 'Bình', days: 30 },
        { name: 'Chi', days: 15 },
      ],
      holderId: 'person-1',
      methods: { room: 'byDays', electricity: 'equal' },
    });

    await first.view.unmount();
    await open({ now: DEC_5, preferences });
    expect(byId('chia-tien-tro-month')).toHaveTextContent('Tháng 12/2026');
    expect(within(byId('chia-tien-tro-people')).getByText('An')).toBeOnTheScreen();
    expect(within(byId('chia-tien-tro-people')).getByText('Chi')).toBeOnTheScreen();
    expect(byId('chia-tien-tro-bill-room')).toHaveDisplayValue('3.500.000');
    expect(byId('chia-tien-tro-bill-electricity')).toHaveDisplayValue('');
    expect(byId('chia-tien-tro-share-person-3')).toHaveTextContent('700.000 đ');
    expect(screen.getAllByText('Chia đều').length).toBeGreaterThan(0);
  });

  it('thiếu số ngày ở thì nói cách sửa; xóa người ở thì chia lại', async () => {
    await open();
    await editPerson('chia-tien-tro-person-person-1', 'An', '');
    await fireEvent.changeText(byId('chia-tien-tro-bill-room'), '1000000');
    expect(byId('chia-tien-tro-result-message')).toHaveTextContent('Nhập số ngày ở của mỗi người để chia theo ngày ở.');

    await editPerson('chia-tien-tro-person-person-1', 'An', '30');
    await editPerson('chia-tien-tro-add-person', 'Bình', '30');
    expect(byId('chia-tien-tro-share-person-2')).toHaveTextContent('500.000 đ');
    await userEvent.press(byId('chia-tien-tro-person-person-2'));
    await userEvent.press(byId('chia-tien-tro-person-remove'));
    expect(screen.queryByTestId('chia-tien-tro-person-person-2')).toBeNull();
    expect(byId('chia-tien-tro-share-person-1')).toHaveTextContent('1.000.000 đ');
  });

  it('gửi ảnh vào nhóm phòng: mở màn ảnh với tổng hóa đơn và phần mỗi người', async () => {
    await open();
    await addJourneyPeople();
    await fireEvent.changeText(byId('chia-tien-tro-bill-room'), '5000000');
    await userEvent.press(byId('chia-tien-tro-share'));
    const call = mockPush.mock.calls[0]?.[0] as { pathname: string; params: Record<string, string> };
    expect(call.pathname).toBe('/share');
    const content = fromShareParams(call.params);
    expect(content).toMatchObject({ moduleId: 'chia-tien-tro', context: 'Tháng 11/2026', headline: { value: '5.000.000 đ', loss: false } });
    expect(content?.lines.map((line) => [line.label, line.value])).toEqual([
      ['An', '2.000.000 đ'],
      ['Bình', '2.000.000 đ'],
      ['Chi', '1.000.000 đ'],
    ]);
  });
});
