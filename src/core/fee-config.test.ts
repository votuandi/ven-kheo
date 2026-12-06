import { createLocalAnalytics } from '@/core/analytics';
import {
  acceptRemoteFeeTable,
  createFeeConfig,
  createMemoryKeyValueStore,
  diffFeeTables,
  FEE_CHECK_INTERVAL_MS,
  shouldCheckFees,
  type FeeFetcher,
} from '@/core/fee-config';
import { bundledFeeTable, type FeeTable } from '@/core/fee-table';
import { calcLaiSan } from '@/modules/lai-san/calc';

const HOUR = 3600 * 1000;
const URL = 'https://cau-hinh.example/fees.json';

// Ba tệp mẫu của AC 9: hợp lệ (bản mới hơn), sai lược đồ, phiên bản cũ hơn.
function newerTable(): FeeTable {
  const tiktok = bundledFeeTable.platforms.find((p) => p.id === 'tiktok');
  if (!tiktok) throw new Error('thiếu TikTok Shop trong bản đóng gói');
  return {
    ...bundledFeeTable,
    version: bundledFeeTable.version + 1,
    updatedAt: '2026-09-01',
    platforms: [
      {
        ...tiktok,
        fees: tiktok.fees.map((fee) =>
          fee.code === 'commission' && fee.type === 'percent' ? { ...fee, rate: 0.05, effectiveFrom: '2026-09-01' } : fee,
        ),
      },
      ...bundledFeeTable.platforms.filter((p) => p.id !== 'tiktok'),
    ],
  };
}
const VALID_NEWER = JSON.stringify(newerTable());
const WRONG_SCHEMA = JSON.stringify({ ...newerTable(), platforms: [{ id: 'shopee', name: 'Shopee', fees: [{ code: 'commission', type: 'percent' }] }] });
const MISSING_VERSION = JSON.stringify({ ...newerTable(), version: undefined });
// Bản đang dùng là phiên bản 3; tệp tải về phiên bản 2 là cũ hơn.
const CURRENT_V3: FeeTable = { ...bundledFeeTable, version: 3 };
const OLDER = VALID_NEWER;

function setup(options: { fetcher?: FeeFetcher; url?: string; now?: number; stored?: string; bundled?: FeeTable } = {}) {
  let clock = options.now ?? Date.UTC(2026, 8, 2, 8);
  const storage = createMemoryKeyValueStore(options.stored === undefined ? {} : { 'fees.state': options.stored });
  const analytics = createLocalAnalytics();
  const fetcher = jest.fn(options.fetcher ?? (async () => VALID_NEWER));
  const config = createFeeConfig({
    bundled: options.bundled ?? bundledFeeTable,
    storage,
    fetcher,
    url: options.url ?? URL,
    now: () => clock,
    analytics,
  });
  return { config, storage, analytics, fetcher, advance: (ms: number) => (clock += ms), now: () => clock };
}

describe('acceptRemoteFeeTable (AC 3, AC 9)', () => {
  it('nhận tệp hợp lệ có phiên bản cao hơn', () => {
    const result = acceptRemoteFeeTable(bundledFeeTable, VALID_NEWER);
    expect(result.status).toBe('accepted');
  });

  it.each([
    ['sai lược đồ', WRONG_SCHEMA, 'schema'],
    ['thiếu trường bắt buộc', MISSING_VERSION, 'schema'],
    ['không phải JSON', '<html>404</html>', 'schema'],
  ])('từ chối tệp %s', (_, payload, reason) => {
    expect(acceptRemoteFeeTable(bundledFeeTable, payload)).toEqual({ status: 'rejected', reason });
  });

  it('từ chối tệp có phiên bản thấp hơn bản đang dùng', () => {
    expect(acceptRemoteFeeTable(CURRENT_V3, OLDER)).toEqual({ status: 'rejected', reason: 'version' });
  });

  it('cùng phiên bản thì không đổi gì và không coi là lỗi', () => {
    expect(acceptRemoteFeeTable(bundledFeeTable, JSON.stringify(bundledFeeTable))).toEqual({ status: 'same' });
  });

  it('thêm sàn và loại phí mới chỉ bằng tệp JSON (AC 8)', () => {
    const next = {
      ...newerTable(),
      platforms: [
        ...newerTable().platforms,
        {
          id: 'sendo',
          name: 'Sendo',
          fees: [{ code: 'xtraVoucher', name: 'Voucher Xtra', type: 'percent', rate: 0.05, base: 'price', cap: 50000, effectiveFrom: '2026-09-01' }],
          futureField: 'bỏ qua',
        },
      ],
    };
    const result = acceptRemoteFeeTable(bundledFeeTable, JSON.stringify(next));
    if (result.status !== 'accepted') throw new Error(`không nhận: ${JSON.stringify(result)}`);
    const sendo = result.table.platforms.find((p) => p.id === 'sendo');
    expect(sendo?.fees[0]).toMatchObject({ name: 'Voucher Xtra', cap: 50000 });
    // Phí mới đi thẳng vào hàm tính: 5% của 2.000.000 vượt trần 50.000.
    expect(calcLaiSan({ price: 2000000, cost: 0, fees: sendo?.fees ?? [] }).feeTotal).toBe(50000);
  });
});

