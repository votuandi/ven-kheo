import { act, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Text } from 'react-native';

import { AdSlot } from '@/components/ad-slot';
import type { AdsProvider, BannerProps } from '@/core/ads';
import { createMemoryEntitlements, type PackId } from '@/core/entitlements';
import { makeServices } from '@/test/services';

const rendered = jest.fn<void, [BannerProps]>();
function FakeBanner(props: BannerProps) {
  rendered(props);
  return <Text testID="fake-banner">{props.placement}</Text>;
}
const banner = () => rendered.mock.lastCall?.[0];
const ads: AdsProvider = { Banner: FakeBanner, rewardedAvailable: () => false, showRewarded: async () => 'unavailable' };

async function setup(owned: readonly PackId[] = [], provider: AdsProvider = ads) {
  rendered.mockClear();
  const { services, wrapper } = makeServices({ ads: provider, entitlements: createMemoryEntitlements(owned) });
  const Wrapper = ({ children }: { children: ReactNode }) => wrapper({ children });
  await render(<AdSlot placement="home" style={{ marginTop: 20 }} />, { wrapper: Wrapper });
  return services;
}

describe('Chỗ đặt banner (US-11)', () => {
  it('tải xong thì hiện banner kèm khoảng cách', async () => {
    await setup();
    expect(screen.getByTestId('ad-slot-home')).toHaveStyle({ height: 0 });
    await act(async () => banner()?.onLoad());
    expect(screen.getByTestId('ad-slot-home')).toHaveStyle({ marginTop: 20 });
    expect(screen.getByTestId('ad-slot-home')).not.toHaveStyle({ height: 0 });
  });

  it('AC 9: không tải được thì chỗ đặt thu lại hẳn, không để khoảng trắng', async () => {
    await setup();
    await act(async () => banner()?.onError());
    expect(screen.queryByTestId('ad-slot-home')).toBeNull();
  });

  it('AC 6: đã mua bất kỳ gói nào thì không có quảng cáo', async () => {
    await setup(['seller']);
    expect(screen.queryByTestId('ad-slot-home')).toBeNull();
    expect(rendered).not.toHaveBeenCalled();
  });

  it('AC 6: mua gói khi đang xem thì banner biến mất', async () => {
    const services = await setup();
    await act(async () => banner()?.onLoad());
    await act(async () => services.entitlements.grant(['all']));
    expect(screen.queryByTestId('ad-slot-home')).toBeNull();
  });

  it('chưa chốt nhà cung cấp thì không có chỗ đặt nào', async () => {
    await setup([], { ...ads, Banner: null });
    expect(screen.queryByTestId('ad-slot-home')).toBeNull();
  });
});
