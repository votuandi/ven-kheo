# Vén Khéo – User stories bản 1.0

Cập nhật: Nov 11, 2026

Bản 1.0 gồm 12 story: 5 story nền tảng, 5 story tính toán cho người bán online và 2 story kiếm tiền, cài đặt. Mỗi story có một màn hình mockup cùng số trên canvas [Vén Khéo – Mockup bản 1.0](../../design/README.md).

## Tổng quan

Tổng ước tính là 49 điểm. Thứ tự làm đi từ vỏ app, qua module Lãi sàn để chốt hợp đồng module, rồi mới nhân ra các module còn lại.

| Thứ tự làm | Story | Nhóm | Điểm | Phụ thuộc |
| --- | --- | --- | --- | --- |
| 1 | US-02 Trang chủ và Khám phá module | Nền tảng | 3 |  |
| 2 | US-03 Lãi sàn: tính lãi thật một sản phẩm | Module | 8 | US-02 |
| 3 | US-10 Bảng phí cập nhật từ xa | Nền tảng | 5 | US-03 |
| 4 | US-08 Lưu và xem lại bản ghi | Nền tảng | 5 | US-03 |
| 5 | US-04 Lãi sàn: tính ngược giá bán | Module | 3 | US-03 |
| 6 | US-05 Khuyến mãi | Module | 3 | US-03 |
| 7 | US-06 Quảng cáo | Module | 2 | US-03 |
| 8 | US-07 Giá handmade | Module | 3 | US-08 |
| 9 | US-09 Chia sẻ kết quả thành ảnh | Nền tảng | 3 | US-03 |
| 10 | US-01 Chọn nghề lần đầu | Nền tảng | 3 | US-02 |
| 11 | US-11 Mua gói và giới hạn bản miễn phí | Kiếm tiền | 8 | US-08, US-09 |
| 12 | US-12 Cài đặt và dữ liệu | Nền tảng | 3 | US-08, US-11 |

### Quy ước chung cho mọi story

- **Tiền tệ:** hiển thị dạng 150.000 đ, dấu chấm ngăn nghìn; lưu trong máy bằng số nguyên đồng, không dùng số thực.
- **Nhập liệu:** ô tiền và ô phần trăm mở bàn phím số; kết quả tính lại ngay khi gõ, không cần nút Tính.
- **Hàm tính:** là hàm thuần, tách khỏi giao diện, có test với ví dụ tính tay. Các số trong mockup là ví dụ đã được tính tay và dùng làm test đầu tiên.
- **Ngoại tuyến:** mọi story chạy được khi mất mạng, trừ mua gói và tải bảng phí mới.
- **Trợ năng:** vùng chạm tối thiểu 44 px; lãi và lỗ phân biệt bằng cả dấu, chữ và màu.
- **Đo lường:** mỗi story ghi rõ sự kiện cần gửi để tính các mốc quyết định trong kế hoạch kinh doanh.
- **Mức phí trong mockup** là số minh họa. Mức thật lấy từ tệp cấu hình ở US-10.

## US-01 Chọn nghề lần đầu

Là người mới cài app, tôi muốn chọn công việc của mình ngay lần mở đầu tiên, để app chỉ hiện những phép tính tôi cần.

### Mô tả chi tiết

**Thiết kế.** Mockup: artboard "01 Chọn nghề" trên [canvas](../../design/README.md). Một màn duy nhất, không có bước giới thiệu. Nghề đã có module hiện viền xanh dương và dấu tích khi chọn; nghề chưa có module gắn nhãn "Sắp có".

**Mô tả tính năng.**

- Hiện 5 nhóm nghề: Bán hàng online, Làm đồ handmade, Quán ăn đồ uống, Thợ dịch vụ tự do, Đi làm theo ca.
- Cho chọn nhiều nghề cùng lúc. Nút chính đổi chữ theo số nghề đã chọn.
- Chọn một nghề "Sắp có" được tính là đăng ký quan tâm: app ghi sự kiện và báo sẽ thông báo khi có module.
- "Bỏ qua, xem tất cả" đưa thẳng vào Trang chủ với toàn bộ module.
- Lựa chọn lưu trong máy và sửa được ở Cài đặt (US-12).

**User journey.**

1. Người dùng mở app lần đầu và thấy câu hỏi "Bạn đang làm công việc gì?".
2. Người dùng chạm "Bán hàng online" và "Làm đồ handmade".
3. Nút chính đổi thành "Bắt đầu với 2 nghề".
4. Người dùng chạm nút và vào Trang chủ, thấy đúng các module của hai nghề đó.

**Kỳ vọng.**

- Từ lúc mở app đến lúc thấy module đầu tiên mất không quá 2 lần chạm.
- Số lượt chọn nghề "Sắp có" cho biết nên làm đợt nào trước.

### AC

1. Cho người dùng mở app lần đầu, khi app khởi động xong, thì màn Chọn nghề hiện ra trước Trang chủ.
2. Cho người dùng đã hoàn tất hoặc bỏ qua màn này, khi mở lại app, thì app vào thẳng Trang chủ.
3. Khi chưa chọn nghề nào, thì nút chính bị vô hiệu và chỉ "Bỏ qua, xem tất cả" dùng được.
4. Khi chọn N nghề đã có module, thì nút chính hiện "Bắt đầu với N nghề" và Trang chủ chỉ ghim module của các nghề đó.
5. Khi chọn một nghề "Sắp có", thì app gửi sự kiện `onboarding_interest` kèm mã nghề và hiện dòng "Sẽ báo bạn khi có".
6. Khi chỉ chọn nghề "Sắp có", thì nút chính vẫn dùng được và Trang chủ hiện toàn bộ module hiện có.
7. Lựa chọn nghề còn nguyên sau khi tắt và mở lại app.

