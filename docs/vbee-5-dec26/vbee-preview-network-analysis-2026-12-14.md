# Phân tích lưu lượng mạng khi bấm "Nghe thử" — Vbee Studio

- Ngày giờ bấm: 14/12/2026, 14:06 (Asia/Bangkok, độ phân giải phút)
- Trang: https://studio.vbee.vn/studio/text-to-speech (phiên đã đăng nhập sẵn)
- Câu thử: "Xin chào, đây là đoạn nghe thử." (31 ký tự)
- Giọng: HN - Ngọc Huyền, tốc độ 1x, định dạng mp3
- Không bấm "Tạo audio", không tải file, không mua/nâng cấp. Số điểm không thay đổi sau khi nghe thử (miễn phí, đúng tooltip "Nhấn để nghe thử miễn phí").

## Giới hạn phương pháp — đọc trước

Môi trường trình duyệt dùng để kiểm tra không có panel DevTools/Network, không có nhật ký request và không truy cập được JavaScript/performance entries của trang. Vì vậy đây **không phải bản bắt gói tin (packet capture) thật**: status code, Content-Type, kích thước response, header Range và thời gian từng request không quan sát trực tiếp được.

Báo cáo tách rõ hai lớp bằng chứng:

- **Quan sát trực tiếp:** hành vi giao diện quanh cú bấm.
- **Suy ra từ mã client công khai:** chuỗi request mà bundle hiện tại của trang (`main.283039b5.chunk.js`, theo `asset-manifest.json`) được lập trình để thực hiện khi bấm nút này. Các trường chỉ bản capture thật mới chứng minh được đều ghi "chưa quan sát".

Không có token, cookie, giá trị chữ ký URL, session hay mã định danh người dùng nào trong báo cáo này; chỉ ghi host/path và tên trường/tham số.

## 1. Quan sát trực tiếp quanh cú bấm

- Nút "Nghe thử" ban đầu bị vô hiệu với tooltip "Bôi đen để nghe thử"; sau khi bôi đen câu thử, nút bật với tooltip "Nhấn để nghe thử miễn phí".
- Bấm một lần; không xuất hiện hộp xác nhận trừ điểm/credit.
- Ngay sau cú bấm, thanh phát ở dưới hiện nhãn "Nghe thử / HN - Ngọc Huyền", trạng thái tải 00:00 / 00:00, điều khiển bị vô hiệu.
- Ít lâu sau (vẫn trong phút 14:06), trình phát hiện thời lượng 00:02, vị trí phát tiến tới khoảng 1,55 giây rồi kết thúc và trở về nút phát. Tức một đoạn nghe thử khoảng 2 giây đã được tổng hợp và phát hết.
- Số điểm không đổi; không có mục mới trong danh sách chuyển đổi. Chỉ báo lưu nháp "Đang lưu..." đã có từ trước cú bấm (tự lưu nháp, không liên quan nghe thử).
- Không đo được độ trễ từ cú bấm tới tiếng đầu tiên (dấu thời gian chỉ tới phút; toàn bộ chu trình tải và phát xong trong cùng một phút).

## 2. Chuỗi request quanh cú bấm (suy ra từ mã client, theo thứ tự)

Status, Content-Type, kích thước, header Range và thời gian từng request: **chưa quan sát** ở mọi dòng.

