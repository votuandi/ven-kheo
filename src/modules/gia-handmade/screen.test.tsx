import { fireEvent, render, screen, userEvent, within } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { SavedRecord } from '@/core/records';
import { fromShareParams, hideCost } from '@/core/share';
import { makeServices } from '@/test/services';

import { draftOf, fromRecordInputs } from './record';
import { DEFAULT_TEXTS, LIBRARY_KEY, SETTINGS_KEY, type LibraryItem, type MaterialLine } from './schema';
import { GiaHandmadeScreen } from './screen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
beforeEach(() => mockPush.mockClear());

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

async function setup(options: { records?: SavedRecord[]; recordId?: string; library?: LibraryItem[]; settings?: Record<string, number> } = {}) {
  const services = makeServices({ records: options.records });
  if (options.library) services.services.preferences.set(LIBRARY_KEY, options.library);
  if (options.settings) services.services.preferences.set(SETTINGS_KEY, options.settings);
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={metrics}>
      <services.wrapper>{children}</services.wrapper>
    </SafeAreaProvider>
  );
  await render(<GiaHandmadeScreen recordId={options.recordId} />, { wrapper: Wrapper });
  return services;
}

const type = (testID: string, text: string) => fireEvent.changeText(screen.getByTestId(testID), text);
const chooseUnit = async (control: string, label: string) =>
  userEvent.press(within(screen.getByTestId(control)).getByRole('tab', { name: label }));

type LineInput = { name: string; packPrice: string; packSize: string; packUnit?: string; used: string; usedUnit?: string };

async function addLine({ name, packPrice, packSize, packUnit, used, usedUnit }: LineInput) {
  await userEvent.press(screen.getByTestId('gia-handmade-add-material'));
  await type('material-sheet-name', name);
  await type('material-sheet-packPrice', packPrice);
  await type('material-sheet-packSize', packSize);
  if (packUnit) await chooseUnit('material-sheet-pack-unit', packUnit);
  await type('material-sheet-used', used);
  if (usedUnit) await chooseUnit('material-sheet-used-unit', usedUnit);
  await userEvent.press(screen.getByTestId('material-sheet-done'));
}

/** Hành trình của story: nến thơm 200 g, 4 vật tư 77.000 đ, 20 phút ở 60.000 đ mỗi giờ. */
const filled = (moduleId: string): SavedRecord[] =>
  [1, 2, 3].map((n) => ({ id: `f${n}`, moduleId, name: `Bản ${n}`, createdAt: n, savedAt: n, inputs: {}, headline: { value: 0, kind: 'amount' } }));

async function candle() {
  await addLine({ name: 'Sáp đậu nành', packPrice: '120000', packSize: '1', packUnit: 'kg', used: '200', usedUnit: 'g' });
  await addLine({ name: 'Tinh dầu', packPrice: '200000', packSize: '100', packUnit: 'ml', used: '15' });
  await addLine({ name: 'Hũ thủy tinh', packPrice: '18000', packSize: '1', packUnit: 'cái', used: '1' });
  await addLine({ name: 'Bấc và nhãn', packPrice: '5000', packSize: '1', packUnit: 'cái', used: '1' });
  await type('gia-handmade-laborMinutes', '20');
  await type('gia-handmade-laborRate', '60000');
}

const text = (testID: string) => screen.getByTestId(testID);

function sharedContent() {
  const call = mockPush.mock.calls.at(-1)?.[0] as { pathname: string; params: { content: string } };
  expect(call.pathname).toBe('/share');
  const content = fromShareParams(call.params);
  if (!content) throw new Error('Nội dung chia sẻ sai dạng');
  return content;
}

