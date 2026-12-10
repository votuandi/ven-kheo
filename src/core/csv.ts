// Xuất danh sách bản ghi ra CSV để mở bằng Excel và Google Sheets (US-12, AC 7). Hàm thuần.
import type { SavedRecord } from '@/core/records';

/** Dấu BOM UTF-8: Excel cần nó để đọc đúng tiếng Việt có dấu; Google Sheets bỏ qua. */
export const CSV_BOM = '﻿';

export type CsvColumns = {
  name: string;
  module: string;
  detail: string;
  result: string;
  savedAt: string;
};

/** Chữ do người dùng gõ bắt đầu bằng = + - @ bị bảng tính hiểu là công thức: thêm dấu nháy để giữ là chữ. */
function textCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/**
 * Một dòng mỗi bản ghi, mới trước như danh sách Đã lưu. Kết quả là số nguyên đồng không dấu chấm ngăn nghìn để
 * bảng tính hiểu là số. Dòng ngăn bằng CRLF, như Excel.
 */
export function recordsToCsv(
  records: readonly SavedRecord[],
  { columns, moduleTitle, formatDate }: { columns: CsvColumns; moduleTitle: (moduleId: string) => string; formatDate: (ms: number) => string },
): string {
  const header = [columns.name, columns.module, columns.detail, columns.result, columns.savedAt].map(textCell).join(',');
  const rows = records.map((record) =>
    [
      textCell(record.name),
      textCell(moduleTitle(record.moduleId)),
      textCell(record.detail ?? ''),
      String(record.headline.value),
      textCell(formatDate(record.savedAt)),
    ].join(','),
  );
  return `${CSV_BOM}${[header, ...rows].join('\r\n')}\r\n`;
}