| # | Bước | Host + path / kênh | Chi tiết (chỉ tên trường) |
|---|------|--------------------|---------------------------|
| 0 | Media fetch (phần tử audio) | `studio.vbee.vn/audios/silence.mp3` | Handler của cú bấm đầu tiên gán file im lặng này làm `src` và phát, để mở khóa autoplay trước khi tổng hợp. Có thể lấy từ cache. |
| 1 | Lấy token chống bot (có điều kiện) | Nhà cung cấp captcha bên thứ ba (reCAPTCHA và/hoặc Cloudflare Turnstile, tùy feature flag) | Mã chờ token captcha trước khi mở socket; lần bấm này có phát sinh request hay không: chưa quan sát. |
| 2 | Kết nối WebSocket | `wss://vbee.vn/api/v1/synthesis/demo` | Hằng số `TTS_SYNTHESIS_URL` trong bundle. Đây là kênh tổng hợp cho nghe thử ("demo"), tách khỏi chuyển đổi toàn bài. |
| 3 | WebSocket gửi (JSON) | Cùng socket | `{type:"INIT", accessToken:[đã ẩn]}`. Sau đó gửi `{type:"PING"}` mỗi 5.000 ms khi socket còn mở. |
| 4 | WebSocket nhận rồi gửi (JSON) | Cùng socket | Sau phản hồi INIT của server, client gửi `{type:"SYNTHESIS", payload:{text, voiceCode, speed, audioType, volume, clientPause, bitrate}, accessToken:[đã ẩn], recaptchaToken:[đã ẩn], turnstileToken:[đã ẩn]}`. Lần bấm này: text là câu thử 31 ký tự, voiceCode tương ứng HN - Ngọc Huyền (`hn_female_ngochuyen_full_48k-fhg`), speed 1, audioType mp3. |
| 5 | WebSocket nhận (JSON) | Cùng socket | `{type:"SYNTHESIS", result:{status:"IN_PROGRESS", requestId:[không ghi]}}`. Mã cũng xử lý `{type:"STREAM_REQUEST", result:{streamAudios:[{index, subIndex, audioLink, phrases}]}}` cho chế độ nghe thử streaming khi feature flag bật; lần bấm ngắn này có frame STREAM_REQUEST hay không: chưa quan sát. |
| 6 | WebSocket nhận (JSON) | Cùng socket | `{type:"SYNTHESIS", result:{status:"SUCCESS", ...}}` — suy ra đã xảy ra vì trình phát có audio 2 giây và phát hết; bản thân frame không bắt được. Khi SUCCESS, client còn gửi `{type:"GET_REMAINING_PREVIEW"}` để kiểm tra hạn mức nghe thử miễn phí. |
| 7 | Sự kiện analytics | Pipeline analytics (đích chưa quan sát) | Khi SUCCESS, mã bắn sự kiện `Studio_Preview_TTS` với các trường `voice_code`, `characters` (=31), `speed` (=1), `is_streaming`. Đây là request phụ, không mang audio. |
| 8 | HTTP request (fetch/XHR) | API host `https://vbee.vn`; path/method chính xác của lời gọi `getPresignedAudioUrl(requestId)` chưa tìm thấy trong phần bundle đã tra | Response JSON được đọc ở `result.audio`, dự phòng `result.audioLink` — tức một chuỗi URL, không phải audio Base64. |
| 9 | Media fetch (phần tử audio) | Host của URL audio trả về — **chưa quan sát** | URL được gán làm `src` của phần tử audio và phát. Đây là request mang byte âm thanh thật của đoạn nghe thử. Content-Type (kỳ vọng `audio/mpeg`), Content-Length, Range/206: chưa quan sát. |

Lưu lượng phụ: frame PING mỗi 5 giây, thông điệp GET_REMAINING_PREVIEW, analytics Studio_Preview_TTS, có thể có lưu lượng captcha, và tự lưu nháp có từ trước cú bấm. Nghe thử không dùng polling trạng thái; trạng thái về qua WebSocket.

## 3. Request nào mang dữ liệu âm thanh

- WebSocket chỉ mang thông điệp JSON trong mã client (mọi thông điệp đều qua `JSON.parse`; các loại INIT / SYNTHESIS / STREAM_REQUEST / GET_REMAINING_PREVIEW / PING). Không có xử lý frame binary, nên byte âm thanh không đi qua WebSocket.
- Audio được giao dưới dạng URL: hoặc `streamAudios[].audioLink` (chế độ streaming), hoặc `result.audio` / `result.audioLink` từ `getPresignedAudioUrl` (không streaming). Trình phát gán URL đó làm `src` của phần tử audio. Trong đường nghe thử này của bundle không xuất hiện tạo `blob:` URL và không có trường audio Base64.
- Bằng chứng giao diện gắn media fetch đó với cú bấm: trình phát chỉ xuất hiện sau cú bấm, đầu tiên ở trạng thái tải 00:00/00:00, sau đó có thời lượng 00:02 khớp câu 31 ký tự, tiến tới khoảng 1,55 giây rồi kết thúc; số điểm không đổi và không tạo mục chuyển đổi, đúng hành vi nghe thử miễn phí.

