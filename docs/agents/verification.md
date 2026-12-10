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

**Từ 2026-12-10: không chạy, không viết, không sửa luồng Maestro khi làm story.** Chủ dự án tự kiểm giao diện bằng tay. Hành vi màn hình kiểm bằng test thành phần (React Native Testing Library), cộng unit, typecheck, lint; `android-build` chỉ chạy khi mã native hoặc thư viện đổi. Check `android-maestro` thuộc cổng phát hành, được hoãn khi merge và ghi "chưa chạy theo yêu cầu chủ dự án", không bao giờ ghi là đạt. Phần dưới giữ lại cho lần chạy trước phát hành.

Chủ dự án tự kiểm giao diện bằng tay. Maestro chỉ chứng minh hành vi theo AC chạy đúng trên build native; **không chụp ảnh màn hình làm bằng chứng**, flow đạt là đủ.

Ba lệnh, mỗi lệnh in một dòng (`scripts/agents/android.py`):

| Lệnh | Việc |
| --- | --- |
| `android.py doctor --fix` | Kiểm emulator, app đã cài, Metro 8090, `adb reverse` 8090/8092; tự đặt reverse và khởi động Metro (không `CI=1`). Emulator hoặc relay adb chết thì in hướng dẫn. Chạy trước build và Maestro. |
| `android.py build` | Bỏ qua build khi fingerprint native (`@expo/fingerprint`) không đổi và app đã cài; JS nạp qua Metro. `--force` để build lại. |
| `android.py maestro` | Chọn flow theo diff so với `origin/main` qua `tests/maestro/flows.json`, luôn kèm `smoke`; chạy một lệnh `maestro test` cho mọi flow, flow bảng phí qua `fees-remote.sh`. Báo cáo JUnit ở `.agents/evidence/maestro/junit*.xml`. `--all` chạy bộ đầy đủ; truyền tên flow để chạy riêng. |

Chạy qua `run-check` để có bằng chứng, ví dụ:

```
python3 scripts/agents/workflow.py run-check android-build "python3 scripts/agents/android.py build" --device emulator-5554 --build <head> --build-kind development --artifact .agents/evidence/android-build.json
python3 scripts/agents/workflow.py run-check android-maestro "python3 scripts/agents/android.py maestro" --device emulator-5554 --build <head> --build-kind development --runtime --artifact .agents/evidence/maestro/junit.xml
```

- Mỗi flow phải có assertion cho AC. Không dùng `takeScreenshot` (test kiểm việc này).
- Khởi động app bằng subflow chung `tests/maestro/common/launch.yaml`, gọi qua `runFlow`.
- Flow ngắn, mỗi flow một nhóm AC. Flow mới phải có mục trong `flows.json` (test kiểm việc này).
- Story chỉ chạy flow bị ảnh hưởng cộng `smoke`. Bộ đầy đủ (`--all`) chạy trước phát hành, hoặc tự động khi diff đụng `package.json`, `app.config.ts`, `tests/maestro/common/`.
- Khi lỗi, đọc dòng tóm tắt (tên flow, bước lỗi). Chỉ mở log hay `debug/` khi dòng đó không đủ để chẩn đoán; không mở cả view hierarchy. Không chạy lại flow đã đạt khi không có thay đổi mới.
- Không bật Maestro MCP cho việc thường ngày.

## Review và bàn giao

- Reviewer nhận: story, base/head, diff, lệnh đã chạy và đường dẫn bằng chứng. Không nhận cả lịch sử hội thoại.
- Phát hiện của reviewer ghi tệp/dòng, tình huống gây lỗi và ảnh hưởng. Sửa xong chỉ chạy lại kiểm tra bị ảnh hưởng, rồi chạy đủ ở commit cuối.
- Mô tả PR gồm: AC và cách kiểm từng AC, lệnh và kết quả, phần chưa kiểm cùng lý do, đường dẫn log. Không dán log hay diff.
