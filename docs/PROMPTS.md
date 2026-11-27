# Bộ prompt cho Codex — Sổ dạy học

Cách dùng: chạy TUẦN TỰ từ P0 đến P9. Mỗi prompt xong thì tự thử, rồi `git add -A && git commit -m "..."` trước khi sang prompt tiếp theo. Dán nguyên khối trong khung code.
Mọi ràng buộc kỹ thuật, mô hình dữ liệu và quy ước đã nằm trong `AGENTS.md`; mọi quy định giao diện nằm trong `DESIGN.md`. Các prompt dưới đây chỉ nói việc cần làm ở bước đó.

---

## P0 — Đọc hiểu và lập kế hoạch (không viết code)

Mở Codex kèm ảnh mẫu: `codex -i docs/mockup.png` (nếu bản của bạn không nhận cờ `-i` thì chạy `codex` rồi kéo thả/dán ảnh vào).

```
Đây là dự án "Sổ dạy học". Hãy đọc AGENTS.md và DESIGN.md, rồi xem ảnh mẫu đính kèm (6 khung: Màn 1 Lịch dạy, Màn 2 Tính lương, Màn 3 Chuẩn bị bài, Màn 4 Điểm, hộp "Lý do nghỉ", hộp Cài đặt).

CHƯA VIẾT CODE. Hãy trả lời:
1. Tóm tắt lại bằng lời của bạn: app làm gì, 4 màn khác nhau thế nào, dữ liệu gồm những gì.
2. Chỗ nào trong AGENTS.md, DESIGN.md hoặc ảnh mẫu mâu thuẫn hoặc còn mơ hồ? Liệt kê tối đa 5 câu hỏi quan trọng nhất, kèm đề xuất mặc định của bạn cho từng câu.
3. Kế hoạch làm theo thứ tự: khung app, dữ liệu + Cài đặt, logic + test, Màn 1, Màn 2, Màn 3, Màn 4, hoàn thiện PWA.
```

Sau khi đọc câu trả lời: nếu đề xuất mặc định của Codex hợp lý thì nhắn "Đồng ý các đề xuất mặc định". Nếu không thì sửa lại ý bạn muốn.

---

## P1 — Khung app và điều hướng

```
Dựng khung app theo AGENTS.md và DESIGN.md. Chưa làm nội dung từng màn.

Việc cần làm:
- index.html, css/style.css, js/app.js, js/ui.js, manifest.json. Dùng icons/icon-180.png, icon-192.png, icon-512.png có sẵn.
- Khai báo trong <head>: viewport có viewport-fit=cover, apple-touch-icon, apple-mobile-web-app-capable, apple-mobile-web-app-title "Sổ dạy học", apple-mobile-web-app-status-bar-style, theme-color #185FA5, link manifest. manifest.json: name "Sổ dạy học", short_name "Sổ dạy học", start_url "./", scope "./", display "standalone", màu nền/theme #185FA5, 3 icon.
- CSS: biến màu và kích thước lấy từ DESIGN.md (đặt trong :root), font hệ thống, safe-area, khung tối đa 480px.
- Bố cục chung: header xanh có tiêu đề theo màn + nút bánh răng; vùng nội dung cuộn được; thanh điều hướng dưới 4 mục (Lịch dạy, Lương, Bài tập, Điểm) với icon SVG tự vẽ, mục đang chọn tô primary-accent.
- Điều hướng giữa 4 màn bằng hash (#lich, #luong, #bai-tap, #diem), mỗi màn hiện tạm một dòng chữ placeholder. Nhớ màn đang xem khi tải lại trang.
- ui.js: hàm tạo phần tử an toàn (h/el), hàm esc(), hàm openModal(...) dùng chung (lớp phủ 40%, bấm nền hoặc nút Hủy để đóng, trả về Promise).
- Bánh răng chưa làm gì, chỉ mở modal "Cài đặt" rỗng.

Tiêu chí hoàn thành: mở được bằng python http.server, bấm qua lại 4 màn không lỗi console, giao diện khung khớp DESIGN.md, không có đường dẫn bắt đầu bằng "/".
```

