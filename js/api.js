// ===== Mock API =====
// ทุกฟังก์ชันเป็น async และคืนค่าแบบเดียวกับที่ backend จริงจะคืน
// ตอนย้ายไป Supabase ให้เขียนไฟล์นี้ใหม่ โดยคงชื่อฟังก์ชันและรูปแบบข้อมูลเดิม
// ข้อมูลจำลองเก็บใน localStorage ของเบราว์เซอร์ (ไม่ใช่ฐานข้อมูลจริง)
(function () {
  const D = window.LOTTO_DATA;
  const KEY = 'lotto-demo-v2';
  const BKK = 7 * 3600e3;
  const wait = (ms = 150) => new Promise(r => setTimeout(r, ms));
  const pad = (n, l = 2) => String(n).padStart(l, '0');

  // ---------- เวลา (ยึดเวลาไทยเสมอ ไม่ขึ้นกับเครื่องผู้ใช้) ----------
  const T = {
    bkk: (ms = Date.now()) => new Date(ms + BKK),           // ใช้ getUTC* อ่านค่า
    dateStr: (ms = Date.now()) => new Date(ms + BKK).toISOString().slice(0, 10),
    epoch: (dateStr, hhmm) => Date.parse(dateStr + 'T' + hhmm + ':00Z') - BKK,
    dow: dateStr => new Date(dateStr + 'T00:00:00Z').getUTCDay(),
    addDays: (dateStr, n) => new Date(Date.parse(dateStr + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10)
  };

  // ---------- ที่เก็บข้อมูล ----------
  let db = null;
  // session เก็บใน sessionStorage: ใช้ข้ามหน้าได้ แต่ปิดแท็บ/เบราว์เซอร์ = ต้องล็อกอินใหม่
  const SKEY = 'lotto-session';
  let session = null;
  try { session = JSON.parse(sessionStorage.getItem(SKEY)); } catch (e) { session = null; }
  const saveSession = () => { try { session ? sessionStorage.setItem(SKEY, JSON.stringify(session)) : sessionStorage.removeItem(SKEY); } catch (e) {} };
  const seed = () => ({
    users: { demo: { password: '1234', start: 5000, balance: 5000, level: 'สมาชิก', status: 'ปกติ' } },
    bills: [], tx: [], seq: 1000, ver: 4
  });
  function load() {
    try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) { db = null; }
    if (!db || !db.users) db = seed();
    migrate();
  }
  // ปรับข้อมูลเก่าให้ตรงกติกาปัจจุบัน: หักเครดิต = ยอดแทง − ส่วนลด
  // แล้วคำนวณยอดคงเหลือใหม่จากประวัติทั้งหมด (ยอดเริ่มต้น + ทุกรายการ)
  function migrate() {
    if (db.ver >= 4) return;
    for (const b of db.bills) if (b.gross != null) b.total = +(b.gross - (b.discount || 0)).toFixed(2);
    for (const t of db.tx) {
      const b = db.bills.find(x => x.id === t.ref);
      if (!b) continue;
      if (t.type === 'bet') t.amount = -b.total;
      if (t.type === 'refund') t.amount = b.total;
    }
    for (const [name, u] of Object.entries(db.users)) {
      if (u.start == null) u.start = 5000;
      let bal = u.start;
      db.tx.filter(t => t.username === name).sort((a, b) => a.at - b.at)
        .forEach(t => { bal = +(bal + t.amount).toFixed(2); t.balanceAfter = bal; });
      u.balance = bal;
    }
    db.ver = 4;
    save();
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* โหมดไม่มี storage */ } }
  load();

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
  // ผลจำลอง: คำนวณจากรหัสงวด ได้ค่าเดิมทุกครั้ง
  function resultOf(r) {
    if (!r || Date.now() < r.resultAt) return null;
    const h = hash(r.id), h2 = hash(r.id + 'b'), h3 = hash(r.id + 'c');
    const top3 = pad(h % 1000, 3), bottom3s = (r.marketId === 'th' ? [0, 1, 2, 3] : [0]).map(i => pad(hash(r.id + 'c' + i) % 1000, 3));
    // first6 = รางวัลที่ 1 (6 หลัก, 3 ตัวท้าย = 3 ตัวบน) · bottom3s = 3 ตัวล่าง 4 ชุด (ใช้กับหวยรัฐบาล)
    return { top3, bottom2: pad(h2 % 100), bottom3: bottom3s[0], bottom3s, first6: pad(h3 % 1000, 3) + top3 };
  }
  function roundById(id) {
    const i = id.lastIndexOf('_');
    return roundOf(market(id.slice(0, i)), id.slice(i + 1));
  }
  // เลขจ่ายครึ่ง / เลขปิดรับ ประจำงวด แยกตามประเภท (จำลอง)
  function riskNumbers(r) {
    const out = {};
    for (const t of D.BET_TYPES) {
      out[t.id] = { half: [], closed: [] };
      if (!r || t.digits === 1) continue;
      const mod = t.digits === 2 ? 100 : 1000, nHalf = t.digits === 2 ? 6 : 10;
      const set = new Set();
      for (let i = 0; set.size < nHalf + 2 && i < 50; i++) set.add(pad(hash(r.id + t.id + i) % mod, t.digits));
      const arr = [...set];
      out[t.id].closed = arr.slice(0, 2).sort();
      out[t.id].half = arr.slice(2).sort();
    }
    return out;
  }
  const DAYN = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
  function daysText(d) {
    if (d.length === 7) return 'ทุกวัน';
    if (d.join() === '1,2,3,4,5') return 'วันจันทร์–ศุกร์';
    return 'วัน' + d.map(i => DAYN[i]).join(', ');
  }
  const pkg = id => D.PACKAGES.find(p => p.id === id) || D.PACKAGES[0];
  function marketState(m, now = Date.now()) {
    if (m.stop) return { code: 'off', label: 'งดให้บริการ', sub: 'ตลาดนี้ปิดถาวร' };
    if (m.reopen) return { code: 'off', label: 'ตลาดปิด จะเปิดอีกครั้ง', sub: m.reopen };
    let r = roundOf(m);
    // ตลาดที่ปิดรับหลังเที่ยงคืน: ช่วงหลังเที่ยงคืน งวดที่ยังเปิดอยู่คืองวดของเมื่อวาน
    if (m.next) { const prev = roundOf(m, T.addDays(T.dateStr(), -1)); if (prev && now < prev.resultAt) r = prev; }
    if (!r) return { code: 'off', label: 'วันนี้ไม่มีงวด', sub: 'เปิด' + daysText(m.days) };
    if (now < r.closeAt) return { code: 'open', round: r, left: Math.floor((r.closeAt - now) / 1000), label: 'เปิดรับแทงถึง' };
    if (now < r.resultAt) return { code: 'wait', round: r, label: 'ปิดรับแล้ว รอผล' };
    return { code: 'done', round: r, label: 'ออกผลแล้ว', result: resultOf(r) };
  }

  function isWin(type, num, res) {
    const sort = s => s.split('').sort().join('');
    switch (type) {
      case '3top': return num === res.top3;
      case '3tod': return sort(num) === sort(res.top3);
      case '3bottom': return (res.bottom3s || [res.bottom3]).includes(num);
      case '2top': return num === res.top3.slice(1);
      case '2bottom': return num === res.bottom2;
      case 'runTop': return res.top3.includes(num);
      case 'runBottom': return res.bottom2.includes(num);
    }
    return false;
  }

  // ---------- helpers ----------
  const user = () => session && db.users[session.username];
  const ok = data => ({ ok: true, data });
  const fail = error => ({ ok: false, error });
  function addTx(username, type, amount, ref, note) {
    const u = db.users[username];
    db.tx.unshift({ id: 'T' + (++db.seq), username, type, amount, balanceAfter: u.balance, ref: ref || '', note: note || '', at: Date.now() });
  }
  // ตรวจผลบิลที่ออกผลแล้ว และจ่ายเครดิต
  function settle() {
    let changed = false;
    for (const b of db.bills) {
      if (b.status !== 'pending') continue;
      const res = resultOf(roundById(b.roundId));
      if (!res) continue;
      let win = 0;
      for (const it of b.items) { it.win = isWin(it.type, it.number, res) ? +(it.amount * it.rate).toFixed(2) : 0; win += it.win; }
      b.win = +win.toFixed(2);
      b.result = res;
      b.status = win > 0 ? 'won' : 'lost';
      if (win > 0) { db.users[b.username].balance = +(db.users[b.username].balance + win).toFixed(2); addTx(b.username, 'win', win, b.id, 'ถูกรางวัล'); }
      changed = true;
    }
    if (changed) save();
    return changed;
  }
  const meData = () => {
    const u = user(), today = T.dateStr();
    const used = db.tx.filter(t => t.username === session.username && t.type === 'bet' && T.dateStr(t.at) === today)
      .reduce((s, t) => s - t.amount, 0)
      - db.tx.filter(t => t.username === session.username && t.type === 'refund' && T.dateStr(t.at) === today).reduce((s, t) => s + t.amount, 0);
    return { username: session.username, level: u.level, status: u.status, balance: u.balance, start: u.start ?? 5000, usedToday: +used.toFixed(2) };
  };

  // ================= Public API =================
  window.API = {
    time: T, market, betType, pkg, marketState, roundById, resultOf, riskNumbers,

    async login(username, password) {
      await wait(300);
      load();
      const u = db.users[(username || '').trim()];
      if (!u || u.password !== password) return fail('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
      if (u.status !== 'ปกติ') return fail('บัญชีนี้ถูกระงับ');
      session = { username: username.trim(), at: Date.now() };
      saveSession();
      settle();
      return ok(meData());
    },
    logout() { session = null; saveSession(); },
    isLoggedIn: () => !!session && !!(db.users[session.username]),

    async me() { if (!session) return fail('กรุณาเข้าสู่ระบบ'); settle(); return ok(meData()); },

    async changePassword(oldPw, newPw) {
      await wait();
      const u = user();
      if (!u) return fail('กรุณาเข้าสู่ระบบ');
      if (u.password !== oldPw) return fail('รหัสผ่านเดิมไม่ถูกต้อง');
      if (!newPw || newPw.length < 4) return fail('รหัสผ่านใหม่ต้องมีอย่างน้อย 4 ตัวอักษร');
      u.password = newPw; save();
      return ok(true);
    },

    async listMarkets() {
      return ok(D.MARKETS.map(m => ({ ...m, state: marketState(m) })));
    },

    // items: [{ type, number, amount }]
    // ราคาจริงคิดฝั่ง "เซิร์ฟเวอร์": อัตราจ่ายตามแพ็กเกจ, เลขจ่ายครึ่ง, ส่วนลด
    async placeBill(marketId, pkgId, items, note) {
      await wait(400);
      const u = user();
      if (!u) return fail('กรุณาเข้าสู่ระบบ');
      const m = market(marketId), st = m && marketState(m);
      if (!st || st.code !== 'open') return fail('ตลาดนี้ปิดรับแทงแล้ว');
      if (!items || !items.length) return fail('ยังไม่มีรายการแทง');
      const P = pkg(pkgId), risk = riskNumbers(st.round);
      const clean = [];
      for (const it of items) {
        const bt = betType(it.type);
        const amt = Number(it.amount);
        if (!bt || bt.retired) return fail('ประเภทการแทงไม่ถูกต้อง');
        if (!new RegExp('^\\d{' + bt.digits + '}$').test(it.number)) return fail(`เลข ${it.number} ไม่ถูกต้องสำหรับ ${bt.name}`);
        if (risk[bt.id].closed.includes(it.number)) return fail(`${bt.name} เลข ${it.number} ปิดรับในงวดนี้`);
        if (!(amt >= bt.min && amt <= bt.max)) return fail(`${bt.name} เลข ${it.number}: ยอดต้องอยู่ระหว่าง ${bt.min}–${bt.max} บาท`);
        const [rate, disc] = P.rates[bt.id];
        const half = risk[bt.id].half.includes(it.number);
        clean.push({ type: bt.id, number: it.number, amount: +amt.toFixed(2), rate: half ? rate / 2 : rate, half,
          discount: +(amt * disc / 100).toFixed(2), win: 0 });
      }
      const gross = +clean.reduce((s, x) => s + x.amount, 0).toFixed(2);
      const discount = +clean.reduce((s, x) => s + x.discount, 0).toFixed(2);
      const total = +(gross - discount).toFixed(2); // หักเครดิต = ยอดแทง − ส่วนลด
      if (total > u.balance) return fail('เครดิตไม่พอ');
      u.balance = +(u.balance - total).toFixed(2);
      const bill = { id: 'B' + (++db.seq), username: session.username, marketId, roundId: st.round.id, date: st.round.date, pkg: P.id,
        items: clean, gross, discount, total, win: 0, status: 'pending', note: (note || '').slice(0, 50), at: Date.now() };
      db.bills.unshift(bill);
      addTx(session.username, 'bet', -total, bill.id, m.n);
      save();
      return ok(bill);
    },

    async cancelBill(id) {
      await wait();
      const b = db.bills.find(x => x.id === id && session && x.username === session.username);
      if (!b) return fail('ไม่พบบิล');
      if (b.status !== 'pending') return fail('บิลนี้ยกเลิกไม่ได้');
      const r = roundById(b.roundId);
      if (!r || Date.now() >= r.closeAt) return fail('เลยเวลาปิดรับแล้ว ยกเลิกไม่ได้');
      b.status = 'cancelled';
      const u = user(); u.balance = +(u.balance + b.total).toFixed(2);
      addTx(session.username, 'refund', b.total, b.id, 'ยกเลิกบิล');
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

    // ใช้ตอนพัฒนา: ล้างข้อมูลจำลองทั้งหมด
    resetDemo() { db = seed(); save(); session = null; saveSession(); }
  };
})();
