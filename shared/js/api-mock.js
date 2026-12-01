// ===== API จำลอง (โหมด demo) =====
// ใช้เมื่อ config.js เลือกโหมด 'mock' (เปิดไฟล์ในเครื่อง / หน้าตัวอย่าง) · ระบบจริงใช้ api.js (Supabase)
// ทุกฟังก์ชันเป็น async และคืน { ok, data } หรือ { ok:false, error } แบบเดียวกับ api.js
// ข้อมูลจำลองเก็บใน localStorage ของเบราว์เซอร์ (ไม่ใช่ฐานข้อมูลจริง) · เป็นเครดิตเล่น ไม่ใช่เงินจริง
(function () {
  if ((window.LOTTO_CONFIG || {}).mode === 'live') return;
  const D = window.LOTTO_DATA;
  const KEY = 'lotto-demo-v5';
  const BKK = 7 * 3600e3;
  const wait = (ms = 150) => new Promise(r => setTimeout(r, ms));
  const pad = (n, l = 2) => String(n).padStart(l, '0');
  const r2 = n => +(+n).toFixed(2);

  // ส่วนของเว็บที่เปิดอยู่: <html data-portal="member|agent|admin">
  const PORTAL = document.documentElement.dataset.portal || 'member';
  // ลำดับ: เจ้าของเว็บ → เอเย่นต์ (→ เอเย่นต์ลูก ได้อีก 1 ชั้น) · แอดมินและสมาชิกอยู่ในสายของเอเย่นต์
  // แอดมิน: ลงเลขปิดรับของสายได้อย่างเดียว
  // users[x].agent: สมาชิก/แอดมิน = เอเย่นต์ที่สังกัด · เอเย่นต์ลูก = เอเย่นต์แม่ · เอเย่นต์ชั้นบน = null
  const ROLE_NAME = { owner: 'เจ้าของเว็บ', agent: 'เอเย่นต์', admin: 'แอดมิน', member: 'สมาชิก' };
  // บทบาทที่เข้าแต่ละส่วนได้ (owner เข้าได้ทุกส่วน)
  const PORTAL_ROLES = { member: ['member', 'owner'], agent: ['agent', 'owner'], admin: ['admin', 'owner'] };
  const PORTAL_NAME = { member: 'สมาชิก', agent: 'เอเย่นต์', admin: 'แอดมิน' };

  // ---------- เวลา (ยึดเวลาไทยเสมอ ไม่ขึ้นกับเครื่องผู้ใช้) ----------
  const T = {
    bkk: (ms = Date.now()) => new Date(ms + BKK),           // ใช้ getUTC* อ่านค่า
    dateStr: (ms = Date.now()) => new Date(ms + BKK).toISOString().slice(0, 10),
    epoch: (dateStr, hhmm) => Date.parse(dateStr + 'T' + hhmm + ':00Z') - BKK,
    dow: dateStr => new Date(dateStr + 'T00:00:00Z').getUTCDay(),
    addDays: (dateStr, n) => new Date(Date.parse(dateStr + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10)
  };

  // ---------- session แยกต่อส่วน: ล็อกอินหน้า admin ไม่ได้ล็อกอินหน้า member ให้ด้วย ----------
  // เก็บใน sessionStorage: เปลี่ยนหน้าได้ แต่ปิดแท็บ/เบราว์เซอร์ = ต้องล็อกอินใหม่
  const skey = p => 'lotto-session-' + p;
  const readSession = p => { try { return JSON.parse(sessionStorage.getItem(skey(p))); } catch (e) { return null; } };
  const writeSession = (p, s) => { try { s ? sessionStorage.setItem(skey(p), JSON.stringify(s)) : sessionStorage.removeItem(skey(p)); } catch (e) {} };
  let session = readSession(PORTAL);

  // ---------- ข้อมูลตั้งต้น ----------
  let db = null;
  function seed() {
    const now = Date.now();
    const d = {
      ver: 7, seq: 1000, autoResult: false,   // ออกผลเอง: เจ้าของเว็บกรอกผลทุกงวด
      users: {
        owner:  { password: 'owner1234', role: 'owner',  agent: null,     status: 'active', balance: 0, created: now },
        admin:  { password: '1234',      role: 'admin',  agent: 'agent1', status: 'active', balance: 0, created: now },
        agent1: { password: '1234',      role: 'agent',  agent: null,     status: 'active', balance: 0, created: now },
        demo:   { password: '1234',      role: 'member', agent: 'agent1', status: 'active', balance: 0, created: now }
      },
      bills: [], tx: [],
      rates: {},      // rates[agent] = [{ id, pkg, type, market|null, rate, disc }]
      limits: {},     // limits[agent] = [{ id, type, market|null, number|null, max }]
      half: {},       // half[agent][roundId][type] = ['12', ...]
      closed: {},     // closed[line][roundId][type] = ['999', ...]  เลขปิดรับของแต่ละสาย (agent / แอดมินของสาย)
      results: {},    // results[roundId] = { top3, bottom2, first6, by, at }  (เจ้าของเว็บ)
      marketCfg: {}   // marketCfg[id] = { status, close, reopen }  (เจ้าของเว็บ)
    };
    const give = (u, amt) => { d.users[u].balance = amt; d.tx.unshift({ id: 'T' + (++d.seq), username: u, type: 'adjust', amount: amt, balanceAfter: amt, ref: '', note: 'เครดิตเริ่มต้น', by: 'owner', at: now }); };
    give('owner', 10000); give('demo', 5000);
    return d;
  }
  function load() {
    try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) { db = null; }
    if (db && db.ver === 5) {   // v5 → v6: แอดมินอยู่ในสาย agent · เลขปิดรับแยกตามสาย
      for (const u of Object.values(db.users)) if (u.role === 'admin' && !u.agent) u.agent = Object.keys(db.users).find(n => db.users[n].role === 'agent') || null;
      db.closed = {}; db.ver = 6; save();
    }
    if (db && db.ver === 6) { db.autoResult = false; db.ver = 7; save(); }   // v6 → v7: ปิดผลอัตโนมัติ (กรอกผลเอง)
    if (!db || db.ver !== 7) { db = seed(); save(); }
    applyMarketCfg();
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* โหมดไม่มี storage */ } }
  // ค่าตลาดที่ admin แก้ (สถานะ / เวลาปิดรับ) ทับข้อมูลตั้งต้นใน data.js
  const BASE = new Map(D.MARKETS.map(m => [m.id, { close: m.close, reopen: m.reopen, stop: m.stop }]));
  function applyMarketCfg() {
    for (const m of D.MARKETS) {
      const b = BASE.get(m.id), c = (db.marketCfg || {})[m.id];
      m.close = c?.close || b.close;
      const st = c?.status || (b.stop ? 'retired' : b.reopen ? 'paused' : 'active');
      m.stop = st === 'retired' ? 1 : undefined;
      m.reopen = st === 'paused' ? (c?.reopen ?? b.reopen ?? 'ปิดชั่วคราว') : undefined;
      m.status = st;
    }
  }

  // ---------- งวด / ผลรางวัล ----------
  const market = id => D.MARKETS.find(m => m.id === id);
  // 3 ตัวล่าง ยกเลิกแล้ว: เก็บชื่อไว้แสดงบิลเก่าเท่านั้น (แทงใหม่ไม่ได้)
  const RETIRED = { '3bottom': { id: '3bottom', name: '3 ตัวล่าง (ยกเลิกแล้ว)', digits: 3, retired: true } };
  const findType = id => D.BET_TYPES.find(b => b.id === id);
  const betType = id => findType(id) || RETIRED[id] || { id, name: id, digits: 0, retired: true };
  function hash(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

  function roundOf(m, dateStr = T.dateStr()) {
    if (!m || m.reopen || m.stop || !m.days.includes(T.dow(dateStr))) return null;
    // next: ปิดรับหลังเที่ยงคืน เช่น ดาวโจนส์ งวดวันที่ 1 ปิดรับ 02:00 ของวันที่ 2
    const closeAt = T.epoch(m.next ? T.addDays(dateStr, 1) : dateStr, m.close);
    return { id: m.id + '_' + dateStr, marketId: m.id, date: dateStr, closeAt, resultAt: closeAt + D.RESULT_DELAY_MIN * 60e3 };
  }
  // ผล: ผลที่ admin กรอก → ถ้าเปิด "ผลอัตโนมัติ" จะสุ่มผลจำลองหลังปิดรับ 30 นาที
  function resultOf(r) {
    if (!r) return null;
    const man = db.results[r.id];
    if (man) return { top3: man.top3, bottom2: man.bottom2, first6: man.first6 || null, manual: true };
    if (!db.autoResult || Date.now() < r.resultAt) return null;
    const h = hash(r.id), h2 = hash(r.id + 'b'), h3 = hash(r.id + 'c');
    const top3 = pad(h % 1000, 3);
    return { top3, bottom2: pad(h2 % 100), first6: r.marketId === 'th' ? pad(h3 % 1000, 3) + top3 : null };
  }
  function roundById(id) {
    const i = id.lastIndexOf('_');
    return roundOf(market(id.slice(0, i)), id.slice(i + 1));
  }
  const DAYN = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
  function daysText(d) {
    if (d.length === 7) return 'ทุกวัน';
    if (d.join() === '1,2,3,4,5') return 'วันจันทร์–ศุกร์';
    return 'วัน' + d.map(i => DAYN[i]).join(', ');
  }
  function marketState(m, now = Date.now()) {
    if (m.stop) return { code: 'off', label: 'งดให้บริการ', sub: 'ตลาดนี้ปิดถาวร' };
    if (m.reopen) return { code: 'off', label: 'ตลาดปิด จะเปิดอีกครั้ง', sub: m.reopen };
    let r = roundOf(m);
    // ตลาดที่ปิดรับหลังเที่ยงคืน: ช่วงหลังเที่ยงคืน งวดที่ยังเปิดอยู่คืองวดของเมื่อวาน
    if (m.next) { const prev = roundOf(m, T.addDays(T.dateStr(), -1)); if (prev && now < prev.resultAt) r = prev; }
    if (!r) return { code: 'off', label: 'วันนี้ไม่มีงวด', sub: 'เปิด' + daysText(m.days) };
    if (now < r.closeAt) return { code: 'open', round: r, left: Math.floor((r.closeAt - now) / 1000), label: 'เปิดรับแทงถึง' };
    const res = resultOf(r);
    if (!res) return { code: 'wait', round: r, label: 'ปิดรับแล้ว รอผล' };
    return { code: 'done', round: r, label: 'ออกผลแล้ว', result: res };
  }

  // ---------- ค่าของสาย (agent): อัตราจ่าย ยอดรับ เลขจ่ายครึ่ง · เลขปิดรับ (admin) ----------
  const user = () => session && db.users[session.username];
  // สายที่บิลของผู้ใช้นี้สังกัด: member → agent ของตัวเอง · owner แทงในสายตัวเอง
  // สายของผู้ใช้: owner/agent = สายตัวเอง · admin/member = สายของ agent ที่สังกัด
  const lineOf = name => { const u = db.users[name]; return !u ? null : (u.role === 'owner' || u.role === 'agent') ? name : u.agent; };
  // เจ้าของเว็บในส่วนแอดมิน เลือกได้ว่าจะดูแลสายไหน
  const OLKEY = 'lotto-owner-line';
  const ownerLine = () => { let v = null; try { v = sessionStorage.getItem(OLKEY); } catch (e) {} return v && db.users[v] && ['agent', 'owner'].includes(db.users[v].role) ? v : 'owner'; };
  function myLine() {
    const u = user(); if (!u) return null;
    if (PORTAL === 'agent') return session.username;
    if (PORTAL === 'admin' && u.role === 'owner') return ownerLine();
    return lineOf(session.username);
  }
  const isOwner = () => { const u = user(); return !!u && u.role === 'owner' && u.status === 'active'; };
  const pkgBase = id => D.PACKAGES.find(p => p.id === id) || D.PACKAGES[0];
  // อัตราจ่ายที่ใช้จริง: agent ตั้งเฉพาะตลาด → agent ตั้งทุกตลาด → ค่าเริ่มต้นของระบบ
  // เอเย่นต์แม่ของเอเย่นต์ลูก (null = เอเย่นต์ชั้นบน)
  const parentOf = agent => { const u = db.users[agent]; return u && u.role === 'agent' && u.agent && db.users[u.agent]?.role === 'agent' ? u.agent : null; };
  // เพดานของเอเย่นต์ลูก = อัตราที่เอเย่นต์แม่ได้จริง (null = ไม่มีเพดาน)
  const rateCap = (agent, pkgId, type, marketId) => { const p = parentOf(agent); return p ? rateOf(p, pkgId, type, marketId) : null; };
  // อัตราที่ใช้จริง: ตั้งเฉพาะตลาด → ตั้งทุกตลาด → (เอเย่นต์ลูก) อัตราของเอเย่นต์แม่ / ค่าเริ่มต้นระบบ
  // เอเย่นต์ลูกจ่าย/ลดได้ไม่เกินที่เอเย่นต์แม่ได้
  function rateOf(agent, pkgId, type, marketId) {
    const list = (db.rates[agent] || []).filter(x => x.pkg === pkgId && x.type === type);
    const hit = list.find(x => x.market === marketId) || list.find(x => !x.market);
    const cap = rateCap(agent, pkgId, type, marketId);
    const v = hit ? [hit.rate, hit.disc] : cap || pkgBase(pkgId).rates[type];
    return cap ? [Math.min(v[0], cap[0]), Math.min(v[1], cap[1])] : v;
  }
  // แพ็กเกจพร้อมอัตราของสายผู้ใช้ปัจจุบัน (หน้าแทงใช้)
  function pkg(id, marketId) {
    const P = pkgBase(id), line = myLine();
    if (!line) return P;
    return { ...P, rates: Object.fromEntries(D.BET_TYPES.map(t => [t.id, rateOf(line, P.id, t.id, marketId)])) };
  }
  // ยอดรับสูงสุดต่อเลข: (ตลาด+เลข) → (ทุกตลาด+เลข) → (ตลาด ทุกเลข) → (ทุกตลาด ทุกเลข) → ไม่จำกัด (null)
  function limitOf(agent, type, marketId, number) {
    const l = (db.limits[agent] || []).filter(x => x.type === type);
    const hit = l.find(x => x.market === marketId && x.number === number) || l.find(x => !x.market && x.number === number)
      || l.find(x => x.market === marketId && !x.number) || l.find(x => !x.market && !x.number);
    return hit ? hit.max : null;
  }
  // เลขปิดรับ (admin) + เลขจ่ายครึ่ง (agent ของสายผู้ใช้) ของงวด แยกตามประเภท
  function riskNumbers(r, agent = myLine()) {
    const out = {};
    for (const t of D.BET_TYPES) out[t.id] = {
      closed: [...((r && agent && db.closed[agent]?.[r.id]?.[t.id]) || [])].sort(),
      half: [...((r && agent && db.half[agent]?.[r.id]?.[t.id]) || [])].sort()
    };
    return out;
  }
  const lineUsed = (agent, roundId, type, number) => r2(db.bills
    .filter(b => b.agent === agent && b.roundId === roundId && b.status !== 'cancelled')
    .reduce((s, b) => s + b.items.filter(i => i.type === type && i.number === number).reduce((a, i) => a + i.amount, 0), 0));

  function isWin(type, num, res) {
    const sort = s => s.split('').sort().join('');
    switch (type) {
      case '3top': return num === res.top3;
      case '3tod': return sort(num) === sort(res.top3);
      case '2top': return num === res.top3.slice(1);
      case '2bottom': return num === res.bottom2;
      case 'runTop': return res.top3.includes(num);
      case 'runBottom': return res.bottom2.includes(num);
    }
    return false;
  }

  // ---------- helpers ----------
  const ok = data => ({ ok: true, data });
  const fail = error => ({ ok: false, error });
  // สิทธิ์ = บทบาทที่อนุญาต + ต้องเรียกจากส่วนของเว็บที่ถูกต้อง (เช่น ฟังก์ชันเอเย่นต์ใช้ได้เฉพาะใน /agent/)
  const can = (...roles) => { const u = user(); return !!u && u.status === 'active' && roles.includes(u.role) && PORTAL !== 'member'
    && (PORTAL === 'admin' ? ['admin', 'owner'].includes(u.role) : PORTAL === 'agent' ? ['agent', 'owner'].includes(u.role) : false); };
  function addTx(username, type, amount, ref, note) {
    const u = db.users[username];
    db.tx.unshift({ id: 'T' + (++db.seq), username, type, amount, balanceAfter: u.balance, ref: ref || '', note: note || '', by: session?.username || '', at: Date.now() });
  }
  function credit(username, amount, type, ref, note) {
    const u = db.users[username];
    if (u.balance + amount < 0) return false;
    u.balance = r2(u.balance + amount);
    addTx(username, type, r2(amount), ref, note);
    return true;
  }
  // ตรวจผลบิลที่ออกผลแล้ว และจ่ายเครดิต
  function settle() {
    let changed = false;
    for (const b of db.bills) {
      if (b.status !== 'pending') continue;
      const res = resultOf(roundById(b.roundId));
      if (!res) continue;
      let win = 0;
      for (const it of b.items) { it.win = isWin(it.type, it.number, res) ? r2(it.amount * it.rate) : 0; win += it.win; }
      b.win = r2(win);
      b.result = res;
      b.status = win > 0 ? 'won' : 'lost';
      if (win > 0) credit(b.username, b.win, 'win', b.id, 'ถูกรางวัล');
      changed = true;
    }
    if (changed) save();
    return changed;
  }
  const usedToday = name => {
    const today = T.dateStr();
    return r2(-db.tx.filter(t => t.username === name && (t.type === 'bet' || t.type === 'refund') && T.dateStr(t.at) === today).reduce((s, t) => s + t.amount, 0));
  };
  const meData = () => {
    const u = user();
    return { username: session.username, role: u.role, level: ROLE_NAME[u.role], status: u.status === 'active' ? 'ปกติ' : 'ระงับ',
      agent: u.agent, balance: u.balance, usedToday: usedToday(session.username), portal: PORTAL,
      start: r2(db.tx.filter(t => t.username === session.username && t.type === 'adjust').reduce((s, t) => s + t.amount, 0)) };
  };
  const userRow = (name, u) => ({ username: name, role: u.role, roleName: u.role === 'agent' && u.agent ? 'เอเย่นต์ลูก' : ROLE_NAME[u.role], agent: u.agent, status: u.status,
    sub: u.role === 'agent' && !!u.agent,
    balance: u.balance, usedToday: usedToday(name), created: u.created,
    members: Object.values(db.users).filter(x => x.agent === name).length,
    pending: r2(db.bills.filter(b => b.username === name && b.status === 'pending').reduce((s, b) => s + b.total, 0)) });
  // ผู้ใช้ที่ agent/admin ที่ล็อกอินอยู่ จัดการได้
  // ผู้ใช้ที่ผู้ล็อกอินจัดการได้
  //   เจ้าของเว็บ (ส่วนแอดมิน): ทุกคน · agent (ส่วนเอเย่นต์): คนในสาย · แอดมิน: ไม่มี (ลงเลขปิดรับได้อย่างเดียว)
  function manageable(name) {
    const me = user(), u = db.users[name];
    if (!me || !u || me.status !== 'active') return false;
    if (PORTAL === 'admin' && me.role === 'owner') return true;
    if (PORTAL === 'agent' && (me.role === 'agent' || me.role === 'owner')) return u.agent === session.username;
    return false;
  }
  // ปรับเครดิตได้: เจ้าของเว็บ และ agent ของสาย (แอดมินปรับเครดิตไม่ได้)
  const creditable = name => manageable(name) && (isOwner() || PORTAL === 'agent');
  const newId = () => 'X' + (++db.seq);
  const isNum = (n, d) => new RegExp('^\\d{' + d + '}$').test(n);

  load();

  // ================= Public API =================
  window.API = {
    time: T, market, betType, pkg, marketState, roundById, resultOf, riskNumbers, rateOf, limitOf,
    PORTAL, PORTAL_NAME, ROLE_NAME,
    // เจ้าของเว็บในส่วนแอดมิน: เลือกสายที่จะดูแล
    lines: () => Object.entries(db.users).filter(([, u]) => u.role === 'agent' || u.role === 'owner').map(([n, u]) => ({ username: n, role: u.role, parent: u.role === 'agent' ? u.agent : null })),
    // เพดานอัตราจ่าย/ส่วนลดของเอเย่นต์ที่ล็อกอิน (เอเย่นต์ลูก) · null = ไม่มีเพดาน
    myRateCap: (pkgId, type, marketId) => session ? rateCap(session.username, pkgId, type, marketId || null) : null,
    isTopAgent: () => { const u = user(); return !!u && (u.role === 'owner' || (u.role === 'agent' && !u.agent)); },
    currentLine: () => myLine(),
    setOwnerLine(name) { try { sessionStorage.setItem(OLKEY, name); } catch (e) {} },

    // ---------- เข้าสู่ระบบ (แยกต่อส่วน) ----------
    async login(username, password) {
      await wait(300);
      load();
      const name = (username || '').trim().toLowerCase(), u = db.users[name];
      if (!u || u.password !== password) return fail('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
      if (u.status !== 'active') return fail('บัญชีนี้ถูกระงับ');
      if (!PORTAL_ROLES[PORTAL].includes(u.role)) return fail(`บัญชีนี้ไม่มีสิทธิ์เข้าส่วน${PORTAL_NAME[PORTAL]}`);
      session = { username: name, at: Date.now() };
      writeSession(PORTAL, session);
      settle();
      return ok(meData());
    },
    logout() { session = null; writeSession(PORTAL, null); },
    isLoggedIn: () => { load(); const u = user(); return !!u && u.status === 'active' && PORTAL_ROLES[PORTAL].includes(u.role); },
    // เจ้าของเว็บสลับไปส่วนอื่นได้โดยไม่ต้องล็อกอินซ้ำ
    switchPortal(target) {
      const u = user();
      if (!u || u.role !== 'owner' || !PORTAL_ROLES[target]) return false;
      writeSession(target, { username: session.username, at: Date.now() });
      return true;
    },
    async me() { if (!session || !user()) return fail('กรุณาเข้าสู่ระบบ'); settle(); return ok(meData()); },
    async changePassword(oldPw, newPw) {
      await wait();
      const u = user();
      if (!u) return fail('กรุณาเข้าสู่ระบบ');
      if (u.password !== oldPw) return fail('รหัสผ่านเดิมไม่ถูกต้อง');
      if (!newPw || newPw.length < 4) return fail('รหัสผ่านใหม่ต้องมีอย่างน้อย 4 ตัวอักษร');
      u.password = newPw; save();
      return ok(true);
    },

    // ---------- member ----------
    async listMarkets() { return ok(D.MARKETS.map(m => ({ ...m, state: marketState(m) }))); },

    // items: [{ type, number, amount }] · ราคาคิดฝั่ง "เซิร์ฟเวอร์": อัตราของสาย เลขปิดรับ ยอดรับ เลขจ่ายครึ่ง ส่วนลด
    async placeBill(marketId, pkgId, items, note) {
      await wait(400);
      const u = user();
      if (!u) return fail('กรุณาเข้าสู่ระบบ');
      const line = lineOf(session.username);
      if (!line || !db.users[line] || db.users[line].status !== 'active' || (parentOf(line) && db.users[parentOf(line)].status !== 'active'))
        return fail('บัญชีนี้แทงไม่ได้ (ยังไม่มีสาย หรือสายถูกระงับ)');
      const m = market(marketId), st = m && marketState(m);
      if (!st || st.code !== 'open') return fail('ตลาดนี้ปิดรับแทงแล้ว');
      if (!items || !items.length) return fail('ยังไม่มีรายการแทง');
      const P = pkgBase(pkgId), risk = riskNumbers(st.round, line);
      const clean = [], inBill = {};
      for (const it of items) {
        const bt = betType(it.type), amt = Number(it.amount);
        if (!bt || bt.retired) return fail('ประเภทการแทงไม่ถูกต้อง');
        if (!isNum(it.number, bt.digits)) return fail(`เลข ${it.number} ไม่ถูกต้องสำหรับ ${bt.name}`);
        if (risk[bt.id].closed.includes(it.number)) return fail(`${bt.name} เลข ${it.number} ปิดรับในงวดนี้`);
        if (!(amt >= bt.min && amt <= bt.max)) return fail(`${bt.name} เลข ${it.number}: ยอดต้องอยู่ระหว่าง ${bt.min}–${bt.max} บาท`);
        const lim = limitOf(line, bt.id, marketId, it.number);
        if (lim != null) {
          const k = bt.id + ':' + it.number, used = lineUsed(line, st.round.id, bt.id, it.number) + (inBill[k] || 0);
          if (used + amt > lim) return fail(`${bt.name} เลข ${it.number} รับได้อีก ${Math.max(0, r2(lim - used))} บาท`);
          inBill[k] = (inBill[k] || 0) + amt;
        }
        const [rate, disc] = rateOf(line, P.id, bt.id, marketId);
        const half = risk[bt.id].half.includes(it.number);
        clean.push({ type: bt.id, number: it.number, amount: r2(amt), rate: half ? rate / 2 : rate, half, discount: r2(amt * disc / 100), win: 0 });
      }
      const gross = r2(clean.reduce((s, x) => s + x.amount, 0));
      const discount = r2(clean.reduce((s, x) => s + x.discount, 0));
      const total = r2(gross - discount); // หักเครดิต = ยอดแทง − ส่วนลด
      if (total > u.balance) return fail('เครดิตไม่พอ');
      const bill = { id: 'B' + (++db.seq), username: session.username, agent: line, marketId, roundId: st.round.id, date: st.round.date, pkg: P.id,
        items: clean, gross, discount, total, win: 0, status: 'pending', note: (note || '').slice(0, 50), at: Date.now() };
      db.bills.unshift(bill);
      credit(session.username, -total, 'bet', bill.id, m.n);
      save();
      return ok(bill);
    },
    // ยกเลิกบิล (ไม่ลบ): สมาชิก = บิลตัวเอง · เอเย่นต์ = บิลในสาย · เจ้าของเว็บ = ทุกบิล · ก่อนหวยปิดเท่านั้น
    async cancelBill(id, reason) {
      await wait();
      if (!session) return fail('กรุณาเข้าสู่ระบบ');
      const b = db.bills.find(x => x.id === id);
      if (!b) return fail('ไม่พบบิล');
      const own = b.username === session.username;
      const lineAgent = PORTAL === 'agent' && (user() || {}).role === 'agent' && b.agent === session.username;
      if (!own && !isOwner() && !lineAgent) return fail('ไม่มีสิทธิ์ยกเลิกบิลนี้');
      if (b.status === 'cancelled') return fail('บิลนี้ถูกยกเลิกไปแล้ว');
      if (b.status !== 'pending') return fail('บิลนี้ออกผลแล้ว ยกเลิกไม่ได้');
      const r = roundById(b.roundId);
      if (!r || Date.now() >= r.closeAt) return fail('หวยงวดนี้ปิดรับแล้ว ยกเลิกไม่ได้');
      reason = (reason || '').trim().slice(0, 100);
      if (!own && !reason) return fail('ใส่เหตุผลที่ยกเลิกบิล');
      Object.assign(b, { status: 'cancelled', cancelledAt: Date.now(), cancelledBy: session.username, cancelReason: reason || null });
      credit(b.username, b.total, 'refund', b.id, own ? 'ยกเลิกบิล' : 'ยกเลิกบิล โดย ' + session.username);
      save();
      return ok(b);
    },
    async listBills() {
      if (!session) return fail('กรุณาเข้าสู่ระบบ');
      settle();
      return ok(db.bills.filter(b => b.username === session.username));
    },
    async listTx() {
      if (!session) return fail('กรุณาเข้าสู่ระบบ');
      settle();
      return ok(db.tx.filter(t => t.username === session.username));
    },
    // ผลรางวัลของทุกตลาดในวันที่เลือก
    async listResults(dateStr) {
      return ok(D.MARKETS.filter(m => !m.stop).map(m => {
        const r = roundOf(m, dateStr);
        return { market: m, round: r, result: resultOf(r) };
      }));
    },

    // ---------- งวดของวัน (agent / admin ใช้เลือกงวด) ----------
    async todayRounds(dateStr = T.dateStr()) {
      return ok(D.MARKETS.filter(m => !m.stop && !m.reopen).map(m => {
        let r = roundOf(m, dateStr);
        if (m.next && dateStr === T.dateStr()) { const st = marketState(m); if (st.round) r = st.round; }
        if (!r) return null;
        const res = resultOf(r), now = Date.now();
        return { market: m, round: r, result: res, code: now < r.closeAt ? 'open' : res ? 'done' : 'wait' };
      }).filter(Boolean));
    },

    // ---------- ผู้ใช้ (agent: สมาชิกในสาย · admin: ทุกคน) ----------
    async listUsers() {
      if (!can('agent', 'owner')) return fail('ไม่มีสิทธิ์');
      settle();
      const list = Object.entries(db.users).filter(([n]) => n === session.username ? isOwner() && PORTAL === 'admin' : manageable(n));
      return ok(list.map(([n, u]) => userRow(n, u)).sort((a, b) => a.username.localeCompare(b.username)));
    },
    async createUser({ username, password, role = 'member', agent = null, credit: startCredit = 0 }) {
      await wait();
      const me = user(), name = (username || '').trim().toLowerCase();
      if (!can('agent', 'owner')) return fail('ไม่มีสิทธิ์');
      if (!/^[a-z0-9_]{3,20}$/.test(name)) return fail('ชื่อผู้ใช้ใช้ a-z 0-9 _ ความยาว 3–20 ตัว');
      if (db.users[name]) return fail('มีชื่อผู้ใช้นี้แล้ว');
      if (!password || password.length < 4) return fail('รหัสผ่านต้องมีอย่างน้อย 4 ตัวอักษร');
      if (PORTAL === 'agent') {                       // agent สร้างสมาชิก แอดมิน (ลงเลขปิดรับ) หรือเอเย่นต์ลูก ในสายตัวเอง
        if (!['member', 'admin', 'agent'].includes(role)) role = 'member';
        if (role === 'agent' && me.role === 'agent' && me.agent) return fail('เอเย่นต์ลูกสร้างเอเย่นต์ต่อไม่ได้ (มีได้ 2 ชั้น)');
        agent = role === 'agent' && me.role === 'owner' ? null : session.username;
      } else {                                         // เจ้าของเว็บ: สร้างได้ทุกบทบาท
        if (!['agent', 'admin', 'member'].includes(role)) return fail('บทบาทไม่ถูกต้อง');
        if (role === 'agent') {                        // เอเย่นต์: ว่าง = ชั้นบน · ระบุ = เอเย่นต์ลูกของเอเย่นต์ชั้นบน
          if (agent && !(db.users[agent]?.role === 'agent' && !db.users[agent].agent)) return fail('เอเย่นต์แม่ต้องเป็นเอเย่นต์ชั้นบน (มีได้ 2 ชั้น)');
          agent = agent || null;
        } else { const a = db.users[agent]; if (!a || !(a.role === 'agent' || a.role === 'owner')) return fail('เลือกเอเย่นต์ที่สังกัด'); }
      }
      if (+startCredit > 0 && !(isOwner() || PORTAL === 'agent')) startCredit = 0;
      db.users[name] = { password, role, agent, status: 'active', balance: 0, created: Date.now() };
      if (+startCredit > 0) credit(name, r2(startCredit), 'adjust', '', 'เครดิตเริ่มต้น');
      save();
      return ok(userRow(name, db.users[name]));
    },
    async updateUser(name, { status, agent, role, password }) {
      await wait();
      if (!manageable(name)) return fail('ไม่มีสิทธิ์จัดการผู้ใช้นี้');
      const u = db.users[name], me = user();
      if (name === session.username && status === 'suspended') return fail('ระงับบัญชีตัวเองไม่ได้');
      if (status) u.status = status;
      if (password) { if (password.length < 4) return fail('รหัสผ่านต้องมีอย่างน้อย 4 ตัวอักษร'); u.password = password; }
      // เปลี่ยนบทบาท / ย้ายสาย: เจ้าของเว็บเท่านั้น
      if (PORTAL === 'admin' && me.role === 'owner' && (role || agent !== undefined)) {
        if (role && role !== u.role) {
          if (u.role === 'owner') return fail('เปลี่ยนบทบาทเจ้าของเว็บไม่ได้');
          if (!['agent', 'admin', 'member'].includes(role)) return fail('บทบาทไม่ถูกต้อง');
          if (u.role === 'agent' && Object.values(db.users).some(x => x.agent === name)) return fail('เอเย่นต์นี้ยังมีสมาชิก/แอดมินในสาย ย้ายออกก่อน');
          u.role = role;
        }
        if (u.role === 'member' || u.role === 'admin') {
          const a = agent !== undefined ? agent : u.agent;
          if (!db.users[a] || !['agent', 'owner'].includes(db.users[a].role)) return fail('ต้องเลือกเอเย่นต์ที่สังกัด');
          u.agent = a;
        } else if (u.role === 'agent') {
          const a = agent || null;
          if (a) {
            if (a === name || !(db.users[a]?.role === 'agent' && !db.users[a].agent)) return fail('เอเย่นต์แม่ต้องเป็นเอเย่นต์ชั้นบน (มีได้ 2 ชั้น)');
            if (Object.values(db.users).some(x => x.role === 'agent' && x.agent === name)) return fail('เอเย่นต์นี้มีเอเย่นต์ลูกอยู่ ย้ายไปเป็นเอเย่นต์ลูกไม่ได้');
          }
          u.agent = a;
        } else u.agent = null;
      }
      save();
      return ok(userRow(name, u));
    },
    // ปรับเครดิตเล่น: admin ปรับได้ทุกคน · agent ปรับได้เฉพาะสมาชิกในสาย (ไม่ใช่เงินจริง)
    async adjustCredit(name, amount, note) {
      await wait();
      if (!creditable(name)) return fail('ไม่มีสิทธิ์ปรับเครดิตผู้ใช้นี้');
      amount = r2(amount);
      if (!amount) return fail('ใส่จำนวนที่ไม่ใช่ 0');
      if (!credit(name, amount, 'adjust', '', note || (amount > 0 ? 'เพิ่มเครดิต' : 'ลดเครดิต'))) return fail('เครดิตคงเหลือไม่พอให้ลด');
      save();
      return ok(db.users[name].balance);
    },
    async userTx(name) {
      if (!manageable(name)) return fail('ไม่มีสิทธิ์');
      return ok(db.tx.filter(t => t.username === name).slice(0, 100));
    },

    // ---------- agent: บิลในสาย / อัตราจ่าย / ยอดรับ / เลขจ่ายครึ่ง / ยอดรับต่อเลข ----------
    async lineBills() {
      if (!can('agent', 'owner')) return fail('ไม่มีสิทธิ์');
      settle();
      const line = myLine();
      return ok(db.bills.filter(b => b.agent === line));
    },
    async getRates() {
      if (!can('agent', 'owner')) return fail('ไม่มีสิทธิ์');
      return ok({ list: db.rates[session.username] || [], defaults: D.PACKAGES });
    },
    // rows: { type: [rate, disc] } ของแพ็กเกจ pkgId · market = null คือทุกตลาด
    async saveRates(pkgId, marketId, rows) {
      await wait();
      if (!can('agent', 'owner')) return fail('ไม่มีสิทธิ์');
      const list = (db.rates[session.username] ||= []);
      for (const [type, [rate, disc]] of Object.entries(rows)) {
        if (!findType(type)) continue;
        if (!(rate > 0)) return fail(`${findType(type).name}: อัตราจ่ายต้องมากกว่า 0`);
        if (!(disc >= 0 && disc <= 100)) return fail(`${findType(type).name}: ส่วนลดต้องอยู่ระหว่าง 0–100%`);
        const cap = rateCap(session.username, pkgId, type, marketId || null);
        if (cap && rate > cap[0]) return fail(`${findType(type).name}: จ่ายได้ไม่เกิน ${cap[0]} (อัตราที่เอเย่นต์แม่ให้)`);
        if (cap && disc > cap[1]) return fail(`${findType(type).name}: ส่วนลดได้ไม่เกิน ${cap[1]}% (ที่เอเย่นต์แม่ให้)`);
        const i = list.findIndex(x => x.pkg === pkgId && x.type === type && (x.market || null) === (marketId || null));
        const row = { id: i >= 0 ? list[i].id : newId(), pkg: pkgId, type, market: marketId || null, rate: r2(rate), disc: r2(disc) };
        if (i >= 0) list[i] = row; else list.push(row);
      }
      save();
      return ok(true);
    },
    async clearRates(pkgId, marketId) {
      if (!can('agent', 'owner')) return fail('ไม่มีสิทธิ์');
      db.rates[session.username] = (db.rates[session.username] || []).filter(x => !(x.pkg === pkgId && (x.market || null) === (marketId || null)));
      save(); return ok(true);
    },
    async getLimits() {
      if (!can('agent', 'owner')) return fail('ไม่มีสิทธิ์');
      return ok(db.limits[session.username] || []);
    },
    async saveLimit({ type, market: mk = null, number = null, max }) {
      await wait();
      if (!can('agent', 'owner')) return fail('ไม่มีสิทธิ์');
      const bt = findType(type);
      if (!bt) return fail('เลือกประเภท');
      if (number && !isNum(number, bt.digits)) return fail(`${bt.name} ต้องเป็นเลข ${bt.digits} หลัก`);
      if (!(+max >= 0)) return fail('ยอดรับต้องเป็น 0 ขึ้นไป (0 = ไม่รับ)');
      const list = (db.limits[session.username] ||= []);
      const i = list.findIndex(x => x.type === type && (x.market || null) === (mk || null) && (x.number || null) === (number || null));
      const row = { id: i >= 0 ? list[i].id : newId(), type, market: mk || null, number: number || null, max: r2(max) };
      if (i >= 0) list[i] = row; else list.push(row);
      save(); return ok(row);
    },
    async deleteLimit(id) {
      if (!can('agent', 'owner')) return fail('ไม่มีสิทธิ์');
      db.limits[session.username] = (db.limits[session.username] || []).filter(x => x.id !== id);
      save(); return ok(true);
    },
    async setHalf(roundId, type, numbers) {
      await wait();
      if (!can('agent', 'owner')) return fail('ไม่มีสิทธิ์');
      const bt = findType(type);
      const nums = [...new Set(numbers)].filter(n => isNum(n, bt.digits));
      ((db.half[session.username] ||= {})[roundId] ||= {})[type] = nums;
      save(); return ok(nums);
    },
    // ยอดรับต่อเลขของสายในงวด: ยอดรวม · ยอดรับสูงสุด · ยอดที่ต้องจ่ายถ้าเลขนั้นออก
    async exposure(roundId) {
      if (!can('agent', 'owner')) return fail('ไม่มีสิทธิ์');
      const r = roundById(roundId); if (!r) return fail('ไม่พบงวด');
      const own = myLine();
      const map = {};
      db.bills.filter(b => b.roundId === roundId && b.status !== 'cancelled' && (!own || b.agent === own)).forEach(b => b.items.forEach(i => {
        const k = i.type + ':' + i.number;
        const x = (map[k] ||= { type: i.type, number: i.number, bills: new Set(), total: 0, pay: 0 });
        x.bills.add(b.id); x.total = r2(x.total + i.amount); x.pay = r2(x.pay + i.amount * i.rate);
      }));
      return ok(Object.values(map).map(x => ({ ...x, bills: x.bills.size, max: own ? limitOf(own, x.type, r.marketId, x.number) : null }))
        .sort((a, b) => b.pay - a.pay));
    },

    // ---------- admin: เลขปิดรับ / ออกผล / ตลาด ----------
    async setClosed(roundId, type, numbers) {
      await wait();
      // เลขปิดรับของสาย: agent (ส่วนเอเย่นต์) หรือแอดมินของสาย / เจ้าของเว็บ (ส่วนแอดมิน)
      if (!can('agent', 'admin', 'owner')) return fail('ไม่มีสิทธิ์');
      const line = myLine(), r = roundById(roundId);
      if (!line || !r) return fail('ไม่พบงวดหรือสาย');
      if (Date.now() >= r.closeAt) return fail('งวดนี้ปิดรับแล้ว แก้เลขปิดรับไม่ได้');
      const bt = findType(type);
      const nums = [...new Set(numbers)].filter(n => isNum(n, bt.digits));
      ((db.closed[line] ||= {})[roundId] ||= {})[type] = nums;
      save(); return ok(nums);
    },
    async setResult(roundId, top3, bottom2, first6) {
      await wait();
      if (!isOwner() || PORTAL !== 'admin') return fail('สำหรับเจ้าของเว็บเท่านั้น');
      const r = roundById(roundId); if (!r) return fail('ไม่พบงวด');
      if (Date.now() < r.closeAt) return fail('ยังไม่ถึงเวลาปิดรับ');
      if (resultOf(r)) return fail('งวดนี้ออกผลแล้ว');
      if (!isNum(top3, 3) || !isNum(bottom2, 2)) return fail('3 ตัวบนต้องเป็นเลข 3 หลัก และ 2 ตัวล่างต้องเป็นเลข 2 หลัก');
      if (first6 && (!isNum(first6, 6) || first6.slice(3) !== top3)) return fail('รางวัลที่ 1 ต้องเป็นเลข 6 หลัก และ 3 ตัวท้ายตรงกับ 3 ตัวบน');
      db.results[roundId] = { top3, bottom2, first6: first6 || null, by: session.username, at: Date.now() };
      save(); settle();
      return ok(db.bills.filter(b => b.roundId === roundId && b.status !== 'cancelled').length);
    },
    getAutoResult: () => db.autoResult,
    async setAutoResult(on) {
      if (!isOwner() || PORTAL !== 'admin') return fail('สำหรับเจ้าของเว็บเท่านั้น');
      db.autoResult = !!on; save(); return ok(db.autoResult);
    },
    async updateMarket(id, { status, close, reopen }) {
      await wait();
      if (!isOwner() || PORTAL !== 'admin') return fail('สำหรับเจ้าของเว็บเท่านั้น');
      if (!market(id)) return fail('ไม่พบตลาด');
      if (close && !/^([01]\d|2[0-3]):[0-5]\d$/.test(close)) return fail('เวลาปิดรับไม่ถูกต้อง');
      db.marketCfg[id] = { ...(db.marketCfg[id] || {}), ...(status && { status }), ...(close && { close }), ...(reopen !== undefined && { reopen }) };
      save(); applyMarketCfg();
      return ok(market(id));
    },
    async adminStats() {
      if (!isOwner()) return fail('สำหรับเจ้าของเว็บเท่านั้น');
      settle();
      const today = T.dateStr(), users = Object.values(db.users);
      const bt = db.bills.filter(b => T.dateStr(b.at) === today && b.status !== 'cancelled');
      return ok({
        roles: Object.fromEntries(['owner', 'admin', 'agent', 'member'].map(r => [r, users.filter(u => u.role === r).length])),
        billsToday: bt.length, grossToday: r2(bt.reduce((s, b) => s + b.gross, 0)), totalToday: r2(bt.reduce((s, b) => s + b.total, 0)),
        winToday: r2(bt.reduce((s, b) => s + b.win, 0)), pending: db.bills.filter(b => b.status === 'pending').length,
        credit: r2(users.reduce((s, u) => s + u.balance, 0))
      });
    },

    // ใช้ตอนพัฒนา: ล้างข้อมูลจำลองทั้งหมด
    resetDemo() { db = seed(); save(); session = null; try { sessionStorage.removeItem(OLKEY); } catch (e) {} ['member', 'agent', 'admin'].forEach(p => writeSession(p, null)); applyMarketCfg(); }
  };
  // เปิดหลายแท็บพร้อมกัน (เช่น เอเย่นต์ + สมาชิก): อ่านข้อมูลล่าสุดจาก localStorage ก่อนทุกครั้งที่เรียก API
  // เพื่อไม่ให้แท็บหนึ่งเขียนทับสิ่งที่อีกแท็บเพิ่งบันทึก (backend จริงไม่มีปัญหานี้)
  const NO_RELOAD = new Set(['time', 'logout', 'resetDemo']);
  for (const [k, f] of Object.entries(window.API)) {
    if (typeof f !== 'function' || NO_RELOAD.has(k)) continue;
    window.API[k] = function (...args) { load(); return f.apply(this, args); };
  }
})();
