'use strict';
/* ===== Trang Hóa đơn: lập hóa đơn, thu tiền, in ===== */
(function () {
  const month = $('#month'), rows = $('#invoice-rows'), empty = $('#empty');
  const q = $('#q'), fState = $('#f-state'), fAll = $('#f-all');

  /* Đọc tham số URL (từ trang Tổng quan): ?month=&q=&all=1&state=debt */
  const p = query();
  month.value = /^\d{4}-\d{2}$/.test(p.get('month') || '') ? p.get('month') : thisMonth();
  q.value = p.get('q') || '';
  fAll.checked = p.get('all') === '1';
  fState.value = p.get('state') === 'debt' ? 'debt' : '';

  const tag = (i) => `phòng ${(Domain.room(i.roomId) || {}).ma}, ${fmtMonth(i.thang).toLowerCase()}`;

  function filtered() {
    const kw = q.value.trim().toLowerCase();
    return DB.data.invoices
      .filter((i) => fAll.checked || i.thang === month.value)
      .filter((i) => {
        if (fState.value === 'debt' && Domain.debt(i) <= 0) return false;
        if (fState.value === 'paid' && Domain.debt(i) > 0) return false;
        if (!kw) return true;
        const r = Domain.room(i.roomId) || {}, t = Domain.tenant(i.tenantId) || {};
        return (r.ma || '').toLowerCase().includes(kw) || (t.hoTen || '').toLowerCase().includes(kw);
      })
      .sort((a, b) => b.thang.localeCompare(a.thang) || (Domain.room(a.roomId).ma).localeCompare(Domain.room(b.roomId).ma, 'vi', { numeric: true }));
  }

  function render() {
    const list = filtered();
    const sum = (fn) => list.reduce((s, i) => s + fn(i), 0);
    const tong = sum((i) => i.tong), thu = sum((i) => Math.min(Domain.paid(i), i.tong)), no = sum((i) => Math.max(0, Domain.debt(i)));
    $('#stats').innerHTML = `
      <div class="stat"><div class="stat-label">Tổng phải thu</div><div class="stat-value">${fmtMoney(tong)}</div><div class="stat-note">${list.length} hóa đơn</div></div>
      <div class="stat"><div class="stat-label">Đã thu</div><div class="stat-value">${fmtMoney(thu)}</div></div>
      <div class="stat"><div class="stat-label">Còn lại</div><div class="stat-value ${no > 0 ? 'bad' : ''}">${fmtMoney(no)}</div></div>`;

    rows.innerHTML = list.map((i) => {
      const r = Domain.room(i.roomId) || {}, t = Domain.tenant(i.tenantId) || {};
      const st = Domain.invoiceState(i);
      const dv = i.dichVu.reduce((s, x) => s + x.tien, 0) + (i.phuThu || 0) - (i.giamTru || 0);
      return `<tr>
        <td><strong>${esc(r.ma)}</strong></td>
        <td class="nowrap">${fmtMonth(i.thang)}</td>
        <td>${esc(t.hoTen)}</td>
        <td class="r num">${fmtMoney(i.tienPhong)}</td>
        <td class="r num">${fmtMoney(i.dien.tien)}<span class="cell-sub">${fmtNum(i.dien.soLuong)} kWh</span></td>
        <td class="r num">${fmtMoney(i.nuoc.tien)}<span class="cell-sub">${fmtNum(i.nuoc.soLuong)} m³</span></td>
        <td class="r num">${fmtMoney(dv)}</td>
        <td class="r num"><strong>${fmtMoney(i.tong)}</strong></td>
        <td class="r num">${fmtMoney(Math.max(0, Domain.debt(i)))}</td>
        <td><span class="badge ${Domain.INVOICE_STATE[st].badge}">${Domain.INVOICE_STATE[st].label}</span></td>
        <td><div class="row-actions"><button type="button" class="btn btn-sm" data-open="${i.id}">Chi tiết</button></div></td>
      </tr>`;
    }).join('');

    empty.hidden = list.length > 0;
    rows.closest('table').hidden = list.length === 0;
    if (!list.length) {
      empty.innerHTML = `<strong>Chưa có hóa đơn</strong>Nhập điện nước rồi bấm "Lập hóa đơn tháng này".<br><a class="btn btn-primary" href="dien-nuoc.html?month=${month.value}">Nhập điện nước</a>`;
    }
  }

  /* ---------- Lập hóa đơn hàng loạt ---------- */
  $('#btn-generate').addEventListener('click', () => {
    const res = Domain.generateInvoices(month.value);
    if (res.created) Log.add('hoadon', 'Lập hóa đơn', `Lập ${res.created} hóa đơn ${fmtMonth(month.value).toLowerCase()}`);
    if (res.created) toast(`Đã lập ${res.created} hóa đơn ${fmtMonth(month.value).toLowerCase()}`);
    else if (res.existed && !res.missing.length) toast('Tháng này đã lập đủ hóa đơn.', 'warn');
    if (res.missing.length) toast(`Chưa có chỉ số điện nước: ${res.missing.join(', ')}`, 'warn');
    if (!res.created && !res.existed && !res.missing.length) toast('Không có hợp đồng nào cần lập hóa đơn tháng này.', 'warn');
    fAll.checked = false;
    render();
  });

  /* ---------- Chi tiết hóa đơn ---------- */
  function detailHTML(i) {
    const r = Domain.room(i.roomId) || {}, t = Domain.tenant(i.tenantId) || {};
    const st = Domain.invoiceState(i);
    const owed = Math.max(0, Domain.debt(i));
    return `
      <p style="margin-bottom:12px"><strong>Phòng ${esc(r.ma)}</strong>, ${esc(t.hoTen)}, ${fmtMonth(i.thang)}
        <span class="badge ${Domain.INVOICE_STATE[st].badge}" style="margin-left:6px">${Domain.INVOICE_STATE[st].label}</span></p>
      <table class="inv-lines">
        <tr><td>Tiền phòng</td><td>${fmtMoney(i.tienPhong)}</td></tr>
        <tr><td>Điện<span class="detail">${fmtNum(i.dien.cu)} đến ${fmtNum(i.dien.moi)}: ${fmtNum(i.dien.soLuong)} kWh x ${fmtMoney(i.dien.donGia)}</span></td><td>${fmtMoney(i.dien.tien)}</td></tr>
        <tr><td>Nước<span class="detail">${fmtNum(i.nuoc.cu)} đến ${fmtNum(i.nuoc.moi)}: ${fmtNum(i.nuoc.soLuong)} m³ x ${fmtMoney(i.nuoc.donGia)}</span></td><td>${fmtMoney(i.nuoc.tien)}</td></tr>
        ${i.dichVu.map((x) => `<tr><td>${esc(x.ten)}${x.sl > 1 ? `<span class="detail">${x.sl} x ${fmtMoney(x.donGia)}</span>` : ''}</td><td>${fmtMoney(x.tien)}</td></tr>`).join('')}
        ${i.phuThu ? `<tr><td>Phụ thu${i.ghiChu ? `<span class="detail">${esc(i.ghiChu)}</span>` : ''}</td><td>${fmtMoney(i.phuThu)}</td></tr>` : ''}
        ${i.giamTru ? `<tr><td>Giảm trừ</td><td>-${fmtMoney(i.giamTru)}</td></tr>` : ''}
        <tr class="total"><td>Tổng cộng</td><td>${fmtMoney(i.tong)}</td></tr>
      </table>

      <div class="sub-title">Điều chỉnh</div>
      <div class="form-grid cols-3">
        <div class="field"><label for="d-pt">Phụ thu (₫)</label><input class="input" id="d-pt" type="number" min="0" step="1000" value="${i.phuThu || 0}"></div>
        <div class="field"><label for="d-gt">Giảm trừ (₫)</label><input class="input" id="d-gt" type="number" min="0" step="1000" value="${i.giamTru || 0}"></div>
        <div class="field"><label for="d-gc">Lý do phụ thu</label><input class="input" id="d-gc" value="${esc(i.ghiChu)}"></div>
      </div>
      <div style="margin-top:10px"><button type="button" class="btn btn-sm" data-act="adjust">Cập nhật số tiền</button></div>

      <div class="sub-title">Thu tiền</div>
      ${i.payments.length ? `<table class="inv-lines">${i.payments.map((x) =>
        `<tr><td>${fmtDate(x.ngay)}, ${esc(x.hinhThuc)}</td><td>${fmtMoney(x.soTien)} <button type="button" class="btn btn-sm btn-danger" data-act="delpay" data-pay="${x.id}" aria-label="Xóa khoản thu">Xóa</button></td></tr>`).join('')}</table>` : '<p class="muted">Chưa có khoản thu nào.</p>'}
      ${owed > 0 ? `<div class="form-grid cols-3" style="margin-top:12px">
        <div class="field"><label for="p-tien">Số tiền thu (₫)</label><input class="input" id="p-tien" type="number" min="1" step="1000" value="${owed}"></div>
        <div class="field"><label for="p-ngay">Ngày thu</label><input class="input" id="p-ngay" type="date" value="${todayISO()}"></div>
        <div class="field"><label for="p-ht">Hình thức</label><select class="input" id="p-ht"><option>Tiền mặt</option><option>Chuyển khoản</option></select></div>
      </div>
      <div style="margin-top:10px"><button type="button" class="btn btn-primary btn-sm" data-act="pay">Ghi nhận thu tiền</button></div>` : '<p style="margin-top:8px"><span class="badge ok">Đã thu đủ</span></p>'}`;
  }

  function openDetail(id) {
    const m = openModal({
      title: 'Chi tiết hóa đơn', size: 'lg',
      body: detailHTML(Domain.invoice(id)),
      actions: '<button type="button" class="btn" data-act="print">In hóa đơn</button><button type="button" class="btn btn-danger" data-act="delete">Xóa hóa đơn</button>',
    });
    const refresh = () => { $('.modal-body', m.dlg).innerHTML = detailHTML(Domain.invoice(id)); render(); };

    m.dlg.addEventListener('click', async (e) => {
      const a = e.target.closest('[data-act]');
      if (!a) return;
      const inv = Domain.invoice(id);
      const act = a.dataset.act;

      if (act === 'adjust') {
        const nv = { phuThu: Number($('#d-pt', m.dlg).value) || 0, giamTru: Number($('#d-gt', m.dlg).value) || 0, ghiChu: $('#d-gc', m.dlg).value.trim() };
        const ch = Log.diff(inv, nv, { phuThu: 'phụ thu', giamTru: 'giảm trừ', ghiChu: 'lý do' }, { phuThu: fmtMoney, giamTru: fmtMoney });
        Object.assign(inv, nv);
        Domain.recalc(inv); DB.save(); refresh(); toast('Đã cập nhật hóa đơn');
        if (ch) Log.add('hoadon', 'Sửa', `Điều chỉnh hóa đơn ${tag(inv)}: ${ch}; tổng mới ${fmtMoney(inv.tong)}`);
      }
      if (act === 'pay') {
        const soTien = Number($('#p-tien', m.dlg).value), ngay = $('#p-ngay', m.dlg).value;
        if (!(soTien > 0) || !ngay) { toast('Nhập số tiền và ngày thu.', 'bad'); return; }
        if (soTien > Domain.debt(inv)) { toast('Số tiền thu lớn hơn số còn nợ.', 'bad'); return; }
        const hinhThuc = $('#p-ht', m.dlg).value;
        Domain.addPayment(id, { soTien, ngay, hinhThuc });
        Log.add('hoadon', 'Thu tiền', `Thu ${fmtMoney(soTien)} ${tag(inv)} ngày ${fmtDate(ngay)} (${hinhThuc})`);
        refresh(); toast('Đã ghi nhận thu ' + fmtMoney(soTien));
      }
      if (act === 'delpay') {
        const gone = inv.payments.find((x) => x.id === a.dataset.pay);
        const snap = gone ? { khoanThu: gone, hoaDon: Domain.snapInvoice(inv) } : null; // chụp trước khi xóa
        inv.payments = inv.payments.filter((x) => x.id !== a.dataset.pay);
        if (gone) Log.add('hoadon', 'Xóa', `Xóa khoản thu ${fmtMoney(gone.soTien)} (${fmtDate(gone.ngay)}) của hóa đơn ${tag(inv)}`, snap);
        DB.save(); refresh(); toast('Đã xóa khoản thu');
      }
      if (act === 'print') printHTML('Hóa đơn', printHTMLBody(inv));
      if (act === 'delete') {
        if (await confirmDialog('Xóa hóa đơn này? Các khoản thu đã ghi cũng sẽ mất.', { okText: 'Xóa hóa đơn', danger: true })) {
          Log.add('hoadon', 'Xóa', `Xóa hóa đơn ${tag(inv)}, tổng ${fmtMoney(inv.tong)}`, { hoaDon: Domain.snapInvoice(inv) });
          DB.remove('invoices', id); m.close(); render(); toast('Đã xóa hóa đơn');
        }
      }
    });
  }

  /* ---------- Bản in ---------- */
  function printHTMLBody(i) {
    const st = Domain.settings(), r = Domain.room(i.roomId) || {}, t = Domain.tenant(i.tenantId) || {};
    const line = (name, detail, money) => `<tr><td>${name}${detail ? `<br><small>${detail}</small>` : ''}</td><td class="r">${money}</td></tr>`;
    return `
      <div class="head"><b>${esc(st.tenNhaTro)}</b><br>${esc(st.diaChi)}${st.sdt ? ' - ĐT: ' + esc(st.sdt) : ''}</div>
      <h1>HÓA ĐƠN TIỀN PHÒNG</h1>
      <p class="center">${fmtMonth(i.thang)}</p>
      <p>Phòng: <b>${esc(r.ma)}</b> &nbsp; Khách thuê: <b>${esc(t.hoTen)}</b></p>
      <table>
        <tr><th>Khoản mục</th><th class="r">Thành tiền</th></tr>
        ${line('Tiền phòng', '', fmtMoney(i.tienPhong))}
        ${line('Tiền điện', `${fmtNum(i.dien.cu)} - ${fmtNum(i.dien.moi)} = ${fmtNum(i.dien.soLuong)} kWh x ${fmtMoney(i.dien.donGia)}`, fmtMoney(i.dien.tien))}
        ${line('Tiền nước', `${fmtNum(i.nuoc.cu)} - ${fmtNum(i.nuoc.moi)} = ${fmtNum(i.nuoc.soLuong)} m³ x ${fmtMoney(i.nuoc.donGia)}`, fmtMoney(i.nuoc.tien))}
        ${i.dichVu.map((x) => line(esc(x.ten), x.sl > 1 ? `${x.sl} x ${fmtMoney(x.donGia)}` : '', fmtMoney(x.tien))).join('')}
        ${i.phuThu ? line('Phụ thu', esc(i.ghiChu), fmtMoney(i.phuThu)) : ''}
        ${i.giamTru ? line('Giảm trừ', '', '-' + fmtMoney(i.giamTru)) : ''}
        <tr class="total"><td>TỔNG CỘNG</td><td class="r">${fmtMoney(i.tong)}</td></tr>
        <tr><td>Đã thu</td><td class="r">${fmtMoney(Domain.paid(i))}</td></tr>
        <tr class="total"><td>CÒN LẠI</td><td class="r">${fmtMoney(Math.max(0, Domain.debt(i)))}</td></tr>
      </table>
      ${st.nganHang ? `<p>Chuyển khoản: ${esc(st.nganHang)}</p>` : ''}
      <div class="sign"><div></div><div><i>Chủ trọ</i><br><br><br><br>${esc(st.tenChu)}</div></div>`;
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-open]');
    if (b) openDetail(b.dataset.open);
  });
  [month, q, fState, fAll].forEach((el) => el.addEventListener('input', render));
  render();
})();