Hệ quả cho câu hỏi ban đầu: byte âm thanh **có tải về trình duyệt** qua request media ở bước 9. Vbee không cho lưu file trực tiếp từ nút nghe thử, nhưng dữ liệu vẫn phải xuống client thì mới phát được. Việc không thấy request này trong DevTools nhiều khả năng do bộ lọc tìm kiếm/export bị giới hạn (HAR đã gửi chỉ chứa một request Google Analytics `preview_text`), vì phần tổng hợp đi qua WebSocket JSON và chỉ bước cuối mới là một media fetch tới host của URL có chữ ký — không mang tên "preview" trong URL.

## 4. Host lưu trữ cuối cùng của file nghe thử

Chưa quan sát trực tiếp: URL nghe thử tạo ra không lộ trên giao diện, và môi trường kiểm tra không đọc được `src` của phần tử audio hay nhật ký mạng, nên host, path và tên tham số chữ ký của file nghe thử thật vẫn chưa biết.

Những điều nói được mà không suy diễn:

- Hàm phía client tên là `getPresignedAudioUrl`, cho thấy liên kết lưu trữ đối tượng có chữ ký tạm thời (presigned URL). Tên/giá trị tham số chữ ký không nhìn thấy và không ghi ở đây.
- Tài nguyên tĩnh liên quan trong cùng bundle cho thấy Vbee dùng Amazon S3 vùng ap-southeast-1 cho dữ liệu studio (bucket `vbee-studio-data` và `vbee`, ví dụ ảnh đại diện giọng) và domain media riêng `media-frontend.vbee.vn` cho file mp3 mẫu giọng thu sẵn (ví dụ `/audios/samples/ngoc-huyen.mp3`). Đây là tài nguyên mẫu/tĩnh, không phải bằng chứng nơi phục vụ audio nghe thử tạo ra. Không tìm thấy host CloudFront trong phần bundle đã tra.
- File nghe thử đến trực tiếp từ S3, từ domain CDN của Vbee đứng trước S3, hay từ host khác: chưa xác định được từ bằng chứng hiện có.

## 5. Chưa quan sát — cần bản capture thật

- Method/status/Content-Type/Content-Length/kích thước truyền của từng request; request Range và response 206 của file audio; thời gian chính xác và độ trễ bấm-tới-tiếng.
- Số lượng/kích thước frame WebSocket; có dùng STREAM_REQUEST streaming hay không.
- Path/method chính xác của endpoint `getPresignedAudioUrl`; host/path/tên tham số chữ ký của URL audio nghe thử.
- Đích của request captcha/analytics; các request không liên quan cú bấm (tải trang, tự lưu nháp, thông báo).

Để lấy các dữ kiện trên, cần lặp lại cú bấm với DevTools Network/WS hoặc proxy capture (ví dụ export HAR toàn bộ, không lọc) trong môi trường cho phép, và ẩn Authorization/accessToken, cookie cùng giá trị chữ ký URL trước khi lưu/chia sẻ.

## 6. Liên quan: chặn DevTools và HAR trước đó

- Kiểm tra trước đó trên cùng trang không tìm thấy cơ chế chống DevTools kiểu trang xem phim trong các bundle chính: không vòng lặp `debugger`, không phát hiện DevTools mở bằng kích thước cửa sổ, không chặn chuột phải toàn trang, không chặn phím F12. Bảo vệ quan sát được là cổng đăng nhập và Cloudflare Turnstile chống bot.
- HAR người dùng gửi trước đó chỉ chứa một request Google Analytics `preview_text` (POST, 204, response 0 byte) với header CloudFront, không có file audio, host S3 hay request Range. Request đó chỉ ghi nhận sự kiện bấm nghe thử, không mang dữ liệu âm thanh; header CloudFront chỉ cho thấy đường dẫn analytics đi qua CDN của AWS, không chứng minh file nghe thử nằm trên AWS.

