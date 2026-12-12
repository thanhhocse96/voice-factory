# F1_000 — Phản biện plan studio control mode

Slice này nằm ngoài checklist M2 hiện tại. Người dùng yêu cầu phản biện plan trước, rồi mới code theo bản đã sửa. Tài liệu này là bản phản biện để đối chiếu, không phải checklist milestone.

## Kết luận ngắn

Plan gốc đúng hướng (hai mode thật + fake, chọn trên client, lưu trên dòng job, router nằm ngoài JobRunner). Một quy tắc phải đổi vì nó làm hỏng người đang chạy `VBEE_ADAPTER=vbee-preview`. Vài quy tắc được siết thêm cho khớp code hiện tại. Không có điểm nào bị bỏ.

| # | Claim trong plan gốc | Verdict |
| --- | --- | --- |
| 1 | Thiếu `control_mode` thì mặc định `fake` | **change** |
| 2 | `ui_control` không áp `voice_code` / `speed` | **keep** (ghi hint) |
| 3 | Trần 800 ký tự và timeout gõ là lỗi cứng | **keep** |
| 4 | Một page dùng chung + mutex | **keep**, chỗ gắn mutex thì **change** |
| 5 | Test cấm `pressSequentially` phải tách mode | **keep** |
| 6 | `ensureColumn`, dòng cũ thành `fake` | **keep** |
| 7 | Không thêm settings endpoint | **keep** |
| 8 | Router ngoài JobRunner; mode lạ không rơi xuống fake | **keep**, bịt thêm lỗ `createFakeAsset` |
| 9 | Selector studio là giới hạn đã biết | **keep** |
| 10 | Đụng invariant `[manual]` thì viết tension | **change** (có đụng, không sửa `[manual]`) |

## 1. Thiếu `control_mode` mặc định fake

**Claim.** Request không gửi mode thì lưu `fake`.

**Evidence.** `gateway/src/server.js` (`createVbeeAdapter`) chọn cả đường synthesize theo `VBEE_ADAPTER`. `vbee-preview` thì mọi job đi `VbeePreviewAdapter.synthesize()` — đúng flow M2_019 (token trong page + `requestPreviewSynthesis`). `gateway/src/application/job-runner.js` không có nhánh theo job. Client `public/app.js` `addQueue` cũng không gửi mode.

Nếu field thiếu luôn thành `fake`, người đang chạy `VBEE_ADAPTER=vbee-preview` và POST `/api/queue` như cũ sẽ nhận file fake thay vì audio studio, mà không có lỗi.

**Verdict: change.**

**Code làm theo.** Field thiếu hoặc rỗng không có nghĩa là luôn `fake`:

- `VBEE_ADAPTER=vbee-preview` → lưu `request_injection` (đúng đường synthesize hiện tại).
- Mọi giá trị env khác, kể cả mặc định `fake` → lưu `fake`.

Dòng DB cũ không có cột vẫn thành `fake` (điểm 6). Đó là dữ liệu lịch sử, không phải request mới.

Client: chưa có `vf.controlMode` thì không tự gửi `fake` trước khi biết health. Submit trước khi có `/health` thì bỏ field để server áp quy tắc trên. Khi đã có health, select hiện cùng mặc định đó. Người dùng đổi select thì ghi `localStorage` và gửi `control_mode`. Response job trả mode đã lưu, client ghi lại mode đó.

## 2. `ui_control` bỏ qua voice và speed của job

**Claim.** Giọng lấy từ thứ đang chọn trên studio. Hỏi liệu như vậy còn đúng “điền text và bấm preview” không.

**Evidence.** `docs/milestones/M2_014_voice-speed-selection-investigation-deferred.md`: DOM không có `voice_code` trên hàng giọng; click ô tốc độ bị dialog chặn. `docs/design/12_voice-selection-api-vs-dom-and-feature-gaps.md` chốt chọn giọng bằng API, không bằng DOM. Flow M2_019 gửi `voice_code` và `speed` trong frame SYNTHESIS — đó là `request_injection`, không phải click UI.

