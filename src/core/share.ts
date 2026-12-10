// Nội dung tấm ảnh chia sẻ kết quả (US-09). Mọi module dựng ảnh bằng cùng một thành phần,
// chỉ khác danh sách dòng. Chữ và số đã định dạng sẵn bởi module bằng đúng hàm hiển thị của màn kết quả,
// để con số trên ảnh khớp tuyệt đối với màn tính (AC 3).
import { formatSignedMoney } from '@/core/money';

/** Kích thước ảnh xuất ra, điểm ảnh thật (AC 2). Khung ảnh trên màn giữ đúng tỷ lệ 4 : 5 này. */
export const SHARE_IMAGE = { width: 1080, height: 1350 } as const;

/**
 * Một dòng cộng trừ trên ảnh. `group`: dòng giá vốn (`cost`) và các dòng chi phí phụ gộp cùng nó (`other`)
 * thành một dòng "Chi phí khác" khi bật "Ẩn giá vốn". Dòng có `group` phải mang `amount` (đồng, có dấu).
 */
export type ShareLine = {
  key: string;
  label: string;
  value: string;
  amount?: number;
  group?: 'cost' | 'other';
};

export type ShareContent = {
  /** Mã module, đi theo sự kiện `result_shared`. */
  moduleId: string;
  /** Tên sản phẩm hoặc tên module. */
  title: string;
  /** Sàn hoặc mô tả ngắn đứng trước ngày, ví dụ "TikTok Shop". */
  context?: string;
  /** Số chính như ở khối kết quả: nhãn, giá trị đã định dạng, lỗ hay không, chỉ số phụ. */
  headline: { label: string; value: string; loss: boolean; secondary?: { label: string; value: string } };
  lines: readonly ShareLine[];
};

/** Có dòng giá vốn để ẩn hay không; không có thì màn chia sẻ không hiện công tắc. */
export function hasCostLine(lines: readonly ShareLine[]): boolean {
  return lines.some((line) => line.group === 'cost');
}

/**
 * Gộp giá vốn và các dòng chi phí phụ vào một dòng "Chi phí khác" đứng cuối, như mockup (AC 4).
 * Tổng các dòng, và vì thế tổng chi phí và lãi, không đổi.
 */
export function hideCost(lines: readonly ShareLine[], otherLabel: string): readonly ShareLine[] {
  if (!hasCostLine(lines)) return lines;
  const total = lines.reduce((sum, line) => sum + (line.group === undefined ? 0 : (line.amount ?? 0)), 0);
  const merged: ShareLine = { key: 'other-costs', label: otherLabel, value: formatSignedMoney(total), amount: total };
  return [...lines.filter((line) => line.group === undefined), merged];
}

/** Ngày tính trên ảnh, dạng `11/11/2026` theo giờ máy. */
export function formatShareDate(ms: number): string {
  const date = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

/** Tham số điều hướng sang màn chia sẻ. */
export function toShareParams(content: ShareContent): { content: string } {
  return { content: JSON.stringify(content) };
}

const isString = (value: unknown): value is string => typeof value === 'string';

function isLine(value: unknown): value is ShareLine {
  if (typeof value !== 'object' || value === null) return false;
  const line = value as Record<string, unknown>;
  if (!isString(line.key) || !isString(line.label) || !isString(line.value)) return false;
  if (line.group === undefined) return line.amount === undefined || Number.isSafeInteger(line.amount);
  return (line.group === 'cost' || line.group === 'other') && Number.isSafeInteger(line.amount);
}

/** Đọc lại nội dung từ tham số điều hướng; sai dạng thì trả `null` để màn chia sẻ tự đóng. */
export function fromShareParams(params: Readonly<Record<string, string | undefined>>): ShareContent | null {
  const raw = params.content;
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;
  const content = data as Record<string, unknown>;
  const headline = content.headline as Record<string, unknown> | undefined;
  if (!isString(content.moduleId) || !isString(content.title)) return null;
  if (content.context !== undefined && !isString(content.context)) return null;
  if (!headline || !isString(headline.label) || !isString(headline.value) || typeof headline.loss !== 'boolean') return null;
  const secondary = headline.secondary as Record<string, unknown> | undefined;
  if (secondary !== undefined && (!isString(secondary.label) || !isString(secondary.value))) return null;
  if (!Array.isArray(content.lines) || !content.lines.every(isLine)) return null;
  return data as ShareContent;
}
