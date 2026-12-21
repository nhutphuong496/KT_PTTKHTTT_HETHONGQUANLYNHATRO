'use strict';
/* ===== Tiện ích dùng chung: định dạng, hộp thoại, thông báo, in ấn ===== */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

/* ---------- Ngày tháng (chuỗi ISO yyyy-mm-dd, yyyy-mm) ---------- */
const pad = (n) => String(n).padStart(2, '0');
const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayISO = () => toISO(new Date());
const thisMonth = () => todayISO().slice(0, 7);
const parseISO = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };

function addMonthsISO(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  const first = new Date(y, m - 1 + n, 1);
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return toISO(new Date(first.getFullYear(), first.getMonth(), Math.min(d, last)));
}
const addMonthKey = (ym, n) => addMonthsISO(ym + '-01', n).slice(0, 7);
const addDaysISO = (iso, n) => { const d = parseISO(iso); d.setDate(d.getDate() + n); return toISO(d); };
const diffDays = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 86400000);

const fmtDate = (iso) => (iso ? iso.split('-').reverse().join('/') : '—');
const fmtMonth = (ym) => `Tháng ${ym.slice(5)}/${ym.slice(0, 4)}`;
const fmtMonthShort = (ym) => `T${Number(ym.slice(5))}/${ym.slice(2, 4)}`;

/* ---------- Số & tiền ---------- */
const nf = new Intl.NumberFormat('vi-VN');
const fmtNum = (n) => nf.format(Math.round((n || 0) * 100) / 100);
const fmtMoney = (n) => nf.format(Math.round(n || 0)) + ' ₫';

/** Đọc số tiền thành chữ tiếng Việt: 1.250.000 -> "Một triệu hai trăm năm mươi nghìn đồng". */
function docSo(n) {
  n = Math.round(Number(n) || 0);
  if (n === 0) return 'Không đồng';
  const neg = n < 0; n = Math.abs(n);
  const ch = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
  const units = ['', 'nghìn', 'triệu', 'tỷ', 'nghìn tỷ', 'triệu tỷ'];
  const triple = (num, full) => {
    const tr = Math.floor(num / 100), c = Math.floor((num % 100) / 10), dv = num % 10;
    let s = '';
    if (tr > 0 || full) s += ch[tr] + ' trăm';
    if (c > 1) {
      s += ' ' + ch[c] + ' mươi';
      if (dv === 1) s += ' mốt'; else if (dv === 4) s += ' tư'; else if (dv === 5) s += ' lăm'; else if (dv > 0) s += ' ' + ch[dv];
    } else if (c === 1) {
      s += ' mười';
      if (dv === 5) s += ' lăm'; else if (dv > 0) s += ' ' + ch[dv];
    } else if (dv > 0) {
      if (tr > 0 || full) s += ' lẻ';
      s += ' ' + ch[dv];
    }
    return s.trim();
  };
  const groups = [];
  while (n > 0) { groups.push(n % 1000); n = Math.floor(n / 1000); }
  let top = groups.length - 1;
  while (top > 0 && groups[top] === 0) top--;
  const parts = [];
  for (let i = top; i >= 0; i--) {
    if (groups[i] === 0) continue;
    parts.push((triple(groups[i], i < top) + ' ' + units[i]).trim());
  }
  let text = parts.join(' ') + ' đồng';
  if (neg) text = 'Âm ' + text;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/* ---------- Hộp thoại ---------- */
function getForm(form) {
  const out = {};
  for (const el of form.elements) {
    if (!el.name) continue;
    if (el.type === 'checkbox') out[el.name] = el.checked;
    else if (el.type === 'number') out[el.name] = el.value === '' ? null : Number(el.value);
    else if (el.type === 'radio') { if (el.checked) out[el.name] = el.value; }
    else out[el.name] = typeof el.value === 'string' ? el.value.trim() : el.value;
  }
  return out;
}

/**
 * Mở hộp thoại.
 * - onSubmit(values, form, ctrl): trả về false để giữ hộp thoại mở.
 * - actions: HTML các nút phụ (đặt bên trái chân hộp thoại, dùng data-act="...").
 */
function openModal({ title, body, submitText = 'Lưu', cancelText = 'Hủy', onSubmit = null, size = 'md', actions = '', onOpen = null }) {
  const dlg = document.createElement('dialog');
  dlg.className = 'modal modal-' + size;
  dlg.innerHTML = `<form class="modal-form">
    <div class="modal-head"><h2>${esc(title)}</h2><button type="button" class="icon-btn" data-close aria-label="Đóng">&times;</button></div>
    <div class="modal-body">${body}</div>
    <div class="modal-foot">
      ${actions ? `<div class="spacer">${actions}</div>` : ''}
      <button type="button" class="btn" data-close>${esc(onSubmit ? cancelText : 'Đóng')}</button>
      ${onSubmit ? `<button type="submit" class="btn btn-primary">${esc(submitText)}</button>` : ''}
    </div>
  </form>`;
  document.body.appendChild(dlg);
  const form = $('form', dlg);
  const close = () => { if (dlg.open) dlg.close(); };
  dlg.addEventListener('close', () => dlg.remove());
  dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('[data-close]')) close(); });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!onSubmit) return;
    if (!form.checkValidity()) { form.reportValidity(); return; }
    const result = onSubmit(getForm(form), form, { close });
    if (result !== false) close();
  });
  dlg.showModal();
  const first = $('.modal-body .input:not([disabled])', dlg);
  if (first) first.focus();
  if (onOpen) onOpen({ dlg, form, close });
  return { dlg, form, close };
}

