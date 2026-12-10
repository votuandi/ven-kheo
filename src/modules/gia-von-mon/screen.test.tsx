import { fireEvent, render, screen, userEvent, within } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { LibraryItem, MaterialLine } from '@/core/materials';
import type { SavedRecord } from '@/core/records';
import { fromShareParams } from '@/core/share';
import { makeServices } from '@/test/services';

import { subDishId } from './library';
import { draftOf, fromRecordInputs } from './record';
import { DEFAULT_TEXTS, EMPTY_STATE, LIBRARY_KEY } from './schema';
import { GiaVonMonScreen } from './screen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
beforeEach(() => mockPush.mockClear());

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

async function setup(options: { records?: SavedRecord[]; recordId?: string; library?: LibraryItem[] } = {}) {
  const services = makeServices({ records: options.records });
  if (options.library) services.services.preferences.set(LIBRARY_KEY, options.library);
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={metrics}>
      <services.wrapper>{children}</services.wrapper>
    </SafeAreaProvider>
  );
  await render(<GiaVonMonScreen recordId={options.recordId} />, { wrapper: Wrapper });
  return services;
}

const type = (testID: string, value: string) => fireEvent.changeText(screen.getByTestId(testID), value);
const text = (testID: string) => screen.getByTestId(testID);
const chooseUnit = async (control: string, label: string) => userEvent.press(within(text(control)).getByRole('tab', { name: label }));

type LineInput = { name: string; packPrice: string; packSize: string; packUnit?: string; used: string; usedUnit?: string };

async function addLine({ name, packPrice, packSize, packUnit, used, usedUnit }: LineInput) {
  await userEvent.press(text('gia-von-mon-add-ingredient'));
  await type('material-sheet-name', name);
  await type('material-sheet-packPrice', packPrice);
  await type('material-sheet-packSize', packSize);
  if (packUnit) await chooseUnit('material-sheet-pack-unit', packUnit);
  await type('material-sheet-used', used);
  if (usedUnit) await chooseUnit('material-sheet-used-unit', usedUnit);
  await userEvent.press(text('material-sheet-done'));
}

/** Hành trình của story: trà sữa trân châu M, 4 nguyên liệu 8.000 đ, hao hụt 5%, bao bì 1.800 đ. */
async function milkTea() {
  await addLine({ name: 'Trà đen', packPrice: '150000', packSize: '500', used: '8' });
  await addLine({ name: 'Bột kem', packPrice: '90000', packSize: '1', packUnit: 'kg', used: '30', usedUnit: 'g' });
  await addLine({ name: 'Đường', packPrice: '25000', packSize: '1', packUnit: 'kg', used: '20', usedUnit: 'g' });
  await addLine({ name: 'Trân châu', packPrice: '60000', packSize: '1', packUnit: 'kg', used: '40', usedUnit: 'g' });
  await type('gia-von-mon-waste', '5');
  await type('gia-von-mon-packaging', '1800');
}

const line = (materialId: string, name: string, packPrice: number, packSize: number, packUnit: MaterialLine['packUnit'], used: number, usedUnit = packUnit): MaterialLine => ({
  materialId,
  name,
  packPrice,
  packSize,
  packUnit,
  used,
  usedUnit,
});

const TEA: LibraryItem = { id: 'tea', name: 'Trà đen', packPrice: 150000, packSize: 500, packUnit: 'g' };

const dish = (id: string, name: string, lines: MaterialLine[], extra: Partial<typeof EMPTY_STATE> = {}): SavedRecord => ({
  ...draftOf(name, { ...EMPTY_STATE, lines, ...extra }),
  id,
  createdAt: 0,
  savedAt: 0,
});

