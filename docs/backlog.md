# Backlog

Thứ tự trong tệp này là thứ tự làm. Đánh dấu `[x]` khi task đạt đủ định nghĩa hoàn thành (xem `02-ke-hoach-phat-hanh.md`). Ghi chú ngắn ngay dưới task nếu có phần dang dở, quyết định mới, hoặc AC cần chủ dự án xem.

Runner xác định task theo tiêu đề dòng checkbox, nên không sửa tiêu đề khi thêm ghi chú. Tiến độ merge và danh sách kiểm chứng phát hành nằm trong sổ `tasks` của `.automation/state.json` trên nhánh `automation/venkheo-state`.

## Bản 1.0 (49 điểm), đã merge, chờ kiểm chứng phát hành

### Sprint 0 · Nền dự án
- [ ] Dựng dự án Expo + TypeScript theo stack đã chốt, chạy được trên máy ảo Android, có typecheck, lint, test và CI
- [ ] Theme từ `design/tokens.json` và component nền: thẻ kính, dòng nhập tiền, khối kết quả, nút, nhãn nhóm
  - Màu đặt tên theo vai trò (`background`, `text`, `positive`…), màn hình lấy qua `useTheme()`. Bản 1.0 chỉ có bảng sáng, nhưng cấu trúc phải để US-32 thêm bảng tối mà không sửa màn nào.
- [ ] Khung i18n tiếng Việt và `src/core/money.ts`: định dạng, phân tích, làm tròn tiền đồng
- [ ] Bộ chạy test vector dùng chung và luật lint của dự án (màu ngoài theme, chuỗi viết cứng, import chéo module)

### Sprint 1 · Vỏ app và module đầu tiên
- [ ] [US-02](stories/US-02.md) Trang chủ và Khám phá module (3)
- [ ] [US-03](stories/US-03.md) phần 1: hàm tính lãi sàn và kiểm thử AC 1, 2, 4, 9
- [ ] [US-03](stories/US-03.md) phần 2: màn hình Lãi sàn (8)
  - Ghi chú: màn tính, chọn sàn, sửa mức phí, trạng thái lỗ, `calc_completed` đã làm; bảng phí đóng gói còn `sample: true` (Shopee, Lazada là số minh họa tự đặt). Nút Lưu, Chia sẻ, Tính ngược và liên kết Bảng phí chờ US-08, US-09, US-04, US-10. Kiểm iOS và thiết bị thật còn hoãn.
- [ ] [US-10](stories/US-10.md) Bảng phí cập nhật từ xa (5)
  - Ghi chú: tải bản mới ở nền tối đa một lần mỗi 24 giờ, từ chối tệp sai lược đồ hoặc phiên bản thấp hơn (`fee_config_rejected`), lưu bảng phí bằng SQLite, màn Bảng phí có kéo để làm mới và "Thay đổi gần đây", dải báo Trang chủ mở Bảng phí, thẻ phí hiện mức của sàn khi người dùng đã sửa. URL cấu hình đặt bằng `EXPO_PUBLIC_FEE_CONFIG_URL` (hosting chưa chốt; để trống thì chỉ dùng bản đóng gói). Bảng phí vẫn `sample: true`. Chưa làm bộ chọn ngành hàng và nhãn phí "Tùy chọn" của mockup (không có AC). Mức người dùng sửa chỉ sống trong phép tính đang mở cho tới US-08. Kiểm iOS và thiết bị thật còn hoãn.
- [ ] [US-08](stories/US-08.md) Lưu và xem lại bản ghi (5)
  - Ghi chú: bản ghi lưu trong SQLite (lược đồ phiên bản 2, bảng `records`), giữ số đã nhập, mã sàn, mức phí người dùng sửa (xong phần chờ của US-10 AC 7), phiên bản bảng phí và lúc sửa cuối. Nút Lưu ở Lãi sàn mở tấm đặt tên, bản đang sửa thì hỏi lưu đè hay lưu bản mới; mở lại thì tính lại bằng bảng phí hiện hành và báo chênh lệch lãi khi phí đã đổi. Tab Đã lưu có tìm không dấu, bộ lọc module, nhóm theo module, giữ dòng để đổi tên/nhân bản/xóa, Hoàn tác 5 giây, trạng thái trống. `record_saved` chỉ mang mã module. Dải "còn bao nhiêu chỗ lưu miễn phí" của mockup thuộc US-11. Lãi sàn không có ô tên sản phẩm nên tên mặc định để trống. Kiểm iOS và thiết bị thật còn hoãn.

