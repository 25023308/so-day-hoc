# Sổ dạy học

PWA cá nhân cho một gia sư: lịch dạy, tính lương, chuẩn bị bài và điểm học sinh. Giao diện tiếng Việt, dùng trên iPhone hoặc máy tính. HTML/CSS/JavaScript thuần, không cần cài gói npm hay chạy build; không có backend hoặc dịch vụ bên ngoài. Dữ liệu nằm trên thiết bị trong localStorage, khóa `sodayhoc:v1`.

## Chạy thử trên máy

Cần Node.js để chạy test và Python để mở máy chủ thử nghiệm. Trong thư mục dự án:

```sh
python3 -m http.server 8000
```

Trên Windows:

```powershell
py -m http.server 8000
```

Mở [http://localhost:8000](http://localhost:8000). Không mở bằng cách bấm đúp `index.html`: ES modules và service worker cần máy chủ HTTP/HTTPS.

Để kiểm tra khi host ở thư mục con, dừng server bằng Ctrl+C rồi chạy từ thư mục cha:

```sh
cd ..
python3 -m http.server 8000
```

Windows dùng `py` thay cho `python3`. Mở [http://localhost:8000/so-day-hoc/](http://localhost:8000/so-day-hoc/). Giữ dấu `/` cuối địa chỉ. Các tài nguyên, manifest và service worker đều dùng đường dẫn tương đối.

Service worker hoạt động trên HTTPS hoặc localhost. Địa chỉ HTTP qua IP mạng nội bộ có thể mở giao diện để thử, nhưng không đủ điều kiện dùng offline/cài PWA đầy đủ; dùng GitHub Pages HTTPS để thử trên iPhone.

## Chạy test

```sh
node --test
```

Test dùng thư viện có sẵn của Node.js, không cần cài thêm gói. Bao gồm logic lịch/lương/điểm, lưu trữ, cache offline và quy trình cập nhật PWA.

## Đưa lên GitHub Pages

1. Đưa các file dự án lên repository của bạn; đặt `index.html` ở thư mục gốc repository.
2. Trên GitHub, mở **Settings → Pages**.
3. Chọn **Deploy from a branch**.
4. Chọn branch **main**, thư mục **/(root)** (thư mục gốc), rồi **Save**.
5. Chờ GitHub triển khai xong và mở địa chỉ HTTPS được cung cấp. Với repository tên `so-day-hoc`, địa chỉ thường có đuôi `so-day-hoc/`.

Giữ nguyên các thư mục `css`, `js`, `js/views`, `icons` cùng `manifest.json` và `sw.js`. Không cần bước build, CDN hay backend.

## Cài lên iPhone

1. Dùng **Safari** mở địa chỉ GitHub Pages HTTPS của app.
2. Chọn **Chia sẻ → Thêm vào Màn hình chính → Thêm**.
3. Mở biểu tượng **Sổ dạy học** từ Màn hình chính khi còn mạng, chờ app tải và lưu tài nguyên lần đầu.
4. Sau đó bật chế độ máy bay, đóng/mở app để thử offline.

**App trên Màn hình chính có kho dữ liệu riêng so với tab Safari. Hãy cài xong và mở từ biểu tượng rồi mới nhập dữ liệu thật.** Nếu đã nhập trong Safari, hãy vào Cài đặt xuất JSON, sau đó mở app từ Màn hình chính và nhập lại file đó.

Không có đồng bộ giữa thiết bị/trình duyệt. Nên dùng **Cài đặt → Sao lưu → Xuất dữ liệu** thường xuyên. Xóa dữ liệu trang web hoặc gỡ app có thể làm mất dữ liệu trên thiết bị. Cache chỉ lưu mã và icon của app, không thay thế bản sao lưu JSON.

## Cập nhật app

1. Sửa các file cần thiết và chạy `node --test`.
2. Mỗi lần thay đổi file được cache, tăng `CACHE_VERSION` ở dòng đầu `sw.js`, ví dụ từ `'v1'` thành `'v2'`. Nếu thêm hoặc đổi tên file chạy của app, cập nhật cả `APP_FILES`.
3. Đưa phiên bản mới lên GitHub Pages và chờ triển khai xong.
4. Mở lại app khi có mạng hoặc chuyển sang app khác rồi quay lại. Khi tải đầy đủ bản mới, app hiện **“Có bản mới — bấm để cập nhật”**.
5. Hoàn tất các ô đang nhập rồi bấm thanh cập nhật. App gọi `skipWaiting`, kích hoạt bản mới và tải lại trang. Dữ liệu localStorage được giữ nguyên; cache mã cũ được xóa.

App tiếp tục dùng bản cũ nếu bản mới chưa tải đủ. Lần cài đầu không cần bấm cập nhật và không tự tải lại trang. Nếu app đang offline thì chưa thể kiểm tra hay tải phiên bản mới.

## Tự kiểm tra offline và cập nhật

- **Offline trên máy:** mở app một lần khi server đang chạy; trong công cụ nhà phát triển kiểm tra service worker đã activated và cache đã có đủ file. Dừng server bằng Ctrl+C rồi tải lại, thử cả bốn màn.
- **Cập nhật:** chạy lại server, tăng `CACHE_VERSION`, tải lại hoặc chuyển tab rồi quay lại. Chỉ bấm thanh cập nhật sau khi đã lưu các ô đang nhập. Kiểm tra bản mới hoạt động và dữ liệu cũ vẫn còn.
- **iPhone:** thử mở các ô nhập, cuộn danh sách dài, xoay ngang/dọc. Chữ trong ô nhập tối thiểu 16px, có safe area ở tai thỏ/thanh Home, header và thanh dưới nằm ngoài vùng cuộn. Vẫn có thể chủ động phóng to bằng hai ngón tay.

Chỉ dùng offline sau lần tải thành công đầu tiên và khi trình duyệt còn giữ cache. Nếu đổi địa chỉ, giao thức hoặc cổng server, trình duyệt có thể xem đó là nơi lưu dữ liệu khác; hãy xuất JSON trước khi chuyển.
