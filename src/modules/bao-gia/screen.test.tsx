import { fireEvent, render, screen, userEvent, within } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { fromDocumentParams } from '@/core/document';
import { toQuoteLineParams, toQuoteLinesParams } from '@/core/handoff';
import { createMemoryEntitlements } from '@/core/entitlements';
import type { SavedRecord } from '@/core/records';
import { makeServices } from '@/test/services';

import { quoteOfRecord, draftOf } from './record';
import { newQuote } from './quote';
import { COUNTER_KEY, CUSTOMERS_KEY, MODULE_ID, PRICE_CATEGORIES_KEY, PRICE_LIST_KEY, type Customer, type PriceCategory, type PriceItem, type Quote } from './schema';
import { BaoGiaScreen } from './screen';

const mockPush = jest.fn();
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, replace: mockReplace }) }));
beforeEach(() => {
  mockPush.mockClear();
  mockReplace.mockClear();
});

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };
const DAY = 86_400_000;
const ISSUED = new Date(2026, 10, 11, 9).getTime();

const PRICES: PriceItem[] = [
  { id: 'clean', name: 'Vệ sinh máy lạnh treo tường', unit: 'máy', unitPrice: 150000 },
  { id: 'gas', name: 'Nạp gas R32', unit: 'lần', unitPrice: 350000 },
  { id: 'cap', name: 'Thay tụ quạt', unit: 'cái', unitPrice: 180000 },
];
const HOA: Customer = { id: 'hoa', name: 'Chị Hoa', phone: '0903 000 000', address: '12 Lê Văn Sỹ, Quận 3' };

function quoteRecord(id: string, quote: Quote, createdAt = 1): SavedRecord {
  return { id, createdAt, savedAt: createdAt, ...draftOf(quote) };
}

type Setup = { records?: SavedRecord[]; recordId?: string; params?: Record<string, string>; prices?: PriceItem[]; customers?: Customer[]; counter?: number; paid?: boolean; time?: number };

async function setup({ records, recordId, params, prices, customers, counter, paid = false, time = ISSUED }: Setup = {}) {
  let clock = time;
  const services = makeServices({ records, entitlements: createMemoryEntitlements(paid ? ['all'] : []), now: () => clock });
  const { preferences } = services.services;
  if (prices) preferences.set(PRICE_LIST_KEY, prices);
  if (customers) preferences.set(CUSTOMERS_KEY, customers);
  if (counter !== undefined) preferences.set(COUNTER_KEY, counter);
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={metrics}>
      <services.wrapper>{children}</services.wrapper>
    </SafeAreaProvider>
  );
  await render(<BaoGiaScreen recordId={recordId} params={params} />, { wrapper: Wrapper });
  return { ...services, setTime: (next: number) => (clock = next) };
}

const byId = (testID: string) => screen.getByTestId(testID);
const saved = (services: ReturnType<typeof makeServices>['services'], id: string) => quoteOfRecord(services.records.get(id)!);
const lastPush = () => mockPush.mock.calls.at(-1)?.[0] as { pathname: string; params: Record<string, string> };

