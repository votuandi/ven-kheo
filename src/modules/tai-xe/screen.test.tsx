import { fireEvent, render, screen, userEvent, within } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { fromShareParams } from '@/core/share';
import { makeServices } from '@/test/services';

import { readApps, readDays, readVehicle } from './ledger';
import { APPS_KEY, DAYS_KEY, VEHICLE_KEY, type DayEntry, type RideApp, type Vehicle } from './schema';
import { TaiXeScreen } from './screen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
beforeEach(() => mockPush.mockClear());

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };
/** Thứ Sáu 11/12/2026, 21 giờ. */
const DEC_11 = new Date(2026, 11, 11, 21).getTime();
const VEHICLE: Vehicle = { litersPer100Km: 2.2, fuelPrice: 20830, costPerKm: 350 };

const day = (revenue: number): DayEntry => ({
  apps: [{ app: 'app-1', name: 'App 1', revenue, commissionRate: 0 }],
  km: null,
  hours: null,
  otherCosts: 0,
  vehicle: VEHICLE,
});

type Options = { apps?: RideApp[]; days?: Record<string, DayEntry> };

async function open({ apps, days }: Options = {}) {
  const built = makeServices({ now: () => DEC_11 });
  const { preferences } = built.services;
  if (apps) preferences.set(APPS_KEY, apps);
  if (days) preferences.set(DAYS_KEY, days);
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={metrics}>
      <built.wrapper>{children}</built.wrapper>
    </SafeAreaProvider>
  );
  await render(<TaiXeScreen />, { wrapper: Wrapper });
  return {
    ...built,
    savedDays: () => readDays(preferences.get(DAYS_KEY), VEHICLE),
    savedApps: () => readApps(preferences.get(APPS_KEY), 'App 1', 0.25),
    savedVehicle: () => readVehicle(preferences.get(VEHICLE_KEY), VEHICLE),
  };
}

const byId = (testID: string) => screen.getByTestId(testID);

async function fillJourney(km = '120') {
  await fireEvent.changeText(byId('tai-xe-revenue-app-1'), '620000');
  if (km) await fireEvent.changeText(byId('tai-xe-km'), km);
  await fireEvent.changeText(byId('tai-xe-hours'), '9');
  await fireEvent.changeText(byId('tai-xe-other'), '40000');
}

