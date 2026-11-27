# Vén Khéo

App di động cho iOS và Android gồm nhiều máy tính nhỏ giúp người Việt tính đúng lãi thật, giá bán, tiền công và các khoản chi trong công việc hằng ngày. Bản 1.0 nhắm người bán hàng online.

Repo hiện chứa kế hoạch, user story, thiết kế và bộ khung làm việc cho agent. Mã app được dựng ở Sprint 0.

## Cấu trúc

| Đường dẫn | Nội dung |
| --- | --- |
| `AGENTS.md`, `CLAUDE.md` | Hợp đồng cho agent: stack, quy tắc, bảng chọn skill |
| `docs/backlog.md` | Danh sách task theo thứ tự làm |
| `docs/stories/US-XX.md` | 32 story, mỗi story một tệp (31 có mockup) |
| `docs/01-ke-hoach-san-pham.md` | Pool module, kiến trúc, gói bán |
| `docs/02-ke-hoach-phat-hanh.md` | Các bản phát hành và định nghĩa hoàn thành |
| `docs/agents/` | Quy tắc, playbook, hướng dẫn dùng skill, MCP và runner |
| `design/` | 31 mockup HTML, ảnh chụp, token, hướng dẫn giọng văn |
| `spec/test-vectors.json` | Ví dụ tính tay cho từng hàm tính |
| `spec/README.md`, `spec/vectors.py` | Định dạng vector, hợp đồng helper `runVectors`, xem vector của một module |
| `docs/agents/verification.md` | Kiểm trên máy dev trước, quy tắc Maestro, bàn giao |
| `.agents/skills/`, `.claude/`, `.codex/` | Skill gốc, adapter, subagent `story-worker` và `story-reviewer` |
| `scripts/agents/`, `config/agents/` | Script cài đặt, kiểm tra và runner |

## Bắt đầu

```bash
python3 scripts/agents/setup.py
python3 scripts/agents/verify.py
```

Sau đó mở agent ở gốc repo và gọi `/setup-repo`, rồi `/run-story-next`. Chi tiết: `docs/agents/README.md`.

## Chạy app

Node theo `.nvmrc`, npm. App dùng development build (`expo-dev-client`), không dùng Expo Go.

```bash
npm ci
npm run android        # prebuild, build bản debug và cài lên máy ảo Android đang mở
npm start              # Metro cho development build đã cài
npm run typecheck && npm run lint && npm test
```

Luồng Maestro nằm ở `tests/maestro/` (ánh xạ flow với mã nguồn trong `tests/maestro/flows.json`). Với máy ảo trên Windows và mã trong WSL, chạy `adb reverse tcp:8081 tcp:8081` trước khi chạy flow.