describe('shouldCheckFees (AC 4)', () => {
  const t0 = Date.UTC(2026, 8, 1);
  it('chưa kiểm lần nào thì kiểm', () => expect(shouldCheckFees(null, t0, false)).toBe(true));
  it('chưa đủ 24 giờ thì không kiểm', () => expect(shouldCheckFees(t0, t0 + FEE_CHECK_INTERVAL_MS - 1, false)).toBe(false));
  it('đủ 24 giờ thì kiểm', () => expect(shouldCheckFees(t0, t0 + FEE_CHECK_INTERVAL_MS, false)).toBe(true));
  it('kéo để làm mới thì kiểm ngay', () => expect(shouldCheckFees(t0, t0 + 1, true)).toBe(true));
  it('giờ máy lùi về trước lần kiểm thì kiểm lại', () => expect(shouldCheckFees(t0, t0 - HOUR, false)).toBe(true));
});

describe('diffFeeTables (AC 6)', () => {
  it('ghi mức cũ, mức mới và ngày áp dụng của dòng phí đổi', () => {
    const changes = diffFeeTables(bundledFeeTable, newerTable());
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject({
      version: 2,
      platformId: 'tiktok',
      platformName: 'TikTok Shop',
      code: 'commission',
      name: 'Hoa hồng nền tảng',
      effectiveFrom: '2026-09-01',
      before: { type: 'percent', rate: 0.04 },
      after: { type: 'percent', rate: 0.05 },
    });
  });

  it('chỉ đổi tên hay ngày cập nhật thì không có thay đổi mức phí', () => {
    expect(diffFeeTables(bundledFeeTable, { ...bundledFeeTable, version: 2, updatedAt: '2026-09-01' })).toEqual([]);
  });

  it('loại phí mới có mức cũ rỗng', () => {
    const shopee = bundledFeeTable.platforms[0];
    const next: FeeTable = {
      ...bundledFeeTable,
      version: 2,
      platforms: [{ ...shopee, fees: [...shopee.fees, { code: 'xtra', name: 'Voucher Xtra', type: 'percent', rate: 0.05, base: 'price', effectiveFrom: '2026-09-01' }] }],
    };
    expect(diffFeeTables(bundledFeeTable, next)).toEqual([
      expect.objectContaining({ platformId: 'shopee', code: 'xtra', before: null, after: expect.objectContaining({ rate: 0.05 }) }),
    ]);
  });
});

