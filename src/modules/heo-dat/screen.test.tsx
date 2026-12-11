import { act, fireEvent, render, screen, userEvent } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Alert, type AlertButton } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { makeServices } from '@/test/services';

import { readBook } from './ledger';
import { BOOK_KEY, type PiggyBook } from './schema';
import { HeoDatScreen } from './screen';

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };
const NOW = new Date(2026, 11, 11, 15, 20).getTime();

let alertSpy: jest.SpyInstance;
beforeEach(() => {
  alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => {
  alertSpy.mockRestore();
});

async function open(book?: PiggyBook) {
  const built = makeServices({ now: () => NOW });
  const { preferences } = built.services;
  if (book) preferences.set(BOOK_KEY, book);
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={metrics}>
      <built.wrapper>{children}</built.wrapper>
    </SafeAreaProvider>
  );
  await render(<HeoDatScreen />, { wrapper: Wrapper });
  return { ...built, saved: () => readBook(preferences.get(BOOK_KEY)) };
}

const byId = (testID: string) => screen.getByTestId(testID);

describe('Heo đất', () => {
  it('tạo heo đất mới với tiền đặt sẵn mặc định là 0 và tạo heo có tiền đặt sẵn', async () => {
    const { saved } = await open();
    expect(byId('heo-dat-total')).toHaveTextContent('0 đ');
    expect(byId('heo-dat-empty')).toBeTruthy();

    // Tạo heo 1 để trống tiền đặt sẵn -> mặc định 0 đ
    await userEvent.press(byId('heo-dat-add-bank'));
    await fireEvent.changeText(byId('heo-dat-create-name'), 'Mua xe máy');
    await userEvent.press(byId('heo-dat-create-save'));

    expect(saved().banks).toHaveLength(1);
    expect(saved().banks[0]?.name).toBe('Mua xe máy');
    expect(saved().banks[0]?.initialAmount).toBe(0);
    expect(byId('heo-dat-total')).toHaveTextContent('0 đ');

    // Tạo heo 2 có tiền đặt sẵn 500.000 đ
    await userEvent.press(byId('heo-dat-add-bank'));
    await fireEvent.changeText(byId('heo-dat-create-name'), 'Quỹ Tết');
    await fireEvent.changeText(byId('heo-dat-create-initial'), '500000');
    await userEvent.press(byId('heo-dat-create-save'));

    expect(saved().banks).toHaveLength(2);
    expect(byId('heo-dat-total')).toHaveTextContent('500.000 đ');
  });

  it('bỏ tiền vào heo đất, xem chi tiết số dư hiện tại và audit log ngày giờ + ghi chú, xóa có hoàn tác', async () => {
    const initial: PiggyBook = {
      banks: [{ id: 'b1', name: 'Heo du lịch', initialAmount: 200000, createdAt: NOW - 86400000 }],
      deposits: [],
    };
    const { saved } = await open(initial);
    expect(byId('heo-dat-balance-b1')).toHaveTextContent('200.000 đ');

    // Bỏ tiền nhanh từ danh sách
    await userEvent.press(byId('heo-dat-quick-deposit-b1'));
    await fireEvent.changeText(byId('heo-dat-deposit-amount'), '150000');
    await fireEvent.changeText(byId('heo-dat-deposit-note'), 'Tiền bán hàng cuối tuần');
    await userEvent.press(byId('heo-dat-deposit-save'));

    expect(saved().deposits).toHaveLength(1);
    expect(byId('heo-dat-balance-b1')).toHaveTextContent('350.000 đ');

    // Mở chi tiết heo đất
    await userEvent.press(byId('heo-dat-open-b1'));
    expect(byId('heo-dat-detail-name')).toHaveTextContent('Heo du lịch');
    expect(byId('heo-dat-detail-balance')).toHaveTextContent('350.000 đ');
    expect(byId('heo-dat-detail-initial')).toHaveTextContent('200.000 đ');
    expect(byId('heo-dat-detail-added')).toHaveTextContent('+150.000 đ');

    const depositId = saved().deposits[0]!.id;
    expect(byId(`heo-dat-log-${depositId}`)).toHaveTextContent(/\+150\.000 đ/);
    expect(byId(`heo-dat-log-${depositId}`)).toHaveTextContent(/15:20 11\/12\/2026/);
    expect(byId(`heo-dat-log-${depositId}`)).toHaveTextContent(/Tiền bán hàng cuối tuần/);

    // Xóa dòng log rồi hoàn tác
    await userEvent.press(byId(`heo-dat-log-delete-${depositId}`));
    expect(byId('heo-dat-detail-balance')).toHaveTextContent('200.000 đ');
    expect(byId('heo-dat-undo')).toBeTruthy();

    await userEvent.press(byId('heo-dat-undo-button'));
    expect(byId('heo-dat-detail-balance')).toHaveTextContent('350.000 đ');
    expect(saved().deposits).toHaveLength(1);

    // Xóa heo đất
    await userEvent.press(byId('heo-dat-detail-delete-bank'));
    const buttons = (alertSpy.mock.calls.at(-1)?.[2] ?? []) as AlertButton[];
    const confirm = buttons.find((b) => b.style === 'destructive');
    await act(() => confirm?.onPress?.());
    expect(saved().banks).toHaveLength(0);
    expect(saved().deposits).toHaveLength(0);
  });
});
