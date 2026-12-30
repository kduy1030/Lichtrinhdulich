# TripBoard — Web Lập Kế Hoạch Du Lịch (Mobile-First)

Ứng dụng web tĩnh nhiều file (HTML/CSS/JS thuần, không cần build tool, chạy trực tiếp khi mở `index.html` hoặc deploy lên **GitHub Pages**).

## Tính năng chính
1. **Trang chủ:** Quản lý nhiều chuyến đi (tạo mới, sửa, nhân bản, xóa, lưu cục bộ trên `localStorage`). Nạp sẵn chuyến mẫu **Ninh Bình 2N1Đ** (`3.060.000 đ` nhóm 4 người).
2. **Lịch trình (dạng Google Calendar, tối đa 2 ngày):**
   - Khung giờ `00:00 – 23:59`, hiển thị tối đa 2 ngày cạnh nhau, tự co giãn kích thước block theo phút khi sửa giờ.
   - Chạm sự kiện để sửa trực tiếp, chạm ô trống để thêm mới (không cảnh báo trùng, không tự đẩy giờ).
   - Hiển thị tổng chi phí cả nhóm, bình quân/người và giữ màu theo phân loại (`Xăng xe`, `Lưu trú`, `Ăn uống`, `Vé tham quan`, `Khác`).
   - Liên kết trực tiếp tới ghim bản đồ (**Xem điểm này trên bản đồ**).
3. **Bản đồ vệ tinh (Leaflet + Esri World Imagery, không cần API key):**
   - Lớp bản đồ **Vệ tinh + Nhãn** (mặc định), **Vệ tinh thuần** và **Bản đồ đường (OSM)**.
   - Ghim nhiều điểm đánh số thứ tự `1, 2, 3...`, không vẽ đường nối.
   - Hỗ trợ chạm để ghim, kéo–thả ghim, đổi thứ tự `↑↓`, **nhập tọa độ tay hoặc dán link Google Maps**.
   - Liên kết ngược lại sự kiện lịch trình từ popup và danh sách ghim.
4. **Checklist:** Chia nhóm rõ ràng, có cột **Người phụ trách**, lọc theo trạng thái / thành viên, quản lý nhóm & thành viên.
5. **Nhập JSON & Prompt AI + Khôi phục:**
   - Có sẵn Prompt AI để chuyển bảng Excel / Google Sheet sang JSON chuẩn của web.
   - Ghi đè chuyến đang mở, xem trước & tự tách sự kiện qua đêm về khung `00:00 – 23:59`.
   - Tự động lưu tối đa 5 bản snapshot trước khi ghi đè để **khôi phục 1 chạm** bằng nút `↺ Khôi phục`.

## Cấu trúc thư mục
```text
trip-planner-app/
├── index.html
├── css/
│   ├── tokens.css        # Bảng màu #131B2B, #2F4A63, #5B91A3, #CFEAE0 & màu phân loại
│   ├── layout.css        # Mobile-first shell, trang chủ, bottom nav, modal
│   ├── calendar.css      # Lưới lịch 00:00–23:59 tối đa 2 ngày
│   ├── map.css           # Bản đồ vệ tinh, pin số, drawer danh sách
│   └── checklist.css     # Checklist chia nhóm + cột người phụ trách
└── js/
    ├── constants.js
    ├── utils.js
    ├── sample-data.js    # Chuyến mẫu Ninh Bình 2N1Đ
    ├── store.js          # localStorage + snapshot khôi phục
    ├── ui.js             # Modal, toast, confirm dialog
    ├── home.js
    ├── calendar.js
    ├── map.js
    ├── checklist.js
    ├── json-importer.js  # Prompt AI, validate, ghi đè, xuất/nhập JSON
    └── app.js
```

## Cách chạy & deploy
- **Xem ngay trên máy:** giải nén, mở trực tiếp `index.html` bằng trình duyệt (cần Internet để tải Leaflet CDN và ảnh vệ tinh Esri).
- **Deploy GitHub Pages:** đẩy toàn bộ nội dung thư mục `trip-planner-app/` lên root của repository GitHub, vào **Settings → Pages → Deploy from a branch** chọn nhánh `main` / thư mục `/ (root)`.

## Lưu ý về tọa độ mẫu
Tọa độ 6 ghim trong chuyến mẫu Ninh Bình là tọa độ **ước lượng gần đúng**; bạn có thể kéo ghim hoặc dán link Google Maps trực tiếp trong tab **Bản đồ** để chỉnh chính xác vị trí khách sạn/quán ăn.
