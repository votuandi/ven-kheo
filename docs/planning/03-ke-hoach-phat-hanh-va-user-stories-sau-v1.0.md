# Vén Khéo – Kế hoạch phát hành và user stories sau bản 1.0

Cập nhật: Nov 11, 2026

Tài liệu này nối tiếp [User stories bản 1.0](02-user-stories-v1.0.md): 19 story, US-13 đến US-31, phủ 18 module còn lại trong pool và chia thành 5 bản phát hành cùng một nhóm hoãn. Mọi story dùng lại nền tảng của bản 1.0 (lưu bản ghi, chia sẻ ảnh, bảng cấu hình từ xa, mua gói) và các quy ước chung ở tài liệu đó.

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

Canvas [Vén Khéo – Mockup](../../design/README.md) có đủ 31 màn hình, mỗi story một artboard cùng số: 01 đến 12 cho bản 1.0 và 13 đến 31 cho các story trong tài liệu này. Thiết kế dùng nền phẳng, thẻ kính mờ và bảng màu xanh dương, xanh ngọc, vàng.

## Bản 1.1: quán nhỏ và người nhập hàng

### US-13 Giá vốn món (8 điểm)

Là chủ quán nước hoặc bếp bánh tại nhà, tôi muốn tính giá vốn từng món từ công thức, để đặt giá bán đủ lãi kể cả khi bán qua app giao đồ ăn.

**Thiết kế.** Mockup: artboard "13 Giá vốn món". Danh sách nguyên liệu của công thức ở trên, khối kết quả hiện giá vốn, tỷ lệ giá vốn và lãi gộp ở hai kênh bán.

**Mô tả tính năng.**

- Kho nguyên liệu dùng chung: tên, giá mua, quy cách gói, đơn vị. Dùng lại thành phần kho vật tư của US-07.
- Công thức món: danh sách nguyên liệu kèm định lượng, tỷ lệ hao hụt, bao bì.
- Kết quả: giá vốn một phần, tỷ lệ giá vốn trên giá bán, lãi gộp, và giá bán gợi ý theo tỷ lệ giá vốn mục tiêu.
- Kênh bán: tại quán và qua app giao đồ ăn với mức chiết khấu nhập tay.
- Khi sửa giá một nguyên liệu trong kho, mọi món dùng nguyên liệu đó tính lại.

**User journey.**

1. Người dùng tạo món "Trà sữa trân châu M" và thêm trà, bột kem, đường, trân châu từ kho.
2. Nhập hao hụt 5% và bao bì 1.800 đ.
3. App hiện giá vốn 10.200 đ; với giá bán 30.000 đ thì tỷ lệ giá vốn là 34%.
4. Người dùng bật kênh giao đồ ăn với chiết khấu 25% và thấy lãi gộp giảm từ 19.800 đ xuống 12.300 đ.

**Kỳ vọng.** Chủ quán biết món nào đang lãi mỏng và phải tăng giá trên app giao đồ ăn bao nhiêu.

**AC.**

1. Với nguyên liệu 2.400 + 2.700 + 500 + 2.400 đ, hao hụt 5% và bao bì 1.800 đ, thì giá vốn là 10.200 đ.
2. Với giá bán 30.000 đ, thì tỷ lệ giá vốn là 34% và lãi gộp 19.800 đ; qua kênh chiết khấu 25% thì lãi gộp là 12.300 đ.
3. Với tỷ lệ giá vốn mục tiêu 30%, thì giá bán gợi ý là 34.000 đ.
4. Khi đổi giá gói trà trong kho, thì giá vốn của mọi món dùng trà cập nhật và app liệt kê các món bị ảnh hưởng.
5. Định lượng nhập theo g, ml hoặc cái và tự quy đổi từ quy cách gói.
6. Một món dùng được một món khác làm thành phần (ví dụ trân châu đã nấu), tối đa 2 cấp.

### US-14 Nhập hàng (5 điểm)

Là người order hàng từ Trung Quốc, tôi muốn cộng mọi chi phí của một lô hàng, để biết giá vốn thật của từng sản phẩm khi về tới tay.

**Thiết kế.** Mockup: artboard "14 Nhập hàng". Thông tin lô hàng ở trên, các dòng chi phí ở giữa, giá vốn mỗi sản phẩm là con số lớn nhất.

**Mô tả tính năng.**

- Đầu vào: số lượng, giá mỗi sản phẩm bằng tệ, tỷ giá, phí mua hộ theo phần trăm, phí vận chuyển nội địa Trung Quốc, cân nặng và đơn giá vận chuyển về Việt Nam, chi phí khác.
- Tỷ giá do người dùng nhập; app nhớ giá trị gần nhất và không tự lấy tỷ giá ở bản này.
- Hỗ trợ cân quy đổi theo thể tích: dài × rộng × cao ÷ hệ số, lấy số lớn hơn giữa cân thật và cân quy đổi.
- Nút "Tính lãi khi bán trên sàn" chuyển giá vốn sang Lãi sàn.

**User journey.**

1. Người dùng nhập 50 áo, giá 25 tệ, tỷ giá 3.650 đ.
2. Nhập phí mua hộ 3%, vận chuyển nội địa 30 tệ, 12 kg với giá 28.000 đ mỗi kg.
3. App hiện tổng lô 5.144.875 đ và giá vốn 102.900 đ mỗi áo.
4. Người dùng chạm "Tính lãi khi bán trên sàn".

