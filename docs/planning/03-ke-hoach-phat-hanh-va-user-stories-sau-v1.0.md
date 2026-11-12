# Vén Khéo – Kế hoạch phát hành và user stories sau bản 1.0

Cập nhật: Nov 11, 2026

Tài liệu này giữ kế hoạch phát hành; nội dung từng story nằm ở `docs/stories/US-XX.md`. Tài liệu nối tiếp [User stories bản 1.0](02-user-stories-v1.0.md): 19 story, US-13 đến US-31, phủ 18 module còn lại trong pool và chia thành 5 bản phát hành cùng một nhóm hoãn. Mọi story dùng lại nền tảng của bản 1.0 (lưu bản ghi, chia sẻ ảnh, bảng cấu hình từ xa, mua gói) và các quy ước chung ở [`docs/conventions.md`](../conventions.md).

## Kế hoạch phát hành

Sau bản 1.0 có 5 bản phát hành, tổng 96 điểm; nhóm hoãn thêm 21 điểm và chỉ làm khi có yêu cầu từ người dùng. Mỗi bản nhắm một nhóm nghề và chỉ bắt đầu khi bản trước đạt mốc số liệu.

| Bản | Nhóm nghề | Story | Điểm | Gói bán | Điều kiện bắt đầu |
| --- | --- | --- | --- | --- | --- |
| 1.1 | Quán nhỏ, người nhập hàng | US-13 Giá vốn món, US-14 Nhập hàng | 13 | Người bán | Bản 1.0 đạt 1.000 lượt tải, 25% người dùng lưu bản ghi, 1% trả tiền |
| 2.0 | Thợ, chủ trọ | US-15 Xuất PDF và VietQR, US-16 Báo giá, US-17 Chủ trọ | 21 | Thợ và dịch vụ | Bản 1.1 phát hành xong, không còn lỗi tính sai mở |
| 2.1 | Dịch vụ tự do, thợ xây | US-18 Giá công freelancer, US-19 Dự toán sửa nhà | 11 | Thợ và dịch vụ | Có 30 người mua gói Thợ và dịch vụ |
| 3.0 | Người làm ca, tài xế | US-20 Lương ca, US-21 Lương gross/net, US-22 Tài xế công nghệ, US-23 Chia tiền trọ | 26 | Đi làm | Bản 2.1 phát hành xong |
| Đợt 4 | Gia đình, tạp hóa | US-24 Lãi vay thật, US-25 Hụi, US-26 Sổ nợ, US-27 Sổ mừng cưới, US-28 So giá đơn vị | 25 | Trọn bộ | 3.000 người dùng hoạt động mỗi tháng |
| Hoãn |  | US-29 Quyền lợi bảo hiểm, US-30 Thuế hộ kinh doanh, US-31 Chi phí xe | 21 |  | Có yêu cầu lặp lại từ người dùng |

Trong đợt 4, mỗi lần chỉ làm 1–2 module có lượt "Báo tôi khi có" cao nhất (sự kiện `module_interest` ở US-02).

### Việc làm ở mỗi bản phát hành

1. Đăng ký module mới vào sổ module và gắn vào nghề tương ứng ở màn Chọn nghề.
2. Thêm mã module vào gói bán tương ứng; người đã mua gói đó tự được mở khóa.
3. Viết bộ test tính tay cho từng hàm tính trước khi làm giao diện.
4. Thử nghiệm kín với ít nhất 10 người đúng nghề trong 1 tuần.
5. Cập nhật ảnh chụp và mô tả trên store theo nhóm nghề mới.

### Mockup

Thư mục [`design/mockups/`](../../design/README.md) có đủ 31 màn hình, mỗi story một tệp cùng số: 01 đến 12 cho bản 1.0 và 13 đến 31 cho các story trong tài liệu này. Thiết kế dùng nền phẳng, thẻ kính mờ và bảng màu xanh dương, xanh ngọc, vàng.

## Bản 1.1: quán nhỏ và người nhập hàng

- [US-13 Giá vốn món (8 điểm)](../stories/US-13.md)
- [US-14 Nhập hàng (5 điểm)](../stories/US-14.md)

## Bản 2.0: thợ và chủ trọ

- [US-15 Xuất PDF và mã VietQR (5 điểm, nền tảng)](../stories/US-15.md)
- [US-16 Báo giá (8 điểm)](../stories/US-16.md)
- [US-17 Chủ trọ (8 điểm)](../stories/US-17.md)

## Bản 2.1: dịch vụ tự do và thợ xây

- [US-18 Giá công freelancer (3 điểm)](../stories/US-18.md)
- [US-19 Dự toán sửa nhà (8 điểm)](../stories/US-19.md)

## Bản 3.0: người làm ca và tài xế

Bản này mở gói Đi làm và là bản đầu tiên dựa nhiều vào quảng cáo.

- [US-20 Lương ca (8 điểm)](../stories/US-20.md)
- [US-21 Lương gross/net (5 điểm)](../stories/US-21.md)
- [US-22 Tài xế công nghệ (8 điểm)](../stories/US-22.md)
- [US-23 Chia tiền trọ (5 điểm)](../stories/US-23.md)

## Đợt 4: gia đình và tạp hóa

Năm module độc lập nhau; mỗi lần chỉ làm 1–2 module có nhiều lượt đăng ký quan tâm nhất.

- [US-24 Lãi vay thật (5 điểm)](../stories/US-24.md)
- [US-25 Hụi (8 điểm)](../stories/US-25.md)
- [US-26 Sổ nợ (5 điểm)](../stories/US-26.md)
- [US-27 Sổ mừng cưới (5 điểm)](../stories/US-27.md)
- [US-28 So giá đơn vị (2 điểm)](../stories/US-28.md)

## Nhóm hoãn

Ba story này đã có đủ mô tả và mockup, nhưng chỉ đưa vào làm khi có yêu cầu lặp lại từ người dùng. Hai story đầu phụ thuộc quy định pháp luật; mọi con số trong ví dụ là giả định để minh họa cách tính và phải được đối chiếu với văn bản hiện hành trước khi làm.

- [US-29 Quyền lợi bảo hiểm (8 điểm)](../stories/US-29.md)
- [US-30 Thuế hộ kinh doanh (8 điểm)](../stories/US-30.md)
- [US-31 Chi phí xe (5 điểm)](../stories/US-31.md)
