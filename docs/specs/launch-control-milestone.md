# Launch Control: Milestone Codegeist 2026

Cập nhật: 17/12/2026 (bản đầu). Giờ Việt Nam (UTC+7).
Hạn nộp chính thức: **03:00 ngày 23/12/2026** (12:00 22/12 PT). Mốc chốt nội bộ: **20:00 ngày 22/12/2026**, để dư 7 giờ cho sự cố.
Chi tiết tính năng (F1 đến F12), epic (E0 đến E9) và quyết định còn mở: xem "Launch Control_Spec_17-12-2026.md" cùng thư mục.

**Cách làm việc:** code viết trong cloud của Claude Duet; deploy và cài do bạn chạy (Claude Code có `FORGE_EMAIL`, `FORGE_API_TOKEN`, hoặc máy bạn), vì cloud ở đây không tới được Atlassian. Mỗi vòng là: code ở đây, bạn deploy, gửi lại log hoặc ảnh lỗi, sửa tiếp. Điểm nghẽn là các bước **[CHỜ BẠN]**.
**Chạy song song Decision Hook:** cả hai app đều cần bạn ở mốc production 20/12 và nộp 22/12. Nên giao bớt bước chờ của Launch Control cho một người trong team (quyết định 6 trong Spec).

## Tổng quan

| Mốc | Hạn | Nội dung | Chờ bạn |
|---|---|---|---|
| M0. Chốt và spike | 17/12 23:00 | Trả lời quyết định; khung app; E0 | Có |
| M1. Lõi chạy được | 18/12 23:00 | E1, E2, E3; Rovo agent bản đầu | Deploy |
| M2. Tài liệu và agent | 19/12 23:00 | E4, E5, E6 | Deploy; thanh toán nếu bật LLM |
| M3. JSM, demo, production | 20/12 23:00 | E7, E8; production; link; site thứ hai | Có |
| M4. Đóng gói bài | 21/12 23:00 | README, video, bài bonus | Duyệt nội dung |
| M5. Nộp bài | 22/12 20:00 | YouTube, Devpost | Có |

## Chi tiết

### M0. Chốt và spike (17/12, trước 23:00)
- [ ] **[CHỜ BẠN]** Trả lời quyết định 4 (site dev), 5 (cách chuyển code), 6 (ai làm bước chờ, ai nộp). Quyết định 1, 2, 3 có thể chờ kết quả spike.
- [ ] **[CHỜ BẠN]** Người đại diện bài Launch Control đăng ký Codegeist trên Devpost (nếu chưa).
- [ ] Agent: khung app (manifest có `app.rovo`, global page, trigger version, Rovo agent tối thiểu) và script spike.
- [ ] **[CHỜ BẠN]** Deploy và cài lên dev site (`forge deploy`, `forge install`), gửi lại kết quả.
- [ ] Spike, ghi vào `SPIKE-LC.md`:
  1. Sửa ngày một version và bấm Release: `avi:jira:updated:version`, `avi:jira:released:version` có tới không, trễ bao lâu, `selfGenerated` đúng không.
  2. Tạo issue trong project business (`GTM`) bằng quyền app.
  3. Gọi Confluence từ app Jira với Confluence là app tùy chọn: có lỗi 401 như thread 104572 không.
  4. Đọc request JSM có link tới issue trong version.
  5. Nếu bật LLM: `chat()` trả JSON đúng khuôn cho phân loại.
  6. Rovo agent hiện trong Rovo Chat và gọi được 1 action.
- **Xong khi:** có kết luận cho 6 điểm và đề xuất giữ/bỏ F7, F8, F9.
- **Nếu thất bại:** Confluence lỗi thì bỏ F7, xuất Markdown. JSM lỗi thì bỏ F8, F9 và cắt cảnh khách bị ảnh hưởng khỏi video.

### M1. Lõi chạy được (18/12, trước 23:00)
- [ ] E1: custom entities, Settings (F11 bản tối thiểu), scope.
- [ ] E2: F1 radar ra mắt (sự kiện + "Check now" + scheduled trigger), F2 phân loại bằng quy tắc, lọc project và `selfGenerated`.
- [ ] E3: F3 logic điểm sẵn sàng, F4 tạo task `GTM` không trùng.
- [ ] E6 bước 1: deploy Rovo agent sớm để kịp kiểm duyệt an toàn.
- [ ] **[CHỜ BẠN]** Deploy và cài bản mới.
- **Xong khi:** đổi ngày một version, bảng hiện launch với điểm từng bộ phận; bấm tạo task, task xuất hiện trong `GTM`; đóng task thì điểm tăng.

