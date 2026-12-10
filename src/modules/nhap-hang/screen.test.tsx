import { fireEvent, render, screen, userEvent, within } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { fromPriceParams } from '@/core/handoff';
import type { SavedRecord } from '@/core/records';
import { makeServices } from '@/test/services';

import { draftOf, fromRecordInputs, newLotState } from './record';
import { LAST_KEY } from './schema';
import { NhapHangScreen } from './screen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
beforeEach(() => mockPush.mockClear());

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

async function setup(options: { records?: SavedRecord[]; recordId?: string; last?: Record<string, number> } = {}) {
  const services = makeServices({ records: options.records });
  if (options.last) services.services.preferences.set(LAST_KEY, options.last);
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={metrics}>
      <services.wrapper>{children}</services.wrapper>
    </SafeAreaProvider>
  );
  const view = await render(<NhapHangScreen recordId={options.recordId} />, { wrapper: Wrapper });
  return { ...services, view };
}

const type = (testID: string, value: string) => fireEvent.changeText(screen.getByTestId(testID), value);
const text = (testID: string) => screen.getByTestId(testID);

/** Hành trình của story: 50 áo, 25 tệ, tỷ giá 3.650 đ, mua hộ 3%, nội địa 30 tệ, 12 kg × 28.000 đ. */
async function shirts() {
  await type('nhap-hang-item-0-quantity', '50');
  await type('nhap-hang-item-0-unitPrice', '25');
  await type('nhap-hang-exchangeRate', '3650');
  await type('nhap-hang-buyingFee', '3');
  await type('nhap-hang-domesticShipping', '30');
  await type('nhap-hang-weight', '12');
  await type('nhap-hang-shippingPerKg', '28000');
}

describe('Nhập hàng: một lô một mặt hàng (AC 1, AC 2)', () => {
  it('chưa nhập gì thì hướng dẫn nhập', async () => {
    await setup();
    expect(text('nhap-hang-need-inputs')).toHaveTextContent('Nhập số lượng, giá và tỷ giá để ra giá vốn.');
  });

  it('hiện từng khoản chi phí, tổng lô và giá vốn mỗi cái như journey', async () => {
    const { analytics } = await setup();
    await shirts();
    expect(text('nhap-hang-cost-goods')).toHaveTextContent('4.562.500 đ');
    expect(text('nhap-hang-cost-goods-caption')).toHaveTextContent('1.250 tệ');
    expect(text('nhap-hang-cost-buying-fee')).toHaveTextContent('136.875 đ');
    expect(text('nhap-hang-cost-buying-fee-caption')).toHaveTextContent('3% tiền hàng');
    expect(text('nhap-hang-cost-domestic')).toHaveTextContent('109.500 đ');
    expect(text('nhap-hang-cost-international')).toHaveTextContent('336.000 đ');
    expect(text('nhap-hang-cost-international-caption')).toHaveTextContent('12 kg × 28.000 đ');
    expect(text('nhap-hang-cost-total')).toHaveTextContent('5.144.875 đ');
    expect(text('nhap-hang-unit-cost')).toHaveTextContent('102.900 đ');
    expect(text('nhap-hang-extra-percent')).toHaveTextContent('+12,8%');
    expect(text('nhap-hang-explain')).toHaveTextContent('Chỉ nhân tỷ giá thì ra 91.250 đ. Phí mua hộ và vận chuyển cộng thêm 11.650 đ mỗi cái.');
    expect(analytics.entries()).toEqual([{ event: 'calc_completed', props: { module: 'nhap-hang' } }]);
  });

  it('chạm "Tính lãi khi bán trên sàn" thì mở Lãi sàn với giá vốn, giá bán để trống', async () => {
    await setup();
    await shirts();
    await userEvent.press(screen.getByRole('button', { name: 'Tính lãi khi bán trên sàn' }));
    const call = mockPush.mock.calls[0]?.[0] as { pathname: string; params: Record<string, string> };
    expect(call.pathname).toBe('/module/[id]');
    expect(call.params.id).toBe('lai-san');
    expect(fromPriceParams(call.params)).toEqual({ price: 0, cost: 102900 });
  });

  it('lưu lô rồi mở lại thì đủ số đã nhập', async () => {
    const { services } = await setup();
    await shirts();
    await userEvent.press(text('nhap-hang-save'));
    await type('save-sheet-name', 'Lô áo thun tháng 11');
    await userEvent.press(text('save-sheet-confirm'));
    const [saved] = services.records.list();
    expect(saved?.moduleId).toBe('nhap-hang');
    expect(saved?.headline).toEqual({ value: 102900, kind: 'amount' });
    expect(saved?.detail).toBe('Giá vốn 102.900 đ mỗi cái');
    const state = fromRecordInputs(saved!.inputs);
    expect(state.items[0]?.texts).toEqual({ quantity: '50', unitPrice: '25', itemWeight: '' });
    expect(state.texts.exchangeRate).toBe('3.650');
    expect(state.texts.buyingFee).toBe('3');
  });
});

describe('Nhập hàng: cân quy đổi (AC 3)', () => {
  it('cân quy đổi lớn hơn cân thật thì tính cước theo cân quy đổi và ghi rõ', async () => {
    await setup();
    await shirts();
    await type('nhap-hang-length', '60');
    await type('nhap-hang-width', '50');
    await type('nhap-hang-height', '40');
    expect(text('nhap-hang-cost-international')).toHaveTextContent('560.000 đ');
    expect(text('nhap-hang-cost-international-caption')).toHaveTextContent(
      'Cân quy đổi 20 kg × 28.000 đ. Lớn hơn cân thật 12 kg nên tính theo cân quy đổi.',
    );
  });

  it('cân quy đổi nhỏ hơn thì giữ cân thật', async () => {
    await setup();
    await shirts();
    await type('nhap-hang-length', '40');
    await type('nhap-hang-width', '30');
    await type('nhap-hang-height', '20');
    expect(text('nhap-hang-cost-international-caption')).toHaveTextContent('12 kg × 28.000 đ');
    expect(screen.getByText('Cân quy đổi 4 kg')).toBeOnTheScreen();
  });
});

