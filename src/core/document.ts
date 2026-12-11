// Chứng từ xuất PDF (US-15): một khuôn dùng chung cho Báo giá, Phiếu thu, Phiếu thu tiền trọ và Giấy nhắc nợ (US-26), mỗi loại chỉ khác
// mẫu (tiêu đề, tiền tố nội dung chuyển khoản, tên tệp). Hàm thuần: dựng bản xem (dùng chung cho màn xem trước
// và tệp PDF) rồi dựng HTML để in ra PDF trên máy, không cần mạng.
import { findBank } from '@/core/banks';
import { t, type TranslationKey } from '@/core/i18n';
import { formatMoney, formatNumber, formatQuantity } from '@/core/money';
import { qrMatrix, qrSvg } from '@/core/qr-matrix';
import type { SellerProfile } from '@/core/seller-profile';
import { formatShareDate } from '@/core/share';
import { transferContent, vietQrPayload } from '@/core/vietqr';

export const documentKinds = ['quote', 'receipt', 'rent', 'debt'] as const;
export type DocumentKind = (typeof documentKinds)[number];

export type DocumentLine = {
  name: string;
  quantity: number;
  /** Thành tiền của dòng, số nguyên đồng không âm. */
  amount: number;
};

/** Khoản cộng trừ sau tạm tính, ví dụ giảm giá `-30000`. Số nguyên đồng có dấu. */
export type DocumentAdjustment = { label: string; amount: number };

export type BusinessDocument = {
  kind: DocumentKind;
  /** Số chứng từ, ví dụ `0012`. */
  number: string;
  /** Ngày lập, mili giây. */
  issuedAt: number;
  customer?: string;
  lines: readonly DocumentLine[];
  adjustments?: readonly DocumentAdjustment[];
  /** Một câu cuối phiếu, ví dụ hạn hiệu lực báo giá. */
  note?: string;
};

type Template = { title: TranslationKey; customer: TranslationKey; prefix: string; file: string };

/** Mẫu của từng loại chứng từ; phần còn lại dùng chung. */
const templates: Record<DocumentKind, Template> = {
  quote: { title: 'document.kind.quote', customer: 'document.customer', prefix: 'BG', file: 'bao-gia' },
  receipt: { title: 'document.kind.receipt', customer: 'document.customer', prefix: 'PT', file: 'phieu-thu' },
  rent: { title: 'document.kind.rent', customer: 'document.tenant', prefix: 'TT', file: 'phieu-thu-tien-tro' },
  debt: { title: 'document.kind.debt', customer: 'document.debtor', prefix: 'NO', file: 'giay-nhac-no' },
};

/** Khổ A5 dọc tính bằng point (72 điểm mỗi inch), đúng đơn vị expo-print nhận. */
export const A5 = { width: 420, height: 595 } as const;

export function documentSubtotal(doc: BusinessDocument): number {
  return doc.lines.reduce((sum, line) => sum + line.amount, 0);
}

/** Tổng tiền in trên chứng từ, cũng là số tiền trong mã QR (AC 4). */
export function documentTotal(doc: BusinessDocument): number {
  return documentSubtotal(doc) + (doc.adjustments ?? []).reduce((sum, item) => sum + item.amount, 0);
}

/** Nội dung chuyển khoản: tiền tố loại, số chứng từ, tên khách, bỏ dấu, tối đa 25 ký tự. */
export function documentTransferContent(doc: BusinessDocument): string {
  return transferContent(`${templates[doc.kind].prefix}${doc.number} ${doc.customer ?? ''}`);
}

/** Tên tệp PDF: `bao-gia-0012.pdf`. */
export function documentFileName(doc: BusinessDocument): string {
  const number = doc.number.replace(/[^0-9A-Za-z-]/g, '');
  return `${templates[doc.kind].file}${number ? `-${number}` : ''}.pdf`;
}

/** `-30000` → `−30.000` (dấu trừ U+2212), không kèm đơn vị như cột Thành tiền. */
function amountText(amount: number): string {
  return amount < 0 ? `−${formatNumber(-amount)}` : formatNumber(amount);
}

export type DocumentPayment = {
  /** Chuỗi VietQR; số tiền luôn bằng `total` (AC 4). */
  payload: string;
  amount: number;
  bankLine: string;
  accountName: string;
  contentLine: string;
};

