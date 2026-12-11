import { fireEvent, render, screen, userEvent } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { fromQuoteLinesParams } from '@/core/handoff';
import { makeServices } from '@/test/services';

import { MODULE_ID } from './schema';
import { DuToanScreen } from './screen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
beforeEach(() => mockPush.mockClear());

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

async function setup(recordId?: string, services = makeServices()) {
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={metrics}>
      <services.wrapper>{children}</services.wrapper>
    </SafeAreaProvider>
  );
  await render(<DuToanScreen recordId={recordId} />, { wrapper: Wrapper });
  return services;
}

const type = (testID: string, text: string) => fireEvent.changeText(screen.getByTestId(testID), text);
const byId = (testID: string) => screen.getByTestId(testID);
const pickJob = (name: string) => userEvent.press(screen.getByRole('tab', { name }));

/** Bước 1 của hành trình: lát nền phòng 4 × 5 m, gạch 60 × 60 cm, hộp 4 viên giá 320.000 đ. */
async function floorJourney() {
  await type('du-toan-length', '5');
  await type('du-toan-width', '4');
  await type('du-toan-tileLengthCm', '60');
  await type('du-toan-tileWidthCm', '60');
  await type('du-toan-tilesPerBox', '4');
  await type('du-toan-boxPrice', '320000');
}

/** Bước 3: sơn tường chu vi 18 m, cao 3 m, trừ cửa 4 m², 2 lớp, thùng 5 lít giá 650.000 đ. */
async function paintJourney() {
  await pickJob('Sơn');
  await type('du-toan-perimeter', '18');
  await type('du-toan-height', '3');
  await type('du-toan-openingsArea', '4');
  await type('du-toan-litresPerCan', '5');
  await type('du-toan-canPrice', '650000');
}

describe('Dự toán sửa nhà: từng loại việc', () => {
  it('chưa nhập gì thì nói cần nhập gì; có bốn loại việc', async () => {
    await setup();
    expect(screen.getAllByRole('tab')).toHaveLength(4);
    for (const name of ['Lát nền', 'Ốp tường', 'Sơn', 'Bê tông']) expect(screen.getByRole('tab', { name })).toBeOnTheScreen();
    expect(byId('du-toan-need-inputs')).toHaveTextContent('Nhập kích thước và vật tư để xem cần mua bao nhiêu.');
    expect(screen.queryByTestId('du-toan-add')).toBeNull();
  });

  it('AC1, AC3: nền 20 m², gạch 60 × 60, hao hụt 5% ra 59 viên, 15 hộp 4 viên, tiền gạch 4.800.000 đ', async () => {
    await setup();
    await floorJourney();
    expect(byId('du-toan-measure')).toHaveTextContent('20 m²');
    expect(byId('du-toan-wasteRate')).toHaveDisplayValue('5');
    expect(byId('du-toan-big')).toHaveTextContent('15 hộp');
    expect(byId('du-toan-hint')).toHaveTextContent('59 viên, đã làm tròn lên. Dư 1 viên.');
    expect(byId('du-toan-cost')).toHaveTextContent('4.800.000 đ');
  });

  it('AC2: tường 54 m² trừ cửa 4 m², 2 lớp, phủ 10 m² mỗi lít ra 10 lít', async () => {
    await setup();
    await paintJourney();
    expect(byId('du-toan-measure')).toHaveTextContent('50 m²');
    expect(byId('du-toan-coats')).toHaveDisplayValue('2');
    expect(byId('du-toan-coverageM2PerLitre')).toHaveDisplayValue('10');
    expect(byId('du-toan-big')).toHaveTextContent('10 lít');
    expect(byId('du-toan-hint')).toHaveTextContent('2 thùng 5 lít, đã làm tròn lên. 50 m² sau khi trừ cửa, 2 lớp.');
    expect(byId('du-toan-cost')).toHaveTextContent('1.300.000 đ');
  });

  it('ốp tường: trừ cửa rồi ra số hộp', async () => {
    await setup();
    await pickJob('Ốp tường');
    await type('du-toan-wallLength', '10');
    await type('du-toan-height', '2,7');
    await type('du-toan-openingsArea', '3');
    await type('du-toan-tileLengthCm', '30');
    await type('du-toan-tileWidthCm', '60');
    await type('du-toan-tilesPerBox', '8');
    expect(byId('du-toan-measure')).toHaveTextContent('24 m²');
    expect(byId('du-toan-big')).toHaveTextContent('18 hộp');
    expect(byId('du-toan-hint')).toHaveTextContent('140 viên, đã làm tròn lên. Dư 4 viên.');
  });

  it('bê tông: sàn 5 × 4 m dày 10 cm ra 15 bao xi măng với hao hụt 2% mặc định', async () => {
    await setup();
    await pickJob('Bê tông');
    await type('du-toan-length', '5');
    await type('du-toan-width', '4');
    await type('du-toan-thicknessCm', '10');
    expect(byId('du-toan-measure')).toHaveTextContent('2,04 m³');
    // 2,04 × 350 = 714 kg, bao 50 kg: 14,28 làm tròn lên 15 bao.
    expect(byId('du-toan-big')).toHaveTextContent('15 bao xi măng');
    expect(byId('du-toan-hint')).toHaveTextContent('Cát 1 m³, đá 1,9 m³ cho 2,04 m³ bê tông.');
  });

  it('AC5: diện tích cửa lớn hơn diện tích tường thì báo lỗi, không ra số', async () => {
    await setup();
    await pickJob('Sơn');
    await type('du-toan-perimeter', '18');
    await type('du-toan-height', '3');
    await type('du-toan-openingsArea', '60');
    expect(byId('du-toan-openings-error')).toHaveTextContent('Diện tích cửa lớn hơn diện tích tường. Nhập lại diện tích cửa.');
    expect(screen.queryByTestId('du-toan-big')).toBeNull();
    expect(screen.queryByTestId('du-toan-add')).toBeNull();
  });
});

