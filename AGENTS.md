# Hướng dẫn cho agent

**Vén Khéo** là app di động (iOS và Android) gồm nhiều máy tính nhỏ cho người bán hàng online, quán nhỏ, thợ và người làm ca tại Việt Nam. Kế hoạch, user story và mockup đã chốt. Việc của bạn là triển khai đúng thứ tự trong backlog. Bản 1.0 (US-01 đến US-12) và Bản 1.1 (US-13, US-14) đã merge, còn chờ kiểm chứng phát hành. Phạm vi hiện tại là **Bản 2.0** (US-15 đến US-17), theo `release_scope` trong `config/agents/workflow.json`; không làm story của bản sau khi chủ dự án chưa yêu cầu.

Tệp này được nạp vào mọi phiên, nên chỉ chứa những gì luôn cần. Chi tiết nằm ở các tệp được trỏ tới; chỉ mở khi việc đang làm cần đến.

## Đọc gì, khi nào

| Khi | Đọc |
| --- | --- |
| Bắt đầu một việc | `docs/backlog.md`, rồi đúng một tệp `docs/stories/US-XX.md` |
| Trước khi viết mã | `docs/agents/rules.md` |
| Làm giao diện | `design/mockups/NN-*.html` của đúng màn đó, `design/tokens.json`, `design/voice.md` |
| Viết hàm tính | `python3 spec/vectors.py US-XX` (không mở cả `spec/test-vectors.json`), `spec/README.md` cho helper test |
| Chạy kiểm tra, viết luồng Maestro | `docs/agents/verification.md` |
| Cần bối cảnh sản phẩm hoặc gói bán | `docs/01-ke-hoach-san-pham.md` |
| Làm story sau bản 1.0 | `docs/02-ke-hoach-phat-hanh.md` |

Không đọc cả thư mục `docs/stories/`, `design/mockups/` hay `.agents/skills/`.

## Công nghệ đã chốt

Cùng stack với app lịch âm (`votuandi/luna-calendar`):

- Expo SDK 58, React Native 0.88, React 19.3, TypeScript strict (`extends: expo/tsconfig.base`), Expo Router. Node theo `.nvmrc`, npm.
- Development build (`expo-dev-client`); không dùng Expo Go làm bằng chứng native. Control native: `@expo/ui`.
- Kiểm thử: `tsc --noEmit`, `expo lint` (`eslint-config-expo`), Jest với `jest-expo`, React Native Testing Library.
- Lưu trữ: SQLite trên máy (`expo-sqlite`). Không backend, không đăng nhập. Ngôn ngữ: `expo-localization` và tệp dịch của app.
- Mua trong app: RevenueCat (chủ dự án đã xác nhận), các sản phẩm không tiêu hao (gói Người bán, gói Trọn bộ).
- Giao diện: bản 1.0 chỉ có giao diện sáng. Giao diện tối là US-32, làm sau; theme phải sẵn sàng cho nó từ Sprint 0.
- Font: Be Vietnam Pro qua `expo-font` và `@expo-google-fonts/be-vietnam-pro`.

**Khác với luna-calendar:** Luna cấm SDK phân tích và quảng cáo; quy tắc đó không áp dụng ở đây. Vén Khéo gửi sự kiện đo lường (chỉ mã module và loại thao tác), có quảng cáo ở bản miễn phí, và tải tệp cấu hình từ hosting tĩnh. Nhà cung cấp cho ba việc này chưa chốt; hỏi chủ dự án trước khi chọn.

## Câu hỏi mở không chặn triển khai

Chúng chặn phát hành. Danh sách đầy đủ ở cuối `docs/backlog.md`.

- **Mức phí sàn thật** (US-10): dùng bảng phí minh họa từ mockup và test vector, đánh dấu `"sample": true` trong tệp cấu hình. Không phát hành khi còn `sample`.
- **Mã sản phẩm mua trong app** (US-11): giá trị giữ chỗ trong cấu hình. Không phát hành khi còn giá trị giữ chỗ.
- **Nhà cung cấp đo lường, quảng cáo, hosting cấu hình**: đi qua một lớp giao diện duy nhất, bản hiện tại ghi cục bộ hoặc không làm gì; URL cấu hình đặt được. Không cài SDK của bên nào khi chưa chốt.
- **Giá nâng cấp Người bán lên Trọn bộ** (US-11, AC 10): hỏi khi bắt đầu US-11.
- Số liệu pháp lý ở US-21, US-29, US-30 là giả định minh họa; US-25 (Hụi) cần rà soát pháp luật và chính sách store trước khi làm.

Thêm thư viện bằng `npx expo install`. Không đổi stack, không thêm thư viện trạng thái hay bộ UI kit khi chưa có lý do ghi trong PR.

## Môi trường

- Code trên Windows WSL. Mặc định phát triển và kiểm trên máy ảo Android.
- iOS build trên Mac sau; phần kiểm iOS chưa chạy được ghi thành nợ, không ghi là đã đạt (`docs/agents/ios-regression.md`).
- Apple ID miễn phí không cho dùng In-App Purchase. Đặt entitlement này sau một biến cấu hình trong `app.config.ts`.

## Quy tắc không được phá