## US-02 Trang chủ và Khám phá module

Là người dùng, tôi muốn thấy ngay các phép tính của nghề mình và những gì vừa tính, để mở đúng công cụ trong một lần chạm.

### Mô tả chi tiết

**Thiết kế.** Mockup: artboard "02 Trang chủ" trên [canvas](../../design/README.md). Từ trên xuống: dải báo bảng phí, lưới "Của bạn", danh sách "Gần đây", hàng "Khám phá", thanh điều hướng 3 mục dạng viên nổi bằng kính mờ. Module dùng nhiều nhất của nghề được tô nền xanh dương.

**Mô tả tính năng.**

- Vỏ app đọc danh sách module từ một sổ đăng ký. Mỗi module khai báo mã, tên, mô tả một dòng, biểu tượng, nghề, trạng thái (đang có hoặc sắp có).
- "Của bạn" hiện module thuộc các nghề đã chọn ở US-01.
- "Gần đây" hiện 3 bản ghi đã lưu mới nhất, kèm con số kết quả chính.
- "Khám phá" hiện module ngoài nghề đã chọn và module sắp có.
- Dải báo bảng phí chỉ hiện trong 7 ngày sau khi bảng phí đổi (US-10).

**User journey.**

1. Người dùng mở app và thấy 4 module của nghề bán hàng.
2. Người dùng chạm "Lãi sàn" và vào màn tính.
3. Lần sau quay lại, người dùng chạm "Áo thun cổ tròn" ở "Gần đây" để mở lại bản ghi cũ.

**Kỳ vọng.**

- Thêm một module mới chỉ cần đăng ký vào sổ, không sửa mã Trang chủ.
- Trang chủ hiện xong trong 1 giây trên máy tầm trung, kể cả khi mất mạng.

### AC

1. Cho người dùng đã chọn nghề, khi vào Trang chủ, thì "Của bạn" chỉ gồm module đang có của các nghề đó.
2. Cho người dùng đã bỏ qua chọn nghề, khi vào Trang chủ, thì "Của bạn" gồm mọi module đang có và "Khám phá" chỉ còn module sắp có.
3. Khi chạm một thẻ module đang có, thì app mở màn tính của module đó.
4. Khi chạm một module sắp có, thì app hiện mô tả ngắn và nút "Báo tôi khi có", đồng thời gửi sự kiện `module_interest` kèm mã module.
5. Khi chưa có bản ghi nào, thì mục "Gần đây" ẩn hoàn toàn.
6. Khi chạm một dòng "Gần đây", thì app mở đúng bản ghi với đầy đủ số đã nhập.
7. Thanh điều hướng có 3 mục Trang chủ, Đã lưu, Cài đặt và giữ nguyên trạng thái từng mục khi chuyển qua lại.
8. Có test xác nhận một module giả đăng ký vào sổ thì hiện trên Trang chủ mà không đổi mã vỏ app.

## US-03 Lãi sàn: tính lãi thật một sản phẩm

Là người bán trên sàn, tôi muốn nhập giá bán và các chi phí của một sản phẩm, để biết mỗi đơn thật sự lãi bao nhiêu sau mọi khoản phí.

### Mô tả chi tiết

**Thiết kế.** Mockup: artboard "03 Lãi sàn" trên [canvas](../../design/README.md). Chọn sàn ở trên cùng, thẻ nhập liệu ở giữa, thẻ phí sàn do app tự tính, và khối kết quả nền xanh dương luôn nằm cuối màn hình.

**Mô tả tính năng.**

- Chọn sàn: Shopee, TikTok Shop, Lazada. Mỗi sàn nạp bộ phí mặc định từ bảng phí (US-10).
- Trường nhập: giá bán, giá vốn, voucher shop chịu, quảng cáo mỗi đơn, đóng gói. Chỉ giá bán và giá vốn là bắt buộc.
- Phí sàn gồm phí phần trăm (hoa hồng nền tảng, phí giao dịch) và phí cố định mỗi đơn. Người dùng sửa được từng mức cho riêng phép tính này.
- Công thức: lãi = giá bán − giá vốn − tổng phí phần trăm × giá bán − phí cố định − voucher − quảng cáo − đóng gói. Biên lãi = lãi ÷ giá bán.
- Cơ sở tính phí phần trăm (giá bán hay giá sau voucher) là một thuộc tính của từng loại phí trong bảng phí, không viết cứng trong mã.
- Kết quả hiện lãi mỗi đơn, biên lãi, tổng chi phí; chạm vào khối kết quả để xem từng dòng cộng trừ.

**User journey.**

1. Người dùng chọn "TikTok Shop".
2. Nhập giá bán 150.000 đ và giá vốn 70.000 đ; kết quả hiện ngay.
3. Nhập thêm voucher 10.000 đ, quảng cáo 12.000 đ, đóng gói 3.000 đ.
4. Đọc kết quả: lãi 37.000 đ, biên lãi 24,7%, tổng chi phí 113.000 đ.
5. Chạm "Lưu" để giữ lại, hoặc "Tính ngược" để tìm giá bán theo lãi mong muốn.

**Kỳ vọng.**

- Người bán ra được con số lãi trong dưới 30 giây ở lần dùng đầu.
- Người dùng tự kiểm tra được từng dòng, nên tin kết quả.

### AC