**Kỳ vọng.** Người bán không còn lấy giá tệ nhân tỷ giá làm giá vốn và bỏ sót khoảng 13% chi phí như trong ví dụ.

**AC.**

1. Với số liệu trong journey, thì tiền hàng là 4.562.500 đ, phí mua hộ 136.875 đ, vận chuyển nội địa 109.500 đ, vận chuyển về Việt Nam 336.000 đ, tổng 5.144.875 đ.
2. Giá vốn mỗi sản phẩm hiện 102.900 đ, làm tròn lên 100 đ.
3. Khi cân quy đổi lớn hơn cân thật, thì app dùng cân quy đổi và ghi rõ điều đó.
4. Khi lô có nhiều mặt hàng, thì chi phí chung được chia theo giá trị hoặc theo cân nặng, do người dùng chọn.
5. Tỷ giá và đơn giá vận chuyển gần nhất được điền sẵn cho lô sau.

## Bản 2.0: thợ và chủ trọ

### US-15 Xuất PDF và mã VietQR (5 điểm, nền tảng)

Là người làm dịch vụ, tôi muốn xuất chứng từ thành PDF có mã chuyển khoản, để khách xem và trả tiền ngay trên điện thoại.

**Thiết kế.** Mockup: artboard "15 Phiếu PDF", màn xem trước chứng từ. Chứng từ khổ A5 dọc, thông tin người bán ở đầu, bảng hạng mục ở giữa, mã VietQR và tổng tiền ở cuối.

**Mô tả tính năng.**

- Một thành phần dựng PDF dùng chung cho Báo giá, Phiếu thu và Phiếu thu tiền trọ; mỗi loại chỉ khác mẫu.
- Hồ sơ người bán nhập một lần: tên, số điện thoại, logo, ngân hàng, số tài khoản, tên chủ tài khoản.
- Mã VietQR dựng ngay trên máy theo chuẩn mã QR chuyển khoản, có sẵn số tiền và nội dung.
- Bản miễn phí có dòng "Tạo bằng Vén Khéo" ở chân trang; gói Thợ và dịch vụ bỏ dòng này và cho dùng logo riêng.

**User journey.**

1. Người dùng nhập hồ sơ và tài khoản ngân hàng ở lần xuất đầu tiên.
2. Chạm "Xuất PDF" ở một báo giá và xem trước.
3. Gửi tệp qua Zalo; khách quét mã và chuyển đúng số tiền.

**Kỳ vọng.** Thợ nhận tiền nhanh hơn và trông chuyên nghiệp hơn tin nhắn viết tay.

**AC.**

1. PDF dựng xong trong 2 giây, không cần mạng, mở đúng tiếng Việt có dấu trên iOS, Android và máy tính.
2. Quét mã bằng ít nhất 3 app ngân hàng phổ biến thì số tài khoản, số tiền và nội dung được điền đúng.
3. Khi chưa nhập tài khoản ngân hàng, thì PDF vẫn xuất được và không có mã QR.
4. Số tiền trên mã QR luôn bằng tổng tiền trên chứng từ.
5. Thông tin tài khoản chỉ lưu trong máy và không gửi đi đâu.

### US-16 Báo giá (8 điểm)

Là thợ điện lạnh hoặc thợ sơn sửa, tôi muốn lập báo giá trong một phút từ bảng giá của mình, để gửi khách ngay khi vừa khảo sát xong.

**Thiết kế.** Mockup: artboard "16 Báo giá". Khách hàng ở trên, danh sách hạng mục có số lượng và đơn giá, dòng giảm giá, tổng tiền và nút xuất PDF.

**Mô tả tính năng.**

- Bảng giá dịch vụ của tôi: tên hạng mục, đơn vị, đơn giá; thêm vào báo giá bằng một lần chạm.
- Danh bạ khách: tên, số điện thoại, địa chỉ; chọn lại ở các báo giá sau.
- Báo giá có số thứ tự tự tăng, ngày lập, hạn hiệu lực, ghi chú, giảm giá theo tiền hoặc phần trăm.
- Trạng thái: nháp, đã gửi, khách đồng ý, đã thu tiền. Chuyển báo giá thành phiếu thu bằng một nút.
- Bộ bảng giá mẫu theo nghề để người mới có sẵn hạng mục và tự sửa giá.

**User journey.**

1. Thợ tạo báo giá mới và chọn khách "Chị Hoa".
2. Chạm 3 hạng mục từ bảng giá: vệ sinh máy lạnh × 2, nạp gas, thay tụ.
3. Nhập giảm 30.000 đ; tổng còn 800.000 đ.
4. Xuất PDF và gửi Zalo; khi khách trả tiền thì chạm "Đã thu".

**Kỳ vọng.** Một báo giá từ bảng giá có sẵn mất dưới 60 giây.

**AC.**

1. Với 2 × 150.000 + 350.000 + 180.000 và giảm 30.000 đ, thì tạm tính là 830.000 đ và tổng là 800.000 đ.
2. Sửa đơn giá trong một báo giá không làm đổi bảng giá gốc, trừ khi người dùng chọn cập nhật.
3. Số báo giá tăng liên tục và không trùng, kể cả sau khi xóa một báo giá.
4. Khi chuyển thành phiếu thu, thì phiếu thu giữ nguyên hạng mục và ghi ngày thu.
5. Danh sách báo giá lọc được theo trạng thái và tìm được theo tên khách.
6. Bản miễn phí lưu tối đa 3 báo giá và 3 khách.

