'use strict';
/* ===== Trang Hợp đồng ===== */
(function () {
  const rows = $('#contract-rows'), empty = $('#empty');
  const q = $('#q'), tabs = $('#tabs');
  let filter = '';

  const PHONE_RE = /^[0-9 +.\-]{9,15}$/;

  /* ---------- Danh sách ---------- */
  function render() {
    const kw = q.value.trim().toLowerCase();
    const list = [...DB.data.contracts]
      .sort((a, b) => b.ngayBatDau.localeCompare(a.ngayBatDau))
      .filter((c) => {
        const st = Domain.contractState(c);
        if (filter === 'active' && c.trangThai !== 'hieuluc') return false;
        if (filter === 'soon' && !['sapHet', 'quaHan'].includes(st)) return false;
        if (filter === 'ended' && c.trangThai !== 'ketthuc') return false;
        if (!kw) return true;
        const r = Domain.room(c.roomId), t = Domain.tenant(c.tenantId);
        return [c.ma, r && r.ma, t && t.hoTen].some((s) => (s || '').toLowerCase().includes(kw));
      });

    rows.innerHTML = list.map((c) => {
      const r = Domain.room(c.roomId) || {}, t = Domain.tenant(c.tenantId) || {};
      const st = Domain.contractState(c);
      const left = diffDays(todayISO(), Domain.contractEnd(c));
      let note = '';
      if (st === 'sapHet') note = `Còn ${left} ngày`;
      else if (st === 'quaHan') note = `Quá hạn ${-left} ngày`;
      else if (st === 'ketthuc') note = 'Trả phòng ' + fmtDate(c.ngayKetThuc);
      return `<tr>
        <td><strong>${esc(c.ma)}</strong></td>
        <td>${esc(r.ma)}</td>
        <td>${esc(t.hoTen)}<span class="cell-sub">${esc(t.sdt)}</span></td>
        <td class="nowrap">${fmtDate(c.ngayBatDau)} đến ${fmtDate(Domain.contractEnd(c))}<span class="cell-sub">${c.soThang} tháng</span></td>
        <td class="r num">${fmtMoney(c.gia)}</td>
        <td class="r num">${fmtMoney(c.coc)}</td>
        <td><span class="badge ${Domain.CONTRACT_STATE[st].badge}">${Domain.CONTRACT_STATE[st].label}</span>${note ? `<span class="cell-sub">${note}</span>` : ''}</td>
        <td><div class="row-actions">
          <button type="button" class="btn btn-sm" data-view="${c.id}">Chi tiết</button>
          ${c.trangThai === 'hieuluc' ? `<button type="button" class="btn btn-sm" data-end="${c.id}">Trả phòng</button>` : ''}
        </div></td></tr>`;
    }).join('');

    empty.hidden = list.length > 0;
    rows.closest('table').hidden = list.length === 0;
    if (!list.length) {
      empty.innerHTML = DB.data.contracts.length
        ? '<strong>Không có hợp đồng phù hợp</strong>Thử đổi bộ lọc hoặc từ khóa.'
        : '<strong>Chưa có hợp đồng nào</strong>Tạo hợp đồng khi có khách nhận phòng.<br><button type="button" class="btn btn-primary" data-add>Tạo hợp đồng</button>';
    }
  }

  /* ---------- Tạo hợp đồng ---------- */
  function createForm(preRoomId) {
    const free = Domain.sortedRooms().filter((r) => Domain.roomStatus(r) === 'trong');
    if (!free.length) {
      toast('Hiện không còn phòng trống để cho thuê. Hãy trả phòng hoặc thêm phòng mới.', 'warn');
      return;
    }
    const pre = free.find((r) => r.id === preRoomId) || free[0];
    const last = Domain.lastReading(pre.id);
    const tenants = [...DB.data.tenants].sort((a, b) => a.hoTen.localeCompare(b.hoTen, 'vi'));

    openModal({
      title: 'Tạo hợp đồng', size: 'lg', submitText: 'Tạo hợp đồng',
      body: `<div class="form-grid">
        <div class="field"><label for="c-room">Phòng <span class="req">*</span></label>
          <select class="input" id="c-room" name="roomId" required>
            ${free.map((r) => `<option value="${r.id}" ${r.id === pre.id ? 'selected' : ''}>${esc(r.ma)} (tầng ${esc(r.tang)}, ${fmtMoney(r.gia)})</option>`).join('')}
          </select></div>
        <div class="field"><label for="c-tenant">Khách thuê <span class="req">*</span></label>
          <select class="input" id="c-tenant" name="tenantId" required>
            <option value="">Chọn khách thuê</option>
            ${tenants.map((t) => { const cc = Domain.tenantContract(t.id); return `<option value="${t.id}">${esc(t.hoTen)}${cc ? ' (đang ở ' + esc(Domain.room(cc.roomId).ma) + ')' : ''}</option>`; }).join('')}
            <option value="__new__">Thêm khách mới…</option>
          </select></div>

        <div class="field full" id="new-tenant" hidden>
          <div class="form-grid cols-3">
            <div class="field"><label for="nt-ten">Họ và tên <span class="req">*</span></label><input class="input" id="nt-ten" name="ntHoTen"></div>
            <div class="field"><label for="nt-sdt">Điện thoại <span class="req">*</span></label><input class="input" id="nt-sdt" name="ntSdt" inputmode="tel"></div>
            <div class="field"><label for="nt-cccd">CCCD / CMND</label><input class="input" id="nt-cccd" name="ntCccd" inputmode="numeric"></div>
          </div>
        </div>

        <div class="field"><label for="c-start">Ngày bắt đầu <span class="req">*</span></label><input class="input" id="c-start" name="ngayBatDau" type="date" required value="${todayISO()}"></div>
        <div class="field"><label for="c-months">Thời hạn (tháng) <span class="req">*</span></label><input class="input" id="c-months" name="soThang" type="number" min="1" max="60" required value="12"></div>
        <div class="field"><label for="c-gia">Giá thuê (₫/tháng) <span class="req">*</span></label><input class="input" id="c-gia" name="gia" type="number" min="0" step="10000" required value="${pre.gia}"></div>
        <div class="field"><label for="c-coc">Tiền cọc (₫)</label><input class="input" id="c-coc" name="coc" type="number" min="0" step="10000" value="${pre.coc}"></div>
        <div class="field"><label for="c-people">Số người ở</label><input class="input" id="c-people" name="nguoiO" type="number" min="1" max="10" value="1"></div>
        <div class="field"><label for="c-due">Thu tiền vào ngày (hằng tháng)</label><input class="input" id="c-due" name="ngayThu" type="number" min="1" max="28" value="5"></div>

        <div class="form-section">Chỉ số công tơ lúc nhận phòng</div>
        <div class="field"><label for="c-dien">Điện (kWh)</label><input class="input" id="c-dien" name="dienDau" type="number" min="0" value="${last.dien}"></div>
        <div class="field"><label for="c-nuoc">Nước (m³)</label><input class="input" id="c-nuoc" name="nuocDau" type="number" min="0" step="0.1" value="${last.nuoc}"></div>

        <div class="form-section">Dịch vụ tính hằng tháng</div>
        <div class="field"><label class="check"><input type="checkbox" name="internet" checked> Internet (${fmtMoney(Domain.settings().phiInternet)})</label></div>
        <div class="field"><label class="check"><input type="checkbox" name="rac" checked> Rác, vệ sinh (${fmtMoney(Domain.settings().phiRac)})</label></div>
        <div class="field"><label for="c-xe">Số xe gửi (${fmtMoney(Domain.settings().phiXe)}/xe)</label><input class="input" id="c-xe" name="soXe" type="number" min="0" max="10" value="1"></div>
        <div class="field full"><label for="c-note">Điều khoản bổ sung</label><textarea class="input" id="c-note" name="ghiChu" placeholder="Ví dụ: không nuôi thú cưng, không đun nấu trong phòng"></textarea></div>
      </div>`,
      onOpen: ({ form }) => {
        const roomSel = form.elements.roomId, tenSel = form.elements.tenantId, box = $('#new-tenant', form);
        roomSel.addEventListener('change', () => {
          const r = Domain.room(roomSel.value), lr = Domain.lastReading(r.id);
          form.elements.gia.value = r.gia; form.elements.coc.value = r.coc;
          form.elements.dienDau.value = lr.dien; form.elements.nuocDau.value = lr.nuoc;
        });
        tenSel.addEventListener('change', () => {
          const isNew = tenSel.value === '__new__';
          box.hidden = !isNew;
          form.elements.ntHoTen.required = isNew;
          form.elements.ntSdt.required = isNew;
          if (isNew) form.elements.ntHoTen.focus();
        });
      },
      onSubmit: (v) => {
        const room = Domain.room(v.roomId);
        if (Domain.roomStatus(room) !== 'trong') { toast(`Phòng ${room.ma} không còn trống.`, 'bad'); return false; }
        let tenantId = v.tenantId;
        if (tenantId === '__new__') {
          if (!PHONE_RE.test(v.ntSdt)) { toast('Số điện thoại khách mới chưa đúng (9 đến 15 chữ số).', 'bad'); return false; }
          tenantId = DB.insert('tenants', {
            hoTen: v.ntHoTen, sdt: v.ntSdt, cccd: v.ntCccd || '', ngaySinh: '', queQuan: '', bienSo: '', ghiChu: '',
          }).id;
        }
        const c = Domain.createContract({ ...v, tenantId });
        if (v.tenantId === '__new__') Log.add('khach', 'Thêm', `Thêm khách ${v.ntHoTen}, điện thoại ${v.ntSdt} (tạo cùng hợp đồng)`);
        Log.add('hopdong', 'Thêm', `Tạo hợp đồng ${c.ma} phòng ${room.ma} cho ${Domain.tenant(tenantId).hoTen}: ${c.soThang} tháng từ ${fmtDate(c.ngayBatDau)}, giá ${fmtMoney(c.gia)}, cọc ${fmtMoney(c.coc)}`);
        toast(`Đã tạo hợp đồng ${c.ma} cho phòng ${room.ma}`);
        render();
      },
    });
  }

  /* ---------- Chi tiết ---------- */
  function showDetail(id) {
    const c = Domain.contract(id);
    if (!c) return;
    const r = Domain.room(c.roomId) || {}, t = Domain.tenant(c.tenantId) || {};
    const st = Domain.contractState(c);
    const svc = [];
    const ic = (f, text) => `<span><img src="../asstes/icons/${f}.svg" alt="">${esc(text)}</span>`;
    if (c.dichVu.internet) svc.push(ic('wifi', 'Internet'));
    if (c.dichVu.rac) svc.push(ic('trash', 'Rác, vệ sinh'));
    if (c.dichVu.soXe > 0) svc.push(ic('bike', `Gửi ${c.dichVu.soXe} xe`));
    const invs = DB.data.invoices.filter((i) => i.contractId === c.id);
    const owed = invs.reduce((s, i) => s + Math.max(0, Domain.debt(i)), 0);
    const active = c.trangThai === 'hieuluc';

    const m = openModal({
      title: `Hợp đồng ${c.ma}`, size: 'lg',
      actions: `<button type="button" class="btn" data-act="print">In hợp đồng</button>
        ${active ? '<button type="button" class="btn" data-act="extend">Gia hạn</button><button type="button" class="btn btn-danger" data-act="end">Trả phòng</button>' : ''}`,
      body: `<dl class="kv">
        <dt>Trạng thái</dt><dd><span class="badge ${Domain.CONTRACT_STATE[st].badge}">${Domain.CONTRACT_STATE[st].label}</span></dd>
        <dt>Phòng</dt><dd>${esc(r.ma)}, tầng ${esc(r.tang)}, ${fmtNum(r.dienTich)} m²</dd>
        <dt>Khách thuê</dt><dd>${esc(t.hoTen)}<span class="cell-sub">${esc(t.sdt)}${t.cccd ? ', CCCD ' + esc(t.cccd) : ''}</span></dd>
        <dt>Số người ở</dt><dd>${c.nguoiO}</dd>
        <dt>Thời hạn</dt><dd>${fmtDate(c.ngayBatDau)} đến ${fmtDate(Domain.contractEnd(c))} (${c.soThang} tháng)</dd>
        <dt>Giá thuê</dt><dd class="num">${fmtMoney(c.gia)} mỗi tháng, thu vào ngày ${c.ngayThu}</dd>
        <dt>Tiền cọc</dt><dd class="num">${fmtMoney(c.coc)}</dd>
        <dt>Chỉ số đầu</dt><dd class="num">Điện ${fmtNum(c.dienDau)} kWh, nước ${fmtNum(c.nuocDau)} m³</dd>
        <dt>Dịch vụ</dt><dd>${svc.length ? `<div class="svc-list">${svc.join('')}</div>` : 'Không có'}</dd>
        ${c.ghiChu ? `<dt>Điều khoản thêm</dt><dd>${esc(c.ghiChu)}</dd>` : ''}
        ${!active ? `<dt>Trả phòng</dt><dd>${fmtDate(c.ngayKetThuc)}</dd>
          <dt>Hoàn cọc</dt><dd class="num">${fmtMoney(c.cocHoan)}${c.khauTru ? ` (khấu trừ ${fmtMoney(c.khauTru)})` : ''}${c.ghiChuTra ? `<span class="cell-sub">${esc(c.ghiChuTra)}</span>` : ''}</dd>` : ''}
        <dt>Hóa đơn</dt><dd>${invs.length} hóa đơn${owed > 0 ? `, còn nợ <span style="color:var(--brick)" class="num">${fmtMoney(owed)}</span>` : ', không còn nợ'}</dd>
      </dl>`,
    });

    m.dlg.addEventListener('click', (e) => {
      const a = e.target.closest('[data-act]');
      if (!a) return;
      if (a.dataset.act === 'print') printHTML('Hợp đồng ' + c.ma, contractHTML(c));
      if (a.dataset.act === 'extend') { m.close(); extendForm(c.id); }
      if (a.dataset.act === 'end') { m.close(); endForm(c.id); }
    });
  }

  /* ---------- Gia hạn ---------- */
  function extendForm(id) {
    const c = Domain.contract(id);
    openModal({
      title: `Gia hạn ${c.ma}`, size: 'sm', submitText: 'Gia hạn',
      body: `<div class="form-grid">
        <div class="field full"><p class="muted">Hợp đồng hiện hết hạn ngày <strong>${fmtDate(Domain.contractEnd(c))}</strong>.</p></div>
        <div class="field"><label for="x-them">Gia hạn thêm (tháng)</label><input class="input" id="x-them" name="them" type="number" min="1" max="60" required value="6"></div>
        <div class="field"><label for="x-gia">Giá thuê mới (₫)</label><input class="input" id="x-gia" name="gia" type="number" min="0" step="10000" required value="${c.gia}"></div>
      </div>`,
      onSubmit: (v) => {
        const oldEnd = fmtDate(Domain.contractEnd(c)), oldGia = c.gia;
        Domain.extendContract(id, v.them, v.gia);
        Log.add('hopdong', 'Gia hạn', `Gia hạn ${c.ma} thêm ${v.them} tháng (hết hạn ${oldEnd} → ${fmtDate(Domain.contractEnd(Domain.contract(id)))})${oldGia !== v.gia ? `, giá thuê ${fmtMoney(oldGia)} → ${fmtMoney(v.gia)}` : ''}`);
        toast(`Đã gia hạn ${c.ma} đến ${fmtDate(Domain.contractEnd(Domain.contract(id)))}`);
        render();
      },
    });
  }

  /* ---------- Trả phòng ---------- */
  function endForm(id) {
    const c = Domain.contract(id);
    const r = Domain.room(c.roomId);
    const owed = DB.data.invoices.filter((i) => i.contractId === id)
      .reduce((s, i) => s + Math.max(0, Domain.debt(i)), 0);
    openModal({
      title: `Trả phòng ${r.ma}`, size: 'sm', submitText: 'Xác nhận trả phòng',
      body: `<div class="form-grid">
        ${owed > 0 ? `<div class="field full"><div class="notice">Hợp đồng này còn nợ <strong class="num">${fmtMoney(owed)}</strong>. Có thể khấu trừ vào tiền cọc bên dưới.</div></div>` : ''}
        <div class="field"><label for="e-ngay">Ngày trả phòng</label><input class="input" id="e-ngay" name="ngayKetThuc" type="date" required value="${todayISO()}"></div>
        <div class="field"><label for="e-tru">Khấu trừ từ tiền cọc (₫)</label><input class="input" id="e-tru" name="khauTru" type="number" min="0" max="${c.coc}" step="1000" value="${Math.min(owed, c.coc)}"></div>
        <div class="field full"><label for="e-gc">Ghi chú</label><textarea class="input" id="e-gc" name="ghiChuTra" placeholder="Lý do khấu trừ, tình trạng phòng khi trả"></textarea></div>
        <div class="field full"><div class="notice info">Tiền cọc ${fmtMoney(c.coc)}. Hoàn lại cho khách: <strong class="num" id="refund"></strong></div></div>
        <div class="field full"><small>Nếu cần tính tiền điện nước tháng cuối, hãy nhập chỉ số và lập hóa đơn trước khi trả phòng.</small></div>
      </div>`,
      onOpen: ({ form }) => {
        const upd = () => { $('#refund', form).textContent = fmtMoney(Math.max(0, c.coc - (Number(form.elements.khauTru.value) || 0))); };
        form.elements.khauTru.addEventListener('input', upd); upd();
      },
      onSubmit: (v) => {
        if (v.ngayKetThuc < c.ngayBatDau) { toast('Ngày trả phòng không thể trước ngày bắt đầu hợp đồng.', 'bad'); return false; }
        Domain.endContract(id, { ngayKetThuc: v.ngayKetThuc, khauTru: v.khauTru || 0, ghiChuTra: v.ghiChuTra });
        Log.add('hopdong', 'Trả phòng', `Trả phòng ${r.ma} (${c.ma}) ngày ${fmtDate(v.ngayKetThuc)}, hoàn cọc ${fmtMoney(Domain.contract(id).cocHoan)}${v.khauTru ? `, khấu trừ ${fmtMoney(v.khauTru)}` : ''}`);
        toast(`Đã trả phòng ${r.ma}. Phòng chuyển sang trạng thái trống.`);
        render();
      },
    });
  }

  /* ---------- Bản in hợp đồng ---------- */
  function contractHTML(c) {
    const st = Domain.settings(), r = Domain.room(c.roomId) || {}, t = Domain.tenant(c.tenantId) || {};
    const [y, m, d] = c.ngayBatDau.split('-');
    const svc = [];
    if (c.dichVu.internet) svc.push(`Internet ${fmtMoney(st.phiInternet)}/tháng`);
    if (c.dichVu.rac) svc.push(`rác, vệ sinh ${fmtMoney(st.phiRac)}/tháng`);
    if (c.dichVu.soXe > 0) svc.push(`gửi xe ${fmtMoney(st.phiXe)}/xe/tháng (${c.dichVu.soXe} xe)`);
    const dots = '……………………………';
    return `<div class="contract">
      <div class="head"><b>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</b><br><b>Độc lập – Tự do – Hạnh phúc</b></div>
      <h1>HỢP ĐỒNG THUÊ PHÒNG TRỌ</h1>
      <p class="center">Số: ${esc(c.ma)}</p>
      <p>Hôm nay, ngày ${d} tháng ${m} năm ${y}, tại ${esc(st.diaChi) || dots}, chúng tôi gồm:</p>
      <h2>BÊN CHO THUÊ (Bên A)</h2>
      <p>Ông/Bà: <b>${esc(st.tenChu) || dots}</b> (${esc(st.tenNhaTro)})</p>
      <p>Điện thoại: ${esc(st.sdt) || dots}</p>
      <h2>BÊN THUÊ (Bên B)</h2>
      <p>Ông/Bà: <b>${esc(t.hoTen)}</b>${t.ngaySinh ? `, sinh ngày ${fmtDate(t.ngaySinh)}` : ''}</p>
      <p>CCCD/CMND số: ${esc(t.cccd) || dots}; Điện thoại: ${esc(t.sdt)}</p>
      <p>Quê quán: ${esc(t.queQuan) || dots}</p>
      <p>Hai bên thỏa thuận ký hợp đồng thuê phòng trọ với các điều khoản sau:</p>

      <h2>Điều 1. Phòng cho thuê</h2>
      <p>Bên A cho Bên B thuê phòng số <b>${esc(r.ma)}</b>, tầng ${esc(r.tang)}, diện tích ${fmtNum(r.dienTich)} m², tại ${esc(st.diaChi) || dots}. Số người ở: ${c.nguoiO}.</p>

      <h2>Điều 2. Thời hạn thuê</h2>
      <p>Thời hạn ${c.soThang} tháng, từ ngày ${fmtDate(c.ngayBatDau)} đến ngày ${fmtDate(Domain.contractEnd(c))}. Hết hạn, hai bên có thể thỏa thuận gia hạn.</p>

      <h2>Điều 3. Giá thuê và thanh toán</h2>
      <p>3.1. Giá thuê phòng: <b>${fmtMoney(c.gia)}</b>/tháng (bằng chữ: ${esc(docSo(c.gia).toLowerCase())}). Bên B thanh toán vào ngày ${c.ngayThu} hằng tháng.</p>
      <p>3.2. Tiền điện ${fmtMoney(st.giaDien)}/kWh; tiền nước ${fmtMoney(st.giaNuoc)}/m³, tính theo chỉ số công tơ. Chỉ số khi nhận phòng: điện ${fmtNum(c.dienDau)} kWh, nước ${fmtNum(c.nuocDau)} m³.</p>
      <p>3.3. Dịch vụ khác: ${svc.length ? esc(svc.join('; ')) : 'không có'}.</p>
      <p>3.4. Tiền đặt cọc: <b>${fmtMoney(c.coc)}</b> (bằng chữ: ${esc(docSo(c.coc).toLowerCase())}). Khoản này được hoàn trả khi Bên B trả phòng đúng thỏa thuận, sau khi trừ các khoản nợ và chi phí hư hỏng (nếu có).</p>

      <h2>Điều 4. Trách nhiệm của Bên A</h2>
      <p>Bàn giao phòng và trang thiết bị đúng tình trạng thỏa thuận; bảo đảm quyền sử dụng phòng ổn định cho Bên B; bảo trì kết cấu, hệ thống điện nước chung; không tự ý tăng giá trong thời hạn hợp đồng.</p>

      <h2>Điều 5. Trách nhiệm của Bên B</h2>
      <p>Thanh toán đầy đủ, đúng hạn; sử dụng phòng đúng mục đích để ở; giữ gìn tài sản, vệ sinh chung và trật tự; thực hiện đăng ký tạm trú theo quy định; không cho người khác thuê lại khi chưa được Bên A đồng ý; bồi thường nếu làm hư hỏng tài sản.${c.ghiChu ? ' Điều khoản bổ sung: ' + esc(c.ghiChu) + '.' : ''}</p>

      <h2>Điều 6. Chấm dứt hợp đồng</h2>
      <p>Bên nào muốn chấm dứt trước hạn phải báo trước cho bên kia ít nhất 30 ngày. Bên B vi phạm nghiêm trọng các điều khoản trên thì Bên A có quyền chấm dứt hợp đồng.</p>

      <h2>Điều 7. Điều khoản chung</h2>
      <p>Hai bên cam kết thực hiện đúng hợp đồng. Mọi thay đổi phải được hai bên thống nhất bằng văn bản. Hợp đồng lập thành 02 bản, mỗi bên giữ 01 bản, có giá trị như nhau.</p>

      <div class="sign">
        <div><b>BÊN CHO THUÊ (Bên A)</b><br><i>(Ký, ghi rõ họ tên)</i><br><br><br><br>${esc(st.tenChu)}</div>
        <div><b>BÊN THUÊ (Bên B)</b><br><i>(Ký, ghi rõ họ tên)</i><br><br><br><br>${esc(t.hoTen)}</div>
      </div>
    </div>`;
  }

  /* ---------- Sự kiện ---------- */
  document.addEventListener('click', (e) => {
    const t = e.target;
    if (t.closest('#btn-add') || t.closest('[data-add]')) createForm(null);
    const v = t.closest('[data-view]'); if (v) showDetail(v.dataset.view);
    const en = t.closest('[data-end]'); if (en) endForm(en.dataset.end);
  });
  tabs.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-f]');
    if (!b) return;
    filter = b.dataset.f;
    $$('button', tabs).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    render();
  });
  q.addEventListener('input', render);

  render();

  /* Mở sẵn hộp thoại theo đường dẫn: ?new=1 | ?new=<mã phòng nội bộ> | ?view=<mã hợp đồng nội bộ> */
  const p = query();
  if (p.get('new')) createForm(p.get('new') === '1' ? null : p.get('new'));
  else if (p.get('view')) showDetail(p.get('view'));
  if (p.has('new') || p.has('view')) history.replaceState(null, '', location.pathname);
})();
