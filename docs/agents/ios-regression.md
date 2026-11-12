# Nợ kiểm chứng iOS

Phát triển bắt đầu trên Windows WSL và máy ảo Android. Runner mặc định dùng `flatform=android`; iOS được build và kiểm sau trên Mac qua `$regression-ios`. Đây không phải cắt phạm vi iOS hay đổi định nghĩa hoàn thành.

Nguồn chuẩn: `.automation/state.json` trên nhánh `automation/venkheo-state`. Lệnh `python3 scripts/agents/workflow.py ios-regression-status` liệt kê task đang làm hoặc đã merge còn kiểm tra iOS chưa đạt. Bảng dưới chỉ là chỉ mục để tìm lại, không thay cho kết quả thật.

| Task/story | PR | iOS chưa kiểm chứng | Trạng thái |
|---|---|---|---|

Chưa có task nào. Mỗi runner cập nhật bảng này khi thêm nợ; không ghi đạt chỉ vì Android đã qua. Mỗi khoản nợ trong state cần task, PR, SHA, kiểm tra và AC, lý do, cách làm, `completion_condition` và hạn `before_release`.
