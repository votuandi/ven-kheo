// Lưu trữ trên máy bằng SQLite, nguồn dữ liệu lưu duy nhất của app. Lược đồ có số phiên bản
// (`PRAGMA user_version`) và bước nâng cấp chạy khi mở, nên bản cập nhật app giữ nguyên dữ liệu cũ (US-08, AC 9).
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import type { KeyValueStore } from '@/core/fee-config';
import type { RecordPersistence, SavedRecord } from '@/core/records';

const DATABASE_NAME = 'venkheo.db';

/** Bước nâng cấp theo thứ tự; phần tử thứ i đưa lược đồ từ phiên bản i lên i + 1. */
export const MIGRATIONS: readonly string[] = [
  // 1: cài đặt và trạng thái nhỏ dạng khóa–giá trị (bảng phí tải về, mốc kiểm gần nhất).
  'CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);',
  // 2: bản ghi đã lưu (US-08). `inputs` và `headline` là JSON; kết quả không lưu cứng.
  `CREATE TABLE IF NOT EXISTS records (
    id TEXT PRIMARY KEY NOT NULL,
    module_id TEXT NOT NULL,
    name TEXT NOT NULL,
    detail TEXT,
    fee_version INTEGER,
    inputs TEXT NOT NULL,
    headline TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    saved_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS records_saved_at ON records (saved_at DESC);`,
];

/** Phần của `SQLiteDatabase` mà bước nâng cấp cần; test truyền bản giả. */
export type MigratableDatabase = Pick<SQLiteDatabase, 'getFirstAsync' | 'execAsync' | 'withTransactionAsync'>;

export async function migrate(db: MigratableDatabase, migrations: readonly string[] = MIGRATIONS): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const from = row?.user_version ?? 0;
  for (let version = from; version < migrations.length; version++) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(migrations[version] ?? '');
      await db.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
  }
}

let opening: Promise<SQLiteDatabase> | null = null;

/** Mở cơ sở dữ liệu của app một lần và nâng cấp lược đồ. */
export function openAppDatabase(): Promise<SQLiteDatabase> {
  opening ??= openDatabaseAsync(DATABASE_NAME).then(async (db) => {
    await migrate(db);
    return db;
  });
  return opening;
}

/** Bảng `settings` dưới dạng khóa–giá trị. */
export function createSqliteKeyValueStore(open: () => Promise<SQLiteDatabase> = openAppDatabase): KeyValueStore {
  return {
    async get(key) {
      const db = await open();
      const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key);
      return row?.value ?? null;
    },
    async set(key, value) {
      const db = await open();
      await db.runAsync('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', key, value);
    },
  };
}

type RecordRow = {
  id: string;
  module_id: string;
  name: string;
  detail: string | null;
  fee_version: number | null;
  inputs: string;
  headline: string;
  created_at: number;
  saved_at: number;
};

/** Đổi một dòng thành bản ghi; dòng hỏng (JSON sai) bị bỏ qua thay vì làm hỏng cả danh sách. */
export function recordFromRow(row: RecordRow): SavedRecord | null {
  try {
    const inputs: unknown = JSON.parse(row.inputs);
    const headline: unknown = JSON.parse(row.headline);
    if (typeof inputs !== 'object' || inputs === null || Array.isArray(inputs)) return null;
    if (typeof headline !== 'object' || headline === null) return null;
    const { value, kind } = headline as { value?: unknown; kind?: unknown };
    if (typeof value !== 'number' || (kind !== 'profit' && kind !== 'amount')) return null;
    return {
      id: row.id,
      moduleId: row.module_id,
      name: row.name,
      ...(row.detail !== null ? { detail: row.detail } : {}),
      ...(row.fee_version !== null ? { feeVersion: row.fee_version } : {}),
      inputs: inputs as SavedRecord['inputs'],
      headline: { value, kind },
      createdAt: row.created_at,
      savedAt: row.saved_at,
    };
  } catch {
    return null;
  }
}

/** Bảng `records`: nguồn lưu bản ghi của app (US-08). */
export function createSqliteRecordPersistence(open: () => Promise<SQLiteDatabase> = openAppDatabase): RecordPersistence {
  return {
    async loadAll() {
      const db = await open();
      const rows = await db.getAllAsync<RecordRow>('SELECT * FROM records ORDER BY saved_at DESC');
      return rows.map(recordFromRow).filter((record): record is SavedRecord => record !== null);
    },
    async put(record) {
      const db = await open();
      await db.runAsync(
        `INSERT INTO records (id, module_id, name, detail, fee_version, inputs, headline, created_at, saved_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET module_id = excluded.module_id, name = excluded.name, detail = excluded.detail,
           fee_version = excluded.fee_version, inputs = excluded.inputs, headline = excluded.headline,
           created_at = excluded.created_at, saved_at = excluded.saved_at`,
        record.id,
        record.moduleId,
        record.name,
        record.detail ?? null,
        record.feeVersion ?? null,
        JSON.stringify(record.inputs),
        JSON.stringify(record.headline),
        record.createdAt,
        record.savedAt,
      );
    },
    async delete(id) {
      const db = await open();
      await db.runAsync('DELETE FROM records WHERE id = ?', id);
    },
  };
}
