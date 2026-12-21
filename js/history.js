'use strict';
/* ===== Nhật ký hoạt động =====
   Chỉ có hàm GHI THÊM. Không có hàm sửa hay xóa bản ghi nào,
   và DB cũng chặn mọi thao tác sửa/xóa lên bảng "history". */
const Log = {
  /** Ghi một dòng lịch sử. loai: phong | khach | hopdong | diennuoc | hoadon | caidat | hethong */
  add(loai, hanhDong, moTa, chiTiet = null) {
    const d = new Date();
    const time = `${toISO(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
    const entry = { id: DB.uid('ls'), time, loai, hanhDong, moTa };
    if (chiTiet) entry.chiTiet = JSON.parse(JSON.stringify(chiTiet)); // bản chụp toàn bộ dữ liệu bị xóa
    DB.data.history.push(entry);
    DB.save();
  },

  /** So sánh dữ liệu cũ/mới, trả về chuỗi "giá thuê: 1.800.000 ₫ → 2.000.000 ₫; ..." */
  diff(oldObj, patch, labels, fmt = {}) {
    const show = (k, x) => (fmt[k] ? fmt[k](x) : (x === '' || x == null ? '(trống)' : x));
    return Object.keys(labels)
      .filter((k) => k in patch && String(oldObj[k] ?? '') !== String(patch[k] ?? ''))
      .map((k) => `${labels[k]}: ${show(k, oldObj[k])} → ${show(k, patch[k])}`)
      .join('; ');
  },
};
