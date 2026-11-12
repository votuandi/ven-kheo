# Hướng dẫn cho agent

Repo này chứa kế hoạch, user story và thiết kế của **Vén Khéo**, một app di động (iOS và Android) gồm nhiều máy tính nhỏ cho người bán hàng online, quán nhỏ, thợ và người làm ca tại Việt Nam. Chưa có mã nguồn app. Việc của bạn là xây app theo các tài liệu ở đây.

## Đọc gì, khi nào

Chỉ đọc phần cần cho việc đang làm. Không đọc lại tệp chưa đổi trong cùng session.

**Luôn đọc khi làm một story**

1. `docs/planning/backlog.md`: thứ tự làm, phụ thuộc, mockup, trạng thái. Đây là nguồn duy nhất về thứ tự.
2. `docs/conventions.md`: quy ước chung cho mọi story.
3. `docs/stories/US-XX.md`: **chỉ story đang làm**. Không mở story khác trừ khi story này phụ thuộc trực tiếp và cần đối chiếu một AC cụ thể.
4. Vector của đúng module: `python3 spec/vectors.py US-03` (xem `spec/README.md`). Không đọc cả `spec/test-vectors.json`.

**Đọc khi làm giao diện**

- `design/README.md`, `design/tokens.json` và mockup HTML cùng số trong `design/mockups/`. Quy tắc dùng mockup và ảnh ở mục "Mockup và ảnh" bên dưới.

**Chỉ đọc khi cần**

- `docs/planning/01-ke-hoach-san-pham.md`: bối cảnh sản phẩm, gói bán, sự kiện đo lường. Phần kiến trúc đã tóm tắt ở mục "Stack và kiến trúc" bên dưới.
- `docs/planning/03-ke-hoach-phat-hanh-va-user-stories-sau-v1.0.md`: kế hoạch và điều kiện của các bản sau 1.0.
- `docs/agents/verification.md`: khi chạy kiểm tra, viết Maestro flow hoặc bàn giao cho reviewer.

**Không cần đọc**

- Repo `votuandi/luna-calendar`: stack đã ghi bên dưới. Chỉ mở `package.json` của repo đó khi cần đối chiếu phiên bản.
- `design/screenshots/`: chỉ mở theo mục "Mockup và ảnh".

## Phạm vi hiện tại

Chỉ làm **bản 1.0: US-01 đến US-12**, theo đúng thứ tự trong `backlog.md`. Không làm story của bản sau khi chưa được chủ dự án yêu cầu. Các bản sau có điều kiện kích hoạt dựa trên số liệu người dùng.

## Stack và kiến trúc

Theo kế hoạch (`01-ke-hoach-san-pham.md`, mục Kiến trúc), dùng lại stack và quy trình build của `votuandi/luna-calendar`. Không chọn công nghệ mới. Tại thời điểm 12/11/2026, stack đó là:

- Expo SDK 58 (`expo ~58.0.24`), React Native 0.88, React 19.3, TypeScript strict (`extends: expo/tsconfig.base`).
- Development build (`expo-dev-client`), không dựa vào Expo Go cho kiểm chứng native.
- Lưu trữ cục bộ: `expo-sqlite`. Ngôn ngữ: `expo-localization` cùng tệp dịch của app. Font: `expo-font` và `@expo-google-fonts/be-vietnam-pro`. Control native: `@expo/ui`.
- Kiểm tra: `tsc --noEmit`, `expo lint` (`eslint-config-expo`), Jest với `jest-expo` và `@testing-library/react-native`.
- Mua trong app: RevenueCat, mua một lần (US-11).
- Thêm thư viện bằng `npx expo install` để có phiên bản tương thích với SDK.

Kiến trúc: vỏ app và sổ module; mỗi module khai báo trường nhập, một hàm tính thuần, màn kết quả và kiểu bản ghi. Dữ liệu lưu trên máy, không đăng nhập. Bảng phí và hệ số nằm trong tệp JSON có số phiên bản, có bản đóng gói sẵn. Bản 1.0 không có backend.

**Khác với luna-calendar.** Luna cấm SDK phân tích và quảng cáo; quy tắc đó **không** áp dụng ở đây. Vén Khéo cần gửi sự kiện đo lường (chỉ mã module và loại thao tác) và tải tệp cấu hình từ hosting tĩnh. Hỏi chủ dự án trước khi chọn nhà cung cấp đo lường, quảng cáo hoặc hosting, và trước khi thêm thư viện có phí hoặc gửi dữ liệu ra khỏi máy.

## Câu hỏi còn mở và cách xử lý

Không câu hỏi nào dưới đây chặn việc triển khai. Chúng chặn phát hành.

- **Mức phí sàn thật** (US-10). Dùng bảng phí minh họa từ mockup và test vector, đánh dấu `"sample": true` trong tệp cấu hình. Bảng phí thật do chủ dự án cung cấp từ trang chính sách người bán của từng sàn. Không phát hành khi tệp cấu hình còn `sample`.
- **Mã sản phẩm mua trong app** (US-11). Để trong cấu hình với giá trị giữ chỗ. Không phát hành khi còn giá trị giữ chỗ.
- **Giá nâng cấp từ gói Người bán lên Trọn bộ** (US-11, AC 10). Hỏi khi bắt đầu US-11.
- **Nhà cung cấp đo lường và hosting cấu hình.** Cho tới khi được chốt, sự kiện đi qua một lớp giao diện duy nhất có bản ghi cục bộ hoặc bản không làm gì. Bảng phí tải từ một URL cấu hình được.