### M2. Tài liệu và agent (19/12, trước 23:00)
- [ ] **[CHỜ BẠN]** Chốt quyết định 1 (Forge LLM) và 2 (Confluence).
- [ ] **[CHỜ BẠN]** Nếu bật LLM và Developer Space chưa có thẻ: thêm phương thức thanh toán (Developer Space > Settings > Go to Billing Console > Payment methods).
- [ ] E4: global page, trang chi tiết launch, issue panel; trạng thái rỗng, lỗi, tải.
- [ ] E5: F5 bộ tài liệu (LLM hoặc template), mỗi đoạn ghi issue nguồn, duyệt nháp; F7 nếu giữ. Nếu bật LLM: thêm module `llm` (key `main-llm`, model `claude`) ngay mốc này, vì thêm sau sẽ tạo major version.
- [ ] E6: Rovo agent đủ câu hỏi và action (trạng thái, việc thiếu, tạo task, lưu nháp).
- [ ] **[CHỜ BẠN]** Deploy và cài bản mới; thử agent trong Rovo Chat.
- **Xong khi:** đi được bước 1 đến 5 của kịch bản demo trên dev site.

### M3. JSM, dữ liệu demo, production (20/12, trước 23:00)
- [ ] **[CHỜ BẠN]** Chốt quyết định 3 (JSM).
- [ ] E7: F8 khách bị ảnh hưởng và nháp trả lời; F9 nếu còn thời gian.
- [ ] E8: F10 nút tạo/xóa dữ liệu demo, chạy lặp không lỗi.
- [ ] Agent: chốt đủ scope; không có khối licensing.
- [ ] **[CHỜ BẠN]** Deploy production.
- [ ] **[CHỜ BẠN]** Developer console > app > Distribution > Edit: chọn **Sharing** (không chọn "Sharing within organization"). Tạo link 1 lần.
- [ ] **[CHỜ BẠN]** Cài bằng link lên site thứ hai (người cài là admin site), chấp nhận scope, bấm tạo dữ liệu demo.
- [ ] Agent: chạy lại cả kịch bản trên site thứ hai, sửa lỗi (deploy production lại không đổi link nếu không đổi scope).
- **Xong khi:** từ site trống, người ngoài cài bằng link, bấm seed và đi hết kịch bản theo README.

### M4. Đóng gói bài (21/12, trước 23:00)
- [ ] Agent: README tiếng Anh (cài, seed, 5 bước test), mô tả Devpost, giải thích công nghệ bắt buộc, bài viết bonus Agents.
- [ ] Agent: kịch bản video dưới 5 phút theo mục 2.8 của Spec, bản quay thử.
- [ ] **[CHỜ BẠN]** Duyệt nội dung và kịch bản.
- **Xong khi:** mọi phần chữ của form Devpost đã sẵn để dán.

### M5. Nộp bài (22/12, trước 20:00)
- [ ] **[CHỜ BẠN]** Quay hoặc duyệt video cuối, upload YouTube public.
- [ ] **[CHỜ BẠN]** Điền form Devpost: hạng mục **Apps for Business Teams**, bonus **Best Agents**, link cài đặt, video, mô tả; bấm nộp.
- [ ] Agent: kiểm tra link cài đặt và video từ trình duyệt không đăng nhập.
- [ ] **Khóa production:** không deploy lại đến khi công bố giải (khoảng 16/02/2027).
- **Dự phòng:** hạn cứng 03:00 23/12.

### Trước 1/1/2027
- [ ] **[CHỜ BẠN]** Xem billing trong developer console có cảnh báo "cần phương thức thanh toán trước 1/1/2027" không (báo cáo trên forum, Atlassian chưa trả lời). Nếu Launch Control nằm ở Developer Space khác Decision Hook thì kiểm tra cả hai.

## Thứ tự cắt giảm nếu trễ
1. Bỏ F12 (MCP), F9 (theo dõi sau ra mắt).
2. Bỏ F7 (Confluence), giữ xuất Markdown.
3. Bỏ F8 (JSM).
4. Không cắt: F1 đến F6 và F10. Đây là phần giám khảo thấy trong video và phần cho bonus Agents.

## Quyết định
- **Còn mở:** 7 quyết định ở mục 2.11 của Spec. Cần ngay hôm nay: site dev, cách chuyển code, ai làm bước chờ và ai nộp.