describe('Tài xế công nghệ: một ngày chạy', () => {
  it('AC 1: doanh thu 620.000 đ, 120 km, 9 giờ, ăn uống 40.000 đ, chiết khấu 25% thì lãi thật 328.000 đ', async () => {
    const { savedDays } = await open();
    expect(byId('tai-xe-day-title')).toHaveTextContent('Hôm nay, 11/12');
    expect(byId('tai-xe-result-message')).toHaveTextContent('Nhập doanh thu để xem lãi thật.');

    await fillJourney();
    expect(byId('tai-xe-commission-app-1')).toHaveTextContent('−155.000 đ');
    expect(screen.getByText('25% doanh thu')).toBeOnTheScreen();
    expect(byId('tai-xe-fuel')).toHaveTextContent('−55.000 đ');
    expect(screen.getByText('2,2 lít mỗi 100 km')).toBeOnTheScreen();
    expect(byId('tai-xe-depreciation')).toHaveTextContent('−42.000 đ');
    expect(screen.getByText('350 đ mỗi km')).toBeOnTheScreen();
    expect(byId('tai-xe-result-value')).toHaveTextContent('328.000 đ');
    expect(byId('tai-xe-per-hour-value')).toHaveTextContent('36.400 đ');
    expect(byId('tai-xe-per-km-value')).toHaveTextContent('2.700 đ');

    await userEvent.press(byId('tai-xe-save'));
    expect(savedDays()['2026-12-11']).toEqual({
      apps: [{ app: 'app-1', name: 'App 1', revenue: 620000, commissionRate: 0.25 }],
      km: 120,
      hours: 9,
      otherCosts: 40000,
      vehicle: VEHICLE,
    });
    expect(byId('tai-xe-save')).toBeDisabled();
    expect(byId('tai-xe-save')).toHaveTextContent('Đã lưu');
    expect(byId('tai-xe-average')).toHaveTextContent('Trung bình 7 ngày: 328.000 đ');
    expect(byId('tai-xe-week-value')).toHaveTextContent('328.000 đ');
    expect(byId('tai-xe-month-value')).toHaveTextContent('328.000 đ');
  });

  it('AC 4: chưa nhập số km thì vẫn tính lãi ngày và ẩn chỉ số mỗi km', async () => {
    await open();
    await fillJourney('');
    // 620.000 − 155.000 − 40.000
    expect(byId('tai-xe-result-value')).toHaveTextContent('425.000 đ');
    expect(byId('tai-xe-per-hour-value')).toHaveTextContent('47.200 đ');
    expect(screen.queryByTestId('tai-xe-per-km')).toBeNull();
    expect(screen.queryByTestId('tai-xe-fuel')).toBeNull();
    expect(byId('tai-xe-no-km')).toBeOnTheScreen();
  });

  it('AC 5: một ngày chỉ có 4 ô nhập, và chỉ doanh thu là bắt buộc để lưu', async () => {
    const { savedDays } = await open();
    // Doanh thu, quãng đường, thời gian chạy, ăn uống gửi xe.
    expect(within(byId('tai-xe-form')).getAllByPlaceholderText('0')).toHaveLength(4);
    expect(screen.queryByTestId('tai-xe-save')).toBeNull();

    await fireEvent.changeText(byId('tai-xe-revenue-app-1'), '300000');
    expect(byId('tai-xe-save')).toBeEnabled();
    await userEvent.press(byId('tai-xe-save'));
    expect(savedDays()['2026-12-11']).toMatchObject({ km: null, hours: null, otherCosts: 0 });
  });

  it('lỗ thì nói rõ là lỗ, có dấu trừ', async () => {
    await open();
    await fireEvent.changeText(byId('tai-xe-revenue-app-1'), '100000');
    await fireEvent.changeText(byId('tai-xe-other'), '200000');
    expect(byId('tai-xe-result')).toHaveTextContent(/Lỗ hôm nay/);
    expect(byId('tai-xe-result-value')).toHaveTextContent('−125.000 đ');
  });

  it('chia sẻ mở màn ảnh với lãi thật và từng khoản trừ', async () => {
    await open();
    await fillJourney();
    await userEvent.press(byId('tai-xe-share'));
    const call = mockPush.mock.calls[0]?.[0] as { pathname: string; params: Record<string, string> };
    expect(call.pathname).toBe('/share');
    const content = fromShareParams(call.params);
    expect(content).toMatchObject({ moduleId: 'tai-xe', headline: { value: '328.000 đ', loss: false } });
    expect(content?.lines.map((line) => line.value)).toEqual(['620.000 đ', '−155.000 đ', '−55.000 đ', '−42.000 đ', '−40.000 đ', '36.400 đ', '2.700 đ']);
  });
});

