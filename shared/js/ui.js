// ===== ส่วนกลางที่ทุกหน้าของทั้ง 3 ส่วน (member / agent / admin) ใช้ร่วมกัน =====
// helper, toast, modal, โครงหน้า (แถบข้าง / เมนู ตามส่วน), ตรวจสิทธิ์ล็อกอิน, นาฬิกา, ออกจากระบบอัตโนมัติ
// ทุกหน้าคุยกับข้อมูลผ่าน window.API เท่านั้น
{
const D = window.LOTTO_DATA, A = window.API, T = A.time;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const money = n => Number(n || 0).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const MON = ['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
const DAYS = ['อาทิตย์','จันทร์','อังคาร','พุธ','พฤหัสบดี','ศุกร์','เสาร์'];
const fmtDate = ds => { const [y, m, d] = ds.split('-').map(Number); return `${d} ${MON[m - 1]} ${String(y + 543).slice(2)}`; };
const fmtDT = ms => { const d = T.bkk(ms); return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${String(d.getUTCFullYear() + 543).slice(2)} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`; };
const perTxt = ds => { const d = new Date(ds + 'T00:00:00Z'); return `วัน${DAYS[d.getUTCDay()]} ${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${String(d.getUTCFullYear() + 543).slice(2)}`; };
const hms = s => `${pad(s / 3600 | 0)}:${pad(s / 60 % 60 | 0)}:${pad(s % 60)}`;
// หัวการ์ดตลาด: พื้นดำ ไล่เป็นสีประจำตลาดจาง ๆ ที่มุมขวา (ธีมส้ม-ดำ)
const grad = m => `linear-gradient(120deg,#19191e 0%,#121215 55%,color-mix(in srgb,${m.c[0]} 45%,#121215) 100%)`;
const mcolor = m => m.c[0];
// ---------- ธงประเทศ (SVG ในตัว ไม่ต้องโหลดรูปจากภายนอก) วาดบนกรอบ 90×60 แล้วตัดเป็นวงกลม ----------
const star = (cx, cy, r, rot = -90) => Array.from({ length: 10 }, (_, i) => {
  const a = (rot + i * 36) * Math.PI / 180, rr = i % 2 ? r * .382 : r;
  return (cx + rr * Math.cos(a)).toFixed(2) + ',' + (cy + rr * Math.sin(a)).toFixed(2);
}).join(' ');
const FLAGS = {
  // ออมสิน / ธกส: ป้ายสีประจำองค์กรพร้อมชื่อ (ไม่ใช้โลโก้จริงขององค์กร)
  gsb: '<defs><linearGradient id="fgG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff5aa8"/><stop offset="1" stop-color="#c8106a"/></linearGradient></defs><rect width="90" height="60" fill="url(#fgG)"/><circle cx="45" cy="30" r="24" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.5"/><text x="45" y="35.5" text-anchor="middle" font-family="Prompt,sans-serif" font-weight="700" font-size="14" fill="#fff">ออมสิน</text>',
  baac: '<defs><linearGradient id="fgB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3ccf63"/><stop offset="1" stop-color="#0a7a24"/></linearGradient></defs><rect width="90" height="60" fill="url(#fgB)"/><circle cx="45" cy="30" r="24" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.5"/><text x="45" y="36" text-anchor="middle" font-family="Prompt,sans-serif" font-weight="700" font-size="15" fill="#fff">ธ.ก.ส.</text>',
  th: '<rect width="90" height="60" fill="#a51931"/><rect y="10" width="90" height="40" fill="#f4f5f8"/><rect y="20" width="90" height="20" fill="#2d2a4a"/>',
  vn: `<rect width="90" height="60" fill="#da251d"/><polygon fill="#ffff00" points="${star(45, 31, 17)}"/>`,
  la: '<rect width="90" height="60" fill="#ce1126"/><rect y="15" width="90" height="30" fill="#002868"/><circle cx="45" cy="30" r="12" fill="#fff"/>',
  tw: '<rect width="90" height="60" fill="#fe0000"/><rect x="10" width="38" height="32" fill="#000095"/><circle cx="31" cy="16" r="9" fill="#fff"/><circle cx="31" cy="16" r="5" fill="#000095"/><circle cx="31" cy="16" r="3.8" fill="#fff"/>',
  kr: '<rect width="90" height="60" fill="#fff"/><circle cx="45" cy="30" r="15" fill="#003478"/><path d="M30 30a15 15 0 0 1 30 0a7.5 7.5 0 0 1-15 0a7.5 7.5 0 0 0-15 0" fill="#c60c30"/>',
  jp: '<rect width="90" height="60" fill="#fff"/><circle cx="45" cy="30" r="16" fill="#bc002d"/>',
  cn: `<rect width="90" height="60" fill="#de2910"/><g fill="#ffde00"><polygon points="${star(36, 27, 12)}"/><polygon points="${star(52, 15, 3.5, -50)}"/><polygon points="${star(57, 23, 3.5, -70)}"/><polygon points="${star(57, 33, 3.5, -100)}"/><polygon points="${star(52, 41, 3.5, -120)}"/></g>`,
  hk: `<rect width="90" height="60" fill="#de2910"/><g fill="#fff">${[0, 72, 144, 216, 288].map(r => `<path transform="rotate(${r} 45 30)" d="M45 30c-3-4-6-10-2-16c3-3 8-2 9 2c-4 1-6 6-7 14z"/>`).join('')}</g>`,
  sg: `<rect width="90" height="60" fill="#fff"/><rect width="90" height="30" fill="#ef3340"/><circle cx="34" cy="15" r="10" fill="#fff"/><circle cx="38" cy="15" r="9.4" fill="#ef3340"/><g fill="#fff">${[[45, 9], [52, 13], [50, 21], [40, 21], [38, 13]].map(([x, y]) => `<polygon points="${star(x + 4, y, 2.2)}"/>`).join('')}</g>`,
  in: '<rect width="90" height="60" fill="#fff"/><rect width="90" height="20" fill="#ff9933"/><rect y="40" width="90" height="20" fill="#138808"/><circle cx="45" cy="30" r="8" fill="none" stroke="#000080" stroke-width="1.6"/><circle cx="45" cy="30" r="1.8" fill="#000080"/>',
  gb: '<rect width="90" height="60" fill="#012169"/><path d="M0 0L90 60M90 0L0 60" stroke="#fff" stroke-width="12"/><path d="M0 0L90 60M90 0L0 60" stroke="#c8102e" stroke-width="4"/><path d="M45 0v60M0 30h90" stroke="#fff" stroke-width="18"/><path d="M45 0v60M0 30h90" stroke="#c8102e" stroke-width="10"/>',
  us: '<rect width="90" height="60" fill="#fff"/><g fill="#b22234">' + [0, 2, 4, 6, 8, 10, 12].map(i => `<rect y="${i * 60 / 13}" width="90" height="${60 / 13}"/>`).join('') + '</g><rect width="40" height="32.3" fill="#3c3b6e"/><g fill="#fff">' + [[8, 7], [18, 7], [28, 7], [13, 14], [23, 14], [33, 14], [8, 21], [18, 21], [28, 21], [13, 28], [23, 28]].map(([x, y]) => `<polygon points="${star(x + 4, y - 1, 2.6)}"/>`).join('') + '</g>',
  ru: '<rect width="90" height="60" fill="#d52b1e"/><rect width="90" height="40" fill="#0039a6"/><rect width="90" height="20" fill="#fff"/>',
  eg: '<rect width="90" height="60" fill="#000"/><rect width="90" height="40" fill="#fff"/><rect width="90" height="20" fill="#ce1126"/><path d="M45 22l5 4v8l-5 4l-5-4v-8z" fill="#c09300"/>',
  my: '<rect width="90" height="60" fill="#fff"/><g fill="#cc0001">' + [0, 2, 4, 6, 8, 10, 12].map(i => `<rect y="${i * 60 / 14}" width="90" height="${60 / 14}"/>`).join('') + '</g><rect width="45" height="34.3" fill="#010066"/><circle cx="22" cy="17" r="10" fill="#fc0"/><circle cx="25" cy="17" r="8.4" fill="#010066"/><polygon fill="#fc0" points="' + star(37, 17, 6.5) + '"/>',
  id: '<rect width="90" height="60" fill="#fff"/><rect width="90" height="30" fill="#ce1126"/>',
  de: '<rect width="90" height="60" fill="#ffce00"/><rect width="90" height="40" fill="#dd0000"/><rect width="90" height="20" fill="#000"/>'
};
// ธงกลมของตลาด: cls เพิ่มขนาด เช่น 'mini'
const flag = (m, cls = '') => `<span class="ico flag ${cls}" title="${m.n}"><svg viewBox="0 0 90 60" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${FLAGS[m.flag] || ''}</svg></span>`;

const sum = (l, f) => +l.reduce((s, x) => s + (f(x) || 0), 0).toFixed(2);
const wlCls = n => n > 0 ? 'ok' : n < 0 ? 'bad' : '';
const wlTxt = n => (n > 0 ? '+' : '') + money(n);
const BT = id => A.betType(id);
const STATUS = { pending: 'รอผล', won: 'ถูกรางวัล', lost: 'ไม่ถูกรางวัล', cancelled: 'ยกเลิก' };
const IDLE_MIN = 30;
const PORTAL = A.PORTAL;
const ACT_KEY = 'lotto-active-' + PORTAL, MSG_KEY = 'lotto-msg-' + PORTAL;
// เมนูของแต่ละส่วน (ลิงก์เป็น path ภายในโฟลเดอร์ของส่วนนั้น)
const MENUS = {
  member: [
    { p: 'home', href: 'home.html', t: 'แทงหวย' }, { p: 'bills', href: 'bills.html', t: 'รายการแทง' },
    { p: 'report', href: 'report.html', t: 'บัญชีการเงิน' }, { p: 'results', href: 'results.html', t: 'ตรวจรางวัล' },
    { p: 'manual', href: 'manual.html', t: 'คู่มือการใช้งาน', s: 'คู่มือ' }
  ],
  agent: [
    { p: 'home', href: 'home.html', t: 'ภาพรวม' }, { p: 'members', href: 'members.html', t: 'สมาชิก' },
    { p: 'rates', href: 'rates.html', t: 'อัตราจ่าย/ส่วนลด', s: 'อัตราจ่าย' }, { p: 'limits', href: 'limits.html', t: 'ยอดรับต่อเลข', s: 'ยอดรับ' },
    { p: 'numbers', href: 'numbers.html', t: 'เลขในงวด/จ่ายครึ่ง', s: 'เลขในงวด' }, { p: 'bills', href: 'bills.html', t: 'บิลในสาย', s: 'บิล' },
    { p: 'finance', href: 'finance.html', t: 'บัญชีการเงิน', s: 'การเงิน' }
  ],
  // แอดมิน (คนในสายของ agent): มีหน้าที่ลงเลขปิดรับของสายเท่านั้น · เมนู owner: งานกลางของเว็บ (เห็นเฉพาะเจ้าของเว็บ)
  admin: [
    { p: 'home', href: 'home.html', t: 'ภาพรวม', owner: 1 }, { p: 'closed', href: 'closed.html', t: 'เลขปิดรับ' },
    { p: 'results', href: 'results.html', t: 'ออกผลรางวัล', s: 'ออกผล', owner: 1 }, { p: 'users', href: 'users.html', t: 'ผู้ใช้ทั้งหมด', s: 'ผู้ใช้', owner: 1 },
    { p: 'markets', href: 'markets.html', t: 'ตลาดหวย', s: 'ตลาด', owner: 1 }
  ]
};
let MENU = MENUS[PORTAL];
const BADGE = { member: '', agent: 'AGENT', admin: 'ADMIN' }[PORTAL];
const store = {
  get: k => { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
  set: (k, v) => { try { sessionStorage.setItem(k, v); } catch (e) {} },
  del: k => { try { sessionStorage.removeItem(k); } catch (e) {} }
};
let me = null;

// ---------- toast / modal ----------
function ensureOverlays() {
  if (!$('#dlg')) document.body.insertAdjacentHTML('beforeend',
    '<dialog id="dlg"><h3 id="dTitle"></h3><div id="dBody"></div><div class="actions" id="dAct"></div></dialog>');
  if (!$('#toast')) document.body.insertAdjacentHTML('beforeend', '<div class="toast" id="toast" role="status"></div>');
}
let toastTimer;
function toast(msg, bad) {
  ensureOverlays();
  const t = $('#toast'); t.textContent = msg; t.className = 'toast show' + (bad ? ' bad' : '');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.className = 'toast', 2600);
}
function modal(title, html, actions = [{ label: 'ปิด' }]) {
  ensureOverlays();
  const d = $('#dlg');
  $('#dTitle').textContent = title;
  $('#dBody').innerHTML = html;
  $('#dBody').onclick = null;
  $('#dAct').innerHTML = actions.map((a, i) => `<button class="btn ${a.cls || ''}" data-act="${i}">${a.label}</button>`).join('');
  $('#dAct').onclick = async e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = actions[+b.dataset.act];
    if (a.fn) { b.disabled = true; const keep = await a.fn(); b.disabled = false; if (keep === false) return; }
    d.close();
  };
  if (!d.open) d.showModal();
  return d;
}
const pillset = (key, opts, cur) => Object.entries(opts).map(([v, t]) => `<button data-pill="${key}" data-v="${v}" class="${v === cur ? 'on' : ''}">${t}</button>`).join('');

// ---------- รายละเอียดบิล (ใช้หลายหน้า) ----------
// onChange: เรียกหลังยกเลิกบิลสำเร็จ (ให้หน้านั้นโหลดรายการใหม่)
function billDetail(b, onChange) {
  if (!b) return;
  // ปุ่มยกเลิก: บิลรอผล และหวยงวดนั้นยังไม่ปิด · สมาชิก = บิลตัวเอง · เอเย่นต์ = บิลในสาย (ต้องใส่เหตุผล)
  const rd = A.roundById(b.roundId);
  const canCancel = b.status === 'pending' && !!rd && Date.now() < rd.closeAt && (PORTAL === 'member' || PORTAL === 'agent');
  const needReason = PORTAL !== 'member';
  const m = A.market(b.marketId);
  const res = b.result || A.resultOf(A.roundById(b.roundId));
  modal(`บิล ${b.id}`, `
    <p style="margin:0 0 4px">${PORTAL !== 'member' ? `สมาชิก <b>${esc(b.username)}</b> · ` : ''}<b>${m.n}</b> · งวด ${fmtDate(b.date)} · <span class="badge b-${b.status}">${STATUS[b.status]}</span></p>
    <p class="mut" style="margin:0 0 8px">แทงเมื่อ ${fmtDT(b.at)}${b.note ? ' · ' + esc(b.note) : ''}</p>
    ${b.status === 'cancelled' ? `<p class="cancel-info">ยกเลิก${b.cancelledBy ? ' โดย <b>' + esc(b.cancelledBy) + '</b>' : ''}${b.cancelledAt ? ' · ' + fmtDT(b.cancelledAt) : ''}${b.cancelReason ? ' · เหตุผล: ' + esc(b.cancelReason) : ''} · คืนเครดิต ${money(b.total)} ฿ แล้ว</p>` : ''}
    ${res ? `<p style="margin:0 0 8px">ผล: 3 ตัวบน <b>${res.top3}</b> · 2 ตัวบน <b>${res.top3.slice(1)}</b> · 2 ตัวล่าง <b>${res.bottom2}</b></p>` : ''}
    <div class="scroll"><table><thead><tr><th>ประเภท</th><th>เลข</th><th class="right">ราคา</th><th class="right">บาทละ</th><th class="right">ได้</th></tr></thead><tbody>
    ${b.items.map(it => `<tr><td>${BT(it.type).name}</td><td><b>${it.number}</b></td><td class="right num">${money(it.amount)}</td><td class="right">${it.rate}${it.half ? ' <span class="badge b-pending">ครึ่ง</span>' : ''}</td>
      <td class="right num ${it.win ? 'ok' : ''}">${b.status === 'pending' || b.status === 'cancelled' ? '—' : money(it.win)}</td></tr>`).join('')}
    </tbody></table></div>
    <div class="total"><span>ยอดแทง ${money(b.gross ?? b.total)} − ส่วนลด ${money(b.discount || 0)} = จ่ายจริง ${money(b.total)} ฿</span><b class="num ${b.win ? 'ok' : ''}">ได้ ${money(b.win)} ฿</b></div>
    ${canCancel ? `<div class="cancel-box" id="cBox" hidden>
      <p style="margin:0 0 8px">ยกเลิกบิลนี้และคืนเครดิต ${money(b.total)} ฿${PORTAL !== 'member' ? ' ให้ <b>' + esc(b.username) + '</b>' : ''} · บิลไม่ถูกลบ ยังดูย้อนหลังได้</p>
      ${needReason ? '<div class="field" style="margin:0"><label for="cReason">เหตุผล (จำเป็น)</label><input class="input" id="cReason" maxlength="100" placeholder="เช่น สมาชิกแทงผิดเลข" autocomplete="off"></div>' : ''}</div>` : ''}`,
    canCancel ? [{ label: 'ปิด' }, { label: 'ยกเลิกบิล', cls: 'danger', fn: async () => {
      const box = document.getElementById('cBox');
      // กดครั้งแรก = แสดงกล่องยืนยัน · กดอีกครั้ง = ยกเลิกจริง
      if (box.hidden) { box.hidden = false; const i = document.getElementById('cReason'); if (i) i.focus(); toast('กด "ยกเลิกบิล" อีกครั้งเพื่อยืนยัน'); return false; }
      const reason = needReason ? (document.getElementById('cReason').value || '').trim() : '';
      if (needReason && !reason) { toast('ใส่เหตุผลที่ยกเลิกบิล', true); document.getElementById('cReason').focus(); return false; }
      const x = await A.cancelBill(b.id, reason);
      if (!x.ok) { toast(x.error, true); return false; }
      toast('ยกเลิกบิลและคืนเครดิตแล้ว');
      if (PORTAL === 'member') refreshMe();
      if (onChange) onChange();
    } }] : undefined);
}

// ---------- ผู้ใช้ / ออกจากระบบ ----------
function showMe() {
  if (!me) return;
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  set('uName', me.username); set('uLevel', me.level); set('uStatus', me.status);
  const bal = document.getElementById('uBal');
  if (bal && bal.dataset.v && bal.dataset.v !== String(me.balance)) { bal.classList.remove('bump'); void bal.offsetWidth; bal.classList.add('bump'); }
  if (bal) bal.dataset.v = me.balance;
  set('uUsed', money(me.usedToday)); set('uBal', money(me.balance) + ' ฿'); set('mBal', money(me.balance) + ' ฿');
  set('balNow', money(me.balance));
}
async function refreshMe() { const r = await A.me(); if (r.ok) { me = r.data; showMe(); } return me; }
function logout(msg) {
  A.logout(); store.del(ACT_KEY);
  if (msg) store.set(MSG_KEY, msg);
  location.href = 'index.html';
}
function changePassword() {
  modal('เปลี่ยนรหัสผ่าน', `
    <div class="field"><label for="pw0">รหัสผ่านเดิม</label><input class="input" id="pw0" type="password"></div>
    <div class="field"><label for="pw1">รหัสผ่านใหม่</label><input class="input" id="pw1" type="password"></div>
    <div class="field"><label for="pw2">ยืนยันรหัสผ่านใหม่</label><input class="input" id="pw2" type="password"></div>
    <div class="bad" id="pwErr" style="min-height:22px"></div>`,
  [{ label: 'ยกเลิก' }, { label: 'บันทึก', cls: 'pri', fn: async () => {
    const e = $('#pwErr');
    if ($('#pw1').value !== $('#pw2').value) { e.textContent = 'รหัสผ่านใหม่ไม่ตรงกัน'; return false; }
    const r = await A.changePassword($('#pw0').value, $('#pw1').value);
    if (!r.ok) { e.textContent = r.error; return false; }
    toast('เปลี่ยนรหัสผ่านแล้ว');
  } }]);
}

// ---------- โครงหน้า: แถบข้าง + เมนูบน + เมนูล่าง (มือถือ) ----------
function renderShell(page) {
  const navOn = { bet: 'home' }[page] || page;
  const owner = me && me.role === 'owner';
  const money_ = PORTAL === 'member';
  MENU = MENUS[PORTAL].filter(m => !m.owner || owner);
  // เจ้าของเว็บในส่วนแอดมิน: เลือกสายที่จะดูแล (เลขปิดรับ / ยอดรับ / บิล / สมาชิก)
  const lineSel = PORTAL === 'admin' && owner && !MENUS.admin.find(m => m.p === navOn)?.owner ? `<label class="linesel">สาย <select class="input" id="lineSel">${A.lines().map(l =>
    `<option value="${l.username}" ${l.username === A.currentLine() ? 'selected' : ''}>${esc(l.username)}${l.role === 'owner' ? ' (เจ้าของเว็บ)' : l.parent ? ` (ลูกของ ${esc(l.parent)})` : ''}</option>`).join('')}</select></label>` : '';
  const lineTxt = PORTAL === 'admin' && me && me.role === 'admin' ? `<div class="row"><span>สังกัดเอเย่นต์</span><span>${esc(me.agent || '—')}</span></div>`
    : PORTAL === 'agent' && me && me.role === 'agent' && me.agent ? `<div class="row"><span>เอเย่นต์แม่</span><span>${esc(me.agent)}</span></div>` : '';
  $('#side').innerHTML = `
    <a class="logo" href="home.html"><b>L</b><span>LUCKY BOARD</span></a>
    ${BADGE ? `<div class="pbadge">${BADGE}</div>` : ''}
    <hr>
    <div class="row" id="clock">—</div>
    <div class="row"><span>ผู้ใช้งาน</span><span id="uName">—</span></div>
    <div class="row"><span>ระดับ</span><span id="uLevel">—</span></div>
    <div class="row"><span>สถานะ</span><span id="uStatus" style="color:#6fe3a3">—</span></div>
    ${lineTxt}
    <button class="sbtn" id="btnPw">เปลี่ยนรหัสผ่าน</button>
    <button class="sbtn pri" id="btnLogout">ออกจากระบบ</button>
    ${money_ ? `<hr>
    <div class="row"><span>ใช้ไปวันนี้</span><span class="num" id="uUsed">—</span></div>
    <div style="opacity:.7;font-size:14px;margin-top:6px">คงเหลือ</div>
    <div class="money num" id="uBal">—</div>` : ''}
    ${owner ? `<hr><div class="switch"><small>สลับส่วน (เจ้าของเว็บ)</small>
      ${['member', 'agent', 'admin'].map(p => `<button class="sbtn${p === PORTAL ? ' on' : ''}" data-portal="${p}" ${p === PORTAL ? 'disabled' : ''}>${A.PORTAL_NAME[p]}</button>`).join('')}</div>` : ''}
    <hr>
    <div class="row"><span>version</span><span>${A.LIVE ? '1.0' : '0.4 demo'}</span></div>`;
  $$('[data-portal]', $('#side')).forEach(b => b.onclick = () => { if (A.switchPortal(b.dataset.portal)) location.href = '../' + b.dataset.portal + '/home.html'; });
  $('#topbar').innerHTML = `
    <div class="mbar"><button id="menu" aria-label="เปิดเมนู">☰</button><strong>LUCKY BOARD${BADGE ? ` <small class="pbadge">${BADGE}</small>` : ''}</strong>${PORTAL === 'member' ? '<span class="bal num" id="mBal">—</span>' : ''}</div>
    <nav class="tabs">${MENU.map(m => `<a href="${m.href}" class="${m.p === navOn ? 'on' : ''}${m.owner ? ' own' : ''}">${m.t}</a>`).join('')}</nav>${lineSel}`;
  const ls = $('#lineSel'); if (ls) ls.onchange = () => { A.setOwnerLine(ls.value); location.reload(); };
  $('#mnav').innerHTML = MENU.map(m => `<a href="${m.href}" class="${m.p === navOn ? 'on' : ''}">${m.s || m.t}</a>`).join('');
  // เมนูล่างเลื่อนได้เมื่อมีหลายเมนู: เลื่อนให้เห็นเมนูที่เปิดอยู่
  { const nav = document.getElementById('mnav'), on = nav.querySelector('a.on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' });
    const edge = () => nav.classList.toggle('more', nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 4);
    nav.addEventListener('scroll', edge, { passive: true }); window.addEventListener('resize', edge); edge(); }
  $('#btnPw').onclick = changePassword;
  $('#btnLogout').onclick = () => modal('ออกจากระบบ', '<p>ต้องการออกจากระบบใช่ไหม?</p>',
    [{ label: 'ยกเลิก' }, { label: 'ออกจากระบบ', cls: 'gold', fn: () => logout() }]);
  $('#menu').onclick = e => { e.stopPropagation(); $('#side').classList.toggle('open'); };
  document.addEventListener('click', e => { if (!e.target.closest('#side')) $('#side').classList.remove('open'); });
}

// ---------- นาฬิกา / นับถอยหลัง / ออกจากระบบอัตโนมัติ ----------
const touch = () => store.set(ACT_KEY, String(Date.now()));
const idleTooLong = () => { const t = +store.get(ACT_KEY) || 0; return t && Date.now() - t > IDLE_MIN * 60e3; };
let ticks = 0;
function tick() {
  const d = T.bkk(), c = $('#clock');
  if (c) c.textContent = `🕒 ${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MON[d.getUTCMonth()]} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
  if (idleTooLong()) return logout(`ไม่ได้ใช้งานเกิน ${IDLE_MIN} นาที กรุณาเข้าสู่ระบบใหม่`);
  let expired = false;
  $$('[data-close]').forEach(el => {
    const left = Math.floor((+el.dataset.close - Date.now()) / 1000);
    if (left <= 0) { expired = true; el.removeAttribute('data-close'); el.textContent = '00:00:00'; } else el.textContent = hms(left);
  });
  if (expired && UI.onExpire) UI.onExpire();
  if (++ticks % 15 === 0) refreshMe();
}

// ---------- เริ่มหน้า: ตรวจล็อกอิน แล้วสร้างโครงหน้า ----------
// ใช้ในทุกหน้าหลังล็อกอิน: UI.start('bills', () => { ...render... })
async function start(page, render) {
  ensureOverlays();
  if (!A.isLoggedIn() || idleTooLong()) { if (A.isLoggedIn()) return logout(`ไม่ได้ใช้งานเกิน ${IDLE_MIN} นาที กรุณาเข้าสู่ระบบใหม่`); location.replace('index.html'); return; }
  // ระบบจริง: ตรวจ session กับเซิร์ฟเวอร์และโหลดข้อมูลตั้งต้นก่อนสร้างหน้า
  if (A.init && !(await A.init())) return logout('กรุณาเข้าสู่ระบบใหม่');
  touch();
  ['pointerdown', 'touchstart', 'keydown'].forEach(ev => document.addEventListener(ev, touch, { passive: true }));
  await refreshMe();
  renderShell(page);
  showMe();
  tick(); setInterval(tick, 1000);
  // หน้างานกลาง (ออกผล / ผู้ใช้ทั้งหมด / ตลาด) เปิดได้เฉพาะเจ้าของเว็บ
  if (PORTAL === 'admin' && page === 'home' && me.role !== 'owner') { location.replace('closed.html'); return; }
  if ((MENUS[PORTAL] || []).find(m => m.p === page)?.owner && me.role !== 'owner') {
    $('#view').innerHTML = '<section class="panel"><h2>ไม่มีสิทธิ์</h2><p class="empty">หน้านี้สำหรับเจ้าของเว็บเท่านั้น · <a class="pri" href="closed.html">ไปหน้าเลขปิดรับ</a></p></section>';
    return;
  }
  await render();
  setTimeout(() => document.body.classList.add('ready'), 900);
}

window.UI = {
  $, $$, esc, pad, money, MON, DAYS, fmtDate, fmtDT, perTxt, hms, grad, sum, wlCls, wlTxt, BT, STATUS, IDLE_MIN,
  toast, modal, pillset, mcolor, flag, billDetail, refreshMe, showMe, logout, start, store, MSG_KEY, PORTAL,
  me: () => me, onExpire: null
};
}
