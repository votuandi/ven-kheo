# Quy tắc kỹ thuật

Áp dụng cho Codex và Claude Code. `AGENTS.md` là hợp đồng sản phẩm; tệp này quy định cách triển khai và kiểm chứng. Skill bên ngoài là tài liệu tham khảo, không phải quyền đổi yêu cầu.

## Thẩm quyền

- Theo yêu cầu hiện tại của chủ dự án, rồi `AGENTS.md`, rồi tệp này.
- AC quyết định hành vi. Mockup và `design/tokens.json` quyết định bố cục, màu, chữ, khoảng cách.
- Làm theo thứ tự backlog. Không thêm đăng nhập, backend, thuê bao, dùng thử, hay tính năng gợi ý từ app khác.
- Tự quyết các lựa chọn triển khai thông thường. Chỉ hỏi khi thiếu một quyết định sản phẩm hoặc vượt phạm vi được giao.

## Cấu trúc mã

```
src/app/                 route của Expo Router, chỉ chứa route
src/screens/             thân màn hình không dùng lại
src/components/          component dùng chung: thẻ kính, dòng nhập tiền, khối kết quả
src/modules/<ma>/        một module tính toán
  calc.ts                hàm tính thuần
  calc.test.ts           test từ spec/test-vectors.json và bất biến
  schema.ts              trường nhập, kiểu bản ghi lưu lại
  screen.tsx             màn tính
  index.ts               đăng ký vào sổ module
src/core/                money, sổ module, cấu hình phí, lưu trữ, quyền, đo lường
src/locales/vi.json      mọi chuỗi hiển thị
src/theme.ts             token từ design/tokens.json, màu theo vai trò, useTheme()
config/fees/             bản cấu hình phí đóng gói sẵn
tests/maestro/           luồng kiểm giao diện theo AC
```

- Route chỉ ghép màn hình. Component không chứa công thức; công thức nằm trong `calc.ts`.
- `src/core/money.ts` là nơi duy nhất định dạng, phân tích và làm tròn tiền.
- Module không import lẫn nhau. Chuyển dữ liệu giữa module (ví dụ Giá handmade sang Lãi sàn) qua tham số điều hướng có kiểu.
- SQLite là nguồn dữ liệu lưu duy nhất, có số phiên bản lược đồ và bước nâng cấp.
- Không thêm TanStack Query, Zustand, MMKV, FlashList, bộ UI kit hay lớp trạng thái khác chỉ vì một skill mặc định dùng. Danh sách của app đều ngắn.

## Chất lượng mã

- TypeScript strict, bật `noUncheckedIndexedAccess`. Không `any`, không `@ts-ignore` nếu không kèm lý do.
- Mỗi hàm tính: qua mọi vector của story, cộng ít nhất một test bất biến. Ví dụ: tính ngược rồi tính xuôi phải ra lãi không thấp hơn mục tiêu; tổng các phần chia bằng đúng tổng hóa đơn. Được phép dùng `fast-check` cho bất biến.
- Không viết test chỉ lặp lại cách cài đặt. Test giao diện kiểm hành vi người dùng thấy, theo skill `react-native-testing`.
- Lint phải chặn được: mã màu ngoài `src/theme.ts`, `TouchableOpacity`, chuỗi tiếng Việt viết cứng trong component, import chéo giữa các module.
- Kiểm API theo phiên bản SDK đang cài, không theo giả định "mới nhất" của skill. Dùng Context7 hoặc tài liệu Expo đúng phiên bản.

## Giao diện

Chi tiết: `playbooks/ui-and-design.md`. Ba điều luôn đúng:

- Mockup là HTML vẽ tay, không phải bản thiết kế native. Giữ bố cục, thứ bậc và màu; phần khung (thanh tab, tiêu đề, tấm trượt, công tắc, thanh phân đoạn) dùng control của hệ điều hành.
- Mỗi nền tảng theo cách của nó. Không bắt Android bắt chước iOS.
- Giọng văn theo `design/voice.md`.

## Tiết kiệm ngữ cảnh

- Một story, một phiên. Xong hoặc dừng thì lưu tiến độ (PR, ghi chú backlog) rồi mở phiên mới, không kéo dài phiên cũ.
- Đọc đúng tệp cần: một story, một mockup, một nhóm test vector. Tìm bằng `rg` trước khi mở tệp lớn.
- Chỉ nạp `SKILL.md` liên quan; chỉ mở tệp tham chiếu của skill khi bước đang làm cần.
- MCP tắt mặc định, trừ Context7. Mỗi server bật thêm làm mọi phiên tốn ngữ cảnh; bật khi làm đúng việc cần, xong thì tắt.
- Chạy test theo đường dẫn (`npm test -- src/modules/lai-san`) khi đang sửa một module; chạy toàn bộ trước khi mở PR. Cắt bớt đầu ra dài.
- Giao review cho subagent `story-reviewer` (có ở Claude Code và Codex) hoặc một phiên riêng để diff không chiếm ngữ cảnh của phiên viết mã.
- Báo cáo ngắn: lệnh đã chạy, kết quả, phần còn thiếu. Không dán lại nội dung tệp.

## Kiểm chứng và bàn giao

- Theo `playbooks/story-delivery.md` khi làm story, `playbooks/review-and-debug.md` khi review hoặc gỡ lỗi.
- Báo đúng lệnh, kết quả, nền tảng và loại build. Ảnh chụp không chứng minh hiệu năng. Máy ảo không thay cho thiết bị thật trong định nghĩa hoàn thành.
- Hai cổng tách biệt theo `playbooks/evidence-contract.md`: merge phát triển và kiểm chứng phát hành. Không bao giờ hoãn một kiểm tra đã thất bại.
- Chỉ tick checkbox backlog khi đủ định nghĩa hoàn thành. Tiến độ dở ghi thành ghi chú dưới task.
- Một người viết trên một nhánh. Phát hiện review phải có tệp, dòng, tình huống kích hoạt và ảnh hưởng.
- Không commit token, tệp ký, dữ liệu người dùng. Không chạy script tải về qua pipe vào shell.

## Nền tảng

Mặc định `flatform=android`. Kiểm tra trên máy chủ (typecheck, lint, unit), CI và review luôn bắt buộc. Kiểm tra của nền tảng chưa chọn được hoãn có ghi lý do, cách làm, điều kiện hoàn tất và hạn `before_release`. Thiếu Mac cho phép hoãn iOS, không cho phép ghi là đạt. Phát hành vẫn cần đủ AC trên cả hai nền tảng.

## Dữ liệu chưa xác minh

- Mức phí sàn trong mockup và test vector là số minh họa. Bảng phí thật do chủ dự án cung cấp.
- Tham số pháp lý ở US-21, US-29, US-30 chưa đối chiếu văn bản hiện hành. Không phát hành các module đó khi chưa được xác minh.
- US-25 cần rà soát quy định và chính sách store trước khi làm.