describe('Tài xế công nghệ: nhiều app (AC 2)', () => {
  const APPS: RideApp[] = [
    { id: 'app-1', name: 'Xe máy', commissionRate: 0.25 },
    { id: 'app-2', name: 'Giao đồ ăn', commissionRate: 0.2 },
  ];

  it('một ngày ghi doanh thu của hai app với mức chiết khấu khác nhau', async () => {
    const { savedDays } = await open({ apps: APPS });
    expect(screen.getByText('Doanh thu Xe máy')).toBeOnTheScreen();
    expect(screen.getByText('Chiết khấu 20%')).toBeOnTheScreen();
    await fireEvent.changeText(byId('tai-xe-revenue-app-1'), '400000');
    await fireEvent.changeText(byId('tai-xe-revenue-app-2'), '220000');
    await fireEvent.changeText(byId('tai-xe-hours'), '9');

    expect(byId('tai-xe-commission-app-1')).toHaveTextContent('−100.000 đ');
    expect(byId('tai-xe-commission-app-2')).toHaveTextContent('−44.000 đ');
    expect(screen.getByText('Chiết khấu Giao đồ ăn')).toBeOnTheScreen();
    expect(byId('tai-xe-result-value')).toHaveTextContent('476.000 đ');

    await userEvent.press(byId('tai-xe-save'));
    expect(savedDays()['2026-12-11']?.apps).toEqual([
      { app: 'app-1', name: 'Xe máy', revenue: 400000, commissionRate: 0.25 },
      { app: 'app-2', name: 'Giao đồ ăn', revenue: 220000, commissionRate: 0.2 },
    ]);
  });

  it('thêm app và mức chiết khấu ở Xe của tôi; app nhớ cho lần sau, ngày đã lưu giữ mức cũ', async () => {
    const saved: DayEntry = { ...day(500000), apps: [{ app: 'app-1', name: 'Xe máy', revenue: 500000, commissionRate: 0.25 }] };
    const { savedApps, savedVehicle } = await open({ apps: [APPS[0] as RideApp], days: { '2026-12-10': saved } });
    await userEvent.press(byId('tai-xe-open-vehicle'));
    expect(byId('tai-xe-rate-app-1')).toHaveDisplayValue('25');
    expect(byId('tai-xe-fuel-price')).toHaveDisplayValue('20.830');

    await fireEvent.changeText(byId('tai-xe-rate-app-1'), '22');
    await fireEvent.changeText(byId('tai-xe-fuel-price'), '21500');
    await userEvent.press(byId('tai-xe-add-app'));
    await fireEvent.changeText(byId('tai-xe-add-sheet-name'), 'Ô tô');
    await userEvent.press(byId('tai-xe-add-sheet-add'));
    expect(byId('tai-xe-rate-app-2')).toHaveDisplayValue('25');
    await fireEvent.changeText(byId('tai-xe-rate-app-2'), '27,5');
    await userEvent.press(byId('tai-xe-vehicle-save'));

    expect(savedApps()).toEqual([
      { id: 'app-1', name: 'Xe máy', commissionRate: 0.22 },
      { id: 'app-2', name: 'Ô tô', commissionRate: 0.275 },
    ]);
    expect(savedVehicle()).toEqual({ ...VEHICLE, fuelPrice: 21500 });
    expect(screen.getByText('Chiết khấu 27,5%')).toBeOnTheScreen();

    // Ngày 10/12 đã lưu với mức 25%: biểu đồ vẫn tính theo mức cũ.
    expect(byId('tai-xe-bar-2026-12-10')).toHaveAccessibleName('Thứ Năm 10/12: lãi thật 375.000 đ');
  });
});

describe('Tài xế công nghệ: biểu đồ 7 ngày (AC 3)', () => {
  it('hiện lãi thật từng ngày và đường trung bình; chạm một cột để mở ngày đó', async () => {
    await open({ days: { '2026-12-06': day(300000), '2026-12-09': day(374000), '2026-12-11': day(328000) } });
    expect(byId('tai-xe-chart')).toHaveAccessibleName('Lãi thật 7 ngày gần nhất, trung bình 334.000 đ mỗi ngày');
    expect(byId('tai-xe-bar-2026-12-05')).toHaveAccessibleName('Thứ Bảy 5/12: chưa ghi');
    expect(byId('tai-xe-bar-2026-12-09')).toHaveAccessibleName('Thứ Tư 9/12: lãi thật 374.000 đ');
    expect(byId('tai-xe-chart-average')).toBeOnTheScreen();
    expect(screen.getByText('Trung bình 334.000 đ')).toBeOnTheScreen();
    // Tuần từ thứ Hai 7/12; tháng 12.
    expect(byId('tai-xe-week-value')).toHaveTextContent('702.000 đ');
    expect(byId('tai-xe-month-value')).toHaveTextContent('1.002.000 đ');

    await userEvent.press(byId('tai-xe-bar-2026-12-09'));
    expect(byId('tai-xe-day-title')).toHaveTextContent('Thứ Tư, 9/12');
    expect(byId('tai-xe-revenue-app-1')).toHaveDisplayValue('374.000');
    expect(byId('tai-xe-save')).toBeDisabled();

    await userEvent.press(byId('tai-xe-next-day'));
    expect(byId('tai-xe-day-title')).toHaveTextContent('Thứ Năm, 10/12');
    await userEvent.press(byId('tai-xe-next-day'));
    expect(byId('tai-xe-day-title')).toHaveTextContent('Hôm nay, 11/12');
    expect(byId('tai-xe-next-day')).toBeDisabled();
  });
});
