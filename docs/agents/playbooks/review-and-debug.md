# Review và gỡ lỗi

## Review

Đọc AC của story, `docs/agents/rules.md`, diff từ base đến head và bằng chứng kiểm chứng. Thứ tự ưu tiên khi soát:

1. Số sai: công thức, làm tròn, phần trăm tính trên cơ sở nào, số thực lẫn vào tiền.
2. Mất dữ liệu: lưu, nâng cấp lược đồ, sao lưu và khôi phục, màn mua gói làm mất số đang nhập.
3. Quyền trả phí bị lọt hoặc bị chặn nhầm.
4. Dữ liệu người dùng bị gửi đi (tên sản phẩm, số tiền trong sự kiện đo lường).
5. Mức phí hoặc hệ số viết cứng trong mã.
6. Hồi quy ở module khác, rồi mới đến phong cách.

Mỗi phát hiện nêu: tệp và dòng, tình huống kích hoạt cụ thể, hành vi thực tế và mong đợi, ảnh hưởng tới người dùng, cách kiểm lại. Phân biệt lỗi với sở thích. Không bịa phát hiện cho đủ số.

Một người viết trên một nhánh. Bàn giao review nêu SHA base và head, vùng thay đổi, lệnh đã chạy. Sau khi sửa, review lại các dòng đã đổi và chạy lại kiểm tra bị ảnh hưởng trên head cuối.

## Gỡ lỗi

1. Tái hiện bằng kịch bản nhỏ nhất; ghi thiết bị, hệ điều hành, build, số đã nhập.
2. Lần theo ranh giới: số nhập, phân tích tiền, cấu hình phí, hàm tính, làm tròn, định dạng, lưu, hiển thị. So giá trị trung gian với một vector đã biết.
3. Nêu một giả thuyết và quan sát nào sẽ bác bỏ nó. Thu quan sát đó trước khi sửa mã không liên quan.
4. Sửa ở tầng sở hữu lỗi. Với lỗi tính: thêm vector tái hiện vào `spec/test-vectors.json` trước, rồi sửa.
5. Báo nguyên nhân gốc, cách sửa, kiểm chứng và giới hạn còn lại. Không ghi một kiểm tra bị bỏ qua là đã đạt.

Một bản sửa sẵn sàng khi bằng chứng cho thấy hành vi đúng và các kiểm tra bắt buộc đạt. Câu "mã trông đúng" không phải kiểm chứng.