1. Với TikTok Shop, hoa hồng 4%, phí giao dịch 6%, phí xử lý 3.000 đ, giá bán 150.000, giá vốn 70.000, voucher 10.000, quảng cáo 12.000, đóng gói 3.000, thì lãi là 37.000 đ, biên lãi 24,7% và tổng chi phí 113.000 đ.
2. Khi mới nhập giá bán và giá vốn, thì kết quả đã hiện; các trường bỏ trống được tính là 0.
3. Khi sửa bất kỳ trường nào, thì kết quả cập nhật trong vòng 100 ms, không cần nút Tính.
4. Khi lãi âm, thì khối kết quả hiện chữ "Lỗ", dấu trừ và màu cảnh báo.
5. Khi đổi sàn, thì bộ phí đổi theo sàn mới còn các số người dùng đã nhập giữ nguyên.
6. Khi người dùng sửa một mức phí, thì dòng đó gắn nhãn "đã sửa" và có nút khôi phục mức mặc định.
7. Khi giá bán bằng 0 hoặc bỏ trống, thì khối kết quả hiện hướng dẫn nhập giá bán thay cho con số.
8. Thẻ phí sàn luôn hiện ngày cập nhật của bảng phí đang dùng.
9. Hàm tính có test cho ít nhất 10 ví dụ tính tay, gồm trường hợp lỗ, phí cố định bằng 0 và phí tính trên giá sau voucher.
10. App gửi sự kiện `calc_completed` kèm mã module và sàn khi người dùng có kết quả hợp lệ lần đầu trong phiên.

## US-04 Lãi sàn: tính ngược giá bán

Là người bán, tôi muốn nhập mức lãi mong muốn, để app cho biết phải đặt giá bán bao nhiêu.

### Mô tả chi tiết

**Thiết kế.** Mockup: artboard "04 Tính ngược giá bán" trên [canvas](../../design/README.md). Mở dưới dạng tấm trượt từ màn Lãi sàn, giữ nguyên các chi phí đã nhập. Giá gợi ý là con số lớn nhất trên màn hình.

**Mô tả tính năng.**

- Hai cách đặt mục tiêu: biên lãi theo phần trăm giá bán, hoặc số tiền lãi mỗi đơn.
- Công thức theo biên lãi: giá bán = chi phí cố định ÷ (1 − tổng phí phần trăm − biên lãi). Theo số tiền: giá bán = (chi phí cố định + lãi mong muốn) ÷ (1 − tổng phí phần trăm).
- Chi phí cố định gồm giá vốn, phí cố định của sàn, voucher, quảng cáo, đóng gói.
- Giá gợi ý làm tròn lên bội số 1.000 đ. App hiện kèm lãi và biên lãi thực tế sau làm tròn.
- Nút "Dùng giá này" đưa giá gợi ý về ô giá bán ở màn Lãi sàn.

**User journey.**

1. Ở màn Lãi sàn với ví dụ áo thun, người dùng chạm "Tính ngược".
2. Chọn "Theo biên lãi" và nhập 30%.
3. App gợi ý giá 164.000 đ, lãi 49.600 đ, biên lãi 30,2%.
4. Người dùng chạm "Dùng giá này" và quay lại màn Lãi sàn với giá mới.

**Kỳ vọng.**

- Người bán không phải thử nhiều mức giá để tìm ra mức lãi mình muốn.

### AC

1. Với chi phí cố định 98.000 đ, tổng phí phần trăm 10% và biên lãi mong muốn 30%, thì giá gợi ý là 164.000 đ, lãi 49.600 đ, biên lãi 30,2%.
2. Với cùng chi phí và lãi mong muốn 40.000 đ mỗi đơn, thì giá gợi ý là 154.000 đ.
3. Khi tổng phí phần trăm cộng biên lãi mong muốn từ 100% trở lên, thì app báo "Không có giá bán nào đạt mức lãi này" và không hiện con số.
4. Giá gợi ý luôn làm tròn lên, nên lãi thực tế không bao giờ thấp hơn mục tiêu.
5. Khi chạm "Dùng giá này", thì ô giá bán ở màn Lãi sàn nhận giá gợi ý và kết quả ở đó tính lại.
6. Khi mở tấm tính ngược mà chưa nhập giá vốn, thì app yêu cầu nhập giá vốn trước.
7. Hàm tính ngược có test đối chiếu: đưa giá gợi ý vào hàm tính xuôi của US-03 phải ra lãi không thấp hơn mục tiêu.

## US-05 Khuyến mãi

Là người bán sắp chạy khuyến mãi, tôi muốn biết sau khi giảm giá còn lãi bao nhiêu và giảm tối đa được đến đâu, để không chạy chương trình bị lỗ.

### Mô tả chi tiết

**Thiết kế.** Mockup: artboard "05 Khuyến mãi" trên [canvas](../../design/README.md). Ba kiểu khuyến mãi ở trên cùng, một ô nhập mức giảm, khối so sánh trước và sau, và thanh "giảm tối đa" cho thấy mức đang chọn cách điểm lỗ bao xa.

**Mô tả tính năng.**

- Ba kiểu: giảm theo phần trăm, giảm số tiền, mua X tặng Y.
- Chi phí và phí sàn dùng lại hàm tính của US-03. Người dùng mở từ một bản ghi Lãi sàn thì các số được điền sẵn.
- Kết quả gồm: giá sau giảm, lãi mỗi đơn trước và sau, mức giảm tối đa trước khi lỗ, và số đơn phải bán gấp mấy lần để giữ nguyên tổng lãi.
- Mức giảm tối đa = 1 − (chi phí cố định ÷ (1 − tổng phí phần trăm)) ÷ giá gốc.
- Với mua X tặng Y: doanh thu là X × giá bán, giá vốn là (X + Y) × giá vốn, các phí cố định tính một lần cho cả đơn.

