# Thêm một module

Mọi module có cùng hình dạng. Làm đúng thứ tự này thì module thứ hai trở đi chỉ là điền vào khuôn.

1. Tạo `src/modules/<ma>/` với mã viết thường, gạch nối (ví dụ `lai-san`, `khuyen-mai`).
2. `schema.ts`: danh sách trường nhập (mã, nhãn lấy từ tệp ngôn ngữ, kiểu tiền hoặc phần trăm hoặc số, bắt buộc hay không, giá trị mặc định) và kiểu bản ghi lưu lại. Bản ghi chỉ lưu số đã nhập, không lưu kết quả.
3. `calc.ts` và `calc.test.ts` theo `calc-correctness.md`.
4. `screen.tsx`: dựng từ component chung (thẻ nhập, dòng tiền, khối kết quả). Không tự viết lại component đã có; nếu thiếu một biến thể thì thêm vào component chung.
5. `index.ts`: đăng ký vào sổ module với mã, tên, mô tả một dòng, biểu tượng, nghề, trạng thái, gói bán. Không sửa mã Trang chủ.
6. Chuỗi hiển thị vào `src/locales/vi.json` dưới khóa `modules.<ma>`. Giọng văn theo `design/voice.md`.
7. Lưu, chia sẻ ảnh, giới hạn bản miễn phí: gọi dịch vụ chung của `src/core/`. Module không tự kiểm gói.
8. Thêm luồng Maestro cho AC chính của module.
9. Nếu module cần tham số thay đổi theo thời gian, thêm vào lược đồ tệp cấu hình và bản đóng gói sẵn, không viết trong mã.

Dấu hiệu làm sai: phải sửa `src/app/` hoặc Trang chủ để module hiện ra; hai module import nhau; công thức nằm trong `screen.tsx`.