### US-17 Chủ trọ (8 điểm)

Là chủ trọ có 5 đến 20 phòng, tôi muốn nhập chỉ số điện nước mỗi tháng và có ngay phiếu thu từng phòng, để gửi cho người thuê mà không phải tính tay.

**Thiết kế.** Mockup: artboard "17 Chủ trọ". Danh sách phòng của tháng với trạng thái đã nhập, đã gửi, đã thu; mở một phòng thấy chỉ số cũ, mới và các dòng tiền.

**Mô tả tính năng.**

- Thiết lập một lần: danh sách phòng, giá thuê, đơn giá điện, cách tính nước (theo người hoặc theo khối), các khoản cố định.
- Mỗi tháng: nhập chỉ số điện, nước mới của từng phòng; chỉ số cũ lấy từ tháng trước.
- Xuất phiếu thu PDF có VietQR cho từng phòng hoặc cả dãy (US-15).
- Nhắc lịch chốt số hàng tháng bằng thông báo trên máy.
- Theo dõi phòng đã thu, chưa thu và tổng tiền của tháng.

**User journey.**

1. Ngày chốt số, app nhắc; chủ trọ mở tháng 11.
2. Nhập chỉ số điện phòng 101 từ 1.250 lên 1.338.
3. App hiện phiếu 3.184.400 đ gồm tiền phòng, điện, nước, phí cố định.
4. Chủ trọ gửi phiếu qua Zalo và đánh dấu đã thu khi nhận chuyển khoản.

**Kỳ vọng.** Chốt và gửi phiếu cho 10 phòng mất dưới 10 phút.

**AC.**

1. Với tiền phòng 2.500.000 đ, điện 88 kWh × 3.800 đ, nước 2 người × 100.000 đ và phí cố định 150.000 đ, thì tổng là 3.184.400 đ.
2. Khi chỉ số mới nhỏ hơn chỉ số cũ, thì app báo lỗi và hỏi có phải thay công tơ không.
3. Chỉ số mới của tháng này tự thành chỉ số cũ của tháng sau.
4. Khi một phòng trống, thì có thể bỏ qua phòng đó trong tháng mà không mất chỉ số.
5. Màn tổng tháng hiện số phòng đã thu, chưa thu và tổng tiền hai nhóm.
6. Thông báo nhắc chốt số đúng ngày đã đặt, kể cả khi app không mở.
7. Bản miễn phí quản lý tối đa 3 phòng.

## Bản 2.1: dịch vụ tự do và thợ xây

### US-18 Giá công freelancer (3 điểm)

Là người làm dịch vụ tự do, tôi muốn tính giá theo giờ từ thu nhập mình cần, để báo giá dự án không bị hớ.

**Thiết kế.** Mockup: artboard "18 Giá công freelancer". Bố cục: thẻ thu nhập và chi phí ở trên, giá mỗi giờ là con số chính, bên dưới là phần ước tính một dự án.

**Mô tả tính năng.**

- Đầu vào: thu nhập mong muốn mỗi tháng, chi phí cố định, số ngày làm, số giờ tính tiền mỗi ngày.
- Giá mỗi giờ = (thu nhập mong muốn + chi phí) ÷ số giờ tính tiền trong tháng.
- Ước tính dự án: số giờ × giá giờ, cộng phần trăm dự phòng.
- Nút chuyển kết quả thành một hạng mục trong Báo giá (US-16).

**User journey.**

1. Người dùng nhập muốn thu 20.000.000 đ, chi phí 3.000.000 đ, làm 20 ngày, 5 giờ tính tiền mỗi ngày.
2. App hiện giá 230.000 đ mỗi giờ.
3. Nhập dự án 30 giờ, dự phòng 20%; app hiện 8.280.000 đ.

**Kỳ vọng.** Người dùng hiểu vì sao giờ tính tiền ít hơn giờ làm việc và định giá theo đó.

**AC.**

1. Với số liệu trong journey, thì giá giờ là 230.000 đ và giá dự án là 8.280.000 đ.
2. Khi số giờ tính tiền bằng 0, thì app yêu cầu nhập lại thay vì chia cho 0.
3. Giá dự án làm tròn đến 10.000 đ gần nhất, có hiện số trước khi làm tròn.
4. Chuyển sang Báo giá tạo đúng một hạng mục với tên dự án và giá đã tính.

### US-19 Dự toán sửa nhà (8 điểm)

Là thợ xây hoặc thầu nhỏ, tôi muốn nhập kích thước phòng và ra ngay lượng gạch, sơn, bê tông, để mua đủ vật tư và đưa vào báo giá.

**Thiết kế.** Mockup: artboard "19 Dự toán sửa nhà". Bố cục: chọn loại việc, nhập kích thước kèm hình minh họa, kết quả theo đơn vị mua (hộp, thùng, bao).

**Mô tả tính năng.**

- Bốn loại việc: lát gạch nền, ốp tường, sơn tường, đổ bê tông.
- Mỗi loại có định mức mặc định sửa được: tỷ lệ hao hụt, độ phủ sơn, cấp phối bê tông. Định mức nằm trong tệp cấu hình từ xa.
- Trừ diện tích cửa; cộng nhiều phòng thành một dự toán.
- Kết quả làm tròn lên theo đơn vị bán và nhân đơn giá để ra tiền vật tư.
- Chuyển dự toán thành các hạng mục của Báo giá.

**User journey.**

