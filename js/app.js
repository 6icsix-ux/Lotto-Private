// ===== หน้าเว็บ (UI) =====
// ไฟล์นี้คุยกับข้อมูลผ่าน window.API เท่านั้น
{
const D = window.LOTTO_DATA, A = window.API, T = A.time;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const V = $('#view');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const money = n => Number(n || 0).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const MON = ['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
const DAYS = ['อาทิตย์','จันทร์','อังคาร','พุธ','พฤหัสบดี','ศุกร์','เสาร์'];
const fmtDate = ds => { const [y, m, d] = ds.split('-').map(Number); return `${d} ${MON[m - 1]} ${String(y + 543).slice(2)}`; };
const fmtDT = ms => { const d = T.bkk(ms); return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${String(d.getUTCFullYear() + 543).slice(2)} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`; };
const hms = s => `${pad(s / 3600 | 0)}:${pad(s / 60 % 60 | 0)}:${pad(s % 60)}`;
const grad = m => `linear-gradient(135deg,${m.c[0]},${m.c[1]})`;
const BT = id => A.betType(id);
const STATUS = { pending: 'รอผล', won: 'ถูกรางวัล', lost: 'ไม่ถูกรางวัล', cancelled: 'ยกเลิก' };
const TX = { bet: 'แทงหวย', refund: 'คืนเงิน', win: 'ถูกรางวัล' };
const MENU = [
  { h: 'home', t: 'แทงหวย' }, { h: 'bills', t: 'รายการแทง' }, { h: 'report', t: 'บัญชีการเงิน' },
  { h: 'results', t: 'ตรวจรางวัล' }, { h: 'manual', t: 'คู่มือการใช้งาน', s: 'คู่มือ' }
];
const IDLE_MIN = 30;
let me = null, lastActive = Date.now();

// ---------- toast / modal ----------
let toastTimer;
function toast(msg, bad) {
  const t = $('#toast'); t.textContent = msg; t.className = 'toast show' + (bad ? ' bad' : '');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.className = 'toast', 2600);
}
function modal(title, html, actions = [{ label: 'ปิด' }]) {
  const d = $('#dlg');
  $('#dTitle').textContent = title;
  $('#dBody').innerHTML = html;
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

// ---------- เข้าสู่ระบบ ----------
$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  $('#lbtn').disabled = true; $('#lerr').textContent = '';
  const r = await A.login($('#lu').value, $('#lp').value);
  $('#lbtn').disabled = false;
  if (!r.ok) { $('#lerr').textContent = r.error; return; }
  $('#lp').value = '';
  me = r.data; lastActive = Date.now();
  document.body.classList.remove('auth');
  showMe(); route();
});
function logout(msg) {
  A.logout(); me = null; window.BetPage && window.BetPage.reset();
  document.body.classList.add('auth');
  if ($('#dlg').open) $('#dlg').close();
  $('#lerr').textContent = msg || '';
  $('#lu').focus();
}
function showMe() {
  if (!me) return;
  $('#uName').textContent = me.username; $('#uLevel').textContent = me.level; $('#uStatus').textContent = me.status;
  $('#uUsed').textContent = money(me.usedToday);
  $('#uBal').textContent = money(me.balance) + ' ฿'; $('#mBal').textContent = money(me.balance) + ' ฿';
  const b = $('#balNow'); if (b) b.textContent = money(me.balance);
}
async function refreshMe() { const r = await A.me(); if (r.ok) { me = r.data; showMe(); } }

$('#btnLogout').addEventListener('click', () => modal('ออกจากระบบ', '<p>ต้องการออกจากระบบใช่ไหม?</p>',
  [{ label: 'ยกเลิก' }, { label: 'ออกจากระบบ', cls: 'gold', fn: () => logout() }]));
$('#btnPw').addEventListener('click', () => {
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
});
$('#menu').addEventListener('click', e => { e.stopPropagation(); $('#side').classList.toggle('open'); });
document.addEventListener('click', e => { if (!e.target.closest('#side')) $('#side').classList.remove('open'); });

// ---------- router ----------
$('#tabs').innerHTML = MENU.map(m => `<a href="#${m.h}" data-nav="${m.h}">${m.t}</a>`).join('');
$('#mnav').innerHTML = MENU.map(m => `<a href="#${m.h}" data-nav="${m.h}">${m.s || m.t}</a>`).join('');
let current = '';
function route() {
  if (!A.isLoggedIn()) { document.body.classList.add('auth'); return; }
  const h = (location.hash || '#home').slice(1);
  const base = h.startsWith('bet-') ? 'home' : h.startsWith('result-') ? 'results' : h;
  $$('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === base));
  $('#side').classList.remove('open');
  if (current !== h) window.scrollTo(0, 0);
  if (h === 'report' && current !== 'report') repRange = 'today'; // เปิดหน้าใหม่ทุกครั้ง เริ่มที่ "วันนี้"
  current = h;
  V.onclick = null; V.onkeydown = null; V.onchange = null;
  if (h.startsWith('bet-')) return window.BetPage.render(h.slice(4));
  if (h.startsWith('result-')) return viewMarketResults(h.slice(7));
  ({ home: viewHome, bills: viewBills, report: viewReport, results: viewResults, manual: viewManual }[h] || viewHome)();
}
window.addEventListener('hashchange', route);

// ================= หน้าแทงหวย (รายการตลาด) =================
let homeFilter = 'all';
async function viewHome() {
  const { data } = await A.listMarkets();
  const order = { open: 0, wait: 1, done: 2, off: 3 };
  const groups = D.GROUPS.filter(g => homeFilter === 'all' || g.id === homeFilter).map(g => {
    const list = data.filter(m => m.g === g.id)
      .sort((a, b) => order[a.state.code] - order[b.state.code] || (a.state.left || 0) - (b.state.left || 0));
    return `<section class="panel"><h2>${g.title}</h2><div class="grid">${list.map(marketCard).join('')}</div></section>`;
  }).join('');
  V.innerHTML = `<div class="pills" id="hf">${[{ id: 'all', title: 'ทั้งหมด' }, ...D.GROUPS].map(g =>
    `<button data-hf="${g.id}" class="${g.id === homeFilter ? 'on' : ''}">${g.title.replace('กลุ่ม', '')}</button>`).join('')}</div>${groups}`;
}
function marketCard(m) {
  const s = m.state, open = s.code === 'open';
  const per = s.round ? fmtDate(s.round.date) : '—';
  const left = open ? `⏱ <span class="cd" data-close="${s.round.closeAt}">${hms(s.left)}</span>` : `<span class="mut">⛔ ปิดรับแทง</span>`;
  let foot;
  if (open) foot = `<div class="ok">${s.label}</div><div class="ok">วันนี้ เวลา ${m.close} น.</div>`;
  else if (s.code === 'done') foot = `<div class="mut">ออกผลแล้ว</div><div><b>${s.result.top3}</b> / <b>${s.result.bottom2}</b></div>`;
  else foot = `<div class="bad">${s.label}</div><div class="bad">${s.sub || ''}</div>`;
  const inner = `<div class="head" style="background:${grad(m)}"><span class="ico">${m.ab}</span><span class="name">${m.n}</span></div>
    <div class="body"><div class="pair"><div class="box">${left}</div><div class="box">งวด ${per}</div></div><div class="foot">${foot}</div></div>`;
  return open ? `<a class="card" href="#bet-${m.id}">${inner}</a>` : `<div class="card closed">${inner}</div>`;
}
V.addEventListener('click', e => { const b = e.target.closest('[data-hf]'); if (b) { homeFilter = b.dataset.hf; viewHome(); } });

// ================= รายการแทง =================
let billF = { range: 'today', status: 'all', market: 'all' };
const inRange = (ms, range) => range === 'all' || (range === 'today' ? T.dateStr(ms) === T.dateStr() : Date.now() - ms < 7 * 864e5);
async function viewBills() {
  const r = await A.listBills(); if (!r.ok) return;
  const base = r.data.filter(b => inRange(b.at, billF.range) && (billF.status === 'all' || b.status === billF.status));
  // ตลาดที่มีบิลในช่วงนี้ เรียงตามลำดับตลาด
  const mkts = D.MARKETS.filter(m => base.some(b => b.marketId === m.id));
  if (billF.market !== 'all' && !mkts.some(m => m.id === billF.market)) billF.market = 'all';
  const list = base.filter(b => billF.market === 'all' || b.marketId === billF.market);
  const sumBet = list.filter(b => b.status !== 'cancelled').reduce((s, b) => s + b.total, 0);
  const sumWin = list.reduce((s, b) => s + b.win, 0);
  const row = b => {
    const rd = A.roundById(b.roundId);
    const canCancel = b.status === 'pending' && rd && Date.now() < rd.closeAt;
    return `<tr class="rowlink" data-bill="${b.id}" tabindex="0" title="คลิกเพื่อดูรายละเอียด"><td data-l="เลขที่บิล"><b>${b.id}</b></td><td data-l="เวลา" class="num">${fmtDT(b.at)}</td>
      <td data-l="งวด">${fmtDate(b.date)}</td><td data-l="รายการ" class="right">${b.items.length}</td><td data-l="ยอดแทง" class="right num">${money(b.total)}</td>
      <td data-l="ได้" class="right num ${b.win ? 'ok' : ''}">${money(b.win)}</td><td data-l="สถานะ"><span class="badge b-${b.status}">${STATUS[b.status]}</span></td>
      <td data-l="หมายเหตุ" class="bnote">${b.note ? esc(b.note) : '<span class="mut">-</span>'}</td><td data-l="">${canCancel ? `<button class="btn sm danger" data-cancel="${b.id}">ยกเลิก</button>` : ''}</td></tr>`;
  };
  const groups = mkts.filter(m => billF.market === 'all' || m.id === billF.market).map(m => {
    const l = list.filter(b => b.marketId === m.id);
    const gb = l.filter(b => b.status !== 'cancelled').reduce((s, b) => s + b.total, 0), gw = l.reduce((s, b) => s + b.win, 0);
    return `<div class="mgroup">
      <div class="mghead" style="background:${grad(m)}"><span class="ico">${m.ab}</span><b class="grow">${m.n}</b>
        <span class="mgsum">${l.length} บิล · แทง <b class="num">${money(gb)}</b> · ได้ <b class="num">${money(gw)}</b></span></div>
      <div class="scroll"><table class="stack"><thead><tr><th>เลขที่บิล</th><th>เวลา</th><th>งวด</th><th class="right">รายการ</th><th class="right">ยอดแทง</th><th class="right">ได้</th><th>สถานะ</th><th>หมายเหตุ</th><th></th></tr></thead>
      <tbody>${l.map(row).join('')}</tbody></table></div></div>`;
  }).join('');
  V.innerHTML = `<section class="panel"><h2>รายการแทง</h2>
    <div class="pills">${pillset('range', { today: 'วันนี้', week: '7 วัน', all: 'ทั้งหมด' }, billF.range)}</div>
    <div class="pills" style="margin-top:8px">${pillset('status', { all: 'ทุกสถานะ', ...STATUS }, billF.status)}</div>
    ${mkts.length > 1 ? `<div class="pills" style="margin-top:8px">${pillset('market', { all: 'ทุกตลาด', ...Object.fromEntries(mkts.map(m => [m.id, m.n])) }, billF.market)}</div>` : ''}
    <div class="stats" style="margin-top:14px">
      <div class="stat"><small>จำนวนบิล</small><b>${list.length}</b></div>
      <div class="stat"><small>ยอดแทง</small><b class="num">${money(sumBet)}</b></div>
      <div class="stat"><small>ยอดถูกรางวัล</small><b class="num ok">${money(sumWin)}</b></div></div>
    ${list.length ? groups : '<div class="empty">ไม่มีรายการในช่วงนี้ — <a href="#home">ไปแทงหวย</a></div>'}
  </section>`;
  V.onclick = async e => {
    const p = e.target.closest('[data-pill]');
    if (p) { billF[p.dataset.pill] = p.dataset.v; return viewBills(); }
    const c = e.target.closest('[data-cancel]');
    if (!c) { const v = e.target.closest('[data-bill]'); if (v) return billDetail(r.data.find(b => b.id === v.dataset.bill)); }
    if (c) modal('ยกเลิกบิล', `<p>ยกเลิกบิล <b>${c.dataset.cancel}</b> และคืนเครดิตใช่ไหม?</p>`, [{ label: 'ไม่' }, { label: 'ยกเลิกบิล', cls: 'danger', fn: async () => {
      const x = await A.cancelBill(c.dataset.cancel);
      if (!x.ok) { toast(x.error, true); return false; }
      toast('ยกเลิกบิลและคืนเครดิตแล้ว'); await refreshMe(); viewBills();
    } }]);
  };
  V.onkeydown = e => { const v = e.key === 'Enter' && e.target.closest('[data-bill]'); if (v) billDetail(r.data.find(b => b.id === v.dataset.bill)); };
}
function pillset(key, opts, cur) {
  return Object.entries(opts).map(([v, t]) => `<button data-pill="${key}" data-v="${v}" class="${v === cur ? 'on' : ''}">${t}</button>`).join('');
}
function billDetail(b) {
  const m = A.market(b.marketId);
  const res = b.result || A.resultOf(A.roundById(b.roundId));
  modal(`บิล ${b.id}`, `
    <p style="margin:0 0 4px"><b>${m.n}</b> · งวด ${fmtDate(b.date)} · <span class="badge b-${b.status}">${STATUS[b.status]}</span></p>
    <p class="mut" style="margin:0 0 8px">แทงเมื่อ ${fmtDT(b.at)}${b.note ? ' · ' + esc(b.note) : ''}</p>
    ${res ? `<p style="margin:0 0 8px">ผล: 3 ตัวบน <b>${res.top3}</b> · 3 ตัวล่าง <b>${res.bottom3}</b> · 2 ตัวล่าง <b>${res.bottom2}</b></p>` : ''}
    <div class="scroll"><table><thead><tr><th>ประเภท</th><th>เลข</th><th class="right">ราคา</th><th class="right">บาทละ</th><th class="right">ได้</th></tr></thead><tbody>
    ${b.items.map(it => `<tr><td>${BT(it.type).name}</td><td><b>${it.number}</b></td><td class="right num">${money(it.amount)}</td><td class="right">${it.rate}${it.half ? ' <span class="badge b-pending">ครึ่ง</span>' : ''}</td>
      <td class="right num ${it.win ? 'ok' : ''}">${b.status === 'pending' || b.status === 'cancelled' ? '—' : money(it.win)}</td></tr>`).join('')}
    </tbody></table></div>
    <div class="total"><span>ยอดแทง ${money(b.gross ?? b.total)} − ส่วนลด ${money(b.discount || 0)} = จ่ายจริง ${money(b.total)} ฿</span><b class="num ${b.win ? 'ok' : ''}">ได้ ${money(b.win)} ฿</b></div>`);
}

// ================= บัญชีการเงิน =================
// งบดุล: 1 แถว = 1 ตลาด/งวด ที่ออกผลแล้ว (ได้/เสีย = ยอดถูกรางวัล − ยอดจ่ายจริง)
let repTab = 'bal', repRange = 'today';
const RANGES = { today: 'วันนี้', week: '7 วัน', month: '30 วัน', all: 'ทั้งหมด' };
const rangeFrom = r => r === 'all' ? 0 : T.epoch(r === 'today' ? T.dateStr() : T.addDays(T.dateStr(), r === 'week' ? -6 : -29), '00:00');
const sum = (l, f) => +l.reduce((s, x) => s + (f(x) || 0), 0).toFixed(2);
const wlCls = n => n > 0 ? 'ok' : n < 0 ? 'bad' : '';
const wlTxt = n => (n > 0 ? '+' : '') + money(n);
const perTxt = ds => { const d = new Date(ds + 'T00:00:00Z'); return `วัน${DAYS[d.getUTCDay()]} ${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${String(d.getUTCFullYear() + 543).slice(2)}`; };
async function viewReport() {
  await refreshMe();
  const r = await A.listBills(); if (!r.ok) return;
  const bills = r.data, from = rangeFrom(repRange);
  const settled = bills.filter(b => b.status === 'won' || b.status === 'lost');
  const pending = bills.filter(b => b.status === 'pending');
  const outstanding = sum(pending, b => b.total);
  // รวมบิลเป็นรายงวด
  const map = {};
  settled.forEach(b => (map[b.roundId] ||= { roundId: b.roundId, marketId: b.marketId, date: b.date, bills: [] }).bills.push(b));
  const rounds = Object.values(map).map(x => {
    const rd = A.roundById(x.roundId);
    x.at = rd ? rd.closeAt : x.bills[0].at;
    x.wl = sum(x.bills, b => b.win - b.total);
    return x;
  }).sort((a, b) => a.at - b.at);
  let bal = me.start;
  rounds.filter(x => x.at < from).forEach(x => { bal = +(bal + x.wl).toFixed(2); });
  const opening = bal;
  const shown = rounds.filter(x => x.at >= from);
  shown.forEach(x => { bal = +(bal + x.wl).toFixed(2); x.bal = bal; });
  const ledger = +(me.start + sum(rounds, x => x.wl)).toFixed(2);

  const tabs = `<div class="seg">${[['bal', 'งบดุล'], ['sum', 'รายงานสรุป']].map(([v, t]) => `<button data-rtab="${v}" class="${repTab === v ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  const pills = `<div class="pills" style="margin-top:12px">${pillset('rr', RANGES, repRange)}</div>`;
  let body;
  if (repTab === 'bal') {
    body = `<div class="scroll" style="margin-top:12px"><table class="stack ledger"><thead><tr><th>วันที่</th><th>ตลาด</th><th>งวด</th><th class="right">ได้/เสีย</th><th class="right">ฝาก/ถอน</th><th class="right">งบดุล</th></tr></thead><tbody>
      <tr class="opening"><td colspan="5" data-l="">-- ยอดยกมา --</td><td class="right num ok" data-l="ยอดยกมา">${money(opening)}</td></tr>
      ${shown.map(x => `<tr><td data-l="วันที่" class="num">${fmtDT(x.at)}</td><td data-l="ตลาด">${A.market(x.marketId).n}</td>
        <td data-l="งวด"><button class="linkbtn" data-round="${x.roundId}">${perTxt(x.date)}</button></td>
        <td data-l="ได้/เสีย" class="right num ${wlCls(x.wl)}">${wlTxt(x.wl)}</td><td data-l="ฝาก/ถอน" class="right mut">-</td>
        <td data-l="งบดุล" class="right num ok">${money(x.bal)}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">ยังไม่มีงวดที่ออกผลในช่วงนี้</td></tr>'}
      </tbody></table></div>
      <div class="sumbox"><div class="sumhead">สรุปบัญชีการเงิน</div>
        <div class="sumrow"><span>งบดุลบัญชี</span><b class="num ok">${money(ledger)}</b></div>
        <div class="sumrow"><span>พนันคงค้าง <small class="mut">(บิลรอผล ${pending.length} บิล)</small></span><b class="num pri">${money(outstanding)}</b></div>
        <div class="sumrow"><span>เครดิตพนันที่แทงได้</span><b class="num pri big">${money(me.balance)}</b></div></div>`;
  } else {
    body = summaryView(bills);
  }
  V.innerHTML = `<section class="panel"><h2>บัญชีการเงิน</h2>${tabs}${repTab === 'bal' ? pills : ''}${body}</section>`;
  $$('[data-ind]').forEach(x => { x.indeterminate = true; });
  V.onclick = e => {
    const t = e.target.closest('[data-rtab]'); if (t) { repTab = t.dataset.rtab; return viewReport(); }
    const p = e.target.closest('[data-pill]'); if (p) { repRange = p.dataset.v; return viewReport(); }
    const rd = e.target.closest('[data-round]'); if (rd) return roundDetail(map[rd.dataset.round]);
    if (repTab === 'sum') onSummaryClick(e);
  };
  V.onchange = e => { if (repTab === 'sum') onSummaryChange(e); };
}
// ---------- รายงานสรุป: ค้นหาตามช่วงวันที่ + ตลาด ----------
const sumDraft = { from: null, to: null, mk: new Set(D.MARKETS.map(m => m.id)), open: new Set(D.GROUPS.map(g => g.id)) };
let sumApplied = null;
function quickRange(k) {
  const t = T.dateStr(), dow = (T.dow(t) + 6) % 7; // จันทร์ = 0
  const mon = T.addDays(t, -dow), first = t.slice(0, 8) + '01';
  const lastMonthEnd = T.addDays(first, -1);
  return ({
    today: [t, t], yday: [T.addDays(t, -1), T.addDays(t, -1)], d7: [T.addDays(t, -6), t],
    week: [mon, t], lweek: [T.addDays(mon, -7), T.addDays(mon, -1)],
    month: [first, t], lmonth: [lastMonthEnd.slice(0, 8) + '01', lastMonthEnd]
  })[k];
}
const QUICK = [['today', 'วันนี้'], ['yday', 'เมื่อวาน'], ['d7', '7 วันก่อน'], ['week', 'สัปดาห์นี้'], ['lweek', 'สัปดาห์ที่แล้ว'], ['month', 'เดือนนี้'], ['lmonth', 'เดือนที่แล้ว']];
function summaryView(bills) {
  const d = sumDraft;
  if (!d.from) [d.from, d.to] = quickRange('today');
  if (!sumApplied) sumApplied = { from: d.from, to: d.to, mk: new Set(d.mk) };
  const groups = D.GROUPS.map(g => {
    const ms = D.MARKETS.filter(m => m.g === g.id), n = ms.filter(m => d.mk.has(m.id)).length, open = d.open.has(g.id);
    return `<div class="mkgroup"><div class="mkhead"><label class="check"><input type="checkbox" data-mkg="${g.id}" ${n === ms.length ? 'checked' : ''} ${n && n < ms.length ? 'data-ind="1"' : ''}> ${g.title}</label>
        <span class="mut small">${n}/${ms.length}</span><button class="ibtn" data-mktoggle="${g.id}" aria-label="${open ? 'ย่อ' : 'ขยาย'}">${open ? '▴' : '▾'}</button></div>
      ${open ? `<div class="mklist">${ms.map(m => `<label class="check"><input type="checkbox" data-mk="${m.id}" ${d.mk.has(m.id) ? 'checked' : ''}> ${m.n}</label>`).join('')}</div>` : ''}</div>`;
  }).join('');
  const A2 = sumApplied, f = A2.from <= A2.to ? A2 : { ...A2, from: A2.to, to: A2.from };
  const inR = bills.filter(b => b.status !== 'cancelled' && b.date >= f.from && b.date <= f.to && A2.mk.has(b.marketId));
  const mk = D.MARKETS.filter(m => inR.some(b => b.marketId === m.id)).map(m => {
    const l = inR.filter(b => b.marketId === m.id), st = l.filter(b => b.status !== 'pending');
    return { m, n: l.length, gross: sum(l, b => b.gross ?? b.total), disc: sum(l, b => b.discount || 0), net: sum(l, b => b.total),
      win: sum(st, b => b.win), wl: sum(st, b => b.win - b.total), pend: sum(l.filter(b => b.status === 'pending'), b => b.total) };
  });
  const tot = k => sum(mk, x => x[k]);
  return `<div class="searchcard">
      <h3>ตัวเลือกการค้นหา</h3>
      <div class="inrow" style="align-items:flex-end;gap:12px">
        <div class="field" style="margin:0"><label for="sFrom">ตั้งแต่วันที่</label><input class="input" type="date" id="sFrom" value="${d.from}" style="width:auto"></div>
        <div class="field" style="margin:0"><label for="sTo">ถึงวันที่</label><input class="input" type="date" id="sTo" value="${d.to}" style="width:auto"></div>
      </div>
      <div class="quick" style="margin-top:10px">${(() => { const hit = (QUICK.find(([k]) => { const [a, b] = quickRange(k); return a === d.from && b === d.to; }) || [])[0];
        return QUICK.map(([k, t]) => `<button data-qr="${k}" class="${k === hit ? 'on' : ''}">${t}</button>`).join(''); })()}</div>
      <div class="mkbar"><b>เลือกตลาดหวย</b><span class="grow"></span>
        <button class="btn sm pri" data-mkall="1">เลือกทั้งหมด</button><button class="btn sm" data-mkall="0">ไม่เลือกทั้งหมด</button>
        <button class="btn sm" data-mkexp="1">ขยายทั้งหมด +</button><button class="btn sm" data-mkexp="0">ย่อทั้งหมด −</button></div>
      <div class="mkgroups">${groups}</div>
      <button class="btn gold" data-search="1" style="margin-top:12px">ค้นหา</button>
    </div>
    <p class="mut small" style="margin:14px 0 0">ผลการค้นหา: งวดวันที่ ${fmtDate(f.from)}${f.from !== f.to ? ' – ' + fmtDate(f.to) : ''} · ${A2.mk.size === D.MARKETS.length ? 'ทุกตลาด' : A2.mk.size + ' ตลาด'}</p>
    <div class="scroll" style="margin-top:8px"><table class="stack"><thead><tr><th>ตลาด</th><th class="right">บิล</th><th class="right">ยอดแทง</th><th class="right">ส่วนลด</th><th class="right">จ่ายจริง</th><th class="right">ถูกรางวัล</th><th class="right">ได้/เสีย</th><th class="right">คงค้าง</th></tr></thead><tbody>
      ${mk.map(x => `<tr><td data-l="ตลาด"><span class="dot" style="background:${grad(x.m)}"></span>${x.m.n}</td><td data-l="บิล" class="right">${x.n}</td>
        <td data-l="ยอดแทง" class="right num">${money(x.gross)}</td><td data-l="ส่วนลด" class="right num ok">${money(x.disc)}</td><td data-l="จ่ายจริง" class="right num">${money(x.net)}</td>
        <td data-l="ถูกรางวัล" class="right num ok">${money(x.win)}</td><td data-l="ได้/เสีย" class="right num ${wlCls(x.wl)}">${wlTxt(x.wl)}</td><td data-l="คงค้าง" class="right num pri">${money(x.pend)}</td></tr>`).join('')
        || '<tr><td colspan="8" class="empty">ไม่พบรายการตามเงื่อนไขที่เลือก</td></tr>'}
      </tbody>${mk.length ? `<tfoot><tr><td data-l="">รวม</td><td data-l="บิล" class="right">${mk.reduce((s, x) => s + x.n, 0)}</td><td data-l="ยอดแทง" class="right num">${money(tot('gross'))}</td>
        <td data-l="ส่วนลด" class="right num ok">${money(tot('disc'))}</td><td data-l="จ่ายจริง" class="right num">${money(tot('net'))}</td><td data-l="ถูกรางวัล" class="right num ok">${money(tot('win'))}</td>
        <td data-l="ได้/เสีย" class="right num ${wlCls(tot('wl'))}">${wlTxt(tot('wl'))}</td><td data-l="คงค้าง" class="right num pri">${money(tot('pend'))}</td></tr></tfoot>` : ''}</table></div>
    <p class="mut small" style="margin:8px 0 0">ได้/เสีย นับเฉพาะบิลที่ออกผลแล้ว · คงค้าง = บิลที่ยังรอผล</p>`;
}
function onSummaryClick(e) {
  const d = sumDraft, b = e.target.closest('button'); if (!b) return;
  if (b.dataset.qr) { [d.from, d.to] = quickRange(b.dataset.qr); return viewReport(); }
  if (b.dataset.mkall) { d.mk = b.dataset.mkall === '1' ? new Set(D.MARKETS.map(m => m.id)) : new Set(); return viewReport(); }
  if (b.dataset.mkexp) { d.open = b.dataset.mkexp === '1' ? new Set(D.GROUPS.map(g => g.id)) : new Set(); return viewReport(); }
  if (b.dataset.mktoggle) { const g = b.dataset.mktoggle; d.open.has(g) ? d.open.delete(g) : d.open.add(g); return viewReport(); }
  if (b.dataset.search) {
    if (!d.mk.size) return toast('เลือกตลาดอย่างน้อย 1 ตลาด', true);
    if (!d.from || !d.to) return toast('เลือกช่วงวันที่ก่อน', true);
    sumApplied = { from: d.from, to: d.to, mk: new Set(d.mk) };
    return viewReport();
  }
}
function onSummaryChange(e) {
  const d = sumDraft, el = e.target;
  if (el.id === 'sFrom') d.from = el.value;
  else if (el.id === 'sTo') d.to = el.value;
  else if (el.dataset.mk) { el.checked ? d.mk.add(el.dataset.mk) : d.mk.delete(el.dataset.mk); }
  else if (el.dataset.mkg) { D.MARKETS.filter(m => m.g === el.dataset.mkg).forEach(m => el.checked ? d.mk.add(m.id) : d.mk.delete(m.id)); }
  else return;
  viewReport();
}
function roundDetail(x) {
  if (!x) return;
  const m = A.market(x.marketId), res = A.resultOf(A.roundById(x.roundId));
  modal(`ได้/เสีย · ${m.n}`, `<p style="margin:0 0 6px">งวด ${perTxt(x.date)}</p>
    ${res ? `<p style="margin:0 0 10px">ผล: 3 ตัวบน <b>${res.top3}</b> · 3 ตัวล่าง <b>${res.bottom3}</b> · 2 ตัวล่าง <b>${res.bottom2}</b></p>` : ''}
    <div class="scroll"><table class="small"><thead><tr><th>บิล</th><th>เวลา</th><th class="right">ยอดแทง</th><th class="right">จ่ายจริง</th><th class="right">ถูกรางวัล</th><th class="right">ได้/เสีย</th></tr></thead><tbody>
    ${x.bills.map(b => `<tr class="rowlink" data-rb="${b.id}" tabindex="0"><td><b>${b.id}</b></td><td class="num">${fmtDT(b.at).slice(-5)}</td><td class="right num">${money(b.gross ?? b.total)}</td>
      <td class="right num">${money(b.total)}</td><td class="right num ok">${money(b.win)}</td><td class="right num ${wlCls(b.win - b.total)}">${wlTxt(+(b.win - b.total).toFixed(2))}</td></tr>`).join('')}
    </tbody><tfoot><tr><td colspan="5">รวมงวดนี้</td><td class="right num ${wlCls(x.wl)}"><b>${wlTxt(x.wl)}</b></td></tr></tfoot></table></div>
    <p class="mut small" style="margin:8px 0 0">คลิกที่บิลเพื่อดูรายละเอียด</p>`);
  $('#dBody').onclick = e => { const r = e.target.closest('[data-rb]'); if (r) billDetail(x.bills.find(b => b.id === r.dataset.rb)); };
}

// ================= ตรวจรางวัล =================
let resDate = null, myNum = '';
const roundOn = (m, ds) => A.roundById(m.id + '_' + ds);
// งวดย้อนหลังที่ออกผลแล้วของตลาด (ไล่ย้อนวันละ 1 วัน)
function history(m, n, maxDays = 90) {
  const out = []; let ds = T.dateStr();
  for (let i = 0; i < maxDays && out.length < n; i++, ds = T.addDays(ds, -1)) {
    const r = roundOn(m, ds), res = A.resultOf(r);
    if (res) out.push({ r, res, date: ds });
  }
  return out;
}
const linkBtn = m => m.link ? `<a class="btn sm pri" href="${m.link}" target="_blank" rel="noopener">ลิงก์ดูผล</a>` : '<span class="mut">-</span>';
const ico = m => `<span class="ico mini" style="background:${grad(m)};color:#fff">${m.ab}</span>`;
function hitOf(res) {
  if (!res || !myNum) return '';
  const h = [];
  if (myNum.length === 3) {
    if (myNum === res.top3) h.push('3 ตัวบน');
    else if ([...myNum].sort().join('') === [...res.top3].sort().join('')) h.push('3 ตัวโต๊ด');
    if ((res.bottom3s || [res.bottom3]).includes(myNum)) h.push('3 ตัวล่าง');
  }
  if (myNum.length === 2) { if (myNum === res.top3.slice(1)) h.push('2 ตัวบน'); if (myNum === res.bottom2) h.push('2 ตัวล่าง'); }
  return h.join(' + ');
}
async function viewResults() {
  const today = T.dateStr();
  if (!resDate) resDate = today;
  const th = A.market('th'), thHist = history(th, 5);
  const r = await A.listResults(resDate);
  const rows = D.GROUPS.map(g => {
    const list = r.data.filter(x => x.market.g === g.id && x.round);
    if (!list.length) return '';
    return `<tr class="grprow"><td colspan="5">${g.title}</td></tr>` + list.map(({ market: m, round, result }) => {
      const hit = hitOf(result);
      return `<tr class="${hit ? 'hitrow' : ''}"><td data-l="ตลาดหวย"><a class="mlink" href="#result-${m.id}">${ico(m)}${m.n}</a>${hit ? ` <span class="badge b-won">ถูก ${hit}</span>` : ''}</td>
        <td data-l="ชื่องวด" class="center hide-sm">${perTxt(round.date)}</td>
        <td data-l="3 ตัวบน" class="center rnum">${result ? result.top3 : `<span class="mut" title="ออกผลประมาณ ${fmtDT(round.resultAt).slice(-5)} น.">-</span>`}</td>
        <td data-l="2 ตัวล่าง" class="center rnum">${result ? result.bottom2 : '<span class="mut">-</span>'}</td>
        <td data-l="ลิงก์ดูผล" class="center">${linkBtn(m)}</td></tr>`;
    }).join('');
  }).join('');
  V.innerHTML = `<section class="panel">
      <div class="reshead">${ico(th)}<h2 style="margin:0"><a href="#result-th" class="mlink">${th.n}</a> <span class="mut" style="font-size:16px;font-weight:400">(ย้อนหลัง 5 งวดล่าสุด)</span></h2>${linkBtn(th)}</div>
      <div class="scroll"><table class="stack restab"><thead><tr><th>ชื่องวด</th><th class="center">รางวัลที่ 1</th><th class="center">2 ตัวล่าง</th><th class="center">3 ตัวล่าง</th></tr></thead><tbody>
      ${thHist.map(x => `<tr><td data-l="ชื่องวด"><b>${perTxt(x.date)}</b></td><td data-l="รางวัลที่ 1" class="center rnum big">${x.res.first6}</td>
        <td data-l="2 ตัวล่าง" class="center rnum">${x.res.bottom2}</td><td data-l="3 ตัวล่าง" class="center rnum">${x.res.bottom3s.join(', ')}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">ยังไม่มีผล</td></tr>'}
      </tbody></table></div></section>
    <section class="panel">
      <div class="datenav"><button class="btn pri" data-dnav="-1" aria-label="วันก่อนหน้า">‹</button>
        <input class="input" type="date" id="resDate" value="${resDate}" max="${today}" style="width:auto">
        <button class="btn pri" data-dnav="1" aria-label="วันถัดไป" ${resDate >= today ? 'disabled' : ''}>›</button>
        <span class="mut">${perTxt(resDate)}</span>
        <span class="grow"></span>
        <label for="myNum" class="mut">ตรวจเลขของฉัน</label><input class="input" id="myNum" inputmode="numeric" maxlength="3" placeholder="2 หรือ 3 หลัก" value="${esc(myNum)}" style="width:140px"></div>
      <div class="scroll" style="margin-top:12px"><table class="restab daytab"><thead><tr><th>ตลาดหวย</th><th class="center hide-sm">ชื่องวด</th><th class="center">3 ตัวบน</th><th class="center">2 ตัวล่าง</th><th class="center">ลิงก์ดูผล</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="5" class="empty">ไม่มีงวดในวันนี้</td></tr>'}</tbody></table></div>
      <p class="mut small" style="margin:8px 0 0">"-" = ยังไม่ออกผล · กดชื่อตลาดเพื่อดูผลย้อนหลัง · ผลในเวอร์ชันนี้เป็นผลจำลอง</p></section>`;
  V.onclick = e => { const b = e.target.closest('[data-dnav]'); if (b) { const n = T.addDays(resDate, +b.dataset.dnav); if (n <= today) { resDate = n; viewResults(); } } };
  V.onchange = e => {
    if (e.target.id === 'resDate' && e.target.value) { resDate = e.target.value > today ? today : e.target.value; viewResults(); }
    if (e.target.id === 'myNum') { myNum = e.target.value.replace(/\D/g, ''); viewResults(); }
  };
}
// ผลย้อนหลังของตลาดเดียว (#result-<id>)
function viewMarketResults(id) {
  const m = A.market(id); if (!m) { location.hash = '#results'; return; }
  const isTH = m.id === 'th', list = history(m, 15);
  V.innerHTML = `<section class="panel">
    <div class="reshead"><a class="btn sm" href="#results">« กลับ</a>${ico(m)}<h2 style="margin:0">${m.n} <span class="mut" style="font-size:16px;font-weight:400">(ย้อนหลัง ${list.length} งวด)</span></h2>${linkBtn(m)}</div>
    <div class="scroll"><table class="stack restab"><thead><tr><th>ชื่องวด</th>${isTH ? '<th class="center">รางวัลที่ 1</th>' : ''}<th class="center">3 ตัวบน</th><th class="center">2 ตัวล่าง</th><th class="center">3 ตัวล่าง</th></tr></thead><tbody>
    ${list.map(x => `<tr><td data-l="ชื่องวด"><b>${perTxt(x.date)}</b></td>${isTH ? `<td data-l="รางวัลที่ 1" class="center rnum big">${x.res.first6}</td>` : ''}
      <td data-l="3 ตัวบน" class="center rnum">${x.res.top3}</td><td data-l="2 ตัวล่าง" class="center rnum">${x.res.bottom2}</td>
      <td data-l="3 ตัวล่าง" class="center rnum">${x.res.bottom3s.join(', ')}</td></tr>`).join('') || '<tr><td colspan="5" class="empty">ยังไม่มีผล</td></tr>'}
    </tbody></table></div>
    <p class="mut small" style="margin:8px 0 0">ผลในเวอร์ชันนี้เป็นผลจำลอง</p></section>`;
}

// ================= คู่มือ =================
function viewManual() {
  V.innerHTML = `<section class="panel"><h2>คู่มือการใช้งาน</h2>
    <h3 style="margin:8px 0">วิธีแทง</h3>
    <ol style="margin:0 0 12px;padding-left:20px">
      <li>เมนู <b>แทงหวย</b> → กดการ์ดตลาดที่ยังเปิดรับ (มีเวลานับถอยหลัง)</li>
      <li>เลือกอัตราจ่าย และรูปแบบการแทง (A / B / มือถือ)</li>
      <li>ใส่เลขและราคา แล้วกดเพิ่มเข้าบิล</li>
      <li>ตรวจรายการในบิล แก้ราคาหรือลบได้ แล้วกด <b>บันทึก</b></li></ol>
    <h3 style="margin:8px 0">ประเภทและอัตราจ่าย (${D.PACKAGES[0].name})</h3>
    <div class="scroll"><table><thead><tr><th>ประเภท</th><th>ถูกเมื่อ</th><th class="right">บาทละ</th><th class="right">ต่ำสุด–สูงสุด</th></tr></thead><tbody>
    ${D.BET_TYPES.map(t => `<tr><td>${t.name}</td><td>${{ '3top': 'ตรงกับ 3 ตัวบนทุกตำแหน่ง', '3tod': 'ตัวเลขชุดเดียวกับ 3 ตัวบน สลับตำแหน่งได้', '3bottom': 'ตรงกับ 3 ตัวล่าง', '2top': 'ตรงกับ 2 ตัวท้ายของ 3 ตัวบน', '2bottom': 'ตรงกับ 2 ตัวล่าง', runTop: 'มีเลขนี้อยู่ใน 3 ตัวบน', runBottom: 'มีเลขนี้อยู่ใน 2 ตัวล่าง' }[t.id]}</td>
      <td class="right">${D.PACKAGES[0].rates[t.id][0]}</td><td class="right num">${t.min}–${t.max.toLocaleString()}</td></tr>`).join('')}
    </tbody></table></div>
    <h3 style="margin:14px 0 8px">ตัวช่วย</h3>
    <ul style="margin:0 0 12px;padding-left:20px">
      <li><b>แทงแบบ A</b>: แทงเร็ว (2 ตัว, 3 ตัว, 6 กลับ, รูด-19 ประตู, 3 ล่าง, วิ่ง), ตาราง 2 ตัว/3 ตัว, ตารางวิ่ง และจับวิน</li>
      <li><b>แทงแบบ B</b>: กดเลือกเลขจากแผง 00–99 หรือ 000–999</li>
      <li><b>แทงแบบมือถือ</b>: แป้นตัวเลขใหญ่ กดครบหลักแล้วเข้าบิลทันที</li>
      <li><b>กลับเลข / 6 กลับ</b>: เพิ่มเลขทุกการสลับตำแหน่ง เช่น 123 → 123, 132, 213, 231, 312, 321</li>
      <li><b>รูด-19 ประตู</b>: ใส่ 1 หลัก ได้เลข 2 ตัวที่มีเลขนั้นทั้งหมด 19 ตัว</li>
      <li><b>จับวิน</b>: ใส่หลายหลัก ระบบจับคู่เป็นเลข 2 หรือ 3 ตัวให้</li>
      <li><b>ส่วนลด</b>: แต่ละแพ็กเกจมีส่วนลดต่างกัน ยอดที่หักจริง = ยอดแทง − ส่วนลด</li>
      <li><b>เลขจ่ายครึ่ง / ปิดรับ</b>: เลขจ่ายครึ่งได้รางวัลครึ่งหนึ่ง เลขปิดรับแทงไม่ได้</li></ul>
    <h3 style="margin:8px 0">ยกเลิกบิล และตรวจผล</h3>
    <p style="margin:0 0 12px">ยกเลิกบิลได้ในเมนู <b>รายการแทง</b> ก่อนเวลาปิดรับ ระบบจะคืนเครดิตทันที เมื่อผลออก ระบบจะตรวจบิลและเพิ่มเครดิตรางวัลให้เอง ดูความเคลื่อนไหวทั้งหมดได้ที่ <b>บัญชีการเงิน</b></p>
    <h3 style="margin:8px 0">ความปลอดภัย</h3>
    <p style="margin:0 0 12px">ต้องเข้าสู่ระบบทุกครั้งที่เปิดหรือรีเฟรชหน้า และระบบจะออกจากระบบเองเมื่อไม่ได้ใช้งาน ${IDLE_MIN} นาที</p>
    <div style="border-top:1px dashed var(--line);padding-top:12px;margin-top:12px">
      <p class="mut" style="margin:0 0 8px">สำหรับนักพัฒนา: ข้อมูลทั้งหมดในเวอร์ชันนี้เป็นข้อมูลจำลองที่เก็บในเบราว์เซอร์</p>
      <button class="btn danger" id="resetDemo">ล้างข้อมูลจำลอง</button></div>
  </section>`;
  $('#resetDemo').onclick = () => modal('ล้างข้อมูลจำลอง', '<p>บิล ประวัติ และเครดิตจะกลับเป็นค่าเริ่มต้น (5,000) และต้องเข้าสู่ระบบใหม่</p>',
    [{ label: 'ยกเลิก' }, { label: 'ล้างข้อมูล', cls: 'danger', fn: () => { A.resetDemo(); logout('ล้างข้อมูลแล้ว กรุณาเข้าสู่ระบบใหม่'); } }]);
}

// ---------- นาฬิกา / นับถอยหลัง / ออกจากระบบอัตโนมัติ ----------
['pointerdown', 'touchstart', 'keydown'].forEach(ev => document.addEventListener(ev, () => lastActive = Date.now(), { passive: true }));
let ticks = 0;
function tick() {
  const d = T.bkk();
  $('#clock').textContent = `🕒 ${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MON[d.getUTCMonth()]} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
  if (!A.isLoggedIn()) return;
  if (Date.now() - lastActive > IDLE_MIN * 60e3) { logout(`ไม่ได้ใช้งานเกิน ${IDLE_MIN} นาที กรุณาเข้าสู่ระบบใหม่`); return; }
  let expired = false;
  $$('[data-close]').forEach(el => {
    const left = Math.floor((+el.dataset.close - Date.now()) / 1000);
    if (left <= 0) { expired = true; el.removeAttribute('data-close'); el.textContent = '00:00:00'; } else el.textContent = hms(left);
  });
  if (expired) {
    if (current.startsWith('bet-')) { const a = $('#betArea'); if (a) a.classList.add('off'); toast('ตลาดปิดรับแทงแล้ว', true); setTimeout(route, 1500); }
    else route();
  }
  if (++ticks % 15 === 0) refreshMe();
}
window.UI = { toast, modal, money, esc, fmtDate, fmtDT, hms, grad, pad, DAYS, STATUS, refreshMe, billDetail, me: () => me };
tick(); setInterval(tick, 1000);
$('#lu').focus();
}
