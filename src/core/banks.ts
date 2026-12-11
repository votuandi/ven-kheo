// Ngân hàng nhận chuyển khoản qua VietQR (US-15), kèm mã BIN do NAPAS cấp. Mã BIN đi vào mã QR; tên chỉ để hiện.
// Danh sách gồm các ngân hàng phổ biến; đối chiếu lại với danh sách NAPAS trước khi phát hành (AC 2 quét thử
// bằng app ngân hàng thật).

export type Bank = {
  /** Mã BIN 6 chữ số của ngân hàng trong hệ thống NAPAS. */
  bin: string;
  /** Tên ngắn hay dùng, hiện ở hồ sơ và trên phiếu. */
  shortName: string;
};

export const banks: readonly Bank[] = [
  { bin: '970436', shortName: 'Vietcombank' },
  { bin: '970415', shortName: 'VietinBank' },
  { bin: '970418', shortName: 'BIDV' },
  { bin: '970405', shortName: 'Agribank' },
  { bin: '970407', shortName: 'Techcombank' },
  { bin: '970422', shortName: 'MB Bank' },
  { bin: '970416', shortName: 'ACB' },
  { bin: '970432', shortName: 'VPBank' },
  { bin: '970423', shortName: 'TPBank' },
  { bin: '970403', shortName: 'Sacombank' },
  { bin: '970441', shortName: 'VIB' },
  { bin: '970443', shortName: 'SHB' },
  { bin: '970437', shortName: 'HDBank' },
  { bin: '970448', shortName: 'OCB' },
  { bin: '970426', shortName: 'MSB' },
  { bin: '970440', shortName: 'SeABank' },
  { bin: '970431', shortName: 'Eximbank' },
  { bin: '970449', shortName: 'LPBank' },
  { bin: '970428', shortName: 'Nam A Bank' },
  { bin: '970409', shortName: 'Bac A Bank' },
  { bin: '970425', shortName: 'ABBANK' },
  { bin: '970454', shortName: 'BVBank' },
  { bin: '970412', shortName: 'PVcomBank' },
  { bin: '970452', shortName: 'KienlongBank' },
  { bin: '970419', shortName: 'NCB' },
  { bin: '970433', shortName: 'Vietbank' },
  { bin: '546034', shortName: 'Cake' },
  { bin: '963388', shortName: 'Timo' },
];

export function findBank(bin: string): Bank | undefined {
  return banks.find((bank) => bank.bin === bin);
}
