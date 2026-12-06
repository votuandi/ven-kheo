# Làm một story

Khi chạy qua runner, `story-worker` làm các bước 1–6 và 8, `story-reviewer` làm bước 7, phiên điều phối làm bước 9 ([orchestrator](orchestrator.md)). Khi được giao trực tiếp ngoài runner, một phiên làm cả chín bước.

1. Đọc `docs/backlog.md`, đúng một tệp `docs/stories/US-XX.md`, mockup cùng số và định nghĩa hoàn thành trong `docs/02-ke-hoach-phat-hanh.md`. Với story bị tách, nêu rõ AC nào thuộc lần này; story cha chưa xong cho đến khi mọi AC đạt.
2. Xem working tree, mã và test hiện có. Giữ nguyên thay đổi không liên quan. Chọn playbook theo lĩnh vực và ít skill nhất có thể.
3. Áp dụng [chính sách bằng chứng](evidence-contract.md): ánh xạ từng AC với một kiểm tra, nền tảng và cổng. Viết kế hoạch ngắn: hành vi, module bị ảnh hưởng, ánh xạ AC, phụ thuộc. Không cần chủ dự án duyệt các lựa chọn triển khai thông thường.
4. Chuẩn bị test từ AC. Với hàm tính: theo [calc-correctness](calc-correctness.md), viết ví dụ thất bại trước.
5. Triển khai thay đổi nhỏ nhất. Dùng lại `money`, sổ module, lớp lưu trữ, lớp quyền. Module mới theo [new-module](new-module.md). Giao diện theo [ui-and-design](ui-and-design.md).
6. Commit, rồi `workflow.py plan` để lấy đúng danh sách check chính sách yêu cầu (phần được hoãn đã gieo sẵn), điền `ac_ids` cho các check trong `map_ac_by_hand`, và chạy từng check bằng `workflow.py run-check`. Helper giữ log đầy đủ trong `.agents/evidence/logs/`, chỉ in một dòng, và in 30 dòng cuối khi thất bại. Với giao diện: `scripts/agents/android.py doctor --fix`, rồi `android.py build` và `android.py maestro` qua `run-check` với `--device`, `--build`, `--build-kind`, `--runtime`, `--artifact` (báo cáo JUnit), xem `docs/agents/verification.md`. Không chụp ảnh màn hình. Kiểm tra không chạy được ghi vào `pending`, không ghi hoãn bằng tay. Ảnh chụp khởi động không chứng minh AC. Cuối cùng `workflow.py evidence-patch` kiểm tra cục bộ trước khi checkpoint.
7. Review diff cuối theo [review-and-debug](review-and-debug.md) bằng subagent `story-reviewer`; từ vòng 2 reviewer chỉ xem phần sửa. Không có subagent thì tự review và ghi `kind: self`. Sửa rồi chỉ chạy lại các check bị ảnh hưởng.
8. Cập nhật ghi chú backlog đúng sự thật. Một story một nhánh, một PR. Không force-push `main`.
9. Kiểm lại bằng chứng ở commit cuối, CI và khả năng merge. `run-story-next` báo PR sẵn sàng và chờ chủ dự án merge. `run-story-auto` theo [story runner](story-runner.md).

Dựng khung dự án: giữ nguyên `docs/`, `design/`, `spec/` và bộ agent khi tạo dự án Expo ở gốc repo. Nếu công cụ dựng từ chối thư mục không trống, dựng vào thư mục tạm rồi chép sang. Dùng một trình quản lý gói và một lockfile.