export type DocumentView = {
  title: string;
  meta: string;
  customer: string | null;
  seller: { name: string; contact: string; logo: string | null };
  lines: readonly { key: string; name: string; quantity: string; amount: string }[];
  /** Tạm tính và các khoản cộng trừ; trống khi không có khoản nào. */
  summary: readonly { key: string; label: string; amount: string }[];
  total: number;
  totalText: string;
  /** Không có tài khoản ngân hàng hoặc không còn gì phải trả thì không có mã QR (AC 3). */
  payment: DocumentPayment | null;
  note: string | null;
  /** Dòng "Tạo bằng Vén Khéo" ở chân trang; `null` khi gói trả phí bỏ dòng này. */
  footer: string | null;
};

/** Bản xem của chứng từ. `branding`: có gói mở logo riêng và bỏ dòng chân trang. */
export function documentView(doc: BusinessDocument, profile: SellerProfile | null, { branding }: { branding: boolean }): DocumentView {
  const template = templates[doc.kind];
  const total = documentTotal(doc);
  const adjustments = doc.adjustments ?? [];
  const bank = profile?.bank ?? null;
  const bankInfo = bank ? findBank(bank.bin) : undefined;
  const content = documentTransferContent(doc);
  const payment: DocumentPayment | null =
    bank && bankInfo && total > 0
      ? {
          payload: vietQrPayload({ bin: bank.bin, accountNumber: bank.accountNumber, amount: total, content }),
          amount: total,
          bankLine: `${bankInfo.shortName} · ${bank.accountNumber}`,
          accountName: bank.accountName,
          contentLine: t('document.content', { content }),
        }
      : null;
  return {
    title: t(template.title),
    meta: t('document.meta', { number: doc.number, date: formatShareDate(doc.issuedAt) }),
    customer: doc.customer?.trim() ? t(template.customer, { name: doc.customer.trim() }) : null,
    seller: {
      name: profile?.name.trim() || t('document.sellerMissing'),
      contact: [profile?.phone.trim(), profile?.address.trim()].filter(Boolean).join(' · '),
      logo: branding ? (profile?.logo ?? null) : null,
    },
    lines: doc.lines.map((line, index) => ({
      key: String(index),
      name: line.name,
      quantity: formatQuantity(line.quantity),
      amount: amountText(line.amount),
    })),
    summary:
      adjustments.length === 0
        ? []
        : [
            { key: 'subtotal', label: t('document.subtotal'), amount: amountText(documentSubtotal(doc)) },
            ...adjustments.map((item, index) => ({ key: `adjustment-${index}`, label: item.label, amount: amountText(item.amount) })),
          ],
    total,
    totalText: formatMoney(total),
    payment,
    note: doc.note?.trim() || null,
    footer: branding ? null : t('document.footer'),
  };
}

const escapes: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => escapes[char] ?? char);
}

/** Màu in trên giấy, lấy từ theme sáng. */
export type PaperColors = { paper: string; paperRule: string; text: string; textSecondary: string; logoFill: string };