### Sprint 2 · Ba module còn lại
- [ ] [US-04](stories/US-04.md) Lãi sàn: tính ngược giá bán (3)
  - Ghi chú: hàm tính ngược, tấm tính ngược, nút "Dùng giá này" đã làm (AC 1–7). Phí phần trăm tính trên giá sau voucher hoặc có mức trần được ước lượng như tính trên giá bán (đúng công thức story), nên giá gợi ý có thể cao hơn mức tối thiểu; lãi hiện ra tính bằng hàm tính xuôi nên khớp màn Lãi sàn. Kiểm iOS và thiết bị thật còn hoãn.
- [ ] [US-05](stories/US-05.md) Khuyến mãi (3)
  - Ghi chú: hàm tính, màn Khuyến mãi ba kiểu (giảm %, giảm tiền, mua X tặng Y), khối so sánh, thanh giảm tối đa, hệ số đơn, trạng thái lỗ, lưu phương án (AC 1–7). Lãi sàn có nút "Thử khuyến mãi với giá này" chuyển giá và chi phí qua tham số điều hướng (`src/core/handoff.ts`, vỏ app chuyển tham số còn lại cho màn tính); chỉ phí phần trăm đổi theo giá bán giữ thành tỷ lệ; phí đã chạm trần, voucher và phần voucher trừ khỏi cơ sở phí gộp vào phí cố định, nên chưa giảm thì lãi bằng đúng lãi Lãi sàn. Hệ số đơn làm tròn lên hai chữ số. Nút Chia sẻ của mockup chờ US-09. Kiểm iOS và thiết bị thật còn hoãn.
- [ ] [US-06](stories/US-06.md) Quảng cáo (2)
  - Ghi chú: hàm tính, màn Quảng cáo (ROAS hòa vốn, chi tối đa, ROAS mục tiêu, kiểm chiến dịch đang chạy), báo lỗ trước quảng cáo và mục tiêu không đạt được, lưu bản ghi (AC 1–8). Lãi sàn có nút "Tính quảng cáo với giá này" chuyển giá bán và lãi trước quảng cáo (lãi Lãi sàn khi chưa trừ quảng cáo mỗi đơn) qua tham số điều hướng. ROAS làm tròn gần nhất hai chữ số; chi thực tế làm tròn đến 1 đ; lãi mỗi ngày ước tính làm tròn gần nhất đến 1.000 đ. Trạng thái so trên lãi sau quảng cáo chưa làm tròn ROAS. Nút Chia sẻ của mockup chờ US-09. Kiểm iOS và thiết bị thật còn hoãn.
- [ ] [US-07](stories/US-07.md) Giá handmade (3)
  - Ghi chú: hàm tính (chi phí dòng vật tư, công, chi phí chung, giá sỉ và giá lẻ làm tròn gần nhất 1.000 đ, lãi và biên lãi trên giá bán), màn Giá handmade với tấm thêm/sửa/xóa vật tư, đơn vị g, kg, ml, l, cái, m (chỉ quy đổi g–kg, ml–l; đơn vị lượng dùng chỉ cho cùng loại với gói), lưu bản ghi (AC 1–9). Kho vật tư, giá công, chi phí chung và hệ số nhớ trong cài đặt trên máy (`src/core/preferences.ts`, một khóa JSON trong bảng `settings` của SQLite). Sửa giá một vật tư trong kho thì hỏi ngay trong tấm nhập có cập nhật các sản phẩm đã lưu đang dùng giá cũ không; không có tấm quản lý kho riêng (không có AC). Mặc định 10%, ×1,5, ×2 là điểm xuất phát người dùng sửa được, không phải tham số cấu hình. "Tính lãi khi bán trên sàn" mở Lãi sàn với giá vốn và giá lẻ qua tham số điều hướng. Mockup ghi "1 bộ" cho bấc và nhãn; story không có đơn vị bộ nên dùng "cái". Hệ số sỉ, lẻ là ô nhập riêng (mockup chỉ hiện trên ô giá). Kiểm iOS và thiết bị thật còn hoãn.

