# Test vector

`test-vectors.json` chứa ví dụ tính tay lấy từ AC của từng story. Đây là test đầu tiên của mỗi hàm tính.

## Định dạng

- Khóa cấp một là mã module, dạng `US-XX_ten` (ví dụ `US-03_lai_san`). Khóa `_readme` là ghi chú chung.
- Mỗi module là một danh sách vector `{ "name"?, "assumption"?, "input", "expected" }`.
- Tiền là số nguyên đồng. Tỷ lệ viết dạng thập phân (`0.1` = 10%). Giá trị trong `expected` đã làm tròn theo AC.
- `"assumption": true`: tham số pháp lý chưa được đối chiếu văn bản hiện hành. Module có vector này không được phát hành khi chưa xác minh.

## Xem vector của một module

```bash
python3 spec/vectors.py          # danh sách mã module và số vector
python3 spec/vectors.py US-03    # chỉ vector của US-03, mỗi vector một dòng
```

Không đọc cả tệp JSON khi chỉ làm một module.

## Helper test dùng chung

Khi dựng app, tạo một helper duy nhất (ví dụ `src/test/vectors.ts`) đọc thẳng `spec/test-vectors.json`, để test không chép tay con số nào:

```ts
// Mỗi vector thành một test case. Tên test lấy từ `name`, hoặc số thứ tự nếu không có.
runVectors('US-03_lai_san', (input) => tinhLaiSan(input));
```

Hợp đồng của helper:

- Báo lỗi khi khóa module không tồn tại hoặc danh sách rỗng.
- Với mỗi vector, so từng khóa trong `expected` với kết quả của hàm bằng so sánh tuyệt đối (`toEqual`). Hàm tính tự làm tròn theo AC; test không làm tròn hộ.
- Khóa thừa trong kết quả của hàm không làm test hỏng; khóa thiếu thì có.
- Thêm vector mới bằng cách sửa `test-vectors.json`, không sửa test. Vector phải khớp AC; nếu AC và vector khác nhau, dừng lại và hỏi chủ dự án.