**User journey.**

1. Từ bản ghi áo thun, người dùng mở "Khuyến mãi"; giá gốc 150.000 đ và các chi phí đã điền sẵn.
2. Chọn "Giảm %" và nhập 20%.
3. App hiện giá sau giảm 120.000 đ, lãi giảm từ 47.000 đ xuống 20.000 đ mỗi đơn.
4. App báo giảm tối đa 34,8% và cần bán gấp 2,35 lần số đơn để giữ nguyên tổng lãi.

**Kỳ vọng.**

- Người bán thấy rõ cái giá của một đợt giảm giá trước khi bấm tham gia chương trình của sàn.

### AC

1. Với giá gốc 150.000, giá vốn 70.000, phí phần trăm 10%, phí xử lý 3.000, quảng cáo 12.000, đóng gói 3.000 và giảm 20%, thì giá sau giảm là 120.000 đ, lãi trước 47.000 đ, lãi sau 20.000 đ (16,7%).
2. Với cùng số liệu, thì mức giảm tối đa hiện 34,8% và hệ số đơn cần bán hiện 2,35 lần.
3. Với kiểu mua 2 tặng 1 trên cùng số liệu, thì lãi cả đơn là 42.000 đ.
4. Khi mức giảm vượt mức tối đa, thì kết quả hiện "Lỗ" kèm số tiền lỗ mỗi đơn, và hệ số đơn cần bán được thay bằng dòng "Bán càng nhiều càng lỗ".
5. Khi đổi kiểu khuyến mãi, thì giá gốc và chi phí giữ nguyên, chỉ ô mức giảm đổi theo kiểu.
6. Khi mở trực tiếp từ Trang chủ, thì người dùng tự nhập giá gốc và chi phí; khi mở từ một bản ghi, thì các số được điền sẵn và sửa được.
7. Mức giảm phần trăm chỉ nhận giá trị từ 0 đến 100; mức giảm số tiền không vượt giá gốc.

## US-06 Quảng cáo

Là người bán đang chạy quảng cáo, tôi muốn biết ROAS hòa vốn và số tiền tối đa được chi cho một đơn, để biết chiến dịch đang lãi hay lỗ.

### Mô tả chi tiết

**Thiết kế.** Mockup: artboard "06 Quảng cáo" trên [canvas](../../design/README.md). Hai con số chính nằm cạnh nhau ở trên: ROAS hòa vốn và chi tối đa mỗi đơn. Bên dưới là phần kiểm tra chiến dịch đang chạy, không bắt buộc.

**Mô tả tính năng.**

- Đầu vào chính là lãi mỗi đơn trước quảng cáo, lấy từ một bản ghi Lãi sàn hoặc nhập tay cùng giá bán.
- ROAS hòa vốn = giá bán ÷ lãi trước quảng cáo. Chi tối đa mỗi đơn = lãi trước quảng cáo.
- Nếu nhập lãi mong muốn mỗi đơn: chi mục tiêu = lãi trước quảng cáo − lãi mong muốn, ROAS mục tiêu = giá bán ÷ chi mục tiêu.
- Nếu nhập ROAS đang chạy và ngân sách ngày: app tính chi thực tế mỗi đơn, lãi mỗi đơn sau quảng cáo và lãi ước tính mỗi ngày.
- Mỗi thuật ngữ có dòng giải thích một câu; ROAS được viết kèm "doanh thu trên mỗi đồng quảng cáo".

**User journey.**

1. Người dùng mở "Quảng cáo" từ bản ghi áo thun; giá bán 150.000 đ và lãi trước quảng cáo 49.000 đ đã điền sẵn.
2. App hiện ROAS hòa vốn 3,06 và chi tối đa 49.000 đ mỗi đơn.
3. Người dùng nhập lãi mong muốn 20.000 đ; app hiện ROAS mục tiêu 5,17.
4. Người dùng nhập ROAS đang chạy 4,0 và ngân sách 500.000 đ mỗi ngày.
5. App báo đang lãi 11.500 đ mỗi đơn, khoảng 153.000 đ mỗi ngày, nhưng chưa đạt mục tiêu.

**Kỳ vọng.**

- Người bán nhìn số ROAS trong trình quản lý quảng cáo của sàn và biết ngay nên tăng, giữ hay tắt.

### AC

1. Với giá bán 150.000 đ và lãi trước quảng cáo 49.000 đ, thì ROAS hòa vốn là 3,06 và chi tối đa mỗi đơn là 49.000 đ.
2. Với lãi mong muốn 20.000 đ mỗi đơn, thì chi mục tiêu là 29.000 đ và ROAS mục tiêu là 5,17.
3. Với ROAS đang chạy 4,0 và ngân sách 500.000 đ mỗi ngày, thì chi thực tế là 37.500 đ mỗi đơn, lãi sau quảng cáo 11.500 đ mỗi đơn và lãi ước tính khoảng 153.000 đ mỗi ngày.
4. Khi ROAS đang chạy thấp hơn ROAS hòa vốn, thì app hiện "Đang lỗ" kèm số tiền lỗ mỗi đơn.
5. Khi ROAS đang chạy nằm giữa hòa vốn và mục tiêu, thì app hiện "Có lãi, chưa đạt mục tiêu".
6. Khi lãi trước quảng cáo từ 0 trở xuống, thì app báo sản phẩm đã lỗ trước khi chạy quảng cáo và không hiện ROAS.
7. Khi lãi mong muốn lớn hơn hoặc bằng lãi trước quảng cáo, thì app báo mục tiêu không đạt được bằng quảng cáo trả tiền.
8. ROAS hiển thị 2 chữ số thập phân, dùng dấu phẩy.