### Sprint 3 · Chia sẻ, chọn nghề, kiếm tiền
- [ ] [US-09](stories/US-09.md) Chia sẻ kết quả thành ảnh (3)
  - Ghi chú: màn Chia sẻ kết quả (`/share`) với khung ảnh dùng chung (`src/components/share-card.tsx`, chụp PNG 1080 × 1350 bằng `react-native-view-shot`), công tắc Ẩn giá vốn (gộp giá vốn và đóng gói thành "Chi phí khác", tổng không đổi), Bỏ logo khóa và mở `/purchase` (chỗ giữ cho US-11), Chia sẻ qua `expo-sharing`, Lưu ảnh qua `expo-media-library` chỉ xin quyền ghi (Android 10 trở lên không cần hỏi), bị từ chối thì hướng dẫn và nút Mở Cài đặt, sự kiện `result_shared` (AC 1–8). Nút Chia sẻ ở Lãi sàn, Khuyến mãi, Quảng cáo theo mockup và ở Giá handmade theo AC 1 (mockup 07 không vẽ nút này; ảnh có giá sỉ, giá lẻ, lãi và giá vốn tách thành vật tư, công làm, chi phí chung; ẩn giá vốn gộp ba khoản thành "Chi phí khác"). Ẩn giá vốn ở Lãi sàn vẫn giữ biên lãi và từng khoản chi phí như mockup 09, nên người xem vẫn suy ra được giá vốn. AC 6 nhánh từ chối quyền chỉ kiểm bằng test component và unit (giả `expo-media-library`), chưa kiểm trên máy: máy ảo Android 16 không hỏi quyền khi chỉ ghi ảnh; cần thiết bị Android 9 trở xuống hoặc iOS. Từ vòng sửa 1, android-maestro không chạy theo yêu cầu của chủ dự án (chủ dự án tự kiểm giao diện bằng tay); nút Chia sẻ của Giá handmade được kiểm bằng test component. Bộ Maestro đầy đủ đã đạt ở commit 809da55, trước vòng sửa. Ảnh Lãi sàn gộp các khoản phí sàn thành một dòng "Phí sàn" như mockup 09. Lớp quyền `src/core/entitlements.ts` chạy như bản miễn phí đến US-11. Kiểm iOS và thiết bị thật còn hoãn.
- [ ] [US-01](stories/US-01.md) Chọn nghề lần đầu (3)
  - Ghi chú: màn Chọn nghề (`/onboarding`, `src/screens/onboarding`) với 5 nhóm nghề, chọn nhiều, nghề chưa có module đang có gắn "Sắp có" (tính từ sổ module), chọn nghề "Sắp có" gửi `onboarding_interest` kèm mã nghề (một lần mỗi nghề trong phiên) và hiện "Sẽ báo bạn khi có" (AC 1–7). Lựa chọn lưu trong bảng `settings` của SQLite dưới khóa `trades` qua `src/core/trades.ts`; vỏ app chờ nạp cài đặt rồi dùng `Stack.Protected` để chỉ mở màn Chọn nghề khi chưa có lựa chọn, lưu xong router tự vào Trang chủ (`src/screens/root/app-stack.tsx`). Nút chính khi chưa chọn hiện "Bắt đầu" và bị vô hiệu; số trong "Bắt đầu với N nghề" đếm mọi nghề đã chọn, kể cả "Sắp có". Logo hình trong mockup chưa dựng, đầu màn chỉ có chữ "Vén Khéo". Kiểm bằng test unit, test component và test router; android-maestro không chạy (chủ dự án tự kiểm giao diện). Kiểm iOS và thiết bị thật còn hoãn.
- [ ] [US-11](stories/US-11.md) phần 1: lớp quyền và giới hạn bản miễn phí
  - Ghi chú: lớp quyền `src/core/entitlements.ts` đọc cấu hình đóng gói `src/core/purchase-config.ts` (giới hạn 3 bản ghi mỗi module, module của gói Người bán, mã sản phẩm giữ chỗ `placeholder: true`) và lưu đệm gói đã mua trong bảng `settings` của SQLite, dùng được khi mất mạng (AC 5). Mọi gói mở bỏ logo, tắt quảng cáo, sao lưu (AC 6 ở lớp quyền; chỗ đặt quảng cáo là phần 2). Lưu bản mới ở bốn module và Nhân bản ở Đã lưu đi qua `useSaveGate`: đầy chỗ thì mở `/purchase` kèm nguồn và module, màn tính giữ nguyên số (AC 1); màn Mua gói đóng mà đã có gói thì thao tác dở (lưu bản ghi, bật Bỏ logo) được hoàn tất (AC 2, `src/core/paywall.ts`); hủy hoặc lỗi thì báo một câu (AC 3). Màn Mua gói theo mockup 11 (chưa hiện giá, giá lấy từ store ở phần 2), sự kiện `paywall_shown` kèm nguồn (một phần AC 11). Đã lưu hiện "n/3 bản miễn phí" và dải nhắc module đầy. Cửa hàng là giao diện `PurchaseClient` (`src/core/purchases.ts`), bản hiện tại trả "chưa kết nối được cửa hàng"; RevenueCat, khôi phục thật (AC 4), giá store (AC 7), quảng cáo (AC 8, 9), nâng cấp (AC 10), các sự kiện mua (AC 11) và sandbox (AC 12) thuộc phần 2. Kiểm bằng test unit và component; iOS và thiết bị thật còn hoãn.
