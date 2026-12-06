import { migrate, MIGRATIONS, recordFromRow, type MigratableDatabase } from '@/core/storage';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));

function fakeDatabase(userVersion: number) {
  const executed: string[] = [];
  let version = userVersion;
  const db = {
    getFirstAsync: async () => ({ user_version: version }),
    execAsync: async (sql: string) => {
      executed.push(sql);
      const match = /PRAGMA user_version = (\d+)/.exec(sql);
      if (match) version = Number(match[1]);
    },
    withTransactionAsync: async (task: () => Promise<void>) => task(),
  } as unknown as MigratableDatabase;
  return { db, executed, version: () => version };
}

describe('nâng cấp lược đồ', () => {
  it('AC 9: máy đang ở lược đồ 1 (bản trước US-08) chỉ chạy bước thêm bảng bản ghi, giữ bảng cũ', async () => {
    const { db, executed, version } = fakeDatabase(1);
    await migrate(db);
    expect(version()).toBe(MIGRATIONS.length);
    expect(executed.some((sql) => sql.includes('CREATE TABLE IF NOT EXISTS records'))).toBe(true);
    expect(executed.some((sql) => sql.includes('settings'))).toBe(false);
    expect(executed.some((sql) => /DROP|DELETE/i.test(sql))).toBe(false);
  });

  it('lược đồ đã mới nhất thì không chạy gì', async () => {
    const { db, executed } = fakeDatabase(MIGRATIONS.length);
    await migrate(db);
    expect(executed).toEqual([]);
  });
});

describe('recordFromRow', () => {
  const row = {
    id: 'r1',
    module_id: 'lai-san',
    name: 'Áo thun',
    detail: 'TikTok Shop',
    fee_version: 3,
    inputs: '{"price":150000,"platform":"tiktok"}',
    headline: '{"value":37000,"kind":"profit"}',
    created_at: 1,
    saved_at: 2,
  };

  it('đọc lại đúng bản ghi', () => {
    expect(recordFromRow(row)).toEqual({
      id: 'r1',
      moduleId: 'lai-san',
      name: 'Áo thun',
      detail: 'TikTok Shop',
      feeVersion: 3,
      inputs: { price: 150000, platform: 'tiktok' },
      headline: { value: 37000, kind: 'profit' },
      createdAt: 1,
      savedAt: 2,
    });
  });

  it('bỏ qua dòng hỏng', () => {
    expect(recordFromRow({ ...row, inputs: '{' })).toBeNull();
    expect(recordFromRow({ ...row, headline: '{"value":"x"}' })).toBeNull();
  });
});
