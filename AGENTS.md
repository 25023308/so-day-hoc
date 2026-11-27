# AGENTS.md — Sổ dạy học

## Mục tiêu
PWA cá nhân cho MỘT người dùng (gia sư), chạy trên iPhone (Safari → "Thêm vào Màn hình chính").
Quản lý: lịch dạy theo tháng, tính lương, chuẩn bị bài, điểm học sinh.
UI tiếng Việt, tông xanh dương, chỉ chế độ sáng.
Trước khi viết hoặc sửa BẤT KỲ giao diện nào: đọc `DESIGN.md`. Ảnh mẫu: `docs/mockup.png`.

## Ràng buộc kỹ thuật (bắt buộc)
- HTML + CSS + JavaScript thuần, dùng ES modules. KHÔNG framework, KHÔNG bundler, KHÔNG thư viện ngoài, KHÔNG CDN. Phải chạy offline hoàn toàn.
- KHÔNG backend, KHÔNG Supabase/Firebase, KHÔNG gọi mạng. Dữ liệu lưu trong localStorage (key `sodayhoc:v1`). Nếu thấy cần backend, DỪNG và hỏi trước.
- Mọi đường dẫn là tương đối (`./css/style.css`). Tuyệt đối không bắt đầu bằng `/` (app sẽ host ở thư mục con của GitHub Pages).
- Không thêm TypeScript, không thêm bước build, không thêm gói npm. `package.json` chỉ có `{ "type": "module" }`.
- Đồ thị vẽ bằng SVG tạo thủ công.

## Cấu trúc thư mục
```
index.html
manifest.json
sw.js
css/style.css
js/app.js            # khởi động, điều hướng giữa 4 màn
js/store.js          # đọc/ghi localStorage, migrate, export/import
js/logic.js          # hàm thuần: lịch tháng, lương, ngày thiếu, định dạng
js/ui.js             # thành phần dùng chung: thẻ học sinh, modal, nav
js/views/calendar.js # Màn 1
js/views/salary.js   # Màn 2
js/views/prep.js     # Màn 3
js/views/scores.js   # Màn 4
js/views/settings.js # Cài đặt
tests/logic.test.js
icons/               # icon-180.png, icon-192.png, icon-512.png (đã có sẵn, không tạo lại)
docs/mockup.png
```

## Lệnh
- Chạy thử: `python3 -m http.server 8000` (Windows: `py -m http.server 8000`), mở http://localhost:8000
- Test: `node --test`

## Mô hình dữ liệu
```
state = {
  schemaVersion: 1,
  students: [{ id, name, rate, weekdays: [0..6], startDate }],      // weekdays theo Date.getDay(): 0 = Chủ nhật
  lessons:  [{ id, studentId, date, status: 'taught'|'off', rate, reason, topic }],
  prep:     [{ id, studentId, date, title, done }],
  scores:   [{ id, studentId, title, score, date }],                // score 0–10
  meta:     { selectedStudentId, lastExportAt }
}
```
Quy tắc:
- Mỗi học sinh tối đa 1 lesson cho mỗi ngày.
- `lesson.rate` lưu giá tại thời điểm đánh dấu "taught" (đổi giá sau này không làm đổi lương các buổi cũ).
- Lương tháng của 1 học sinh = tổng `rate` của các lesson `taught` trong tháng đó.
- Ngày THIẾU = ngày trong tháng thuộc `weekdays` của học sinh, ≥ `startDate`, < hôm nay, và CHƯA có lesson nào (taught hay off). Không có ngày thiếu thì KHÔNG hiện ô "Thiếu".
- Học sinh đang chọn (`meta.selectedStudentId`) dùng chung cho cả 4 màn.

## Quy ước code
- Ngày lưu dạng chuỗi `YYYY-MM-DD` theo giờ địa phương. KHÔNG dùng `toISOString()` để lấy ngày (lệch múi giờ UTC+7). Dùng `toDateKey(date)` trong logic.js.
- Tiền là số nguyên VND, hiển thị bằng `toLocaleString('vi-VN') + ' đ'`.
- Không dùng `crypto.randomUUID()` (không có khi mở qua http://IP trong mạng nội bộ). Dùng hàm `newId()` tự viết.
- Mọi chuỗi người dùng nhập khi hiển thị phải được escape: dùng `textContent`, hoặc hàm `esc()`. Không gán thẳng vào `innerHTML`.
- Chỉ thao tác localStorage qua `js/store.js`; bọc try/catch; có `schemaVersion` và hàm migrate.
- Hàm tính toán là hàm thuần trong `js/logic.js` và có test. Không đặt logic nghiệp vụ trong view.
- Mỗi view export `render(container, ctx)`.
- Vùng bấm tối thiểu 44px. Dùng `env(safe-area-inset-*)`. Không dùng `position: fixed` cho thứ gì ngoài thanh header và thanh điều hướng.
- Danh sách học sinh rỗng: mỗi màn hiện trạng thái rỗng có nút dẫn tới Cài đặt.

## Quy trình làm việc
- Làm ĐÚNG phạm vi của prompt hiện tại. Không tự thêm tính năng, không refactor ngoài phạm vi.
- Sửa lớn thì nói kế hoạch ngắn trước khi làm.
- Sau mỗi prompt: chạy `node --test`; kiểm tra không còn đường dẫn bắt đầu bằng `/`; nếu đổi file được cache thì tăng `CACHE_VERSION` trong `sw.js`; rồi tóm tắt: đã làm gì, file nào đổi, cách tôi tự kiểm tra trên trình duyệt và iPhone.
- Không chạy `git commit` / `git push`, tôi tự làm.
- Không sửa `AGENTS.md`, `DESIGN.md`, `docs/` và `icons/` trừ khi tôi yêu cầu rõ.
- Văn bản trên UI và phần tóm tắt viết tiếng Việt. Tên biến, hàm, file viết tiếng Anh.

## Định nghĩa "xong" cho mỗi màn
- Khớp `DESIGN.md` và `docs/mockup.png`.
- Chạy được không lỗi console trên Safari iOS và Chrome desktop.
- Dữ liệu còn nguyên sau khi tải lại trang.
- Có xử lý trạng thái rỗng và dữ liệu sai/thiếu, không làm app trắng trang.
