# Kế hoạch phát hành

Các bản sau 1.0, điều kiện bắt đầu và việc làm ở mỗi bản. Story chi tiết: `docs/stories/US-XX.md`.

Sau bản 1.0 có 5 bản phát hành, tổng 96 điểm; nhóm hoãn thêm 21 điểm và chỉ làm khi có yêu cầu từ người dùng. Mỗi bản nhắm một nhóm nghề và chỉ bắt đầu khi bản trước đạt mốc số liệu.

| Bản | Nhóm nghề | Story | Điểm | Gói bán | Điều kiện bắt đầu |
| --- | --- | --- | --- | --- | --- |
| 1.1 | Quán nhỏ, người nhập hàng | US-13 Giá vốn món, US-14 Nhập hàng | 13 | Người bán | Bản 1.0 đạt 1.000 lượt tải, 25% người dùng lưu bản ghi, 1% trả tiền |
| 2.0 | Thợ, chủ trọ | US-15 Xuất PDF và VietQR, US-16 Báo giá, US-17 Chủ trọ | 21 | Thợ và dịch vụ | Bản 1.1 phát hành xong, không còn lỗi tính sai mở |
| 2.1 | Dịch vụ tự do, thợ xây | US-18 Giá công freelancer, US-19 Dự toán sửa nhà | 11 | Thợ và dịch vụ | Có 30 người mua gói Thợ và dịch vụ |
| 3.0 | Người làm ca, tài xế | US-20 Lương ca, US-21 Lương gross/net, US-22 Tài xế công nghệ, US-23 Chia tiền trọ | 26 | Đi làm | Bản 2.1 phát hành xong |
| Đợt 4 | Gia đình, tạp hóa | US-24 Lãi vay thật, US-25 Hụi, US-26 Sổ nợ, US-27 Sổ mừng cưới, US-28 So giá đơn vị | 25 | Trọn bộ | 3.000 người dùng hoạt động mỗi tháng |
| Nice-to-have |  | US-32 Giao diện tối | 5 | Miễn phí | Token tối và mockup mẫu được duyệt; chen vào bản nào cũng được |
| Hoãn |  | US-29 Quyền lợi bảo hiểm, US-30 Thuế hộ kinh doanh, US-31 Chi phí xe | 21 |  | Có yêu cầu lặp lại từ người dùng |

Trong đợt 4, mỗi lần chỉ làm 1–2 module có lượt "Báo tôi khi có" cao nhất (sự kiện `module_interest` ở US-02).

### Việc làm ở mỗi bản phát hành

1. Đăng ký module mới vào sổ module và gắn vào nghề tương ứng ở màn Chọn nghề.
2. Thêm mã module vào gói bán tương ứng; người đã mua gói đó tự được mở khóa.
3. Viết bộ test tính tay cho từng hàm tính trước khi làm giao diện.
4. Thử nghiệm kín với ít nhất 10 người đúng nghề trong 1 tuần.
5. Cập nhật ảnh chụp và mô tả trên store theo nhóm nghề mới.

## Bản 1.1: quán nhỏ và người nhập hàng

## Bản 2.0: thợ và chủ trọ

## Bản 2.1: dịch vụ tự do và thợ xây

## Bản 3.0: người làm ca và tài xế

Bản này mở gói Đi làm và là bản đầu tiên dựa nhiều vào quảng cáo.

## Đợt 4: gia đình và tạp hóa

Năm module độc lập nhau; mỗi lần chỉ làm 1–2 module có nhiều lượt đăng ký quan tâm nhất.

## Nice-to-have: giao diện tối

US-32 không gắn với nhóm nghề nào nên không chờ mốc số liệu. Theme dựng ở Sprint 0 đã tách màu theo vai trò, nên phần việc chủ yếu là duyệt bộ token tối, đổi giá trị và chụp lại các màn. Giao diện tối miễn phí cho mọi người.

## Nhóm hoãn

Ba story này đã có đủ mô tả và mockup, nhưng chỉ đưa vào làm khi có yêu cầu lặp lại từ người dùng. Hai story đầu phụ thuộc quy định pháp luật; mọi con số trong ví dụ là giả định để minh họa cách tính và phải được đối chiếu với văn bản hiện hành trước khi làm.

## Định nghĩa hoàn thành

Một task chỉ được tick `[x]` trong backlog khi đủ các điều sau.

Cổng phát triển (đủ để merge PR):

1. Mọi AC thuộc phạm vi task có một kiểm chứng đã chạy và đạt.
2. Hàm tính qua toàn bộ vector của story trong `spec/test-vectors.json` và có ít nhất một test bất biến.
3. `npm run typecheck`, `npm run lint`, `npm test` đạt trên commit cuối; CI xanh.
4. Màn hình có luồng Maestro chứa khẳng định theo AC, chạy đạt trên máy ảo Android.
5. Chuỗi hiển thị nằm trong tệp ngôn ngữ; màu và khoảng cách đi qua theme.
6. Đã review diff cuối; không còn phát hiện chặn merge.

Cổng phát hành (đủ để tick backlog và gửi store):

7. Đã kiểm trên một máy Android thật và một iPhone thật.
8. Vùng chạm, cỡ chữ hệ thống lớn và bàn phím đã kiểm trên thiết bị.
9. Không còn lỗi tính sai đang mở của module.
10. Mức phí, hệ số và tham số pháp lý của module đã được chủ dự án xác nhận.

Kiểm tra chưa chạy được ghi là hoãn kèm lý do và điều kiện hoàn tất; không ghi là đạt.
