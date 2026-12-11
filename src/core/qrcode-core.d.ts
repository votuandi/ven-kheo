// Bộ mã hóa QR của gói `qrcode`, nhập thẳng phần lõi thuần JS để không kéo theo phần dựng ảnh cho Node.
declare module 'qrcode/lib/core/qrcode' {
  export type QRCodeErrorCorrection = 'L' | 'M' | 'Q' | 'H';
  export type BitMatrix = { size: number; get(row: number, col: number): number | boolean };
  export function create(text: string, options?: { errorCorrectionLevel?: QRCodeErrorCorrection }): { modules: BitMatrix; version: number };
}
