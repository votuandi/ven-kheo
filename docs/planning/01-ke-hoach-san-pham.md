# Kế hoạch sản phẩm

Bản rút gọn cho việc phát triển. Phần phân tích cạnh tranh, kịch bản doanh thu và kế hoạch kinh doanh đầy đủ nằm trong tài liệu "Vén Khéo – Kế hoạch sản phẩm và kinh doanh" của chủ dự án, không sao chép vào repo.

## Sản phẩm

Vén Khéo là một app, một codebase, gồm nhiều module tính toán cắm vào một nền tảng chung. Ra mắt hẹp cho người bán hàng online với 4 module, rồi mở rộng theo từng nhóm nghề khi bản trước đạt mốc số liệu.

Câu định vị của bản 1.0: "Vén Khéo: tính đúng lãi thật trước khi bán".

## Pool module

| Đợt | Module | Người dùng | Story |
| --- | --- | --- | --- |
| 1 (bản 1.0) | Lãi sàn | Người bán Shopee, TikTok Shop, Lazada | US-03, US-04 |
| 1 (bản 1.0) | Khuyến mãi | Người bán online | US-05 |
| 1 (bản 1.0) | Quảng cáo | Người bán online | US-06 |
| 1 (bản 1.0) | Giá handmade | Người làm đồ thủ công | US-07 |
| 1 (bản 1.1) | Giá vốn món | Quán nước, bếp bánh, quán ăn nhỏ | US-13 |
| 1 (bản 1.1) | Nhập hàng | Người order Taobao, 1688 | US-14 |
| 2 (bản 2.0) | Báo giá | Thợ, dịch vụ tự do | US-15, US-16 |
| 2 (bản 2.0) | Chủ trọ | Chủ trọ 5–20 phòng | US-17 |
| 2 (bản 2.1) | Giá công freelancer | Designer, thợ ảnh, makeup | US-18 |
| 2 (bản 2.1) | Dự toán sửa nhà | Thợ xây, thầu nhỏ | US-19 |
| 3 (bản 3.0) | Lương ca | Công nhân, điều dưỡng, bảo vệ | US-20 |
| 3 (bản 3.0) | Lương gross/net | Người đi làm | US-21 |
| 3 (bản 3.0) | Tài xế công nghệ | Tài xế xe công nghệ, giao hàng | US-22 |
| 3 (bản 3.0) | Chia tiền trọ | Người ở ghép | US-23 |
| 4 | Lãi vay thật | Người vay trả góp | US-24 |
| 4 | Hụi | Chủ hụi, người chơi hụi | US-25 |
| 4 | Sổ nợ | Tạp hóa, người bán nhỏ | US-26 |
| 4 | Sổ mừng cưới | Gia đình | US-27 |
| 4 | So giá đơn vị | Người đi chợ | US-28 |
| Hoãn | Quyền lợi bảo hiểm | Người lao động | US-29 |
| Hoãn | Thuế hộ kinh doanh | Hộ kinh doanh | US-30 |
| Hoãn | Chi phí xe | Chủ xe | US-31 |

## Kiến trúc

- **Công nghệ:** dùng lại stack đa nền tảng và quy trình build của app lịch âm (`votuandi/luna-calendar`). Không chọn công nghệ mới.
- **Vỏ app:** màn chọn nghề ở lần mở đầu, trang chủ chỉ hiện module của nghề đã chọn, mục Khám phá cho phần còn lại.
- **Hợp đồng module:** mỗi module khai báo trường nhập, một hàm tính thuần, màn kết quả và kiểu bản ghi lưu lại. Thêm module không đụng vào vỏ app.
- **Lưu trữ:** cơ sở dữ liệu cục bộ trên máy, không đăng nhập, dùng được khi mất mạng.
- **Dữ liệu thay đổi theo thời gian:** bảng phí sàn, hệ số lương, tham số thuế nằm trong một tệp JSON có số phiên bản trên hosting tĩnh. App tải khi mở và luôn hiện ngày cập nhật.
- **Dịch vụ dùng chung:** mua trong app, quảng cáo, xuất PDF, chia sẻ kết quả thành ảnh, sao lưu, đo lường sự kiện, đa ngôn ngữ.
- **Không có backend** ở bản 1.0. Chuyển dữ liệu giữa hai máy bằng tệp sao lưu.

## Bảo đảm tính đúng

- Mỗi hàm tính có bộ test với ví dụ tính tay. Không phát hành module thiếu bộ test.
- Mọi hệ số mặc định cho người dùng sửa; màn kết quả hiện từng dòng cộng trừ.
- Mỗi module ghi rõ kết quả chỉ để tham khảo, kèm ngày cập nhật dữ liệu.

## Miễn phí và trả phí

Mọi phép tính miễn phí và không giới hạn. Tiền thu ở phần lưu trữ và đầu ra.

| Tính năng | Miễn phí | Đã mua gói |
| --- | --- | --- |
| Tính toán | Không giới hạn | Không giới hạn |
| Lưu bản ghi | 3 mỗi module | Không giới hạn |
| Ảnh chia sẻ | Có logo Vén Khéo | Tùy chọn bỏ logo |
| Sao lưu ra tệp, xuất CSV | Không | Có |
| Quảng cáo | Banner ở Trang chủ và Đã lưu | Tắt hết |

Màn tính không bao giờ có quảng cáo.

## Gói bán (mua một lần)

| Gói | Gồm | Giá |
| --- | --- | --- |
| Người bán | Module đợt 1 | 49.000 đ |
| Thợ và dịch vụ | Module đợt 2 | 79.000 đ |
| Đi làm | Module đợt 3 | 29.000 đ |
| Trọn bộ | Mọi module hiện có và sau này | 99.000 đ |

Bản 1.0 chỉ bán gói Người bán và Trọn bộ. Giá hiển thị lấy từ store, không viết cứng.

## Lộ trình

| Bản | Nội dung | Điều kiện bắt đầu |
| --- | --- | --- |
| 1.0 | Nền tảng, Lãi sàn, Khuyến mãi, Quảng cáo, Giá handmade | Đang làm |
| 1.1 | Giá vốn món, Nhập hàng | Bản 1.0 đạt 1.000 lượt tải, 25% người dùng lưu bản ghi, 1% trả tiền |
| 2.0 | Xuất PDF và VietQR, Báo giá, Chủ trọ | Bản 1.1 phát hành xong, không còn lỗi tính sai mở |
| 2.1 | Giá công freelancer, Dự toán sửa nhà | Có 30 người mua gói Thợ và dịch vụ |
| 3.0 | Lương ca, Lương gross/net, Tài xế công nghệ, Chia tiền trọ | Bản 2.1 phát hành xong |
| Đợt 4 | 1–2 module mỗi lần, theo lượt đăng ký quan tâm | 3.000 người dùng hoạt động mỗi tháng |

## Sự kiện đo lường

Các mốc trên được tính từ sự kiện app gửi. Sự kiện chỉ mang mã module và loại thao tác, không mang tên sản phẩm hay số tiền.

| Sự kiện | Story |
| --- | --- |
| `onboarding_interest`, `module_interest` | US-01, US-02 |
| `calc_completed` | US-03 |
| `record_saved` | US-08 |
| `result_shared` | US-09 |
| `fee_config_rejected` | US-10 |
| `paywall_shown`, `purchase_started`, `purchase_completed`, `purchase_failed` | US-11 |