## US-07 Giá handmade

Là người làm đồ thủ công, tôi muốn cộng vật tư và công làm của một sản phẩm, để ra giá sỉ và giá lẻ không bán lỗ công.

### Mô tả chi tiết

**Thiết kế.** Mockup: artboard "07 Giá handmade" trên [canvas](../../design/README.md). Danh sách vật tư ở trên, công làm và chi phí chung ở giữa, hai mức giá sỉ và lẻ nằm cạnh nhau trong khối kết quả.

**Mô tả tính năng.**

- Mỗi dòng vật tư gồm tên, giá mua cả gói, lượng trong gói, lượng dùng cho một sản phẩm. App tự chia ra chi phí của dòng.
- Vật tư đã nhập được lưu thành kho dùng chung cho các sản phẩm sau.
- Công làm = số phút × giá công mỗi giờ. Giá công mỗi giờ nhập một lần và nhớ cho lần sau.
- Chi phí chung (điện, dụng cụ, hao hụt) tính theo phần trăm trên vật tư cộng công, mặc định 10%.
- Giá vốn = vật tư + công + chi phí chung. Giá sỉ = giá vốn × hệ số sỉ (mặc định 1,5). Giá lẻ = giá vốn × hệ số lẻ (mặc định 2). Cả hai làm tròn đến 1.000 đ gần nhất.
- Nút "Tính lãi khi bán trên sàn" mở Lãi sàn với giá vốn và giá lẻ đã điền.

**User journey.**

1. Người dùng tạo sản phẩm "Nến thơm 200 g".
2. Thêm 4 vật tư: sáp đậu nành, tinh dầu, hũ thủy tinh, bấc và nhãn; tổng 77.000 đ.
3. Nhập 20 phút làm với giá công 60.000 đ mỗi giờ; công là 20.000 đ.
4. App hiện giá vốn 106.700 đ, giá sỉ 160.000 đ, giá lẻ 213.000 đ.
5. Người dùng lưu sản phẩm, rồi chạm "Tính lãi khi bán trên sàn".

**Kỳ vọng.**

- Người làm handmade thấy công của mình là một dòng chi phí thật, không còn định giá chỉ theo vật tư.

### AC

1. Với vật tư 24.000 + 30.000 + 18.000 + 5.000, công 20 phút ở 60.000 đ mỗi giờ và chi phí chung 10%, thì giá vốn là 106.700 đ, giá sỉ 160.000 đ, giá lẻ 213.000 đ.
2. Với cùng số liệu, thì lãi bán lẻ hiện 106.300 đ (49,9%) và lãi bán sỉ hiện 53.300 đ (33,3%).
3. Khi nhập gói 1 kg giá 120.000 đ và dùng 200 g, thì chi phí dòng đó là 24.000 đ.
4. Đơn vị hỗ trợ: g, kg, ml, l, cái, m. App tự quy đổi giữa g và kg, ml và l; không cho trộn đơn vị khác loại trong một dòng.
5. Khi thêm, sửa hoặc xóa một dòng vật tư, thì mọi con số kết quả cập nhật ngay.
6. Khi chọn một vật tư đã có trong kho, thì giá gói và lượng gói được điền sẵn.
7. Khi sửa giá một vật tư trong kho, thì app hỏi có cập nhật các sản phẩm đang dùng vật tư đó không.
8. Hệ số sỉ, hệ số lẻ và phần trăm chi phí chung sửa được và được nhớ cho sản phẩm sau.
9. Khi chạm "Tính lãi khi bán trên sàn", thì màn Lãi sàn mở với giá vốn 106.700 đ và giá bán 213.000 đ.

## US-08 Lưu và xem lại bản ghi

Là người dùng, tôi muốn lưu phép tính kèm tên sản phẩm và mở lại sau, để không phải nhập lại mỗi lần phí hay giá thay đổi.

### Mô tả chi tiết

**Thiết kế.** Mockup: artboard "08 Đã lưu" trên [canvas](../../design/README.md). Ô tìm kiếm và bộ lọc theo module ở trên, danh sách bản ghi nhóm theo module, mỗi dòng hiện con số kết quả chính. Dải cuối danh sách cho biết còn bao nhiêu chỗ lưu miễn phí.

**Mô tả tính năng.**

- Nút "Lưu" ở mọi màn tính mở ô đặt tên; tên mặc định là tên sản phẩm nếu có.
- Bản ghi lưu toàn bộ số đã nhập, mã module, sàn, phiên bản bảng phí lúc lưu và thời điểm sửa cuối.
- Kết quả không lưu cứng: khi mở lại, app tính lại từ số đã nhập bằng bảng phí hiện hành.
- Thao tác trên một bản ghi: mở, đổi tên, nhân bản, xóa.
- Lưu trong cơ sở dữ liệu cục bộ, có số phiên bản lược đồ để nâng cấp về sau.
- Bản miễn phí lưu tối đa 3 bản ghi mỗi module (US-11).

**User journey.**

1. Ở màn Lãi sàn, người dùng chạm "Lưu" và đặt tên "Áo thun cổ tròn".
2. Tuần sau, người dùng vào tab "Đã lưu" và gõ "áo" vào ô tìm.
3. Chạm bản ghi; màn Lãi sàn mở với số cũ và báo "Phí sàn đã đổi từ lần lưu trước".
4. Người dùng xem lãi mới, sửa giá bán và lưu đè.