describe('Giá vốn món: tính giá vốn (AC 1 đến AC 3, AC 5)', () => {
  it('chưa có nguyên liệu thì hướng dẫn nhập', async () => {
    await setup();
    expect(text('gia-von-mon-need-inputs')).toHaveTextContent('Thêm nguyên liệu để ra giá vốn.');
    expect(screen.queryByTestId('gia-von-mon-save')).toBeNull();
  });

  it('AC 1, AC 5: 2.400 + 2.700 + 500 + 2.400 đ, hao hụt 5%, bao bì 1.800 đ ra giá vốn 10.200 đ; g quy đổi từ gói kg', async () => {
    await setup();
    await milkTea();
    expect(text('gia-von-mon-line-1-cost')).toHaveTextContent('2.700 đ');
    expect(text('gia-von-mon-line-1')).toHaveTextContent('30 g · gói 1 kg giá 90.000 đ', { exact: false });
    expect(text('gia-von-mon-ingredient-total')).toHaveTextContent('8.000 đ');
    expect(text('gia-von-mon-costs')).toHaveTextContent('Của nguyên liệu · 400 đ', { exact: false });
    expect(text('gia-von-mon-unit-cost')).toHaveTextContent('10.200 đ');
    expect(text('gia-von-mon-need-price')).toBeTruthy();
  });

  it('AC 5: định lượng theo ml và cái', async () => {
    await setup();
    await addLine({ name: 'Sữa tươi', packPrice: '40000', packSize: '1', packUnit: 'l', used: '100', usedUnit: 'ml' });
    await addLine({ name: 'Ly nhựa', packPrice: '50000', packSize: '100', packUnit: 'cái', used: '1' });
    expect(text('gia-von-mon-line-0-cost')).toHaveTextContent('4.000 đ');
    expect(text('gia-von-mon-line-1-cost')).toHaveTextContent('500 đ');
  });

  it('AC 2: giá bán 30.000 đ: tỷ lệ giá vốn 34%, lãi gộp 19.800 đ; bật app giao đồ ăn 25% thì 12.300 đ', async () => {
    await setup();
    await milkTea();
    await type('gia-von-mon-price', '30000');
    expect(text('gia-von-mon-cost-ratio')).toHaveTextContent('34%');
    expect(text('gia-von-mon-in-store-profit')).toHaveTextContent('+19.800 đ');
    expect(screen.queryByTestId('gia-von-mon-via-channel')).toBeNull();
    await fireEvent(text('gia-von-mon-channel-switch'), 'valueChange', true);
    await type('gia-von-mon-commission', '25');
    expect(text('gia-von-mon-via-channel')).toHaveTextContent('App giao đồ ăn · −25%', { exact: false });
    expect(text('gia-von-mon-via-channel-profit')).toHaveTextContent('+12.300 đ');
    expect(text('gia-von-mon-in-store-profit')).toHaveTextContent('+19.800 đ');
  });

  it('AC 3: tỷ lệ giá vốn mục tiêu 30% thì giá bán gợi ý 34.000 đ', async () => {
    await setup();
    await milkTea();
    expect(text('gia-von-mon-target')).toHaveDisplayValue('30');
    expect(text('gia-von-mon-suggested')).toHaveTextContent('Muốn tỷ lệ giá vốn 30%: bán 34.000 đ');
  });

  it('bán dưới giá vốn thì ghi chữ "Lỗ" và dấu trừ', async () => {
    await setup();
    await milkTea();
    await type('gia-von-mon-price', '10000');
    expect(text('gia-von-mon-in-store')).toHaveTextContent('−200 đ', { exact: false });
    expect(text('gia-von-mon-in-store')).toHaveTextContent('Lỗ mỗi phần', { exact: false });
  });

  it('lưu món rồi mở lại với đủ nguyên liệu; chia sẻ đúng số đang hiện', async () => {
    const services = await setup();
    await milkTea();
    await type('gia-von-mon-price', '30000');
    await userEvent.press(text('gia-von-mon-save'));
    await type('save-sheet-name', 'Trà sữa trân châu M');
    await userEvent.press(text('save-sheet-confirm'));
    const [saved] = services.services.records.list();
    expect(saved).toMatchObject({ moduleId: 'gia-von-mon', name: 'Trà sữa trân châu M', detail: 'Giá vốn 10.200 đ', headline: { value: 10200, kind: 'amount' } });
    expect(services.analytics.entries()).toContainEqual({ event: 'record_saved', props: { module: 'gia-von-mon' } });
    expect(services.services.preferences.get(LIBRARY_KEY)).toHaveLength(4);
    await screen.rerender(<GiaVonMonScreen key="reopen" recordId={saved!.id} />);
    expect(screen.getAllByTestId(/^gia-von-mon-line-\d$/)).toHaveLength(4);
    expect(text('gia-von-mon-unit-cost')).toHaveTextContent('10.200 đ');
    expect(text('gia-von-mon-save')).toHaveTextContent('Đã lưu');
    await userEvent.press(text('gia-von-mon-share'));
    const call = mockPush.mock.calls.at(-1)?.[0] as { pathname: string; params: { content: string } };
    const content = fromShareParams(call.params);
    expect(content).toMatchObject({ moduleId: 'gia-von-mon', title: 'Trà sữa trân châu M', headline: { value: '30.000 đ', secondary: { value: '34%' } } });
    expect(content?.lines.map((l) => [l.key, l.value])).toEqual([
      ['gross-profit', '+19.800 đ'],
      ['ingredients', '−8.000 đ'],
      ['waste', '−400 đ'],
      ['packaging', '−1.800 đ'],
    ]);
  });
});

