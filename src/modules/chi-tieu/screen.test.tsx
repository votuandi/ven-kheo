import { fireEvent, render, screen, userEvent, within } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { makeServices } from '@/test/services';

import { readBook } from './ledger';
import { BOOK_KEY, type ExpenseBook } from './schema';
import { ChiTieuScreen } from './screen';

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };
const NOW = new Date(2026, 11, 11, 14, 0).getTime();

async function open(book?: ExpenseBook, params?: Record<string, string>) {
  const built = makeServices({ now: () => NOW });
  const { preferences } = built.services;
  if (book) preferences.set(BOOK_KEY, book);
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={metrics}>
      <built.wrapper>{children}</built.wrapper>
    </SafeAreaProvider>
  );
  await render(<ChiTieuScreen params={params} />, { wrapper: Wrapper });
  return { ...built, saved: () => readBook(preferences.get(BOOK_KEY)) };
}

const byId = (testID: string) => screen.getByTestId(testID);

describe('Quản lý chi tiêu', () => {
  it('tạo nhóm chi tiêu, tạo tags, thêm khoản chi đầy đủ trường và xóa có hoàn tác', async () => {
    const { saved } = await open();
    expect(byId('chi-tieu-empty')).toBeTruthy();

    // Tạo nhóm chi tiêu và tags
    await userEvent.press(byId('chi-tieu-open-taxonomy'));
    await fireEvent.changeText(byId('chi-tieu-tax-cat-input'), 'Ăn uống');
    await userEvent.press(byId('chi-tieu-tax-cat-add'));
    await fireEvent.changeText(byId('chi-tieu-tax-tag-input'), 'Công việc');
    await userEvent.press(byId('chi-tieu-tax-tag-add'));
    await userEvent.press(byId('chi-tieu-taxonomy-done'));

    expect(saved().categories).toHaveLength(1);
    expect(saved().tags).toHaveLength(1);
    const catId = saved().categories[0]!.id;
    const tagId = saved().tags[0]!.id;

    // Tạo khoản chi tiêu đầy đủ
    await userEvent.press(byId('chi-tieu-add-expense'));
    await fireEvent.changeText(byId('chi-tieu-form-title'), 'Cơm trưa văn phòng');
    await fireEvent.changeText(byId('chi-tieu-form-amount'), '65000');
    await fireEvent.changeText(byId('chi-tieu-form-location'), 'Quán Cơm Tấm Q1');
    await fireEvent.changeText(byId('chi-tieu-form-note'), 'Ăn cùng đối tác');
    await userEvent.press(byId(`chi-tieu-form-tag-${tagId}`));
    await userEvent.press(byId('chi-tieu-form-save'));

    expect(saved().items).toHaveLength(1);
    const created = saved().items[0]!;
    expect(created.title).toBe('Cơm trưa văn phòng');
    expect(created.amount).toBe(65000);
    expect(created.categoryId).toBe(catId);
    expect(created.tagIds).toEqual([tagId]);
    expect(created.location).toBe('Quán Cơm Tấm Q1');
    expect(created.note).toBe('Ăn cùng đối tác');

    expect(byId('chi-tieu-month-total')).toHaveTextContent('65.000 đ');
    expect(byId(`chi-tieu-item-${created.id}`)).toHaveTextContent(/Cơm trưa văn phòng/);
    expect(byId(`chi-tieu-item-${created.id}`)).toHaveTextContent(/Quán Cơm Tấm Q1/);
    expect(byId(`chi-tieu-item-${created.id}`)).toHaveTextContent(/Công việc/);

    // Xóa và hoàn tác
    await userEvent.press(byId(`chi-tieu-delete-${created.id}`));
    expect(saved().items).toHaveLength(0);
    await userEvent.press(byId('chi-tieu-undo-button'));
    expect(saved().items).toHaveLength(1);
  });

  it('dashboard thống kê và đối chiếu cho cả 5 chu kỳ: ngày, tuần, tháng, quý, năm', async () => {
    const seeded: ExpenseBook = {
      categories: [
        { id: 'c1', name: 'Ăn uống' },
        { id: 'c2', name: 'Đi lại' },
      ],
      tags: [{ id: 't1', name: 'Cần thiết' }],
      items: [
        { id: 'i1', title: 'Ăn sáng', amount: 50000, categoryId: 'c1', tagIds: ['t1'], note: '', location: 'Q1', at: new Date(2026, 11, 11, 8, 0).getTime() },
        { id: 'i2', title: 'Đổ xăng', amount: 100000, categoryId: 'c2', tagIds: [], note: '', location: 'Q3', at: new Date(2026, 11, 10, 9, 0).getTime() },
        { id: 'i3', title: 'Tiền nhà T11', amount: 3000000, categoryId: 'c1', tagIds: ['t1'], note: '', location: '', at: new Date(2026, 10, 5, 10, 0).getTime() },
        { id: 'i4', title: 'Sửa xe Q3', amount: 500000, categoryId: 'c2', tagIds: [], note: '', location: '', at: new Date(2026, 7, 15, 10, 0).getTime() },
        { id: 'i5', title: 'Chi năm 2025', amount: 1000000, categoryId: 'c1', tagIds: [], note: '', location: '', at: new Date(2025, 5, 10, 10, 0).getTime() },
      ],
    };

    await open(seeded);
    // Chuyển sang tab Thống kê
    await userEvent.press(screen.getByRole('tab', { name: 'Thống kê' }));

    expect(byId('chi-tieu-dashboard')).toBeTruthy();
    // Mặc định tháng 12/2026 = 150.000 đ (so với T11 = 3.000.000 đ)
    expect(byId('chi-tieu-period-label')).toHaveTextContent('12/2026');
    expect(byId('chi-tieu-dash-total')).toHaveTextContent('150.000 đ');
    expect(byId('chi-tieu-dash-prev-total')).toHaveTextContent('3.000.000 đ');

    // Chuyển sang Hàng ngày: 11/12 = 50.000 đ vs 10/12 = 100.000 đ
    await userEvent.press(byId('chi-tieu-period-day'));
    expect(byId('chi-tieu-period-label')).toHaveTextContent('11/12/2026');
    expect(byId('chi-tieu-dash-total')).toHaveTextContent('50.000 đ');
    expect(byId('chi-tieu-dash-prev-total')).toHaveTextContent('100.000 đ');

    // Chuyển sang Hàng tuần: 07/12 – 13/12 = 150.000 đ
    await userEvent.press(byId('chi-tieu-period-week'));
    expect(byId('chi-tieu-period-label')).toHaveTextContent('07/12 – 13/12');
    expect(byId('chi-tieu-dash-total')).toHaveTextContent('150.000 đ');

    // Chuyển sang Hằng quý: Q4/2026 = 3.150.000 đ vs Q3/2026 = 500.000 đ
    await userEvent.press(byId('chi-tieu-period-quarter'));
    expect(byId('chi-tieu-period-label')).toHaveTextContent('Q4/2026');
    expect(byId('chi-tieu-dash-total')).toHaveTextContent('3.150.000 đ');
    expect(byId('chi-tieu-dash-prev-total')).toHaveTextContent('500.000 đ');

    // Chuyển sang Hằng năm: 2026 = 3.650.000 đ vs 2025 = 1.000.000 đ
    await userEvent.press(byId('chi-tieu-period-year'));
    expect(byId('chi-tieu-period-label')).toHaveTextContent('2026');
    expect(byId('chi-tieu-dash-total')).toHaveTextContent('3.650.000 đ');
    expect(byId('chi-tieu-dash-prev-total')).toHaveTextContent('1.000.000 đ');

    // Lùi về năm trước (2025)
    await userEvent.press(byId('chi-tieu-period-prev'));
    expect(byId('chi-tieu-period-label')).toHaveTextContent('2025');
    expect(byId('chi-tieu-dash-total')).toHaveTextContent('1.000.000 đ');
  });

  it('bộ lọc nhóm và tag: không có nút Mọi nhóm/Mọi tag, mặc định không chọn (hiện tất cả), chạm lại để bỏ chọn', async () => {
    const seeded: ExpenseBook = {
      categories: [
        { id: 'c1', name: 'Ăn uống' },
        { id: 'c2', name: 'Đi lại' },
      ],
      tags: [{ id: 't1', name: 'Cần thiết' }],
      items: [
        { id: 'i1', title: 'Ăn sáng', amount: 50000, categoryId: 'c1', tagIds: ['t1'], note: '', location: '', at: NOW },
        { id: 'i2', title: 'Đổ xăng', amount: 100000, categoryId: 'c2', tagIds: [], note: '', location: '', at: NOW - 1000 },
      ],
    };

    await open(seeded);
    expect(screen.queryByTestId('chi-tieu-filter-cat-all')).toBeNull();
    expect(screen.queryByTestId('chi-tieu-filter-tag-all')).toBeNull();
    expect(byId('chi-tieu-item-i1')).toBeTruthy();
    expect(byId('chi-tieu-item-i2')).toBeTruthy();

    await userEvent.press(byId('chi-tieu-filter-cat-c1'));
    expect(byId('chi-tieu-item-i1')).toBeTruthy();
    expect(screen.queryByTestId('chi-tieu-item-i2')).toBeNull();

    // Chạm lại nhóm đang chọn để bỏ lọc -> hiện lại tất cả
    await userEvent.press(byId('chi-tieu-filter-cat-c1'));
    expect(byId('chi-tieu-item-i1')).toBeTruthy();
    expect(byId('chi-tieu-item-i2')).toBeTruthy();

    await userEvent.press(byId('chi-tieu-filter-tag-t1'));
    expect(byId('chi-tieu-item-i1')).toBeTruthy();
    expect(screen.queryByTestId('chi-tieu-item-i2')).toBeNull();

    // Chạm lại tag đang chọn để bỏ lọc -> hiện lại tất cả
    await userEvent.press(byId('chi-tieu-filter-tag-t1'));
    expect(byId('chi-tieu-item-i2')).toBeTruthy();
  });

  it('ghi khoản thu từ lịch: vào đúng ngày đang chọn, hiện dòng thu và chi, không tính vào tổng chi', async () => {
    const { saved } = await open({
      categories: [{ id: 'c1', name: 'Ăn uống' }],
      tags: [],
      items: [{ id: 'i1', title: 'Ăn sáng', amount: 50000, categoryId: 'c1', tagIds: [], note: '', location: '', at: new Date(2026, 11, 5, 8, 0).getTime() }],
    });
    await userEvent.press(screen.getByRole('tab', { name: 'Lịch' }));
    // Phần chọn tháng nằm trong cùng thẻ với lưới lịch.
    expect(within(byId('chi-tieu-calendar-card')).getByTestId('chi-tieu-calendar-nav-label')).toHaveTextContent('12/2026');
    expect(byId('chi-tieu-calendar-expense-5')).toHaveTextContent('−50.000');
    expect(byId('chi-tieu-calendar-income-5')).toHaveTextContent('');

    await userEvent.press(byId('chi-tieu-calendar-day-5'));
    await userEvent.press(byId('chi-tieu-calendar-add'));
    await userEvent.press(screen.getByRole('tab', { name: 'Khoản thu' }));
    await fireEvent.changeText(byId('chi-tieu-form-title'), 'Tiền lương');
    await fireEvent.changeText(byId('chi-tieu-form-amount'), '12500000');
    await userEvent.press(byId('chi-tieu-form-save'));

    expect(saved().items[1]).toMatchObject({ kind: 'income', amount: 12500000, categoryId: '', at: new Date(2026, 11, 5, 14, 0).getTime() });
    expect(byId('chi-tieu-calendar-income-5')).toHaveTextContent('+12,5tr');
    // Ô lịch rút gọn, chi tiết ngày hiện đủ số tiền.
    expect(byId('chi-tieu-calendar-detail-income')).toHaveTextContent('+12.500.000 đ');
    expect(byId('chi-tieu-calendar-detail-expense')).toHaveTextContent('−50.000 đ');

    await userEvent.press(screen.getByRole('tab', { name: 'Thu chi' }));
    expect(byId('chi-tieu-month-total')).toHaveTextContent('50.000 đ');
  });

  it('nút < và > chuyển tháng trước và tháng sau, qua cả năm', async () => {
    await open({
      categories: [],
      tags: [],
      items: [{ id: 'i1', title: 'Tiền nhà', amount: 3000000, categoryId: '', tagIds: [], note: '', location: '', at: new Date(2026, 10, 30, 8, 0).getTime() }],
    });
    await userEvent.press(screen.getByRole('tab', { name: 'Lịch' }));
    await userEvent.press(byId('chi-tieu-calendar-nav-prev'));
    expect(byId('chi-tieu-calendar-nav-label')).toHaveTextContent('11/2026');
    expect(byId('chi-tieu-calendar-expense-30')).toHaveTextContent('−3tr');
    expect(screen.queryByTestId('chi-tieu-calendar-day-31')).toBeNull();
    await userEvent.press(byId('chi-tieu-calendar-nav-next'));
    await userEvent.press(byId('chi-tieu-calendar-nav-next'));
    expect(byId('chi-tieu-calendar-nav-label')).toHaveTextContent('01/2027');
  });

  it('mở sẵn tab Lịch khi tham số điều hướng yêu cầu, tham số lạ thì mở danh sách', async () => {
    await open(undefined, { tab: 'calendar' });
    expect(byId('chi-tieu-calendar')).toBeOnTheScreen();
    await screen.unmount();
    await open(undefined, { tab: 'khong-co' });
    expect(byId('chi-tieu-list-view')).toBeOnTheScreen();
  });
});
