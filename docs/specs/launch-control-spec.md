# Launch Control: Codegeist 2026

Cập nhật: 17/12/2026 (bản đầu). Giờ trong tài liệu là giờ Việt Nam (UTC+7), trừ khi ghi khác.
Ký hiệu: **[Đã kiểm chứng]** = đọc trực tiếp từ nguồn có link. **[Suy luận]** = kết luận của tôi, cần kiểm tra lại. **[Chưa chắc]** = nguồn mâu thuẫn hoặc chưa có nguồn.
Đi cùng: file "Launch Control_Milestone_17-12-2026_22-12-2026.md" cùng thư mục. Thông tin cuộc thi đầy đủ (giải, resource, điều kiện): xem "Decision Hook_Spec_17-12-2026.md", mục 1.

---

## 1. Codegeist 2026: phần áp dụng cho Launch Control

Nguồn: [trang chính](https://codegeist2026.devpost.com/), [Rules](https://codegeist2026.devpost.com/rules), [Resources](https://codegeist2026.devpost.com/resources) (đọc 15/12/2026). [Đã kiểm chứng]

- **Hạng mục:** Apps for Business Teams.
- **Bonus nhắm:** Best Agents (app có `rovo:agent`, `rovo:action`). Mỗi bài thắng tối đa 1 giải chính và 1 bonus.
- **Bài khác Decision Hook:** luật cho nộp nhiều bài nếu mỗi bài "unique and substantially different". Launch Control không ghi quyết định, không phát hiện xung đột, nên khác rõ. [Suy luận]
- **Hạn nộp:** 22/12/2026 12:00 PT = **23/12/2026 03:00**. Mốc chốt nội bộ: **22/12 20:00**.
- **Hồ sơ nộp:** link cài đặt (Sharing) + hướng dẫn cài; video dưới 5 phút public trên YouTube; mô tả tính năng; giải thích cách dùng công nghệ bắt buộc; chọn hạng mục và bonus kèm phần trình bày; form Devpost.
- **Chấm vòng 2:** 5 tiêu chí x 20%: Technological Implementation, Design, Potential Impact, Innovation/Idea, Presentation. Phá hòa theo đúng thứ tự đó.

---

## 2. Dự án Launch Control

### 2.1 Tổng quan

**Một câu:** Launch Control đọc release (fix version) và epic trong Jira, cho biết từng bộ phận business (support, sales, marketing, docs, legal) đã sẵn sàng cho lần ra mắt tới chưa, soạn sẵn bộ tài liệu ra mắt cho họ, và theo dõi phản hồi của khách sau khi ra mắt.

**Vấn đề**
- Business teams biết về bản phát hành quá muộn và không kịp chuẩn bị. Khảo sát Appcues x Navattic (60 người, chủ yếu product marketing, tháng 9/2026): 56% biết về bản phát hành lúc sát ngày hoặc sau khi đã ra; 59% nói khâu chuẩn bị cho sales và CS là nơi họ tụt lại nhiều nhất; chỉ 7% nói quy trình ra mắt "theo kịp"; chỉ 7% đánh giá phối hợp giữa product, sales, CS, marketing là "mạnh". Mẫu nhỏ và là khảo sát của vendor. [Đã kiểm chứng ngày 17/12: [nguồn](https://www.appcues.com/lp/state-of-product-launches-2026)]
- Thông tin để chuẩn bị đã nằm sẵn trong Jira (issue, epic, ngày release) nhưng viết cho kỹ sư, nên business teams không đọc được hoặc không biết phải đọc. [Suy luận]

**Khoảng trống trên Marketplace** [Đã kiểm chứng ngày 17/12 trên listing, trừ chỗ ghi khác]

| App | Làm gì | Khác Launch Control |
|---|---|---|
| Release Readiness for Jira (Toine) | Tiêu chí go/no-go bằng JQL, ghi quyết định phát hành | Cổng phát hành cho người duyệt; không có vai trò business, không soạn tài liệu |
| Greenlight: Release Readiness & Approvals (2 lượt cài) | Cổng duyệt QA, Security, Docs, Legal theo release; có Rovo agent tùy chọn | Duyệt kỹ thuật; không chấm sẵn sàng cho sales, support, marketing |
| Release Gate for Jira | Rovo agent chạy 7 kiểm tra cố định, trả GO/NO-GO | Chỉ hỏi "đã sẵn sàng ship chưa", không hỏi business sẵn sàng chưa |
| GTM Playbooks for Jira | 16 checklist tĩnh (ra mắt, chiến dịch, bàn giao sales) | Checklist tay, không đọc release, không AI |
| Released Hub (869 lượt cài) | Release notes AI, roadmap công khai, cổng feedback | Hướng ra khách hàng; không chấm mức sẵn sàng nội bộ |
| AI Release Notes for Jira (1 lượt cài) | Release notes kiểu nội bộ hoặc cho khách, đăng Confluence, dùng Forge LLM | Một loại tài liệu; không theo bộ phận, không theo dõi sau ra mắt |
| Rovo Release Notes Drafter (agent có sẵn) | Soạn release notes từ tối đa 20 issue, cho Engineering, Product, Design | Không cho business teams; giới hạn 20 issue ([nguồn](https://www.atlassian.com/software/rovo/use-cases/agent-release-notes-drafter)) |

Kết luận: mảng release notes và release gate đã đông. Chưa thấy app nào biến ngữ cảnh release thành **mức sẵn sàng theo từng bộ phận business** + **bộ tài liệu theo vai trò** + **theo dõi sau ra mắt**. [Suy luận từ tìm kiếm; gallery Codegeist 2026 chưa công bố nên có thể còn bài trùng.]

**Cách đóng khung (quan trọng):** pitch từ phía support lead, sales enablement, product marketing. Kỹ sư chỉ là nguồn dữ liệu. Nếu pitch thành "release notes tốt hơn" thì giám khảo sẽ so với 7 app trên và xếp vào app cho software team. [Suy luận]

**Người dùng mục tiêu:** support lead, sales enablement, product marketing manager, technical writer, legal reviewer, và launch/release manager điều phối họ.

**Vì sao giám khảo có thể thích** [Suy luận]
- Khớp chủ đề "Ship with confidence" theo nghĩa của business teams.
- Demo trước và sau rõ: trước thì support bị khách hỏi về tính năng họ chưa nghe; sau thì support có FAQ trước 5 ngày.
- Không phụ thuộc Teamwork Graph (Preview, cần org admin).

### 2.2 Vòng lõi (core loop)

1. **Phát hiện:** app thấy một version có ngày release trong N ngày tới (mặc định 14) ở các project kỹ thuật được chọn.
2. **Phân loại:** đọc các issue trong version, đánh dấu issue nào khách thấy được và ảnh hưởng bộ phận nào.
3. **Chấm sẵn sàng:** mỗi bộ phận có danh sách việc cần (FAQ, talk track, email...). Điểm = việc xong / việc cần, tô màu theo số ngày còn lại.
4. **Giao việc và soạn sẵn:** tạo task cho từng bộ phận trong một project Jira business, kèm bản nháp tài liệu trích từ issue gốc.
5. **Ra mắt:** khi version chuyển "Released", chuyển sang chế độ sau ra mắt: danh sách khách JSM có ticket liên quan, nháp trả lời "đã sửa".
6. **Theo dõi:** 7 ngày sau ra mắt, đếm ticket JSM liên quan so với mức nền, cảnh báo khi tăng.

### 2.3 Các tính năng

| # | Tính năng | Mô tả | Mức |
|---|---|---|---|
| F1 | Radar ra mắt | Theo dõi version sắp release ở các project được chọn. Tạo bản ghi Launch, đếm ngược T-minus. Chạy theo sự kiện version (tạo, sửa, released) và nút "Check now". | Must |
| F2 | Phân loại tác động | Mỗi issue trong version: khách thấy hay không, bộ phận nào bị ảnh hưởng. Quy tắc mặc định theo issue type, label (`customer-facing`, `pricing`, `breaking-change`, `privacy`), component, từ khóa. Người dùng sửa tay được. Tùy chọn LLM gợi ý (xem quyết định 1). | Must |
| F3 | Bảng sẵn sàng | Trang tổng (global page): mọi launch sắp tới, điểm từng bộ phận, màu xanh/vàng/đỏ theo ngày còn lại. Trang chi tiết một launch: issue theo bộ phận, việc còn thiếu. | Must |
| F4 | Task theo bộ phận | Một nút tạo task trong project Jira business (ví dụ `GTM`) cho từng việc cần, gán bộ phận, link về issue gốc. Trạng thái task cập nhật điểm sẵn sàng. Chạy lại không tạo trùng. | Must |
| F5 | Bộ tài liệu ra mắt | Nháp theo vai trò: FAQ và bài KB cho support, talk track và câu hỏi khó cho sales, email/announcement cho khách, brief nội bộ cho marketing, ghi chú cho legal nếu có label `privacy`/`pricing`. Mỗi đoạn ghi nguồn issue key. Trạng thái nháp/đã duyệt. App không tự gửi gì ra ngoài. | Must (cách sinh nội dung tùy quyết định 1) |
| F6 | Rovo agent "Launch Copilot" | Trả lời: "tuần sau ra mắt gì ảnh hưởng support?", "sales sẵn sàng cho 2.4 chưa?", "viết email khách cho 2.4". Action: lấy trạng thái launch, liệt kê việc thiếu, tạo task thiếu, lưu nháp tài liệu. | Must (bonus Agents) |
| F7 | Đăng Confluence | Tạo trang "Launch brief" và trang KB nháp trong một space chọn sẵn. | Should, chờ spike và quyết định 2 |
| F8 | Khách bị ảnh hưởng (JSM) | Liệt kê request JSM link tới issue trong version, nhóm theo organization. Khi release: nháp trả lời "đã sửa" cho từng request, người dùng tự gửi. | Should, tùy quyết định 3 |
| F9 | Theo dõi sau ra mắt | 7 ngày sau release: đếm request JSM mới có link hoặc có từ khóa của launch, so với 14 ngày trước; cảnh báo trên bảng khi tăng quá ngưỡng. | Could |
| F10 | Dữ liệu demo | Nút tạo và xóa dữ liệu demo (label `lc-demo`): project kỹ thuật có 2 version, project `GTM`, vài request JSM. Chạy lặp không lỗi. | Must |
| F11 | Cài đặt | Chọn project theo dõi, project business nhận task, danh sách bộ phận và việc cần, ngưỡng ngày. | Should |
| F12 | MCP tool `get_launch_brief` | Cho agent bên ngoài đọc brief của một launch. | Could, không nhắm bonus MCP |

### 2.4 Epic

| Epic | Nội dung | Phụ thuộc |
|---|---|---|
| E0. Spike | Hello-world deploy; sự kiện `avi:jira:released:version` và `updated:version` có tới không, trễ bao lâu; tạo issue ở project business; gọi Confluence từ app Jira (lỗi 401 đã có người báo); đọc request JSM link với issue; Forge LLM `chat()` nếu bật; deploy Rovo agent tối thiểu. | Bạn deploy được (Claude Code hoặc máy bạn) |
| E1. Nền tảng | Manifest, `app.rovo`, custom entities, scope, cài đặt (F11). | E0 |
| E2. Radar + phân loại | F1, F2, bỏ qua sự kiện do app tạo, lọc theo project. | E1 |
| E3. Sẵn sàng + task | F3 (logic điểm), F4. | E2 |
| E4. Giao diện | Global page, trang chi tiết launch, issue panel; trạng thái rỗng, lỗi, tải. | E3 |
| E5. Tài liệu ra mắt | F5, F7 (nếu giữ). | E2, quyết định 1, 2 |
| E6. Rovo agent | F6: prompt, action, kiểm thử. Deploy sớm (18/12). | E2 |
| E7. JSM | F8, F9 (nếu giữ). | E2, quyết định 3 |
| E8. Dữ liệu demo | F10, idempotent. | E2 |
| E9. Bàn giao và nộp | Production, link Sharing, test site thứ hai, README tiếng Anh, video, bài bonus Agents, khóa production. | Tất cả |

### 2.5 Kiến trúc đề xuất [Suy luận, trừ chỗ ghi khác]

**Module Forge**
- `jira:globalPage`: bảng sẵn sàng (F3), trang chi tiết launch, cài đặt.
- `jira:issuePanel`: trên task `GTM` hiện ngữ cảnh issue gốc và nháp tài liệu; trên issue kỹ thuật hiện "launch nào, bộ phận nào bị ảnh hưởng".
- `jira:projectPage` (tùy chọn): lối vào từ project kỹ thuật.
- `trigger`: `avi:jira:created:version`, `avi:jira:updated:version`, `avi:jira:released:version`, `avi:jira:updated:issue` (đổi fix version, label). [Tên sự kiện đã kiểm chứng ngày 17/12: [Jira events](https://developer.atlassian.com/platform/forge/events-reference/jira/)]
- `scheduledTrigger`: hằng ngày, cập nhật T-minus và F9.
- `rovo:agent` + `rovo:action` (F6).
- `llm` (key `main-llm`, model `claude`) nếu chọn bật ở quyết định 1.
- Module Confluence (nếu giữ F7) với Confluence khai báo là app tùy chọn (xem rủi ro).

**Dữ liệu (Forge custom entities)**

| Entity | Trường chính |
|---|---|
| Launch | versionId, projectKey, tên, releaseDate, trạng thái (upcoming/released/archived), lần quét cuối |
| ImpactItem | launchId, issueKey, customerFacing, departments[], nguồn (rule/llm/manual) |
| ReadinessItem | launchId, department, loại việc, required, gtmIssueKey, trạng thái |
| Asset | launchId, loại (faq, kb, talk-track, email, brief, legal-note), nội dung, sourceIssueKeys[], trạng thái (draft/approved), confluencePageId |
| AffectedRequest | launchId, requestKey, organization, trạng thái nháp trả lời |
| PulseSnapshot | launchId, ngày, số request, mức nền |
| Settings | project theo dõi, project GTM, bộ phận, việc cần, ngưỡng |

**Scope dự kiến** (cần xác nhận trong spike, phải chốt trước khi tạo link)
- Jira: `read:jira-work`, `write:jira-work`, `read:jira-user`, `storage:app`. Sự kiện version cần `read:jira-work` (hoặc granular `read:project-version:jira`). [Đã kiểm chứng ngày 17/12, cùng nguồn]
- JSM (F8, F9): scope đọc request JSM. [Chưa chắc tên scope]
- Confluence (F7): scope đọc và ghi trang. [Chưa chắc tên scope]

**Lọc sự kiện:** dev site dùng chung với Decision Hook, nên Launch Control chỉ xử lý sự kiện của các project trong Settings (kiểm tra projectKey trong handler, thêm filter expression nếu chạy được) và bỏ qua sự kiện có `selfGenerated = true`. Payload sự kiện version có trường `selfGenerated`. [Đã kiểm chứng ngày 17/12, cùng nguồn] Sự kiện có thể tới trễ vài phút, nên luôn có nút "Check now" cho demo. [Theo ghi nhận 17/12 khi phân tích Decision Hook]

**Môi trường build**
- Code viết trong cloud của Claude Duet (npm chạy được; host Atlassian bị chặn; không có chỗ giữ token an toàn).
- `forge deploy` và `forge install` do bạn chạy: Claude Code (đặt `FORGE_EMAIL`, `FORGE_API_TOKEN` làm biến môi trường bí mật) hoặc máy bạn.
- Mỗi app Forge có app ID riêng. Nếu Launch Control nằm cùng Developer Space với Decision Hook thì chung một hóa đơn Forge. [Suy luận]

### 2.6 Giới hạn nền tảng (áp dụng như Decision Hook)

Chi tiết và nguồn: "Decision Hook_Spec_17-12-2026.md", mục 2.4.
- Link nộp phải từ **production**; môi trường dev hết hạn 90 ngày sau lần deploy cuối, áp dụng từ 01/02/2027, giữa đợt chấm.
- Distribution chọn **Sharing**, không chọn "Sharing within organization". Tạo link mới làm hỏng link cũ. Người cài phải là admin site.
- Link nhiều sản phẩm bắt người cài lên tất cả sản phẩm (theo tài liệu Distribute). Với Confluence khai báo là app tùy chọn (`app.compatibility`, `required: false`), app phải cài vào sản phẩm bắt buộc trước, rồi cài riêng sản phẩm tùy chọn. Tài liệu không nói link Sharing xử lý app tùy chọn thế nào. [Đã kiểm chứng ngày 17/12: [Add support for an optional Atlassian app](https://developer.atlassian.com/platform/forge/add-support-for-jira-as-an-optional-atlassian-app); phần link là Chưa chắc]
- Đổi scope sau khi giám khảo cài thì cần admin duyệt. Chốt đủ scope (gồm `llm` nếu bật) trước khi tạo link. Thêm `llm` tạo major version.
- Không khai báo licensing, không gửi Marketplace (sẽ không tạo được link chia sẻ).
- Không gọi Rovo từ backend; nội dung do Rovo sinh chỉ có trong chat.
- Metadata `app.rovo` bắt buộc từ 05/01/2027.
- Forge LLM: không có hạn mức miễn phí, tính vào hóa đơn tháng, cần phương thức thanh toán. Haiku 4.5: $1/$5 cho 1 triệu token vào/ra.

### 2.7 Chi phí Forge LLM ước tính (nếu bật) [Suy luận]

Một launch demo khoảng 15 issue: phân loại + 6 tài liệu, khoảng 8 lần gọi, mỗi lần khoảng 4.000 token vào và 1.000 token ra. Với Haiku 4.5 khoảng $0,07 mỗi launch. Cả giai đoạn build và chấm có thể dưới vài USD, nhưng chưa có số đo thật.

### 2.8 Kịch bản demo (dưới 5 phút) [Đề xuất]

1. Vấn đề, 30 giây: support bị khách hỏi về tính năng chưa ai báo; số liệu 56% và 59%.
2. Bảng sẵn sàng, 45 giây: version 2.4 ra sau 5 ngày; support đỏ, sales vàng, marketing xanh.
3. Mở launch 2.4, 60 giây: issue khách thấy được, bộ phận bị ảnh hưởng; bấm tạo task cho các bộ phận.
4. Bộ tài liệu, 60 giây: FAQ, talk track, email khách, mỗi câu có issue nguồn; duyệt một bản, (nếu giữ F7) đăng Confluence.
5. Rovo agent, 45 giây: "Is sales ready for 2.4?", agent trả lời và tạo task còn thiếu (bonus Agents).
6. Ra mắt, 30 giây: version chuyển Released, danh sách khách JSM bị ảnh hưởng và nháp trả lời; biểu đồ ticket sau ra mắt.
7. Kết, 15 giây.

### 2.9 Ánh xạ tiêu chí chấm [Suy luận]

| Tiêu chí | Launch Control đáp ứng bằng |
|---|---|
| Technological Implementation | Sự kiện version thật, custom entities, task idempotent, Rovo action, (tùy chọn) Forge LLM và JSM; không phải một luồng demo cứng |
| Design | Một bảng duy nhất cho business teams, màu theo ngày còn lại, trạng thái rỗng/lỗi, tài liệu có nguồn |
| Potential Impact | Khảo sát Appcues (56%, 59%, 7%); đo bằng số ngày support/sales có tài liệu trước ra mắt |
| Innovation/Idea | Chuyển ngữ cảnh kỹ thuật thành mức sẵn sàng theo bộ phận; khác 7 app release notes/release gate ở bảng 2.1 |
| Presentation | Câu chuyện trước/sau rõ, demo từ đầu đến cuối trong Jira |

### 2.10 Rủi ro và điểm chưa chắc

| Rủi ro | Mức | Cách xử lý |
|---|---|---|
| Giám khảo xem là app release notes, xếp vào software team | Cao | Pitch từ phía support/sales; màn hình đầu là bảng theo bộ phận, không phải danh sách issue. |
| Trùng bài Codegeist 2026 chưa công bố | Trung bình | Không kiểm tra được trước hạn; nhấn vào điểm khác ở bảng 2.1. |
| Link nộp từ dev; tạo lại link làm hỏng link cũ; chọn nhầm "within organization" | Chặn bài | Như Decision Hook: chỉ production, tạo link 1 lần, test site thứ hai bằng tài khoản ngoài tổ chức. |
| Gọi Confluence từ app Jira trả 401 "scope does not match" | Trung bình | Một người dự thi báo ngày 06/12, chưa có cách sửa ([thread 104572](https://community.developer.atlassian.com/t/codegeist-2026-jira-required-app-gets-401-scope-does-not-match-calling-confluence-as-the-app/104572)). Thử ở E0; lỗi thì bỏ F7, xuất tài liệu dạng Markdown để copy. |
| Link Jira + Confluence bắt giám khảo cài 2 nơi | Trung bình | Quyết định 2. |
| Site giám khảo không có JSM hoặc Rovo | [Chưa chắc] | F8, F9 và F6 phải tắt êm khi thiếu; luồng chính F1 đến F5 chỉ cần Jira. Quay video cảnh chạy đủ. |
| Sự kiện version tới trễ hoặc không tới | Trung bình | Nút "Check now" và scheduled trigger hằng ngày làm dự phòng. |
| Dev site dùng chung với Decision Hook: hai app phản ứng sự kiện của nhau | Thấp | Lọc theo project; project demo riêng. |
| LLM viết sai hoặc bịa | Trung bình | Chỉ dùng dữ liệu issue trong version; mỗi đoạn ghi issue nguồn; luôn ở trạng thái nháp đến khi người duyệt. |
| Thiếu phương thức thanh toán trước 1/1/2027 | [Chưa chắc], có thể chặn bài | Như Decision Hook; một lần thêm thẻ cho Developer Space là đủ nếu chung space. |
| Bạn phải làm các bước chờ cho cả hai app cùng ngày 20 đến 22/12 | Cao | Quyết định 6: giao bớt bước của Launch Control cho người trong team. |

### 2.11 Quyết định còn mở (chưa chốt, chờ bạn)

1. **Forge LLM cho Launch Control.** Bật: phân loại F2 và tài liệu F5 sinh ở backend, có trên bảng, tốn phí nhỏ. Tắt: F5 dùng template điền sẵn, bản viết hay hơn chỉ có trong Rovo chat (F6). Cần chốt trước 19/12; nếu bật, thêm module `llm` trước khi tạo link.
2. **Có giữ Confluence (F7) không.** Chờ kết quả spike 401 và cách link Sharing xử lý Confluence tùy chọn.
3. **Có giữ JSM (F8, F9) không.** Làm demo mạnh hơn (khách thật bị ảnh hưởng) nhưng phụ thuộc JSM trên site giám khảo.
4. **Site dev:** dùng chung one-atlas-hlkp với Decision Hook hay team Launch Control tự tạo site riêng (mỗi tài khoản 1 site Codegeist).
5. **Cách chuyển code sang nơi deploy:** tải file từ thư mục dự án ở đây, hay gắn một repo GitHub để đẩy code lên.
6. **Ai làm các bước chờ và ai đại diện nộp bài** cho Launch Control (Developer Space nào sở hữu app, ai tạo link, ai bấm nộp Devpost).
7. **Danh sách bộ phận mặc định:** support, sales, marketing, docs, legal; có thêm customer success không.

---

## 3. Những việc người dùng tự thao tác

| # | Việc | Khi nào | Vì sao phải là bạn |
|---|---|---|---|
| 1 | Trả lời 7 quyết định ở mục 2.11 (tối thiểu 4, 5, 6 ngay hôm nay) | 17/12 | Lựa chọn của đội |
| 2 | Đăng ký Codegeist trên Devpost (người đại diện của bài này, nếu khác bạn) | Ngay | Đồng ý luật cuộc thi |
| 3 | Chạy `forge create`/`forge deploy`/`forge install` cho từng bản code (Claude Code có `FORGE_EMAIL`, `FORGE_API_TOKEN`, hoặc máy bạn) | Mỗi lần có bản mới | Cloud ở đây không tới được Atlassian và không giữ token an toàn |
| 4 | Chấp nhận scope khi cài app; bật Rovo agent nếu site yêu cầu | Mỗi lần cài | Cấp quyền |
| 5 | Nếu bật Forge LLM: thêm phương thức thanh toán (Developer Space > Settings > Billing Console > Payment methods), nếu chưa thêm cho Decision Hook | Trước 19/12 | Chi tiền |
| 6 | Chuẩn bị site Atlassian thứ hai để test link (dùng chung với lần test Decision Hook được) | Trước 20/12 | Tạo site/tài khoản |
| 7 | Distribution > Edit > **Sharing**, tạo link 1 lần | 20/12 | Thao tác trên tài khoản developer |
| 8 | Duyệt README, mô tả Devpost, bài bonus Agents, kịch bản video | 21/12 | Duyệt nội dung |
| 9 | Quay hoặc duyệt video, upload YouTube public | 22/12 | Đăng công khai |
| 10 | Điền và bấm nộp form Devpost (Business Teams, bonus Agents) | Trước 20:00 22/12 | Cam kết tác quyền và nộp bài |
| 11 | Không deploy lại production sau khi nộp cho đến khi có kết quả | Sau 22/12 | Giữ link chấm ổn định |
