'use strict';
/* ===== Trang Cài đặt ===== */
(function () {
  const s = DB.data.settings;
  const fInfo = $('#form-info'), fPrice = $('#form-price');

  /* Đổ dữ liệu hiện tại vào form */
  [fInfo, fPrice].forEach((f) => {
    Array.from(f.elements).forEach((el) => { if (el.name && s[el.name] != null) el.value = s[el.name]; });
  });

  const LABELS = { tenNhaTro: 'tên nhà trọ', tenChu: 'tên chủ trọ', sdt: 'điện thoại', diaChi: 'địa chỉ', nganHang: 'tài khoản nhận tiền',
    giaDien: 'giá điện', giaNuoc: 'giá nước', phiInternet: 'phí internet', phiRac: 'phí rác', phiXe: 'phí gửi xe' };
  const FMT = { giaDien: fmtMoney, giaNuoc: fmtMoney, phiInternet: fmtMoney, phiRac: fmtMoney, phiXe: fmtMoney };

  function submit(form, msg, title) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      const v = getForm(form);
      const ch = Log.diff(DB.data.settings, v, LABELS, FMT);
      Object.assign(DB.data.settings, v);
      DB.save();
      if (ch) Log.add('caidat', 'Sửa', `${title}: ${ch}`);
      toast(msg);
    });
  }
  submit(fInfo, 'Đã lưu thông tin nhà trọ', 'Sửa thông tin nhà trọ');
  submit(fPrice, 'Đã lưu đơn giá', 'Sửa đơn giá');

  $('#btn-export').addEventListener('click', () => {
    downloadFile(`nhatro-sao-luu-${todayISO()}.json`, DB.exportJSON());
    Log.add('caidat', 'Sao lưu', 'Tải bản sao lưu dữ liệu về máy');
    toast('Đã tải bản sao lưu');
  });

  const file = $('#file-import');
  $('#btn-import').addEventListener('click', () => file.click());
  file.addEventListener('change', async () => {
    const f = file.files[0];
    if (!f) return;
    if (!(await confirmDialog('Dữ liệu hiện tại sẽ bị thay bằng nội dung trong tệp. Tiếp tục?', { okText: 'Khôi phục', danger: true }))) { file.value = ''; return; }
    try {
      const snap = Domain.snapshotAll(true);
      DB.importJSON(await f.text());
      Log.add('caidat', 'Khôi phục', `Khôi phục dữ liệu từ tệp ${f.name}. Dữ liệu cũ bị thay (${snap.phong.length} phòng, ${snap.khach.length} khách, ${snap.hopDong.length} hợp đồng, ${snap.hoaDon.length} hóa đơn) đã được lưu lại`, snap);
      toast('Đã khôi phục dữ liệu');
      setTimeout(() => location.reload(), 800);
    } catch (err) { toast(err.message || 'Không đọc được tệp sao lưu.', 'bad'); }
    file.value = '';
  });

  $('#btn-demo').addEventListener('click', async () => {
    if (await confirmDialog('Toàn bộ dữ liệu hiện tại sẽ bị thay bằng dữ liệu mẫu. Tiếp tục?', { okText: 'Nạp dữ liệu mẫu', danger: true })) {
      const snap = Domain.snapshotAll(true);
      DB.resetDemo(); Log.add('caidat', 'Nạp dữ liệu mẫu', `Thay toàn bộ dữ liệu bằng bộ dữ liệu mẫu. Dữ liệu cũ (${snap.phong.length} phòng, ${snap.khach.length} khách, ${snap.hopDong.length} hợp đồng, ${snap.hoaDon.length} hóa đơn) đã được lưu lại`, snap); toast('Đã nạp dữ liệu mẫu'); setTimeout(() => location.reload(), 800);
    }
  });
  $('#btn-clear').addEventListener('click', async () => {
    if (await confirmDialog('Xóa toàn bộ phòng, khách, hợp đồng, chỉ số và hóa đơn? Không thể hoàn tác (hãy sao lưu trước).', { okText: 'Xóa tất cả', danger: true })) {
      const snap = Domain.snapshotAll(false);
      DB.clearAll(); Log.add('caidat', 'Xóa', `Xóa toàn bộ dữ liệu (${snap.phong.length} phòng, ${snap.khach.length} khách, ${snap.hopDong.length} hợp đồng, ${snap.hoaDon.length} hóa đơn). Đã lưu lại toàn bộ nội dung`, snap); toast('Đã xóa dữ liệu'); setTimeout(() => location.reload(), 800);
    }
  });
})();
