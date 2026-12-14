# Phân tích voice-factory — worker chạy liên tục và SQLite khi tách 2 máy

Ngày: 14/12/2026. Nguồn: repo `thanhhocse96/voice-factory`, commit `7f9ee3a` ("update vbee v5 from ai agent"), đọc mã nguồn trực tiếp: `gateway/src/server.js`, `gateway/src/config.js`, `gateway/src/infrastructure/db/sqlite.js`, `gateway/src/application/queue-service.js`, `gateway/src/application/job-runner.js`, `docs/design/08_usable-build-and-distributed-deployment.md`, `docs/milestones/M2_013_*.md`. Không chạy mã của repo trong lần phân tích này.

Bối cảnh người dùng xác nhận 14/12/2026: sẽ mua duy trì để giữ điểm nên không có áp lực hạn chót; yêu cầu thật là worker chạy liên tục kể cả khi người dùng ngủ; worker và client có thể cùng một máy hoặc tách hai máy.

## 1. Repo hiện tại đã có gì

VoiceFactory là ứng dụng local-first: Tauri shell + Gateway Node.js + hàng đợi SQLite WAL (`node:sqlite`, Node 24+) + adapter Vbee qua trình duyệt Brave/CDP. Gateway là tiến trình duy nhất mở cơ sở dữ liệu; `JobRunner` poll hàng đợi mỗi 1 giây (`WORKER_POLL_MS`), cờ `processing` bảo đảm một job tại một thời điểm, `pickPendingJob()` lấy job `pending` ưu tiên cao nhất và chuyển trạng thái bằng UPDATE có điều kiện `WHERE status='pending'`.

Tách hai máy đã được thiết kế (design/08 Phase D) và triển khai một phần (M2_013): token Bearer (`GATEWAY_AUTH_TOKEN`), CORS, UI settings lưu `gatewayBaseUrl`/`gatewayToken`, Tauri remote mode không tự khởi động gateway/browser local, kết nối qua Tailscale. Phần chưa kiểm chứng: máy thứ hai thật và Tailscale thật (D.5/D.6), Tauri GUI trên Windows.

## 2. SQLite khi worker và client ở hai máy: không chia sẻ file, chia sẻ API

Câu trả lời ngắn: **file SQLite chỉ nằm trên máy worker/backend, trên đĩa local, và client không bao giờ mở file đó.** Client ở máy thứ hai nói chuyện với Gateway qua HTTP API có token; Gateway là chủ duy nhất của cơ sở dữ liệu. Đây đúng là kiến trúc design/08 đã chốt, và là đáp án đúng — không cần đổi cơ sở dữ liệu.

Lý do không chia sẻ file `.db` qua SMB/OneDrive/NFS: SQLite dựa vào khóa file của hệ điều hành local; qua mạng, khóa không đáng tin, WAL (`-wal`, `-shm`) không đồng bộ nguyên tử, hai máy cùng ghi sẽ hỏng dữ liệu hoặc mất giao dịch. Design/08 đã ghi rõ rủi ro OneDrive (R3) và quy tắc DB/tmp/WAL luôn ở đĩa local máy backend, chỉ copy file audio hoàn tất sang OneDrive. Quy tắc đó áp dụng nguyên vẹn cho mọi thư mục đồng bộ/chia sẻ.

Hệ quả thực tế khi tách máy:

- Máy worker: Gateway + SQLite + Brave/CDP + thư mục audio local. Máy này phải thức khi cần chạy qua đêm; tắt chế độ ngủ của hệ điều hành, chỉ tắt màn hình.
- Máy client: Tauri remote mode hoặc trình duyệt, gửi job và nghe audio qua `/api/audio/:filename` trên Tailscale. Client tắt/ngủ không ảnh hưởng worker.
- `file_path` tuyệt đối trong `tts_queue`/`audio_assets` chỉ có nghĩa trên máy worker; client phải dùng `relative_path` + HTTP. Schema đã có cả hai cột, cần kỷ luật không lộ đường dẫn tuyệt đối ra API cho client.
- Sao lưu: copy file `.db` khi Gateway đang chạy phải dùng `VACUUM INTO` hoặc API backup của SQLite, không copy thô kèm WAL đang mở.

