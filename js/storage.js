'use strict';
/* ===== Lớp lưu trữ: toàn bộ dữ liệu nằm trong localStorage của trình duyệt =====
   Cấu trúc dữ liệu:
   settings  : thông tin nhà trọ + đơn giá
   rooms     : phòng
   tenants   : khách thuê
   contracts : hợp đồng (mỗi phòng tối đa 1 hợp đồng đang hiệu lực)
   readings  : chỉ số điện nước theo phòng + tháng
   invoices  : hóa đơn theo hợp đồng + tháng (đơn giá được chốt tại thời điểm lập)
*/
const DB = (() => {
  const KEY = 'nhatro.v1';
  let data = null;

  const defaults = () => ({
    settings: {
      tenNhaTro: 'Nhà Trọ Phương Thái Phước', tenChu: '', diaChi: '', sdt: '', nganHang: '',
      giaDien: 3500, giaNuoc: 15000, phiInternet: 50000, phiRac: 20000, phiXe: 50000,
    },
    rooms: [], tenants: [], contracts: [], readings: [], invoices: [], history: [], seq: { contract: 0 },
  });

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); }
    catch (e) { toast('Không lưu được dữ liệu (bộ nhớ trình duyệt đầy hoặc bị chặn).', 'bad'); }
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { data = Object.assign(defaults(), JSON.parse(raw)); return; }
    } catch (e) { console.warn('Dữ liệu lỗi, tạo lại từ đầu', e); }
    data = typeof Seed !== 'undefined' ? Seed.build() : defaults();
    save();
  }

  const uid = (prefix) => prefix + '_' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);

  function nextContractCode() {
    data.seq.contract = (data.seq.contract || 0) + 1;
    return 'HD-' + String(data.seq.contract).padStart(4, '0');
  }

  const PROTECTED = 'history';
  const guard = (coll) => { if (coll === PROTECTED) throw new Error('Lịch sử hoạt động không thể sửa hoặc xóa.'); };
  const mergeHistory = (a, b) => {
    const map = new Map();
    [...(a || []), ...(b || [])].forEach((h) => map.set(h.id, h));
    return [...map.values()].sort((x, y) => x.time.localeCompare(y.time));
  };

  return {
    get data() { if (!data) load(); return data; },
    save, uid, nextContractCode,

    insert(coll, obj) { guard(coll); const d = this.data; if (!obj.id) obj.id = uid(coll.slice(0, 3)); d[coll].push(obj); save(); return obj; },
    update(coll, id, patch) {
      guard(coll);
      const item = this.data[coll].find((x) => x.id === id);
      if (item) { Object.assign(item, patch); save(); }
      return item;
    },
    remove(coll, id) { guard(coll); const d = this.data; d[coll] = d[coll].filter((x) => x.id !== id); save(); },

    /** Nạp lại dữ liệu mẫu. */
    resetDemo() { const keep = this.data.history; data = Seed.build(); data.history = keep; save(); },
    /** Xóa sạch dữ liệu nhưng giữ cài đặt. */
    clearAll() { const s = this.data.settings, h = this.data.history; data = defaults(); data.settings = s; data.history = h; save(); },

    exportJSON() { return JSON.stringify(this.data, null, 2); },
    importJSON(text) {
      const obj = JSON.parse(text);
      const need = ['settings', 'rooms', 'tenants', 'contracts', 'readings', 'invoices'];
      if (!obj || need.some((k) => !(k in obj))) throw new Error('Tệp sao lưu không đúng định dạng.');
      const keep = this.data.history;
      data = Object.assign(defaults(), obj);
      data.history = mergeHistory(keep, obj.history);
      save();
    },
  };
})();
