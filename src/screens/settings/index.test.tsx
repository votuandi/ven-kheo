import { act, fireEvent, render, screen, userEvent, within } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Alert, type AlertButton } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ANALYTICS_CONSENT_KEY, analyticsAllowed, createLocalAnalytics, withConsent } from '@/core/analytics';
import { BACKUP_FORMAT, parseBackup } from '@/core/backup';
import { CSV_BOM } from '@/core/csv';
import { createMemoryEntitlements, type PackId } from '@/core/entitlements';
import { createMemoryKeyValueStore } from '@/core/fee-config';
import { bundledFeeTable, formatFeeDate } from '@/core/fee-table';
import { GUIDED_TOUR_KEY, parseGuidedTourState } from '@/core/guided-tour';
import { createPreferenceStore } from '@/core/preferences';
import type { SavedRecord } from '@/core/records';
import { moduleRegistry } from '@/modules';
import { makeDataFiles, makeServices } from '@/test/services';

import { Settings } from '.';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, back: jest.fn() }) }));

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

const record = (id: string, savedAt: number, extra: Partial<SavedRecord> = {}): SavedRecord => ({
  id,
  moduleId: 'lai-san',
  name: `Sản phẩm ${id}`,
  createdAt: 0,
  savedAt,
  inputs: { platform: 'shopee', price: 150000 },
  headline: { value: 37000, kind: 'profit' },
  ...extra,
});

const MATERIALS = 'gia-handmade.materials';

const backupText = (records: SavedRecord[], preferences: Record<string, unknown> = {}) =>
  JSON.stringify({ format: BACKUP_FORMAT, schemaVersion: 1, createdAt: 0, appVersion: '1.0.0', records, preferences });

let alertSpy: jest.SpyInstance;
beforeEach(() => {
  mockPush.mockClear();
  alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => alertSpy.mockRestore());

async function setup(options: { owned?: readonly PackId[]; records?: SavedRecord[]; picked?: string | null } = {}) {
  const preferences = createPreferenceStore(createMemoryKeyValueStore());
  await preferences.load();
  const local = createLocalAnalytics();
  const ctx = makeServices({
    modules: moduleRegistry.all,
    records: options.records ?? [],
    preferences,
    entitlements: createMemoryEntitlements(options.owned ?? []),
    dataFiles: makeDataFiles(options.picked ?? null),
    analytics: withConsent(local, () => analyticsAllowed(preferences.get(ANALYTICS_CONSENT_KEY))),
  });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={metrics}>
      <ctx.wrapper>{children}</ctx.wrapper>
    </SafeAreaProvider>
  );
  await render(<Settings />, { wrapper: Wrapper });
  return { ...ctx, local, user: userEvent.setup() };
}

/** Bấm nút trong hộp thoại hệ điều hành đang mở gần nhất. */
async function pressAlertButton(label: string) {
  const buttons = (alertSpy.mock.calls.at(-1)?.[2] ?? []) as AlertButton[];
  const button = buttons.find((b) => b.text === label);
  if (!button?.onPress) throw new Error(`Không có nút ${label}`);
  await act(async () => button.onPress?.());
}

