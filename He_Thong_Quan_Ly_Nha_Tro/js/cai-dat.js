'use strict';
/* ===== Trang Cài đặt ===== */
(function () {
  const s = DB.data.settings;
  const fInfo = $('#form-info'), fPrice = $('#form-price');

  /* Đổ dữ liệu hiện tại vào form */
  [fInfo, fPrice].forEach((f) => {
    Array.from(f.elements).forEach((el) => { if (el.name && s[el.name] != null) el.value = s[el.name]; });
  });

  function submit(form, msg) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      Object.assign(DB.data.settings, getForm(form));
      DB.save();
      toast(msg);
    });
  }
  submit(fInfo, 'Đã lưu thông tin nhà trọ');
  submit(fPrice, 'Đã lưu đơn giá');

  $('#btn-export').addEventListener('click', () => {
    downloadFile(`nhatro-sao-luu-${todayISO()}.json`, DB.exportJSON());
    toast('Đã tải bản sao lưu');
  });

  const file = $('#file-import');
  $('#btn-import').addEventListener('click', () => file.click());
  file.addEventListener('change', async () => {
    const f = file.files[0];
    if (!f) return;
    if (!(await confirmDialog('Dữ liệu hiện tại sẽ bị thay bằng nội dung trong tệp. Tiếp tục?', { okText: 'Khôi phục', danger: true }))) { file.value = ''; return; }
    try {
      DB.importJSON(await f.text());
      toast('Đã khôi phục dữ liệu');
      setTimeout(() => location.reload(), 800);
    } catch (err) { toast(err.message || 'Không đọc được tệp sao lưu.', 'bad'); }
    file.value = '';
  });

  $('#btn-demo').addEventListener('click', async () => {
    if (await confirmDialog('Toàn bộ dữ liệu hiện tại sẽ bị thay bằng dữ liệu mẫu. Tiếp tục?', { okText: 'Nạp dữ liệu mẫu', danger: true })) {
      DB.resetDemo(); toast('Đã nạp dữ liệu mẫu'); setTimeout(() => location.reload(), 800);
    }
  });
  $('#btn-clear').addEventListener('click', async () => {
    if (await confirmDialog('Xóa toàn bộ phòng, khách, hợp đồng, chỉ số và hóa đơn? Không thể hoàn tác (hãy sao lưu trước).', { okText: 'Xóa tất cả', danger: true })) {
      DB.clearAll(); toast('Đã xóa dữ liệu'); setTimeout(() => location.reload(), 800);
    }
  });
})();
