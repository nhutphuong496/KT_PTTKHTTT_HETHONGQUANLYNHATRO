'use strict';
/* ===== Trang Khách thuê ===== */
(function () {
  const rows = $('#tenant-rows'), empty = $('#empty');
  const q = $('#q'), fState = $('#f-state');

  const LABELS = { hoTen: 'họ tên', sdt: 'điện thoại', cccd: 'CCCD', ngaySinh: 'ngày sinh', queQuan: 'quê quán', bienSo: 'biển số xe', ghiChu: 'ghi chú' };

  function render() {
    const kw = q.value.trim().toLowerCase();
    const list = [...DB.data.tenants]
      .sort((a, b) => a.hoTen.localeCompare(b.hoTen, 'vi'))
      .filter((t) => {
        const living = !!Domain.tenantContract(t.id);
        if (fState.value === 'o' && !living) return false;
        if (fState.value === 'khong' && living) return false;
        if (!kw) return true;
        return [t.hoTen, t.sdt, t.cccd, t.bienSo].some((s) => (s || '').toLowerCase().includes(kw));
      });

    rows.innerHTML = list.map((t) => {
      const c = Domain.tenantContract(t.id);
      const r = c && Domain.room(c.roomId);
      return `<tr>
        <td><div class="who"><img class="avatar" src="../asstes/avatar.svg" alt=""><div><strong>${esc(t.hoTen)}</strong>${t.queQuan ? `<span class="cell-sub">${esc(t.queQuan)}</span>` : ''}</div></div></td>
        <td class="num">${esc(t.sdt)}</td>
        <td class="num">${esc(t.cccd) || '<span class="muted">—</span>'}</td>
        <td>${r ? `<span class="badge info">${esc(r.ma)}</span>` : '<span class="muted">Không ở</span>'}</td>
        <td class="num">${esc(t.bienSo) || '<span class="muted">—</span>'}</td>
        <td><div class="row-actions">
          <button type="button" class="btn btn-sm" data-edit="${t.id}">Sửa</button>
          <button type="button" class="btn btn-sm btn-danger" data-del="${t.id}">Xóa</button>
        </div></td></tr>`;
    }).join('');

    empty.hidden = list.length > 0;
    rows.closest('table').hidden = list.length === 0;
    if (!list.length) {
      empty.innerHTML = DB.data.tenants.length
        ? '<strong>Không tìm thấy khách</strong>Thử đổi từ khóa hoặc bộ lọc.'
        : '<strong>Chưa có khách thuê</strong>Thêm khách rồi tạo hợp đồng cho họ.<br><button type="button" class="btn btn-primary" data-add>Thêm khách</button>';
    }
  }

  function form(tenant) {
    const t = tenant || { hoTen: '', sdt: '', cccd: '', ngaySinh: '', queQuan: '', bienSo: '', ghiChu: '' };
    openModal({
      title: tenant ? `Sửa thông tin: ${tenant.hoTen}` : 'Thêm khách thuê',
      body: `<div class="form-grid">
        <div class="field full"><label for="f-ten">Họ và tên <span class="req">*</span></label><input class="input" id="f-ten" name="hoTen" required value="${esc(t.hoTen)}"></div>
        <div class="field"><label for="f-sdt">Số điện thoại <span class="req">*</span></label><input class="input" id="f-sdt" name="sdt" inputmode="tel" required pattern="[0-9 +.\\-]{9,15}" title="Nhập 9 đến 15 chữ số" value="${esc(t.sdt)}"></div>
        <div class="field"><label for="f-cccd">CCCD / CMND</label><input class="input" id="f-cccd" name="cccd" inputmode="numeric" pattern="([0-9]{9}|[0-9]{12})?" title="CMND có 9 số, CCCD có 12 số" value="${esc(t.cccd)}"></div>
        <div class="field"><label for="f-ns">Ngày sinh</label><input class="input" id="f-ns" name="ngaySinh" type="date" value="${esc(t.ngaySinh)}"></div>
        <div class="field"><label for="f-bs">Biển số xe</label><input class="input" id="f-bs" name="bienSo" value="${esc(t.bienSo)}"></div>
        <div class="field full"><label for="f-qq">Quê quán</label><input class="input" id="f-qq" name="queQuan" value="${esc(t.queQuan)}"></div>
        <div class="field full"><label for="f-gc">Ghi chú</label><textarea class="input" id="f-gc" name="ghiChu">${esc(t.ghiChu)}</textarea></div>
      </div>`,
      onSubmit: (v) => {
        if (tenant) {
          const ch = Log.diff(tenant, v, LABELS);
          DB.update('tenants', tenant.id, v); toast('Đã cập nhật thông tin ' + v.hoTen);
          Log.add('khach', 'Sửa', `Sửa thông tin khách ${tenant.hoTen}: ${ch || 'không đổi nội dung'}`);
        } else {
          DB.insert('tenants', v); toast('Đã thêm khách ' + v.hoTen);
          Log.add('khach', 'Thêm', `Thêm khách ${v.hoTen}, điện thoại ${v.sdt}`);
        }
        render();
      },
    });
  }

  async function remove(id) {
    const t = Domain.tenant(id);
    const im = Domain.impact({ tenantId: id });
    let msg = `Xóa khách ${t.hoTen}?`;
    if (im.contracts) {
      msg += `\n\nKhách này có ${im.contracts} hợp đồng và ${im.invoices} hóa đơn. Tất cả sẽ bị xóa theo.`;
      if (im.active) msg += `\nPhòng đang thuê sẽ chuyển về trạng thái trống.`;
      if (im.owed > 0) msg += `\nCòn nợ chưa thu: ${fmtMoney(im.owed)}.`;
    }
    msg += '\n\nKhông thể hoàn tác.';
    if (await confirmDialog(msg, { okText: 'Xóa khách', danger: true })) {
      Log.add('khach', 'Xóa', `Xóa khách ${t.hoTen}${im.contracts ? ` (kèm ${im.contracts} hợp đồng, ${im.invoices} hóa đơn)` : ''}`, Domain.snapshotOf({ tenantId: id }));
      Domain.deleteTenant(id); render(); toast('Đã xóa ' + t.hoTen);
    }
  }

  document.addEventListener('click', (e) => {
    const t = e.target;
    if (t.closest('#btn-add') || t.closest('[data-add]')) form(null);
    const ed = t.closest('[data-edit]'); if (ed) form(Domain.tenant(ed.dataset.edit));
    const de = t.closest('[data-del]'); if (de) remove(de.dataset.del);
  });
  [q, fState].forEach((el) => el.addEventListener('input', render));
  render();
})();