---

## P2 — Kho dữ liệu và màn Cài đặt

```
Làm tầng dữ liệu và màn Cài đặt.

1. js/store.js: load/save toàn bộ state vào localStorage key "sodayhoc:v1" theo mô hình dữ liệu trong AGENTS.md. Có: schemaVersion, hàm migrate (tạm chưa có bước nào), newId(), subscribe(listener) để view tự vẽ lại khi dữ liệu đổi, getState(), và các hàm cập nhật: addStudent, updateStudent, deleteStudent, setSelectedStudent. Bọc try/catch; nếu dữ liệu hỏng thì không làm app trắng trang, báo lỗi rõ ràng và không ghi đè dữ liệu cũ. Gọi navigator.storage.persist() khi khởi động (nếu có).
2. Thành phần "hàng thẻ học sinh" dùng chung trong ui.js: hiện tên các học sinh, thẻ đang chọn tô primary, bấm để đổi học sinh đang chọn (dùng chung cho cả 4 màn). Gắn nó vào cả 4 màn. Khi chưa có học sinh: hiện trạng thái rỗng với nút "Thêm học sinh" mở Cài đặt.
3. js/views/settings.js, mở bằng bánh răng, đúng DESIGN.md:
   - Danh sách học sinh. Bấm vào một học sinh để sửa: tên, giá mỗi buổi (VND, số nguyên dương), các thứ dạy cố định trong tuần (chọn nhiều trong T2..CN), ngày bắt đầu dạy (mặc định hôm nay).
   - Thêm học sinh mới với cùng các trường đó. Kiểm tra dữ liệu: tên không trống và không trùng, giá hợp lệ.
   - Xóa học sinh: hỏi xác nhận, nói rõ sẽ xóa luôn các buổi học, bài chuẩn bị, điểm của học sinh đó.
   - Mục "Sao lưu": nút "Xuất dữ liệu" tải file JSON có ngày trong tên (sodayhoc-YYYY-MM-DD.json); nút "Nhập dữ liệu" chọn file JSON, kiểm tra cấu trúc, hỏi xác nhận trước khi GHI ĐÈ, báo lỗi rõ nếu file sai. Hiện "Lần sao lưu gần nhất: ..." từ meta.lastExportAt.

Tiêu chí hoàn thành: thêm/sửa/xóa học sinh, tải lại trang vẫn còn; xuất rồi nhập lại ra đúng dữ liệu; nhập file sai không làm mất dữ liệu hiện có.
```

---

## P3 — Logic tính toán và test (chưa làm giao diện)

```
Viết js/logic.js và tests/logic.test.js (dùng node:test và node:assert có sẵn, chạy bằng `node --test`). Viết TEST TRƯỚC, rồi mới viết hàm cho test qua.

Các hàm thuần (không đụng DOM, không đụng localStorage):
- toDateKey(date) -> "YYYY-MM-DD" theo giờ địa phương; parseDateKey(key) -> Date.
- monthGrid(year, month) -> mảng các tuần (tuần bắt đầu Thứ 2), mỗi ô là null hoặc { day, dateKey }. Tháng 11/2026 phải bắt đầu ở cột CN (ngày 1 là Chủ nhật) và có 6 hàng.
- lessonOf(state, studentId, dateKey).
- monthSummary(state, studentId, year, month, todayKey) -> { taughtCount, offCount, total, missingDates } theo đúng quy tắc trong AGENTS.md (total = tổng lesson.rate của các buổi taught; missingDates là mảng dateKey tăng dần).
- monthTotal(state, year, month, todayKey) -> tổng tiền của mọi học sinh.
- scoreDeltas(scores) -> điểm từng bài kèm chênh lệch so với bài liền trước (bài đầu: null).
- formatMoney(n) -> "1.200.000 đ"; formatDayMonth(dateKey) -> "12/11".

Các trường hợp bắt buộc có test: tháng 28/29/30/31 ngày, năm nhuận 2028, đầu/cuối năm (tháng 12 -> 1), học sinh có startDate giữa tháng, ngày hôm nay KHÔNG tính là thiếu, ngày "off" không tính là thiếu và không tính tiền, đổi giá sau khi đã dạy không làm đổi tiền buổi cũ, học sinh không có buổi nào, danh sách điểm rỗng, buổi học bù ở ngày không thuộc lịch cố định vẫn được tính tiền.

Tiêu chí hoàn thành: `node --test` pass hết. Báo cáo số test và liệt kê trường hợp biên đã phủ.
```

