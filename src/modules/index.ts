// Sổ module của app. Thứ tự ở đây là thứ tự hiện trên Trang chủ:
// ưu tiên tiện ích phổ quát nhất, tiếp cận nhiều tệp người dùng và dùng thường xuyên nhất lên đầu.
// Thêm module: tạo src/modules/<ma>/index.ts rồi thêm vào danh sách này. Không sửa vỏ app.
import { createModuleRegistry } from '@/core/module-registry';

import { baoGia } from './bao-gia';
import { chiTieu } from './chi-tieu';
import { chiaTienTro } from './chia-tien-tro';
import { chuTro } from './chu-tro';
import { duToan } from './du-toan';
import { giaCong } from './gia-cong';
import { giaHandmade } from './gia-handmade';
import { giaVonMon } from './gia-von-mon';
import { heoDat } from './heo-dat';
import { khuyenMai } from './khuyen-mai';
import { laiSan } from './lai-san';
import { laiVay } from './lai-vay';
import { luongCa } from './luong-ca';
import { luongGrossNet } from './luong-gross-net';
import { mungCuoi } from './mung-cuoi';
import { nhapHang } from './nhap-hang';
import { quangCao } from './quang-cao';
import { soGia } from './so-gia';
import { soNo } from './so-no';
import { taiXe } from './tai-xe';

export const moduleRegistry = createModuleRegistry([
  // Nhóm 1: Phổ quát hằng ngày / hằng tuần cho hầu hết mọi người dùng
  chiTieu,
  heoDat,
  soNo,
  soGia,
  // Nhóm 2: Tài chính cá nhân & đời sống đại chúng
  luongGrossNet,
  laiVay,
  chiaTienTro,
  // Nhóm 3: Bán hàng online (tệp kinh doanh đông nhất)
  laiSan,
  khuyenMai,
  quangCao,
  nhapHang,
  // Nhóm 4: Đời sống & thu nhập linh hoạt
  mungCuoi,
  luongCa,
  taiXe,
  // Nhóm 5: Quán nhỏ, handmade & dịch vụ
  giaVonMon,
  giaHandmade,
  baoGia,
  // Nhóm 6: Nghề chuyên biệt
  chuTro,
  giaCong,
  duToan,
]);