describe('Giá vốn món: đổi giá trong kho (AC 4)', () => {
  const teaLine = (used: number) => line('tea', 'Trà đen', 150000, 500, 'g', used);

  it('đổi giá gói trà: mọi món dùng trà tính lại và app liệt kê các món đó', async () => {
    const services = await setup({
      library: [TEA],
      records: [dish('a', 'Trà sữa trân châu M', [teaLine(8)]), dish('b', 'Trà chanh', [teaLine(5)]), dish('c', 'Cà phê sữa', [line('cf', 'Cà phê', 200000, 1, 'kg', 20, 'g')])],
    });
    await userEvent.press(text('gia-von-mon-add-ingredient'));
    await userEvent.press(within(text('material-sheet-library')).getByText('Trà đen'));
    await type('material-sheet-packPrice', '200000');
    await type('material-sheet-used', '8');
    await userEvent.press(text('material-sheet-done'));
    expect(text('gia-von-mon-updated-hint')).toHaveTextContent('Giá Trà đen trong kho đã đổi. Đã tính lại giá vốn của 2 món đã lưu:');
    expect(within(text('gia-von-mon-updated-list')).getByText('Trà sữa trân châu M')).toBeTruthy();
    expect(within(text('gia-von-mon-updated-list')).getByText('Trà chanh')).toBeTruthy();
    expect(within(text('gia-von-mon-updated-list')).queryByText('Cà phê sữa')).toBeNull();
    const records = services.services.records;
    expect(records.get('a')?.headline.value).toBe(3200);
    expect(records.get('b')?.headline.value).toBe(2000);
    expect(records.get('c')?.headline.value).toBe(4000);
    expect(services.services.preferences.get(LIBRARY_KEY)).toEqual([{ ...TEA, packPrice: 200000 }]);
    await userEvent.press(text('gia-von-mon-updated-done'));
    expect(screen.queryByTestId('gia-von-mon-updated-hint')).toBeNull();
    expect(text('gia-von-mon-line-0-cost')).toHaveTextContent('3.200 đ');
  });

  it('món đang mở cũng cập nhật và vẫn là "Đã lưu"', async () => {
    const services = await setup({ library: [TEA], records: [dish('a', 'Trà chanh', [teaLine(5)])], recordId: 'a' });
    await userEvent.press(text('gia-von-mon-line-0'));
    await type('material-sheet-packPrice', '200000');
    await userEvent.press(text('material-sheet-done'));
    expect(text('gia-von-mon-updated-list')).toHaveTextContent('Trà chanh', { exact: false });
    await userEvent.press(text('gia-von-mon-updated-done'));
    expect(text('gia-von-mon-unit-cost')).toHaveTextContent('2.000 đ');
    expect(text('gia-von-mon-save')).toHaveTextContent('Đã lưu');
    expect(fromRecordInputs(services.services.records.get('a')!.inputs).lines[0]?.packPrice).toBe(200000);
  });

  it('không món nào dùng nguyên liệu thì không liệt kê', async () => {
    await setup({ library: [TEA] });
    await userEvent.press(text('gia-von-mon-add-ingredient'));
    await userEvent.press(within(text('material-sheet-library')).getByText('Trà đen'));
    await type('material-sheet-packPrice', '200000');
    await type('material-sheet-used', '8');
    await userEvent.press(text('material-sheet-done'));
    expect(screen.queryByTestId('gia-von-mon-updated-hint')).toBeNull();
    expect(text('gia-von-mon-line-0-cost')).toHaveTextContent('3.200 đ');
  });
});

