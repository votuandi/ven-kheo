import { darkRuns, qrMatrix, qrSvg, QR_QUIET_ZONE } from '@/core/qr-matrix';
import { vietQrPayload } from '@/core/vietqr';

describe('qrMatrix', () => {
  const payload = vietQrPayload({ bin: '970436', accountNumber: '0011001234567', amount: 800000, content: 'BG0012 Chi Hoa' });

  it('dựng ma trận vuông có ba ô định vị ở góc', () => {
    const matrix = qrMatrix(payload);
    const size = matrix.length;
    expect(size).toBeGreaterThanOrEqual(21);
    expect((size - 17) % 4).toBe(0);
    for (const row of matrix) expect(row).toHaveLength(size);
    // Hàng đầu của ô định vị: 7 ô đen liền.
    expect(matrix[0]?.slice(0, 7)).toEqual(Array(7).fill(true));
    expect(matrix[0]?.slice(size - 7)).toEqual(Array(7).fill(true));
    expect(matrix[size - 1]?.slice(0, 7)).toEqual(Array(7).fill(true));
  });

  it('cùng chuỗi thì cùng ma trận', () => {
    expect(qrMatrix(payload)).toEqual(qrMatrix(payload));
  });
});

describe('darkRuns', () => {
  it('gom các ô đen liền nhau', () => {
    expect(darkRuns([true, true, false, true, false, false, true])).toEqual([
      [0, 2],
      [3, 1],
      [6, 1],
    ]);
    expect(darkRuns([false, false])).toEqual([]);
  });
});

describe('qrSvg', () => {
  it('vẽ đúng số ô đen, có vùng trắng quanh mã', () => {
    const matrix = [
      [true, false],
      [true, true],
    ];
    const svg = qrSvg(matrix, { dark: '#000', light: '#fff' });
    const size = 2 + 2 * QR_QUIET_ZONE;
    expect(svg).toContain(`viewBox="0 0 ${size} ${size}"`);
    expect(svg).toContain('M4 4h1v1h-1z');
    expect(svg).toContain('M4 5h2v1h-2z');
  });
});
