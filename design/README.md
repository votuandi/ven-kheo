# Thiết kế

31 màn hình, mỗi story một màn cùng số. Phong cách: nền phẳng, thẻ kính mờ (liquid glass), không dùng gradient, bảng màu xanh dương, xanh ngọc và vàng.

## Tệp

- `mockups/NN-ten.html`: HTML tĩnh khổ 390 × 844, mở trực tiếp bằng trình duyệt. Không có logic; các liên kết giữa màn chỉ để minh họa luồng.
- `screenshots/NN-ten.png`: ảnh của từng mockup ở độ phân giải gấp đôi.
- `tokens.json`: giá trị màu, chữ, bo góc, khoảng cách.

Ảnh chụp dùng font thay thế vì máy dựng ảnh không tải được Be Vietnam Pro. Bố cục đúng, nét chữ khác đôi chút. Mở tệp HTML khi có mạng để thấy đúng font.

Màn 01 đến 12 viết bằng style nội tuyến; màn 13 đến 31 dùng class trong thẻ `<style>`. Giá trị giống nhau, lấy theo `tokens.json`.

**Dùng cho agent:** mã nguồn HTML là nguồn chính cho bố cục, chuỗi và giá trị style; đọc tệp của đúng màn đang làm. Ảnh PNG chỉ mở khi bố cục trong HTML khó hình dung hoặc khi cần so nhanh một màn, vì ảnh dùng font thay thế và mỗi lần xem tốn khoảng 1.500 token.

## Danh sách màn hình

| Số | Màn hình | Story |
| --- | --- | --- |
| 01 | Chọn nghề | US-01 |
| 02 | Trang chủ | US-02 |
| 03 | Lãi sàn | US-03 |
| 04 | Tính ngược giá bán | US-04 |
| 05 | Khuyến mãi | US-05 |
| 06 | Quảng cáo | US-06 |
| 07 | Giá handmade | US-07 |
| 08 | Đã lưu | US-08 |
| 09 | Chia sẻ ảnh | US-09 |
| 10 | Bảng phí | US-10 |
| 11 | Mua gói | US-11 |
| 12 | Cài đặt | US-12 |
| 13 | Giá vốn món | US-13 |
| 14 | Nhập hàng | US-14 |
| 15 | Phiếu PDF | US-15 |
| 16 | Báo giá | US-16 |
| 17 | Chủ trọ | US-17 |
| 18 | Giá công freelancer | US-18 |
| 19 | Dự toán sửa nhà | US-19 |
| 20 | Lương ca | US-20 |
| 21 | Lương gross/net | US-21 |
| 22 | Tài xế công nghệ | US-22 |
| 23 | Chia tiền trọ | US-23 |
| 24 | Lãi vay thật | US-24 |
| 25 | Hụi | US-25 |
| 26 | Sổ nợ | US-26 |
| 27 | Sổ mừng cưới | US-27 |
| 28 | So giá đơn vị | US-28 |
| 29 | Quyền lợi bảo hiểm | US-29 |
| 30 | Thuế hộ kinh doanh | US-30 |
| 31 | Chi phí xe | US-31 |

## Mẫu bố cục

- **Màn tính** (03, 05, 06, 07, 13, 14, 16 đến 25, 29 đến 31): thanh tiêu đề có nút quay lại, các thẻ kính chứa trường nhập, và khối kết quả nền xanh bo hai góc trên, luôn dính đáy màn hình. Con số chính nằm trong khối kết quả.
- **Màn danh sách** (02, 08, 12, 26, 27): tiêu đề lớn, các nhóm thẻ kính có nhãn nhóm viết hoa.
- **Thanh điều hướng** (02, 08, 12): ba mục. Mockup vẽ viên kính nổi để minh họa; khi dựng thật dùng thanh tab của hệ điều hành. Màn tính không có thanh điều hướng.
- **Tấm trượt và màn phủ** (04, 09, 11): nền xanh đậm phía sau.

## Từ mockup sang app thật

Mockup là HTML vẽ tay: nó quyết định bố cục, thứ bậc nội dung, màu và chữ. Thanh tab, tiêu đề, tấm trượt, công tắc và thanh phân đoạn dựng bằng control của hệ điều hành, không vẽ lại. Bảng chuyển đổi đầy đủ: `docs/agents/playbooks/ui-and-design.md`. Giọng văn: `voice.md`.

Bản 1.0 chỉ có giao diện sáng. Giao diện tối là US-32 (nice-to-have, làm sau bản 1.0): cần bộ token tối và mockup ba màn 02, 03, 11 được duyệt trước khi làm. Khi có, token tối nằm cạnh token sáng trong `tokens.json` với cùng tên vai trò.

## Quy tắc

- Kính mờ chỉ dùng cho thẻ nội dung và thanh nổi. Khối kết quả là màu đặc để chữ trắng đủ tương phản.
- Vàng `#F2C84B` dành cho hành động chính trên nền xanh và nhãn cần chú ý. Chữ trên nền vàng dùng màu chữ chính, không dùng trắng.
- Lãi và lỗ phân biệt bằng dấu cộng trừ, chữ "Lỗ" và màu.
- Số tiền căn phải, dùng chữ số đều chiều rộng, không xuống dòng.
- Vùng chạm tối thiểu 44 px.

## Lưu ý về nội dung mockup

- Mức phí sàn, tỷ lệ thuế, mức đóng bảo hiểm là số minh họa.
- Chỗ ghi trong ngoặc vuông như `[NGÀY HIỆU LỰC]`, `[TÊN NGÂN HÀNG]` là nơi app điền dữ liệu thật.
- Tên người, tên cửa hàng trong mockup là ví dụ.