describe('Giá vốn món: món làm thành phần (AC 6)', () => {
  // Trân châu nấu sẵn: mẻ 2 kg giá vốn 65.000 đ.
  const pearl = dish('p', 'Trân châu đã nấu', [line('pearl', 'Trân châu', 60000, 1, 'kg', 1), line('sugar', 'Đường', 25000, 1, 'kg', 200, 'g')], {
    texts: { ...DEFAULT_TEXTS, yieldSize: '2' },
    yieldUnit: 'kg',
  });

  it('chọn món đã lưu làm thành phần: giá theo giá vốn cả mẻ, không sửa giá gói', async () => {
    const services = await setup({ records: [pearl] });
    await userEvent.press(text('gia-von-mon-add-ingredient'));
    expect(text('material-sheet-library')).toHaveTextContent('Món đã lưu · mẻ 2 kg giá vốn 65.000 đ', { exact: false });
    await userEvent.press(within(text('material-sheet-library')).getByText('Trân châu đã nấu'));
    expect(text('material-sheet-fixed-pack')).toBeTruthy();
    expect(screen.queryByTestId('material-sheet-packPrice')).toBeNull();
    await type('material-sheet-used', '40');
    await chooseUnit('material-sheet-used-unit', 'g');
    await userEvent.press(text('material-sheet-done'));
    expect(text('gia-von-mon-line-0-cost')).toHaveTextContent('1.300 đ');
    expect(text('gia-von-mon-line-0')).toHaveTextContent('40 g · món, mẻ 2 kg giá vốn 65.000 đ', { exact: false });
    // Món không vào kho nguyên liệu.
    expect(services.services.preferences.get(LIBRARY_KEY)).toBeUndefined();
  });

  it('tối đa 2 cấp: món đã dùng món khác không hiện làm thành phần', async () => {
    const milk = dish('m', 'Trà sữa trân châu M', [line(subDishId('p'), 'Trân châu đã nấu', 65000, 2, 'kg', 40, 'g')]);
    await setup({ records: [pearl, milk] });
    await userEvent.press(text('gia-von-mon-add-ingredient'));
    expect(within(text('material-sheet-library')).getByText('Trân châu đã nấu')).toBeTruthy();
    expect(within(text('material-sheet-library')).queryByText('Trà sữa trân châu M')).toBeNull();
  });

  const milk = dish('m', 'Trà sữa trân châu M', [line(subDishId('p'), 'Trân châu đã nấu', 65000, 2, 'kg', 40, 'g')]);
  const lemon = dish('l', 'Trà chanh', [line('tea', 'Trà đen', 150000, 500, 'g', 5)]);
  const dryPearl: LibraryItem = { id: 'pearl', name: 'Trân châu', packPrice: 60000, packSize: 1, packUnit: 'kg' };

  it('món đang là thành phần thì không nhận thêm món nào', async () => {
    await setup({ records: [pearl, milk, lemon], recordId: 'p' });
    await userEvent.press(text('gia-von-mon-add-ingredient'));
    expect(screen.queryByTestId('material-sheet-library')).toBeNull();
  });

  it('đổi giá nguyên liệu của món thành phần thì món dùng nó cũng tính lại', async () => {
    const services = await setup({ library: [dryPearl], records: [pearl, milk, lemon], recordId: 'p' });
    await userEvent.press(text('gia-von-mon-line-0'));
    await type('material-sheet-packPrice', '80000');
    await userEvent.press(text('material-sheet-done'));
    expect(text('gia-von-mon-updated-list')).toHaveTextContent('Trân châu đã nấu', { exact: false });
    expect(text('gia-von-mon-updated-list')).toHaveTextContent('Trà sữa trân châu M', { exact: false });
    // Mẻ 85.000 đ / 2 kg, dùng 40 g = 1.700 đ.
    expect(services.services.records.get('m')?.headline.value).toBe(1700);
  });

  it('lưu đè món thành phần thì món dùng nó tính lại theo giá vốn mới', async () => {
    const services = await setup({ records: [pearl, milk], recordId: 'p' });
    // Thêm 15.000 đ bao bì cho cả mẻ: 80.000 đ / 2 kg, dùng 40 g = 1.600 đ.
    await type('gia-von-mon-packaging', '15000');
    await userEvent.press(text('gia-von-mon-save'));
    await userEvent.press(text('save-sheet-overwrite'));
    expect(services.services.records.get('p')?.headline.value).toBe(80000);
    expect(services.services.records.get('m')?.headline.value).toBe(1600);
  });
});