## 7. JWT/token có được lưu ở client không

Có. Theo mã client công khai (`main.283039b5.chunk.js`), token được lưu bền ở client trong **cookie đọc được bằng JavaScript**, không chỉ trong bộ nhớ. Hệ xác thực kiểu Keycloak SSO ghi ba cookie với tên dạng:

- `KC_ACCESS_TOKEN_<ENV>`
- `KC_REFRESH_TOKEN_<ENV>`
- `KC_ID_TOKEN_<ENV>`

`<ENV>` là hậu tố môi trường lấy từ cấu hình.

Thuộc tính cookie do chính mã client dựng: `document.cookie = name=value;expires=<date>;domain=<domain Vbee dùng chung>;path=/`. Chuỗi dựng này không có `Secure` hay `SameSite`, và đương nhiên không có `HttpOnly` vì cookie do JavaScript ghi. Cả ba cookie được đặt hạn `now + expiresIn` theo thời hạn trả về từ phản hồi token/refresh, tức cookie refresh token có cùng hạn với access token trong đường mã này, thay vì hạn độc lập dài hơn.

Hệ quả bảo mật: vì ghi/đọc qua `document.cookie`, mọi JavaScript chạy trên trang đều đọc được cả access token, ID token và refresh token, và phạm vi domain dùng chung khiến thiết kế chủ đích cho chúng hiện diện across các subdomain của Vbee. Đây là mức yếu hơn hẳn cookie `HttpOnly`: một lỗ XSS trong phạm vi đó có thể lấy cả ba token, trong đó refresh token đọc được bằng JS là phần tác động lớn nhất.

Ngoài cookie, access token còn có bản sao trong bộ nhớ ứng dụng (Redux auth slice) và được gắn làm header mặc định `Authorization: Bearer <token>` cho API client. Riêng WebSocket nghe thử thì token đi trong trường JSON `accessToken` của thông điệp INIT/SYNTHESIS như đã ghi ở mục 2.

Cấu trúc JWT (ở mức mã): client coi access token là JWT 3 phần, giải mã base64 phần payload ở giữa và đọc các claim gồm `exp`, `session_state`, `sub`, cùng vai trò `realm_access`/`resource_access`. Thuật toán ký (`alg`) và thời hạn `exp - iat` không đọc, vì việc đó đòi truy cập giá trị token thật, ngoài phạm vi kiểm tra này.

Logic refresh: hẹn giờ 5 giây trước `exp` của access token; khi tới hạn (hoặc khi cần), client gọi `POST https://vbee.vn/api/v1/auths/refresh-token` với trường JSON `refreshToken`, nhận về `accessToken`, `refreshToken`, `idToken`, `expiresIn`, ghi lại ba cookie `KC_*` và cập nhật header Authorization. Tức refresh token được xoay vòng mỗi lần refresh. Kiểm tra phiên dùng `GET https://vbee.vn/api/v1/auths/verify` với header Bearer. Đăng xuất xóa các cookie `KC_*` và chuyển tới endpoint đăng xuất SSO.

Nơi lưu khác: localStorage không thấy khóa token trong bundle chính — chỉ có trạng thái giao diện/tính năng (ví dụ `i18nextLng`, `country`, cờ onboarding/banner), dấu vân tay thiết bị (`fingerprint-v2`), mã định danh analytics và cache trình biên tập/timeline. sessionStorage chỉ có cờ analytics/paywall/phiên bản. IndexedDB là kho media cho thumbnail/trích đoạn của trình biên tập dự án. Token captcha (reCAPTCHA/Turnstile) là giá trị tạm trong bộ nhớ, gửi theo từng request, không lưu bền trong mã này.

Giới hạn: cookie `HttpOnly` do server đặt, nếu có, không nhìn thấy từ JavaScript hay mã bundle và không liệt kê được trong môi trường kiểm tra này. Script bên thứ ba (analytics, captcha, ghi phiên) có thể đặt cookie/storage riêng, chưa kiểm kê.

