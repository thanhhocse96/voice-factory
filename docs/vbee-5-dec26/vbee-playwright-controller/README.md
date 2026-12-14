# Bộ điều khiển Vbee 5.0 Beta (lai: API chính thức + Playwright)

Khung điều khiển dựa trên báo cáo kiểm chứng ngày 14/12/2026
(`../vbee-5-beta-controller-report-2026-12-14.md`).

## Lý do xây dựng repo

Tài khoản có hai bể điểm: 3.000.000 điểm gói VIP+ hiện tại dùng được
cho API, và 10.589.911 điểm gói cũ không hỗ trợ API, không dùng cho
giọng nâng cao trở lên, hết hạn 24/02/2027. Người dùng đã hỏi Vbee
chuyển điểm gói cũ sang API và bị từ chối. Vì vậy repo này tồn tại để
**tiêu hết bể điểm cũ qua giao diện Studio trước hạn**, thay vì để nó
hết hạn vô ích, đồng thời giữ bể 3 triệu điểm API cho việc thật cần API.

Người dùng xác nhận sẽ mua duy trì để giữ điểm, nên không có áp lực
hạn chót; yêu cầu thật là worker chạy liên tục, kể cả khi người dùng
ngủ. Vì vậy hàng đợi cần lease/heartbeat, khôi phục job dở dang sau
khi worker chết, backoff khi lỗi và khóa chống trùng để không tốn
điểm hai lần cho cùng một nội dung (xem `src/queue-recovery.mjs`).

## Kiến trúc

- **Playwright qua giao diện Studio là đường chính** (`src/controller.mjs`)
  để tiêu điểm gói cũ: đăng nhập thủ công một lần, chọn giọng cơ bản,
  nghe thử, tạo audio, tải file. Neo theo aria-label đã kiểm chứng,
  không theo tọa độ.
- **Nghe thử miễn phí là bước thăm dò trước khi tốn điểm**: kiểm tra
  phát âm, giọng, và những đoạn văn bản nhạy cảm có nguy cơ bị chặn
  bởi bộ lọc từ ngữ của nền tảng, trước khi quyết định tạo thật.
- **API chính thức là đường dự trữ** (`src/official-api.mjs`) cho
  realtime, giọng nâng cao và tích hợp hệ thống, trong hạn mức
  3.000.000 điểm/năm của gói VIP+. Token/App-Id đọc từ biến môi trường
  `VBEE_API_TOKEN`/`VBEE_APP_ID`, không ghi vào file, không in ra log.
- **Quan sát API chỉ đọc**: controller ghi lại method/host/path/status
  của lưu lượng `/synthesis` và `/requests` để đối chiếu trạng thái.
  Không đọc, không lưu, không in token, cookie hay URL ký tạm.
- **Chốt chi phí**: lệnh tạo qua UI từ chối bấm nếu chi phí trên bộ đếm
  không khớp đúng `--confirm-cost`. Điểm là tiền thật.

## Cài đặt

```powershell
cd vbee-playwright-controller
npm install
npx playwright install chromium
copy config.example.json config.json
```

## Đăng nhập một lần (thủ công)

```powershell
npm run login
```

Trình duyệt mở với profile riêng tại `.profile/`. Đăng nhập bằng tay;
phiên được giữ trong profile đó. Không tự động hóa thông tin đăng nhập,
không mở cổng debug ra ngoài máy.

## Nghe thử (miễn phí)

```powershell
node src/cli.mjs preview --text "Xin chào, đây là đoạn nghe thử." --voice "HN - Ngọc Huyền"
```

Luồng: nhập văn bản → đọc bộ đếm ký tự/chi phí → bôi đen → bấm nút
nổi "Nghe thử" → chờ qua trạng thái "Đang tạo bản nghe thử…".

## Tạo audio qua giao diện (tốn điểm)

```powershell
node src/cli.mjs create --text "Nội dung cần đọc." --voice "HN - Ngọc Huyền" --confirm-cost 31
```

`--confirm-cost` phải khớp đúng số điểm bộ đếm hiển thị, nếu không
controller dừng trước khi bấm. Xong việc, file tải về `downloads/`.
Lưu ý một số giọng có phụ phí theo ký tự; luôn đọc lại bộ đếm sau
khi đổi giọng.

## API chính thức

Hợp đồng đã kiểm chứng từ https://vbee.vn/api-docs ngày 14/12/2026
và đã điền sẵn trong `config.example.json`:

- Base: `https://api.vbee.vn/v1`
- Xác thực: header `Authorization: Bearer <token ứng dụng>` và
  `App-Id: <app id>`
- Batch: `POST /tts` với `mode: "async"` và `webhookUrl` bắt buộc,
  văn bản tối đa 100.000 ký tự
- Realtime: `POST /tts` với `mode: "sync"`, tối đa 300 ký tự, trả
  thẳng byte audio, tốn điểm như lần tạo thường
- Trạng thái: `GET /tts/requests/{requestId}`; liên kết audio chỉ có
  hiệu lực **3 phút** sau khi hoàn thành nên controller tải ngay
- Danh sách giọng: `GET https://vbee.vn/api/public/v1/voices`, mỗi
  giọng có `credit_factor` là hệ số chi phí theo ký tự

Đặt bí mật qua biến môi trường, không ghi vào file:

```powershell
$env:VBEE_API_TOKEN = "<token ứng dụng>"
$env:VBEE_APP_ID = "<app id>"
node src/cli.mjs api-check
node src/cli.mjs api-voices --limit 20
node src/cli.mjs api-create --text "Xin chào." --voice-code <code> --yes-spend
node src/cli.mjs api-create --text "<văn bản dài>" --voice-code <code> --mode async --webhook-url https://example.com/hook --yes-spend
```

## Kiểm tra khung

```powershell
npm run check
npm test
```

## Rủi ro đã biết

- Layout dịch khi nhập văn bản; panel lịch sử có thể thu gọn theo
  viewport. Neo aria-label chịu được dịch layout, tọa độ thì không.
- Tooltip hướng dẫn và banner quảng cáo phủ giao diện lần đầu;
  controller tự tắt tooltip "Đã hiểu".
- Captcha Turnstile/reCAPTCHA có thể chặn tổng hợp; đi qua giao diện
  để trang tự xử lý trong đúng ngữ cảnh.
- Hạn mức nghe thử miễn phí có thể cạn.
- Sidebar beta chỉ hiện điểm của gói, không phải tổng số dư; đối chiếu
  chi phí bằng bộ đếm trong trình biên tập.
- Nhãn giao diện tiếng Việt có thể đổi giữa các vòng beta; khi gãy,
  sửa `src/selectors.mjs` trước tiên.