---

## P4 — Màn 1: Lịch dạy

```
Làm Màn 1 (js/views/calendar.js) đúng DESIGN.md và khung "Màn 1" trong ảnh mẫu. Dùng các hàm trong logic.js, không tự viết lại logic.

Hành vi:
- Mặc định hiện tháng hiện tại. Hai nút mũi tên tròn ở hai bên "Tháng M/YYYY" đổi sang tháng trước/sau. Tuần bắt đầu Thứ 2.
- Màu ô theo học sinh đang chọn: đã dạy = xanh nhạt, nghỉ = đỏ nhạt, hôm nay = viền, đang chọn = xanh đặc. Có dòng chú thích "Đã dạy / Nghỉ".
- Bấm một ngày: chọn ngày đó và hiện bên dưới dòng "Ngày dd/mm" cùng 2 nút "Đã dạy" (xanh) và "Nghỉ" (đỏ đặc). Hai nút chỉ hiện khi đã chọn ngày. Nếu ngày đã có đánh dấu, hiện thêm thông tin ("Bài: ..." hoặc "Lý do nghỉ: ...") và một nút chữ nhỏ "Xóa đánh dấu".
- Bấm "Đã dạy": mở modal hỏi "Bài đã dạy (không bắt buộc)", lưu lesson status taught kèm rate hiện tại của học sinh và topic.
- Bấm "Nghỉ": mở modal có tiêu đề "Lý do nghỉ:" và ô nhập, nút Hủy/Lưu, lưu lesson status off kèm reason (được phép để trống).
- Đổi trạng thái của ngày đã đánh dấu là được (ghi đè, vẫn tối đa 1 lesson/ngày/học sinh).
- Đổi học sinh thì lịch hiện theo học sinh đó. Chưa có học sinh thì hiện trạng thái rỗng.

Tiêu chí hoàn thành: đánh dấu vài ngày, đổi tháng đi và về vẫn đúng, tải lại trang vẫn còn; nút "Nghỉ" màu đỏ; không bấm được gì làm app lỗi (thử chọn ngày rồi đổi tháng, thử học sinh chưa có buổi nào). Cập nhật CACHE_VERSION nếu sw.js đã có.
```

---

## P5 — Màn 2: Tính lương

```
Làm Màn 2 (js/views/salary.js) đúng DESIGN.md và khung "Màn 2" trong ảnh mẫu.

Hành vi:
- Có bộ chuyển tháng nhỏ (mũi tên trái/phải + "Tháng M/YYYY") ở đầu màn, mặc định tháng hiện tại.
- Thẻ "Tổng tháng M" (nền primary) cộng tiền của mọi học sinh.
- Hàng thẻ học sinh: bấm thẻ nào thì bên dưới hiện tiền riêng của học sinh đó: số tiền lớn, dòng "N buổi × giá" (nếu giá các buổi khác nhau thì ghi "N buổi" kèm "giá thay đổi"), và dòng nhỏ "Nghỉ: K buổi".
- Ô "Thiếu" (nền đỏ nhạt) CHỈ hiện khi học sinh có ngày thiếu: tiêu đề "Thiếu", dòng "chưa đánh dấu các ngày:", mỗi ngày là một chip dd/mm. Bấm vào một chip thì chuyển sang Màn 1, tháng đó, chọn sẵn ngày đó. Không có ngày thiếu thì KHÔNG hiện ô này.
- Tháng chưa tới: không tính thiếu.

Tiêu chí hoàn thành: số liệu khớp với kết quả `monthSummary`; đánh dấu thêm ngày ở Màn 1 rồi quay lại Màn 2 thấy số tiền và ô "Thiếu" cập nhật; học sinh đủ buổi thì không có ô "Thiếu"; số tiền hiển thị dạng 1.200.000 đ.
```

