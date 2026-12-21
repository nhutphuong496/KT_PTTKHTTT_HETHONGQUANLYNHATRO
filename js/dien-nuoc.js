'use strict';
/* ===== Trang Điện nước: nhập chỉ số công tơ theo tháng ===== */
(function () {
  const month = $('#month'), rows = $('#reading-rows'), empty = $('#empty');
  const p = query();
  month.value = /^\d{4}-\d{2}$/.test(p.get('month') || '') ? p.get('month') : thisMonth();

  function render() {
    const thang = month.value;
    if (!thang) return;
    $('#to-invoice').href = 'hoa-don.html?month=' + thang;
    const list = Domain.billableContracts(thang);

    rows.innerHTML = list.map((c) => {
      const r = Domain.room(c.roomId), t = Domain.tenant(c.tenantId) || {};
      const rd = Domain.readingFor(c.roomId, thang);
      const prev = Domain.prevReading(c.roomId, thang);
      const locked = DB.data.invoices.some((i) => i.contractId === c.id && i.thang === thang);
      const dis = locked ? 'disabled' : '';
      const val = (x, fallback) => (x != null ? x : fallback);
      return `<tr data-room="${c.roomId}" class="${locked ? 'row-locked' : ''}">
        <td><strong>${esc(r.ma)}</strong></td>
        <td>${esc(t.hoTen)}</td>
        <td class="r"><input class="input input-cell" type="number" min="0" name="dc" ${dis} value="${val(rd && rd.dienCu, prev.dien)}" aria-label="Điện cũ ${esc(r.ma)}"></td>
        <td class="r"><input class="input input-cell" type="number" min="0" name="dm" ${dis} value="${rd ? rd.dienMoi : ''}" aria-label="Điện mới ${esc(r.ma)}"></td>
        <td class="r num kwh">0</td>
        <td class="r"><input class="input input-cell" type="number" min="0" step="0.1" name="nc" ${dis} value="${val(rd && rd.nuocCu, prev.nuoc)}" aria-label="Nước cũ ${esc(r.ma)}"></td>
        <td class="r"><input class="input input-cell" type="number" min="0" step="0.1" name="nm" ${dis} value="${rd ? rd.nuocMoi : ''}" aria-label="Nước mới ${esc(r.ma)}"></td>
        <td class="r num m3">0</td>
        <td>${locked ? '<span class="badge info">Đã lập hóa đơn</span>' : rd ? '<span class="badge ok">Đã nhập</span>' : '<span class="badge mute">Chưa nhập</span>'}</td>
      </tr>`;
    }).join('');

    $$('tr[data-room]', rows).forEach(calc);
    empty.hidden = list.length > 0;
    rows.closest('table').hidden = list.length === 0;
    if (!list.length) empty.innerHTML = `<strong>Chưa có phòng nào để ghi điện nước</strong>Cần có hợp đồng đang hiệu lực trong ${fmtMonth(thang).toLowerCase()}.`;
  }

  /* Tính số điện, nước tiêu thụ ngay khi gõ */
  function calc(tr) {
    const n = (name) => tr.querySelector(`[name=${name}]`).value;
    const kwh = n('dm') === '' ? 0 : Number(n('dm')) - Number(n('dc'));
    const m3 = n('nm') === '' ? 0 : Number(n('nm')) - Number(n('nc'));
    $('.kwh', tr).textContent = fmtNum(kwh);
    $('.m3', tr).textContent = fmtNum(m3);
    tr.classList.toggle('row-error', kwh < 0 || m3 < 0);
  }
  rows.addEventListener('input', (e) => { const tr = e.target.closest('tr'); if (tr) calc(tr); });

  function save() {
    const thang = month.value;
    const toSave = [];
    let error = '';
    $$('tr[data-room]', rows).forEach((tr) => {
      if (tr.classList.contains('row-locked')) return;
      const ma = Domain.room(tr.dataset.room).ma;
      const g = (name) => tr.querySelector(`[name=${name}]`).value;
      if (g('dm') === '' && g('nm') === '') return;           // bỏ qua phòng chưa nhập
      if (g('dm') === '' || g('nm') === '') { error = error || `Phòng ${ma}: cần nhập cả điện và nước.`; return; }
      const v = { dienCu: Number(g('dc')), dienMoi: Number(g('dm')), nuocCu: Number(g('nc')), nuocMoi: Number(g('nm')) };
      if (v.dienMoi < v.dienCu || v.nuocMoi < v.nuocCu) { error = error || `Phòng ${ma}: chỉ số mới phải lớn hơn hoặc bằng chỉ số cũ.`; return; }
      toSave.push([tr.dataset.room, v]);
    });
    if (error) { toast(error, 'bad'); return; }
    if (!toSave.length) { toast('Chưa có chỉ số nào để lưu.', 'warn'); return; }
    toSave.forEach(([roomId, v]) => Domain.saveReading(roomId, thang, v));
    Log.add('diennuoc', 'Nhập chỉ số', `Lưu chỉ số ${fmtMonth(thang).toLowerCase()}: ` + toSave.map(([id, v]) =>
      `${Domain.room(id).ma} (điện ${fmtNum(v.dienCu)} → ${fmtNum(v.dienMoi)}, nước ${fmtNum(v.nuocCu)} → ${fmtNum(v.nuocMoi)})`).join('; '));
    toast(`Đã lưu chỉ số ${toSave.length} phòng`);
    render();
  }

  $('#btn-save').addEventListener('click', save);
  month.addEventListener('change', render);
  render();
})();
