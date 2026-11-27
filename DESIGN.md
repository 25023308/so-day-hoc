---
name: So Day Hoc
description: App quản lý dạy học cá nhân trên iPhone. Tông xanh dương, nền sáng, gọn, dễ bấm bằng một tay.
colors:
  primary: "#185FA5"
  primary-dark: "#0C447C"
  primary-accent: "#378ADD"
  primary-border: "#85B7EB"
  primary-soft: "#B5D4F4"
  primary-tint: "#E6F1FB"
  danger: "#D03A3A"
  danger-soft: "#F7C1C1"
  danger-tint: "#FCEBEB"
  danger-text: "#791F1F"
  positive: "#3B6D11"
  negative: "#A32D2D"
  background: "#F3F6FA"
  surface: "#FFFFFF"
  neutral-tint: "#EEF3F9"
  text: "#1F1F1D"
  text-secondary: "#5F5E5A"
  text-muted: "#888780"
  hairline: "#E3E1DA"
  on-primary: "#FFFFFF"
typography:
  title:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', Arial, sans-serif"
    fontSize: 17px
    fontWeight: 500
  body:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', Arial, sans-serif"
    fontSize: 14px
    fontWeight: 400
  small:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', Arial, sans-serif"
    fontSize: 12px
    fontWeight: 400
  nav-label:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', Arial, sans-serif"
    fontSize: 11px
    fontWeight: 400
  amount-lg:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', Arial, sans-serif"
    fontSize: 22px
    fontWeight: 500
  amount-total:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', Arial, sans-serif"
    fontSize: 18px
    fontWeight: 500
rounded:
  sm: 8px
  md: 10px
  lg: 12px
  xl: 16px
  full: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  tap: 44px
components:
  app-header:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.title}"
    height: 54px
    padding: 16px
  student-tab:
    backgroundColor: "{colors.primary-tint}"
    textColor: "{colors.primary-dark}"
    rounded: "{rounded.md}"
    height: 32px
  student-tab-active:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.md}"
    height: 32px
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.md}"
    height: 44px
  button-danger:
    backgroundColor: "{colors.danger}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.md}"
    height: 44px
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.md}"
    height: 44px
  day-cell:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.sm}"
    height: 36px
  day-cell-taught:
    backgroundColor: "{colors.primary-tint}"
    textColor: "{colors.primary-dark}"
    rounded: "{rounded.sm}"
  day-cell-off:
    backgroundColor: "{colors.danger-soft}"
    textColor: "{colors.danger-text}"
    rounded: "{rounded.sm}"
  day-cell-selected:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.sm}"
  card-total:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.lg}"
    padding: 14px
  card-student:
    backgroundColor: "{colors.primary-tint}"
    textColor: "{colors.primary-dark}"
    rounded: "{rounded.lg}"
    padding: 14px
  box-missing:
    backgroundColor: "{colors.danger-tint}"
    textColor: "{colors.danger-text}"
    rounded: "{rounded.lg}"
    padding: 14px
  chip-missing:
    backgroundColor: "{colors.danger-soft}"
    textColor: "{colors.danger-text}"
    rounded: "{rounded.sm}"
  chart-box:
    backgroundColor: "{colors.neutral-tint}"
    rounded: "{rounded.lg}"
    padding: 8px
  modal:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.xl}"
    padding: 16px
---

## Overview

Giao diện của một cuốn sổ gia sư: sáng, gọn, ít chữ, một màu chủ đạo là xanh dương. Dùng một tay trên iPhone 12 Pro Max, nên mọi thứ bấm được đều to và nằm gọn trong tầm ngón cái. Không trang trí thừa: không đổ bóng đậm, không gradient, không hoạt ảnh dài. Cảm giác tham chiếu: app ghi chú/lịch mặc định của iOS nhưng đổi tông sang xanh dương.

Bố cục mọi màn: header xanh (tiêu đề bên trái, bánh răng Cài đặt bên phải) → hàng thẻ học sinh → nội dung → thanh điều hướng dưới 4 mục (Lịch dạy, Lương, Bài tập, Điểm).

## Colors

- **primary `#185FA5`**: header, nút chính, thẻ học sinh đang chọn, ngày đang chọn, thẻ tổng lương.
- **primary-tint `#E6F1FB`** với chữ **primary-dark `#0C447C`**: thẻ học sinh chưa chọn, ngày đã dạy, thẻ tiền từng học sinh.
- **primary-accent `#378ADD`**: mục đang chọn ở thanh dưới, viền "hôm nay", vòng tròn chưa tích, đường đồ thị.
- **danger `#D03A3A`**: dành riêng cho nút "Nghỉ" (đỏ đặc, chữ trắng). Ngày nghỉ trên lịch dùng **danger-soft** nền, chữ **danger-text**.
- **danger-tint `#FCEBEB`**: ô "Thiếu". Chỉ dùng cho cảnh báo ngày chưa đánh dấu.
- **positive `#3B6D11`** / **negative `#A32D2D`**: chênh lệch điểm (+ xanh lá, − đỏ). Không dùng cho mục đích khác.
- Nền trang `#F3F6FA`, bề mặt `#FFFFFF`, đường kẻ mảnh `#E3E1DA`.
- Chỉ chế độ sáng. Không làm chế độ tối.