“Điền text và bấm preview” vẫn đúng nếu chỉ gõ nội dung và bấm `#try-listening`. Áp giọng qua DOM vẫn không an toàn.

**Verdict: keep.**

**Code làm theo.** `ui_control` không đụng picker giọng hay ô tốc độ. `voice_code` và `speed` vẫn lưu trên dòng job nhưng không được đẩy vào trang. Metadata có `voiceSource: studio-ui-selection`. Hint trên form queue nói rõ: mode này dùng giọng và tốc độ đang chọn trên studio, và từ chối text quá 800 ký tự. `request_injection` vẫn gửi `voice_code` và `speed` như M2_019.

## 3. Trần 800 ký tự và timeout gõ

**Claim.** Giữ lỗi cứng, không dùng chúng làm lý do xóa mode.

**Evidence.** Plan và yêu cầu đã khóa. Code cũ (`git` `ecb609b`, `defaultInjectPreviewText`) gõ `pressSequentially` delay 20 nhưng không có trần và không có timeout riêng. M2_010 ghi nhận gõ có thể treo giữa chừng vì player còn sót.

**Verdict: keep.**

**Code làm theo.** Trên 800 ký tự thì job fail ngay, message bảo dùng `request_injection`, và không mở page. Timeout gõ là `min(30000, 20 * length + 5000)`. Hết giờ thì lỗi stall, không nuốt. Nút `#try-listening` không bấm được trong 30s thì lỗi riêng, không tạo asset fake.

## 4. Một page và mutex

**Claim.** Một `BrowserService` dùng chung, thêm mutex. Phải xác nhận `withPage` đang không khóa.

**Evidence.** `gateway/src/infrastructure/browser/adapters/playwright-cdp.js` `withPage` (khoảng dòng 59–72) không có khóa. `connect()` giữ `this.browser` và không mở browser mới nếu đã nối. `gateway/src/infrastructure/browser/browser-service.js` `withPage` chỉ gọi thẳng adapter. JobRunner có `processing` nên hai job không chạy cùng lúc, nhưng `GET /api/voices` gọi `withPage` trong lúc job đang giữ page.

**Verdict: keep** một page và một cặp adapter. **Change** chỗ đặt khóa: khóa ở `BrowserService.withPage`, không thêm `connectOverCDP` thứ hai trong service.

**Code làm theo.** Mutex xếp hàng các lần `withPage`. `connect()` vẫn chỉ nằm trong adapter và vẫn trả browser đã cache. Catalog và synthesize dùng cùng một `BrowserService`.

## 5. Test cấm `pressSequentially`

**Claim.** Đổi test đang cấm gõ phím toàn cục để `request_injection` vẫn cấm phím, còn `ui_control` test riêng. `ensureStudioPage` không được gõ.

**Evidence.** `gateway/src/vbee/adapters/vbee-preview.test.js` chỉ cấm `pressSequentially` trong hai test của `synthesize()`: `ensureStudioPage` và `requestPreviewSynthesis`. Không có test quét cả file. `defaultEnsureStudioPage` hiện không gõ. Bản cũ trước M2_019 có `clearEditorBeforeReload` gõ Control+A/Delete trước reload — không được đưa lại.

**Verdict: keep.**

**Code làm theo.** Hai test cũ vẫn khóa đường `request_injection` / `ensureStudioPage`. Test `ui_control` mới kỳ vọng `pressSequentially` delay 20, và kỳ vọng đường đó không gọi `addInitScript`, `page.evaluate`, hay `requestPreviewSynthesis`.

## 6. SQLite không có framework migration

**Claim.** Dùng `openDatabase` + `ensureColumn`. Dòng cũ thành `fake`.

**Evidence.** `gateway/src/infrastructure/db/sqlite.js` chỉ có `CREATE TABLE IF NOT EXISTS`. Không có thư mục migration. `CREATE TABLE IF NOT EXISTS` không thêm cột cho file DB đã tồn tại.

**Verdict: keep.**

