// Sổ module của app. Thứ tự ở đây là thứ tự hiện trên Trang chủ: module dùng nhiều nhất đứng đầu.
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

export const moduleRegistry = createModuleRegistry([laiSan, khuyenMai, quangCao, giaHandmade, giaVonMon, nhapHang, baoGia, chuTro, giaCong, duToan, luongCa, luongGrossNet, taiXe, chiaTienTro, laiVay, soNo, mungCuoi, soGia, heoDat, chiTieu]);
