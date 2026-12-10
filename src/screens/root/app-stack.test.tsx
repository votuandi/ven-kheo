import { Text } from 'react-native';
import { act, renderRouter, screen } from 'expo-router/testing-library';

import type { TradeSelection } from '@/core/trades';
import { AppStack } from '@/screens/root/app-stack';
import { makeServices } from '@/test/services';

async function openApp(trades: TradeSelection | null) {
  const ctx = makeServices({ trades });
  await renderRouter({
    _layout: () => (
      <ctx.wrapper>
        <AppStack />
      </ctx.wrapper>
    ),
    '(tabs)/index': () => <Text>Trang chủ</Text>,
    onboarding: () => <Text>Chọn nghề</Text>,
  });
  return ctx;
}

describe('vỏ app và màn Chọn nghề', () => {
  it('AC1: lần đầu mở app thì màn Chọn nghề hiện trước Trang chủ', async () => {
    const { services } = await openApp(null);
    expect(screen.getByText('Chọn nghề')).toBeOnTheScreen();
    expect(screen.queryByText('Trang chủ')).toBeNull();

    // Lưu lựa chọn thì vào Trang chủ (không quá 2 lần chạm: chọn nghề, Bắt đầu).
    await act(async () => services.trades.set({ kind: 'chosen', trades: ['ban-hang'] }));
    expect(screen.getByText('Trang chủ')).toBeOnTheScreen();
    expect(screen.queryByText('Chọn nghề')).toBeNull();
  });

  it.each<[string, TradeSelection]>([
    ['đã chọn nghề', { kind: 'chosen', trades: ['handmade'] }],
    ['đã bỏ qua', { kind: 'skipped' }],
  ])('AC2: %s thì mở lại app vào thẳng Trang chủ', async (_, trades) => {
    await openApp(trades);
    expect(screen.getByText('Trang chủ')).toBeOnTheScreen();
    expect(screen.queryByText('Chọn nghề')).toBeNull();
  });
});
