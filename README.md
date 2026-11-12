# Vén Khéo

App di động cho iOS và Android gồm nhiều máy tính nhỏ giúp người Việt tính đúng lãi thật, giá bán, tiền công và các khoản chi trong công việc hằng ngày. Bản 1.0 nhắm người bán hàng online.

Repo hiện chứa kế hoạch, user story và thiết kế. Chưa có mã nguồn app.

## Cấu trúc

| Đường dẫn | Nội dung |
| --- | --- |
| `AGENTS.md` | Hướng dẫn cho agent lập trình: đọc gì trước, quy tắc bắt buộc, cách làm một story |
| `docs/planning/backlog.md` | 31 story, thứ tự làm, bản phát hành, mockup tương ứng, trạng thái |
| `docs/planning/01-ke-hoach-san-pham.md` | Pool 22 module, kiến trúc, gói bán, lộ trình |
| `docs/planning/02-user-stories-v1.0.md` | Mục lục US-01 đến US-12 của bản 1.0 |
| `docs/planning/03-ke-hoach-phat-hanh-va-user-stories-sau-v1.0.md` | Kế hoạch 5 bản phát hành sau và mục lục US-13 đến US-31 |
| `docs/stories/US-XX.md` | Mỗi story một tệp: mô tả, user journey, kỳ vọng, AC |
| `docs/conventions.md` | Quy ước chung cho mọi story |
| `docs/agents/verification.md` | Cách kiểm chứng, Maestro và bàn giao cho agent |
| `design/README.md` | Quy ước giao diện và danh sách màn hình |
| `design/tokens.json` | Màu, chữ, bo góc, khoảng cách, thông số kính mờ |
| `design/mockups/` | 31 mockup HTML tĩnh, mỗi story một tệp cùng số |
| `design/screenshots/` | Ảnh PNG của 31 mockup |
| `spec/test-vectors.json` | Ví dụ tính tay cho từng hàm tính |
| `spec/README.md`, `spec/vectors.py` | Định dạng vector, helper test dùng chung, xem vector của một module |

## Bắt đầu

Đọc `AGENTS.md`. Phạm vi hiện tại là bản 1.0, US-01 đến US-12, theo thứ tự trong `docs/planning/backlog.md`.