1. Thợ chọn "Lát gạch nền", nhập phòng 4 × 5 m, gạch 60 × 60 cm, hộp 4 viên.
2. App hiện 59 viên, tức 15 hộp, với hao hụt 5%.
3. Chọn "Sơn tường", nhập chu vi 18 m, cao 3 m, trừ cửa 4 m², sơn 2 lớp.
4. App hiện 10 lít sơn; thợ chuyển cả hai sang Báo giá.

**Kỳ vọng.** Thợ không mua thiếu phải chạy đi mua lại, cũng không mua thừa cả hộp.

**AC.**

1. Với nền 20 m², gạch 0,36 m² mỗi viên và hao hụt 5%, thì kết quả là 59 viên và 15 hộp loại 4 viên.
2. Với tường 54 m² trừ cửa 4 m², sơn 2 lớp, độ phủ 10 m² mỗi lít, thì kết quả là 10 lít.
3. Số viên, số hộp, số thùng luôn làm tròn lên.
4. Mỗi định mức hiện rõ giá trị đang dùng và có nút khôi phục mặc định.
5. Diện tích trừ cửa không được lớn hơn diện tích tường.
6. Hàm tính của từng loại việc có ít nhất 5 ví dụ test tính tay.

## Bản 3.0: người làm ca và tài xế

Bản này mở gói Đi làm và là bản đầu tiên dựa nhiều vào quảng cáo.

### US-20 Lương ca (8 điểm)

Là công nhân hoặc điều dưỡng làm ca, tôi muốn chấm ca mỗi ngày và thấy lương dự kiến, để đối chiếu với phiếu lương công ty phát.

**Thiết kế.** Mockup: artboard "20 Lương ca". Bố cục: lịch tháng với ô ngày tô màu theo loại ca, chạm một ngày để chấm, dải tổng lương dự kiến luôn ở cuối màn.

**Mô tả tính năng.**

- Thiết lập: lương tháng hoặc lương giờ, số ngày công chuẩn, các loại ca, phụ cấp cố định.
- Chấm ca theo ngày: loại ca, giờ tăng ca, có phải ngày nghỉ hoặc ngày lễ.
- Hệ số mặc định theo Bộ luật Lao động 2019: tăng ca ngày thường 150%, ngày nghỉ 200%, ngày lễ 300%, ca đêm cộng 30%. Mọi hệ số sửa được và nằm trong tệp cấu hình.
- Kết quả tháng: từng dòng lương cơ bản, tăng ca, ca đêm, phụ cấp và tổng.
- Nhập số trên phiếu lương thật để app chỉ ra dòng chênh lệch.

**User journey.**

1. Người dùng nhập lương 7.800.000 đ cho 26 ngày công, 8 giờ mỗi ngày.
2. Mỗi tối chấm ca và số giờ tăng ca.
3. Cuối tháng app hiện tổng 9.912.500 đ.
4. Người dùng nhập số trên phiếu lương và thấy dòng tăng ca ngày nghỉ bị thiếu.

**Kỳ vọng.** Chấm một ngày mất dưới 5 giây; người dùng mở app hàng ngày.

**AC.**

1. Với lương 7.800.000 đ, 26 ngày công, thì lương giờ là 37.500 đ.
2. Với 10 giờ tăng ca ngày thường, 40 giờ ca đêm, 8 giờ tăng ca ngày nghỉ và phụ cấp 500.000 đ, thì các dòng là 562.500, 450.000, 600.000 đ và tổng là 9.912.500 đ.
3. Ngày chưa chấm được tính là không làm và hiện khác màu với ngày nghỉ đã chấm.
4. Sửa hệ số chỉ ảnh hưởng từ tháng đang chọn trở đi, không đổi tháng đã chốt.
5. Khi nhập phiếu lương thật, thì app hiện chênh lệch từng dòng và tổng.
6. Dữ liệu chấm ca của 12 tháng gần nhất còn nguyên và xem lại được.

### US-21 Lương gross/net (5 điểm)

Là người đi làm, tôi muốn biết lương thực nhận từ lương thỏa thuận, để so sánh lời mời làm việc.

**Thiết kế.** Mockup: artboard "21 Lương gross/net". Bố cục: một ô lương và công tắc gross hoặc net, số người phụ thuộc, kết quả theo từng dòng khấu trừ.

**Mô tả tính năng.**

- Tính hai chiều: từ gross ra net và từ net ra gross.
- Các mức đóng bảo hiểm, mức trần, giảm trừ gia cảnh và biểu thuế lấy từ tệp cấu hình từ xa, có ngày hiệu lực.
- Kết quả hiện bảo hiểm người lao động đóng, thu nhập tính thuế, thuế, lương nhận, và chi phí phía công ty.

**User journey.**

1. Người dùng nhập gross 20.000.000 đ, không có người phụ thuộc.
2. App hiện bảo hiểm 2.100.000 đ, thuế 120.000 đ, lương nhận 17.780.000 đ.
3. Người dùng thêm một người phụ thuộc và thấy thuế về 0.

**Kỳ vọng.** Kết quả khớp với các công cụ tính lương phổ biến tại thời điểm phát hành.

**AC.**

1. Với mức đóng 10,5%, giảm trừ bản thân 15.500.000 đ và thuế suất bậc một 5%, thì gross 20.000.000 đ cho lương nhận 17.780.000 đ. Các mức này là giả định trong ví dụ và phải được xác minh với văn bản hiện hành trước khi phát hành.
2. Tính net ra gross rồi tính ngược lại phải cho đúng số ban đầu, sai lệch không quá 1.000 đ.
3. Khi lương vượt mức trần đóng bảo hiểm, thì phần bảo hiểm dừng ở mức trần.
4. Màn kết quả hiện ngày hiệu lực của bộ tham số đang dùng.
5. Có test cho ít nhất 8 mức lương trải qua mọi bậc thuế.