1. **Hàm tính là hàm thuần**, mỗi module một tệp `calc.ts`, không đọc trạng thái toàn cục, giờ máy hay cấu hình. Mọi tham số đi qua đối số.
2. **Test trước giao diện.** Hàm tính phải qua toàn bộ vector của story trong `spec/test-vectors.json` trước khi dựng màn hình.
3. **Tiền là số nguyên đồng.** Không cộng trừ tiền bằng số thực. Hiển thị dạng `150.000 đ`. Quy tắc làm tròn theo AC và test vector.
4. **Không viết cứng mức phí, hệ số, thuế suất.** Chúng nằm trong tệp cấu hình có số phiên bản (US-10), kèm một bản đóng gói sẵn.
5. **Chạy được khi mất mạng**, trừ mua gói và tải cấu hình mới.
6. **Không gửi tên sản phẩm hay số tiền của người dùng đi đâu.** Sự kiện đo lường chỉ mang mã module và loại thao tác.
7. **Thêm module không sửa vỏ app.** Module đăng ký vào sổ module (US-02).
8. **Mọi màu, cỡ chữ, khoảng cách đi qua theme.** Không viết mã màu trong màn hình. Chuỗi hiển thị nằm trong tệp ngôn ngữ.
9. **Một lớp quyền duy nhất** quyết định tính năng trả phí; màn hình không tự kiểm gói.

## Skill

Skill gốc ở `.agents/skills/`: Codex đọc trực tiếp, Claude Code thấy qua adapter trong `.claude/skills/`. Subagent review `story-reviewer` có ở cả hai (`.claude/agents/`, `.codex/agents/`). Chỉ nạp skill liên quan.

| Việc | Skill của dự án | Skill bên ngoài đi kèm |
| --- | --- | --- |
| Làm một story | `venkheo-story-delivery` | Skill theo lĩnh vực bên dưới |
| Hàm tính, làm tròn, test vector | `venkheo-calc-correctness` | `react-native-testing` |
| Thêm một module mới | `venkheo-new-module` | `expo-project-structure` |
| Màn hình, điều hướng, thiết kế | `venkheo-ui-review` | `expo-overview`, rồi `expo-router`, `expo-ui`, `expo-native-ui`, `expo-design-system`; `appllama-app-design-skill` để soát |
| Mua gói, quyền, quảng cáo | `venkheo-purchase-validation` | Các skill `revenuecat-*` |
| Review hoặc gỡ lỗi | `venkheo-review-and-debug` | `react-native-best-practices` khi có số đo |
| Chuyển động | | `expo-animation` |
| Build, gửi store | | `expo-dev-client`, `eas-app-stores` |

Ba skill điều phối chỉ chạy khi chủ dự án gọi rõ: `/setup-repo`, `/run-story-next`, `/run-story-auto` (Codex dùng `$`). Một yêu cầu viết mã thông thường không cấp quyền tự merge hay chạy hết backlog. Hai runner chạy phiên hiện tại như phiên điều phối và giao mỗi task cho subagent `story-worker` (`docs/agents/playbooks/orchestrator.md`). Cách dùng và cách bật MCP: `docs/agents/README.md`.

## Cách làm một story

1. Xác định đúng checkbox trong `docs/backlog.md`; đọc story, AC, mockup và phụ thuộc.
2. Xem mã và test hiện có.
3. Lập kế hoạch ngắn: ánh xạ từng AC với một kiểm chứng.
4. Viết test từ AC và test vector trước; với hàm tính, viết ví dụ thất bại trước.
5. Triển khai. Giao diện theo `docs/agents/playbooks/ui-and-design.md`.
6. Chạy kiểm tra qua `python3 scripts/agents/workflow.py run-check` (log nằm trên đĩa, chỉ một dòng vào ngữ cảnh); ghi kết quả thật và phần chưa kiểm trên thiết bị.
7. Review diff; sửa phát hiện có căn cứ và chạy lại kiểm tra bị ảnh hưởng.
8. Cập nhật ghi chú trong backlog, commit dạng `US-05: tính lãi sau khuyến mãi`, mở PR.
9. Kiểm CI và bằng chứng ở commit cuối.

Định nghĩa hoàn thành nằm trong `docs/02-ke-hoach-phat-hanh.md`. AC nào chưa đạt thì ghi rõ, không báo xong.

**Sau khi US-03 xong**, trước module tiếp theo: tạo khuôn module (skill `venkheo-new-module`) sinh sẵn phần đăng ký sổ module, form, khối kết quả, bản ghi lưu, test vector và chuỗi dịch theo hợp đồng đã chốt ở US-02 và US-03. Thay đổi khuôn đi PR riêng.

Thay đổi hướng dẫn agent, skill hoặc script công cụ đi PR riêng, không trộn vào PR story. Tìm kiếm bằng `rg`; `.ignore` đã loại lockfile và ảnh chụp.

## Khi tài liệu mâu thuẫn

Thứ tự ưu tiên: AC trong story, rồi `spec/test-vectors.json`, rồi mockup. Nếu AC và test vector khác nhau, dừng lại và hỏi chủ dự án. Mockup quyết định bố cục và thứ bậc nội dung, không phải nguồn số liệu.

## Hỏi chủ dự án trước khi

Thêm thư viện có phí hoặc gửi dữ liệu ra ngoài; đổi stack; đổi giá hoặc ranh giới miễn phí và trả phí; bỏ qua một AC; dùng mức phí sàn, thuế suất hay hệ số pháp lý chưa được chủ dự án cung cấp (số trong mockup và test vector là số minh họa).