## Quy tắc bắt buộc

- **Hàm tính là hàm thuần**, tách khỏi giao diện, không đọc trạng thái toàn cục. Mỗi module một tệp hàm tính.
- **Viết test trước giao diện.** Mỗi hàm tính phải qua toàn bộ vector của module đó trong `spec/test-vectors.json` rồi mới làm màn hình.
- **Tiền là số nguyên đồng.** Không dùng số thực để lưu hoặc cộng trừ tiền. Hiển thị dạng `150.000 đ`. Quy tắc làm tròn của từng kết quả ghi trong test vector và AC.
- **Không viết cứng mức phí, hệ số, thuế suất trong mã.** Chúng nằm trong tệp cấu hình có số phiên bản (US-10), kèm một bản đóng gói sẵn để chạy khi mất mạng.
- **Chạy được khi mất mạng**, trừ mua gói và tải cấu hình mới.
- **Không gửi tên sản phẩm hay số tiền của người dùng đi đâu.** Sự kiện đo lường chỉ mang mã module và loại thao tác.
- **Thêm module không sửa vỏ app.** Module đăng ký vào sổ module (US-02).
- Vùng chạm tối thiểu 44 px. Lãi và lỗ phân biệt bằng dấu, chữ và màu, không chỉ bằng màu.
- Giao diện tiếng Việt; chuỗi hiển thị để trong tệp ngôn ngữ, không viết cứng trong component.

## Cách làm một story

1. Đọc `docs/stories/US-XX.md` và các AC của nó. AC là định nghĩa "xong".
2. Đọc mã nguồn HTML của mockup cùng số trong `design/mockups/`. Ảnh chụp chỉ mở theo mục "Mockup và ảnh".
3. Viết hàm tính, rồi test chạy thẳng trên vector của module qua helper chung (`spec/README.md`). Không chép số từ vector vào mã test.
4. Dựng màn hình theo mockup, dùng token trong `design/tokens.json`.
5. Kiểm từng AC theo `docs/agents/verification.md`. AC nào chưa đạt thì ghi rõ trong mô tả commit hoặc PR, không báo xong.
6. Một story một nhánh và một PR. Cập nhật cột trạng thái trong `backlog.md`.

**Sau khi US-03 xong**, trước khi làm module tiếp theo: tạo khuôn module (script hoặc skill `add-module`) sinh sẵn phần đăng ký sổ module, form, khối kết quả, bản ghi lưu, test vector và chuỗi dịch theo hợp đồng module đã chốt ở US-02 và US-03. Các module sau dùng khuôn này, chỉ điền trường nhập, công thức và chuỗi hiển thị. Thay đổi khuôn đi PR riêng.

## Mockup và ảnh

- Mã nguồn HTML là nguồn chính cho bố cục, chuỗi và giá trị style. Người dựng màn đọc tệp HTML của màn mình một lần. Màn 01 đến 12 dùng style nội tuyến, nên hãy đọc theo cấu trúc thẻ và đối chiếu giá trị với `design/tokens.json`.
- Ảnh trong `design/screenshots/` dùng font thay thế. Chỉ mở khi bố cục trong HTML khó hình dung, hoặc khi reviewer cần so nhanh một màn. Mỗi lần xem ảnh 780 × 1688 tốn khoảng 1.500 token.
- Không mở trình duyệt chỉ để xem font. Không chụp lại mockup.

## Khi tài liệu mâu thuẫn

Thứ tự ưu tiên: AC trong story, rồi `spec/test-vectors.json`, rồi mockup. Nếu AC và test vector khác nhau, dừng lại và hỏi chủ dự án. Mockup là hướng dẫn bố cục, không phải nguồn số liệu.

## Tiết kiệm token

Các quy tắc này không bỏ bớt AC, test hay review.

- Tìm kiếm bằng `rg`; tệp `.ignore` đã loại các tệp lớn sinh tự động.
- Lệnh có log dài (build, test, lint, Maestro) ghi log ra tệp, chỉ in lệnh, mã thoát, đường dẫn log và đoạn lỗi liên quan. Chi tiết ở `docs/agents/verification.md`.
- Bàn giao và mô tả PR ngắn: AC đã kiểm, lệnh đã chạy và kết quả, phần chưa kiểm, đường dẫn log. Không dán lại log hay toàn bộ diff.
- Reviewer nhận story, base/head, diff và đường dẫn bằng chứng, không nhận cả lịch sử hội thoại.
- Thay đổi hướng dẫn agent, skill hoặc script công cụ đi PR riêng, không trộn vào PR story.
- Khi thêm runner, skill hoặc playbook, không chép nguyên bộ công cụ của luna-calendar. Chỉ lấy phần cần cho app này và theo `docs/agents/verification.md`.

## Lưu ý về tài liệu

- Mockup là HTML tĩnh khổ 390 × 844, không có logic. Ảnh chụp dùng font thay thế vì máy dựng ảnh không tải được Be Vietnam Pro; mở tệp HTML khi có mạng để thấy đúng font.
- Số liệu pháp lý ở US-21, US-29 và US-30 là giả định minh họa, chưa đối chiếu văn bản hiện hành. Không phát hành các module đó khi chưa được xác minh.
- US-25 (Hụi) cần rà soát quy định pháp luật và chính sách store trước khi làm.