### US-22 Tài xế công nghệ (8 điểm)

Là tài xế xe công nghệ, tôi muốn ghi thu chi mỗi ngày chạy, để biết thật sự kiếm được bao nhiêu mỗi giờ và mỗi km.

**Thiết kế.** Mockup: artboard "22 Tài xế công nghệ". Bố cục: thẻ "Hôm nay" với lãi thật là con số chính, hai chỉ số mỗi giờ và mỗi km, bên dưới là biểu đồ 7 ngày.

**Mô tả tính năng.**

- Thiết lập xe: mức tiêu hao nhiên liệu, giá xăng, chi phí khấu hao và bảo dưỡng mỗi km.
- Ghi mỗi ngày: doanh thu từng app, số km, số giờ, chi phí khác.
- Mức chiết khấu từng app nhập tay và nhớ lại; app không kết nối với ứng dụng gọi xe.
- Kết quả: lãi thật mỗi ngày, mỗi giờ, mỗi km; tổng tuần và tháng.

**User journey.**

1. Cuối ngày tài xế nhập doanh thu 620.000 đ, 120 km, 9 giờ, ăn uống 40.000 đ.
2. App trừ chiết khấu 155.000 đ, xăng 55.000 đ, khấu hao 42.000 đ.
3. App hiện lãi thật 328.000 đ, khoảng 36.400 đ mỗi giờ.

**Kỳ vọng.** Tài xế so sánh được ngày nào, khung giờ nào đáng chạy.

**AC.**

1. Với số liệu trong journey và chiết khấu 25%, thì lãi thật là 328.000 đ, 36.400 đ mỗi giờ và 2.700 đ mỗi km.
2. Một ngày ghi được doanh thu của nhiều app với mức chiết khấu khác nhau.
3. Biểu đồ 7 ngày hiện lãi thật từng ngày và đường trung bình.
4. Khi chưa nhập số km, thì app vẫn tính lãi ngày và ẩn chỉ số mỗi km.
5. Nhập một ngày mất không quá 4 trường bắt buộc.

### US-23 Chia tiền trọ (5 điểm)

Là người ở ghép, tôi muốn chia tiền phòng và điện nước theo số ngày mỗi người ở, để không ai phải tính tay và cãi nhau.

**Thiết kế.** Mockup: artboard "23 Chia tiền trọ". Bố cục: các khoản của tháng ở trên, danh sách người ở kèm số ngày, kết quả mỗi người một dòng và nút chia sẻ ảnh.

**Mô tả tính năng.**

- Các khoản: tiền phòng, điện, nước, internet, khoản khác.
- Mỗi khoản chọn cách chia: đều, theo số ngày ở, hoặc theo tỷ lệ tự nhập.
- Kết quả từng người, làm tròn đến 1.000 đ, phần lẻ dồn cho người đứng tên phòng.
- Chia sẻ kết quả thành ảnh (US-09).

**User journey.**

1. Người dùng nhập tổng 5.000.000 đ và ba người: An 30 ngày, Bình 30 ngày, Chi 15 ngày.
2. Chọn chia theo số ngày ở.
3. App hiện An 2.000.000 đ, Bình 2.000.000 đ, Chi 1.000.000 đ.
4. Người dùng gửi ảnh vào nhóm phòng.

**Kỳ vọng.** Ảnh kết quả được gửi vào nhóm chat phòng trọ và kéo người mới về app.

**AC.**

1. Với số liệu trong journey, thì kết quả là 2.000.000, 2.000.000 và 1.000.000 đ.
2. Tổng các phần sau làm tròn luôn bằng đúng tổng hóa đơn.
3. Mỗi khoản có cách chia riêng và kết quả hiện chi tiết theo khoản.
4. Danh sách người ở và cách chia được nhớ cho tháng sau.

## Đợt 4: gia đình và tạp hóa

Năm module độc lập nhau; mỗi lần chỉ làm 1–2 module có nhiều lượt đăng ký quan tâm nhất.

### US-24 Lãi vay thật (5 điểm)

Là người sắp mua trả góp hoặc vay tiêu dùng, tôi muốn biết lãi suất thực mỗi năm của khoản vay, để so sánh các lời mời vay với nhau.

**Thiết kế.** Mockup: artboard "24 Lãi vay thật". Bố cục: nhập số tiền vay, kỳ hạn, cách tính lãi; lãi suất thực là con số chính, bên dưới là tổng lãi phải trả và lịch trả.

**Mô tả tính năng.**

- Ba kiểu vay: lãi phẳng trên dư nợ gốc, lãi trên dư nợ giảm dần, và nhập thẳng số tiền trả mỗi kỳ.
- Cộng được phí hồ sơ và bảo hiểm khoản vay vào chi phí.
- Lãi suất thực tính bằng cách giải tỷ suất hoàn vốn của dòng tiền, hiện theo tháng và theo năm.
- So sánh hai phương án vay cạnh nhau.
- Ghi rõ đây là công cụ tính, không phải lời khuyên tài chính.

**User journey.**