function confirmDialog(message, { title = 'Xác nhận', okText = 'Đồng ý', danger = false } = {}) {
  return new Promise((resolve) => {
    let ok = false;
    const m = openModal({
      title, size: 'sm', submitText: okText,
      body: `<p>${esc(message).replace(/\n/g, '<br>')}</p>`,
      onSubmit: () => { ok = true; },
    });
    if (danger) $('.btn-primary', m.dlg).classList.add('btn-danger-solid');
    m.dlg.addEventListener('close', () => resolve(ok));
  });
}

function toast(msg, type = 'ok') {
  let box = $('#toasts');
  if (!box) {
    box = document.createElement('div');
    box.id = 'toasts'; box.className = 'toasts'; box.setAttribute('role', 'status');
    document.body.appendChild(box);
  }
  const t = document.createElement('div');
  t.className = 'toast ' + (type === 'ok' ? '' : type);
  t.textContent = msg;
  box.appendChild(t);
  setTimeout(() => t.remove(), type === 'ok' ? 3000 : 5000);
}

/* ---------- In ấn & tệp ---------- */
const PRINT_CSS = `
  @page { size: A4; margin: 16mm; }
  body { font: 14px/1.6 "Be Vietnam Pro", Arial, sans-serif; color: #000; margin: 0; }
  h1 { font-size: 20px; margin: 0; text-align: center; }
  h2 { font-size: 15px; margin: 18px 0 6px; }
  .center { text-align: center; } .right { text-align: right; }
  .muted { color: #444; }
  table { width: 100%; border-collapse: collapse; margin: 8px 0; }
  th, td { border: 1px solid #333; padding: 6px 8px; text-align: left; vertical-align: top; }
  td.r, th.r { text-align: right; }
  .head { text-align: center; margin-bottom: 14px; }
  .head b { font-size: 16px; }
  .sign { display: grid; grid-template-columns: 1fr 1fr; text-align: center; margin-top: 36px; }
  .sign div { min-height: 110px; }
  .contract { font-family: "Times New Roman", Times, serif; font-size: 15px; line-height: 1.55; }
  .contract p { margin: 4px 0; text-align: justify; }
  .total td { font-weight: 700; font-size: 15px; }
`;

function printHTML(title, html) {
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(frame);
  const doc = frame.contentWindow.document;
  doc.open();
  doc.write(`<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${PRINT_CSS}</style></head><body>${html}</body></html>`);
  doc.close();
  setTimeout(() => {
    frame.contentWindow.focus();
    frame.contentWindow.print();
    setTimeout(() => frame.remove(), 2000);
  }, 300);
}

function downloadFile(name, text, mime = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
    ta.remove();
    return ok;
  }
}

const query = () => new URLSearchParams(location.search);