- [ ] [US-11](stories/US-11.md) phần 2: mua, khôi phục qua store và quảng cáo (8)
  - Ghi chú: `react-native-purchases` nối sau `PurchaseClient` (`src/core/revenuecat.ts`): giá lấy nguyên chuỗi store trả về (AC 7), mua sản phẩm không tiêu hao, hủy/chờ/lỗi tách riêng, khôi phục (AC 4), đối chiếu bộ đệm với store khi mở app và khi app quay lại (AC 5): gói nhận từ entitlement hoặc từ sản phẩm đã mua (`allPurchasedProductIdentifiers`), đối chiếu chỉ thêm gói, không bao giờ bớt, nên hoàn tiền hay thu hồi chưa tự gỡ gói; store không trả lời thì giữ bộ đệm. Khóa SDK công khai đặt lúc build qua `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` / `EXPO_PUBLIC_REVENUECAT_IOS_KEY`; thiếu khóa thì vẫn báo "chưa kết nối được cửa hàng". iOS chỉ nối StoreKit khi build với `VENKHEO_IOS_IAP=1` (`app.config.ts`, `extra.iosInAppPurchase`); Apple không có khóa entitlement riêng cho In-App Purchase. Entitlement RevenueCat đặt trùng mã gói `seller`, `all`. Mua hủy hoặc lỗi thì quay lại màn trước và báo một câu ở đó (`src/core/notices.ts`, `NoticeHost`) (AC 3, sửa theo review phần 1). Strict Mode không còn bỏ thao tác dở sớm (`paywall.retain/release`) và chỉ gửi `paywall_shown` một lần. Có gói Người bán thì màn Mua gói chỉ còn "Nâng lên Trọn bộ" (AC 10), sản phẩm nâng cấp `PLACEHOLDER_venkheo_upgrade_all`, cách tính giá nâng cấp cần chủ dự án quyết trước phát hành. Sự kiện `purchase_started`, `purchase_completed`, `purchase_failed` chỉ mang mã lựa chọn mua và lý do (AC 11). Quảng cáo qua lớp `src/core/ads.ts`, nhà cung cấp chưa chốt nên `noAdsProvider` (không banner, không quảng cáo có thưởng, không SDK); chỗ đặt banner `AdSlot` ở cuối Trang chủ và Đã lưu, tắt khi có gói (AC 6), thu lại khi không tải được (AC 9); màn Chia sẻ đề nghị xem quảng cáo có thưởng để xuất đúng một ảnh không logo khi nhà cung cấp có (AC 8). AC 12 (sandbox iOS và Android) chưa kiểm: cần tài khoản store, sản phẩm thật và thiết bị. Thẻ gói trong Cài đặt thuộc US-12. Kiểm bằng test unit và component; iOS và thiết bị thật còn hoãn.