1. Người dùng nhập vay 12.000.000 đ, 12 tháng, lãi phẳng 1,5% mỗi tháng.
2. App hiện trả 1.180.000 đ mỗi tháng, tổng lãi 2.160.000 đ.
3. App hiện lãi suất thực 2,64% mỗi tháng, tương đương 36,8% mỗi năm.

**Kỳ vọng.** Người dùng thấy "1,5% mỗi tháng" thực ra đắt gần gấp đôi con số quảng cáo.

**AC.**

1. Với số liệu trong journey, thì tiền trả mỗi tháng là 1.180.000 đ, tổng lãi 2.160.000 đ, lãi suất thực 2,64% mỗi tháng và 36,8% mỗi năm.
2. Khi cộng phí hồ sơ, thì lãi suất thực tăng tương ứng và app hiện cả hai con số trước và sau phí.
3. Với khoản vay lãi 0% không phí, thì lãi suất thực là 0%.
4. Phép giải hội tụ cho kỳ hạn từ 1 đến 360 tháng và báo lỗi rõ ràng khi dữ liệu vô lý.

### US-25 Hụi (8 điểm)

Là chủ hụi hoặc người chơi hụi, tôi muốn theo dõi từng dây hụi và biết mỗi kỳ ai đóng bao nhiêu, người hốt nhận bao nhiêu, để không nhầm sổ.

**Thiết kế.** Mockup: artboard "25 Hụi". Bố cục: danh sách dây hụi; mở một dây thấy các kỳ, người đã hốt, số tiền kỳ hiện tại và danh sách đã đóng, chưa đóng.

**Mô tả tính năng.**

- Tạo dây hụi: số phần, tiền mỗi phần, chu kỳ, tiền thảo cho chủ hụi.
- Mỗi kỳ nhập mức bỏ thăm. Người chưa hốt đóng tiền phần trừ mức bỏ thăm; người đã hốt đóng đủ.
- App tính số tiền người hốt nhận và đánh dấu từng người đã đóng.
- Nhắc lịch kỳ đóng bằng thông báo trên máy.
- Cách gọi và cách tính khác nhau theo vùng; các quy tắc trên là mặc định và sửa được theo từng dây.
- App chỉ ghi sổ, không giữ tiền và không kết nối thanh toán. Hụi có quy định pháp luật riêng; cần rà soát lại quy định hiện hành và chính sách của hai store trước khi phát hành.

**User journey.**

1. Chủ hụi tạo dây 10 phần, 2.000.000 đ mỗi phần, tiền thảo 1.000.000 đ.
2. Kỳ 3, người hốt bỏ thăm 150.000 đ.
3. App hiện 2 người đã hốt đóng 2.000.000 đ, 7 người chưa hốt đóng 1.850.000 đ.
4. App hiện người hốt nhận 15.950.000 đ sau tiền thảo.

**Kỳ vọng.** Chủ hụi thay được cuốn sổ giấy và gửi ảnh từng kỳ cho hụi viên.

**AC.**

1. Với số liệu trong journey, thì tổng thu kỳ 3 là 16.950.000 đ và người hốt nhận 15.950.000 đ.
2. Một người giữ được nhiều phần trong cùng một dây.
3. Mỗi phần chỉ hốt được một lần; kỳ cuối không có bỏ thăm.
4. Ảnh chia sẻ của một kỳ liệt kê số tiền từng người phải đóng.
5. Thông báo nhắc trước kỳ đóng một ngày.

### US-26 Sổ nợ (5 điểm)

Là chủ tạp hóa hoặc người bán nhỏ, tôi muốn ghi ai đang nợ mình bao nhiêu, để nhắc đòi đúng người, đúng số.

**Thiết kế.** Mockup: artboard "26 Sổ nợ". Bố cục: tổng khách nợ ở trên, danh sách người nợ xếp theo số tiền, mở một người thấy lịch sử ghi nợ và trả nợ.

**Mô tả tính năng.**

- Ghi nợ và ghi trả theo từng người, kèm ghi chú và ngày.
- Hai chiều: khách nợ tôi và tôi nợ người khác.
- Gửi lời nhắc qua Zalo hoặc tin nhắn, kèm số dư và mã VietQR (US-15).

**User journey.**

1. Chủ tạp hóa ghi "Chị Lan nợ 250.000 đ"; số dư của chị Lan lên 1.250.000 đ.
2. Cuối tháng mở sổ, thấy tổng khách nợ 3.180.000 đ.
3. Chạm "Nhắc" ở dòng chị Lan để gửi tin kèm mã chuyển khoản.

**Kỳ vọng.** Ghi một khoản nợ mất dưới 10 giây ngay tại quầy.

**AC.**

1. Số dư mỗi người bằng tổng ghi nợ trừ tổng đã trả, và không âm trừ khi người dùng xác nhận trả dư.
2. Với ba người nợ 1.250.000, 430.000 và 1.500.000 đ, thì tổng khách nợ là 3.180.000 đ.
3. Tin nhắn nhắc nợ điền sẵn tên, số dư và không gửi đi nếu người dùng chưa bấm gửi.
4. Xóa một dòng ghi nợ có hoàn tác trong 5 giây.
5. Bản miễn phí ghi tối đa 3 người.

### US-27 Sổ mừng cưới (5 điểm)

Là người vừa tổ chức đám cưới, tôi muốn ghi lại ai mừng bao nhiêu, để sau này đi lại cho phải lễ.

**Thiết kế.** Mockup: artboard "27 Sổ mừng cưới". Bố cục: hai tab "Đã nhận" và "Đã đi", ô tìm theo tên, tổng tiền ở đầu mỗi tab.

