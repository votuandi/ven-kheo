# Kiểm chứng và bàn giao

Mục tiêu: kiểm đủ mọi AC với chi phí thấp nhất. Kiểm trên máy dev trước, chỉ chạy trên emulator hoặc thiết bị những gì máy dev không kiểm được. Không quy tắc nào ở đây cho phép bỏ một AC, gọi một kiểm tra chưa chạy là đạt, hoặc bỏ review.

## Kiểm trên máy dev (luôn chạy)

- `npm run typecheck`, `npm run lint`, `npm test` (khi app đã có các script này).
- Hàm tính: test chạy trên vector qua helper chung (`spec/README.md`), cộng test cho mọi AC tính toán chưa có vector.
- Màn hình: component test với `@testing-library/react-native` cho trạng thái, nhập liệu, hiển thị kết quả, lãi/lỗ, chuỗi dịch.
- Chạy mọi kiểm tra qua `python3 scripts/agents/workflow.py run-check`: log đầy đủ ghi vào `.agents/evidence/logs/` (git bỏ qua), chỉ in lệnh, mã thoát và đường dẫn log; khi lỗi in thêm 30 dòng cuối. Danh sách kiểm tra bắt buộc lấy từ `workflow.py plan`.

## Kiểm trên emulator hoặc thiết bị

Chỉ cho những AC mà máy dev không kiểm được:

| Loại story | Cần chạy native |
| --- | --- |
| Module tính (US-03 đến US-07) | Một flow ngắn mỗi màn: mở màn, nhập ví dụ chính của AC, kiểm kết quả hiện ra |
| Vỏ app, lưu trữ, cài đặt (US-01, US-02, US-08, US-12) | Flow cho điều hướng, lưu rồi mở lại app, sao lưu/khôi phục |
| Bảng phí từ xa (US-10) | Flow mất mạng dùng bản đóng gói, flow tải bản mới |
| Chia sẻ ảnh (US-09), mua gói (US-11) | Flow tới bảng chia sẻ hoặc màn mua; giao dịch sandbox ghi rõ là cần thiết bị và tài khoản thử |

Bảng trên là mặc định đề xuất. AC của story quyết định cuối cùng.

## Maestro

- Mỗi flow phải có assertion cho AC. Flow chỉ mở app và chụp ảnh chỉ chứng minh app khởi động.
- Khởi động app bằng một subflow chung `tests/maestro/common/launch.yaml`, gọi qua `runFlow`. Không chép khối khởi động vào từng flow.
- Flow ngắn, mỗi flow một nhóm AC. Dùng `runFlow` để ghép bước dùng lại thay vì viết một flow dài trăm dòng.
- Flow chức năng chạy giao diện sáng, cỡ chữ mặc định. Một flow `appearance` riêng đi qua các màn để kiểm giao diện tối và chữ lớn.
- Giữ một tệp `tests/maestro/flows.json` ánh xạ flow với đường dẫn mã nguồn. Khi sửa, chỉ chạy flow bị ảnh hưởng; ở commit cuối chạy đủ flow mà story yêu cầu.
- Trong vòng sửa lỗi, dừng ở flow lỗi đầu tiên. Không chạy lại ma trận đã đạt khi không có thay đổi mới.
- `takeScreenshot` lưu ảnh ra đĩa, không cần mở. Chỉ mở ảnh khi log không đủ để chẩn đoán lỗi, khi so màn mới với mockup lần đầu (một chế độ), hoặc khi chủ dự án yêu cầu. Thu nhỏ ảnh xuống tối đa 480 px trước khi mở.
- Khi lỗi, đọc bước lỗi và vài id gần đó, không mở cả tệp view hierarchy.
- Không bật Maestro MCP cho việc thường ngày; chạy Maestro CLI qua `run-check` (thêm `--device`, `--build`, `--build-kind development`, `--runtime`, `--artifact`).
- Code trên WSL với emulator trên Windows: cần chuyển tiếp cả cổng ADB/Metro (`adb reverse`) lẫn cổng driver của Maestro. Gom việc kiểm tra và sửa môi trường vào một script (ví dụ `scripts/android_doctor.py --fix`) in một dòng kết quả, thay vì chẩn đoán lại ở mỗi session.

## Review và bàn giao

- Reviewer nhận: story, base/head, diff, lệnh đã chạy và đường dẫn bằng chứng. Không nhận cả lịch sử hội thoại.
- Phát hiện của reviewer ghi tệp/dòng, tình huống gây lỗi và ảnh hưởng. Sửa xong chỉ chạy lại kiểm tra bị ảnh hưởng, rồi chạy đủ ở commit cuối.
- Mô tả PR gồm: AC và cách kiểm từng AC, lệnh và kết quả, phần chưa kiểm cùng lý do, đường dẫn log. Không dán log hay diff.