**Kỳ vọng.**

- Dữ liệu đã lưu là lý do người dùng quay lại và là giá trị chính của gói trả phí.
- Mục tiêu đo lường: 25% người dùng lưu ít nhất một bản ghi trong tuần đầu.

### AC

1. Khi chạm "Lưu" với kết quả hợp lệ, thì bản ghi xuất hiện đầu danh sách "Đã lưu" và trong "Gần đây" ở Trang chủ.
2. Khi mở một bản ghi, thì mọi trường nhập hiện đúng số đã lưu và kết quả được tính lại bằng bảng phí hiện hành.
3. Khi bảng phí đã đổi so với lúc lưu, thì màn tính hiện thông báo và mức chênh lệch lãi so với lần lưu trước.
4. Khi sửa một bản ghi đã lưu rồi chạm "Lưu", thì app hỏi lưu đè hay lưu thành bản mới.
5. Khi xóa một bản ghi, thì app hiện nút "Hoàn tác" trong 5 giây trước khi xóa hẳn.
6. Ô tìm kiếm lọc theo tên, không phân biệt hoa thường và dấu tiếng Việt: gõ "ao thun" tìm ra "Áo thun".
7. Bộ lọc module chỉ hiện những module đang có bản ghi.
8. Khi chưa có bản ghi nào, thì màn hình hiện hướng dẫn và nút mở module đầu tiên của nghề.
9. Dữ liệu còn nguyên sau khi tắt app, khởi động lại máy và cập nhật app lên phiên bản mới.
10. App gửi sự kiện `record_saved` kèm mã module; không gửi tên sản phẩm hay bất kỳ số tiền nào.

## US-09 Chia sẻ kết quả thành ảnh

Là người bán, tôi muốn xuất kết quả thành một tấm ảnh gọn đẹp, để gửi cho bạn hàng qua Zalo hoặc đăng lên nhóm Facebook.

### Mô tả chi tiết

**Thiết kế.** Mockup: artboard "09 Chia sẻ ảnh" trên [canvas](../../design/README.md). Bản xem trước tấm ảnh chiếm phần lớn màn hình; bên dưới là công tắc ẩn giá vốn, lựa chọn bỏ logo và các nút gửi đi.

**Mô tả tính năng.**

- Ảnh dựng ngay trên máy từ kết quả đang mở, kích thước 1080 × 1350 px, không cần mạng.
- Nội dung ảnh: tên sản phẩm, sàn, con số chính, các dòng chi phí, ngày tính và logo Vén Khéo ở chân ảnh.
- Công tắc "Ẩn giá vốn" gộp giá vốn vào một dòng "Chi phí khác", vì người bán thường không muốn lộ giá nhập.
- Nút "Chia sẻ" mở bảng chia sẻ của hệ điều hành; "Lưu ảnh" lưu vào thư viện.
- Bản miễn phí luôn có logo; người đã mua gói được tắt logo (US-11).
- Mọi module dùng chung một thành phần dựng ảnh, chỉ khác danh sách dòng.

**User journey.**

1. Ở màn Lãi sàn, người dùng chạm "Chia sẻ".
2. Xem trước tấm ảnh, bật "Ẩn giá vốn".
3. Chạm "Chia sẻ", chọn Zalo và gửi vào nhóm.
4. Người trong nhóm thấy logo Vén Khéo ở chân ảnh và tìm app trên store.

**Kỳ vọng.**

- Mỗi tấm ảnh gửi đi là một lượt quảng bá miễn phí. Đây là kênh tăng trưởng chính của bản 1.0.

### AC

1. Khi chạm "Chia sẻ" ở bất kỳ màn tính nào có kết quả hợp lệ, thì màn xem trước hiện trong vòng 1 giây.
2. Ảnh xuất ra có kích thước 1080 × 1350 px, định dạng PNG, chữ đọc rõ khi xem trên điện thoại.
3. Các con số trên ảnh khớp tuyệt đối với màn kết quả.
4. Khi bật "Ẩn giá vốn", thì ảnh không còn dòng giá vốn, và tổng chi phí cùng lãi không đổi.
5. Khi người dùng chưa mua gói, thì lựa chọn "Bỏ logo" hiện biểu tượng khóa và mở màn Mua gói khi chạm.
6. Khi chạm "Lưu ảnh" lần đầu, thì app xin quyền thư viện ảnh; nếu bị từ chối, app hướng dẫn mở quyền và không bị treo.
7. Khi kết quả là lỗ, thì ảnh hiện chữ "Lỗ" và dấu trừ như màn kết quả.
8. App gửi sự kiện `result_shared` kèm mã module và kiểu (chia sẻ hoặc lưu ảnh); không gửi nội dung ảnh.

## US-10 Bảng phí cập nhật từ xa

Là người bán, tôi muốn app luôn dùng mức phí mới nhất của từng sàn và cho tôi biết khi phí đổi, để kết quả không bị sai vì số liệu cũ.

### Mô tả chi tiết

**Thiết kế.** Mockup: artboard "10 Bảng phí" trên [canvas](../../design/README.md). Ngày cập nhật nằm ngay dưới tiêu đề. Mỗi sàn một tab; mỗi dòng phí ghi rõ mức, cách tính và ngày áp dụng. Mục "Thay đổi gần đây" ở cuối liệt kê các lần đổi phí.

**Mô tả tính năng.**