describe('Giá handmade: chia sẻ kết quả thành ảnh (US-09)', () => {
  beforeEach(() => mockPush.mockClear());

  it('chưa có kết quả thì chưa có nút Chia sẻ', async () => {
    await setup();
    expect(screen.queryByTestId('gia-handmade-share')).toBeNull();
  });

  it('AC 1, AC 3: chạm Chia sẻ mở màn xem trước với đúng giá sỉ, giá lẻ, lãi và các khoản chi phí', async () => {
    await setup();
    await candle();
    await userEvent.press(text('gia-handmade-share'));
    const content = sharedContent();
    expect(content).toMatchObject({
      moduleId: 'gia-handmade',
      title: 'Giá handmade',
      headline: { label: 'Giá lẻ · ×2', value: '213.000 đ', loss: false, secondary: { label: 'Biên lãi', value: '49,9%' } },
    });
    expect(content.lines.map((line) => [line.label, line.value])).toEqual([
      ['Giá sỉ · ×1,5', '160.000 đ'],
      ['Lãi giá sỉ', '+53.300 đ'],
      ['Lãi giá lẻ', '+106.300 đ'],
      ['Vật tư', '−77.000 đ'],
      ['Công làm', '−20.000 đ'],
      ['Chi phí chung', '−9.700 đ'],
    ]);
    // AC 4: ẩn giá vốn thì không còn dòng vật tư; chi phí gộp lại đúng bằng giá vốn, giá và lãi không đổi.
    const hidden = hideCost(content.lines, 'Chi phí khác');
    expect(hidden.map((line) => [line.label, line.value])).toEqual([
      ['Giá sỉ · ×1,5', '160.000 đ'],
      ['Lãi giá sỉ', '+53.300 đ'],
      ['Lãi giá lẻ', '+106.300 đ'],
      ['Chi phí khác', '−106.700 đ'],
    ]);
  });

  it('AC 7: giá lẻ dưới giá vốn thì ảnh mang chữ "Lỗ" và dấu trừ', async () => {
    await setup();
    await candle();
    await type('gia-handmade-retailFactor', '0,5');
    await userEvent.press(text('gia-handmade-share'));
    const content = sharedContent();
    expect(content.headline.loss).toBe(true);
    expect(content.lines.find((line) => line.key === 'retail-profit')).toMatchObject({ label: 'Lỗ giá lẻ', value: expect.stringMatching(/^−/) });
  });
});

