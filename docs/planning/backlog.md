# Backlog

31 story, mỗi story có một mockup cùng số trong `design/mockups/` và `design/screenshots/`. Cột "Trạng thái" do người làm cập nhật: `Chưa làm`, `Đang làm`, `Xong`.

## Bản 1.0 (phạm vi hiện tại, 49 điểm)

Làm theo đúng thứ tự cột đầu. Chi tiết từng story: `docs/stories/US-XX.md`; quy ước chung: `docs/conventions.md`.

| Thứ tự | Story | Nhóm | Điểm | Phụ thuộc | Mockup | Trạng thái |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | US-02 Trang chủ và Khám phá module | Nền tảng | 3 | | `02-trang-chu` | Chưa làm |
| 2 | US-03 Lãi sàn: tính lãi thật một sản phẩm | Module | 8 | US-02 | `03-lai-san` | Chưa làm |
| 3 | US-10 Bảng phí cập nhật từ xa | Nền tảng | 5 | US-03 | `10-bang-phi` | Chưa làm |
| 4 | US-08 Lưu và xem lại bản ghi | Nền tảng | 5 | US-03 | `08-da-luu` | Chưa làm |
| 5 | US-04 Lãi sàn: tính ngược giá bán | Module | 3 | US-03 | `04-tinh-nguoc-gia-ban` | Chưa làm |
| 6 | US-05 Khuyến mãi | Module | 3 | US-03 | `05-khuyen-mai` | Chưa làm |
| 7 | US-06 Quảng cáo | Module | 2 | US-03 | `06-quang-cao` | Chưa làm |
| 8 | US-07 Giá handmade | Module | 3 | US-08 | `07-gia-handmade` | Chưa làm |
| 9 | US-09 Chia sẻ kết quả thành ảnh | Nền tảng | 3 | US-03 | `09-chia-se-anh` | Chưa làm |
| 10 | US-01 Chọn nghề lần đầu | Nền tảng | 3 | US-02 | `01-chon-nghe` | Chưa làm |
| 11 | US-11 Mua gói và giới hạn bản miễn phí | Kiếm tiền | 8 | US-08, US-09 | `11-mua-goi` | Chưa làm |
| 12 | US-12 Cài đặt và dữ liệu | Nền tảng | 3 | US-08, US-11 | `12-cai-dat` | Chưa làm |

## Các bản sau (chưa kích hoạt)

Điều kiện bắt đầu của từng bản: `03-ke-hoach-phat-hanh-va-user-stories-sau-v1.0.md`; chi tiết từng story: `docs/stories/US-XX.md`. Không làm khi chưa được chủ dự án yêu cầu.

| Bản | Story | Điểm | Gói bán | Mockup | Trạng thái |
| --- | --- | --- | --- | --- | --- |
| 1.1 | US-13 Giá vốn món | 8 | Người bán | `13-gia-von-mon` | Chưa làm |
| 1.1 | US-14 Nhập hàng | 5 | Người bán | `14-nhap-hang` | Chưa làm |
| 2.0 | US-15 Xuất PDF và mã VietQR | 5 | Thợ và dịch vụ | `15-phieu-pdf` | Chưa làm |
| 2.0 | US-16 Báo giá | 8 | Thợ và dịch vụ | `16-bao-gia` | Chưa làm |
| 2.0 | US-17 Chủ trọ | 8 | Thợ và dịch vụ | `17-chu-tro` | Chưa làm |
| 2.1 | US-18 Giá công freelancer | 3 | Thợ và dịch vụ | `18-gia-cong-freelancer` | Chưa làm |
| 2.1 | US-19 Dự toán sửa nhà | 8 | Thợ và dịch vụ | `19-du-toan-sua-nha` | Chưa làm |
| 3.0 | US-20 Lương ca | 8 | Đi làm | `20-luong-ca` | Chưa làm |
| 3.0 | US-21 Lương gross/net | 5 | Đi làm | `21-luong-gross-net` | Chưa làm |
| 3.0 | US-22 Tài xế công nghệ | 8 | Đi làm | `22-tai-xe-cong-nghe` | Chưa làm |
| 3.0 | US-23 Chia tiền trọ | 5 | Đi làm | `23-chia-tien-tro` | Chưa làm |
| Đợt 4 | US-24 Lãi vay thật | 5 | Trọn bộ | `24-lai-vay-that` | Chưa làm |
| Đợt 4 | US-25 Hụi | 8 | Trọn bộ | `25-hui` | Chưa làm |
| Đợt 4 | US-26 Sổ nợ | 5 | Trọn bộ | `26-so-no` | Chưa làm |
| Đợt 4 | US-27 Sổ mừng cưới | 5 | Trọn bộ | `27-so-mung-cuoi` | Chưa làm |
| Đợt 4 | US-28 So giá đơn vị | 2 | Trọn bộ | `28-so-gia-don-vi` | Chưa làm |
| Hoãn | US-29 Quyền lợi bảo hiểm | 8 | | `29-quyen-loi-bao-hiem` | Chưa làm |
| Hoãn | US-30 Thuế hộ kinh doanh | 8 | | `30-thue-ho-kinh-doanh` | Chưa làm |
| Hoãn | US-31 Chi phí xe | 5 | | `31-chi-phi-xe` | Chưa làm |

## Câu hỏi mở

- Stack công nghệ của app: đã ghi trong `AGENTS.md` theo stack hiện tại của app lịch âm; chờ chủ dự án xác nhận. Nhà cung cấp đo lường, quảng cáo và hosting cấu hình chưa chốt.
- Bảng phí thật của Shopee, TikTok Shop, Lazada cho tệp cấu hình ở US-10.
- Giá nâng cấp từ gói Người bán lên Trọn bộ (US-11, AC 10).
- Giới hạn bản miễn phí của các module sau 1.0 đang tạm đặt là 3 (báo giá, khách, phòng trọ, người nợ).