---

## P6 — Màn 3: Chuẩn bị bài

```
Làm Màn 3 (js/views/prep.js) đúng DESIGN.md và khung "Màn 3" trong ảnh mẫu.

Hành vi:
- Nhóm "Chuẩn bị (ngày)": danh sách bài cần chuẩn bị của học sinh đang chọn, sắp theo ngày tăng dần. Mỗi dòng có vòng tròn: bấm để tích/bỏ tích (done). Nút "+ Thêm bài chuẩn bị" mở modal: tên bài, ngày dạy dự kiến (mặc định là ngày dạy kế tiếp theo lịch cố định của học sinh, người dùng sửa được). Bấm vào chữ của một dòng để sửa hoặc xóa (có xác nhận khi xóa).
- Bài đã quá ngày dạy mà chưa tích: chữ ngày hiện màu negative nhẹ, không làm gì thêm.
- Nhóm "Đã dạy (ngày)": tự lấy từ các lesson status taught của học sinh đó có điền topic, mới nhất trước; mỗi dòng có vòng tròn đã tích, tên bài, ngày canh phải. Hiện 10 dòng đầu, có nút "Xem thêm".
- Trạng thái rỗng cho cả hai nhóm có câu hướng dẫn ngắn.

Tiêu chí hoàn thành: thêm/tích/sửa/xóa bài chuẩn bị đều lưu được và còn sau khi tải lại; đánh dấu "Đã dạy" kèm tên bài ở Màn 1 thì xuất hiện ở nhóm "Đã dạy" của Màn 3.
```

---

## P7 — Màn 4: Điểm

```
Làm Màn 4 (js/views/scores.js) đúng DESIGN.md và khung "Màn 4" trong ảnh mẫu. Điểm nhập TAY (chưa nối web ngoài, KHÔNG gọi mạng).

Hành vi:
- Đồ thị đường SVG tự vẽ cho học sinh đang chọn: trục dọc cố định 0–10 với vạch 0, 5, 10; trục ngang là thứ tự bài (B1, B2…); đường primary-accent, chấm primary. Phải đúng với 0 điểm (hiện chữ "Chưa có điểm"), 1 điểm (chỉ vẽ chấm), và nhiều điểm (hiện tối đa 12 điểm gần nhất, cuộn không cần thiết).
- Danh sách bên dưới: tên bài, điểm, chênh lệch so với bài liền trước (+ xanh lá, − đỏ, bài đầu là "–"). Hiện 4 bài gần nhất, có nút "Xem tất cả".
- Nút "+ Thêm điểm": modal gồm tên bài, điểm (0–10, cho phép .5), ngày. Bấm vào một dòng để sửa/xóa (xác nhận khi xóa).
- Kiểm tra dữ liệu: điểm ngoài 0–10 hoặc không phải số thì báo lỗi ngay trong modal.

Tiêu chí hoàn thành: thêm 6 điểm thì đồ thị và chênh lệch đúng; sửa/xóa cập nhật ngay; tải lại trang vẫn còn; đồ thị không bị cắt trên màn hình rộng 375px.
```

---

## P8 — Hoàn thiện PWA và offline

```
Hoàn thiện PWA.

1. sw.js: precache toàn bộ file của app (index.html, css, js, js/views, manifest, icons), chiến lược cache-first cho file của app, có hằng số CACHE_VERSION ở đầu file; khi activate thì xóa cache cũ. Đăng ký service worker bằng đường dẫn tương đối. Khi có phiên bản mới thì hiện một thanh nhỏ "Có bản mới — bấm để cập nhật" (gọi skipWaiting rồi tải lại trang).
2. Kiểm tra lại toàn bộ: không còn đường dẫn bắt đầu bằng "/"; app chạy được khi host ở thư mục con (ví dụ http://localhost:8000/so-day-hoc/ — hãy thử bằng cách tạm chạy server ở thư mục cha).
3. Tinh chỉnh iOS: không cho zoom khi bấm vào ô nhập (font-size ô nhập ≥ 16px), không bị tai thỏ/thanh Home che (safe-area), cuộn không bị "kéo giãn" làm lệch header, bấm không bị khựng 300ms.
4. Viết README.md bằng tiếng Việt: cách chạy thử trên máy, cách chạy test, cách đưa lên GitHub Pages (Settings → Pages → Deploy from a branch → main, thư mục /root), cách cài lên iPhone (Safari → Chia sẻ → Thêm vào Màn hình chính), cách cập nhật app (tăng CACHE_VERSION), và lưu ý rằng app trên Màn hình chính có kho dữ liệu riêng nên cài xong mới nhập dữ liệu thật.

Tiêu chí hoàn thành: tắt server rồi tải lại trang vẫn chạy (sau lần mở đầu tiên); đổi CACHE_VERSION thì xuất hiện thanh cập nhật; `node --test` vẫn pass.
```

