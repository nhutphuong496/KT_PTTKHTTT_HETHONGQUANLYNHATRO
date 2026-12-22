'use strict';
/* ===== Dữ liệu mẫu (tính theo ngày hiện tại để luôn có số liệu "gần đây") =====
   Lưu ý: file này chạy trong lúc DB đang nạp, nên KHÔNG được gọi DB.data. */
const Seed = {
  build() {
    const cm = thisMonth();
    const today = todayISO();
    const clamp = (iso) => (iso > today ? today : iso);
    const st = {
      tenNhaTro: 'Nhà Trọ Phương Thái Phước', tenChu: 'Huỳnh Phương', diaChi: '12 Nguyễn Trãi, Phường 1',
      sdt: '0901 234 567', nganHang: 'Vietcombank – 0123456789 – HUYNH PHUONG',
      giaDien: 3500, giaNuoc: 15000, phiInternet: 50000, phiRac: 20000, phiXe: 50000,
    };
    const data = {
      settings: st, rooms: [], tenants: [], contracts: [], readings: [], invoices: [], history: [], seq: { contract: 0 },
    };
    const H = (time, loai, hanhDong, moTa) => data.history.push({ id: DB.uid('ls'), time, loai, hanhDong, moTa });

    /* Phòng: mã, tầng, m², giá thuê, tiện nghi */
    const roomDefs = [
      ['P101', 1, 18, 1800000, 'Quạt trần, WC riêng'],
      ['P102', 1, 20, 2000000, 'Máy lạnh, WC riêng'],
      ['P103', 1, 20, 2000000, 'Máy lạnh, WC riêng'],
      ['P104', 1, 25, 2500000, 'Máy lạnh, gác lửng'],
      ['P201', 2, 18, 1900000, 'Quạt trần, WC riêng'],
      ['P202', 2, 20, 2100000, 'Máy lạnh, WC riêng'],
      ['P203', 2, 20, 2100000, 'Máy lạnh, WC riêng'],
      ['P204', 2, 25, 2600000, 'Máy lạnh, ban công'],
      ['P301', 3, 18, 2000000, 'Quạt trần, WC riêng'],
      ['P302', 3, 20, 2200000, 'Máy lạnh, WC riêng'],
      ['P303', 3, 20, 2200000, 'Máy lạnh, ban công'],
      ['P304', 3, 25, 2700000, 'Máy lạnh, ban công'],
    ];
    const roomByMa = {};
    roomDefs.forEach(([ma, tang, dienTich, gia, tienNghi]) => {
      const r = { id: DB.uid('ph'), ma, tang, dienTich, gia, coc: gia, tienNghi, suaChua: ma === 'P304', ghiChu: ma === 'P304' ? 'Đang sơn lại tường, thay máy lạnh.' : '' };
      data.rooms.push(r); roomByMa[ma] = r;
    });

    /* Khách thuê */
    const tenantDefs = [
      ['Huỳnh Nhựt Phương', '0912000101', '079200000101', '1998-03-14', 'Cần Thơ', '84B1-125.48'],
      ['Tô Quốc Thái', '0912000102', '079200000102', '2000-07-02', 'Đồng Tháp', '84L1-222.18'],
      ['Thái Gia Bảo', '0912000103', '079200000103', '1996-11-21', 'An Giang', '84AA-045.67'],
      ['Phạm Phan Phong Phú', '0912000104', '079200000104', '1999-01-30', 'Long An', '84K1-310.02'],
      ['Trần Thanh Phước', '0912000105', '079200000105', '2001-05-09', 'Tiền Giang', ''],
      ['Nguyễn Khởi Vinh', '0912000106', '079200000106', '1997-09-18', 'Bình Dương', '84B2-778.90'],
      ['Nguyễn Lê Thanh Phú', '0912000107', '079200000107', '2002-12-25', 'Đồng Nai', '64B1-456.31'],
      ['Trần Ngọc Thái', '0912000108', '079200000108', '1995-04-06', 'Quảng Ngãi', '84AH-909.09'],
      ['Kiên Trung Chến', '0912000109', '079200000109', '2000-08-12', 'Bến Tre', ''],
      ['Nguyễn Tuấn Kiệt', '0123456789', '', '', '', '84D1-123.45'],
    ];
    const tenants = tenantDefs.map(([hoTen, sdt, cccd, ngaySinh, queQuan, bienSo]) => {
      const t = { id: DB.uid('kh'), hoTen, sdt, cccd, ngaySinh, queQuan, bienSo, ghiChu: '' };
      data.tenants.push(t); return t;
    });

    /* Hợp đồng: [mã phòng, chỉ số khách, bắt đầu cách đây k tháng, số tháng, số người, dịch vụ] */
    const contractDefs = [
      ['P101', 0, 14, 24, 1, { internet: true, rac: true, soXe: 1 }],
      ['P102', 1, 10, 12, 2, { internet: true, rac: true, soXe: 1 }],
      ['P201', 2, 11, 12, 1, { internet: false, rac: true, soXe: 1 }],
      ['P103', 3, 7, 12, 1, { internet: true, rac: true, soXe: 1 }],
      ['P202', 4, 6, 6, 1, { internet: true, rac: true, soXe: 0 }],
      ['P204', 5, 4, 12, 2, { internet: true, rac: true, soXe: 2 }],
      ['P301', 6, 3, 12, 1, { internet: false, rac: true, soXe: 1 }],
      ['P303', 7, 1, 12, 1, { internet: true, rac: true, soXe: 1 }],
    ];
    const gen = []; // các hợp đồng + dữ liệu phục vụ tạo chỉ số
    contractDefs.forEach(([ma, ti, k, soThang, nguoiO, dichVu], idx) => {
      const r = roomByMa[ma];
      const start = addMonthsISO(cm + '-05', -k);
      data.seq.contract += 1;
      const c = {
        id: DB.uid('hd'), ma: 'HD-' + String(data.seq.contract).padStart(4, '0'),
        roomId: r.id, tenantId: tenants[ti].id, nguoiO, ngayBatDau: start, soThang,
        gia: r.gia, coc: r.coc, ngayThu: 5, dienDau: 1000 + idx * 230, nuocDau: 120 + idx * 17,
        dichVu, ghiChu: '', trangThai: 'hieuluc',
      };
      data.contracts.push(c);
      gen.push({ c, idx });
      H(start + 'T08:30:00', 'hopdong', 'Thêm', `Tạo hợp đồng ${c.ma} phòng ${ma} cho ${tenants[ti].hoTen}: ${soThang} tháng từ ${fmtDate(start)}, giá ${fmtMoney(c.gia)}, cọc ${fmtMoney(c.coc)}`);
    });

    /* Chỉ số điện nước từ tối đa 5 tháng trước đến tháng này + hóa đơn các tháng đã qua */
    gen.forEach(({ c, idx }) => {
      let dien = c.dienDau, nuoc = c.nuocDau;
      const startM = c.ngayBatDau.slice(0, 7);
      for (let mi = -5; mi <= 0; mi++) {
        const thang = addMonthKey(cm, mi);
        if (thang < startM) continue;
        if (mi === 0 && idx >= 5) continue; // tháng này mới nhập một phần
        const dUse = 70 + ((idx * 37 + (mi + 7) * 53) % 90);
        const nUse = 3 + ((idx * 5 + (mi + 7) * 3) % 6);
        const rd = {
          id: DB.uid('rd'), roomId: c.roomId, thang,
          dienCu: dien, dienMoi: dien + dUse, nuocCu: nuoc, nuocMoi: nuoc + nUse,
        };
        dien = rd.dienMoi; nuoc = rd.nuocMoi;
        data.readings.push(rd);
        if (mi >= 0) continue;

        const inv = Domain.buildInvoice(c, rd, thang, st);
        inv.ngayTao = clamp(addMonthKey(thang, 1) + '-01');
        if (mi === -1 && idx === 2) {
          inv.phuThu = 150000; inv.ghiChu = 'Thay ổ khóa cửa'; Domain.recalc(inv);
        }
        if (mi <= -2) {
          inv.payments.push({ id: DB.uid('pay'), soTien: inv.tong, ngay: addMonthKey(thang, 1) + '-06', hinhThuc: idx % 2 ? 'Chuyển khoản' : 'Tiền mặt' });
        } else if (idx <= 4) {
          inv.payments.push({ id: DB.uid('pay'), soTien: inv.tong, ngay: clamp(`${cm}-${pad(idx + 2)}`), hinhThuc: idx % 2 ? 'Chuyển khoản' : 'Tiền mặt' });
        } else if (idx === 5) {
          inv.payments.push({ id: DB.uid('pay'), soTien: Math.round(inv.tong / 2 / 1000) * 1000, ngay: clamp(`${cm}-08`), hinhThuc: 'Tiền mặt' });
        }
        data.invoices.push(inv);
        const maPhong = data.rooms.find((x) => x.id === c.roomId).ma;
        H(inv.ngayTao + 'T08:00:00', 'hoadon', 'Lập hóa đơn', `Lập hóa đơn phòng ${maPhong}, ${fmtMonth(thang).toLowerCase()}: ${fmtMoney(inv.tong)}`);
        inv.payments.forEach((pm) => H(pm.ngay + 'T10:00:00', 'hoadon', 'Thu tiền', `Thu ${fmtMoney(pm.soTien)} phòng ${maPhong}, ${fmtMonth(thang).toLowerCase()} (${pm.hinhThuc})`));
      }
    });
    const now = new Date();
    H(`${today}T${pad(now.getHours())}:${pad(now.getMinutes())}:00`, 'caidat', 'Khởi tạo', 'Nạp bộ dữ liệu mẫu để dùng thử hệ thống');
    return data;
  },
};