describe('Báo giá: lập báo giá', () => {
  it('AC1: hành trình chị Hoa: chọn khách, chạm 3 hạng mục, giảm 30.000 đ ra tạm tính 830.000 đ, tổng 800.000 đ', async () => {
    const { services } = await setup({ records: [quoteRecord('q', newQuote(12, ISSUED))], recordId: 'q', prices: PRICES, customers: [HOA] });
    expect(byId('bao-gia-meta')).toHaveTextContent('Báo giá số 0012 · 11/11/2026');

    await userEvent.press(byId('bao-gia-customer-open'));
    await userEvent.press(byId('bao-gia-customer-hoa'));
    expect(byId('bao-gia-title')).toHaveTextContent('Chị Hoa');

    await userEvent.press(byId('bao-gia-add-item'));
    await userEvent.press(byId('bao-gia-price-clean'));
    await userEvent.press(byId('bao-gia-price-clean'));
    await userEvent.press(byId('bao-gia-price-gas'));
    await userEvent.press(byId('bao-gia-price-cap'));
    expect(byId('bao-gia-price-qty-clean')).toHaveTextContent('2');
    await userEvent.press(byId('bao-gia-price-done'));

    expect(byId('bao-gia-line-0')).toHaveTextContent(/2 máy × 150\.000 đ/);
    expect(byId('bao-gia-line-0-amount')).toHaveTextContent('300.000 đ');
    await fireEvent.changeText(byId('bao-gia-discount'), '30000');
    expect(byId('bao-gia-subtotal')).toHaveTextContent('830.000 đ');
    expect(byId('bao-gia-total')).toHaveTextContent('800.000 đ');
    expect(byId('bao-gia-valid-days')).toHaveDisplayValue('7');
    expect(screen.getByText('Đến 18/11/2026')).toBeOnTheScreen();

    // Tự lưu: bản ghi có đủ hạng mục, khách và tổng.
    const quote = saved(services, 'q');
    expect(quote.customer).toEqual(HOA);
    expect(quote.lines.map((line) => line.quantity)).toEqual([2, 1, 1]);
    expect(services.records.get('q')?.headline).toEqual({ value: 800000, kind: 'amount' });
    expect(services.records.get('q')?.name).toBe('Chị Hoa');

    // Xuất PDF: báo giá đúng tổng, chuyển sang đã gửi.
    await userEvent.press(byId('bao-gia-export'));
    const push = lastPush();
    expect(push.pathname).toBe('/document');
    const doc = fromDocumentParams(push.params);
    expect(doc).toMatchObject({ kind: 'quote', number: '0012', customer: 'Chị Hoa', adjustments: [{ label: 'Giảm giá', amount: -30000 }] });
    expect(saved(services, 'q').status).toBe('sent');
  });

  it('giảm theo phần trăm tính trên tạm tính', async () => {
    const quote = { ...newQuote(1, ISSUED), lines: [{ priceItemId: null, name: 'Sơn', unit: 'm²', quantity: 10, unitPrice: 50000 }] };
    await setup({ records: [quoteRecord('q', quote)], recordId: 'q' });
    await userEvent.press(within(byId('bao-gia-discount-kind')).getByRole('tab', { name: 'Phần trăm' }));
    await fireEvent.changeText(byId('bao-gia-discount'), '10');
    expect(byId('bao-gia-total')).toHaveTextContent('450.000 đ');
    expect(screen.getByText('Giảm 50.000 đ')).toBeOnTheScreen();
  });

  it('AC2: sửa đơn giá trong báo giá không đổi bảng giá gốc; bật cập nhật thì bảng giá đổi', async () => {
    const quote = { ...newQuote(1, ISSUED), lines: [{ priceItemId: 'gas', name: 'Nạp gas R32', unit: 'lần', quantity: 1, unitPrice: 350000 }] };
    const { services } = await setup({ records: [quoteRecord('q', quote)], recordId: 'q', prices: PRICES });
    await userEvent.press(byId('bao-gia-line-0'));
    await fireEvent.changeText(byId('bao-gia-line-price'), '320000');
    await userEvent.press(byId('bao-gia-line-done'));
    expect(byId('bao-gia-line-0-amount')).toHaveTextContent('320.000 đ');
    expect(services.preferences.get(PRICE_LIST_KEY)).toEqual(PRICES);

    await userEvent.press(byId('bao-gia-line-0'));
    await fireEvent.changeText(byId('bao-gia-line-price'), '300000');
    await fireEvent(byId('bao-gia-line-update-list'), 'valueChange', true);
    await userEvent.press(byId('bao-gia-line-done'));
    expect(services.preferences.get(PRICE_LIST_KEY)).toEqual([PRICES[0], { ...PRICES[1], unitPrice: 300000 }, PRICES[2]]);
    expect(saved(services, 'q').lines[0]?.unitPrice).toBe(300000);
  });

  it('bảng giá trống: chọn bộ mẫu chỉ hiển thị mẫu đó (không tự thêm vào bảng giá), tự thêm hạng mục mới vào bảng giá và báo giá', async () => {
    const { services } = await setup({ records: [quoteRecord('q', newQuote(1, ISSUED))], recordId: 'q' });
    await userEvent.press(byId('bao-gia-add-item'));
    expect(byId('bao-gia-price-empty')).toBeOnTheScreen();
    await userEvent.press(byId('bao-gia-template-dien-lanh'));
    expect(byId('bao-gia-price-row-mau-dien-lanh-cleanWall')).toHaveTextContent(/150\.000 đ \/ máy/);
    // Chọn bộ mẫu không tự ghi vào Bảng giá của tôi
    expect(services.preferences.get(PRICE_LIST_KEY)).toBeUndefined();
    // Chạm lại bộ mẫu đang chọn để quay về Bảng giá của tôi
    await userEvent.press(byId('bao-gia-template-dien-lanh'));
    expect(byId('bao-gia-price-empty')).toBeOnTheScreen();

    await fireEvent.changeText(byId('bao-gia-price-name'), 'Kiểm tra máy');
    await fireEvent.changeText(byId('bao-gia-price-unit'), 'lần');
    await fireEvent.changeText(byId('bao-gia-price-price'), '100000');
    await userEvent.press(byId('bao-gia-price-add'));
    await userEvent.press(byId('bao-gia-price-done'));
    expect(byId('bao-gia-line-0')).toHaveTextContent(/Kiểm tra máy/);
    expect((services.preferences.get(PRICE_LIST_KEY) as unknown[]).length).toBe(1);
  });

  it('bảng giá: nút (-) đặt cạnh nút (+) với số lượng ở giữa', async () => {
    const { services } = await setup({ records: [quoteRecord('q', newQuote(1, ISSUED))], recordId: 'q', prices: PRICES });
    await userEvent.press(byId('bao-gia-add-item'));
    expect(byId('bao-gia-price-qty-clean')).toHaveTextContent('0');
    await userEvent.press(byId('bao-gia-price-clean'));
    await userEvent.press(byId('bao-gia-price-clean'));
    expect(byId('bao-gia-price-qty-clean')).toHaveTextContent('2');

    await userEvent.press(byId('bao-gia-price-minus-clean'));
    expect(byId('bao-gia-price-qty-clean')).toHaveTextContent('1');

    await userEvent.press(byId('bao-gia-price-minus-clean'));
    expect(byId('bao-gia-price-qty-clean')).toHaveTextContent('0');
    await userEvent.press(byId('bao-gia-price-done'));
    expect(saved(services, 'q').lines).toHaveLength(0);
  });

  it('AC4: "Đã thu tiền" chuyển thành phiếu thu giữ nguyên hạng mục và ghi ngày thu', async () => {
    const quote = { ...newQuote(12, ISSUED), customer: HOA, status: 'accepted' as const, lines: [{ priceItemId: 'gas', name: 'Nạp gas R32', unit: 'lần', quantity: 1, unitPrice: 350000 }] };
    const { services } = await setup({ records: [quoteRecord('q', quote)], recordId: 'q', time: ISSUED + 3 * DAY });
    await userEvent.press(byId('bao-gia-collect'));
    const doc = fromDocumentParams(lastPush().params);
    expect(doc).toMatchObject({ kind: 'receipt', number: '0012', issuedAt: ISSUED + 3 * DAY, lines: [{ name: 'Nạp gas R32', quantity: 1, amount: 350000 }] });
    expect(saved(services, 'q')).toMatchObject({ status: 'paid', paidAt: ISSUED + 3 * DAY });
    expect(screen.getByText('Đã thu ngày 14/11/2026')).toBeOnTheScreen();
    expect(byId('bao-gia-collect')).toHaveTextContent('Phiếu thu');
  });

  it('đổi trạng thái bằng thanh trạng thái', async () => {
    const { services } = await setup({ records: [quoteRecord('q', newQuote(1, ISSUED))], recordId: 'q' });
    await userEvent.press(within(byId('bao-gia-status')).getByRole('tab', { name: 'Khách đồng ý' }));
    expect(saved(services, 'q').status).toBe('accepted');
    expect(services.records.get('q')?.detail).toBe('Số 0001 · Khách đồng ý');
  });

  it('AC6: bản miễn phí lưu tối đa 3 khách; khách thứ 4 mở màn Mua gói', async () => {
    const three = ['a', 'b', 'c'].map((id) => ({ ...HOA, id, name: `Khách ${id}` }));
    const { services } = await setup({ records: [quoteRecord('q', newQuote(1, ISSUED))], recordId: 'q', customers: three });
    await userEvent.press(byId('bao-gia-customer-open'));
    expect(byId('bao-gia-customer-quota')).toHaveTextContent('Bản miễn phí lưu tối đa 3 khách.');
    await fireEvent.changeText(byId('bao-gia-customer-name'), 'Anh Tú');
    await userEvent.press(byId('bao-gia-customer-save'));
    expect(lastPush()).toEqual({ pathname: '/purchase', params: { source: 'record-limit', module: MODULE_ID } });
    expect(services.preferences.get(CUSTOMERS_KEY)).toHaveLength(3);
  });

  it('thêm khách mới thì lưu vào danh bạ và chọn cho báo giá', async () => {
    const { services } = await setup({ records: [quoteRecord('q', newQuote(1, ISSUED))], recordId: 'q' });
    await userEvent.press(byId('bao-gia-customer-open'));
    await fireEvent.changeText(byId('bao-gia-customer-name'), 'Anh Tú');
    await fireEvent.changeText(byId('bao-gia-customer-phone'), '0909 111 222');
    await userEvent.press(byId('bao-gia-customer-save'));
    expect(byId('bao-gia-title')).toHaveTextContent('Anh Tú');
    expect(services.preferences.get(CUSTOMERS_KEY)).toEqual([expect.objectContaining({ name: 'Anh Tú', phone: '0909 111 222' })]);
  });

  it('báo giá không còn thì báo không mở được', async () => {
    await setup({ recordId: 'mat' });
    expect(screen.getByText('Không mở được báo giá này.')).toBeOnTheScreen();
  });
});

