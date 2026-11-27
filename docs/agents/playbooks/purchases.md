# Mua gói, quyền và quảng cáo (US-11)

1. Xác nhận với chủ dự án: bundle id, package name, dự án RevenueCat, mã sản phẩm trên hai store. Không tự tạo tài khoản hay sản phẩm.
2. Mô hình bán: các sản phẩm **mua một lần, không tiêu hao**. Bản 1.0 có gói Người bán và gói Trọn bộ. Không thêm thuê bao, dùng thử, hay đổi giá và giới hạn miễn phí vì một ví dụ trong skill gợi ý. Màn `11-mua-goi` quyết định giao diện; không dùng paywall dựng sẵn của RevenueCat.
3. Mỗi gói là một entitlement. Gói Trọn bộ mở mọi entitlement. Một lớp quyền duy nhất trong `src/core/` trả lời "module này đã mở khóa chưa"; màn hình không gọi SDK trực tiếp.
4. Giá và đơn vị tiền lấy từ store. Chỉ khóa SDK công khai nằm trong app; khóa bí mật và tệp ký không vào git.
5. Giới hạn miễn phí (3 bản ghi mỗi module, logo trên ảnh, không sao lưu và xuất tệp) kiểm tra được mà không cần store. Làm và test phần này trước, tách khỏi phần mua thật.
6. Kiểm: mua thành công, hủy, lỗi, đang chờ, chạm hai lần, khôi phục trên máy mới cùng tài khoản store, đã mua rồi, mất mạng với quyền đã lưu đệm.
7. Sau khi mua: quay lại đúng thao tác đang dở (lưu bản ghi thứ 4, bỏ logo) và hoàn tất nó. Không bao giờ làm mất số người dùng đang nhập.
8. Quảng cáo: chỉ ở Trang chủ và Đã lưu, không bao giờ trong màn tính. Tắt hẳn khi đã mua bất kỳ gói nào. Quảng cáo không tải được thì thu chỗ lại. SDK quảng cáo chưa chốt; hỏi chủ dự án trước khi thêm.
9. Chế độ thử của SDK chứng minh hành vi giao diện. Chỉ sandbox hoặc license tester trên build đủ điều kiện mới chứng minh tích hợp store. Thiếu tài khoản trả phí hoặc thiết bị thì ghi là chưa kiểm.
10. Không gửi tên sản phẩm, giá vốn hay bất kỳ số tiền nào của người dùng tới RevenueCat, mạng quảng cáo hay dịch vụ đo lường.