## 8. Tạo audio thật: quan sát và cấu trúc API

Quan sát trực tiếp ngày 14/12/2026: bấm "Tạo audio" một lần lúc 14:11 với đúng câu thử 31 ký tự, giọng HN - Ngọc Huyền, 1x, mp3. Không xuất hiện hộp xác nhận chi phí hay yêu cầu mua/nâng cấp. Nút chuyển sang trạng thái vô hiệu "Đang xử lý". Số điểm giảm ngay đúng 31 điểm. Tới 14:12, danh sách chuyển đổi tăng từ 8 lên 9 mục, mục mới ở trên cùng ghi "Vừa xong • 31 ký tự • 31 điểm • mp3", phát và tải xuống được. Tổng thời gian bấm-tới-hoàn thành trong khoảng một phút ở độ phân giải thời gian hiện có, nhiều khả năng ngắn hơn nhiều. Giao diện danh sách không hiện thời lượng hay dung lượng file. Các mục cũ cho thấy audio tạo ra được giữ tối đa 3 ngày, sau đó phát/tải bị vô hiệu.

Cấu trúc API suy ra từ mã client công khai (môi trường kiểm tra không có panel Network):

- Tạo: `POST https://vbee.vn/api/v1/synthesis` (base axios `https://vbee.vn/api/v1`, timeout 60 giây). Header: `Authorization: Bearer <access token>`, cộng `recaptcha-token` và `turnstile-token` khi lấy được token captcha. Tên trường payload thấy trong mã: `text`, `voiceCode`, `speed`, `clientPause`, `audioType`, `bitrate`, `title`, `pronunciationDict`, và có điều kiện `paragraphs`, `backgroundMusic`, `emphasisIntensity`, `nsw`. Trường response client đọc gồm `requestId`, `title`, `audioType`, `bitrate`, `clientPause`, `pronunciationDict`, `sentences`, `voice`, `text`, `speed`, `emphasisIntensity`.
- Trạng thái/danh sách: `GET https://vbee.vn/api/v1/requests` (tham số query: `search`, `offset`, `limit`, `fields`, `sort`, `startDate`, `endDate`, `status`); `GET /api/v1/requests/{id}`; `GET /api/v1/requests/{id}/progress` cho kiểm tra tiến độ. Trong mã cũng có biến thể v2 của endpoint danh sách/chi tiết (`https://vbee.vn/api/v2/requests...`). Việc hoàn thành của mục này về qua polling tiến độ, làm mới danh sách hay kênh thông báo đẩy: chưa quan sát được, chu kỳ polling chưa xác định.
- URL phát: `GET https://vbee.vn/api/v1/requests/{id}/audio` (chính là `getPresignedAudioUrl` của client), trả về trường URL `audio`/`audioLink`.
- URL tải: `GET https://vbee.vn/api/v1/requests/{id}/audio-download-url`; client kích hoạt tải xuống với tên file gợi ý lấy từ đoạn path cuối của URL trả về. Host file cuối cùng và tên tham số chữ ký không lộ trên giao diện.

Khác biệt với nghe thử: nghe thử dùng `wss://vbee.vn/api/v1/synthesis/demo` với thông điệp JSON INIT/SYNTHESIS/GET_REMAINING_PREVIEW, miễn phí theo hạn mức và không tạo mục danh sách. Tạo thật là REST `POST /api/v1/synthesis`, trừ điểm theo ký tự, tạo bản ghi yêu cầu bền trong danh sách chuyển đổi, phục vụ kết quả qua endpoint URL ký tạm cho phát/tải, giữ khoảng 3 ngày.

## 9. File kết quả (đo trực tiếp từ file tải về)

File đã tải xuống một lần bằng nút tải của mục mới, không tốn thêm điểm, để kiểm tra tên/định dạng/dung lượng. Tên file theo mẫu `xin_chao_day_la_doan_nghe_thu_<uuid>.mp3`, tức slug của nội dung cộng một UUID.

