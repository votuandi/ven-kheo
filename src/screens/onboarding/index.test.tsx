import { render, screen, userEvent } from '@testing-library/react-native';

import type { ModuleDefinition } from '@/core/module-registry';
import { moduleRegistry } from '@/modules';
import { Onboarding } from '@/screens/onboarding';
import { modulesWithComingSoonTrade } from '@/test/modules';
import { makeServices } from '@/test/services';

async function setup(modules: readonly ModuleDefinition[] = modulesWithComingSoonTrade) {
  const ctx = makeServices({ modules, trades: null });
  const user = userEvent.setup();
  await render(<Onboarding />, { wrapper: ctx.wrapper });
  return { ...ctx, user };
}

const trade = (name: string) => screen.getByRole('checkbox', { name: new RegExp(`^${name}`) });
const start = () => screen.getByTestId('onboarding-start');

describe('Chọn nghề', () => {
  it('hiện câu hỏi và đủ 5 nhóm nghề; nghề chưa có module gắn "Sắp có"', async () => {
    await setup();
    expect(screen.getByRole('header', { name: 'Bạn đang làm công việc gì?' })).toBeOnTheScreen();
    for (const name of ['Bán hàng online', 'Làm đồ handmade', 'Quán ăn, đồ uống', 'Thợ, dịch vụ tự do', 'Đi làm theo ca']) {
      expect(trade(name)).toBeOnTheScreen();
    }
    // Quán ăn đã có Giá vốn món (US-13), thợ đã có Báo giá (US-16); test bỏ Lương ca nên còn làm ca.
    expect(screen.getAllByText('Sắp có')).toHaveLength(1);
  });

  it('có Lương ca (US-20) thì nghề làm ca hết "Sắp có"', async () => {
    await setup(moduleRegistry.all);
    expect(screen.queryByText('Sắp có')).toBeNull();
  });

  it('AC3: chưa chọn nghề nào thì nút chính bị vô hiệu, "Bỏ qua, xem tất cả" vẫn dùng được', async () => {
    const { services, user } = await setup();
    expect(start()).toBeDisabled();
    await user.press(start());
    expect(services.trades.get()).toBeNull();

    await user.press(screen.getByRole('button', { name: 'Bỏ qua, xem tất cả' }));
    expect(services.trades.get()).toEqual({ kind: 'skipped' });
  });

  it('AC4: chọn N nghề đã có module thì nút chính hiện "Bắt đầu với N nghề" và lưu đúng các nghề', async () => {
    const { services, user, analytics } = await setup();
    await user.press(trade('Bán hàng online'));
    expect(start()).toHaveTextContent('Bắt đầu với 1 nghề');
    await user.press(trade('Làm đồ handmade'));
    expect(trade('Bán hàng online')).toBeChecked();
    expect(start()).toBeEnabled();
    expect(start()).toHaveTextContent('Bắt đầu với 2 nghề');

    // Bỏ chọn rồi chọn lại.
    await user.press(trade('Làm đồ handmade'));
    expect(trade('Làm đồ handmade')).not.toBeChecked();
    expect(start()).toHaveTextContent('Bắt đầu với 1 nghề');
    await user.press(trade('Làm đồ handmade'));

    await user.press(start());
    expect(services.trades.get()).toEqual({ kind: 'chosen', trades: ['ban-hang', 'handmade'] });
    expect(analytics.entries()).toEqual([]);
  });

  it('AC5: chọn nghề "Sắp có" gửi onboarding_interest kèm mã nghề và hiện "Sẽ báo bạn khi có"', async () => {
    const { user, analytics } = await setup();
    expect(screen.queryByText('Sẽ báo bạn khi có')).toBeNull();
    await user.press(trade('Đi làm theo ca'));
    expect(screen.getByText('Sẽ báo bạn khi có')).toBeOnTheScreen();
    expect(analytics.entries()).toEqual([{ event: 'onboarding_interest', props: { trade: 'lam-ca' } }]);

    // Bỏ chọn thì dòng báo mất; chọn lại không gửi trùng sự kiện.
    await user.press(trade('Đi làm theo ca'));
    expect(screen.queryByText('Sẽ báo bạn khi có')).toBeNull();
    await user.press(trade('Đi làm theo ca'));
    expect(analytics.entries()).toHaveLength(1);
  });

  it('AC6: chỉ chọn nghề "Sắp có" thì nút chính vẫn dùng được', async () => {
    const { services, user } = await setup();
    await user.press(trade('Đi làm theo ca'));
    expect(start()).toBeEnabled();
    expect(start()).toHaveTextContent('Bắt đầu với 1 nghề');
    await user.press(start());
    expect(services.trades.get()).toEqual({ kind: 'chosen', trades: ['lam-ca'] });
  });
});