---

## P9 — Rà soát toàn bộ (QA)

```
Hãy rà soát toàn bộ dự án như một người kiểm thử khó tính. CHỈ báo cáo và đề xuất, CHƯA sửa gì.

Kiểm tra từng mục và trả lời đạt/không đạt kèm bằng chứng (tên file, dòng):
1. Có chỗ nào gán dữ liệu người dùng nhập thẳng vào innerHTML không?
2. Có chỗ nào dùng toISOString() để lấy ngày, hoặc crypto.randomUUID() không?
3. Có đường dẫn bắt đầu bằng "/" không? Có thư viện ngoài hoặc request mạng nào không?
4. Mọi thao tác localStorage có nằm trong store.js và có try/catch không? Chuyện gì xảy ra khi localStorage đầy hoặc bị tắt?
5. Các ca biên: tháng 2 năm nhuận, đổi tháng liên tục, xóa học sinh đang được chọn, học sinh không có weekdays, giá = 0, tên học sinh rất dài (thẻ có bị vỡ layout không), nhập file JSON hỏng hoặc phiên bản cũ.
6. Đối chiếu từng màn với DESIGN.md: màu, bo góc, kích thước, nút "Nghỉ" màu đỏ, ô "Thiếu" chỉ hiện khi cần.
7. Vùng bấm nhỏ hơn 44px? Chữ nhỏ hơn 11px?
8. Test còn thiếu trường hợp nào?

Cuối cùng xếp các vấn đề theo mức độ (nghiêm trọng / vừa / nhỏ) và đề xuất thứ tự sửa.
```

Sau khi đọc báo cáo, nhắn: "Hãy sửa các mục nghiêm trọng và vừa, theo đúng thứ tự bạn đề xuất, rồi chạy lại `node --test`."

---

## Prompt dùng chung khi gặp lỗi

```
Lỗi ở Màn [số]. Thao tác: [mình bấm gì, theo thứ tự]. Kết quả thực tế: [thấy gì]. Kết quả mong đợi: [muốn thấy gì]. Thiết bị: [iPhone Safari / Chrome máy tính]. (Đính kèm ảnh chụp màn hình nếu có.)
Hãy tìm nguyên nhân gốc rồi sửa nhỏ nhất có thể, thêm test nếu là lỗi logic, và nói rõ file nào đã đổi.
```

## Prompt dùng chung khi muốn thêm tính năng sau này

```
Tôi muốn thêm: [mô tả]. Trước khi code, hãy cho biết: tính năng này đụng tới file nào, có cần đổi mô hình dữ liệu (cần tăng schemaVersion và viết migrate) không, và có mâu thuẫn với AGENTS.md hoặc DESIGN.md không. Chờ tôi đồng ý rồi mới làm.
```

## Prompt dự phòng — nối web điểm (CHỈ dùng khi đã biết web có API)

Chưa dùng. Trước khi làm, cần biết: web điểm dựng bằng gì, có API trả JSON không, có cho phép gọi từ trang khác (CORS) và có cần đăng nhập không. Nếu cần gọi mạng thì phải bỏ ràng buộc "không gọi mạng" trong AGENTS.md có chủ đích và giữ chế độ nhập tay làm dự phòng khi mất mạng.