- Bảng phí là một tệp JSON có số phiên bản, đặt trên hosting tĩnh. Mỗi sàn có danh sách ngành hàng và danh sách phí.
- Mỗi loại phí khai báo: mã, tên hiển thị, kiểu (phần trăm hoặc cố định), mức, cơ sở tính (giá bán hoặc giá sau voucher), mức trần nếu có, ngày áp dụng.
- App đóng gói sẵn một bản bảng phí để chạy được ngay khi chưa có mạng.
- Khi mở app, nếu lần kiểm tra gần nhất đã quá 24 giờ thì app tải bản mới ở nền; tệp không hợp lệ thì bỏ qua và giữ bản cũ.
- Khi phiên bản mới có thay đổi mức phí, Trang chủ hiện dải thông báo trong 7 ngày.
- Mức phí người dùng tự sửa được lưu riêng và không bị bản cập nhật ghi đè.

**User journey.**

1. TikTok Shop đổi phí. Bạn sửa tệp JSON, tăng số phiên bản và đẩy lên hosting.
2. Hôm sau người dùng mở app; app tải bảng phí mới ở nền.
3. Trang chủ hiện "Phí TikTok Shop vừa đổi"; người dùng chạm vào để xem.
4. Màn Bảng phí cho thấy dòng nào đổi, từ mức nào sang mức nào, áp dụng từ ngày nào.
5. Người dùng mở lại bản ghi cũ và thấy lãi mới theo phí mới (US-08).

**Kỳ vọng.**

- Cập nhật phí không cần phát hành lại app lên store.
- Mục tiêu vận hành: bảng phí được cập nhật trong 48 giờ kể từ khi sàn công bố.

### AC

1. Khi cài app và mở lần đầu không có mạng, thì mọi module tính được bằng bảng phí đóng gói sẵn.
2. Khi có phiên bản mới trên máy chủ, thì lần mở app kế tiếp tải về và áp dụng mà không chặn giao diện.
3. Khi tệp tải về sai lược đồ, thiếu trường bắt buộc hoặc có số phiên bản thấp hơn bản đang dùng, thì app bỏ qua, giữ bản cũ và ghi sự kiện `fee_config_rejected`.
4. App kiểm tra bản mới không quá một lần mỗi 24 giờ, trừ khi người dùng kéo để làm mới ở màn Bảng phí.
5. Màn Bảng phí và mọi thẻ phí trong màn tính hiện cùng một ngày cập nhật.
6. Khi một mức phí đổi giữa hai phiên bản, thì mục "Thay đổi gần đây" hiện mức cũ, mức mới và ngày áp dụng.
7. Khi người dùng đã tự sửa một mức phí, thì bản cập nhật không ghi đè mức đó, và dòng phí hiện cả mức của người dùng lẫn mức mới của sàn.
8. Thêm một sàn hoặc một loại phí mới chỉ cần sửa tệp JSON, không cần sửa mã app.
9. Có test nạp ít nhất 3 tệp mẫu: hợp lệ, sai lược đồ, phiên bản cũ hơn.

## US-11 Mua gói và giới hạn bản miễn phí

Là người dùng thường xuyên, tôi muốn trả tiền một lần để bỏ các giới hạn, để lưu toàn bộ sản phẩm của mình và chia sẻ ảnh không có logo.

### Mô tả chi tiết

**Thiết kế.** Mockup: artboard "11 Mua gói" trên [canvas](../../design/README.md). Hai lựa chọn xếp dọc, gói Người bán được chọn sẵn. Dòng "Mua một lần, dùng mãi" nằm ngay dưới tiêu đề. Nút khôi phục giao dịch ở cuối màn.

**Mô tả tính năng.**

- Hai sản phẩm mua một lần trên App Store và Google Play: gói Người bán 49.000 đ và gói Trọn bộ 99.000 đ. Giá hiển thị lấy từ store, không viết cứng.
- Giới hạn của bản miễn phí: 3 bản ghi mỗi module, ảnh chia sẻ luôn có logo, không có sao lưu và xuất tệp, có banner quảng cáo ở Trang chủ và Đã lưu.
- Mọi phép tính luôn miễn phí và không giới hạn; màn tính không bao giờ có quảng cáo.
- Gói Người bán mở khóa 4 module của bản 1.0 và các module đợt 1 phát hành sau. Gói Trọn bộ mở khóa mọi module hiện có và sau này.
- Quảng cáo có thưởng: xem một quảng cáo để xuất một ảnh không logo.
- Quyền đã mua được lưu đệm trong máy để dùng khi mất mạng, và đối chiếu lại với store khi có mạng.
- Màn Mua gói mở từ bốn chỗ: khi lưu bản ghi thứ 4 của một module, khi chạm "Bỏ logo", khi chạm sao lưu hoặc xuất tệp, và từ thẻ gói trong Cài đặt.

**User journey.**

1. Người dùng đã lưu 3 sản phẩm ở Lãi sàn và chạm "Lưu" cho sản phẩm thứ 4.
2. Màn Mua gói hiện ra, ghi rõ lý do: "Lãi sàn đã đầy 3 bản miễn phí".
3. Người dùng chọn gói Người bán và xác nhận thanh toán qua store.
4. App báo thành công, quay về màn Lãi sàn và lưu luôn sản phẩm thứ 4.
5. Banner quảng cáo biến mất; lựa chọn "Bỏ logo" hết khóa.

**Kỳ vọng.**

- Người dùng không bao giờ mất dữ liệu đã nhập vì bị chặn bởi màn Mua gói.
- Mục tiêu đo lường: 1% người dùng mua gói trong 8 tuần đầu.

