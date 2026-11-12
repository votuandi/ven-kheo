# Làm một story

1. Đọc `docs/backlog.md`, đúng một tệp `docs/stories/US-XX.md`, mockup cùng số và định nghĩa hoàn thành trong `docs/02-ke-hoach-phat-hanh.md`. Với story bị tách, nêu rõ AC nào thuộc lần này; story cha chưa xong cho đến khi mọi AC đạt.
2. Xem working tree, mã và test hiện có. Giữ nguyên thay đổi không liên quan. Chọn playbook theo lĩnh vực và ít skill nhất có thể.
3. Áp dụng [chính sách bằng chứng](evidence-contract.md): ánh xạ từng AC với một kiểm tra, nền tảng và cổng. Viết kế hoạch ngắn: hành vi, module bị ảnh hưởng, ánh xạ AC, phụ thuộc. Không cần chủ dự án duyệt các lựa chọn triển khai thông thường.
4. Chuẩn bị test từ AC. Với hàm tính: theo [calc-correctness](calc-correctness.md), viết ví dụ thất bại trước.
5. Triển khai thay đổi nhỏ nhất. Dùng lại `money`, sổ module, lớp lưu trữ, lớp quyền. Module mới theo [new-module](new-module.md). Giao diện theo [ui-and-design](ui-and-design.md).
6. Chạy `npm run typecheck`, `npm run lint`, `npm test`. Với giao diện: chạy luồng Maestro có khẳng định theo AC trên máy ảo. Ghi bằng chứng: AC, lệnh, kết quả mong đợi và thực tế, thiết bị, build, SHA. Kiểm tra thiếu được ghi là bị chặn, hoặc hoãn khi chính sách cho phép. Ảnh chụp khởi động không chứng minh AC. Ảnh và video lớn để trong `.agents/evidence/` (không commit) hoặc đính vào PR.
7. Review diff cuối theo [review-and-debug](review-and-debug.md). Dùng subagent `story-reviewer` hoặc một phiên riêng nếu có; nếu tự review thì ghi rõ là tự review. Sửa và chạy lại kiểm tra bị ảnh hưởng.
8. Cập nhật ghi chú backlog đúng sự thật. Một story một nhánh, một PR. Không force-push `main`.
9. Kiểm lại bằng chứng ở commit cuối, CI và khả năng merge. `run-story-next` báo PR sẵn sàng và chờ chủ dự án merge. `run-story-auto` theo [story runner](story-runner.md).

Dựng khung dự án: giữ nguyên `docs/`, `design/`, `spec/` và bộ agent khi tạo dự án Expo ở gốc repo. Nếu công cụ dựng từ chối thư mục không trống, dựng vào thư mục tạm rồi chép sang. Dùng một trình quản lý gói và một lockfile.