describe('Dự toán sửa nhà: định mức (AC 4)', () => {
  it('hiện giá trị đang dùng; sửa thì hiện mặc định và nút khôi phục; khôi phục thì về mặc định', async () => {
    await setup();
    await floorJourney();
    expect(byId('du-toan-norm-wasteRate')).toHaveTextContent('Định mức mặc định, sửa được', { exact: false });
    expect(screen.queryByTestId('du-toan-restore-wasteRate')).toBeNull();

    await type('du-toan-wasteRate', '10');
    expect(byId('du-toan-norm-wasteRate')).toHaveTextContent('Đã sửa, mặc định 5%', { exact: false });
    // 20 ÷ 0,36 × 1,1 = 61,1 nên 62 viên, 16 hộp.
    expect(byId('du-toan-big')).toHaveTextContent('16 hộp');

    await userEvent.press(screen.getByRole('button', { name: 'Khôi phục Hao hụt về 5%' }));
    expect(byId('du-toan-wasteRate')).toHaveDisplayValue('5');
    expect(byId('du-toan-big')).toHaveTextContent('15 hộp');
    expect(screen.queryByTestId('du-toan-restore-wasteRate')).toBeNull();
  });

  it('mọi định mức của bê tông đều hiện giá trị và khôi phục được', async () => {
    await setup();
    await pickJob('Bê tông');
    for (const [key, value, shown] of [
      ['wasteRate', '2', '2%'],
      ['cementKgPerM3', '350', '350 kg'],
      ['sandM3PerM3', '0,48', '0,48 m³'],
      ['stoneM3PerM3', '0,9', '0,9 m³'],
      ['cementBagKg', '50', '50 kg'],
    ] as const) {
      expect(byId(`du-toan-${key}`)).toHaveDisplayValue(value);
      await type(`du-toan-${key}`, '1');
      expect(byId(`du-toan-norm-${key}`)).toHaveTextContent(`mặc định ${shown}`, { exact: false });
      await userEvent.press(byId(`du-toan-restore-${key}`));
      expect(byId(`du-toan-${key}`)).toHaveDisplayValue(value);
    }
  });
});

describe('Dự toán sửa nhà: cộng nhiều việc rồi chuyển sang Báo giá', () => {
  it('hành trình: thêm lát nền vào dự toán, nhập sơn, chuyển cả hai sang Báo giá', async () => {
    await setup();
    await floorJourney();
    await userEvent.press(byId('du-toan-add'));
    expect(byId('du-toan-item-0')).toHaveTextContent('Lát nền gạch 60 × 60 cm', { exact: false });
    expect(byId('du-toan-item-0')).toHaveTextContent('15 hộp', { exact: false });
    expect(byId('du-toan-estimate-total')).toHaveTextContent('4.800.000 đ');
    // Kích thước xóa trắng để nhập phòng tiếp theo; giữ cỡ gạch và giá.
    expect(byId('du-toan-length')).toHaveDisplayValue('');
    expect(byId('du-toan-tileLengthCm')).toHaveDisplayValue('60');

    await paintJourney();
    await userEvent.press(byId('du-toan-to-quote'));
    const call = mockPush.mock.calls.at(-1)?.[0] as { pathname: string; params: Record<string, string> };
    expect(call.pathname).toBe('/module/[id]');
    expect(call.params.id).toBe('bao-gia');
    expect(fromQuoteLinesParams(call.params)).toEqual([
      { name: 'Gạch lát nền 60 × 60 cm', unit: 'hộp', quantity: 15, unitPrice: 320000 },
      { name: 'Sơn tường (thùng 5 lít)', unit: 'thùng', quantity: 2, unitPrice: 650000 },
    ]);
  });

  it('cộng hai phòng lát nền thành một dự toán; bỏ một việc khỏi dự toán', async () => {
    await setup();
    await floorJourney();
    await userEvent.press(byId('du-toan-add'));
    await type('du-toan-length', '3');
    await type('du-toan-width', '3');
    await userEvent.press(byId('du-toan-add'));
    // 9 ÷ 0,36 × 1,05 = 26,25 nên 27 viên, 7 hộp.
    expect(byId('du-toan-item-1')).toHaveTextContent('7 hộp', { exact: false });
    expect(byId('du-toan-estimate-total')).toHaveTextContent('7.040.000 đ');
    await userEvent.press(screen.getAllByRole('button', { name: 'Bỏ Lát nền gạch 60 × 60 cm khỏi dự toán' })[0]!);
    expect(screen.queryByTestId('du-toan-item-1')).toBeNull();
    expect(byId('du-toan-estimate-total')).toHaveTextContent('2.240.000 đ');
  });

  it('lưu dự toán rồi mở lại giữ nguyên việc đã thêm và số đang nhập', async () => {
    const services = await setup();
    await floorJourney();
    await userEvent.press(byId('du-toan-add'));
    await paintJourney();
    await userEvent.press(byId('du-toan-save'));
    await type('save-sheet-name', 'Phòng khách nhà chị Hoa');
    await userEvent.press(byId('save-sheet-confirm'));
    const [record] = services.services.records.list();
    expect(record).toMatchObject({ moduleId: MODULE_ID, name: 'Phòng khách nhà chị Hoa', headline: { value: 6100000, kind: 'amount' } });

    await screen.unmount();
    await setup(record!.id, services);
    expect(byId('du-toan-item-0')).toHaveTextContent('15 hộp', { exact: false });
    expect(byId('du-toan-big')).toHaveTextContent('10 lít');
  });
});