- [ ] [US-12](stories/US-12.md) Cài đặt và dữ liệu (3)
  - Ghi chú: màn Cài đặt theo mockup 12 (`src/screens/settings`): thẻ gói đọc lớp quyền (Miễn phí kèm Nâng cấp, hoặc tên gói; có Trọn bộ thì hết nút), Nghề của tôi mở `/trades` dùng lại dòng chọn nghề của US-01, điền sẵn lựa chọn, lưu chỉ đổi lựa chọn nghề nên Trang chủ vẽ lại ngay và bản ghi giữ nguyên (AC 1). Sao lưu (`src/core/backup.ts`) gồm mọi bản ghi (kể cả mức phí tự sửa trong `inputs`) và cài đặt (kho vật tư, giá công, nghề), không gồm gói đã mua và công tắc số liệu; tệp JSON có `format` và `schemaVersion` = 1, bước nâng cấp `BACKUP_UPGRADES` cho tệp cũ, kèm tệp mẫu v1 trong test (AC 2, 3). Tệp hỏng, sai định dạng hay có một bản ghi sai thì từ chối cả tệp và báo một câu; tệp từ bản app mới hơn báo riêng (AC 4). Khôi phục luôn miễn phí: Gộp (bản ghi trùng mã giữ bản sửa sau cùng, cài đặt đang có giữ nguyên, kho vật tư thêm mục còn thiếu) hoặc Thay thế, hỏi lần hai bằng hộp thoại hệ điều hành (AC 5). Sao lưu và CSV bản miễn phí mở `/purchase` nguồn `settings`, mua xong thì tự xuất tiếp (AC 6). CSV có BOM UTF-8, phân cách dấu phẩy, CRLF, kết quả là số nguyên đồng, chặn chữ bắt đầu bằng dấu công thức (AC 7); Excel với vùng dùng `;` làm dấu phân cách có thể cần Dữ liệu > Từ văn bản. Xóa toàn bộ dữ liệu phải gõ XOA, giữ gói đã mua và công tắc số liệu; lựa chọn nghề cũng mất nên app về màn Chọn nghề (AC 8). Công tắc số liệu bọc lớp đo lường (`withConsent`), tắt là chặn ngay sự kiện kế tiếp (AC 9). Giới thiệu hiện phiên bản app và phiên bản, ngày bảng phí (AC 10); chính sách quyền riêng tư, gửi góp ý, đánh giá app chưa có vì chưa có URL và mã store. Thêm `expo-document-picker`, `expo-file-system` (tệp qua `src/core/data-files.ts`). Kiểm bằng test unit và component; android-maestro không chạy (chủ dự án tự kiểm giao diện). Kiểm iOS và thiết bị thật còn hoãn.

## Bản 1.1 (13 điểm), đã merge, chờ kiểm chứng phát hành
- [ ] [US-13](stories/US-13.md) Giá vốn món (8)
  - Ghi chú: module `src/modules/gia-von-mon` (nghề quán ăn), làm theo hợp đồng US-02/US-03 vì khuôn module chưa có. Hàm `calcGiaVonMon` qua vector US-13: hao hụt tính trên nguyên liệu, giá bán gợi ý = giá vốn ÷ tỷ lệ mục tiêu làm tròn lên 1.000 đ để không vượt mục tiêu (AC 3 không nói cách làm tròn), mục tiêu mặc định 30% theo mockup. Kênh giao đồ ăn bật bằng công tắc, chiết khấu nhập tay (AC 2). Kho nguyên liệu riêng (`gia-von-mon.ingredients`) dùng lại thành phần kho của US-07, đã tách ra `src/core/materials.ts` và `src/components/material-sheet.tsx`; Giá handmade giữ nguyên hành vi. Định lượng g, kg, ml, l, cái quy đổi từ quy cách gói (AC 5). Đổi giá một nguyên liệu trong kho thì mọi món đã lưu dùng nó tính lại ngay (không hỏi như US-07) và tấm nhập liệt kê các món đó (AC 4). Món làm thành phần (AC 6): món đã lưu có "Một mẻ ra" (lượng, đơn vị), giá theo giá vốn cả mẻ; chỉ món không dùng món khác mới chọn được, món đang là thành phần không nhận thêm món, nên tối đa 2 cấp; lưu đè món thành phần thì món dùng nó tính lại. Module sau 1.0 chỉ thuộc gói Trọn bộ, giới hạn miễn phí 3 bản. Kiểm bằng test unit và component; android-maestro không chạy (chủ dự án tự kiểm giao diện). Kiểm iOS và thiết bị thật còn hoãn.
  - Chủ dự án xác nhận ngày 11/12/2026: giá gợi ý làm tròn lên 1.000 đ, mục tiêu mặc định 30%; lồng món tối đa 2 cấp; món đã lưu tính lại ngay khi đổi giá nguyên liệu, không hỏi.