**Mô tả tính năng.**

- Tạo sự kiện (đám cưới, thôi nôi, tân gia) và ghi từng người kèm số tiền, quan hệ.
- Nhập nhanh liên tiếp để ghi lúc mở phong bì.
- Khi đi mừng một người, app gợi ý số tiền người đó đã mừng mình.
- Xuất danh sách ra CSV.

**User journey.**

1. Sau đám cưới, người dùng nhập liên tiếp tên và số tiền từng phong bì.
2. Hai năm sau được mời cưới, người dùng tìm tên bạn và thấy bạn đã mừng 500.000 đ.
3. Người dùng ghi khoản mình đi mừng vào tab "Đã đi".

**Kỳ vọng.** Module dùng thưa nhưng dễ được giới thiệu trong các nhóm chuẩn bị cưới.

**AC.**

1. Nhập liên tiếp: sau khi lưu một dòng, con trỏ về lại ô tên.
2. Tìm tên không phân biệt hoa thường và dấu.
3. Hồ sơ một người hiện cả khoản đã nhận và đã đi qua các sự kiện.
4. Tổng mỗi tab bằng tổng các dòng đang hiển thị.

### US-28 So giá đơn vị (2 điểm)

Là người đi chợ, tôi muốn so hai gói hàng khác dung tích, để biết gói nào rẻ hơn thật.

**Thiết kế.** Mockup: artboard "28 So giá đơn vị". Bố cục: hai thẻ cạnh nhau, mỗi thẻ có giá và lượng; thẻ rẻ hơn được làm nổi và ghi rẻ hơn bao nhiêu phần trăm.

**Mô tả tính năng.**

- Nhập giá và lượng của 2 đến 4 lựa chọn, đơn vị g, kg, ml, l, cái.
- Tính giá trên một đơn vị chuẩn và xếp hạng.
- Không lưu bản ghi; có thể dùng làm tiện ích nhanh ở Trang chủ.

**User journey.**

1. Người dùng nhập chai 900 ml giá 32.000 đ và chai 1,5 l giá 49.000 đ.
2. App hiện 3.556 đ và 3.267 đ mỗi 100 ml.
3. App ghi chai 1,5 l rẻ hơn 8,1%.

**Kỳ vọng.** Ra kết quả trong 10 giây khi đang đứng trước kệ hàng.

**AC.**

1. Với số liệu trong journey, thì kết quả là 3.556 và 3.267 đ mỗi 100 ml, chênh 8,1%.
2. App tự quy đổi giữa ml và l, g và kg; không cho so hai đơn vị khác loại.
3. Khi hai lựa chọn bằng giá đơn vị, thì app ghi "Bằng nhau".

## Nhóm hoãn

Ba story này đã có đủ mô tả và mockup, nhưng chỉ đưa vào làm khi có yêu cầu lặp lại từ người dùng. Hai story đầu phụ thuộc quy định pháp luật; mọi con số trong ví dụ là giả định để minh họa cách tính và phải được đối chiếu với văn bản hiện hành trước khi làm.

### US-29 Quyền lợi bảo hiểm (8 điểm)

Là người lao động, tôi muốn ước tính trợ cấp thất nghiệp, thai sản và số tiền rút bảo hiểm xã hội một lần, để lên kế hoạch khi nghỉ việc hoặc sinh con.

**Thiết kế.** Mockup: artboard "29 Quyền lợi bảo hiểm". Ba tab cho ba loại quyền lợi, thẻ nhập lương và thời gian đóng, thẻ diễn giải cách tính, tổng ước tính là con số chính.

**Mô tả tính năng.**

- Ba phép tính riêng: trợ cấp thất nghiệp, chế độ thai sản, rút bảo hiểm xã hội một lần.
- Đầu vào chung: mức lương đóng bảo hiểm bình quân và số tháng đã đóng; mỗi phép tính hỏi thêm vài trường riêng.
- Mọi tỷ lệ, mức trần và quy tắc làm tròn nằm trong tệp cấu hình từ xa, có ngày hiệu lực và tên văn bản áp dụng.
- Thẻ diễn giải hiện từng bước tính để người dùng tự đối chiếu.
- Màn kết quả luôn ghi "chỉ để tham khảo" và hướng người dùng tới cơ quan bảo hiểm để có số chính thức.

**User journey.**

1. Người dùng sắp nghỉ việc, mở tab "Thất nghiệp".
2. Nhập lương đóng bảo hiểm bình quân 6 tháng cuối là 8.000.000 đ và đã đóng 50 tháng.
3. App hiện mức hưởng 4.800.000 đ mỗi tháng trong 4 tháng.
4. App hiện tổng ước tính 19.200.000 đ kèm ngày hiệu lực của quy định.

**Kỳ vọng.** Người lao động có con số ước lượng để lên kế hoạch chi tiêu trước khi đi làm thủ tục.

**AC.**

1. Với giả định mức hưởng 60% lương bình quân, hưởng 3 tháng cho 12 đến 36 tháng đóng và thêm 1 tháng cho mỗi 12 tháng đóng tiếp theo, thì lương 8.000.000 đ và 50 tháng đóng cho kết quả 4.800.000 đ mỗi tháng, 4 tháng, tổng 19.200.000 đ.
2. Khi số tháng đóng chưa đủ điều kiện hưởng, thì app nói rõ chưa đủ điều kiện thay vì hiện số 0.
3. Khi mức hưởng vượt mức trần trong tệp cấu hình, thì app dùng mức trần và ghi rõ điều đó.
4. Mỗi phép tính có bộ ví dụ đối chiếu với nguồn chính thức, ghi tên văn bản áp dụng.
5. Khi tệp cấu hình quá 12 tháng chưa cập nhật, thì app cảnh báo số liệu có thể đã cũ.
6. Phép tính thai sản và rút một lần chỉ được bật khi đã có người nắm quy định rà soát công thức.