**Code làm theo.** Schema mới có `control_mode TEXT NOT NULL DEFAULT 'fake'`. `ensureColumn` chạy sau schema. DB cũ nhận cột đó, dòng đã có nhận `fake`. Khác với điểm 1: request mới thiếu field thì theo `VBEE_ADAPTER`; dòng đã nằm trong DB trước khi có cột thì `fake`.

## 7. Không có settings endpoint

**Claim.** Mode là field của `POST /api/queue`.

**Evidence.** `gateway/src/api/routes.js` không có route settings. Client đã lưu token Gateway ở `vf.gatewayToken` trên Connection panel. Yêu cầu khóa: không thêm ô API key Vbee, không ghi token Gateway vào `window.__vbeeToken` hay frame INIT.

**Verdict: keep.**

**Code làm theo.** Chỉ `POST /api/queue` nhận `control_mode` hoặc `controlMode`. `executionMode` và `provider` nếu có thì bỏ qua, không 400, không lưu. `POST /api/settings` vẫn 404. Select nằm trên form queue, không nằm panel Connection.

## 8. JobRunner không import Playwright / DOM / SQLite

**Claim.** Router ở ngoài JobRunner. Mode runtime lạ làm fail job, không rơi xuống fake.

**Evidence.** `gateway/src/application/job-runner.js` hiện gọi một `vbeeAdapter.synthesize`. Nếu result không có audio thì `createFakeAsset`. Adapter thật mà trả rỗng (hoặc mode không có strategy) sẽ tạo file fake — trái yêu cầu “browser unavailable thì fail, không tạo asset fake”.

**Verdict: keep** router ngoài runner. **Change** lỗ rơi xuống fake asset: chỉ strategy `fake` được `allowFakeAsset`. Mode lạ hoặc mode thật không có audio thì `failed`.

**Code làm theo.** `gateway/src/application/control-mode-router.js` tạo map `fake` / `request_injection` / `ui_control`. JobRunner chỉ `strategies[job.control_mode]`. JobRunner không import Playwright, `vbee-preview`, hay `node:sqlite`.

## 9. Selector studio là giới hạn đã biết

**Claim.** `#editor-wrapper`, `#try-listening`, `reload-prev-session` có thể gãy, không phải lý do bỏ mode.

**Evidence.** Các selector này đã được xác nhận trên session thật ở M2_008–M2_011. M2_010 ghi mobile URL `/m/` không có `#editor-wrapper`. Không có contract ổn định từ Vbee.

**Verdict: keep.**

**Code làm theo.** `ui_control` dùng đúng các selector đó. URL chứa `/m/` hoặc thiếu `#editor-wrapper` thì fail rõ. Không thêm vòng reload, không `networkidle`. Giới hạn ghi trong doc triển khai.

## 10. Invariant `[manual]`

**Claim.** Nếu code làm hỏng invariant tay thì viết tension, không sửa `[manual]`.

**Evidence.**

- `.context/modules/TTS_PROVIDER_ADAPTERS.md`: worker phải delay theo profile WPM 40–70; JobRunner phải route theo execution-mode handler, không hard-code nhánh preview/official.
- `.context/modules/BROWSER_SERVICE.md`: M2 bắt đầu bằng CDP health, “chưa” connect page. Code M2_019 đã connect page từ trước. Slice này thêm gõ phím.
- Delay 20ms là yêu cầu đã khóa, nhanh hơn nhiều so với 40 WPM.

**Verdict: change** so với plan nếu plan định lặng lẽ trái manual. Không sửa đoạn `[manual]`. Ghi `.context/TENSIONS_OPEN.md`. Mức không chặn: người dùng đã khóa delay 20 và trục `control_mode`, và bảo code sau phản biện.

**Code làm theo.** `ui_control` vẫn delay 20 vì yêu cầu khóa. Router theo `control_mode`, không triển khai `POST /api/v1/tts` và không đổi tên `ui_control` thành official download. `executionMode` metadata của hai mode thật vẫn là `vbee_preview_download`.

## Quy tắc đã đóng băng

Bản code và `docs/design/13_studio-control-mode.md` theo đúng các verdict trên. Điểm 1 và lỗ `createFakeAsset` ở điểm 8 là chỗ code khác plan gốc.
