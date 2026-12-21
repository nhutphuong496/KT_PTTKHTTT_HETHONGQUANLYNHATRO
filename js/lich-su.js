'use strict';
/* ===== Trang Lịch sử hoạt động (chỉ xem – không có chức năng sửa/xóa) =====
   Với các thao tác xóa, lịch sử lưu cả bản chụp toàn bộ dữ liệu bị xóa (h.chiTiet). */
(function () {
  const rows = $('#log-rows'), empty = $('#empty'), more = $('#btn-more');
  const q = $('#q'), fType = $('#f-type'), fFrom = $('#f-from'), fTo = $('#f-to');
  const PAGE = 50;
  let limit = PAGE;

  const TYPES = { phong: 'Phòng', khach: 'Khách thuê', hopdong: 'Hợp đồng', diennuoc: 'Điện nước', hoadon: 'Hóa đơn', caidat: 'Cài đặt' };
  const BADGE = {
    'Thêm': 'ok', 'Thu tiền': 'ok', 'Lập hóa đơn': 'ok',
    'Sửa': 'info', 'Gia hạn': 'info', 'Nhập chỉ số': 'info',
    'Trả phòng': 'warn', 'Khôi phục': 'warn', 'Nạp dữ liệu mẫu': 'warn',
    'Xóa': 'bad',
  };

  /* ---------- Biến bản chụp thành các mục dễ đọc ----------
     Mỗi mục: { summary, rows: [[nhãn, giá trị], ...] } – dùng chung cho cửa sổ xem và file CSV. */
  const money = fmtMoney;
  const clean = (rs) => rs.filter(([, v]) => v !== '' && v != null);

  const tenantEntity = (t) => ({
    summary: `${t.hoTen}${t.sdt ? ', ' + t.sdt : ''}`,
    rows: clean([['Họ tên', t.hoTen], ['Điện thoại', t.sdt], ['CCCD', t.cccd], ['Ngày sinh', t.ngaySinh ? fmtDate(t.ngaySinh) : ''],
      ['Quê quán', t.queQuan], ['Biển số xe', t.bienSo], ['Ghi chú', t.ghiChu]]),
  });

  const roomEntity = (r) => ({
    summary: `Phòng ${r.ma}, tầng ${r.tang}`,
    rows: clean([['Mã phòng', r.ma], ['Tầng', r.tang], ['Diện tích', fmtNum(r.dienTich) + ' m²'], ['Giá thuê', money(r.gia)],
      ['Tiền cọc', money(r.coc)], ['Tiện nghi', r.tienNghi], ['Sửa chữa', r.suaChua ? 'Có' : 'Không'], ['Ghi chú', r.ghiChu]]),
  });

  function contractEntity(c) {
    const dv = [];
    const sv = c.dichVu || {};
    if (sv.internet) dv.push('Internet');
    if (sv.rac) dv.push('Rác, vệ sinh');
    if (sv.soXe > 0) dv.push(`Gửi ${sv.soXe} xe`);
    const ended = c.trangThai === 'ketthuc';
    return {
      summary: `${c.ma}, phòng ${c.maPhong}, ${c.tenKhach}`,
      rows: clean([
        ['Mã hợp đồng', c.ma], ['Phòng', c.maPhong], ['Khách thuê', c.tenKhach], ['Số người ở', c.nguoiO],
        ['Bắt đầu', fmtDate(c.ngayBatDau)], ['Thời hạn', `${c.soThang} tháng (đến ${fmtDate(addMonthsISO(c.ngayBatDau, c.soThang))})`],
        ['Giá thuê', money(c.gia)], ['Tiền cọc', money(c.coc)], ['Thu tiền vào ngày', c.ngayThu],
        ['Chỉ số đầu', `Điện ${fmtNum(c.dienDau)} kWh, nước ${fmtNum(c.nuocDau)} m³`],
        ['Dịch vụ', dv.join(', ') || 'Không có'], ['Điều khoản thêm', c.ghiChu],
        ['Trạng thái', ended ? 'Đã kết thúc' : 'Đang hiệu lực'],
        ended ? ['Ngày trả phòng', fmtDate(c.ngayKetThuc)] : null,
        ended ? ['Khấu trừ cọc', money(c.khauTru || 0)] : null,
        ended ? ['Hoàn cọc', money(c.cocHoan || 0)] : null,
        ended ? ['Ghi chú trả phòng', c.ghiChuTra] : null,
      ].filter(Boolean)),
    };
  }

  function invoiceEntity(i) {
    const paid = i.payments.reduce((s, p) => s + p.soTien, 0);
    return {
      summary: `Phòng ${i.maPhong}, ${fmtMonth(i.thang).toLowerCase()}, tổng ${money(i.tong)}`,
      rows: clean([
        ['Phòng', i.maPhong], ['Khách thuê', i.tenKhach], ['Kỳ hóa đơn', fmtMonth(i.thang)], ['Ngày lập', fmtDate(i.ngayTao)],
        ['Tiền phòng', money(i.tienPhong)],
        ['Tiền điện', `${fmtNum(i.dien.cu)} → ${fmtNum(i.dien.moi)} = ${fmtNum(i.dien.soLuong)} kWh × ${money(i.dien.donGia)} = ${money(i.dien.tien)}`],
        ['Tiền nước', `${fmtNum(i.nuoc.cu)} → ${fmtNum(i.nuoc.moi)} = ${fmtNum(i.nuoc.soLuong)} m³ × ${money(i.nuoc.donGia)} = ${money(i.nuoc.tien)}`],
        ...i.dichVu.map((x) => [x.ten, `${x.sl} × ${money(x.donGia)} = ${money(x.tien)}`]),
        ['Phụ thu', money(i.phuThu || 0) + (i.ghiChu ? ` (${i.ghiChu})` : '')],
        ['Giảm trừ', money(i.giamTru || 0)],
        ['Tổng cộng', money(i.tong)], ['Đã thu', money(paid)], ['Còn lại', money(Math.max(0, i.tong - paid))],
        ...i.payments.map((p) => ['Khoản thu ' + fmtDate(p.ngay), `${money(p.soTien)} (${p.hinhThuc})`]),
      ]),
    };
  }

  const readingEntity = (r) => ({
    summary: `Phòng ${r.maPhong}, ${fmtMonth(r.thang).toLowerCase()}`,
    rows: [['Phòng', r.maPhong], ['Kỳ', fmtMonth(r.thang)],
      ['Điện', `${fmtNum(r.dienCu)} → ${fmtNum(r.dienMoi)} (${fmtNum(r.dienMoi - r.dienCu)} kWh)`],
      ['Nước', `${fmtNum(r.nuocCu)} → ${fmtNum(r.nuocMoi)} (${fmtNum(r.nuocMoi - r.nuocCu)} m³)`]],
  });

  const paymentEntity = (p) => ({
    summary: `${money(p.soTien)} ngày ${fmtDate(p.ngay)}`,
    rows: [['Ngày thu', fmtDate(p.ngay)], ['Số tiền', money(p.soTien)], ['Hình thức', p.hinhThuc]],
  });

  const settingsEntity = (s) => ({
    summary: s.tenNhaTro,
    rows: clean([['Tên nhà trọ', s.tenNhaTro], ['Chủ trọ', s.tenChu], ['Địa chỉ', s.diaChi], ['Điện thoại', s.sdt], ['Tài khoản nhận tiền', s.nganHang],
      ['Giá điện', money(s.giaDien)], ['Giá nước', money(s.giaNuoc)], ['Internet', money(s.phiInternet)], ['Rác', money(s.phiRac)], ['Gửi xe', money(s.phiXe)]]),
  });

  const SECTIONS = [
    ['phong', 'Phòng', roomEntity], ['khach', 'Khách thuê', tenantEntity], ['hopDong', 'Hợp đồng', contractEntity],
    ['hoaDon', 'Hóa đơn', invoiceEntity], ['chiSo', 'Chỉ số điện nước', readingEntity],
    ['khoanThu', 'Khoản thu đã xóa', paymentEntity], ['caiDat', 'Cài đặt cũ', settingsEntity],
  ];
  const sectionsOf = (ct) => SECTIONS
    .filter(([k]) => ct[k])
    .map(([k, title, fn]) => ({ title, items: [].concat(ct[k]).map(fn) }))
    .filter((s) => s.items.length);

  /** Văn bản phẳng của bản chụp (cho file CSV). */
  const flatten = (ct) => (ct ? sectionsOf(ct).map((s) => `${s.title}: ` + s.items.map((it) =>
    `${it.summary} [${it.rows.map(([k, v]) => `${k}: ${v}`).join('; ')}]`).join(' | ')).join(' || ') : '');

  /* ---------- Cửa sổ xem chi tiết ---------- */
  const kv = (rs) => `<dl class="kv">${rs.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`;

  function showDetail(h) {
    const secs = sectionsOf(h.chiTiet);
    const body = `<p class="hist-meta">${fmtDate(h.time.slice(0, 10))} ${h.time.slice(11, 19)}</p><p style="margin-bottom:14px"><strong>${esc(h.moTa)}</strong></p>`
      + secs.map((s) => `<div class="sub-title">${esc(s.title)} (${s.items.length})</div>` + s.items.map((it) =>
        s.items.length === 1 ? kv(it.rows)
          : `<details class="hist-item" ${s.items.length <= 3 ? 'open' : ''}><summary>${esc(it.summary)}</summary>${kv(it.rows)}</details>`).join('')).join('');
    openModal({ title: `Bản lưu: ${h.hanhDong}`, size: 'lg', body });
  }

  /* ---------- Danh sách ---------- */
  /** Mới nhất lên trên; cùng giây thì bản ghi sau (index lớn hơn) lên trước. */
  function filtered() {
    const kw = q.value.trim().toLowerCase();
    return DB.data.history
      .map((h, idx) => ({ ...h, idx }))
      .filter((h) => (!fType.value || h.loai === fType.value)
        && (!fFrom.value || h.time.slice(0, 10) >= fFrom.value)
        && (!fTo.value || h.time.slice(0, 10) <= fTo.value)
        && (!kw || h.moTa.toLowerCase().includes(kw) || h.hanhDong.toLowerCase().includes(kw)
          || (h.chiTiet && flatten(h.chiTiet).toLowerCase().includes(kw))))
      .sort((a, b) => b.time.localeCompare(a.time) || b.idx - a.idx);
  }

  function render() {
    const list = filtered();
    $('#total').textContent = `${DB.data.history.length} bản ghi`;
    rows.innerHTML = list.slice(0, limit).map((h) => `<tr>
      <td class="nowrap">${fmtDate(h.time.slice(0, 10))}<span class="cell-sub">${h.time.slice(11, 19)}</span></td>
      <td>${esc(TYPES[h.loai] || 'Hệ thống')}</td>
      <td><span class="badge ${BADGE[h.hanhDong] || 'mute'}">${esc(h.hanhDong)}</span></td>
      <td>${esc(h.moTa)}${h.chiTiet ? `<button type="button" class="btn btn-sm has-detail" data-detail="${h.idx}">Xem toàn bộ nội dung đã lưu</button>` : ''}</td></tr>`).join('');
    more.hidden = list.length <= limit;
    more.textContent = `Xem thêm (còn ${list.length - limit})`;
    empty.hidden = list.length > 0;
    rows.closest('table').hidden = list.length === 0;
    if (!list.length) {
      empty.innerHTML = DB.data.history.length
        ? '<strong>Không có bản ghi phù hợp</strong>Thử đổi từ khóa hoặc khoảng ngày.'
        : '<strong>Chưa có hoạt động nào</strong>Các thao tác của bạn sẽ được ghi lại ở đây.';
    }
  }

  rows.addEventListener('click', (e) => {
    const b = e.target.closest('[data-detail]');
    if (b) showDetail(DB.data.history[Number(b.dataset.detail)]);
  });

  /* Xuất CSV (có BOM để Excel đọc đúng tiếng Việt) */
  $('#btn-csv').addEventListener('click', () => {
    const cell = (s) => `"${String(s).replace(/"/g, '""')}"`;
    const lines = [['Thời gian', 'Nhóm', 'Hành động', 'Nội dung', 'Dữ liệu đã lưu'].map(cell).join(',')]
      .concat(filtered().map((h) => [`${fmtDate(h.time.slice(0, 10))} ${h.time.slice(11, 19)}`, TYPES[h.loai] || 'Hệ thống',
        h.hanhDong, h.moTa, flatten(h.chiTiet)].map(cell).join(',')));
    downloadFile(`lich-su-${todayISO()}.csv`, '\uFEFF' + lines.join('\r\n'), 'text/csv;charset=utf-8');
  });

  more.addEventListener('click', () => { limit += PAGE; render(); });
  [q, fType, fFrom, fTo].forEach((el) => el.addEventListener('input', () => { limit = PAGE; render(); }));
  render();
})();
