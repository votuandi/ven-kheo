# Tính đúng của hàm tính

Sai một con số là mất người dùng. Mỗi hàm tính đi qua các bước sau, theo thứ tự.

1. **Đọc AC và nhóm vector** bằng `python3 spec/vectors.py US-XX`, không mở cả `spec/test-vectors.json`. Trường `rounding` và `note` trong vector là một phần của yêu cầu.
2. **Viết test trước.** Test chạy toàn bộ vector của story qua helper chung `runVectors` (hợp đồng ở `spec/README.md`), không chép số vào từng test. Thêm trường hợp biên từ AC: bỏ trống được tính là 0, chia cho 0, không có nghiệm, kết quả âm.
3. **Thêm ít nhất một bất biến.** Ví dụ:
   - Lãi sàn: tổng chi phí cộng lãi bằng giá bán.
   - Tính ngược: đưa giá gợi ý vào hàm tính xuôi phải ra lãi không thấp hơn mục tiêu.
   - Chia tiền: tổng các phần sau làm tròn bằng đúng tổng ban đầu.
   - Mọi kết quả tiền là số nguyên.
4. **Viết hàm thuần** trong `src/modules/<ma>/calc.ts`. Đầu vào và đầu ra có kiểu. Không đọc cấu hình, giờ máy hay kho lưu; mức phí và hệ số đi vào qua tham số.
5. **Tiền là số nguyên đồng.** Phần trăm nhân trước, làm tròn một lần ở cuối theo đúng quy tắc của AC. Mọi phép làm tròn và định dạng gọi qua `src/core/money.ts`. Tỷ lệ phần trăm hiển thị làm tròn một chữ số thập phân, trừ khi AC ghi khác.
6. **Trả về từng dòng**, không chỉ con số cuối. Màn kết quả cần hiện từng dòng cộng trừ để người dùng tự kiểm.
7. **Khi vector và AC khác nhau:** dừng, ghi lại trong backlog, hỏi chủ dự án. Không sửa vector cho khớp mã.
8. **Khi tìm ra lỗi tính:** thêm vector tái hiện lỗi trước, rồi mới sửa.

Vector có `"assumption": true` dùng tham số pháp lý minh họa. Hàm vẫn phải qua vector, nhưng module không được phát hành khi tham số chưa được xác minh.
