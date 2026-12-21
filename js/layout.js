
'use strict';
/* ===== Khung chung: thanh bên điều hướng + thanh trên cho di động ===== */
(function () {
  const body = document.body;
  const root = body.dataset.root || '';
  const current = body.dataset.page;
  const title = body.dataset.title || '';
  const st = DB.data.settings;

  const I = (paths) => `<svg viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
  const ICONS = {
    home: I('<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>'),
    door: I('<rect x="5" y="3" width="14" height="18" rx="1"/><circle cx="15" cy="12" r="1"/>'),
    users: I('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 4.5a3.5 3.5 0 010 7M18 14.5c2 .7 3.5 2.5 3.5 5.5"/>'),
    file: I('<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5M9 13h7M9 17h7"/>'),
    bolt: I('<path d="M13 2L5 14h6l-1 8 8-12h-6z"/>'),
    receipt: I('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>'),
    gear: I('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1"/>'),
  };

  const NAV = [
    ['index', 'Tổng quan', 'index.html', 'home'],
    ['phong', 'Phòng', 'html/phong.html', 'door'],
    ['khach-thue', 'Khách thuê', 'html/khach-thue.html', 'users'],
    ['hop-dong', 'Hợp đồng', 'html/hop-dong.html', 'file'],
    ['dien-nuoc', 'Điện nước', 'html/dien-nuoc.html', 'bolt'],
    ['hoa-don', 'Hóa đơn', 'html/hoa-don.html', 'receipt'],
    ['cai-dat', 'Cài đặt', 'html/cai-dat.html', 'gear'],
  ];

  const sidebar = $('#sidebar');
  sidebar.innerHTML = `
    <div class="brand">
      <img src="${root}assets/logo.svg" alt="Logo nhà trọ"
           onerror="this.style.display='none'">
      <div>
        <div class="brand-name">${esc(st.tenNhaTro)}</div>
        <div class="brand-sub">Quản lý nhà trọ</div>
      </div>
    </div>

    <nav class="nav" aria-label="Chức năng">
      ${NAV.map(([key, label, href, icon]) =>
        `<a href="${root}${href}" ${key === current ? 'aria-current="page"' : ''}>${ICONS[icon]}<span>${label}</span></a>`).join('')}
    </nav>

    <p class="sidebar-foot">
      Dữ liệu được lưu ngay trên trình duyệt này.
      Hãy sao lưu định kỳ trong mục Cài đặt.
    </p>`;

  const topbar = $('#topbar');
  topbar.innerHTML = `
    <button type="button" id="menu-btn" aria-label="Mở menu"
            aria-controls="sidebar" aria-expanded="false">
      <svg viewBox="0 0 24 24">
        <path d="M4 7h16M4 12h16M4 17h16"/>
      </svg>
    </button>
    <span>${esc(title)}</span>`;

  const scrim = $('#scrim');
  const btn = $('#menu-btn');

  const setMenu = (open) => {
    sidebar.classList.toggle('open', open);
    scrim.classList.toggle('show', open);
    btn.setAttribute('aria-expanded', String(open));
  };

  btn.addEventListener('click', () =>
    setMenu(!sidebar.classList.contains('open')));

  scrim.addEventListener('click', () => setMenu(false));

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setMenu(false);
  });

  document.title = `${title} · ${st.tenNhaTro}`;
})();
