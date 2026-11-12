# Hướng dẫn cho agent

Repo này chứa kế hoạch, user story và thiết kế của **Vén Khéo**, một app di động (iOS và Android) gồm nhiều máy tính nhỏ cho người bán hàng online, quán nhỏ, thợ và người làm ca tại Việt Nam. Chưa có mã nguồn app. Việc của bạn là xây app theo các tài liệu ở đây.

## Đọc theo thứ tự này

1. `docs/planning/backlog.md`: danh sách 31 story, thứ tự làm, mockup tương ứng.
2. `docs/planning/02-user-stories-v1.0.md`: story chi tiết của bản 1.0 (US-01 đến US-12). Phần "Quy ước chung" ở đầu áp dụng cho mọi story.
3. `design/README.md` và `design/tokens.json`: quy ước giao diện.
4. `spec/test-vectors.json`: ví dụ tính tay, dùng làm test đầu tiên của mỗi hàm tính.
5. `docs/planning/01-ke-hoach-san-pham.md`: bối cảnh sản phẩm, kiến trúc, gói bán.
6. `docs/planning/03-ke-hoach-phat-hanh-va-user-stories-sau-v1.0.md`: chỉ đọc khi làm US-13 trở đi.

## Phạm vi hiện tại

Chỉ làm **bản 1.0: US-01 đến US-12**, theo đúng thứ tự trong `backlog.md`. Không làm story của bản sau khi chưa được chủ dự án yêu cầu. Các bản sau có điều kiện kích hoạt dựa trên số liệu người dùng.

## Việc phải hỏi chủ dự án trước khi bắt đầu

- **Stack công nghệ.** Kế hoạch ghi "dùng lại stack và quy trình build của app lịch âm" (repo `votuandi/luna-calendar`). Tài liệu ở đây không ghi stack đó là gì. Hãy đọc repo đó nếu bạn có quyền, hoặc hỏi chủ dự án. Không tự chọn stack mới.
- **Mức phí sàn thật.** Mọi mức phí trong mockup và test vector là số minh họa. Bảng phí thật phải được chủ dự án cung cấp từ trang chính sách người bán của từng sàn (xem US-10).
- **Mã sản phẩm mua trong app** trên App Store và Google Play (US-11).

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

1. Đọc story và các AC của nó. AC là định nghĩa "xong".
2. Mở mockup HTML cùng số trong `design/mockups/` và ảnh trong `design/screenshots/`.
3. Viết hàm tính và test từ `spec/test-vectors.json`.
4. Dựng màn hình theo mockup, dùng token trong `design/tokens.json`.
5. Kiểm từng AC. AC nào chưa đạt thì ghi rõ trong mô tả commit hoặc PR, không báo xong.
6. Một story một nhánh và một PR. Cập nhật cột trạng thái trong `backlog.md`.

## Khi tài liệu mâu thuẫn

Thứ tự ưu tiên: AC trong story, rồi `spec/test-vectors.json`, rồi mockup. Nếu AC và test vector khác nhau, dừng lại và hỏi chủ dự án. Mockup là hướng dẫn bố cục, không phải nguồn số liệu.

## Lưu ý về tài liệu

- Mockup là HTML tĩnh khổ 390 × 844, không có logic. Ảnh chụp dùng font thay thế vì máy dựng ảnh không tải được Be Vietnam Pro; mở tệp HTML khi có mạng để thấy đúng font.
- Số liệu pháp lý ở US-21, US-29 và US-30 là giả định minh họa, chưa đối chiếu văn bản hiện hành. Không phát hành các module đó khi chưa được xác minh.
- US-25 (Hụi) cần rà soát quy định pháp luật và chính sách store trước khi làm.
