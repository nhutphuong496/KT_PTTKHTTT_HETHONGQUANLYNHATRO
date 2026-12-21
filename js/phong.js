'use strict';
/* ===== Trang Phòng ===== */
(function () {
  const rows = $('#room-rows'), empty = $('#empty');
  const q = $('#q'), fStatus = $('#f-status'), fFloor = $('#f-floor');

  const LABELS = { ma: 'mã phòng', tang: 'tầng', dienTich: 'diện tích', gia: 'giá thuê', coc: 'tiền cọc', tienNghi: 'tiện nghi', suaChua: 'sửa chữa', ghiChu: 'ghi chú' };
  const FMT = { gia: fmtMoney, coc: fmtMoney, dienTich: (x) => x + ' m²', suaChua: (x) => (x ? 'có' : 'không') };

  function fillFloors() {
    const cur = fFloor.value;
    const floors = [...new Set(DB.data.rooms.map((r) => r.tang))].sort((a, b) => a - b);
    fFloor.innerHTML = '<option value="">Mọi tầng</option>' + floors.map((t) => `<option value="${t}">Tầng ${t}</option>`).join('');
    fFloor.value = floors.map(String).includes(cur) ? cur : '';
  }

  function render() {
    const kw = q.value.trim().toLowerCase();
    const list = Domain.sortedRooms().filter((r) => {
      const st = Domain.roomStatus(r);
      const c = Domain.activeContract(r.id);
      const who = c ? (Domain.tenant(c.tenantId) || {}).hoTen || '' : '';
      if (fStatus.value && st !== fStatus.value) return false;
      if (fFloor.value && String(r.tang) !== fFloor.value) return false;
      return !kw || r.ma.toLowerCase().includes(kw) || who.toLowerCase().includes(kw);
    });

    rows.innerHTML = list.map((r) => {
      const st = Domain.roomStatus(r);
      const c = Domain.activeContract(r.id);
      const t = c && Domain.tenant(c.tenantId);
      return `<tr>
        <td><strong>${esc(r.ma)}</strong>${r.tienNghi ? `<span class="cell-sub">${esc(r.tienNghi)}</span>` : ''}</td>
        <td>${esc(r.tang)}</td>
        <td class="r num">${fmtNum(r.dienTich)} m²</td>
        <td class="r num">${fmtMoney(r.gia)}</td>
        <td class="r num">${fmtMoney(r.coc)}</td>
        <td><span class="badge ${Domain.ROOM_STATUS[st].badge}">${Domain.ROOM_STATUS[st].label}</span></td>
        <td>${t ? esc(t.hoTen) + `<span class="cell-sub">${esc(t.sdt)}</span>` : '<span class="muted">—</span>'}</td>
        <td><div class="row-actions">
          <button type="button" class="btn btn-sm" data-edit="${r.id}">Sửa</button>
          <button type="button" class="btn btn-sm btn-danger" data-del="${r.id}">Xóa</button>
        </div></td></tr>`;
    }).join('');

    const total = DB.data.rooms.length;
    empty.hidden = list.length > 0;
    rows.closest('table').hidden = list.length === 0;
    if (!list.length) {
      empty.innerHTML = total
        ? '<strong>Không có phòng phù hợp</strong>Thử đổi từ khóa hoặc bộ lọc.'
        : '<strong>Chưa có phòng nào</strong>Thêm phòng đầu tiên để bắt đầu.<br><button type="button" class="btn btn-primary" data-add>Thêm phòng</button>';
    }
  }

  function form(room) {
    const r = room || { ma: '', tang: 1, dienTich: 20, gia: 2000000, coc: 2000000, tienNghi: '', suaChua: false, ghiChu: '' };
    const rented = room && Domain.activeContract(room.id);
    openModal({
      title: room ? `Sửa phòng ${room.ma}` : 'Thêm phòng',
      body: `<div class="form-grid">
        <div class="field"><label for="f-ma">Mã phòng <span class="req">*</span></label><input class="input" id="f-ma" name="ma" required maxlength="12" value="${esc(r.ma)}" placeholder="Ví dụ: P101"></div>
        <div class="field"><label for="f-tang">Tầng <span class="req">*</span></label><input class="input" id="f-tang" name="tang" type="number" min="0" max="50" required value="${r.tang}"></div>
        <div class="field"><label for="f-dt">Diện tích (m²)</label><input class="input" id="f-dt" name="dienTich" type="number" min="0" step="0.5" value="${r.dienTich}"></div>
        <div class="field"><label for="f-gia">Giá thuê (₫/tháng) <span class="req">*</span></label><input class="input" id="f-gia" name="gia" type="number" min="0" step="10000" required value="${r.gia}"></div>
        <div class="field"><label for="f-coc">Tiền cọc (₫)</label><input class="input" id="f-coc" name="coc" type="number" min="0" step="10000" value="${r.coc}"></div>
        <div class="field"><label for="f-tn">Tiện nghi</label><input class="input" id="f-tn" name="tienNghi" value="${esc(r.tienNghi)}" placeholder="Máy lạnh, WC riêng, gác lửng"></div>
        <div class="field full">
          <label class="check"><input type="checkbox" name="suaChua" ${r.suaChua ? 'checked' : ''} ${rented ? 'disabled' : ''}> Đang sửa chữa, tạm ngừng cho thuê</label>
          ${rented ? '<small>Phòng đang có hợp đồng nên chưa thể ngừng cho thuê. Hãy trả phòng trước.</small>' : ''}
        </div>
        <div class="field full"><label for="f-gc">Ghi chú</label><textarea class="input" id="f-gc" name="ghiChu">${esc(r.ghiChu)}</textarea></div>
      </div>`,
      onSubmit: (v) => {
        const dup = DB.data.rooms.some((x) => x.id !== (room && room.id) && x.ma.toLowerCase() === v.ma.toLowerCase());
        if (dup) { toast(`Mã phòng ${v.ma} đã tồn tại.`, 'bad'); return false; }
        const patch = {
          ma: v.ma, tang: v.tang, dienTich: v.dienTich ?? 0, gia: v.gia, coc: v.coc ?? 0,
          tienNghi: v.tienNghi, ghiChu: v.ghiChu, suaChua: rented ? false : !!v.suaChua,
        };
        if (room) {
          const ch = Log.diff(room, patch, LABELS, FMT);
          DB.update('rooms', room.id, patch); toast('Đã cập nhật phòng ' + v.ma);
          Log.add('phong', 'Sửa', `Sửa phòng ${v.ma}: ${ch || 'không đổi nội dung'}`);
        } else {
          DB.insert('rooms', patch); toast('Đã thêm phòng ' + v.ma);
          Log.add('phong', 'Thêm', `Thêm phòng ${v.ma}, tầng ${v.tang}, giá thuê ${fmtMoney(v.gia)}`);
        }
        fillFloors(); render();
      },
    });
  }

  async function remove(id) {
    const r = Domain.room(id);
    const im = Domain.impact({ roomId: id });
    let msg = `Xóa phòng ${r.ma}?`;
    if (im.contracts) {
      msg += `\n\nPhòng này có ${im.contracts} hợp đồng và ${im.invoices} hóa đơn (kèm chỉ số điện nước). Tất cả sẽ bị xóa theo.`;
      if (im.active) msg += `\nPhòng đang có người thuê.`;
      if (im.owed > 0) msg += `\nCòn nợ chưa thu: ${fmtMoney(im.owed)}.`;
    }
    msg += '\n\nKhông thể hoàn tác.';
    if (await confirmDialog(msg, { okText: 'Xóa phòng', danger: true })) {
      Log.add('phong', 'Xóa', `Xóa phòng ${r.ma}${im.contracts ? ` (kèm ${im.contracts} hợp đồng, ${im.invoices} hóa đơn)` : ''}`, Domain.snapshotOf({ roomId: id }));
      Domain.deleteRoom(id); fillFloors(); render(); toast('Đã xóa phòng ' + r.ma);
    }
  }

  document.addEventListener('click', (e) => {
    const t = e.target;
    if (t.closest('#btn-add') || t.closest('[data-add]')) form(null);
    const ed = t.closest('[data-edit]'); if (ed) form(Domain.room(ed.dataset.edit));
    const de = t.closest('[data-del]'); if (de) remove(de.dataset.del);
  });
  [q, fStatus, fFloor].forEach((el) => el.addEventListener('input', render));

  fillFloors();
  render();
})();
