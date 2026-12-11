import { fireEvent, render, screen, within } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { makeServices } from '@/test/services';

import { SoGiaScreen } from './screen';

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

async function setup() {
  const services = makeServices();
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={metrics}>
      <services.wrapper>{children}</services.wrapper>
    </SafeAreaProvider>
  );
  await render(<SoGiaScreen />, { wrapper: Wrapper });
  return services;
}

const type = (testID: string, text: string) => fireEvent.changeText(screen.getByTestId(testID), text);
const press = (testID: string) => fireEvent.press(screen.getByTestId(testID));
const el = (testID: string) => screen.getByTestId(testID);

/** Hành trình của story: chai 900 ml giá 32.000 đ và chai 1,5 l giá 49.000 đ. */
async function journey() {
  await type('so-gia-0-price', '32000');
  await type('so-gia-0-amount', '900');
  await type('so-gia-1-price', '49000');
  await type('so-gia-1-amount', '1,5');
  await press('so-gia-1-unit-l');
}

describe('So giá đơn vị', () => {
  it('chưa nhập gì thì nói cần nhập gì', async () => {
    await setup();
    expect(el('so-gia-need-inputs')).toHaveTextContent('Nhập giá và lượng của ít nhất hai gói để so.');
    expect(screen.queryByTestId('so-gia-0-unit-price')).toBeNull();
  });

  it('AC1: hành trình ra 3.556 đ và 3.267 đ mỗi 100 ml, gói B rẻ hơn 8,1%', async () => {
    const services = await setup();
    await journey();
    expect(el('so-gia-0-price')).toHaveDisplayValue('32.000');
    expect(el('so-gia-0-unit-price')).toHaveTextContent('3.556 đ');
    expect(el('so-gia-1-unit-price')).toHaveTextContent('3.267 đ');
    expect(within(el('so-gia-1')).getByText('Mỗi 100 ml')).toBeOnTheScreen();
    expect(el('so-gia-1-tag')).toHaveTextContent('Gói B · rẻ hơn');
    expect(el('so-gia-0-tag')).toHaveTextContent('Gói A');
    expect(el('so-gia-verdict')).toHaveTextContent('Gói B rẻ hơn 8,1%');
    expect(el('so-gia-saving')).toHaveTextContent('Mỗi 100 ml tiết kiệm 289 đ. Chỉ đáng mua gói lớn nếu bạn dùng hết trước hạn.');
    // Chỉ mã module, không số tiền.
    expect(services.analytics.entries()).toEqual([{ event: 'calc_completed', props: { module: 'so-gia' } }]);
  });

  it('AC2: đổi 1,5 l thành 1500 ml ra cùng giá mỗi 100 ml', async () => {
    await setup();
    await journey();
    await type('so-gia-1-amount', '1500');
    await press('so-gia-1-unit-ml');
    expect(el('so-gia-1-unit-price')).toHaveTextContent('3.267 đ');
    expect(el('so-gia-verdict')).toHaveTextContent('Gói B rẻ hơn 8,1%');
  });

  it('AC2: g và kg quy về mỗi 100 g; chỉ chọn được đơn vị cùng loại', async () => {
    await setup();
    await fireEvent.press(within(el('so-gia-dimension')).getByText('g, kg'));
    expect(screen.queryByTestId('so-gia-0-unit-ml')).toBeNull();
    await type('so-gia-0-price', '25000');
    await type('so-gia-0-amount', '500');
    await type('so-gia-1-price', '45000');
    await type('so-gia-1-amount', '1');
    await press('so-gia-1-unit-kg');
    expect(el('so-gia-0-unit-price')).toHaveTextContent('5.000 đ');
    expect(el('so-gia-1-unit-price')).toHaveTextContent('4.500 đ');
    expect(within(el('so-gia-0')).getByText('Mỗi 100 g')).toBeOnTheScreen();
    expect(el('so-gia-verdict')).toHaveTextContent('Gói B rẻ hơn 10%');
  });

  it('AC3: hai gói cùng giá đơn vị thì ghi Bằng nhau', async () => {
    await setup();
    await type('so-gia-0-price', '20000');
    await type('so-gia-0-amount', '500');
    await type('so-gia-1-price', '40000');
    await type('so-gia-1-amount', '1');
    await press('so-gia-1-unit-l');
    expect(el('so-gia-verdict')).toHaveTextContent('Bằng nhau');
    expect(el('so-gia-saving')).toHaveTextContent('Mỗi 100 ml đều ≈4.000 đ, chênh dưới 0,05%. Chọn gói nào cũng được.');
    expect(el('so-gia-0-tag')).toHaveTextContent('Gói A · bằng nhau');
  });

  it('thêm đến 4 gói, gói rẻ nhất so với gói rẻ nhì; bỏ được gói thêm', async () => {
    await setup();
    await journey();
    await press('so-gia-add');
    await press('so-gia-add');
    expect(screen.queryByTestId('so-gia-add')).toBeNull();
    await type('so-gia-3-price', '90000');
    await type('so-gia-3-amount', '3');
    await press('so-gia-3-unit-l');
    expect(el('so-gia-verdict')).toHaveTextContent('Gói D rẻ nhất, hơn Gói B 8,2%');
    expect(el('so-gia-3-tag')).toHaveTextContent('Gói D · rẻ nhất');
    expect(el('so-gia-1-tag')).toHaveTextContent('Gói B · thứ 2');
    await press('so-gia-3-remove');
    await press('so-gia-2-remove');
    expect(screen.queryByTestId('so-gia-2')).toBeNull();
    expect(screen.queryByTestId('so-gia-1-remove')).toBeNull();
    expect(el('so-gia-verdict')).toHaveTextContent('Gói B rẻ hơn 8,1%');
  });
});
