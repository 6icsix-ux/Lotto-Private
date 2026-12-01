// ===== หน้าแทงหวย: เลือกตลาดแล้ว (bet.html#<ตลาด>) =====
// แทงแบบ A: แทงเร็ว / ตาราง 2-3 ตัว / ตารางวิ่ง / จับวิน
// แทงแบบ B: แผงเลข   ·   แทงแบบมือถือ: แป้นตัวเลข
{
const D = window.LOTTO_DATA, A = window.API;
const $ = (s, r = document) => r.querySelector(s);
const U = () => window.UI;
const BT = id => A.betType(id);
const onlyDigits = v => String(v || '').replace(/\D/g, '');
function perms(s) {
  const out = new Set();
  const go = (p, rest) => { if (!rest) { out.add(p); return; } for (let i = 0; i < rest.length; i++) go(p + rest[i], rest.slice(0, i) + rest.slice(i + 1)); };
  go('', s); return [...out];
}
const range = (n, w) => Array.from({ length: n }, (_, i) => String(i).padStart(w, '0'));

// ---------- state ----------
let S = null;
const emptyGrid = () => ({ n: '', a: '', b: '', c: '' });
const emptyRun = () => ({ n: '', a: '', b: '' });
function fresh(marketId, roundId, prev) {
  return {
    marketId, roundId, style: prev ? prev.style : 'A', tab: prev ? prev.tab : 'fast', pkg: prev ? prev.pkg : D.PACKAGES[0].id,
    cart: [], note: '', hideRisk: prev ? prev.hideRisk : false, risk: null,
    fast: { mode: '2', chips: [], prices: [], junk: [] },
    grid: [emptyGrid()], run: [emptyRun()],
    win: { mode: '2', digits: [], rev: false, dbl: false, prices: [] },
    panel: { g: '2', types: ['2top', '2bottom'], h: '0', sel: new Set(), price: '' },
    mob: { types: ['2top', '2bottom'], digits: '', rev: false, price: 10 }
  };
}

// ---------- ราคา / ความเสี่ยง ----------
const isClosed = (t, n) => S.risk[t].closed.includes(n);
const isHalf = (t, n) => S.risk[t].half.includes(n);
function priceOf(it) {
  const [rate, disc] = A.pkg(S.pkg, S.marketId).rates[it.type];
  return { rate: isHalf(it.type, it.number) ? rate / 2 : rate, disc: (Number(it.amount) || 0) * disc / 100 };
}
function gridItems() {
  const o = [];
  S.grid.forEach(r => {
    if (!/^\d{2,3}$/.test(r.n)) return;
    const L = r.n.length;
    if (+r.a > 0) o.push({ type: L === 2 ? '2top' : '3top', number: r.n, amount: +r.a, src: 'grid' });
    if (L === 2 && +r.b > 0) o.push({ type: '2bottom', number: r.n, amount: +r.b, src: 'grid' });
    if (L === 3 && +r.c > 0) o.push({ type: '3tod', number: r.n, amount: +r.c, src: 'grid' });
  });
  S.run.forEach(r => {
    if (!/^\d$/.test(r.n)) return;
    if (+r.a > 0) o.push({ type: 'runTop', number: r.n, amount: +r.a, src: 'run' });
    if (+r.b > 0) o.push({ type: 'runBottom', number: r.n, amount: +r.b, src: 'run' });
  });
  return o;
}
// ตะกร้า = รายการ "ชุด" ที่กดเพิ่มบิลแต่ละครั้ง
// group: { label, cols: [{ type, amount }], nums: [] }
const SHORT = { '3top': 'บน', '3bottom': 'ล่าง', '3tod': 'โต๊ด', '2top': 'บน', '2bottom': 'ล่าง', runTop: 'วิ่งบน', runBottom: 'วิ่งล่าง' };
const groupItems = g => g.nums.flatMap(n => g.cols.filter(c => +c.amount > 0).map(c => ({ type: c.type, number: n, amount: +c.amount })));
const cartItems = () => S.cart.flatMap(groupItems);
const allItems = () => [...cartItems(), ...gridItems()];

// เพิ่มชุดเข้าบิล: ตัดเลขปิดรับออก, ตัดเลขซ้ำในชุด
function addGroup(label, cols, nums, merge, meta) {
  const live = cols.filter(c => +c.amount > 0);
  const uniq = [...new Set(nums)];
  const ok = uniq.filter(n => !live.some(c => isClosed(c.type, n)));
  const skipped = uniq.length - ok.length;
  if (ok.length) {
    const last = S.cart[S.cart.length - 1];
    const same = merge && last && last.label === label && JSON.stringify(last.cols) === JSON.stringify(cols);
    if (same) ok.forEach(n => { if (!last.nums.includes(n)) last.nums.push(n); });
    else S.cart.push({ label, cols: cols.map(c => ({ type: c.type, amount: +c.amount || 0 })), nums: ok, meta: meta || {} });
  }
  renderCart();
  const msg = [ok.length && `เพิ่ม ${ok.length} เลข`, skipped && `ข้าม ${skipped} เลขปิดรับ`].filter(Boolean).join(' · ');
  U().toast(msg || 'ไม่มีเลขที่เพิ่มได้', !ok.length);
  return ok.length;
}

// ================= render หลัก =================
function render(id) {
  const m = A.market(id);
  if (!m) { location.href = 'home.html'; return; }
  const st = A.marketState(m);
  if (!S || S.marketId !== id || (st.round && S.roundId !== st.round.id)) S = fresh(id, st.round && st.round.id, S);
  S.risk = A.riskNumbers(st.round);
  const V = $('#view'), u = U();
  const d = st.round ? A.time.bkk(A.time.epoch(st.round.date, '12:00')) : null;
  const per = d ? `วัน${u.DAYS[d.getUTCDay()]} ${u.pad(d.getUTCDate())}/${u.pad(d.getUTCMonth() + 1)}/${String(d.getUTCFullYear() + 543).slice(2)}` : '';
  const head = `<div class="bethead" style="background:${u.grad(m)}">
      ${u.flag(m)}
      <div class="grow"><h1>${m.n}</h1><div>${per ? 'งวด ' + per + ' · ' : ''}ปิดรับ ${m.next ? 'หลังเที่ยงคืน ' : ''}${m.close} น.</div></div>
      ${st.code === 'open' ? `<div class="clock"><small>เหลือเวลาอีก</small><b data-close="${st.round.closeAt}">${u.hms(st.left)}</b></div>` : ''}
    </div>`;
  if (st.code !== 'open') {
    V.innerHTML = `<div class="betbar"><a class="btn gold" href="home.html">« กลับหน้าแรก</a></div>${head}
      <div class="panel"><h2>${st.label}</h2><p class="mut">${st.sub || 'ตลาดนี้ไม่รับแทงในขณะนี้'}</p></div>`;
    return;
  }
  V.innerHTML = `<div id="betRoot">
    <div class="betbar">
      <a class="btn gold" href="home.html">« กลับหน้าแรก</a>
      <div class="seg">${[['A', 'แทงแบบ A'], ['B', 'แทงแบบ B'], ['M', 'แทงแบบมือถือ']].map(([v, t]) =>
        `<button data-act="style" data-v="${v}" class="${S.style === v ? 'on' : ''}">${t}</button>`).join('')}</div>
    </div>
    ${head}
    <div class="betgrid overlay" id="betArea">
      <div>
        <section class="panel">
          <div class="inrow"><label for="pkg">อัตราจ่าย</label>
            <select class="input" id="pkg" style="width:auto">${D.PACKAGES.map(p => `<option value="${p.id}" ${p.id === S.pkg ? 'selected' : ''}>${p.name}</option>`).join('')}</select></div>
          <div id="betMain" style="margin-top:12px"></div>
        </section>
        <section class="panel" id="cartBox"></section>
      </div>
      <div id="betSide"></div>
    </div></div>`;
  paintMain(); renderCart(); renderSide();
  const root = $('#betRoot');
  root.addEventListener('click', onClick);
  root.addEventListener('input', onInput);
  root.addEventListener('change', onChange);
  root.addEventListener('keydown', onFieldKey);
  root.addEventListener('paste', onPaste);
  // กด Tab มาถึงปุ่ม "เพิ่มบิล" / "จับเลขวิน" = กดปุ่มให้อัตโนมัติ
  root.addEventListener('focusin', e => {
    const b = e.target.closest && e.target.closest('[data-act=fastAdd],[data-act=winAdd]');
    if (!b || !tabbed) return;
    tabbed = false;
    b.click();
    if (document.activeElement === b) { const n = $('#fastNum') || $('#winNum'); if (n) n.focus(); }
  });
}
let tabbed = false;
document.addEventListener('keydown', e => { tabbed = e.key === 'Tab' && !e.shiftKey; }, true);
document.addEventListener('pointerdown', () => { tabbed = false; }, true);

function paintMain() {
  const el = $('#betMain'); if (!el) return;
  if (S.style === 'A') {
    const tabs = [['fast', 'แทงเร็ว'], ['grid', '2 ตัว / 3 ตัว'], ['run', 'วิ่ง'], ['win', 'จับวิน']];
    el.innerHTML = `<div class="seg sub">${tabs.map(([v, t]) => `<button data-act="tab" data-v="${v}" class="${S.tab === v ? 'on' : ''}">${t}</button>`).join('')}</div>
      <div style="margin-top:14px">${({ fast: viewFast, grid: viewGrid, run: viewRun, win: viewWin })[S.tab]()}</div>`;
    if (S.tab === 'fast') $('#fastNum').focus();
    if (S.tab === 'win') $('#winNum').focus();
  } else if (S.style === 'B') el.innerHTML = viewPanel();
  else { el.innerHTML = viewMobile(); paintMobDigits(); }
}

// ================= A1: แทงเร็ว =================
const FAST = {
  '2':   { label: '2 ตัว', len: 2, prices: [['2top', 'บน'], ['2bottom', 'ล่าง']], dbl: 2 },
  '3':   { label: '3 ตัว', len: 3, prices: [['3top', 'บน'], ['3tod', 'โต๊ด']], dbl: 3 },
  '6':   { label: '6 กลับ', len: 3, prices: [['3top', 'บน'], ['3tod', 'โต๊ด']], expand: 'perm' },
  '19':  { label: 'รูด-19 ประตู', len: 1, prices: [['2top', 'บน'], ['2bottom', 'ล่าง']], expand: '19' },
  'run': { label: 'วิ่ง', len: 1, prices: [['runTop', 'บน'], ['runBottom', 'ล่าง']] }
};
function expandFast(cfg, n) {
  if (cfg.expand === 'perm') return perms(n);
  if (cfg.expand === '19') { const s = new Set(); for (let i = 0; i < 10; i++) { s.add(n + i); s.add(i + n); } return [...s].sort(); }
  return [n];
}
function viewFast() {
  const f = S.fast, cfg = FAST[f.mode];
  return `<div class="howto"><div><b>เพิ่มตัวเลข</b><ol><li>เลือกประเภท</li><li>ใส่เลข</li><li>ใส่ราคา</li><li>กดปุ่ม "เพิ่มบิล"</li></ol></div>
      <div><b>ลบตัวเลข</b><ol><li>กดที่ตัวเลข</li><li>เลขที่ขีดฆ่าจะไม่เข้าบิล</li><li>กดอีกครั้งเพื่อยกเลิก</li></ol></div></div>
    <div class="pills">${Object.entries(FAST).map(([k, c]) => `<button data-act="fastMode" data-v="${k}" class="${k === f.mode ? 'on' : ''}">${c.label}</button>`).join('')}</div>
    ${cfg.dbl ? `<button class="btn sm pri" data-act="fastDbl" style="margin-top:10px">+ ใส่เลข${cfg.dbl === 2 ? 'เบิ้ล' : 'ตอง'}</button>` : ''}
    ${cfg.expand === '19' ? '<p class="mut small">ใส่เลข 1 หลัก ระบบจะเพิ่มเลข 2 ตัวที่มีเลขนั้น 19 ตัว</p>' : cfg.expand === 'perm' ? '<p class="mut small">ใส่เลข 3 หลัก ระบบจะเพิ่มทุกการสลับ (สูงสุด 6 เลข)</p>' : ''}
    <div class="chips nchips" id="fastChips">${chipsHtml()}</div>
    <div class="inrow entry" style="margin-top:10px">
      <label for="fastNum">ใส่เลข</label>
      <input class="input w80" id="fastNum" inputmode="numeric" maxlength="${cfg.len}" autocomplete="off">
      ${cfg.len > 1 && !cfg.expand ? '<button class="btn sm" data-act="fastRev" tabindex="-1" title="กด Space ในช่องใส่เลขได้">⟳ กลับเลข <small class="mut">(Space)</small></button>' : ''}
      <span class="sep"></span><b>ใส่ราคา</b>
      ${cfg.prices.map(([t, l], i) => `<label for="fp${i}">${l}</label><input class="input w80" id="fp${i}" data-fprice="${i}" inputmode="decimal" value="${f.prices[i] || ''}" title="${BT(t).name}">`).join('')}
      <button class="btn gold" data-act="fastAdd" title="กด Tab มาถึงปุ่มนี้ หรือ Enter ในช่องราคา">+ เพิ่มบิล</button>
    </div>`;
}
function chipsHtml() {
  const f = S.fast, junk = f.junk || [];
  if (!f.chips.length && !junk.length) return '<span class="mut small">ยังไม่มีเลข</span>';
  return f.chips.map((c, i) => `<button class="nchip ${c.off ? 'off' : ''}" data-act="chip" data-i="${i}">${c.n}</button>`).join('') +
    junk.map((t, i) => `<button class="nchip junk" data-act="junk" data-i="${i}" title="ไม่ใช่เลขของประเภทนี้ ไม่เข้าบิล · กดเพื่อลบ">${U().esc(t)}</button>`).join('') +
    `<button class="btn sm" data-act="chipClear">ล้างเลข</button>`;
}
// วางข้อความหลายบรรทัดในช่องใส่เลข: แยกทีละคำ · เลขที่ตรงกับประเภท → เพิ่มเป็นเลข · ข้อความอื่น → แท็กสีชมพู (ไม่เข้าบิล)
function pasteNumbers(text) {
  const cfg = FAST[S.fast.mode], nums = [], junk = [];
  for (const raw of text.split(/[\s,;]+/)) {
    const t = raw.trim(); if (!t) continue;
    if (/^\d+$/.test(t) && t.length === cfg.len) nums.push(...expandFast(cfg, t));
    else junk.push(t.slice(0, 20));
  }
  const before = S.fast.chips.length;
  S.fast.junk ||= [];
  const seen = new Set(S.fast.junk);
  junk.forEach(t => { if (!seen.has(t)) { S.fast.junk.push(t); seen.add(t); } });
  addChips(nums);
  const added = S.fast.chips.length - before;
  U().toast(`เพิ่ม ${added} เลข` + (junk.length ? ` · ไม่ใช่เลข ${cfg.label} ${junk.length} รายการ (สีชมพู ไม่เข้าบิล)` : ''), !added);
}
function onPaste(e) {
  if (e.target.id !== 'fastNum') return;
  const text = (e.clipboardData || window.clipboardData)?.getData('text') || '';
  // วางเลขเดียวตามความยาวปกติ → ให้ช่องกรอกจัดการเอง
  if (/^\d+$/.test(text.trim()) && text.trim().length <= FAST[S.fast.mode].len) return;
  e.preventDefault();
  pasteNumbers(text);
  e.target.value = '';
}
function addChips(nums) {
  const have = new Set(S.fast.chips.map(c => c.n));
  nums.forEach(n => { if (!have.has(n)) { S.fast.chips.push({ n, off: false }); have.add(n); } });
  $('#fastChips').innerHTML = chipsHtml();
}

// ================= A2: ตาราง 2 ตัว / 3 ตัว =================
function viewGrid() {
  return `<div class="scroll"><table class="gtab"><thead>
      <tr><th>หมายเลข</th><th>ตัวบน</th><th>ตัวล่าง <small class="mut">(2 ตัว)</small></th><th>ตัวโต๊ด <small class="mut">(3 ตัว)</small></th><th></th></tr>
      <tr class="gsub"><td><button class="btn sm" data-act="gridRev">กลับเลข</button></td>
        ${['a', 'b', 'c'].map(c => `<td><button class="btn sm" data-act="gridCopy" data-col="${c}">คัดลอกยอด</button></td>`).join('')}<td></td></tr>
    </thead><tbody id="gridBody">${S.grid.map(gridRow).join('')}</tbody></table></div>
    <p class="mut small">ใส่เลข 2 หรือ 3 หลัก ช่องตัวล่างใช้ได้กับเลข 2 หลัก ช่องโต๊ดใช้ได้กับเลข 3 หลัก · "คัดลอกยอด" ใช้ยอดของแถวแรกกับทุกแถว</p>`;
}
function gridRow(r, i) {
  return `<tr><td><input class="input" data-g="n" data-i="${i}" inputmode="numeric" maxlength="3" value="${r.n}" aria-label="หมายเลข"></td>
    ${['a', 'b', 'c'].map(c => `<td><div class="baht"><input class="input" data-g="${c}" data-i="${i}" inputmode="decimal" value="${r[c]}" ${(c === 'c' && r.n.length !== 3) || (c === 'b' && r.n.length === 3) ? 'disabled' : ''}><span>บาท</span></div></td>`).join('')}
    <td>${r.n ? `<button class="btn sm" data-act="gridDel" data-i="${i}" aria-label="ลบ">✕</button>` : ''}</td></tr>`;
}
function ensureTail(list, mk) { if (!list.length || list[list.length - 1].n) list.push(mk()); }

// ================= A3: ตารางวิ่ง =================
function viewRun() {
  return `<div class="scroll"><table class="gtab"><thead>
      <tr><th>หมายเลข</th><th>วิ่งบน</th><th>วิ่งล่าง</th><th></th></tr>
      <tr class="gsub"><td></td>${['a', 'b'].map(c => `<td><button class="btn sm" data-act="runCopy" data-col="${c}">คัดลอกยอด</button></td>`).join('')}<td></td></tr>
    </thead><tbody id="runBody">${S.run.map(runRow).join('')}</tbody></table></div>
    <p class="mut small">ใส่เลข 1 หลัก · วิ่งบนถูกเมื่อมีเลขนั้นใน 3 ตัวบน · วิ่งล่างถูกเมื่อมีใน 2 ตัวล่าง</p>`;
}
function runRow(r, i) {
  return `<tr><td><input class="input" data-r="n" data-i="${i}" inputmode="numeric" maxlength="1" value="${r.n}" aria-label="หมายเลข"></td>
    ${['a', 'b'].map(c => `<td><div class="baht"><input class="input" data-r="${c}" data-i="${i}" inputmode="decimal" value="${r[c]}"><span>บาท</span></div></td>`).join('')}
    <td>${r.n ? `<button class="btn sm" data-act="runDel" data-i="${i}" aria-label="ลบ">✕</button>` : ''}</td></tr>`;
}

// ================= A4: จับวิน =================
function winNumbers() {
  const w = S.win, d = [...new Set(w.digits)], k = w.mode === '2' ? 2 : 3, out = new Set();
  const put = s => (w.rev ? perms(s) : [s]).forEach(x => out.add(x));
  const combo = (start, acc) => { if (acc.length === k) return put(acc.join('')); for (let i = start; i < d.length; i++) combo(i + 1, [...acc, d[i]]); };
  combo(0, []);
  if (w.dbl) for (const x of d) {
    if (k === 2) out.add(x + x);
    else { out.add(x + x + x); for (const y of d) if (y !== x) put(x + x + y); }
  }
  return [...out].sort();
}
function viewWin() {
  const w = S.win, nums = winNumbers(), lab = w.mode === '2' ? [['2top', 'บน'], ['2bottom', 'ล่าง']] : [['3top', 'บน'], ['3tod', 'โต๊ด']];
  return `<div class="howto"><div><b>เพิ่มตัวเลข</b><ol><li>เลือกประเภท</li><li>ใส่เลขทีละหลัก (ลำดับมีผลกับการจับเลข)</li><li>ใส่ราคา</li><li>กดปุ่ม "จับเลขวิน"</li></ol></div>
      <div><b>ลบตัวเลข</b><ol><li>กดที่ตัวเลข แล้วเลขจะหายไป</li></ol></div></div>
    <div class="pills">${[['2', '2 ตัว'], ['3', '3 ตัว']].map(([v, t]) => `<button data-act="winMode" data-v="${v}" class="${v === w.mode ? 'on' : ''}">${t}</button>`).join('')}</div>
    <div class="opts" style="justify-content:flex-start">
      <label class="check"><input type="checkbox" id="winRev" ${w.rev ? 'checked' : ''}> กลับเลข</label>
      <label class="check"><input type="checkbox" id="winDbl" ${w.dbl ? 'checked' : ''}> ใส่เลขเบิ้ล/ตอง</label></div>
    <div class="chips nchips">${w.digits.length ? w.digits.map((x, i) => `<button class="nchip" data-act="winDel" data-i="${i}">${x}</button>`).join('') : '<span class="mut small">ยังไม่มีเลข</span>'}</div>
    <div class="inrow entry" style="margin-top:10px"><label for="winNum">ใส่เลข</label>
      <input class="input w80" id="winNum" inputmode="numeric" maxlength="1" autocomplete="off">
      <span class="sep"></span><b>ใส่ราคา</b>
      ${lab.map(([t, l], i) => `<label for="wp${i}">${l}</label><input class="input w80" id="wp${i}" data-wprice="${i}" inputmode="decimal" value="${w.prices[i] || ''}">`).join('')}
      <button class="btn gold" data-act="winAdd">จับเลขวิน</button></div>
    <p class="mut small" style="margin-top:10px">${nums.length ? `จะได้ ${nums.length} เลข: ${nums.slice(0, 60).join(', ')}${nums.length > 60 ? ' …' : ''}` : 'ใส่อย่างน้อย ' + (w.mode === '2' ? 2 : 3) + ' หลักเพื่อจับเลข'}</p>`;
}

// ================= B: แผงเลข =================
function viewPanel() {
  const p = S.panel, d = +p.g;
  const types = D.BET_TYPES.filter(t => t.digits === d);
  const nums = d === 2 ? range(100, 2) : range(100, 2).map(x => p.h + x);
  return `<p class="mut small" style="margin-top:0">กดเลือกเลขจากแผง เลือกได้หลายเลข แล้วใส่ราคาและกด "เพิ่มลงบิล"</p>
    <div class="pills">${[['2', '2 ตัว'], ['3', '3 ตัว']].map(([v, t]) => `<button data-act="pGroup" data-v="${v}" class="${v === p.g ? 'on' : ''}">${t}</button>`).join('')}</div>
    <div class="pills" style="margin-top:8px">${types.map(t => `<button data-act="pType" data-v="${t.id}" class="${p.types.includes(t.id) ? 'on' : ''}">${t.name}</button>`).join('')}</div>
    ${d === 3 ? `<div class="pills" style="margin-top:8px">${range(10, 1).map(h => `<button data-act="pHundred" data-v="${h}" class="${h === p.h ? 'on' : ''}">${h}xx</button>`).join('')}</div>` : ''}
    <div class="cells">${nums.map(n => {
      const closed = p.types.length && p.types.every(t => isClosed(t, n));
      const half = p.types.some(t => isHalf(t, n));
      return `<button class="cell ${p.sel.has(n) ? 'on' : ''} ${half ? 'half' : ''}" data-act="cell" data-n="${n}" ${closed ? 'disabled title="ปิดรับ"' : ''}>${n}</button>`;
    }).join('')}</div>
    <div class="legend small mut"><span class="cell sw on"></span>เลือกแล้ว <span class="cell sw half"></span>จ่ายครึ่ง <span class="cell sw" style="opacity:.35"></span>ปิดรับ</div>
    <div class="inrow" style="margin-top:10px">
      <span>เลือก <b id="pCount">${p.sel.size}</b> เลข</span>
      ${d === 2 ? '<button class="btn sm" data-act="pDouble">+ เลขเบิ้ล</button>' : ''}
      <button class="btn sm" data-act="pClear">ล้างที่เลือก</button>
      <label for="pPrice">ราคา</label><input class="input w80" id="pPrice" inputmode="decimal" value="${p.price}">
      <button class="btn gold" data-act="pAdd">+ เพิ่มลงบิล</button></div>`;
}

// ================= M: แป้นตัวเลข =================
const mobNeed = () => S.mob.types.length ? BT(S.mob.types[0]).digits : 0;
function viewMobile() {
  const m = S.mob, [P] = [A.pkg(S.pkg, S.marketId)];
  return `<div class="types">${D.BET_TYPES.map(t => `<button class="type ${m.types.includes(t.id) ? 'on' : ''}" data-act="mType" data-v="${t.id}">${t.name}<small>บาทละ ${P.rates[t.id][0]}</small></button>`).join('')}</div>
    <p class="mut small">เลือกพร้อมกันได้หลายประเภท ถ้าจำนวนหลักเท่ากัน</p>
    <div class="digits" id="mobDigits"></div>
    <div class="keypad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-act="key" data-k="${n}">${n}</button>`).join('')}
      <button class="fn" data-act="key" data-k="clr">ล้าง</button><button data-act="key" data-k="0">0</button><button class="fn" data-act="key" data-k="del">⌫ ลบ</button></div>
    <div class="opts"><label class="check"><input type="checkbox" id="mobRev" ${m.rev ? 'checked' : ''}> กลับเลข</label></div>
    <div class="inrow" style="justify-content:center"><label for="mobPrice">ราคาต่อเลข</label>
      <input class="input w80" id="mobPrice" inputmode="decimal" value="${m.price}">
      ${[5, 10, 20, 50, 100].map(p => `<button class="btn sm" data-act="mPrice" data-v="${p}">${p}</button>`).join('')}</div>`;
}
function paintMobDigits() {
  const n = mobNeed(), el = $('#mobDigits'); if (!el) return;
  el.innerHTML = n ? Array.from({ length: n }, (_, i) => `<div class="digit ${i === S.mob.digits.length ? 'cur' : ''}">${S.mob.digits[i] || ''}</div>`).join('') : '<p class="mut">เลือกประเภทก่อน</p>';
}
function mobKey(k) {
  const m = S.mob, n = mobNeed();
  if (!n) { U().toast('เลือกประเภทการแทงก่อน', true); return; }
  if (k === 'del') m.digits = m.digits.slice(0, -1);
  else if (k === 'clr') m.digits = '';
  else if (m.digits.length < n) {
    m.digits += k;
    if (m.digits.length === n) {
      const d = m.digits; m.digits = '';
      if (!(m.price > 0)) U().toast('ใส่ราคาต่อเลขก่อน', true);
      else addGroup('มือถือ', m.types.map(t => ({ type: t, amount: m.price })), m.rev ? perms(d) : [d], true);
    }
  }
  paintMobDigits();
}

// ================= รายการในบิล / สรุป =================
const ICON_EDIT = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
const ICON_DEL = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>';
function numSpan(n, types) {
  const half = types.some(t => isHalf(t, n)), bad = types.some(t => isClosed(t, n));
  return `<span class="${bad ? 'bad' : half ? 'halfn' : ''}" ${half ? 'title="จ่ายครึ่ง"' : ''}>${n}</span>`;
}
function renderCart() {
  const box = $('#cartBox'); if (!box) return;
  const u = U(), items = allItems();
  const rows = S.cart.map((g, i) => {
    const live = g.cols.filter(c => c.amount > 0).map(c => c.type);
    return `<tr><td class="glabel"><div class="gl1">${g.label}</div><div class="gl2">${g.cols.map(c => SHORT[c.type]).join(' x ')}</div><div class="gl1">${g.cols.map(c => +c.amount).join(' x ')}</div></td>
      <td class="gnums">${g.nums.map(n => numSpan(n, live)).join(' ')}</td>
      <td class="gact"><button class="ibtn" data-act="gEdit" data-i="${i}" aria-label="แก้ไข" title="แก้ไข">${ICON_EDIT}</button></td>
      <td class="gact"><button class="ibtn del" data-act="gDel" data-i="${i}" aria-label="ลบ" title="ลบ">${ICON_DEL}</button></td></tr>`;
  });
  // แถวสรุปจากตาราง 2/3 ตัว และตารางวิ่ง (แก้ไขที่ตาราง)
  const tableRow = (src, label, cols) => {
    const list = (src === 'grid' ? S.grid : S.run).filter(r => r.n && cols.some(c => +r[c.k] > 0) && (src === 'grid' ? /^\d{2,3}$/.test(r.n) : /^\d$/.test(r.n)));
    if (!list.length) return '';
    return `<tr><td class="glabel"><div class="gl1">${label}</div><div class="gl2">${cols.map(c => c.l).join(' x ')}</div><div class="small mut">จากตาราง</div></td>
      <td class="gnums">${list.map(r => `<span>${r.n}</span><small class="mut">(${cols.map(c => +r[c.k] || 0).join('x')})</small>`).join(' ')}</td>
      <td class="gact"><button class="ibtn" data-act="tEdit" data-v="${src}" aria-label="แก้ไขในตาราง" title="แก้ไขในตาราง">${ICON_EDIT}</button></td>
      <td class="gact"><button class="ibtn del" data-act="tDel" data-v="${src}" aria-label="ล้างตารางนี้" title="ล้างตารางนี้">${ICON_DEL}</button></td></tr>`;
  };
  rows.push(tableRow('grid', 'ตาราง 2/3 ตัว', [{ k: 'a', l: 'บน' }, { k: 'b', l: 'ล่าง' }, { k: 'c', l: 'โต๊ด' }]));
  rows.push(tableRow('run', 'ตารางวิ่ง', [{ k: 'a', l: 'วิ่งบน' }, { k: 'b', l: 'วิ่งล่าง' }]));
  const body = rows.join('');
  box.innerHTML = `<h2>รายการในบิล <span class="mut" style="font-size:16px">(${items.length} รายการ)</span></h2>
    <div class="scroll"><table class="gtable"><tbody>${body || '<tr><td colspan="4" class="empty">ยังไม่มีรายการ</td></tr>'}</tbody></table></div>
    <p class="small mut" style="margin:6px 0 0"><span class="halfn">เลขสีส้ม</span> = จ่ายครึ่ง · <span class="bad">เลขสีแดง</span> = ปิดรับ</p>
    <div class="notesum">
      <div class="field" style="margin:0"><label for="betNote">บันทึกช่วยจำ</label><input class="input" id="betNote" maxlength="50" value="${u.esc(S.note)}"></div>
    </div>
    <div class="sumgrid">
      <div><small class="mut">ยอดรวม (บาท)</small><b class="num" id="sGross">0.00</b></div>
      <div><small class="mut">ส่วนลด</small><b class="num ok" id="sDisc">0.00</b></div>
      <div><small class="mut">ยอดจ่ายจริง</small><b class="num" id="sNet">0.00</b></div>
      <div><small class="mut">เครดิตคงเหลือ</small><b class="num" id="balNow">${u.money(u.me().balance)}</b></div>
    </div>
    <div class="actions" style="justify-content:center"><button class="btn danger" data-act="clearAll">ล้างตาราง</button><button class="btn gold" data-act="save">บันทึก</button></div>`;
  updateSummary();
}
// แก้ไข: นำชุดกลับขึ้นไปที่ช่องกรอกด้านบน (เหมือนก่อนกดเพิ่มบิล) แล้วเอาออกจากบิล
function editGroup(i) {
  const g = S.cart[i], u = U();
  const amt = t => { const c = g.cols.find(x => x.type === t); return c && c.amount ? String(c.amount) : ''; };
  const live = g.cols.filter(c => c.amount > 0).map(c => c.type);
  // หาโหมดแทงเร็วที่รองรับประเภทของชุดนี้
  let mode = g.meta && g.meta.mode;
  if (!mode) mode = Object.keys(FAST).find(k => !FAST[k].expand && live.every(t => FAST[k].prices.some(p => p[0] === t)));
  if (mode) {
    S.style = 'A'; S.tab = 'fast'; S.fast.mode = mode;
    S.fast.chips = g.nums.map(n => ({ n, off: false }));
    S.fast.prices = FAST[mode].prices.map(p => amt(p[0]));
  } else {
    // ประเภทผสมที่แทงเร็วไม่มี (เช่น 3 บน + 3 โต๊ด แบบแยกยอด) → กลับไปที่แผงเลข
    const d = BT(g.cols[0].type).digits;
    S.style = 'B';
    Object.assign(S.panel, { g: String(d), types: live, h: g.nums[0] ? g.nums[0][0] : '0', sel: new Set(g.nums), price: String(g.cols.find(c => c.amount > 0).amount) });
  }
  S.cart.splice(i, 1);
  document.querySelectorAll('[data-act=style]').forEach(x => x.classList.toggle('on', x.dataset.v === S.style));
  paintMain(); renderCart();
  $('#betMain').scrollIntoView({ behavior: 'smooth', block: 'start' });
  u.toast('นำรายการกลับมาแก้ไขแล้ว แก้เสร็จกด "เพิ่มบิล" อีกครั้ง');
}
function updateSummary() {
  const items = allItems(), u = U();
  let gross = 0, disc = 0;
  items.forEach(it => { gross += Number(it.amount) || 0; disc += priceOf(it).disc; });
  const net = gross - disc; // หักเครดิต = ยอดแทง − ส่วนลด
  if (!$('#sGross')) return;
  $('#sGross').textContent = u.money(gross); $('#sDisc').textContent = u.money(disc); $('#sNet').textContent = u.money(net);
  $('#sNet').classList.toggle('bad', net > u.me().balance);
}

// ================= คอลัมน์ขวา =================
function renderSide() {
  const el = $('#betSide'); if (!el) return;
  const P = A.pkg(S.pkg, S.marketId), u = U();
  const riskRows = D.BET_TYPES.filter(t => t.digits > 1).map(t =>
    `<tr><td><b>${t.name}</b></td><td class="warn">${S.risk[t.id].half.join(', ') || '-'}</td><td class="bad">${S.risk[t.id].closed.join(', ') || '-'}</td></tr>`).join('');
  el.innerHTML = `<section class="panel">
      <div class="sidehead"><h3>เลขจ่ายครึ่ง / เลขปิดรับ</h3><button class="btn sm" data-act="toggleRisk">${S.hideRisk ? 'แสดง' : 'ซ่อน'}</button></div>
      ${S.hideRisk ? '' : `<div class="scroll"><table class="small"><thead><tr><th>ประเภท</th><th>จ่ายครึ่ง</th><th>ปิดรับ</th></tr></thead><tbody>${riskRows}</tbody></table></div>`}
    </section>
    <section class="panel"><h3 style="margin-bottom:8px">อัตราจ่าย · ${P.name}</h3>
      <div class="scroll"><table class="small"><thead><tr><th>ประเภท</th><th class="right">จ่าย [บาท]</th><th class="right">ลด [%]</th><th class="right">แทง [บาท]</th></tr></thead><tbody>
      ${D.BET_TYPES.map(t => `<tr><td><b>${t.name}</b></td><td class="right">${P.rates[t.id][0]}</td><td class="right">${P.rates[t.id][1]}</td><td class="right num">${t.min}–${t.max.toLocaleString()}</td></tr>`).join('')}
      </tbody></table></div></section>
    <div class="alert">ยอดจ่ายจริง = ยอดแทง − ส่วนลด · เลขจ่ายครึ่งได้รางวัลครึ่งหนึ่งของอัตราปกติ · เลขปิดรับแทงไม่ได้</div>
    <section class="panel"><div class="sidehead"><h3>บิลของตลาดนี้ · งวดนี้</h3><button class="btn sm" data-act="recent">รีเฟรช ⟳</button></div>
      <div id="recent" class="mut small">กำลังโหลด…</div></section>`;
  loadRecent();
}
async function loadRecent() {
  const r = await A.listBills(), el = $('#recent'), u = U();
  if (!el || !r.ok) return;
  // เฉพาะบิลของตลาดและงวดที่เปิดอยู่
  const mine = r.data.filter(b => b.marketId === S.marketId && b.roundId === S.roundId);
  const list = mine.slice(0, 15);
  const rd = A.roundById(S.roundId), open = !!rd && Date.now() < rd.closeAt;   // ยกเลิกได้ก่อนหวยปิดเท่านั้น
  el.className = '';
  el.innerHTML = list.length ? `<div class="scroll"><table class="small"><thead><tr><th>บิล</th><th>เวลา</th><th class="right">รายการ</th><th class="right">ยอดแทง</th><th>สถานะ</th><th></th></tr></thead><tbody>
    ${list.map(b => `<tr class="rowlink" data-act="viewBill" data-v="${b.id}" tabindex="0" title="คลิกเพื่อดูรายละเอียด"><td><b>${b.id}</b></td><td class="num">${u.fmtDT(b.at).slice(-5)}</td><td class="right">${b.items.length}</td><td class="right num">${u.money(b.gross ?? b.total)}</td>
      <td><span class="badge b-${b.status}">${u.STATUS[b.status]}</span></td>
      <td>${b.status === 'pending' && open ? `<button class="btn sm danger" data-act="cancelBill" data-v="${b.id}">ยกเลิก</button>` : ''}</td></tr>`).join('')}
    </tbody></table></div>` : '<p class="empty">ยังไม่มีบิลของตลาดนี้ในงวดนี้</p>';
  el._bills = mine;
}

// ================= บันทึกบิล =================
function save() {
  const items = allItems(), u = U();
  if (!items.length) { u.toast('ยังไม่มีรายการแทง', true); return; }
  for (const it of items) {
    const t = BT(it.type);
    if (isClosed(it.type, it.number)) { u.toast(`${t.name} ${it.number} ปิดรับ กรุณาลบออก`, true); return; }
    if (!(it.amount >= t.min && it.amount <= t.max)) { u.toast(`${t.name} ${it.number}: ราคาต้อง ${t.min}–${t.max.toLocaleString()} บาท`, true); return; }
  }
  let gross = 0, disc = 0; items.forEach(it => { gross += +it.amount; disc += priceOf(it).disc; });
  const rows = D.BET_TYPES.map(t => {
    const l = items.filter(x => x.type === t.id); if (!l.length) return '';
    const same = l.every(x => +x.amount === +l[0].amount);
    return `<tr><td class="ctype"><b>${t.name}</b><small class="mut">${l.length} เลข${same ? ` · ละ ${+l[0].amount}` : ''}</small></td>
      <td><div class="cchips">${l.map(x => `<span class="cchip">${x.number}${same ? '' : `<small>×${+x.amount}</small>`}</span>`).join('')}</div></td>
      <td class="right num camt">${u.money(l.reduce((s, x) => s + +x.amount, 0))}</td></tr>`;
  }).join('');
  u.modal('ยืนยันการแทง', `<p style="margin:0 0 8px"><b>${A.market(S.marketId).n}</b> · ${items.length} รายการ · ${A.pkg(S.pkg, S.marketId).name}</p>
    <div class="scroll" style="max-height:45vh;overflow-y:auto"><table class="ctab"><thead><tr><th>ประเภท</th><th>เลข</th><th class="right">ยอด</th></tr></thead><tbody>${rows}</tbody></table></div>
    <div class="sumgrid" style="margin-top:12px"><div><small class="mut">ยอดรวม</small><b class="num">${u.money(gross)}</b></div>
      <div><small class="mut">ส่วนลด</small><b class="num ok">${u.money(disc)}</b></div><div><small class="mut">จ่ายจริง</small><b class="num">${u.money(gross - disc)}</b></div></div>`,
  [{ label: 'แก้ไข' }, { label: 'ยืนยันแทง', cls: 'gold', fn: async () => {
    const r = await A.placeBill(S.marketId, S.pkg, items.map(({ type, number, amount }) => ({ type, number, amount })), S.note);
    if (!r.ok) { u.toast(r.error, true); return false; }
    S.cart = []; S.grid = [emptyGrid()]; S.run = [emptyRun()]; S.note = ''; S.fast.chips = []; S.fast.junk = [];
    await u.refreshMe();
    paintMain(); renderCart(); loadRecent();
    setTimeout(() => {
      u.modal('บันทึกสำเร็จ', `<div class="okbox"><div class="okicon" aria-hidden="true"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg></div>
        <p>บันทึกบิล <b>${r.data.id}</b> เรียบร้อยแล้ว</p></div>`,
        [{ label: 'ยืนยัน', cls: 'gold', fn: () => { setTimeout(() => { const n = $('#fastNum') || $('#winNum'); if (n) n.focus(); }, 0); } }]);
      const ok = $('#dAct .gold'); if (ok) ok.focus();
    }, 50);
  } }]);
}

// ================= events =================
function onClick(e) {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const act = b.dataset.act, v = b.dataset.v, i = +b.dataset.i, u = U();
  switch (act) {
    case 'style': S.style = v; document.querySelectorAll('[data-act=style]').forEach(x => x.classList.toggle('on', x.dataset.v === v)); return paintMain();
    case 'tab': S.tab = v; return paintMain();
    // แทงเร็ว
    case 'fastMode': S.fast.mode = v; S.fast.chips = []; S.fast.prices = []; S.fast.junk = []; return paintMain();
    case 'fastDbl': return addChips(FAST[S.fast.mode].dbl === 2 ? range(10, 1).map(c => c + c) : range(10, 1).map(c => c + c + c));
    case 'fastRev': return addChips(S.fast.chips.filter(c => !c.off).flatMap(c => perms(c.n)));
    case 'chip': S.fast.chips[i].off = !S.fast.chips[i].off; $('#fastChips').innerHTML = chipsHtml(); return;
    case 'chipClear': S.fast.chips = []; S.fast.junk = []; $('#fastChips').innerHTML = chipsHtml(); return;
    case 'junk': (S.fast.junk ||= []).splice(i, 1); $('#fastChips').innerHTML = chipsHtml(); return;
    case 'fastAdd': {
      const cfg = FAST[S.fast.mode], typed = onlyDigits($('#fastNum').value);
      if (typed.length === cfg.len) { addChips(expandFast(cfg, typed)); $('#fastNum').value = ''; }
      const nums = S.fast.chips.filter(c => !c.off).map(c => c.n);
      const prices = cfg.prices.map((p, k) => [p[0], Number(S.fast.prices[k]) || 0]).filter(p => p[1] > 0);
      if (!nums.length) return u.toast('ยังไม่มีเลข', true);
      if (!prices.length) return u.toast('ใส่ราคาอย่างน้อย 1 ช่อง', true);
      if (addGroup(cfg.label, cfg.prices.map((p, k) => ({ type: p[0], amount: Number(S.fast.prices[k]) || 0 })), nums, false, { mode: S.fast.mode })) {
        // ล้างเลขและราคาทั้งหมด เตรียมกรอกชุดใหม่
        S.fast.chips = []; S.fast.prices = []; S.fast.junk = []; $('#fastChips').innerHTML = chipsHtml();
        document.querySelectorAll('[data-fprice]').forEach(x => x.value = ''); $('#fastNum').value = '';
      }
      return $('#fastNum').focus();
    }
    // ตาราง
    case 'gridRev': {
      const have = new Set(S.grid.map(r => r.n));
      const add = [];
      S.grid.forEach(r => { if (/^\d{2,3}$/.test(r.n)) perms(r.n).forEach(p => { if (!have.has(p)) { have.add(p); add.push({ ...r, n: p }); } }); });
      S.grid = S.grid.filter(r => r.n).concat(add); ensureTail(S.grid, emptyGrid);
      paintMain(); return renderCart();
    }
    case 'gridCopy': {
      const c = b.dataset.col, first = S.grid.find(r => r.n && r[c] !== '');
      if (!first) return u.toast('ใส่ยอดในแถวแรกก่อน', true);
      S.grid.forEach(r => { if (r.n && !(c === 'c' && r.n.length !== 3) && !(c === 'b' && r.n.length === 3)) r[c] = first[c]; });
      paintMain(); return renderCart();
    }
    case 'gridDel': S.grid.splice(i, 1); ensureTail(S.grid, emptyGrid); paintMain(); return renderCart();
    case 'runCopy': {
      const c = b.dataset.col, first = S.run.find(r => r.n && r[c] !== '');
      if (!first) return u.toast('ใส่ยอดในแถวแรกก่อน', true);
      S.run.forEach(r => { if (r.n) r[c] = first[c]; }); paintMain(); return renderCart();
    }
    case 'runDel': S.run.splice(i, 1); ensureTail(S.run, emptyRun); paintMain(); return renderCart();
    // จับวิน
    case 'winMode': S.win.mode = v; S.win.prices = []; return paintMain();
    case 'winDel': S.win.digits.splice(i, 1); return paintMain();
    case 'winAdd': {
      const w = S.win, nums = winNumbers();
      const types = w.mode === '2' ? ['2top', '2bottom'] : ['3top', '3tod'];
      const prices = types.map((t, k) => [t, Number(w.prices[k]) || 0]).filter(p => p[1] > 0);
      if (!nums.length) return u.toast('ใส่ตัวเลขให้พอจับเลข', true);
      if (!prices.length) return u.toast('ใส่ราคาอย่างน้อย 1 ช่อง', true);
      if (addGroup('จับวิน ' + (w.mode === '2' ? '2 ตัว' : '3 ตัว'), types.map((t, k) => ({ type: t, amount: Number(w.prices[k]) || 0 })), nums)) { w.digits = []; w.prices = []; paintMain(); }
      return;
    }
    // แผงเลข
    case 'pGroup': S.panel.g = v; S.panel.types = D.BET_TYPES.filter(t => t.digits === +v).slice(0, 2).map(t => t.id); S.panel.sel = new Set(); return paintMain();
    case 'pType': { const p = S.panel; p.types = p.types.includes(v) ? p.types.filter(x => x !== v) : [...p.types, v]; return paintMain(); }
    case 'pHundred': S.panel.h = v; return paintMain();
    case 'cell': { const p = S.panel, n = b.dataset.n; p.sel.has(n) ? p.sel.delete(n) : p.sel.add(n); b.classList.toggle('on'); $('#pCount').textContent = p.sel.size; return; }
    case 'pDouble': range(10, 1).forEach(c => S.panel.sel.add(c + c)); return paintMain();
    case 'pClear': S.panel.sel = new Set(); return paintMain();
    case 'pAdd': {
      const p = S.panel, a = Number(p.price) || 0;
      if (!p.types.length) return u.toast('เลือกประเภทก่อน', true);
      if (!p.sel.size) return u.toast('ยังไม่ได้เลือกเลข', true);
      if (!(a > 0)) return u.toast('ใส่ราคาก่อน', true);
      if (addGroup('แผงเลข ' + p.g + ' ตัว', p.types.map(t => ({ type: t, amount: a })), [...p.sel].sort())) { p.sel = new Set(); p.price = ''; paintMain(); }
      return;
    }
    // มือถือ
    case 'mType': {
      const m = S.mob, d = BT(v).digits;
      if (m.types.includes(v)) m.types = m.types.filter(x => x !== v);
      else if (m.types.length && BT(m.types[0]).digits !== d) m.types = [v];
      else m.types.push(v);
      m.digits = ''; return paintMain();
    }
    case 'key': return mobKey(b.dataset.k);
    case 'mPrice': S.mob.price = +v; $('#mobPrice').value = v; return;
    // บิล
    case 'gDel': S.cart.splice(i, 1); return renderCart();
    case 'gEdit': return editGroup(i);
    case 'tEdit': S.style = 'A'; S.tab = v; document.querySelectorAll('[data-act=style]').forEach(x => x.classList.toggle('on', x.dataset.v === 'A')); paintMain(); return $('#betMain').scrollIntoView({ behavior: 'smooth' });
    case 'tDel': if (v === 'grid') S.grid = [emptyGrid()]; else S.run = [emptyRun()]; if (S.style === 'A' && S.tab === v) paintMain(); return renderCart();
    case 'clearAll':
      S.cart = []; S.grid = [emptyGrid()]; S.run = [emptyRun()]; S.fast.chips = []; S.fast.junk = []; paintMain(); renderCart();
      return u.toast('ล้างตารางแล้ว');
    case 'save': return save();
    case 'toggleRisk': S.hideRisk = !S.hideRisk; return renderSide();
    case 'recent': return loadRecent();
    case 'cancelBill': {
      e.stopPropagation();
      u.modal('ยกเลิกบิล', `<p>ยกเลิกบิล <b>${u.esc(v)}</b> และคืนเครดิตใช่ไหม?<br><span class="mut small">บิลไม่ถูกลบ ยังดูย้อนหลังได้ในรายการแทง</span></p>`, [{ label: 'ไม่' }, { label: 'ยกเลิกบิล', cls: 'danger', fn: async () => {
        const x = await A.cancelBill(v);
        if (!x.ok) { u.toast(x.error, true); return false; }
        u.toast('ยกเลิกบิลและคืนเครดิตแล้ว'); await u.refreshMe(); loadRecent();
      } }]);
      return;
    }
    case 'viewBill': { const bill = ($('#recent')._bills || []).find(x => x.id === v); if (bill) u.billDetail(bill, loadRecent); return; }
  }
}
function onInput(e) {
  const el = e.target, ds = el.dataset;
  if (el.id === 'fastNum') {
    el.value = onlyDigits(el.value);
    const cfg = FAST[S.fast.mode];
    if (el.value.length === cfg.len) { addChips(expandFast(cfg, el.value)); el.value = ''; }
  } else if (ds.fprice !== undefined) S.fast.prices[+ds.fprice] = el.value;
  else if (el.id === 'winNum') {
    el.value = onlyDigits(el.value);
    if (el.value) { if (!S.win.digits.includes(el.value)) S.win.digits.push(el.value); paintMain(); }
  } else if (ds.wprice !== undefined) S.win.prices[+ds.wprice] = el.value;
  else if (ds.g) {
    const i = +ds.i, r = S.grid[i];
    if (ds.g === 'n') {
      el.value = onlyDigits(el.value); r.n = el.value;
      const tod = el.closest('tr').querySelector('[data-g=c]');
      tod.disabled = r.n.length !== 3; if (tod.disabled) { tod.value = ''; r.c = ''; }
      const low = el.closest('tr').querySelector('[data-g=b]');
      low.disabled = r.n.length === 3; if (low.disabled) { low.value = ''; r.b = ''; } // 3 ตัวล่าง ยกเลิกแล้ว
      const bad = /^\d{2,3}$/.test(r.n) && (r.n.length === 2 ? ['2top', '2bottom'] : ['3top', '3tod']).some(t => isClosed(t, r.n));
      el.style.borderColor = bad ? 'var(--bad)' : ''; el.title = bad ? 'มีประเภทที่ปิดรับเลขนี้' : '';
      if (r.n && i === S.grid.length - 1) { S.grid.push(emptyGrid()); $('#gridBody').insertAdjacentHTML('beforeend', gridRow(S.grid[i + 1], i + 1)); }
    } else r[ds.g] = el.value;
    renderCart();
  } else if (ds.r) {
    const i = +ds.i, r = S.run[i];
    if (ds.r === 'n') {
      el.value = onlyDigits(el.value); r.n = el.value;
      if (r.n && i === S.run.length - 1) { S.run.push(emptyRun()); $('#runBody').insertAdjacentHTML('beforeend', runRow(S.run[i + 1], i + 1)); }
    } else r[ds.r] = el.value;
    renderCart();
  } else if (el.id === 'pPrice') S.panel.price = el.value;
  else if (el.id === 'mobPrice') S.mob.price = Number(el.value) || 0;
  else if (el.id === 'betNote') S.note = el.value;
}
function onChange(e) {
  const el = e.target;
  if (el.id === 'pkg') { S.pkg = el.value; renderCart(); renderSide(); if (S.style === 'M') paintMain(); }
  else if (el.id === 'winRev') { S.win.rev = el.checked; paintMain(); }
  else if (el.id === 'winDbl') { S.win.dbl = el.checked; paintMain(); }
  else if (el.id === 'mobRev') S.mob.rev = el.checked;
}
function onFieldKey(e) {
  // Space ในช่องใส่เลข (แทงเร็ว) = กลับเลข
  if (e.key === ' ' && e.target.id === 'fastNum') { e.preventDefault(); const b = $('[data-act=fastRev]'); if (b) b.click(); return; }
  if (e.key !== 'Enter') return;
  if (e.target.classList.contains('rowlink')) { e.preventDefault(); e.target.click(); return; }
  if (e.target.dataset.fprice !== undefined) { e.preventDefault(); $('[data-act=fastAdd]').click(); }
  if (e.target.dataset.wprice !== undefined) { e.preventDefault(); $('[data-act=winAdd]').click(); }
  if (e.target.id === 'pPrice') { e.preventDefault(); $('[data-act=pAdd]').click(); }
}
// Space นอกช่องกรอก (แทงเร็ว) = กลับเลข
document.addEventListener('keydown', e => {
  if (e.key !== ' ' || !S || S.style !== 'A' || S.tab !== 'fast' || $('#dlg').open) return;
  if (e.target.matches('input,textarea,select,button')) return;
  const b = $('[data-act=fastRev]'); if (b) { e.preventDefault(); b.click(); }
});
// คีย์บอร์ดสำหรับแบบมือถือ
document.addEventListener('keydown', e => {
  if (!S || S.style !== 'M' || !$('#mobDigits') || $('#dlg').open) return;
  if (e.target.matches('input:not([type=checkbox]),textarea,select')) return;
  if (/^[0-9]$/.test(e.key)) { mobKey(e.key); e.preventDefault(); }
  else if (e.key === 'Backspace') { mobKey('del'); e.preventDefault(); }
  else if (e.key === 'Escape') mobKey('clr');
});
// bet.html#th → เปิดตลาด th
const routeBet = () => render(location.hash.slice(1));
window.addEventListener('hashchange', routeBet);
window.UI.onExpire = () => { const a = $('#betArea'); if (a) a.classList.add('off'); U().toast('ตลาดปิดรับแทงแล้ว', true); setTimeout(routeBet, 1500); };
window.UI.start('bet', routeBet);
}