describe('Báo giá: danh sách', () => {
  const list = () => [
    quoteRecord('q1', { ...newQuote(1, ISSUED), customer: HOA, status: 'sent' }, 1),
    quoteRecord('q2', { ...newQuote(2, ISSUED), customer: { ...HOA, id: 'lan', name: 'Anh Lân' }, status: 'paid', paidAt: ISSUED }, 2),
  ];

  it('AC5: lọc theo trạng thái và tìm theo tên khách', async () => {
    await setup({ records: list(), paid: true });
    expect(byId('bao-gia-row-q1')).toBeOnTheScreen();
    expect(byId('bao-gia-row-q2')).toHaveTextContent(/Số 0002 · Đã thu tiền/);
    await userEvent.press(byId('bao-gia-filter-paid'));
    expect(screen.queryByTestId('bao-gia-row-q1')).toBeNull();
    expect(byId('bao-gia-row-q2')).toBeOnTheScreen();
    await userEvent.press(byId('bao-gia-filter-all'));
    await fireEvent.changeText(byId('bao-gia-search'), 'hoa');
    expect(byId('bao-gia-row-q1')).toBeOnTheScreen();
    expect(screen.queryByTestId('bao-gia-row-q2')).toBeNull();
    await fireEvent.changeText(byId('bao-gia-search'), 'Minh');
    expect(byId('bao-gia-no-match')).toBeOnTheScreen();
  });

  it('AC3: số báo giá tăng liên tục, không cấp lại số đã xóa', async () => {
    // Đã cấp tới số 3, báo giá số 3 đã bị xóa.
    const { services } = await setup({ records: list(), counter: 3, paid: true });
    await userEvent.press(byId('bao-gia-create'));
    const push = lastPush();
    expect(push).toMatchObject({ pathname: '/module/[id]', params: { id: MODULE_ID } });
    expect(saved(services, push.params.record!).number).toBe(4);
    await userEvent.press(byId('bao-gia-create'));
    expect(saved(services, lastPush().params.record!).number).toBe(5);
    expect(services.preferences.get(COUNTER_KEY)).toBe(5);
  });

  it('AC3: báo giá trùng số (nhân bản ở Đã lưu) nhận số mới', async () => {
    const records = [...list(), quoteRecord('copy', { ...newQuote(1, ISSUED) }, 9)];
    const { services } = await setup({ records, counter: 2, paid: true });
    expect(saved(services, 'copy').number).toBe(3);
    expect(saved(services, 'q1').number).toBe(1);
    expect(services.preferences.get(COUNTER_KEY)).toBe(3);
  });

  it('AC6: bản miễn phí lưu tối đa 3 báo giá; báo giá thứ 4 mở màn Mua gói', async () => {
    const records = [...list(), quoteRecord('q3', newQuote(3, ISSUED), 3)];
    const { services } = await setup({ records });
    expect(byId('bao-gia-quota')).toHaveTextContent('3/3 báo giá miễn phí');
    await userEvent.press(byId('bao-gia-create'));
    expect(lastPush()).toEqual({ pathname: '/purchase', params: { source: 'record-limit', module: MODULE_ID } });
    expect(services.records.list()).toHaveLength(3);
  });

  it('nút Bảng giá mở sheet quản lý Bảng giá của tôi: chạm để sửa tại chỗ, kéo xóa, và quản lý nhóm', async () => {
    const { services } = await setup({ records: list(), prices: PRICES, paid: true });
    await userEvent.press(byId('bao-gia-manage-prices'));
    expect(byId('bao-gia-price-manager-sheet')).toBeOnTheScreen();
    expect(byId('bao-gia-manager-item-clean')).toHaveTextContent(/Vệ sinh máy lạnh treo tường/);

    // Chạm trực tiếp vào hạng mục để sửa ngay tại chỗ + gắn nhóm Điện lạnh
    await userEvent.press(byId('bao-gia-manager-item-clean'));
    expect(byId('bao-gia-manager-inline-edit')).toBeOnTheScreen();
    await fireEvent.changeText(byId('bao-gia-manager-edit-price'), '180000');
    await userEvent.press(byId('bao-gia-manager-edit-cat-dien-lanh'));
    await userEvent.press(byId('bao-gia-manager-edit-save'));
    expect((services.preferences.get(PRICE_LIST_KEY) as PriceItem[]).find((item) => item.id === 'clean')).toMatchObject({
      unitPrice: 180000,
      categoryId: 'dien-lanh',
    });

    // Xóa một hạng mục qua nút Xóa sau khi kéo trái
    await userEvent.press(byId('bao-gia-manager-delete-gas'));
    expect((services.preferences.get(PRICE_LIST_KEY) as PriceItem[]).some((item) => item.id === 'gas')).toBe(false);

    // Quản lý nhóm: thêm, sửa, xóa nhóm
    await userEvent.press(byId('bao-gia-category-manage'));
    await fireEvent.changeText(byId('bao-gia-category-new-name'), 'Mộc nội thất');
    await userEvent.press(byId('bao-gia-category-add'));
    expect((services.preferences.get(PRICE_CATEGORIES_KEY) as PriceCategory[]).some((c) => c.name === 'Mộc nội thất')).toBe(true);

    await userEvent.press(byId('bao-gia-category-row-son-sua'));
    await fireEvent.changeText(byId('bao-gia-category-edit-input-son-sua'), 'Sơn nước & chống thấm');
    await userEvent.press(byId('bao-gia-category-edit-save-son-sua'));
    expect((services.preferences.get(PRICE_CATEGORIES_KEY) as PriceCategory[]).find((c) => c.id === 'son-sua')?.name).toBe('Sơn nước & chống thấm');

    await userEvent.press(byId('bao-gia-category-delete-dien-nuoc'));
    expect((services.preferences.get(PRICE_CATEGORIES_KEY) as PriceCategory[]).some((c) => c.id === 'dien-nuoc')).toBe(false);
    await userEvent.press(byId('bao-gia-category-manage'));

    // Thêm hạng mục mới kèm nhóm
    await fireEvent.changeText(byId('bao-gia-manager-name'), 'Tháo lắp máy lạnh');
    await fireEvent.changeText(byId('bao-gia-manager-unit'), 'bộ');
    await fireEvent.changeText(byId('bao-gia-manager-price'), '400000');
    await userEvent.press(byId('bao-gia-manager-add-cat-dien-lanh'));
    await userEvent.press(byId('bao-gia-manager-save'));
    expect(
      (services.preferences.get(PRICE_LIST_KEY) as PriceItem[]).some(
        (item) => item.name === 'Tháo lắp máy lạnh' && item.unitPrice === 400000 && item.categoryId === 'dien-lanh',
      ),
    ).toBe(true);
  });
});