describe('Giá handmade: màn tính', () => {
  it('chưa có vật tư và công thì hướng dẫn nhập, chưa có giá', async () => {
    await setup();
    expect(text('gia-handmade-need-inputs')).toHaveTextContent('Thêm vật tư hoặc công làm để ra giá bán.');
    expect(screen.queryByTestId('gia-handmade-save')).toBeNull();
    // Mặc định của story: chi phí chung 10%, hệ số sỉ 1,5, hệ số lẻ 2.
    expect(text('gia-handmade-overhead')).toHaveDisplayValue('10');
    expect(text('gia-handmade-wholesaleFactor')).toHaveDisplayValue('1,5');
    expect(text('gia-handmade-retailFactor')).toHaveDisplayValue('2');
  });

  it('AC 1, AC 2: giá vốn 106.700 đ, giá sỉ 160.000 đ lãi 53.300 đ (33,3%), giá lẻ 213.000 đ lãi 106.300 đ (49,9%)', async () => {
    await setup();
    await candle();
    expect(text('gia-handmade-material-total')).toHaveTextContent('77.000 đ');
    expect(text('gia-handmade-labor-amount')).toHaveTextContent('20.000 đ');
    expect(screen.getByText('Điện, dụng cụ, hao hụt · 9.700 đ')).toBeOnTheScreen();
    expect(text('gia-handmade-unit-cost')).toHaveTextContent('106.700 đ');
    expect(text('gia-handmade-wholesale')).toHaveTextContent(/Giá sỉ · ×1,5/);
    expect(text('gia-handmade-wholesale-price')).toHaveTextContent('160.000 đ');
    expect(text('gia-handmade-wholesale-profit')).toHaveTextContent('Lãi 53.300 đ · 33,3%');
    expect(text('gia-handmade-retail')).toHaveTextContent(/Giá lẻ · ×2/);
    expect(text('gia-handmade-retail-price')).toHaveTextContent('213.000 đ');
    expect(text('gia-handmade-retail-profit')).toHaveTextContent('Lãi 106.300 đ · 49,9%');
  });

  it('AC 3: gói 1 kg giá 120.000 đ, dùng 200 g thì dòng đó là 24.000 đ, ghi rõ gói', async () => {
    await setup();
    await addLine({ name: 'Sáp đậu nành', packPrice: '120000', packSize: '1', packUnit: 'kg', used: '200', usedUnit: 'g' });
    expect(text('gia-handmade-line-0-cost')).toHaveTextContent('24.000 đ');
    expect(text('gia-handmade-line-0')).toHaveTextContent(/200 g · gói 1 kg giá 120.000 đ/);
  });

  it('AC 4: đơn vị lượng dùng chỉ cho cùng loại với gói; đổi gói sang loại khác thì lượng dùng đổi theo', async () => {
    await setup();
    await userEvent.press(screen.getByTestId('gia-handmade-add-material'));
    const units = () => within(text('material-sheet-pack-unit')).getAllByRole('tab');
    expect(units()).toHaveLength(6);
    for (const label of ['g', 'kg', 'ml', 'l', 'cái', 'm']) expect(within(text('material-sheet-pack-unit')).getByText(label)).toBeOnTheScreen();
    await chooseUnit('material-sheet-pack-unit', 'l');
    expect(within(text('material-sheet-used-unit')).getAllByRole('tab')).toHaveLength(2);
    expect(within(text('material-sheet-used-unit')).getByRole('tab', { name: 'ml' })).toBeOnTheScreen();
    expect(within(text('material-sheet-used-unit')).queryByRole('tab', { name: 'g' })).toBeNull();
    await chooseUnit('material-sheet-used-unit', 'ml');
    // Đổi gói sang cái: không còn chọn đơn vị lượng dùng, lượng dùng tính bằng cái.
    await chooseUnit('material-sheet-pack-unit', 'cái');
    expect(screen.queryByTestId('material-sheet-used-unit')).toBeNull();
    await type('material-sheet-name', 'Hũ');
    await type('material-sheet-packPrice', '180000');
    await type('material-sheet-packSize', '10');
    await type('material-sheet-used', '1');
    expect(text('material-sheet-cost')).toHaveTextContent('18.000 đ');
  });

  it('AC 5: thêm, sửa, xóa một dòng thì mọi con số cập nhật ngay', async () => {
    await setup();
    await candle();
    await addLine({ name: 'Ruy băng', packPrice: '20000', packSize: '10', packUnit: 'm', used: '1' });
    expect(text('gia-handmade-material-total')).toHaveTextContent('79.000 đ');
    expect(text('gia-handmade-unit-cost')).toHaveTextContent('108.900 đ');
    // Sửa: hũ rẻ hơn.
    await userEvent.press(text('gia-handmade-line-2'));
    await type('material-sheet-packPrice', '15000');
    await userEvent.press(text('material-sheet-done'));
    expect(text('gia-handmade-line-2-cost')).toHaveTextContent('15.000 đ');
    expect(text('gia-handmade-material-total')).toHaveTextContent('76.000 đ');
    // Xóa ruy băng.
    await userEvent.press(text('gia-handmade-line-4'));
    await userEvent.press(text('material-sheet-delete'));
    expect(screen.queryByTestId('gia-handmade-line-4')).toBeNull();
    expect(text('gia-handmade-material-total')).toHaveTextContent('74.000 đ');
    expect(text('gia-handmade-retail-price')).toHaveTextContent('207.000 đ');
  });

  it('AC 6: vật tư đã nhập vào kho; chọn lại thì giá gói và lượng gói điền sẵn', async () => {
    const services = await setup();
    await addLine({ name: 'Sáp đậu nành', packPrice: '120000', packSize: '1', packUnit: 'kg', used: '200', usedUnit: 'g' });
    expect(services.services.preferences.get(LIBRARY_KEY)).toEqual([expect.objectContaining({ name: 'Sáp đậu nành', packPrice: 120000, packSize: 1, packUnit: 'kg' })]);
    await userEvent.press(screen.getByTestId('gia-handmade-add-material'));
    await type('material-sheet-name', 'sap');
    await userEvent.press(within(text('material-sheet-library')).getByText('Sáp đậu nành'));
    expect(text('material-sheet-name')).toHaveDisplayValue('Sáp đậu nành');
    expect(text('material-sheet-packPrice')).toHaveDisplayValue('120.000');
    expect(text('material-sheet-packSize')).toHaveDisplayValue('1');
    expect(within(text('material-sheet-pack-unit')).getByRole('tab', { name: 'kg' })).toBeSelected();
  });

  it('AC 8: giá công, chi phí chung và hệ số sửa được và nhớ cho sản phẩm sau', async () => {
    const services = await setup();
    await type('gia-handmade-laborRate', '50000');
    await type('gia-handmade-overhead', '12,5');
    await type('gia-handmade-wholesaleFactor', '1,6');
    await type('gia-handmade-retailFactor', '2,2');
    await type('gia-handmade-laborMinutes', '30');
    expect(services.services.preferences.get(SETTINGS_KEY)).toEqual({ laborRate: 50000, overhead: 0.125, wholesaleFactor: 1.6, retailFactor: 2.2 });
    // Sản phẩm mới: mở lại màn tính.
    await screen.rerender(<GiaHandmadeScreen key="next" />);
    expect(text('gia-handmade-laborRate')).toHaveDisplayValue('50.000');
    expect(text('gia-handmade-overhead')).toHaveDisplayValue('12,5');
    expect(text('gia-handmade-wholesaleFactor')).toHaveDisplayValue('1,6');
    expect(text('gia-handmade-retailFactor')).toHaveDisplayValue('2,2');
    expect(text('gia-handmade-laborMinutes')).toHaveDisplayValue('');
  });

  it('AC 9: "Tính lãi khi bán trên sàn" mở Lãi sàn với giá vốn 106.700 đ và giá bán 213.000 đ', async () => {
    await setup();
    await candle();
    await userEvent.press(text('gia-handmade-lai-san'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/module/[id]', params: { id: 'lai-san', price: '213000', cost: '106700' } });
  });

  it('lưu sản phẩm rồi mở lại với đủ dòng vật tư', async () => {
    const services = await setup();
    await candle();
    await userEvent.press(text('gia-handmade-save'));
    await type('save-sheet-name', 'Nến thơm 200 g');
    await userEvent.press(text('save-sheet-confirm'));
    const [saved] = services.services.records.list();
    expect(saved).toMatchObject({ moduleId: 'gia-handmade', name: 'Nến thơm 200 g', detail: 'Giá vốn 106.700 đ', headline: { value: 213000, kind: 'amount' } });
    expect(text('gia-handmade-save')).toHaveTextContent('Đã lưu');
    expect(services.analytics.entries()).toContainEqual({ event: 'record_saved', props: { module: 'gia-handmade' } });
    await screen.rerender(<GiaHandmadeScreen key="reopen" recordId={saved!.id} />);
    expect(screen.getAllByTestId(/^gia-handmade-line-\d$/)).toHaveLength(4);
    expect(text('gia-handmade-retail-price')).toHaveTextContent('213.000 đ');
    // Bấm "Tính lãi" từ bản ghi: tên sản phẩm đi cùng để Lãi sàn gợi ý khi lưu.
    await userEvent.press(text('gia-handmade-lai-san'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/module/[id]', params: { id: 'lai-san', price: '213000', cost: '106700', name: 'Nến thơm 200 g' } });
  });
});

describe('Giá handmade: sửa giá vật tư trong kho (AC 7)', () => {
  const wax: LibraryItem = { id: 'wax', name: 'Sáp đậu nành', packPrice: 120000, packSize: 1, packUnit: 'kg' };
  const waxLine: MaterialLine = { materialId: 'wax', name: 'Sáp đậu nành', packPrice: 120000, packSize: 1, packUnit: 'kg', used: 200, usedUnit: 'g' };
  const product = (id: string, name: string): SavedRecord => ({
    ...draftOf(name, { lines: [waxLine], texts: { ...DEFAULT_TEXTS, laborMinutes: '20', laborRate: '60.000' } }),
    id,
    createdAt: 0,
    savedAt: 0,
  });

  it('hỏi có cập nhật các sản phẩm đang dùng vật tư đó không; đồng ý thì sản phẩm đó tính theo giá mới', async () => {
    const services = await setup({ library: [wax], records: [product('a', 'Nến 200 g'), product('b', 'Nến 100 g')] });
    await userEvent.press(screen.getByTestId('gia-handmade-add-material'));
    await userEvent.press(within(text('material-sheet-library')).getByText('Sáp đậu nành'));
    await type('material-sheet-packPrice', '150000');
    await type('material-sheet-used', '200');
    await chooseUnit('material-sheet-used-unit', 'g');
    await userEvent.press(text('material-sheet-done'));
    expect(text('material-sheet-question')).toHaveTextContent('Giá Sáp đậu nành trong kho đã đổi. 2 sản phẩm đã lưu đang dùng giá cũ.');
    await userEvent.press(text('material-sheet-update'));
    expect(screen.queryByTestId('material-sheet-question')).toBeNull();
    expect(text('gia-handmade-line-0-cost')).toHaveTextContent('30.000 đ');
    for (const record of services.services.records.list()) {
      expect(fromRecordInputs(record.inputs).lines[0]?.packPrice).toBe(150000);
    }
    expect(services.services.preferences.get(LIBRARY_KEY)).toEqual([{ ...wax, packPrice: 150000 }]);
  });

  it('không cập nhật thì sản phẩm đã lưu giữ giá cũ, kho vẫn theo giá mới', async () => {
    const services = await setup({ library: [wax], records: [product('a', 'Nến 200 g')] });
    await userEvent.press(screen.getByTestId('gia-handmade-add-material'));
    await userEvent.press(within(text('material-sheet-library')).getByText('Sáp đậu nành'));
    await type('material-sheet-packPrice', '150000');
    await type('material-sheet-used', '200');
    await chooseUnit('material-sheet-used-unit', 'g');
    await userEvent.press(text('material-sheet-done'));
    await userEvent.press(text('material-sheet-keep'));
    expect(fromRecordInputs(services.services.records.get('a')!.inputs).lines[0]?.packPrice).toBe(120000);
    expect(services.services.preferences.get(LIBRARY_KEY)).toEqual([{ ...wax, packPrice: 150000 }]);
  });

  it('không sản phẩm nào khác dùng vật tư thì không hỏi', async () => {
    await setup({ library: [wax] });
    await userEvent.press(screen.getByTestId('gia-handmade-add-material'));
    await userEvent.press(within(text('material-sheet-library')).getByText('Sáp đậu nành'));
    await type('material-sheet-packPrice', '150000');
    await type('material-sheet-used', '200');
    await chooseUnit('material-sheet-used-unit', 'g');
    await userEvent.press(text('material-sheet-done'));
    expect(screen.queryByTestId('material-sheet-question')).toBeNull();
    expect(text('gia-handmade-line-0-cost')).toHaveTextContent('30.000 đ');
  });
});

describe('Giá handmade: giới hạn bản miễn phí (US-11)', () => {
  it('AC 1: đã có 3 sản phẩm thì lưu thêm mở màn Mua gói, chưa lưu, số còn nguyên', async () => {
    const services = await setup({ records: filled('gia-handmade') });
    await candle();
    await userEvent.press(text('gia-handmade-save'));
    await type('save-sheet-name', 'Nến thơm 200 g');
    await userEvent.press(text('save-sheet-confirm'));
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/purchase', params: { source: 'record-limit', module: 'gia-handmade' } });
    expect(services.services.records.list()).toHaveLength(3);
    expect(text('gia-handmade-retail-price')).toHaveTextContent('213.000 đ');
  });
});