### US-30 Thuế hộ kinh doanh (8 điểm)

Là hộ kinh doanh hoặc người bán online, tôi muốn ước tính số thuế phải nộp theo doanh thu, để chủ động dòng tiền.

**Thiết kế.** Mockup: artboard "30 Thuế hộ kinh doanh". Thẻ nhập doanh thu và ngành nghề, thẻ tách từng loại thuế, tổng ước tính cả năm và mức trung bình mỗi tháng. Nhãn cảnh báo quy định đang thay đổi nằm ngay dưới tiêu đề.

**Mô tả tính năng.**

- Đầu vào: doanh thu năm, ngành nghề, cách tính (theo tỷ lệ trên doanh thu hoặc theo thu nhập sau chi phí).
- Ngưỡng doanh thu chịu thuế, tỷ lệ theo ngành và biểu thuế lấy từ tệp cấu hình từ xa, có trích dẫn văn bản.
- Kết quả tách riêng thuế giá trị gia tăng và thuế thu nhập cá nhân, hiện công thức đã dùng.
- Lấy được doanh thu ước tính từ các bản ghi Lãi sàn nếu người dùng muốn.
- Luôn có lời khuyến nghị hỏi cơ quan thuế hoặc kế toán trước khi kê khai.

**User journey.**

1. Người bán nhập doanh thu năm 1.200.000.000 đ, ngành phân phối hàng hóa.
2. Chọn cách tính theo tỷ lệ trên doanh thu.
3. App hiện thuế giá trị gia tăng 12.000.000 đ và thuế thu nhập cá nhân 6.000.000 đ.
4. App hiện tổng 18.000.000 đ mỗi năm, khoảng 1.500.000 đ mỗi tháng.

**Kỳ vọng.** Người bán biết cần để dành bao nhiêu mỗi tháng cho thuế.

**AC.**

1. Với giả định tỷ lệ 1% và 0,5% tính trên toàn bộ doanh thu, thì doanh thu 1.200.000.000 đ cho kết quả 12.000.000 đ, 6.000.000 đ và tổng 18.000.000 đ.
2. Khi doanh thu dưới ngưỡng chịu thuế trong tệp cấu hình, thì app hiện "Dưới ngưỡng chịu thuế" và ghi rõ ngưỡng đang dùng.
3. Đổi ngành nghề thì tỷ lệ đổi theo và công thức hiển thị cập nhật.
4. Màn kết quả hiện ngày hiệu lực và tên văn bản của bộ tham số.
5. Module không được phát hành khi ngưỡng doanh thu chịu thuế chưa được xác nhận từ văn bản chính thức.

### US-31 Chi phí xe (5 điểm)

Là chủ xe, tôi muốn ghi tiền xăng và bảo dưỡng, để biết chi phí mỗi km và được nhắc lịch thay nhớt.

**Thiết kế.** Mockup: artboard "31 Chi phí xe". Thẻ mức tiêu hao và chi phí từng loại, thẻ nhắc bảo dưỡng có thanh tiến độ, chi phí mỗi km là con số chính.

**Mô tả tính năng.**

- Ghi lần đổ xăng: số km trên đồng hồ, số lít, số tiền, có đổ đầy hay không.
- Ghi lần bảo dưỡng: hạng mục, số tiền, số km.
- Mức tiêu hao tính từ hai lần đổ đầy liên tiếp.
- Nhắc lịch theo số km hoặc theo ngày, bằng thông báo trên máy.
- Dùng lại phần thiết lập xe và ghi km của US-22.

**User journey.**

1. Chủ xe ghi hai lần đổ đầy cách nhau 420 km, lần sau đổ 28 lít hết 588.000 đ.
2. App hiện mức tiêu hao 6,7 lít mỗi 100 km và tiền xăng 1.400 đ mỗi km.
3. Cộng bảo dưỡng 240 đ mỗi km, app hiện chi phí 1.640 đ mỗi km.
4. App báo còn 700 km nữa đến lịch thay nhớt.

**Kỳ vọng.** Chủ xe biết chi phí thật mỗi km và không quên lịch bảo dưỡng.

**AC.**

1. Với 28 lít cho 420 km và 588.000 đ, thì mức tiêu hao là 6,7 lít mỗi 100 km và tiền xăng 1.400 đ mỗi km.
2. Với bảo dưỡng 1.200.000 đ trên 5.000 km, thì chi phí bảo dưỡng là 240 đ mỗi km và tổng 1.640 đ mỗi km.
3. Với 1.250 km đi trong tháng, thì chi phí tháng hiện khoảng 2.050.000 đ.
4. Lần đổ không đầy bình không được dùng để tính mức tiêu hao.
5. Với mốc thay nhớt mỗi 5.000 km, lần thay gần nhất ở 42.000 km và đồng hồ đang ở 46.300 km, thì app hiện còn 700 km.
6. Thông báo nhắc xuất hiện khi còn 300 km hoặc 7 ngày, tùy mốc nào đến trước.
