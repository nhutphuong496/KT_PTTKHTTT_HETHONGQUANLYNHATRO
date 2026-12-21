'use strict';
/* ===== Trang Tổng quan ===== */
(function () {
  const d = DB.data;

  $('#today-label').textContent = new Date().toLocaleDateString('vi-VN', {
    weekday: 'long', day: 'numeric', month: 'numeric', year: 'numeric',
  });

  /* ---------- Dải số liệu ---------- */
  function renderStats() {
    const s = Domain.stats();
    const activeCount = d.contracts.filter((c) => c.trangThai === 'hieuluc').length;
    const debtCount = d.invoices.filter((i) => Domain.debt(i) > 0).length;
    $('#stats').innerHTML = `
      <div class="stat">
        <div class="stat-top"><img class="stat-icon" src="asstes/icons/door.svg" alt=""><div class="stat-label">Phòng đang thuê</div></div>
        <div class="stat-value">${s.counts.thue}/${s.total}</div>
        <div class="stat-note">Lấp đầy ${s.occupancy}%, còn ${s.counts.trong} phòng trống</div>
      </div>
      <div class="stat">
        <div class="stat-top"><img class="stat-icon" src="asstes/icons/money.svg" alt=""><div class="stat-label">Tiền phòng mỗi tháng</div></div>
        <div class="stat-value">${fmtMoney(s.expectedRent)}</div>
        <div class="stat-note">Từ ${activeCount} hợp đồng đang hiệu lực</div>
      </div>
      <div class="stat">
        <div class="stat-top"><img class="stat-icon" src="asstes/icons/wallet.svg" alt=""><div class="stat-label">Đã thu trong ${fmtMonth(thisMonth()).toLowerCase()}</div></div>
        <div class="stat-value">${fmtMoney(s.collected)}</div>
        <div class="stat-note">Tính theo ngày nhận tiền</div>
      </div>
      <div class="stat">
        <div class="stat-top"><img class="stat-icon" src="asstes/icons/alert.svg" alt=""><div class="stat-label">Còn phải thu</div></div>
        <div class="stat-value ${s.outstanding > 0 ? 'bad' : ''}">${fmtMoney(s.outstanding)}</div>
        <div class="stat-note">${debtCount ? `${debtCount} hóa đơn chưa thu đủ` : 'Không có công nợ'}</div>
      </div>`;
  }

  /* ---------- Sơ đồ phòng ---------- */
  function renderPlan() {
    const rooms = Domain.sortedRooms();
    if (!rooms.length) {
      $('#plan').innerHTML = `<div class="empty"><strong>Chưa có phòng nào</strong>Thêm phòng để bắt đầu quản lý.<br><a class="btn btn-primary" href="html/phong.html">Thêm phòng</a></div>`;
      return;
    }
    const debtRooms = new Set(d.invoices.filter((i) => Domain.debt(i) > 0).map((i) => i.roomId));
    const floors = {};
    rooms.forEach((r) => { (floors[r.tang] = floors[r.tang] || []).push(r); });
    $('#plan').innerHTML = Object.keys(floors).sort((a, b) => a - b).map((t) => `
      <div class="floor">
        <div class="floor-name">Tầng ${esc(t)}</div>
        <div class="floor-rooms">
          ${floors[t].map((r) => {
            const st = Domain.roomStatus(r);
            const c = Domain.activeContract(r.id);
            const who = c ? (Domain.tenant(c.tenantId) || {}).hoTen : '';
            const cls = st === 'thue' ? '' : st === 'trong' ? 'is-empty' : 'is-repair';
            const sub = st === 'thue' ? who : st === 'trong' ? 'Trống' : 'Sửa chữa';
            const hasDebt = debtRooms.has(r.id);
            return `<button type="button" class="plate ${cls}" data-room="${r.id}"
              aria-label="Phòng ${esc(r.ma)}, ${Domain.ROOM_STATUS[st].label.toLowerCase()}${who ? ', ' + esc(who) : ''}${hasDebt ? ', còn nợ tiền' : ''}">
              ${hasDebt ? '<span class="dot" aria-hidden="true"></span>' : ''}
              <span class="plate-no">${esc(r.ma)}</span>
              <span class="plate-sub">${esc(sub)}</span>
            </button>`;
          }).join('')}
        </div>
      </div>`).join('');
  }

  function showRoom(id) {
    const r = Domain.room(id);
    const st = Domain.roomStatus(r);
    const c = Domain.activeContract(id);
    const t = c && Domain.tenant(c.tenantId);
    const owed = d.invoices.filter((i) => i.roomId === id && Domain.debt(i) > 0)
      .reduce((s, i) => s + Domain.debt(i), 0);
    let actions = '';
    if (st === 'trong') actions = `<a class="btn btn-primary" href="html/hop-dong.html?new=${r.id}">Tạo hợp đồng</a>`;
    if (st === 'thue') actions = `<a class="btn" href="html/hop-dong.html?view=${c.id}">Xem hợp đồng</a>
      <a class="btn" href="html/hoa-don.html?q=${encodeURIComponent(r.ma)}&all=1">Xem hóa đơn</a>`;
    if (st === 'suachua') actions = `<a class="btn" href="html/phong.html">Quản lý phòng</a>`;
    openModal({
      title: `Phòng ${r.ma}`, size: 'sm', actions,
      body: `<dl class="kv">
        <dt>Tình trạng</dt><dd><span class="badge ${Domain.ROOM_STATUS[st].badge}">${Domain.ROOM_STATUS[st].label}</span></dd>
        <dt>Giá thuê</dt><dd class="num">${fmtMoney(r.gia)}</dd>
        <dt>Diện tích</dt><dd>${fmtNum(r.dienTich)} m², tầng ${esc(r.tang)}</dd>
        <dt>Tiện nghi</dt><dd>${esc(r.tienNghi) || '—'}</dd>
        ${t ? `<dt>Khách thuê</dt><dd>${esc(t.hoTen)}<span class="cell-sub">${esc(t.sdt)}</span></dd>
        <dt>Hợp đồng</dt><dd>${esc(c.ma)}, hết hạn ${fmtDate(Domain.contractEnd(c))}</dd>` : ''}
        ${owed > 0 ? `<dt>Còn nợ</dt><dd class="num" style="color:var(--brick)">${fmtMoney(owed)}</dd>` : ''}
        ${r.ghiChu ? `<dt>Ghi chú</dt><dd>${esc(r.ghiChu)}</dd>` : ''}
      </dl>`,
    });
  }

  $('#plan').addEventListener('click', (e) => {
    const b = e.target.closest('[data-room]');
    if (b) showRoom(b.dataset.room);
  });

  /* ---------- Việc cần xử lý ---------- */
  function renderTodo() {
    const t = Domain.todo();
    const parts = [];

    if (t.debts.length) {
      parts.push(`<div class="list-group-title">Hóa đơn còn nợ</div>` + t.debts.slice(0, 5).map((i) => {
        const r = Domain.room(i.roomId), ten = Domain.tenant(i.tenantId);
        return `<a class="list-row" href="html/hoa-don.html?q=${encodeURIComponent(r.ma)}&all=1">
          <span>${esc(r.ma)}, ${esc(ten ? ten.hoTen : '')}<span class="sub" style="display:block">${fmtMonth(i.thang)}${Domain.isOverdue(i) ? ', đã quá kỳ' : ''}</span></span>
          <strong class="num" style="color:var(--brick)">${fmtMoney(Domain.debt(i))}</strong></a>`;
      }).join('') + (t.debts.length > 5 ? `<div class="list-row"><a href="html/hoa-don.html?state=debt&all=1">Xem tất cả ${t.debts.length} hóa đơn còn nợ</a></div>` : ''));
    }

    if (t.expiring.length) {
      parts.push(`<div class="list-group-title">Hợp đồng cần gia hạn</div>` + t.expiring.slice(0, 5).map((c) => {
        const r = Domain.room(c.roomId), ten = Domain.tenant(c.tenantId);
        const left = diffDays(todayISO(), Domain.contractEnd(c));
        const st = Domain.contractState(c);
        return `<a class="list-row" href="html/hop-dong.html?view=${c.id}">
          <span>${esc(r.ma)}, ${esc(ten ? ten.hoTen : '')}<span class="sub" style="display:block">Hết hạn ${fmtDate(Domain.contractEnd(c))}</span></span>
          <span class="badge ${Domain.CONTRACT_STATE[st].badge}">${left < 0 ? `Quá ${-left} ngày` : `Còn ${left} ngày`}</span></a>`;
      }).join(''));
    }

    if (t.needReading.length) {
      const codes = t.needReading.map((c) => Domain.room(c.roomId).ma).join(', ');
      parts.push(`<div class="list-group-title">Chưa nhập điện nước ${fmtMonth(thisMonth()).toLowerCase()}</div>
        <a class="list-row" href="html/dien-nuoc.html"><span>${t.needReading.length} phòng<span class="sub" style="display:block">${esc(codes)}</span></span><span class="btn btn-sm">Nhập chỉ số</span></a>`);
    }

    $('#todo').innerHTML = parts.length ? parts.join('')
      : `<div class="empty"><strong>Không có việc tồn đọng</strong>Công nợ, hợp đồng và chỉ số điện nước đều đã xử lý.</div>`;
  }

  /* ---------- Biểu đồ cột ---------- */
  function niceMax(v) {
    if (v <= 0) return 1;
    const raw = v / 4;
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
    return step * 4;
  }

  function renderChart() {
    const series = Domain.monthlySeries(6);
    const max = niceMax(Math.max(...series.map((s) => s.tong)));
    const W = 560, H = 230, L = 46, R = 8, T = 12, B = 30;
    const iw = W - L - R, ih = H - T - B;
    const gw = iw / series.length, bw = Math.min(26, gw * 0.3);
    const y = (v) => T + ih - (v / max) * ih;
    let svg = '';
    for (let k = 0; k <= 4; k++) {
      const v = (max / 4) * k;
      svg += `<line class="grid-line" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/>`
        + `<text class="axis-text" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${fmtNum(v / 1e6)} tr</text>`;
    }
    series.forEach((s, i) => {
      const cx = L + gw * i + gw / 2;
      svg += `<rect class="bar-total" x="${cx - bw - 2}" y="${y(s.tong)}" width="${bw}" height="${Math.max(0, T + ih - y(s.tong))}" rx="2"/>`
        + `<rect class="bar-paid" x="${cx + 2}" y="${y(s.daThu)}" width="${bw}" height="${Math.max(0, T + ih - y(s.daThu))}" rx="2"/>`
        + `<text class="axis-text" x="${cx}" y="${H - 9}" text-anchor="middle">${fmtMonthShort(s.thang)}</text>`;
    });
    const label = series.map((s) => `${fmtMonth(s.thang)}: phải thu ${fmtMoney(s.tong)}, đã thu ${fmtMoney(s.daThu)}`).join('; ');
    $('#chart').innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${svg}</svg>`;
  }

  renderStats();
  renderPlan();
  renderTodo();
  renderChart();
})();
