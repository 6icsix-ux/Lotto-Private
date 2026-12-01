// ===== API ระบบจริง (Supabase) · ใช้ร่วมกันทั้ง 3 ส่วน: member / agent / admin =====
// ชื่อฟังก์ชันและรูปแบบข้อมูลเหมือน api-mock.js ทุกตัว หน้าเว็บจึงไม่ต้องแก้
// ทุกฟังก์ชัน async คืน { ok, data } หรือ { ok:false, error } · สิทธิ์จริงตรวจที่ฐานข้อมูล (RLS + ฟังก์ชัน)
// ฟังก์ชันแบบ sync (market, roundById, resultOf, riskNumbers, rateOf …) อ่านจากข้อมูลที่โหลดไว้ตอน init()
// เครดิตในระบบเป็นเครดิตเล่น ไม่ใช่เงินจริง
(function () {
  const CFG = window.LOTTO_CONFIG || {};
  if (CFG.mode !== 'live') return;
  const D = window.LOTTO_DATA;
  const BKK = 7 * 3600e3;
  const r2 = n => +(+n).toFixed(2);
  const isNum = (n, d) => new RegExp('^\\d{' + d + '}$').test(n);
  const EMAIL = u => u + '@users.luckyboard.local';

  const PORTAL = document.documentElement.dataset.portal || 'member';
  const ROLE_NAME = { owner: 'เจ้าของเว็บ', agent: 'เอเย่นต์', admin: 'แอดมิน', member: 'สมาชิก' };
  const PORTAL_ROLES = { member: ['member', 'owner'], agent: ['agent', 'owner'], admin: ['admin', 'owner'] };
  const PORTAL_NAME = { member: 'สมาชิก', agent: 'เอเย่นต์', admin: 'แอดมิน' };

  const T = {
    bkk: (ms = Date.now()) => new Date(ms + BKK),
    dateStr: (ms = Date.now()) => new Date(ms + BKK).toISOString().slice(0, 10),
    epoch: (dateStr, hhmm) => Date.parse(dateStr + 'T' + hhmm + ':00Z') - BKK,
    dow: dateStr => new Date(dateStr + 'T00:00:00Z').getUTCDay(),
    addDays: (dateStr, n) => new Date(Date.parse(dateStr + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10)
  };

  const ok = data => ({ ok: true, data });
  const fail = error => ({ ok: false, error });
  // ข้อความ error จากฐานข้อมูล (RAISE) เป็นภาษาไทยอยู่แล้ว · แปลข้อความมาตรฐานของ Supabase
  const errText = e => {
    const m = (e && (e.message || e.error_description || e.error)) || String(e || 'เกิดข้อผิดพลาด');
    if (/Invalid login credentials/i.test(m)) return 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง';
    if (/JWT|not authenticated|session/i.test(m)) return 'กรุณาเข้าสู่ระบบใหม่';
    if (/Failed to fetch|NetworkError|network/i.test(m)) return 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ลองใหม่อีกครั้ง';
    if (/row-level security|permission denied/i.test(m)) return 'ไม่มีสิทธิ์';
    return m;
  };
  // เรียก supabase แล้วแปลงเป็น { ok, data }
  const run = async (p, map = x => x) => { try { const { data, error } = await p; return error ? fail(errText(error)) : ok(map(data)); } catch (e) { return fail(errText(e)); } };

  if (!window.supabase || !CFG.url || !CFG.key) {
    console.error('ไม่พบ supabase-js หรือค่าตั้งใน config.js');
  }
  // session เก็บใน sessionStorage: ปิดแท็บ/เบราว์เซอร์ = ต้องล็อกอินใหม่
  const sb = window.supabase && window.supabase.createClient(CFG.url, CFG.key, {
    auth: { storage: window.sessionStorage, storageKey: 'lotto-auth', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
  });

  // ---------- การเข้าใช้แยกต่อส่วน: ล็อกอินที่ /admin/ ไม่ได้ทำให้เข้า /member/ ได้ ----------
  const pkey = p => 'lotto-live-' + p;
  const ss = {
    get: k => { try { return JSON.parse(sessionStorage.getItem(k)); } catch (e) { return null; } },
    set: (k, v) => { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  let me = ss.get(pkey(PORTAL));            // { id, username, role, agentId, agentName, status }
  const hasAuth = () => { try { return !!sessionStorage.getItem('lotto-auth'); } catch (e) { return false; } };

  // ---------- ข้อมูลที่โหลดไว้ (cache) ----------
  const C = {
    rounds: new Map(),        // 'th_2026-12-01' → round
    byDb: new Map(),          // id ในฐานข้อมูล → round
    risk: new Map(),          // round key → { closed: {type: []}, half: {type: []} }
    users: new Map(),         // username → { id, username, role, agentId, status }
    names: new Map(),         // uuid → username
    rate: { line: null, parent: null, rows: [] },
    limits: []
  };
  const market = id => D.MARKETS.find(m => m.id === id);
  const RETIRED = { '3bottom': { id: '3bottom', name: '3 ตัวล่าง (ยกเลิกแล้ว)', digits: 3, retired: true } };
  const findType = id => D.BET_TYPES.find(b => b.id === id);
  const betType = id => findType(id) || RETIRED[id] || { id, name: id, digits: 0, retired: true };
  const one = x => Array.isArray(x) ? x[0] || null : x || null;

  // งวดจากฐานข้อมูล → รูปแบบที่หน้าเว็บใช้ (id = 'ตลาด_วันที่')
  function addRound(row) {
    if (!row) return null;
    const res = one(row.round_results);
    const key = row.market_id + '_' + row.round_date, closeAt = Date.parse(row.close_at);
    const r = { id: key, dbId: row.id, marketId: row.market_id, date: row.round_date, closeAt, status: row.status,
      resultAt: res ? Date.parse(res.announced_at) : closeAt + D.RESULT_DELAY_MIN * 60e3,
      result: res ? { top3: res.top3, bottom2: res.bottom2, first6: res.first6 || null, manual: true } : null };
    C.rounds.set(key, r); C.byDb.set(row.id, r);
    return r;
  }
  const ROUND_COLS = 'id, market_id, round_date, close_at, status, round_results(top3, bottom2, first6, announced_at)';
  async function loadRounds(q) {
    const { data, error } = await q;
    if (error) throw error;
    return (data || []).map(addRound);
  }
  const roundsBetween = (from, to) => loadRounds(sb.from('rounds').select(ROUND_COLS).gte('round_date', from).lte('round_date', to));

  const roundOf = (m, dateStr = T.dateStr()) => {
    if (!m || m.reopen || m.stop) return null;
    const r = C.rounds.get(m.id + '_' + dateStr);
    return r && r.status !== 'cancelled' ? r : null;
  };
  const roundById = id => { if (!id) return null; const r = C.rounds.get(id); return r && r.status !== 'cancelled' ? r : null; };
  const resultOf = r => (r && r.result) || null;

  const DAYN = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
  const daysText = d => d.length === 7 ? 'ทุกวัน' : d.join() === '1,2,3,4,5' ? 'วันจันทร์–ศุกร์' : 'วัน' + d.map(i => DAYN[i]).join(', ');
  function marketState(m, now = Date.now()) {
    if (m.stop) return { code: 'off', label: 'งดให้บริการ', sub: 'ตลาดนี้ปิดถาวร' };
    if (m.reopen) return { code: 'off', label: 'ตลาดปิด จะเปิดอีกครั้ง', sub: m.reopen };
    let r = roundOf(m);
    if (m.next) { const prev = roundOf(m, T.addDays(T.dateStr(), -1)); if (prev && (now < prev.closeAt || (!prev.result && now < prev.resultAt))) r = prev; }
    if (!r) return { code: 'off', label: 'วันนี้ไม่มีงวด', sub: 'เปิด' + daysText(m.days) };
    if (now < r.closeAt) return { code: 'open', round: r, left: Math.floor((r.closeAt - now) / 1000), label: 'เปิดรับแทงถึง' };
    if (!r.result) return { code: 'wait', round: r, label: 'ปิดรับแล้ว รอผล' };
    return { code: 'done', round: r, label: 'ออกผลแล้ว', result: r.result };
  }

  // ค่าตลาดที่เจ้าของเว็บแก้ (สถานะ / เวลาปิดรับ / ข้อความ) ทับข้อมูลใน data.js
  async function loadMarkets() {
    const { data, error } = await sb.from('markets').select('id, status, close_time, reopen_note');
    if (error) throw error;
    for (const row of data || []) {
      const m = market(row.id); if (!m) continue;
      m.close = String(row.close_time).slice(0, 5);
      m.status = row.status;
      m.stop = row.status === 'retired' ? 1 : undefined;
      m.reopen = row.status === 'paused' ? (row.reopen_note || 'ปิดชั่วคราว') : undefined;
    }
  }

  // ---------- สาย ----------
  const isOwner = () => !!me && me.role === 'owner';
  const OLKEY = 'lotto-owner-line';
  // เจ้าของเว็บในส่วนแอดมิน เลือกได้ว่าจะดูแลสายไหน
  const ownerLine = () => { let v = null; try { v = sessionStorage.getItem(OLKEY); } catch (e) {} const u = v && C.users.get(v); return u && ['agent', 'owner'].includes(u.role) ? v : me.username; };
  function myLine() {
    if (!me) return null;
    if (PORTAL === 'agent') return me.username;
    if (PORTAL === 'admin' && isOwner()) return ownerLine();
    return me.role === 'owner' || me.role === 'agent' ? me.username : me.agentName;
  }
  // uuid ของสายปัจจุบัน (null = ให้ฐานข้อมูลใช้สายของผู้ล็อกอิน)
  function lineId() {
    if (!me) return null;
    const ln = myLine();
    if (ln === me.username) return me.id;
    if (ln === me.agentName) return me.agentId;
    return (C.users.get(ln) || {}).id || null;
  }
  const nameOf = id => id === me?.id ? me.username : id === me?.agentId ? me.agentName : C.names.get(id) || String(id || '').slice(0, 8);
  const idOf = name => name === me?.username ? me.id : (C.users.get(name) || {}).id;

  // ---------- อัตราจ่าย (ตามลำดับเดียวกับฐานข้อมูล effective_rate) ----------
  const pkgBase = id => D.PACKAGES.find(p => p.id === id) || D.PACKAGES[0];
  function ownRate(agentId, pkgId, type, marketId) {
    const list = C.rate.rows.filter(x => x.agent === agentId && x.pkg === pkgId && x.type === type);
    const hit = list.find(x => x.market === marketId) || list.find(x => !x.market);
    return hit ? [+hit.rate, +hit.disc] : null;
  }
  // อัตราที่ใช้จริงของสาย (รองรับสายของผู้ล็อกอิน และ agent แม่ของสาย)
  function effRate(agentId, pkgId, type, marketId) {
    const parent = agentId === C.rate.line ? C.rate.parent : null;
    const cap = parent ? effRate(parent, pkgId, type, marketId) : null;
    const v = ownRate(agentId, pkgId, type, marketId) || cap || pkgBase(pkgId).rates[type];
    return cap ? [Math.min(v[0], cap[0]), Math.min(v[1], cap[1])] : v;
  }
  const rateOf = (agentName, pkgId, type, marketId) => effRate(idOf(agentName) || C.rate.line, pkgId, type, marketId || null);
  function pkg(id, marketId) {
    const P = pkgBase(id);
    if (!C.rate.line) return P;
    return { ...P, rates: Object.fromEntries(D.BET_TYPES.map(t => [t.id, effRate(C.rate.line, P.id, t.id, marketId)])) };
  }
  const rateCap = (pkgId, type, marketId) => C.rate.parent && C.rate.line === me?.id ? effRate(C.rate.parent, pkgId, type, marketId || null) : null;
  async function loadRates() {
    const { data, error } = await sb.rpc('rate_context');
    if (error) throw error;
    C.rate = { line: data?.line || null, parent: data?.parent || null, rows: data?.rows || [] };
  }
  function limitOf(agent, type, marketId, number) {
    const l = C.limits.filter(x => x.type === type);
    const hit = l.find(x => x.market === marketId && x.number === number) || l.find(x => !x.market && x.number === number)
      || l.find(x => x.market === marketId && !x.number) || l.find(x => !x.market && !x.number);
    return hit ? hit.max : null;
  }

  // ---------- เลขปิดรับ / เลขจ่ายครึ่ง ของสายปัจจุบัน ----------
  function riskNumbers(r) {
    const x = r && C.risk.get(r.id), out = {};
    for (const t of D.BET_TYPES) out[t.id] = { closed: [...(x?.closed[t.id] || [])].sort(), half: [...(x?.half[t.id] || [])].sort() };
    return out;
  }
  async function loadRisk(rounds) {
    const ids = rounds.filter(Boolean).map(r => r.dbId);
    if (!ids.length) return;
    const lid = lineId();
    let qc = sb.from('closed_numbers').select('agent_id, round_id, bet_type_id, number').in('round_id', ids);
    let qh = sb.from('half_numbers').select('agent_id, round_id, bet_type_id, number').in('round_id', ids);
    if (lid) { qc = qc.eq('agent_id', lid); qh = qh.eq('agent_id', lid); }
    const [c, h] = await Promise.all([qc, qh]);
    for (const r of rounds) if (r) C.risk.set(r.id, { closed: {}, half: {} });
    for (const [res, k] of [[c, 'closed'], [h, 'half']]) {
      if (res.error) continue;                          // แอดมินอ่านเลขจ่ายครึ่งไม่ได้ ไม่เป็นไร
      for (const x of res.data) { const r = C.byDb.get(x.round_id); if (r) (C.risk.get(r.id)[k][x.bet_type_id] ||= []).push(x.number); }
    }
  }

  // ---------- ผู้ใช้ ----------
  async function loadProfile() {
    const { data: s } = await sb.auth.getSession();
    const uid = s?.session?.user?.id; if (!uid) return null;
    const { data, error } = await sb.from('profiles').select('id, username, role, agent_id, status').eq('id', uid).single();
    if (error || !data) return null;
    let agentName = null;
    if (data.agent_id) { const r = await sb.rpc('my_summary'); agentName = one(r.data)?.agent || null; }
    return { id: data.id, username: data.username, role: data.role, agentId: data.agent_id, agentName, status: data.status };
  }
  async function loadUsers() {
    if (!me || !['agent', 'owner'].includes(me.role)) return;
    const { data, error } = await sb.from('profiles').select('id, username, role, agent_id, status');
    if (error) return;
    C.users.clear();
    for (const u of data) C.names.set(u.id, u.username);
    for (const u of data) C.users.set(u.username, { id: u.id, username: u.username, role: u.role, agentId: u.agent_id, agent: u.agent_id ? C.names.get(u.agent_id) || null : null, status: u.status });
  }
  const userRow = u => ({ id: u.id, username: u.username, role: u.role, roleName: u.role === 'agent' && u.agent ? 'เอเย่นต์ลูก' : ROLE_NAME[u.role],
    agent: u.agent || null, status: u.status, sub: u.role === 'agent' && !!u.agent, balance: +u.balance, usedToday: +u.used_today,
    created: Date.parse(u.created_at), members: u.members, pending: +u.pending });
  const can = (...roles) => !!me && me.status === 'active' && roles.includes(me.role) && PORTAL !== 'member'
    && (PORTAL === 'admin' ? ['admin', 'owner'].includes(me.role) : ['agent', 'owner'].includes(me.role));
  async function callFn(body) {
    try {
      const { data, error } = await sb.functions.invoke('manage-user', { body });
      if (error) return fail(/not found|404|Failed to send/i.test(error.message || '') ? 'ยังไม่ได้ติดตั้ง Edge Function manage-user' : errText(error));
      return data && data.ok ? ok(data) : fail((data && data.error) || 'เกิดข้อผิดพลาด');
    } catch (e) { return fail(errText(e)); }
  }
  async function findUserRow(name) {
    const r = await API.listUsers();
    return r.ok ? r.data.find(u => u.username === name) || null : null;
  }

  // ---------- บิล / สมุดบัญชี ----------
  const BILL_COLS = 'id, code, user_id, agent_id, package_id, gross, discount, total, win, status, note, created_at, cancelled_at, cancelled_by, cancel_reason, bill_items(id, bet_type_id, number, amount, rate, half, discount, win), rounds(' + ROUND_COLS + ')';
  function billRow(b) {
    const r = addRound(b.rounds) || {};
    return { id: b.code, dbId: b.id, username: nameOf(b.user_id), agent: nameOf(b.agent_id), marketId: r.marketId, roundId: r.id, date: r.date, pkg: b.package_id,
      items: (b.bill_items || []).sort((a, c) => a.id - c.id).map(i => ({ type: i.bet_type_id, number: i.number, amount: +i.amount, rate: +i.rate, half: i.half, discount: +i.discount, win: +i.win })),
      gross: +b.gross, discount: +b.discount, total: +b.total, win: +b.win, status: b.status, note: b.note, at: Date.parse(b.created_at), result: r.result || null,
      cancelledAt: b.cancelled_at ? Date.parse(b.cancelled_at) : null, cancelledBy: b.cancelled_by ? nameOf(b.cancelled_by) : null, cancelReason: b.cancel_reason || null };
  }
  // ดึงทีละหน้า (สูงสุด 1,000 แถวต่อครั้ง) · ย้อนหลังไม่เกิน days วัน
  async function pages(build, days = 62, cap = 20000) {
    const since = new Date(Date.now() - days * 864e5).toISOString(), out = [];
    for (let from = 0; from < cap; from += 1000) {
      const { data, error } = await build().gte('created_at', since).order('created_at', { ascending: false }).range(from, from + 999);
      if (error) throw error;
      out.push(...data);
      if (data.length < 1000) break;
    }
    return out;
  }
  const txRow = (t, username) => ({ id: 'T' + t.id, username, type: t.kind, amount: +t.amount, balanceAfter: +t.balance_after, ref: t.bills?.code || '',
    note: t.note, by: nameOf(t.created_by), at: Date.parse(t.created_at) });

  let meCache = null;
  async function meData() {
    const { data, error } = await sb.rpc('my_summary');
    if (error) throw error;
    const s = one(data); if (!s) throw new Error('กรุณาเข้าสู่ระบบ');
    let start = 0;
    if (PORTAL === 'member') {
      const t = await sb.from('credit_tx').select('amount').eq('user_id', me.id).eq('kind', 'adjust');
      start = r2((t.data || []).reduce((a, x) => a + +x.amount, 0));
    }
    meCache = { username: s.username, role: s.role, level: ROLE_NAME[s.role], status: s.status === 'active' ? 'ปกติ' : 'ระงับ',
      agent: s.agent, balance: +s.balance, usedToday: +s.used_today, portal: PORTAL, start };
    return meCache;
  }

  // ================= Public API =================
  const API = {
    LIVE: true,
    time: T, market, betType, pkg, marketState, roundById, resultOf, riskNumbers, rateOf, limitOf,
    PORTAL, PORTAL_NAME, ROLE_NAME,
    lines: () => [...C.users.values()].filter(u => u.role === 'agent' || u.role === 'owner')
      .map(u => ({ username: u.username, role: u.role, parent: u.role === 'agent' ? u.agent : null })).sort((a, b) => a.username.localeCompare(b.username)),
    myRateCap: (pkgId, type, marketId) => rateCap(pkgId, type, marketId),
    isTopAgent: () => !!me && (me.role === 'owner' || (me.role === 'agent' && !me.agentId)),
    currentLine: () => myLine(),
    setOwnerLine(name) { try { sessionStorage.setItem(OLKEY, name); } catch (e) {} },

    // โหลดข้อมูลตั้งต้นของหน้า (UI.start เรียกก่อนสร้างหน้า) · false = session หมดอายุ
    async init() {
      if (!sb) return false;
      try {
        const p = await loadProfile();
        if (!p || p.status !== 'active' || !PORTAL_ROLES[PORTAL].includes(p.role)) return false;
        me = p; ss.set(pkey(PORTAL), me);
        await loadUsers();
        const today = T.dateStr();
        const [rounds] = await Promise.all([roundsBetween(T.addDays(today, -1), T.addDays(today, 1)), loadMarkets(), loadRates()]);
        await loadRisk(rounds.filter(r => r.status === 'open'));
        return true;
      } catch (e) { console.error(e); return false; }
    },

    // ---------- เข้าสู่ระบบ ----------
    async login(username, password) {
      if (!sb) return fail('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้');
      const name = (username || '').trim().toLowerCase();
      if (!/^[a-z0-9_]{3,20}$/.test(name) || !password) return fail('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
      const { error } = await sb.auth.signInWithPassword({ email: EMAIL(name), password });
      if (error) return fail(errText(error));
      const p = await loadProfile();
      if (!p) { await sb.auth.signOut(); return fail('ไม่พบข้อมูลผู้ใช้'); }
      if (p.status !== 'active') { await sb.auth.signOut(); return fail('บัญชีนี้ถูกระงับ'); }
      if (!PORTAL_ROLES[PORTAL].includes(p.role)) { await sb.auth.signOut(); ['member', 'agent', 'admin'].forEach(x => ss.set(pkey(x), null)); return fail(`บัญชีนี้ไม่มีสิทธิ์เข้าส่วน${PORTAL_NAME[PORTAL]}`); }
      // ผู้ใช้คนใหม่ในแท็บนี้: ล้างการเข้าใช้ส่วนอื่นของผู้ใช้คนก่อน
      for (const x of ['member', 'agent', 'admin']) { const o = ss.get(pkey(x)); if (o && o.id !== p.id) ss.set(pkey(x), null); }
      me = p; ss.set(pkey(PORTAL), me);
      return ok(await meData());
    },
    logout() {
      ss.set(pkey(PORTAL), null);
      me = null;
      if (!['member', 'agent', 'admin'].some(x => ss.get(pkey(x)))) { try { sb && sb.auth.signOut(); } catch (e) {} try { sessionStorage.removeItem('lotto-auth'); } catch (e) {} }
    },
    isLoggedIn: () => !!me && hasAuth() && me.status === 'active' && PORTAL_ROLES[PORTAL].includes(me.role),
    switchPortal(target) {
      if (!isOwner() || !PORTAL_ROLES[target]) return false;
      ss.set(pkey(target), me);
      return true;
    },
    async me() { if (!me) return fail('กรุณาเข้าสู่ระบบ'); try { return ok(await meData()); } catch (e) { return fail(errText(e)); } },
    async changePassword(oldPw, newPw) {
      if (!me) return fail('กรุณาเข้าสู่ระบบ');
      if (!newPw || newPw.length < 4) return fail('รหัสผ่านใหม่ต้องมีอย่างน้อย 4 ตัวอักษร');
      const chk = await sb.auth.signInWithPassword({ email: EMAIL(me.username), password: oldPw });
      if (chk.error) return fail('รหัสผ่านเดิมไม่ถูกต้อง');
      return run(sb.auth.updateUser({ password: newPw }), () => true);
    },

    // ---------- member ----------
    async listMarkets() {
      try { const t = T.dateStr(); await roundsBetween(T.addDays(t, -1), t); } catch (e) {}
      return ok(D.MARKETS.map(m => ({ ...m, state: marketState(m) })));
    },
    async placeBill(marketId, pkgId, items, note) {
      if (!me) return fail('กรุณาเข้าสู่ระบบ');
      const m = market(marketId), st = m && marketState(m);
      if (!st || st.code !== 'open') return fail('ตลาดนี้ปิดรับแทงแล้ว');
      if (!items || !items.length) return fail('ยังไม่มีรายการแทง');
      const p = (items || []).map(it => ({ type: it.type, number: String(it.number), amount: Number(it.amount) }));
      const r = await run(sb.rpc('place_bill', { p_market: marketId, p_package: pkgId, p_items: p, p_note: (note || '').slice(0, 50) }));
      if (!r.ok) return r;
      const b = await sb.from('bills').select(BILL_COLS).eq('id', one(r.data).id).single();
      return b.error ? ok({ id: one(r.data).code }) : ok(billRow(b.data));
    },
    // ยกเลิกบิล (ไม่ลบ): สมาชิก = บิลตัวเอง · เอเย่นต์ = บิลในสาย · เจ้าของเว็บ = ทุกบิล · ก่อนหวยปิดเท่านั้น
    async cancelBill(id, reason) {
      const b = await sb.from('bills').select('id').eq('code', id).maybeSingle();
      if (b.error || !b.data) return fail('ไม่พบบิล');
      return run(sb.rpc('cancel_bill', { p_bill: b.data.id, p_reason: (reason || '').trim().slice(0, 100) || null }), x => ({ id, status: one(x)?.status }));
    },
    async listBills() {
      if (!me) return fail('กรุณาเข้าสู่ระบบ');
      try { return ok((await pages(() => sb.from('bills').select(BILL_COLS).eq('user_id', me.id), 120)).map(billRow)); } catch (e) { return fail(errText(e)); }
    },
    async listTx() {
      if (!me) return fail('กรุณาเข้าสู่ระบบ');
      try { return ok((await pages(() => sb.from('credit_tx').select('*, bills(code)').eq('user_id', me.id), 120)).map(t => txRow(t, me.username))); } catch (e) { return fail(errText(e)); }
    },
    async listResults(dateStr) {
      try { await roundsBetween(dateStr, dateStr); } catch (e) { return fail(errText(e)); }
      return ok(D.MARKETS.filter(m => !m.stop).map(m => { const r = C.rounds.get(m.id + '_' + dateStr) || null; return { market: m, round: r && r.status !== 'cancelled' ? r : null, result: resultOf(r) }; }));
    },
    // ผลย้อนหลังของตลาด (หน้าตรวจรางวัลเรียกก่อนแสดงประวัติ)
    async preloadHistory(marketId, n = 15) {
      try { await loadRounds(sb.from('rounds').select(ROUND_COLS).eq('market_id', marketId).eq('status', 'resulted').order('round_date', { ascending: false }).limit(n)); } catch (e) {}
      return ok(true);
    },
    async todayRounds(dateStr = T.dateStr()) {
      try { await roundsBetween(T.addDays(dateStr, -1), dateStr); } catch (e) { return fail(errText(e)); }
      const now = Date.now();
      const list = D.MARKETS.filter(m => !m.stop && !m.reopen).map(m => {
        let r = roundOf(m, dateStr);
        if (m.next && dateStr === T.dateStr()) { const st = marketState(m); if (st.round) r = st.round; }
        if (!r) return null;
        return { market: m, round: r, result: r.result, code: now < r.closeAt ? 'open' : r.result ? 'done' : 'wait' };
      }).filter(Boolean);
      try { await loadRisk(list.filter(x => x.code === 'open').map(x => x.round)); } catch (e) {}
      return ok(list);
    },

    // ---------- ผู้ใช้ ----------
    async listUsers() {
      if (!can('agent', 'owner')) return fail('ไม่มีสิทธิ์');
      const all = PORTAL === 'admin' && isOwner();
      const r = await run(sb.rpc('list_users', { p_all: all }), rows => rows.map(userRow));
      if (r.ok) for (const u of r.data) { C.names.set(u.id, u.username); if (!C.users.has(u.username)) C.users.set(u.username, { id: u.id, username: u.username, role: u.role, agent: u.agent, status: u.status }); }
      return r;
    },
    async createUser({ username, password, role = 'member', agent = null, credit: startCredit = 0 }) {
      if (!can('agent', 'owner')) return fail('ไม่มีสิทธิ์');
      const name = (username || '').trim().toLowerCase();
      if (!/^[a-z0-9_]{3,20}$/.test(name)) return fail('ชื่อผู้ใช้ใช้ a-z 0-9 _ ความยาว 3–20 ตัว');
      if (!password || password.length < 4) return fail('รหัสผ่านต้องมีอย่างน้อย 4 ตัวอักษร');
      const r = await callFn({ action: 'create', portal: PORTAL, username: name, password, role, agent });
      if (!r.ok) return r;
      if (+startCredit > 0 && r.data.id) await sb.rpc('adjust_credit', { p_user: r.data.id, p_amount: r2(startCredit), p_note: 'เครดิตเริ่มต้น' });
      await loadUsers();
      const row = await findUserRow(name);
      return ok(row || { username: name, role });
    },
    async updateUser(name, { status, agent, role, password }) {
      const id = idOf(name);
      if (!id) return fail('ไม่มีสิทธิ์จัดการผู้ใช้นี้');
      if (name === me.username && status === 'suspended') return fail('ระงับบัญชีตัวเองไม่ได้');
      if (password) { if (password.length < 4) return fail('รหัสผ่านต้องมีอย่างน้อย 4 ตัวอักษร'); const r = await callFn({ action: 'password', username: name, password }); if (!r.ok) return r; }
      if (PORTAL === 'admin' && isOwner() && (role || agent !== undefined)) {
        const cur = C.users.get(name) || {};
        const nr = role || cur.role, na = agent !== undefined ? agent : cur.agent;
        const aid = na ? idOf(na) : null;
        if (na && !aid) return fail('ไม่พบเอเย่นต์ที่เลือก');
        const r = await run(sb.rpc('admin_set_user', { p_user: id, p_role: nr, p_agent: aid, p_status: status || cur.status || 'active' }));
        if (!r.ok) return r;
        await loadUsers();
      } else if (status) {
        const r = await run(sb.rpc('set_user_status', { p_user: id, p_status: status }));
        if (!r.ok) return r;
      }
      return ok(await findUserRow(name));
    },
    async adjustCredit(name, amount, note) {
      const id = idOf(name); amount = r2(amount);
      if (!id) return fail('ไม่มีสิทธิ์ปรับเครดิตผู้ใช้นี้');
      if (!amount) return fail('ใส่จำนวนที่ไม่ใช่ 0');
      return run(sb.rpc('adjust_credit', { p_user: id, p_amount: amount, p_note: note || (amount > 0 ? 'เพิ่มเครดิต' : 'ลดเครดิต') }), v => +v);
    },
    async userTx(name) {
      const id = idOf(name); if (!id) return fail('ไม่มีสิทธิ์');
      return run(sb.from('credit_tx').select('*, bills(code)').eq('user_id', id).order('created_at', { ascending: false }).limit(100), rows => rows.map(t => txRow(t, name)));
    },

    // ---------- agent: บิลในสาย / อัตราจ่าย / ยอดรับ / เลขจ่ายครึ่ง ----------
    async lineBills() {
      if (!can('agent', 'owner')) return fail('ไม่มีสิทธิ์');
      const lid = lineId();
      try { return ok((await pages(() => sb.from('bills').select(BILL_COLS).eq('agent_id', lid))).map(billRow)); } catch (e) { return fail(errText(e)); }
    },
    async getRates() {
      if (!can('agent', 'owner')) return fail('ไม่มีสิทธิ์');
      try { await loadRates(); } catch (e) { return fail(errText(e)); }
      return ok({ list: C.rate.rows.filter(x => x.agent === me.id).map(x => ({ id: x.id, pkg: x.pkg, type: x.type, market: x.market, rate: +x.rate, disc: +x.disc })), defaults: D.PACKAGES });
    },
    async saveRates(pkgId, marketId, rows) {
      if (!can('agent', 'owner')) return fail('ไม่มีสิทธิ์');
      const mine = (await API.getRates()).data?.list || [];
      for (const [type, [rate, disc]] of Object.entries(rows)) {
        const bt = findType(type); if (!bt) continue;
        if (!(rate > 0)) return fail(`${bt.name}: อัตราจ่ายต้องมากกว่า 0`);
        if (!(disc >= 0 && disc <= 100)) return fail(`${bt.name}: ส่วนลดต้องอยู่ระหว่าง 0–100%`);
        const cap = rateCap(pkgId, type, marketId);
        if (cap && rate > cap[0]) return fail(`${bt.name}: จ่ายได้ไม่เกิน ${cap[0]} (อัตราที่เอเย่นต์แม่ให้)`);
        if (cap && disc > cap[1]) return fail(`${bt.name}: ส่วนลดได้ไม่เกิน ${cap[1]}% (ที่เอเย่นต์แม่ให้)`);
        const ex = mine.find(x => x.pkg === pkgId && x.type === type && (x.market || null) === (marketId || null));
        const vals = { rate: r2(rate), discount_pct: r2(disc), updated_at: new Date().toISOString() };
        const r = ex ? await run(sb.from('agent_rates').update(vals).eq('id', ex.id))
          : await run(sb.from('agent_rates').insert({ agent_id: me.id, package_id: pkgId, bet_type_id: type, market_id: marketId || null, ...vals }));
        if (!r.ok) return r;
      }
      try { await loadRates(); } catch (e) {}
      return ok(true);
    },
    async clearRates(pkgId, marketId) {
      if (!can('agent', 'owner')) return fail('ไม่มีสิทธิ์');
      let q = sb.from('agent_rates').delete().eq('agent_id', me.id).eq('package_id', pkgId);
      q = marketId ? q.eq('market_id', marketId) : q.is('market_id', null);
      const r = await run(q, () => true);
      try { await loadRates(); } catch (e) {}
      return r;
    },
    async getLimits() {
      if (!can('agent', 'owner')) return fail('ไม่มีสิทธิ์');
      const r = await run(sb.from('agent_limits').select('id, bet_type_id, market_id, number, max_total').eq('agent_id', me.id).order('id'),
        rows => rows.map(x => ({ id: x.id, type: x.bet_type_id, market: x.market_id, number: x.number, max: +x.max_total })));
      if (r.ok) C.limits = r.data;
      return r;
    },
    async saveLimit({ type, market: mk = null, number = null, max }) {
      if (!can('agent', 'owner')) return fail('ไม่มีสิทธิ์');
      const bt = findType(type);
      if (!bt) return fail('เลือกประเภท');
      if (number && !isNum(number, bt.digits)) return fail(`${bt.name} ต้องเป็นเลข ${bt.digits} หลัก`);
      if (!(+max >= 0)) return fail('ยอดรับต้องเป็น 0 ขึ้นไป (0 = ไม่รับ)');
      const list = (await API.getLimits()).data || [];
      const ex = list.find(x => x.type === type && (x.market || null) === (mk || null) && (x.number || null) === (number || null));
      const vals = { max_total: r2(max), updated_at: new Date().toISOString() };
      const r = ex ? await run(sb.from('agent_limits').update(vals).eq('id', ex.id).select().single())
        : await run(sb.from('agent_limits').insert({ agent_id: me.id, bet_type_id: type, market_id: mk || null, number: number || null, ...vals }).select().single());
      if (!r.ok) return r;
      await API.getLimits();
      return ok({ id: r.data.id, type, market: mk || null, number: number || null, max: r2(max) });
    },
    async deleteLimit(id) {
      if (!can('agent', 'owner')) return fail('ไม่มีสิทธิ์');
      const r = await run(sb.from('agent_limits').delete().eq('id', id).eq('agent_id', me.id), () => true);
      await API.getLimits();
      return r;
    },
    async setHalf(roundId, type, numbers) {
      if (!can('agent', 'owner')) return fail('ไม่มีสิทธิ์');
      const r = roundById(roundId); if (!r) return fail('ไม่พบงวด');
      const res = await run(sb.rpc('set_half_numbers', { p_round: r.dbId, p_type: type, p_numbers: numbers }));
      if (res.ok) { const x = C.risk.get(r.id) || { closed: {}, half: {} }; x.half[type] = res.data || []; C.risk.set(r.id, x); }
      return res;
    },
    async exposure(roundId) {
      if (!can('agent', 'owner')) return fail('ไม่มีสิทธิ์');
      const r = roundById(roundId); if (!r) return fail('ไม่พบงวด');
      return run(sb.rpc('agent_exposure', { p_round: r.dbId, p_line: lineId() }),
        rows => rows.map(x => ({ type: x.bet_type_id, number: x.number, bills: x.bills, total: +x.total, pay: +x.potential_pay, max: x.max_total == null ? null : +x.max_total })));
    },

    // ---------- เลขปิดรับ (agent / แอดมินของสาย / เจ้าของเว็บ) ----------
    async setClosed(roundId, type, numbers) {
      if (!can('agent', 'admin', 'owner')) return fail('ไม่มีสิทธิ์');
      const r = roundById(roundId); if (!r) return fail('ไม่พบงวด');
      if (Date.now() >= r.closeAt) return fail('งวดนี้ปิดรับแล้ว แก้เลขปิดรับไม่ได้');
      const res = await run(sb.rpc('set_closed_numbers', { p_round: r.dbId, p_type: type, p_numbers: numbers, p_line: isOwner() ? lineId() : null }));
      if (res.ok) { const x = C.risk.get(r.id) || { closed: {}, half: {} }; x.closed[type] = res.data || []; C.risk.set(r.id, x); }
      return res;
    },

    // ---------- เจ้าของเว็บ: ออกผล / ตลาด / สรุประบบ ----------
    async setResult(roundId, top3, bottom2, first6) {
      if (!isOwner() || PORTAL !== 'admin') return fail('สำหรับเจ้าของเว็บเท่านั้น');
      const r = roundById(roundId); if (!r) return fail('ไม่พบงวด');
      if (Date.now() < r.closeAt) return fail('ยังไม่ถึงเวลาปิดรับ');
      if (r.result) return fail('งวดนี้ออกผลแล้ว');
      if (!isNum(top3, 3) || !isNum(bottom2, 2)) return fail('3 ตัวบนต้องเป็นเลข 3 หลัก และ 2 ตัวล่างต้องเป็นเลข 2 หลัก');
      if (first6 && (!isNum(first6, 6) || first6.slice(3) !== top3)) return fail('รางวัลที่ 1 ต้องเป็นเลข 6 หลัก และ 3 ตัวท้ายตรงกับ 3 ตัวบน');
      const res = await run(sb.rpc('set_result', { p_round: r.dbId, p_top3: top3, p_bottom2: bottom2, p_first6: first6 || null }));
      if (res.ok) { try { await roundsBetween(r.date, r.date); } catch (e) {} }
      return res;
    },
    getAutoResult: () => false,
    async setAutoResult() { return fail('ระบบจริงออกผลโดยเจ้าของเว็บกรอกเองเท่านั้น'); },
    async updateMarket(id, { status, close, reopen }) {
      if (!isOwner() || PORTAL !== 'admin') return fail('สำหรับเจ้าของเว็บเท่านั้น');
      const m = market(id); if (!m) return fail('ไม่พบตลาด');
      if (close && !/^([01]\d|2[0-3]):[0-5]\d$/.test(close)) return fail('เวลาปิดรับไม่ถูกต้อง');
      const st = status || m.status || 'active';
      const r = await run(sb.rpc('set_market', { p_id: id, p_status: st, p_close: close || m.close, p_reopen: reopen !== undefined ? reopen : (m.reopen || null) }));
      if (!r.ok) return r;
      try { await loadMarkets(); const t = T.dateStr(); await roundsBetween(T.addDays(t, -1), T.addDays(t, 1)); } catch (e) {}
      return ok(market(id));
    },
    async adminStats() {
      if (!isOwner()) return fail('สำหรับเจ้าของเว็บเท่านั้น');
      return run(sb.rpc('admin_stats'), d => ({ ...d, grossToday: +d.grossToday, totalToday: +d.totalToday, winToday: +d.winToday, credit: +d.credit }));
    },
    resetDemo() {}
  };
  window.API = API;
})();
