import { render, screen, userEvent } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { SavedRecord } from '@/core/records';
import type { TradeSelection } from '@/core/trades';
import { modulesWithComingSoon } from '@/test/modules';
import { Home } from '@/screens/home';
import { makeServices } from '@/test/services';

import { TradePicker } from '.';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), back: mockBack }) }));

beforeEach(() => mockBack.mockClear());

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

const records: SavedRecord[] = [
  { id: 'r1', moduleId: 'lai-san', name: 'Áo thun', createdAt: 0, savedAt: 2, inputs: {}, headline: { value: 37000, kind: 'profit' } },
  { id: 'r2', moduleId: 'gia-handmade', name: 'Nến thơm', createdAt: 0, savedAt: 1, inputs: {}, headline: { value: 213000, kind: 'amount' } },
];

const tileIds = () => screen.queryAllByTestId(/^module-tile-/).map((node) => String(node.props.testID).slice('module-tile-'.length));

/** Trang chủ nằm dưới, màn Nghề của tôi mở trên, cùng dịch vụ như trong app. */
async function setup(trades: TradeSelection) {
  const ctx = makeServices({ modules: modulesWithComingSoon, records, trades });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={metrics}>
      <ctx.wrapper>{children}</ctx.wrapper>
    </SafeAreaProvider>
  );
  await render(
    <>
      <Home />
      <TradePicker />
    </>,
    { wrapper: Wrapper },
  );
  return { ...ctx, user: userEvent.setup() };
}

describe('Nghề của tôi', () => {
  it('điền sẵn nghề đang chọn', async () => {
    await setup({ kind: 'chosen', trades: ['handmade'] });
    expect(screen.getByTestId('trade-handmade')).toBeChecked();
    expect(screen.getByTestId('trade-ban-hang')).not.toBeChecked();
  });

  it('AC1: đổi nghề thì Trang chủ cập nhật "Của bạn" ngay và không bản ghi nào bị xóa', async () => {
    const { user, services } = await setup({ kind: 'chosen', trades: ['ban-hang'] });
    expect(tileIds()).toEqual(['so-no', 'lai-san', 'khuyen-mai', 'quang-cao', 'gia-handmade']);

    await user.press(screen.getByTestId('trade-ban-hang'));
    await user.press(screen.getByTestId('trade-handmade'));
    await user.press(screen.getByTestId('trades-save'));

    expect(services.trades.get()).toEqual({ kind: 'chosen', trades: ['handmade'] });
    expect(tileIds()).toEqual(['lai-san', 'gia-handmade']);
    expect(services.records.list().map((r) => r.id)).toEqual(['r1', 'r2']);
    expect(mockBack).toHaveBeenCalled();
  });

  it('bỏ hết nghề thì không lưu được; "Hiện mọi công cụ" ghim mọi module đang có', async () => {
    const { user, services } = await setup({ kind: 'chosen', trades: ['handmade'] });
    await user.press(screen.getByTestId('trade-handmade'));
    expect(screen.getByTestId('trades-save')).toBeDisabled();
    await user.press(screen.getByTestId('trades-show-all'));
    expect(services.trades.get()).toEqual({ kind: 'skipped' });
    expect(tileIds()).toEqual(['so-no', 'lai-san', 'khuyen-mai', 'quang-cao', 'gia-von-mon', 'gia-handmade', 'bao-gia', 'chu-tro', 'gia-cong', 'du-toan']);
    expect(services.records.list()).toHaveLength(2);
  });
});
