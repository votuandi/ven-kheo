# Giao diện và thiết kế

Mục tiêu: màn hình trông như app native được làm kỹ, đúng thương hiệu Vén Khéo, không mang dấu hiệu "AI làm".

## 1. Đọc gì

Mockup HTML của đúng màn (`design/mockups/NN-*.html`), `design/tokens.json`, `design/voice.md`. Mockup quyết định bố cục, thứ bậc nội dung, màu và chữ. Mockup không quyết định cách dựng khung native.

## 2. Chuyển mockup thành native

Mockup được vẽ bằng HTML nên tự vẽ cả những phần mà hệ điều hành đã có sẵn. Khi dựng thật, thay như sau:

| Trong mockup | Dựng bằng | Lý do |
| --- | --- | --- |
| Thanh điều hướng viên kính nổi (màn 02, 08, 12) | `NativeTabs` của Expo Router | Hệ thống tự cho vật liệu kính trên iOS mới và kiểu Material trên Android. Không tự vẽ thanh tab |
| Tiêu đề và nút quay lại | Header của Stack | Giữ vuốt để quay lại, tiêu đề lớn, cuộn lên đầu |
| Tấm trượt và màn phủ (04, 09, 11) | `presentation: 'formSheet'` hoặc modal của router | Có tay nắm, vuốt xuống để đóng |
| Thanh phân đoạn (chọn sàn, kiểu khuyến mãi) | Control phân đoạn native qua `@expo/ui` | Tra `expo-ui` trước khi tự dựng |
| Công tắc, bộ chọn, menu | Control native qua `@expo/ui` | |
| Thẻ kính | iOS mới: `expo-glass-effect`. iOS cũ: `expo-blur`. Android: nền đặc từ theme | Làm mờ nền trên Android tốn hiệu năng; kiểm phiên bản trước khi dùng kính |
| Biểu tượng nét vẽ SVG | SF Symbols trên iOS, Material trên Android | Một họ biểu tượng cho mỗi nền tảng |
| Khối kết quả xanh dính đáy | Component riêng của dự án | Đây là dấu ấn thương hiệu, giữ nguyên |

Font Be Vietnam Pro là font thương hiệu, giữ nguyên, nhưng phải tôn trọng cỡ chữ hệ thống của người dùng.

## 3. Dấu hiệu "AI làm" phải tránh

Soát theo danh sách đầy đủ trong `.agents/skills/expo-design-system/references/native-slop.md`. Những lỗi dễ gặp nhất với app này:

- Mỗi dòng một thẻ, thẻ lồng thẻ. Gom các dòng liên quan vào một thẻ, ngăn bằng đường mảnh.
- Viền xám 1 px quanh mọi khối. Dùng khoảng cách và độ tương phản bề mặt.
- Bóng đổ nặng. Tối đa hai mức nổi, lấy từ theme.
- Cùng một khoảng cách 16 ở mọi nơi. Khoảng cách dòng nhỏ hơn khoảng cách nhóm, nhỏ hơn khoảng cách mục.
- Mọi thứ đều co lại khi chạm, mọi danh sách đều trượt vào từng dòng. Dòng thì đổi nền khi chạm; chuyển động vào màn chỉ dành cho khoảnh khắc hiếm.
- Emoji làm biểu tượng. Gradient trang trí. Hộp thoại tự vẽ ở giữa màn.
- Bàn phím che ô đang nhập hoặc che khối kết quả. Đây là app nhập số; kiểm kỹ từng màn tính.
- Vòng xoay toàn màn hình. Phép tính chạy tức thì, không cần trạng thái chờ.

## 4. Trạng thái phải có

Mỗi màn tính có đủ: chưa nhập gì (hướng dẫn nhập, không hiện số 0 vô nghĩa), đang nhập dở, kết quả lãi, kết quả lỗ, lỗi nhập. Màn danh sách có trạng thái trống kèm một hành động.

## 5. Kiểm tra

- Chữ dài, số tiền chín chữ số, cỡ chữ hệ thống lớn nhất, màn hình hẹp.
- Vùng chạm tối thiểu 44 px. Lãi và lỗ phân biệt bằng dấu, chữ và màu.
- Bàn phím số, nút Xong, chuyển ô, nút Back của Android.
- Giao diện sáng. Bản 1.0 khóa giao diện sáng (`userInterfaceStyle: "light"`). Giao diện tối là US-32: mọi màu vẫn lấy qua `useTheme()` theo tên vai trò, không đặt tên theo giá trị (`primary`, không `blue`), để US-32 chỉ thêm một bảng màu.
- Chạy luồng thật trên máy ảo bằng Maestro CLI theo `docs/agents/verification.md` (subflow khởi động chung, `flows.json`, chỉ chạy luồng bị ảnh hưởng khi sửa). So ảnh chụp với mockup về bố cục và thứ bậc, không so từng pixel phần khung native.
- Dùng danh sách "Definition of done, per screen" của `appllama-app-design-skill` làm lượt soát cuối. Skill đó không cho phép thiết kế lại màn đã duyệt.

## 6. Giới hạn

Sửa lỗi AC, trợ năng và chức năng trước, rồi mới đến lệch hình ảnh. Ghi phần trau chuốt chưa làm vào PR. Không nghiên cứu đối thủ vô hạn, không lặp vô hạn để đạt hoàn hảo sau khi các kiểm tra đã đạt.
