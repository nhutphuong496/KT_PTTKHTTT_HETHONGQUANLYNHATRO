'use strict';
/* ===== Nghiệp vụ: phòng – hợp đồng – điện nước – hóa đơn – công nợ ===== */
const Domain = (() => {
  const D = () => DB.data;

  /* ---------- Truy vấn cơ bản ---------- */
  const room = (id) => D().rooms.find((r) => r.id === id);
  const tenant = (id) => D().tenants.find((t) => t.id === id);
  const contract = (id) => D().contracts.find((c) => c.id === id);
  const invoice = (id) => D().invoices.find((i) => i.id === id);
  const settings = () => D().settings;

  const activeContract = (roomId) => D().contracts.find((c) => c.roomId === roomId && c.trangThai === 'hieuluc');
  const tenantContract = (tenantId) => D().contracts.find((c) => c.tenantId === tenantId && c.trangThai === 'hieuluc');
  const roomContracts = (roomId) => D().contracts.filter((c) => c.roomId === roomId);

  /* ---------- Trạng thái phòng ---------- */
  const ROOM_STATUS = {
    thue: { label: 'Đang thuê', badge: 'info' },
    trong: { label: 'Trống', badge: 'ok' },
    suachua: { label: 'Sửa chữa', badge: 'mute' },
  };
  function roomStatus(r) {
    if (r.suaChua) return 'suachua';
    return activeContract(r.id) ? 'thue' : 'trong';
  }
  const sortedRooms = () => [...D().rooms].sort((a, b) => a.tang - b.tang || a.ma.localeCompare(b.ma, 'vi', { numeric: true }));

  /* ---------- Hợp đồng ---------- */
  const CONTRACT_STATE = {
    hieuluc: { label: 'Hiệu lực', badge: 'ok' },
    sapHet: { label: 'Sắp hết hạn', badge: 'warn' },
    quaHan: { label: 'Quá hạn', badge: 'bad' },
    ketthuc: { label: 'Đã kết thúc', badge: 'mute' },
  };
  const contractEnd = (c) => addMonthsISO(c.ngayBatDau, c.soThang);
  function contractState(c) {
    if (c.trangThai === 'ketthuc') return 'ketthuc';
    const left = diffDays(todayISO(), contractEnd(c));
    if (left < 0) return 'quaHan';
    if (left <= 45) return 'sapHet';
    return 'hieuluc';
  }
  const contractLabel = (c) => `${c.ma} – ${(room(c.roomId) || {}).ma || '?'}`;

  /** Hợp đồng được tính tiền trong một tháng (đang hiệu lực hoặc kết thúc trong/sau tháng đó). */
  function billableContracts(thang) {
    const byRoom = {};
    D().contracts.forEach((c) => {
      if (c.ngayBatDau.slice(0, 7) > thang) return;
      if (c.trangThai === 'ketthuc' && (c.ngayKetThuc || '').slice(0, 7) < thang) return;
      const cur = byRoom[c.roomId];
      if (!cur || c.ngayBatDau > cur.ngayBatDau) byRoom[c.roomId] = c;
    });
    return Object.values(byRoom).sort((a, b) => {
      const ra = room(a.roomId), rb = room(b.roomId);
      return ra.tang - rb.tang || ra.ma.localeCompare(rb.ma, 'vi', { numeric: true });
    });
  }

  /** Tạo hợp đồng mới; trả về hợp đồng hoặc ném lỗi có thông điệp rõ ràng. */
  function createContract(v) {
    const r = room(v.roomId);
    if (!r) throw new Error('Không tìm thấy phòng.');
    if (r.suaChua) throw new Error(`Phòng ${r.ma} đang sửa chữa, chưa thể cho thuê.`);
    if (activeContract(r.id)) throw new Error(`Phòng ${r.ma} đang có hợp đồng hiệu lực.`);
    const c = {
      id: DB.uid('hd'), ma: DB.nextContractCode(),
      roomId: v.roomId, tenantId: v.tenantId, nguoiO: v.nguoiO || 1,
      ngayBatDau: v.ngayBatDau, soThang: v.soThang, gia: v.gia, coc: v.coc, ngayThu: v.ngayThu || 5,
      dienDau: v.dienDau ?? 0, nuocDau: v.nuocDau ?? 0,
      dichVu: { internet: !!v.internet, rac: !!v.rac, soXe: v.soXe || 0 },
      ghiChu: v.ghiChu || '', trangThai: 'hieuluc',
    };
    D().contracts.push(c);
    DB.save();
    return c;
  }

  function extendContract(id, themThang, giaMoi) {
    const c = contract(id);
    DB.update('contracts', id, { soThang: c.soThang + themThang, gia: giaMoi ?? c.gia });
  }

  function endContract(id, { ngayKetThuc, khauTru = 0, ghiChuTra = '' }) {
    const c = contract(id);
    DB.update('contracts', id, {
      trangThai: 'ketthuc', ngayKetThuc, khauTru, cocHoan: Math.max(0, c.coc - khauTru), ghiChuTra,
    });
  }

  /* ---------- Điện nước ---------- */
  const readingFor = (roomId, thang) => D().readings.find((r) => r.roomId === roomId && r.thang === thang);

  /** Chỉ số tháng trước của một phòng (để làm "chỉ số cũ" cho tháng `thang`). */
  function prevReading(roomId, thang) {
    const c = billableContracts(thang).find((x) => x.roomId === roomId);
    const startMonth = c ? c.ngayBatDau.slice(0, 7) : null;
    const prior = D().readings
      .filter((r) => r.roomId === roomId && r.thang < thang)
      .sort((a, b) => b.thang.localeCompare(a.thang))[0];
    if (prior && (!startMonth || prior.thang >= startMonth)) return { dien: prior.dienMoi, nuoc: prior.nuocMoi };
    if (c && c.dienDau != null) return { dien: c.dienDau, nuoc: c.nuocDau ?? 0 };
    if (prior) return { dien: prior.dienMoi, nuoc: prior.nuocMoi };
    return { dien: 0, nuoc: 0 };
  }

  function saveReading(roomId, thang, v) {
    const existing = readingFor(roomId, thang);
    if (existing) DB.update('readings', existing.id, v);
    else DB.insert('readings', Object.assign({ id: DB.uid('rd'), roomId, thang }, v));
  }

  /** Chỉ số cuối cùng đã ghi của phòng (gợi ý chỉ số đầu khi lập hợp đồng). */
  function lastReading(roomId) {
    const r = D().readings.filter((x) => x.roomId === roomId).sort((a, b) => b.thang.localeCompare(a.thang))[0];
    return r ? { dien: r.dienMoi, nuoc: r.nuocMoi } : { dien: 0, nuoc: 0 };
  }

  /* ---------- Hóa đơn ---------- */
  const paid = (inv) => inv.payments.reduce((s, p) => s + p.soTien, 0);
  const debt = (inv) => inv.tong - paid(inv);
  function recalc(inv) {
    inv.tong = inv.tienPhong + inv.dien.tien + inv.nuoc.tien
      + inv.dichVu.reduce((s, x) => s + x.tien, 0) + (inv.phuThu || 0) - (inv.giamTru || 0);
    return inv;
  }
  function invoiceState(inv) {
    if (debt(inv) <= 0) return 'paid';
    return paid(inv) > 0 ? 'partial' : 'unpaid';
  }
  const INVOICE_STATE = {
    paid: { label: 'Đã thu', badge: 'ok' },
    partial: { label: 'Thu một phần', badge: 'warn' },
    unpaid: { label: 'Chưa thu', badge: 'bad' },
  };
  const isOverdue = (inv) => debt(inv) > 0 && inv.thang < thisMonth();

  /** Hàm thuần: dựng hóa đơn từ hợp đồng + chỉ số + đơn giá `st`. */
  function buildInvoice(c, rd, thang, st) {
    const kwh = Math.max(0, rd.dienMoi - rd.dienCu);
    const m3 = Math.max(0, rd.nuocMoi - rd.nuocCu);
    const dv = [];
    const sv = c.dichVu || {};
    if (sv.internet) dv.push({ ten: 'Internet', sl: 1, donGia: st.phiInternet, tien: st.phiInternet });
    if (sv.rac) dv.push({ ten: 'Rác / vệ sinh', sl: 1, donGia: st.phiRac, tien: st.phiRac });
    if (sv.soXe > 0) dv.push({ ten: 'Gửi xe', sl: sv.soXe, donGia: st.phiXe, tien: sv.soXe * st.phiXe });
    return recalc({
      id: DB.uid('hdn'), contractId: c.id, roomId: c.roomId, tenantId: c.tenantId, thang,
      tienPhong: c.gia,
      dien: { cu: rd.dienCu, moi: rd.dienMoi, soLuong: kwh, donGia: st.giaDien, tien: kwh * st.giaDien },
      nuoc: { cu: rd.nuocCu, moi: rd.nuocMoi, soLuong: m3, donGia: st.giaNuoc, tien: m3 * st.giaNuoc },
      dichVu: dv, phuThu: 0, giamTru: 0, ghiChu: '', payments: [], ngayTao: todayISO(),
    });
  }

  /** Lập hóa đơn cho mọi hợp đồng của tháng đã có chỉ số điện nước. */
  function generateInvoices(thang) {
    const res = { created: 0, existed: 0, missing: [] };
    billableContracts(thang).forEach((c) => {
      if (D().invoices.some((i) => i.contractId === c.id && i.thang === thang)) { res.existed++; return; }
      const rd = readingFor(c.roomId, thang);
      if (!rd) { res.missing.push(room(c.roomId).ma); return; }
      D().invoices.push(buildInvoice(c, rd, thang, settings()));
      res.created++;
    });
    DB.save();
    return res;
  }

  function addPayment(invId, { soTien, ngay, hinhThuc }) {
    const inv = invoice(invId);
    inv.payments.push({ id: DB.uid('pay'), soTien, ngay, hinhThuc });
    DB.save();
  }

  /* ---------- Xóa kèm dữ liệu liên quan ---------- */
  /** Thống kê những gì sẽ bị xóa theo (để hiện trong hộp xác nhận). */
  function impact({ tenantId, roomId }) {
    const contracts = D().contracts.filter((c) => (tenantId ? c.tenantId === tenantId : c.roomId === roomId));
    const ids = new Set(contracts.map((c) => c.id));
    const invoices = D().invoices.filter((i) => ids.has(i.contractId));
    return {
      contracts: contracts.length,
      active: contracts.filter((c) => c.trangThai === 'hieuluc').length,
      invoices: invoices.length,
      owed: invoices.reduce((s, i) => s + Math.max(0, debt(i)), 0),
    };
  }

  function deleteTenant(id) {
    const ids = new Set(D().contracts.filter((c) => c.tenantId === id).map((c) => c.id));
    D().invoices = D().invoices.filter((i) => !ids.has(i.contractId));
    D().contracts = D().contracts.filter((c) => c.tenantId !== id);
    D().tenants = D().tenants.filter((t) => t.id !== id);
    DB.save();
  }

  function deleteRoom(id) {
    const ids = new Set(D().contracts.filter((c) => c.roomId === id).map((c) => c.id));
    D().invoices = D().invoices.filter((i) => !ids.has(i.contractId));
    D().readings = D().readings.filter((r) => r.roomId !== id);
    D().contracts = D().contracts.filter((c) => c.roomId !== id);
    D().rooms = D().rooms.filter((r) => r.id !== id);
    DB.save();
  }

  /* ---------- Chụp lại dữ liệu trước khi xóa (để ghi vào lịch sử) ---------- */
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const snapInvoice = (i) => Object.assign(clone(i), { maPhong: (room(i.roomId) || {}).ma, tenKhach: (tenant(i.tenantId) || {}).hoTen });
  const snapContract = (c) => Object.assign(clone(c), { maPhong: (room(c.roomId) || {}).ma, tenKhach: (tenant(c.tenantId) || {}).hoTen });
  const snapReading = (r) => Object.assign(clone(r), { maPhong: (room(r.roomId) || {}).ma });

  /** Bản chụp đầy đủ của một khách hoặc một phòng cùng hợp đồng, hóa đơn (và chỉ số) đi kèm. */
  function snapshotOf({ tenantId, roomId }) {
    const contracts = D().contracts.filter((c) => (tenantId ? c.tenantId === tenantId : c.roomId === roomId));
    const ids = new Set(contracts.map((c) => c.id));
    const out = {
      hopDong: contracts.map(snapContract),
      hoaDon: D().invoices.filter((i) => ids.has(i.contractId)).map(snapInvoice),
    };
    if (tenantId) out.khach = clone(tenant(tenantId));
    else {
      out.phong = clone(room(roomId));
      out.chiSo = D().readings.filter((r) => r.roomId === roomId).map(snapReading);
    }
    return out;
  }

  /** Bản chụp toàn bộ dữ liệu nghiệp vụ (dùng khi xóa sạch / nạp mẫu / khôi phục). */
  function snapshotAll(withSettings) {
    const out = {
      phong: clone(D().rooms), khach: clone(D().tenants),
      hopDong: D().contracts.map(snapContract), hoaDon: D().invoices.map(snapInvoice),
      chiSo: D().readings.map(snapReading),
    };
    if (withSettings) out.caiDat = clone(D().settings);
    return out;
  }

  /* ---------- Thống kê ---------- */
  function stats() {
    const rooms = D().rooms;
    const counts = { thue: 0, trong: 0, suachua: 0 };
    rooms.forEach((r) => counts[roomStatus(r)]++);
    const active = D().contracts.filter((c) => c.trangThai === 'hieuluc');
    const cm = thisMonth();
    let collected = 0;
    D().invoices.forEach((i) => i.payments.forEach((p) => { if (p.ngay.slice(0, 7) === cm) collected += p.soTien; }));
    const outstanding = D().invoices.reduce((s, i) => s + Math.max(0, debt(i)), 0);
    return {
      total: rooms.length, counts,
      occupancy: rooms.length ? Math.round((counts.thue / (rooms.length - counts.suachua || 1)) * 100) : 0,
      expectedRent: active.reduce((s, c) => s + c.gia, 0),
      collected, outstanding,
    };
  }

  /** Tổng phải thu / đã thu của `n` kỳ hóa đơn gần nhất (tính đến tháng hiện tại). */
  function monthlySeries(n = 6) {
    const cm = thisMonth();
    const out = [];
    for (let k = n - 1; k >= 0; k--) {
      const thang = addMonthKey(cm, -k);
      const list = D().invoices.filter((i) => i.thang === thang);
      out.push({
        thang,
        tong: list.reduce((s, i) => s + i.tong, 0),
        daThu: list.reduce((s, i) => s + Math.min(paid(i), i.tong), 0),
      });
    }
    return out;
  }

  /** Việc cần xử lý cho trang tổng quan. */
  function todo() {
    const cm = thisMonth();
    const debts = D().invoices.filter((i) => debt(i) > 0)
      .sort((a, b) => a.thang.localeCompare(b.thang));
    const expiring = D().contracts
      .filter((c) => c.trangThai === 'hieuluc' && ['sapHet', 'quaHan'].includes(contractState(c)))
      .sort((a, b) => contractEnd(a).localeCompare(contractEnd(b)));
    const needReading = billableContracts(cm)
      .filter((c) => c.trangThai === 'hieuluc' && !readingFor(c.roomId, cm));
    return { debts, expiring, needReading };
  }

  return {
    room, tenant, contract, invoice, settings,
    activeContract, tenantContract, roomContracts,
    ROOM_STATUS, roomStatus, sortedRooms,
    CONTRACT_STATE, contractEnd, contractState, contractLabel, billableContracts,
    createContract, extendContract, endContract, impact, deleteTenant, deleteRoom,
    snapInvoice, snapContract, snapshotOf, snapshotAll,
    readingFor, prevReading, saveReading, lastReading,
    paid, debt, recalc, invoiceState, INVOICE_STATE, isOverdue, buildInvoice, generateInvoices, addPayment,
    stats, monthlySeries, todo,
  };
})();