- [ ] [US-14](stories/US-14.md) Nhập hàng (5)
  - Ghi chú: module `src/modules/nhap-hang` (nghề bán hàng, trước đây là thẻ "Sắp có"), làm theo hợp đồng US-02/US-03. Hàm `calcNhapHang` qua vector US-14: tiền hàng, phí mua hộ, vận chuyển nội địa đổi theo tỷ giá và làm tròn đến 1 đ; giá vốn mỗi cái làm tròn lên 100 đ (AC 2). Cân quy đổi = dài × rộng × cao ÷ hệ số, làm tròn lên 0,01 kg; hệ số là ô người dùng sửa được, mặc định 6.000; cân quy đổi lớn hơn cân thật thì dòng vận chuyển ghi rõ (AC 3). Lô nhiều mặt hàng (AC 4): vận chuyển nội địa, về Việt Nam và chi phí khác chia theo giá trị hoặc cân nặng từng dòng (phần dư lớn nhất, tổng khớp đúng); phí mua hộ luôn theo tiền hàng. Tỷ giá và đơn giá vận chuyển nhớ khi người dùng nhập (`nhap-hang.last`), điền sẵn cho lô mới (AC 5). "Tính lãi khi bán trên sàn" mở Lãi sàn với giá vốn, giá bán để trống (Lãi sàn để trống ô giá bán khi nhận giá 0). Test màn hình cần thẻ "Sắp có" dùng `src/test/modules.ts`. Kiểm bằng test unit và component; android-maestro không chạy (chủ dự án tự kiểm giao diện). Kiểm iOS và thiết bị thật còn hoãn.
  - Chủ dự án xác nhận ngày 11/12/2026: module thuộc nghề bán hàng; hệ số quy đổi cân 6.000 giữ là giá trị mặc định trong mã, người dùng sửa được, không cần đưa vào tệp cấu hình.

## Bản 2.0 (21 điểm), phạm vi hiện tại
- [ ] [US-15](stories/US-15.md) Xuất PDF và mã VietQR (5)
- [ ] [US-16](stories/US-16.md) Báo giá (8)
- [ ] [US-17](stories/US-17.md) Chủ trọ (8)

## Bản 2.1 (11 điểm), chưa kích hoạt
- [ ] [US-18](stories/US-18.md) Giá công freelancer (3)
- [ ] [US-19](stories/US-19.md) Dự toán sửa nhà (8)

## Bản 3.0 (26 điểm), chưa kích hoạt
- [ ] [US-20](stories/US-20.md) Lương ca (8)
- [ ] [US-21](stories/US-21.md) Lương gross/net (5)
- [ ] [US-22](stories/US-22.md) Tài xế công nghệ (8)
- [ ] [US-23](stories/US-23.md) Chia tiền trọ (5)

## Đợt 4 (25 điểm), chưa kích hoạt
- [ ] [US-24](stories/US-24.md) Lãi vay thật (5)
- [ ] [US-25](stories/US-25.md) Hụi (8)
- [ ] [US-26](stories/US-26.md) Sổ nợ (5)
- [ ] [US-27](stories/US-27.md) Sổ mừng cưới (5)
- [ ] [US-28](stories/US-28.md) So giá đơn vị (2)

## Nice-to-have (5 điểm), chưa kích hoạt
- [ ] [US-32](stories/US-32.md) Giao diện tối (5)
  - Cần token tối và mockup 3 màn mẫu được duyệt trước khi làm. Có thể chen vào bất kỳ bản nào sau 1.0.

## Hoãn (21 điểm), chỉ làm khi có yêu cầu
- [ ] [US-29](stories/US-29.md) Quyền lợi bảo hiểm (8)
- [ ] [US-30](stories/US-30.md) Thuế hộ kinh doanh (8)
- [ ] [US-31](stories/US-31.md) Chi phí xe (5)

## Câu hỏi mở cho chủ dự án

Không câu hỏi nào dưới đây chặn triển khai; chúng chặn phát hành. Cách làm tạm trong lúc chờ: `AGENTS.md`, mục "Câu hỏi mở không chặn triển khai".

- Nhà cung cấp quảng cáo, đo lường và hosting tệp cấu hình (US-09, US-10, US-11 phần 2).
- Bảng phí thật của Shopee, TikTok Shop, Lazada cho tệp cấu hình ở US-10.
- Mã sản phẩm trên App Store, Google Play và dự án RevenueCat (US-11 phần 2). RevenueCat đã được chủ dự án xác nhận ngày 12/11/2026; chỉ còn thiếu mã và dự án.
- Giá nâng cấp từ gói Người bán lên Trọn bộ (US-11, AC 10).
- Bộ token tối và mockup mẫu cho US-32. Bản 1.0 khóa giao diện sáng.
- Giới hạn bản miễn phí của các module sau 1.0 đang tạm đặt là 3.