/** HTML một trang A5 để in thành PDF. Chữ tiếng Việt giữ nguyên dấu (UTF-8), font hệ thống nhúng vào PDF (AC 1). */
export function documentHtml(view: DocumentView, colors: PaperColors): string {
  const e = escapeHtml;
  const rows = view.lines
    .map((line) => `<tr><td>${e(line.name)}</td><td class="num">${e(line.quantity)}</td><td class="num">${e(line.amount)}</td></tr>`)
    .join('');
  const summary = view.summary
    .map((row) => `<tr class="sum"><td colspan="2" class="num">${e(row.label)}</td><td class="num">${e(row.amount)}</td></tr>`)
    .join('');
  const payment = view.payment;
  const qr = payment ? `<div class="qr">${qrSvg(qrMatrix(payment.payload), { dark: colors.text, light: colors.paper })}</div>` : '';
  const paymentLines = payment
    ? `<span class="m">${e(payment.bankLine)}</span><span class="m">${e(payment.accountName)}</span><span class="m">${e(payment.contentLine)}</span>`
    : '';
  const logo = view.seller.logo ? `<img class="logo" src="${e(view.seller.logo)}" alt=""/>` : '';
  return `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"/><title>${e(view.title)}</title><style>
@page{size:A5 portrait;margin:0}
*{box-sizing:border-box}
body{margin:0;padding:28px 30px;font-family:'Be Vietnam Pro',Roboto,'Helvetica Neue',Arial,sans-serif;font-size:11px;color:${colors.text};background:${colors.paper}}
.head{display:flex;gap:10px;align-items:flex-start}
.logo{width:40px;height:40px;border-radius:8px;object-fit:cover;background:${colors.logoFill}}
.col{display:flex;flex-direction:column;flex:1;gap:2px}
.seller{font-size:14px;font-weight:700}
.m{color:${colors.textSecondary};font-size:10px}
.titlerow{margin-top:16px;display:flex;align-items:baseline}
.title{flex:1;font-size:18px;font-weight:700;letter-spacing:.5px}
.customer{margin:4px 0 10px;font-size:11px;color:${colors.textSecondary}}
table{width:100%;border-collapse:collapse}
th{font-size:9px;font-weight:600;color:${colors.textSecondary};text-transform:uppercase;letter-spacing:.5px;text-align:left}
th,td{padding:6px 0;border-top:1px solid ${colors.paperRule};vertical-align:top}
.num{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;padding-left:8px}
td.num{font-weight:600}
tr.sum td{border-top:0;padding-top:2px}
tr.sum td:first-child{font-weight:400}
.pay{margin-top:8px;padding-top:12px;border-top:2px solid ${colors.text};display:flex;gap:12px;align-items:center}
.qr{width:96px;height:96px;flex:none}
.qr svg{width:100%;height:100%;display:block}
.total{font-size:22px;font-weight:700;white-space:nowrap;font-variant-numeric:tabular-nums}
.note{margin-top:12px}
.foot{margin-top:10px;padding-top:8px;border-top:1px solid ${colors.paperRule};text-align:center}
</style></head><body>
<div class="head">${logo}<div class="col"><span class="seller">${e(view.seller.name)}</span>${view.seller.contact ? `<span class="m">${e(view.seller.contact)}</span>` : ''}</div></div>
<div class="titlerow"><span class="title">${e(view.title)}</span><span class="m">${e(view.meta)}</span></div>
${view.customer ? `<div class="customer">${e(view.customer)}</div>` : ''}
<table><thead><tr><th>${e(t('document.columnItem'))}</th><th class="num">${e(t('document.columnQuantity'))}</th><th class="num">${e(t('document.columnAmount'))}</th></tr></thead><tbody>${rows}${summary}</tbody></table>
<div class="pay">${qr}<div class="col"><span class="m">${e(t('document.total'))}</span><span class="total">${e(view.totalText)}</span>${paymentLines}</div></div>
${view.note ? `<div class="m note">${e(view.note)}</div>` : ''}
${view.footer ? `<div class="m foot">${e(view.footer)}</div>` : ''}
</body></html>`;
}

/** Tham số điều hướng sang màn xem trước. */
export function toDocumentParams(doc: BusinessDocument): { document: string } {
  return { document: JSON.stringify(doc) };
}

const isMoney = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value);
const isText = (value: unknown): value is string => typeof value === 'string';

/** Đọc lại chứng từ từ tham số điều hướng; sai dạng thì `null`. */
export function fromDocumentParams(params: Readonly<Record<string, string | undefined>>): BusinessDocument | null {
  const raw = params.document;
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;
  const value = data as Record<string, unknown>;
  const kind = documentKinds.find((item) => item === value.kind);
  if (!kind || !isText(value.number) || typeof value.issuedAt !== 'number' || !Array.isArray(value.lines)) return null;
  const lines: DocumentLine[] = [];
  for (const item of value.lines as unknown[]) {
    const line = item as Record<string, unknown> | null;
    if (!line || !isText(line.name) || typeof line.quantity !== 'number' || !Number.isFinite(line.quantity) || !isMoney(line.amount) || line.amount < 0) return null;
    lines.push({ name: line.name, quantity: line.quantity, amount: line.amount });
  }
  const adjustments: DocumentAdjustment[] = [];
  if (value.adjustments !== undefined) {
    if (!Array.isArray(value.adjustments)) return null;
    for (const item of value.adjustments as unknown[]) {
      const adjustment = item as Record<string, unknown> | null;
      if (!adjustment || !isText(adjustment.label) || !isMoney(adjustment.amount)) return null;
      adjustments.push({ label: adjustment.label, amount: adjustment.amount });
    }
  }
  return {
    kind,
    number: value.number,
    issuedAt: value.issuedAt,
    ...(isText(value.customer) ? { customer: value.customer } : {}),
    lines,
    ...(adjustments.length > 0 ? { adjustments } : {}),
    ...(isText(value.note) ? { note: value.note } : {}),
  };
}