Thông số đo bằng ffprobe trên chính file đó:

- Định dạng: MP3 (MPEG Audio Layer III), có header ID3v2.4
- Dung lượng: 36.824 byte
- Thời lượng: 2,273 giây
- Bitrate: 128 kbps
- Tần số lấy mẫu: 44.100 Hz
- Kênh: 1 (mono)
- Thẻ encoder trong ID3: `Lavf60.16.100` (thư viện libavformat của FFmpeg), cho thấy file được đóng gói/mã hóa bằng FFmpeg phía server

Lưu ý: mã giọng chứa dấu `48k` (`hn_female_ngochuyen_full_48k-fhg`) gợi ý mô hình giọng 48 kHz, nhưng file giao ra đo được là 44,1 kHz.

## 10. Kiểm tra lại chặn DevTools trong phiên đã đăng nhập

Kiểm tra lại quanh luồng tạo audio ngày 14/12/2026:

- Chuột phải trong vùng biên tập và trên dòng chuyển đổi mới: không xuất hiện menu tùy chỉnh, cảnh báo, làm mờ hay chuyển hướng. Menu gốc của trình duyệt, nếu mở, không ghi vào ảnh chụp tự động, nên riêng điều này không phải bằng chứng hai chiều; bằng chứng từ mã dưới đây mạnh hơn.
- Gửi Ctrl+Shift+I, Ctrl+Shift+J và Ctrl+U: không xuất hiện panel DevTools, tab view-source, cảnh báo, làm mờ hay chuyển hướng. Giới hạn rõ ràng: môi trường tự động không gửi được F12, không mở được DevTools thật từ menu trình duyệt, và phím tắt cấp trình duyệt có thể không bao giờ tới trang — các kết quả âm tính này không được đọc thành bằng chứng trang đã chặn chúng.
- Tra lại mã, gồm chunk tải lười: bundle chính vẫn không có câu lệnh `debugger`, không phát hiện DevTools, không dùng `outerWidth`, không chặn `contextmenu` toàn trang, không handler phím F12 (keyCode 123); handler chuột phải vẫn cục bộ cho biên tập clip dự án/timeline, handler phím toàn cục là undo/redo của trình biên tập. Chunk tải lười `18.a9a880bc.chunk.js` (thư viện ghi phiên) không chứa `debugger` hay `devtools`; chunk `19.33bc66cd.chunk.js` (bộ phân tích media MP4Box) không chứa `debugger`. Chunk tải lười nào thực sự tải trong lần tạo này: chưa xác nhận được nếu không có panel Network. Turnstile/reCAPTCHA trong luồng này là chống bot trên request tổng hợp, không phải chống DevTools.

Kết luận thận trọng, nhất quán với lần kiểm tra ba bundle chính trước đó: vẫn không có bằng chứng cơ chế chống DevTools (vòng lặp `debugger`, phát hiện DevTools mở bằng kích thước cửa sổ/thời gian/console, chặn phím tắt/chuột phải toàn trang, làm mờ/chuyển hướng khi DevTools mở) trong Studio đã đăng nhập hay quanh việc tạo audio. Phần còn lại cần người dùng tự xác nhận trên máy của mình: bấm F12 / Ctrl+Shift+I và mở DevTools từ menu trình duyệt, quan sát xem trang có treo, cảnh báo, làm mờ hay chuyển hướng không — chỉ phiên DevTools thật mới kiểm chứng dứt điểm phản ứng phát hiện mở DevTools.

## 11. Chưa quan sát trong lượt này

Thuộc tính/giá trị cookie thật trong trình duyệt (gồm mọi cookie HttpOnly), `alg` và `exp - iat` của JWT, độ dài token, status/header/kích thước/thời gian từng request, tập con payload tạo chính xác và thân response của cú bấm này, cơ chế giao trạng thái và chu kỳ polling, host/path/tên tham số chữ ký của URL ký tạm. Cần bản capture DevTools Network/HAR (ẩn giá trị Authorization, cookie và chữ ký trước khi lưu) cho các dữ kiện đó.