describe('Nhập hàng: lô nhiều mặt hàng (AC 4)', () => {
  async function twoItems() {
    await shirts();
    await userEvent.press(text('nhap-hang-add-item'));
    await type('nhap-hang-item-0-name', 'Áo thun');
    await type('nhap-hang-item-1-name', 'Quần short');
    await type('nhap-hang-item-1-quantity', '20');
    await type('nhap-hang-item-1-unitPrice', '60');
  }

  it('mặc định chia chi phí chung theo giá trị, mỗi mặt hàng một giá vốn', async () => {
    await setup();
    await twoItems();
    expect(text('nhap-hang-total')).toHaveTextContent('9.656.275 đ');
    // Áo: 4.562.500 + 136.875 + 227.296 = 4.926.671 → 98.533,42 → 98.600 đ.
    expect(text('nhap-hang-result-item-0-cost')).toHaveTextContent('98.600 đ mỗi cái');
    // Quần: 4.380.000 + 131.400 + 218.204 = 4.729.604 → 236.480,2 → 236.500 đ.
    expect(text('nhap-hang-result-item-1-cost')).toHaveTextContent('236.500 đ mỗi cái');
  });

  it('chọn theo cân nặng: hỏi cân từng mặt hàng rồi chia theo cân', async () => {
    await setup();
    await twoItems();
    await userEvent.press(within(text('nhap-hang-allocation')).getByRole('tab', { name: 'Theo cân nặng' }));
    expect(text('nhap-hang-need-inputs')).toHaveTextContent('Nhập cân nặng từng mặt hàng để chia theo cân nặng.');
    await type('nhap-hang-item-0-itemWeight', '10');
    await type('nhap-hang-item-1-itemWeight', '2');
    // Áo: 4.562.500 + 136.875 + 371.250 = 5.070.625 → 101.412,5 → 101.500 đ.
    expect(text('nhap-hang-result-item-0-cost')).toHaveTextContent('101.500 đ mỗi cái');
    // Quần: 4.380.000 + 131.400 + 74.250 = 4.585.650 → 229.282,5 → 229.300 đ.
    expect(text('nhap-hang-result-item-1-cost')).toHaveTextContent('229.300 đ mỗi cái');
  });

  it('chạm một mặt hàng thì mở Lãi sàn với giá vốn và tên mặt hàng đó', async () => {
    await setup();
    await twoItems();
    await userEvent.press(screen.getByRole('button', { name: 'Tính lãi khi bán trên sàn: Quần short' }));
    const call = mockPush.mock.calls[0]?.[0] as { params: Record<string, string> };
    expect(fromPriceParams(call.params)).toEqual({ name: 'Quần short', price: 0, cost: 236500 });
  });

  it('xóa mặt hàng thứ hai thì về lô một mặt hàng', async () => {
    await setup();
    await twoItems();
    await userEvent.press(text('nhap-hang-item-1-remove'));
    expect(text('nhap-hang-unit-cost')).toHaveTextContent('102.900 đ');
    expect(screen.queryByTestId('nhap-hang-allocation')).toBeNull();
  });

  it('lưu và mở lại giữ tên, cân và cách chia của từng mặt hàng', () => {
    const state = newLotState({});
    const lot = {
      ...state,
      allocation: 'weight' as const,
      items: [
        { name: 'Áo', texts: { quantity: '50', unitPrice: '25', itemWeight: '10' } },
        { name: 'Quần', texts: { quantity: '20', unitPrice: '60,5', itemWeight: '2' } },
      ],
    };
    const back = fromRecordInputs(draftOf('Lô', lot).inputs);
    expect(back.allocation).toBe('weight');
    expect(back.items).toEqual(lot.items);
    expect(draftOf('Lô', lot).headline.kind).toBe('amount');
  });
});

describe('Nhập hàng: nhớ tỷ giá và đơn giá vận chuyển (AC 5)', () => {
  it('lô mới điền sẵn tỷ giá và đơn giá vận chuyển gần nhất', async () => {
    await setup({ last: { exchangeRate: 3650, shippingPerKg: 28000 } });
    expect(text('nhap-hang-exchangeRate').props.value).toBe('3.650');
    expect(text('nhap-hang-shippingPerKg').props.value).toBe('28.000');
    expect(text('nhap-hang-weight').props.value).toBe('');
  });

  it('nhập tỷ giá và đơn giá thì lô sau có sẵn', async () => {
    const { services, view } = await setup();
    await type('nhap-hang-exchangeRate', '3700');
    await type('nhap-hang-shippingPerKg', '30000');
    expect(services.preferences.get(LAST_KEY)).toEqual({ exchangeRate: 3700, shippingPerKg: 30000 });
    await view.unmount();
    await setup({ last: services.preferences.get(LAST_KEY) as Record<string, number> });
    expect(text('nhap-hang-exchangeRate').props.value).toBe('3.700');
  });

  it('mở lại một lô đã lưu thì dùng số của lô đó, không dùng số gần nhất', async () => {
    const draft = draftOf('Lô cũ', { ...newLotState({ exchangeRate: 3500 }) });
    const record: SavedRecord = { ...draft, id: 'old', createdAt: 0, savedAt: 0 };
    await setup({ records: [record], recordId: 'old', last: { exchangeRate: 3650 } });
    expect(text('nhap-hang-exchangeRate').props.value).toBe('3.500');
  });
});
