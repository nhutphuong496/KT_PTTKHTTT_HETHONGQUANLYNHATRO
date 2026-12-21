# Hệ thống quản lý Nhà Trọ Phương Thái Phước

Web tĩnh (HTML/CSS/JavaScript thuần), không cần cài đặt hay server. Dữ liệu lưu bằng localStorage của trình duyệt.

## Cách chạy
Mở `index.html` bằng trình duyệt (hoặc dùng Live Server của VS Code). Lần đầu mở sẽ tự nạp dữ liệu mẫu;
muốn xóa vào **Cài đặt → Xóa dữ liệu**.

## Cấu trúc
```
He_Thong_Quan_Ly_Nha_Tro/
├── index.html            Tổng quan (sơ đồ phòng, công nợ, biểu đồ)
├── html/                 phong, khach-thue, hop-dong, dien-nuoc, hoa-don, lich-su, cai-dat
├── css/                  base.css (màu, font) · layout.css (khung trang) · components.css (nút, bảng, form...)
├── js/
│   ├── utils.js          định dạng, hộp thoại, thông báo, in
│   ├── storage.js        lưu/đọc dữ liệu (lớp DB)
│   ├── domain.js         nghiệp vụ: hợp đồng, điện nước, hóa đơn, công nợ
│   ├── history.js        ghi nhật ký hoạt động (chỉ ghi thêm)
│   ├── seed.js           dữ liệu mẫu
│   ├── layout.js         thanh điều hướng
│   └── <trang>.js        mã riêng của từng trang
└── asstes/               logo, favicon
```

## Chức năng
Quản lý phòng · khách thuê · hợp đồng (tạo, gia hạn, trả phòng, in) · ghi điện nước ·
lập hóa đơn, thu tiền, in · theo dõi công nợ · sao lưu/khôi phục dữ liệu ·
**lịch sử hoạt động** (tự ghi mọi thao tác, không thể sửa/xóa, xuất được CSV;
khi xóa dữ liệu thì lưu lại toàn bộ nội dung bị xóa, kể cả từng dòng dịch vụ của hóa đơn).
