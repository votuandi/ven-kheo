// Ma trận ô của mã QR (US-15) và cách vẽ: SVG cho tệp PDF, các đoạn ô đen liền nhau cho bản xem trước trên màn.
import { create } from 'qrcode/lib/core/qrcode';

/** Ma trận vuông; `true` là ô đen. Chưa có vùng trắng quanh mã. */
export type QrMatrix = readonly (readonly boolean[])[];

/** Vùng trắng quanh mã theo chuẩn QR, tính bằng số ô. */
export const QR_QUIET_ZONE = 4;

/** Mã hóa chuỗi thành ma trận QR, mức sửa lỗi M như các app ngân hàng dùng cho VietQR. */
export function qrMatrix(text: string): QrMatrix {
  const { modules } = create(text, { errorCorrectionLevel: 'M' });
  return Array.from({ length: modules.size }, (_, row) => Array.from({ length: modules.size }, (_, col) => Boolean(modules.get(row, col))));
}

/** Các đoạn ô đen liền nhau trong một hàng: `[cột đầu, số ô]`. */
export function darkRuns(row: readonly boolean[]): readonly (readonly [number, number])[] {
  const runs: [number, number][] = [];
  let start = -1;
  row.forEach((dark, col) => {
    if (dark && start < 0) start = col;
    if (!dark && start >= 0) {
      runs.push([start, col - start]);
      start = -1;
    }
  });
  if (start >= 0) runs.push([start, row.length - start]);
  return runs;
}

/** SVG vẽ mã QR kèm vùng trắng, co giãn theo khung chứa. `dark`, `light` là màu lấy từ theme. */
export function qrSvg(matrix: QrMatrix, { dark, light }: { dark: string; light: string }): string {
  const size = matrix.length + 2 * QR_QUIET_ZONE;
  const path = matrix
    .flatMap((row, y) => darkRuns(row).map(([x, width]) => `M${x + QR_QUIET_ZONE} ${y + QR_QUIET_ZONE}h${width}v1h-${width}z`))
    .join('');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges">` +
    `<rect width="${size}" height="${size}" fill="${light}"/><path d="${path}" fill="${dark}"/></svg>`
  );
}