Khi nào mới cần rời SQLite: nhiều worker ghi đồng thời trên nhiều máy, hoặc client cần ghi trực tiếp không qua Gateway. Cả hai đều không nằm trong nhu cầu hiện tại — một worker, một Gateway, nhiều client đọc/gửi qua API là đúng vùng SQLite WAL xử lý tốt. Nếu sau này cần nhiều worker, bước nhảy là Postgres, không phải chia sẻ file SQLite.

## 3. Khoảng trống cho worker chạy liên tục qua đêm

Mã hiện tại chạy được liên tục khi mọi thứ suôn sẻ, nhưng chưa tự hồi phục khi có sự cố giữa chừng:

1. **Job dở dang không bao giờ được nhặt lại.** `pickPendingJob()` chỉ lấy `pending`; `retryJob()` chỉ nhận `failed`/`failed_file_lock`/`cancelled`. Nếu worker chết, mất điện, hoặc Brave treo khi job đang ở `typing_delay`/`submitting`/`downloading`, job đó kẹt vĩnh viễn và hàng đợi phía sau vẫn chạy nhưng job kẹt bị bỏ quên. Đây là khoảng trống lớn nhất cho chạy qua đêm.
2. **Không có lease/heartbeat.** Không phân biệt được "job đang chạy thật" với "job của worker đã chết".
3. **Lỗi là `failed` ngay, không backoff.** Lỗi tạm thời (mạng, captcha, session hết hạn) cần chờ và thử lại có giãn cách; lỗi cứng cần dừng sau số lần thử tối đa thay vì lặp cả đêm.
4. **Không có khóa chống trùng.** Gửi lại cùng nội dung + giọng sẽ tạo job mới và tốn điểm lần nữa; với bể điểm cũ là tài sản chính, đây là rò rỉ trực tiếp.
5. **Thiếu sổ chi phí theo bể điểm.** Schema chưa ghi điểm đã tiêu và thuộc bể nào (gói cũ hay VIP+), nên không đối soát được với số dư Vbee.
6. **Pragma chưa đủ cho ghi đồng thời API + worker:** đã có WAL và `synchronous=NORMAL`, còn thiếu `busy_timeout` và `foreign_keys=ON`.

## 4. Module bổ sung đã dựng

`src/queue-recovery.mjs` trong gói `vbee-playwright-controller` bổ sung đúng các khoảng trống trên, tương thích schema `tts_queue` hiện tại, nâng cấp tại chỗ bằng `ensureRecoverySchema()` (thêm cột, không phá dữ liệu cũ):

- Cột mới: `lease_owner`, `lease_expires_at`, `heartbeat_at`, `next_attempt_at`, `idempotency_key` (unique), `cost_points`, `point_pool`.
- `claimNextJob()`: nhận job nguyên tử trong `BEGIN IMMEDIATE` — job `pending` đến hạn, hoặc job đang chạy mà lease đã hết hạn (worker cũ đã chết) thì thu hồi và tăng `retry_count`.
- `heartbeat()`: worker gia hạn lease khi job dài.
- `failJob()`: backoff lũy thừa tối đa 30 phút, quá số lần thử thì đỗ ở `failed` chờ người xử lý.
- `countStaleJobs()`: quét lúc khởi động để báo cáo job dở dang.
- `poolSummary()`: sổ chi phí theo bể điểm và trạng thái.
- `idempotencyKey()`: khóa SHA-256 từ nội dung + giọng + tốc độ + chế độ.

Kiểm chứng: 4 test mới (nhận/heartbeat/hoàn tất, thu hồi job stale sau khi lease hết hạn, backoff rồi đỗ, khóa chống trùng ổn định) cùng 4 test cũ, tổng 8/8 đạt trên `node:sqlite` in-memory. Chưa tích hợp vào Gateway thật của voice-factory và chưa chạy qua đêm thật; bước tích hợp là thay `pickPendingJob()`/`markStatus()` trong `JobRunner` bằng claim/heartbeat/complete/fail của module này, giữ nguyên adapter và FileService.

## 5. Kết luận

Cùng một máy: kiến trúc hiện tại đúng, chỉ cần bổ sung khôi phục hàng đợi để chạy qua đêm an toàn. Hai máy: giữ nguyên SQLite trên máy worker, client đi qua API token trên Tailscale như Phase D đã dựng; tuyệt đối không chia sẻ file `.db`. Việc còn lại theo thứ tự: tích hợp module khôi phục vào `JobRunner`, kiểm chứng Tauri remote mode trên máy thứ hai thật, rồi chạy thử một đêm với hàng đợi thật và đối soát điểm tiêu theo bể.