describe('Báo giá: nhận hạng mục từ Giá công freelancer (US-18, AC 4)', () => {
  const params = { id: MODULE_ID, ...toQuoteLineParams({ name: 'Thiết kế logo quán cà phê', unit: 'dự án', unitPrice: 8280000 }) };

  it('tạo đúng một báo giá mới có đúng một hạng mục mang tên dự án và giá đã tính, rồi mở báo giá đó', async () => {
    const { services } = await setup({ params, counter: 4 });
    const quotes = services.records.list().filter((record) => record.moduleId === MODULE_ID);
    expect(quotes).toHaveLength(1);
    const quote = quoteOfRecord(quotes[0]!);
    expect(quote.number).toBe(5);
    expect(quote.lines).toEqual([{ priceItemId: null, name: 'Thiết kế logo quán cà phê', unit: 'dự án', quantity: 1, unitPrice: 8280000 }]);
    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith({ pathname: '/module/[id]', params: { id: MODULE_ID, record: quotes[0]!.id } });
    await screen.rerender(<BaoGiaScreen params={params} />);
    expect(services.records.list().filter((record) => record.moduleId === MODULE_ID)).toHaveLength(1);
  });

  it('mở từ Trang chủ thì không tạo báo giá', async () => {
    const { services } = await setup();
    expect(services.records.list()).toHaveLength(0);
    expect(mockReplace).not.toHaveBeenCalled();
  });
});

describe('Báo giá: nhận nhiều hạng mục từ Dự toán sửa nhà (US-19)', () => {
  const lines = [
    { name: 'Gạch lát nền 60 × 60 cm', unit: 'hộp', quantity: 15, unitPrice: 320000 },
    { name: 'Sơn tường 2 lớp', unit: 'thùng', quantity: 2, unitPrice: 650000 },
  ];

  it('tạo một báo giá mới có đủ các hạng mục kèm số lượng rồi mở báo giá đó', async () => {
    const { services } = await setup({ params: { id: MODULE_ID, ...toQuoteLinesParams(lines) } });
    const quotes = services.records.list().filter((record) => record.moduleId === MODULE_ID);
    expect(quotes).toHaveLength(1);
    expect(quoteOfRecord(quotes[0]!).lines).toEqual(lines.map((line) => ({ priceItemId: null, ...line })));
    expect(mockReplace).toHaveBeenCalledWith({ pathname: '/module/[id]', params: { id: MODULE_ID, record: quotes[0]!.id } });
  });
});