### AC

1. Khi người dùng miễn phí lưu bản ghi thứ 4 của một module, thì màn Mua gói hiện ra và phép tính đang mở giữ nguyên mọi số đã nhập.
2. Khi mua thành công, thì thao tác đang dở (lưu bản ghi hoặc bỏ logo) được hoàn tất tự động.
3. Khi người dùng hủy hoặc thanh toán lỗi, thì app quay lại màn trước, không mất dữ liệu và hiện lý do bằng một câu.
4. Khi chạm "Khôi phục giao dịch" trên máy mới với cùng tài khoản store, thì gói đã mua được mở lại.
5. Khi đã mua gói và máy mất mạng, thì mọi quyền của gói vẫn dùng được.
6. Khi đã mua bất kỳ gói nào, thì toàn bộ quảng cáo trong app tắt.
7. Giá hiển thị trên màn Mua gói khớp với giá store trả về, kể cả khi store áp dụng khuyến mãi.
8. Khi người dùng miễn phí xem hết một quảng cáo có thưởng, thì đúng một ảnh kế tiếp được xuất không logo; bỏ ngang quảng cáo thì không được thưởng.
9. Khi quảng cáo không tải được, thì chỗ đặt banner thu lại, không để khoảng trắng và không chặn thao tác.
10. Người đã mua gói Người bán thấy lựa chọn nâng lên Trọn bộ; cách tính giá nâng cấp là câu hỏi mở, chưa có quyết định.
11. App gửi các sự kiện `paywall_shown` kèm nguồn mở, `purchase_started`, `purchase_completed` kèm mã gói, `purchase_failed`.
12. Luồng mua và khôi phục được kiểm thử bằng tài khoản sandbox trên cả iOS và Android trước khi phát hành.

## US-12 Cài đặt và dữ liệu

Là người dùng, tôi muốn đổi nghề, xem gói đang dùng và sao lưu dữ liệu của mình, để kiểm soát app và không mất dữ liệu khi đổi máy.

### Mô tả chi tiết

**Thiết kế.** Mockup: artboard "12 Cài đặt" trên [canvas](../../design/README.md). Thẻ gói đang dùng ở trên cùng, sau đó là ba nhóm: Cá nhân hóa, Dữ liệu, Giới thiệu. Thao tác xóa dữ liệu tách riêng ở cuối và dùng màu cảnh báo.

**Mô tả tính năng.**

- Thẻ gói: hiện "Miễn phí" kèm nút nâng cấp, hoặc tên gói đã mua.
- Nghề của tôi: mở lại danh sách ở US-01 để chọn lại.
- Sao lưu ra tệp: xuất toàn bộ bản ghi và kho vật tư thành một tệp, lưu vào Tệp, iCloud Drive hoặc Google Drive qua bảng chia sẻ của hệ điều hành.
- Khôi phục từ tệp: đọc tệp sao lưu, cho chọn gộp với dữ liệu hiện có hoặc thay thế.
- Xuất danh sách ra CSV để mở bằng Excel.
- Sao lưu ra tệp và xuất CSV thuộc gói trả phí; khôi phục từ tệp luôn miễn phí để không ai bị kẹt dữ liệu.
- Công tắc gửi số liệu sử dụng ẩn danh, mặc định bật, có dòng giải thích app không gửi tên sản phẩm hay số tiền.
- Giới thiệu: phiên bản app, phiên bản bảng phí, chính sách quyền riêng tư, gửi góp ý, đánh giá app.

**User journey.**

1. Người dùng sắp đổi điện thoại, vào Cài đặt và chạm "Sao lưu ra tệp".
2. Chọn lưu vào Google Drive.
3. Trên máy mới, cài app, chạm "Khôi phục giao dịch" rồi "Khôi phục từ tệp".
4. Chọn tệp sao lưu; toàn bộ sản phẩm và kho vật tư xuất hiện lại.

**Kỳ vọng.**

- Bản 1.0 không có tài khoản hay máy chủ, nên tệp sao lưu là cách duy nhất để chuyển dữ liệu giữa hai máy.

### AC

1. Khi đổi nghề trong Cài đặt, thì Trang chủ cập nhật mục "Của bạn" ngay và không bản ghi nào bị xóa.
2. Khi sao lưu rồi khôi phục trên một bản cài mới, thì số bản ghi, kho vật tư và các mức phí tự sửa khớp hoàn toàn với bản gốc.
3. Tệp sao lưu ghi số phiên bản lược đồ; app đọc được tệp của mọi phiên bản cũ hơn.
4. Khi tệp khôi phục hỏng hoặc sai định dạng, thì app báo lỗi bằng một câu và giữ nguyên dữ liệu hiện có.
5. Khi khôi phục kiểu "Thay thế", thì app yêu cầu xác nhận lần hai trước khi ghi đè.
6. Khi người dùng miễn phí chạm "Sao lưu ra tệp" hoặc "Xuất CSV", thì màn Mua gói mở với nguồn mở là Cài đặt.
7. Tệp CSV mở đúng tiếng Việt có dấu trong Excel và Google Sheets.
8. Khi chạm "Xóa toàn bộ dữ liệu", thì app yêu cầu gõ chữ XOA để xác nhận; gói đã mua không bị ảnh hưởng.
9. Khi tắt công tắc số liệu sử dụng, thì app ngừng gửi mọi sự kiện đo lường ngay từ lúc đó.
10. Mục Giới thiệu hiện đúng phiên bản app và phiên bản bảng phí đang dùng.