describe('Cài đặt', () => {
  it('có thẻ gói, ba nhóm và thao tác xóa dữ liệu theo mockup', async () => {
    await setup();
    for (const group of ['Cá nhân hóa', 'Dữ liệu', 'Giới thiệu']) expect(screen.getByRole('header', { name: group })).toBeOnTheScreen();
    expect(screen.getByTestId('settings-plan-name')).toHaveTextContent('Miễn phí');
    expect(within(screen.getByTestId('settings-plan')).getByText('Nâng cấp')).toBeOnTheScreen();
    expect(screen.getByText('Xóa toàn bộ dữ liệu')).toBeOnTheScreen();
  });

  it('thẻ gói hiện tên gói đã mua; có Trọn bộ thì không còn nút nâng cấp', async () => {
    await setup({ owned: ['seller'] });
    expect(screen.getByTestId('settings-plan-name')).toHaveTextContent('Gói Người bán');
    expect(within(screen.getByTestId('settings-plan')).getByText('Nâng cấp')).toBeOnTheScreen();
  });

  it('có Trọn bộ thì thẻ gói hiện Trọn bộ', async () => {
    await setup({ owned: ['all'] });
    expect(screen.getByTestId('settings-plan-name')).toHaveTextContent('Trọn bộ');
    expect(within(screen.getByTestId('settings-plan')).queryByText('Nâng cấp')).not.toBeOnTheScreen();
  });

  it('chạm thẻ gói mở màn Mua gói với nguồn Cài đặt', async () => {
    const { user } = await setup();
    await user.press(screen.getByTestId('settings-plan'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/purchase', params: { source: 'settings' } });
  });

  it('dòng Nghề của tôi hiện nghề đang chọn và mở danh sách chọn lại', async () => {
    const { user, services } = await setup();
    await act(async () => services.trades.set({ kind: 'chosen', trades: ['ban-hang', 'quan-an'] }));
    expect(within(screen.getByTestId('settings-trades')).getByText('Bán hàng online, Quán ăn, đồ uống')).toBeOnTheScreen();
    await user.press(screen.getByTestId('settings-trades'));
    expect(mockPush).toHaveBeenCalledWith('/trades');
  });

  it('dòng Hồ sơ người bán mở màn nhập hồ sơ in trên phiếu PDF (US-15)', async () => {
    const { user } = await setup();
    await user.press(screen.getByTestId('settings-seller-profile'));
    expect(mockPush).toHaveBeenCalledWith('/seller-profile');
  });

  describe('AC6: sao lưu và CSV thuộc gói trả phí', () => {
    it.each([
      ['settings-backup', 'backup'],
      ['settings-csv', 'csv'],
    ])('bản miễn phí chạm %s thì mở màn Mua gói với nguồn Cài đặt, mua xong thì làm tiếp', async (testID, kind) => {
      const { user, services } = await setup({ records: [record('r1', 1)] });
      await user.press(screen.getByTestId(testID));
      expect(mockPush).toHaveBeenCalledWith({ pathname: '/purchase', params: { source: 'settings' } });
      expect(services.dataFiles.share).not.toHaveBeenCalled();
      await act(async () => {
        services.entitlements.grant(['seller']);
        services.paywall.settle();
      });
      expect(services.dataFiles.share).toHaveBeenCalledWith(expect.any(String), expect.any(String), kind);
    });

    it('đóng màn Mua gói mà chưa mua thì không xuất gì', async () => {
      const { user, services } = await setup();
      await user.press(screen.getByTestId('settings-backup'));
      await act(async () => services.paywall.settle());
      expect(services.dataFiles.share).not.toHaveBeenCalled();
    });
  });

  it('đã có gói: sao lưu ra tệp JSON đọc lại được, gồm bản ghi và kho vật tư', async () => {
    const { user, services } = await setup({ owned: ['seller'], records: [record('r1', 1), record('r2', 2)] });
    await act(async () => services.preferences.set(MATERIALS, [{ id: 'm1', name: 'Sáp', packPrice: 1000, packSize: 1, packUnit: 'kg' }]));
    await user.press(screen.getByTestId('settings-backup'));
    expect(mockPush).not.toHaveBeenCalled();
    const [name, content, kind] = jest.mocked(services.dataFiles.share).mock.calls[0] ?? [];
    expect(name).toMatch(/^ven-kheo-sao-luu-\d{4}-\d{2}-\d{2}\.json$/);
    expect(kind).toBe('backup');
    const parsed = parseBackup(content ?? '');
    expect(parsed.ok && parsed.backup.records.map((r) => r.id).sort()).toEqual(['r1', 'r2']);
    expect(parsed.ok && parsed.backup.preferences[MATERIALS]).toHaveLength(1);
  });

  it('AC7: đã có gói: xuất CSV có BOM và tên tiếng Việt có dấu', async () => {
    const { user, services } = await setup({ owned: ['all'], records: [record('r1', 1, { name: 'Nến thơm sả chanh' })] });
    await user.press(screen.getByTestId('settings-csv'));
    const [name, content] = jest.mocked(services.dataFiles.share).mock.calls[0] ?? [];
    expect(name).toMatch(/\.csv$/);
    expect(content?.startsWith(CSV_BOM)).toBe(true);
    expect(content).toContain('Nến thơm sả chanh,Lãi sàn,,37000,');
  });

  describe('khôi phục từ tệp (miễn phí)', () => {
    it.each([
      ['tệp hỏng', '{"format":"ven-kheo-backup", "sche'],
      ['tệp sai định dạng', JSON.stringify({ records: [] })],
    ])('AC4: %s thì báo một câu và giữ nguyên dữ liệu', async (_name, picked) => {
      const { user, services } = await setup({ records: [record('r1', 1)], picked });
      await user.press(screen.getByTestId('settings-restore'));
      expect(services.notices.current()?.message).toBe('settings.restoreFlow.invalid');
      expect(services.records.list().map((r) => r.id)).toEqual(['r1']);
      expect(screen.queryByTestId('restore-sheet')).not.toBeOnTheScreen();
    });

    it('hủy chọn tệp thì không làm gì', async () => {
      const { user, services } = await setup({ records: [record('r1', 1)], picked: null });
      await user.press(screen.getByTestId('settings-restore'));
      expect(services.notices.current()).toBeNull();
      expect(screen.queryByTestId('restore-sheet')).not.toBeOnTheScreen();
    });

    it('gộp thì thêm dữ liệu trong tệp, giữ dữ liệu đang có', async () => {
      const { user, services } = await setup({ records: [record('r1', 1)], picked: backupText([record('r2', 2)]) });
      await user.press(screen.getByTestId('settings-restore'));
      expect(screen.getByText('Khôi phục 1 sản phẩm từ tệp')).toBeOnTheScreen();
      await user.press(screen.getByTestId('restore-merge'));
      expect(alertSpy).not.toHaveBeenCalled();
      expect(services.records.list().map((r) => r.id)).toEqual(['r2', 'r1']);
      expect(services.notices.current()?.message).toBe('settings.restoreFlow.done');
    });

    it('AC5: thay thế hỏi xác nhận lần hai; hủy thì giữ nguyên, xác nhận thì ghi đè', async () => {
      const { user, services } = await setup({
        owned: ['seller'],
        records: [record('r1', 1)],
        picked: backupText([record('r2', 2)], { [MATERIALS]: [{ id: 'm9', name: 'Bấc', packPrice: 1, packSize: 1, packUnit: 'cai' }] }),
      });
      await user.press(screen.getByTestId('settings-restore'));
      await user.press(screen.getByTestId('restore-replace'));
      expect(alertSpy).toHaveBeenCalledTimes(1);
      expect(alertSpy.mock.calls[0]?.[0]).toBe('Thay toàn bộ dữ liệu?');
      expect(services.records.list().map((r) => r.id)).toEqual(['r1']);

      await pressAlertButton('Thay toàn bộ');
      expect(services.records.list().map((r) => r.id)).toEqual(['r2']);
      expect(services.preferences.get(MATERIALS)).toHaveLength(1);
      expect(services.entitlements.owned()).toEqual(['seller']);
    });

    it('AC5: hủy ở hộp thoại xác nhận thì dữ liệu giữ nguyên', async () => {
      const { user, services } = await setup({ records: [record('r1', 1)], picked: backupText([record('r2', 2)]) });
      await user.press(screen.getByTestId('settings-restore'));
      await user.press(screen.getByTestId('restore-replace'));
      const cancel = ((alertSpy.mock.calls[0]?.[2] ?? []) as AlertButton[]).find((b) => b.style === 'cancel');
      expect(cancel?.onPress).toBeUndefined();
      expect(services.records.list().map((r) => r.id)).toEqual(['r1']);
    });
  });

  it('AC8: xóa toàn bộ dữ liệu phải gõ XOA; gói đã mua giữ nguyên', async () => {
    const { user, services } = await setup({ owned: ['all'], records: [record('r1', 1), record('r2', 2)] });
    await act(async () => services.preferences.set(MATERIALS, [{ id: 'm1', name: 'Sáp', packPrice: 1000, packSize: 1, packUnit: 'kg' }]));
    await user.press(screen.getByTestId('settings-erase'));
    const confirm = screen.getByTestId('erase-confirm');
    expect(confirm).toBeDisabled();
    await user.type(screen.getByTestId('erase-input'), 'XO');
    await user.press(confirm);
    expect(services.records.list()).toHaveLength(2);

    await user.type(screen.getByTestId('erase-input'), 'A');
    expect(screen.getByTestId('erase-confirm')).toBeEnabled();
    await user.press(screen.getByTestId('erase-confirm'));
    expect(services.records.list()).toHaveLength(0);
    expect(services.preferences.get(MATERIALS)).toBeUndefined();
    expect(services.entitlements.owned()).toEqual(['all']);
    expect(services.notices.current()?.message).toBe('settings.eraseFlow.done');
  });

  it('AC9: tắt công tắc số liệu sử dụng thì ngừng gửi mọi sự kiện ngay', async () => {
    const { services, local } = await setup();
    const toggle = screen.getByTestId('settings-analytics');
    expect(toggle.props.value).toBe(true);
    services.analytics.track('record_saved', { module: 'lai-san' });
    await fireEvent(toggle, 'valueChange', false);
    expect(screen.getByTestId('settings-analytics').props.value).toBe(false);
    services.analytics.track('record_saved', { module: 'lai-san' });
    services.analytics.trackOnce('calc:lai-san', 'calc_completed', { module: 'lai-san' });
    expect(local.entries()).toHaveLength(1);
  });

  it('AC10: mục Giới thiệu hiện phiên bản app và phiên bản bảng phí đang dùng', async () => {
    const { services, user } = await setup();
    expect(within(screen.getByTestId('settings-app-version')).getByText('1.0.0')).toBeOnTheScreen();
    const fees = `Phiên bản ${bundledFeeTable.version} · ${formatFeeDate(bundledFeeTable.updatedAt)}`;
    expect(within(screen.getByTestId('settings-fees')).getByText(fees)).toBeOnTheScreen();
    expect(services.appVersion).toBe('1.0.0');
    await user.press(screen.getByTestId('settings-fees'));
    expect(mockPush).toHaveBeenCalledWith('/fees');
  });

  it('chạm Xem lại hướng dẫn sẽ đặt lại trạng thái Guided Tour và hiện thông báo', async () => {
    const { services, user } = await setup();
    expect(parseGuidedTourState(services.preferences.get(GUIDED_TOUR_KEY)).homeSeen).toBe(true);

    await user.press(screen.getByTestId('settings-replay-tour'));
    const next = parseGuidedTourState(services.preferences.get(GUIDED_TOUR_KEY));
    expect(next).toEqual({ homeSeen: false, seenModules: [] });
    expect(services.notices.current()?.message).toBe('guidedTour.resetDone');
  });
});