## Typography

Dùng font hệ thống của iOS (San Francisco), không tải font ngoài. Chỉ hai độ đậm: 400 và 500. Tiêu đề header 17px/500. Nội dung 14px. Chú thích 12px. Nhãn thanh dưới 11px. Số tiền tổng 18px/500, số tiền từng học sinh 22px/500. Văn bản tiếng Việt viết câu thường, không IN HOA toàn bộ.

## Layout

- Khung chính rộng tối đa 480px, canh giữa; trên iPhone chiếm toàn chiều rộng.
- Lề ngang 12px. Khoảng cách giữa khối 8–12px. Khoảng cách trong thẻ 14px.
- Hàng thẻ học sinh: các thẻ chia đều chiều ngang, cao 32px; nhiều hơn 3 học sinh thì cuộn ngang, không xuống dòng.
- Lịch tháng: lưới 7 cột, tuần bắt đầu Thứ 2 (T2…CN), ô cao 36px, khoảng cách 2–4px.
- Thanh điều hướng dưới cao khoảng 64px, 4 mục chia đều, icon 20px + nhãn 11px, cộng thêm `env(safe-area-inset-bottom)`.
- Header cộng thêm `env(safe-area-inset-top)` để không bị tai thỏ che.
- Vùng bấm tối thiểu 44px (thẻ học sinh cao 32px nhưng vùng bấm mở rộng bằng padding).

## Elevation & Depth

Phẳng. Phân tầng bằng màu nền và đường viền mảnh 0.5–1px, không dùng bóng. Chỉ modal có lớp phủ đen 40% phía sau.

## Shapes

Bo góc: ô ngày 8px, nút và thẻ học sinh 10px, thẻ nội dung 12px, modal 16px, vòng tròn tích và nút mũi tên tháng bo tròn hoàn toàn.

## Components

- **Header**: nền primary, chữ trắng; bánh răng trắng 20px ở góc phải, vùng bấm 44px.
- **Thẻ học sinh**: nhãn là tên học sinh; đang chọn dùng student-tab-active.
- **Lịch (Màn 1)**: nút mũi tên tròn viền xám ở hai bên "Tháng M/YYYY". Ngày đã dạy = day-cell-taught, ngày nghỉ = day-cell-off, ngày chọn = day-cell-selected, hôm nay = viền 1.5px primary-accent. Dưới lịch: chú thích "Đã dạy / Nghỉ", dòng "Ngày dd/mm", rồi hai nút ngang nhau: "Đã dạy" (button-primary) và "Nghỉ" (button-danger). Hai nút này CHỈ hiện khi đã chọn một ngày.
- **Lương (Màn 2)**: card-total ("Tổng tháng M" bên trái, số tiền bên phải) → card-student (tên nhỏ, số tiền 22px, dòng "N buổi × giá") → box-missing chỉ hiện khi có ngày thiếu, tiêu đề "Thiếu", mỗi ngày là một chip-missing dạng `dd/mm`.
- **Chuẩn bị (Màn 3)**: các dòng cao 44px, vòng tròn 22px bên trái (chưa tích: viền primary-accent; đã tích: nền primary + dấu tích trắng), đường kẻ hairline giữa các dòng. Hai nhóm: "Chuẩn bị (ngày)" và "Đã dạy (ngày)" (vòng tròn luôn đã tích, ngày canh phải màu text-secondary).
- **Điểm (Màn 4)**: chart-box chứa đồ thị đường SVG, trục dọc cố định 0–10 với vạch 0, 5, 10, đường primary-accent dày 2px, chấm primary bán kính 4px, nhãn trục ngang B1, B2… Bên dưới là danh sách: tên bài, điểm (500), chênh lệch so với bài trước.
- **Modal**: lớp phủ đen 40%, hộp trắng rộng khoảng 86%, tiêu đề 500, ô nhập viền xám, hai nút "Hủy" (button-secondary) và "Lưu" (button-primary) cạnh nhau.
- **Cài đặt**: mở dạng modal từ bánh răng: danh sách học sinh (icon người màu primary-accent + tên), ô "Tên học sinh mới", nút "Thêm học sinh" (button-primary, có dấu +).

## Do's and Don'ts

- Làm: dùng đúng màu theo vai trò ở trên; giữ nút "Nghỉ" luôn màu đỏ đặc; hiện ô "Thiếu" chỉ khi có dữ liệu thiếu.
- Làm: trạng thái rỗng có một câu hướng dẫn và nút dẫn tới Cài đặt.
- Không: dùng màu vàng/cam cho "Nghỉ"; thêm màu mới ngoài bảng; dùng gradient, bóng đổ, hoạt ảnh dài; dùng chế độ tối; dùng emoji làm icon.
- Không: để chữ nhỏ hơn 11px; để vùng bấm nhỏ hơn 44px; để nội dung bị tai thỏ hoặc thanh Home che.