describe('createFeeConfig', () => {
  it('mở lần đầu khi mất mạng: dùng bản đóng gói và vẫn tính được (AC 1)', async () => {
    const { config, analytics } = setup({ fetcher: async () => Promise.reject(new TypeError('Network request failed')) });
    expect(config.getState().table).toBe(bundledFeeTable);
    await expect(config.start()).resolves.toBe('offline');
    const { table, checkedAt } = config.getState();
    expect(table).toBe(bundledFeeTable);
    // Lần thử hỏng mạng không tính là đã kiểm, để lần mở sau thử lại.
    expect(checkedAt).toBeNull();
    expect(analytics.entries()).toEqual([]);
    const tiktok = table.platforms.find((p) => p.id === 'tiktok');
    expect(calcLaiSan({ price: 150000, cost: 70000, fees: tiktok?.fees ?? [] }).profit).toBe(62000);
  });

  it('chưa đặt URL cấu hình thì chỉ dùng bản đóng gói, không gọi mạng', async () => {
    const { config, fetcher } = setup({ url: '' });
    await expect(config.start()).resolves.toBe('disabled');
    expect(fetcher).not.toHaveBeenCalled();
    expect(config.getState().table).toBe(bundledFeeTable);
  });

  it('có bản mới thì tải ở nền, áp dụng, báo người nghe, lưu lại và bật dải báo (AC 2)', async () => {
    const { config, storage, now } = setup();
    const listener = jest.fn();
    config.subscribe(listener);
    const start = config.start();
    // Trong lúc tải, giao diện vẫn có bảng phí để dùng.
    expect(config.getState().table).toBe(bundledFeeTable);
    await expect(start).resolves.toBe('updated');
    const state = config.getState();
    expect(state.table.version).toBe(2);
    expect(state.checkedAt).toBe(now());
    expect(state.notice).toEqual({ platform: 'TikTok Shop', changedAt: now() });
    expect(state.changes.map((c) => c.code)).toEqual(['commission']);
    expect(listener).toHaveBeenCalled();
    const saved = await storage.get('fees.state');
    expect(saved).not.toBeNull();
    expect(JSON.parse(saved ?? '{}')).toMatchObject({ table: { version: 2 } });
  });

  it('mở lại app thì nạp bản đã lưu mà không cần mạng', async () => {
    const first = setup();
    await first.config.start();
    const saved = (await first.storage.get('fees.state')) ?? undefined;
    const second = setup({ stored: saved, now: first.now() + HOUR, fetcher: async () => Promise.reject(new Error('mất mạng')) });
    await expect(second.config.start()).resolves.toBe('skipped');
    expect(second.fetcher).not.toHaveBeenCalled();
    expect(second.config.getState().table.version).toBe(2);
    expect(second.config.getState().changes).toHaveLength(1);
  });

  it.each([
    ['sai lược đồ', WRONG_SCHEMA, 'schema', bundledFeeTable],
    ['thiếu trường bắt buộc', MISSING_VERSION, 'schema', bundledFeeTable],
    ['phiên bản thấp hơn', OLDER, 'version', CURRENT_V3],
  ])('tệp %s: giữ bản cũ và ghi fee_config_rejected (AC 3)', async (_, payload, reason, bundled) => {
    const { config, analytics, now } = setup({ fetcher: async () => payload, bundled });
    await expect(config.start()).resolves.toBe('rejected');
    expect(config.getState().table).toBe(bundled);
    expect(config.getState().notice).toBeNull();
    expect(config.getState().checkedAt).toBe(now());
    expect(analytics.entries()).toEqual([{ event: 'fee_config_rejected', props: { reason } }]);
  });

  it('bản tải về cũ hơn bản đã lưu cũng bị từ chối', async () => {
    const first = setup();
    await first.config.start();
    const saved = (await first.storage.get('fees.state')) ?? undefined;
    const sameAsBundled = JSON.stringify(bundledFeeTable);
    const second = setup({ stored: saved, now: first.now() + 25 * HOUR, fetcher: async () => sameAsBundled });
    await expect(second.config.start()).resolves.toBe('rejected');
    expect(second.config.getState().table.version).toBe(2);
  });

  it('không kiểm quá một lần mỗi 24 giờ, trừ khi kéo để làm mới (AC 4)', async () => {
    const { config, fetcher, advance } = setup({ fetcher: async () => JSON.stringify(bundledFeeTable) });
    await expect(config.start()).resolves.toBe('unchanged');
    advance(23 * HOUR);
    await expect(config.refresh()).resolves.toBe('skipped');
    expect(fetcher).toHaveBeenCalledTimes(1);
    await expect(config.refresh({ force: true })).resolves.toBe('unchanged');
    expect(fetcher).toHaveBeenCalledTimes(2);
    advance(24 * HOUR);
    await config.refresh();
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it('hai lần gọi cùng lúc chỉ tải một lần', async () => {
    const { config, fetcher } = setup();
    await Promise.all([config.refresh(), config.refresh()]);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('bản đã lưu hỏng hoặc cũ hơn bản đóng gói thì dùng bản đóng gói', async () => {
    const broken = setup({ stored: '{"table": 1', url: '' });
    await broken.config.start();
    expect(broken.config.getState().table).toBe(bundledFeeTable);

    const old = setup({ stored: JSON.stringify({ table: { ...bundledFeeTable, version: 0 }, checkedAt: 1, changes: [], notice: null }), url: '' });
    await old.config.start();
    expect(old.config.getState().table).toBe(bundledFeeTable);
  });

  it('lỗi ghi bộ nhớ không làm hỏng lần cập nhật', async () => {
    const { config } = setup();
    const failing = createFeeConfig({
      bundled: bundledFeeTable,
      storage: { get: async () => null, set: async () => Promise.reject(new Error('đầy bộ nhớ')) },
      fetcher: async () => VALID_NEWER,
      url: URL,
      now: () => 0,
      analytics: createLocalAnalytics(),
    });
    await expect(failing.start()).resolves.toBe('updated');
    expect(failing.getState().table.version).toBe(2);
    expect(config.getState().table).toBe(bundledFeeTable);
  });
});
