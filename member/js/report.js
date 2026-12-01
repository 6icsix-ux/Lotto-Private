// ===== หน้าบัญชีการเงิน: งบดุล / รายงานสรุป (report.html) =====
{
const D = window.LOTTO_DATA, A = window.API, T = A.time, U = window.UI;
const { $, $$, esc, pad, money, DAYS, fmtDate, fmtDT, perTxt, hms, grad, sum, wlCls, wlTxt, STATUS, IDLE_MIN, toast, modal, pillset, billDetail, refreshMe } = U;
const V = $('#view');
let repTab = 'bal', repRange = 'today';
const RANGES = { today: 'วันนี้', week: '7 วัน', month: '30 วัน', all: 'ทั้งหมด' };
const rangeFrom = r => r === 'all' ? 0 : T.epoch(r === 'today' ? T.dateStr() : T.addDays(T.dateStr(), r === 'week' ? -6 : -29), '00:00');
async function render() {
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
  const me = U.me();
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
    const t = e.target.closest('[data-rtab]'); if (t) { repTab = t.dataset.rtab; return render(); }
    const p = e.target.closest('[data-pill]'); if (p) { repRange = p.dataset.v; return render(); }
    const rd = e.target.closest('[data-round]'); if (rd) return roundDetail(map[rd.dataset.round]);
    if (repTab === 'sum') onSummaryClick(e);
  };
  V.onchange = e => { if (repTab === 'sum') onSummaryChange(e); };
}
// ---------- รายงานสรุป: ค้นหาตามช่วงวันที่ + ตลาด ----------
const sumDraft = { from: null, to: null, mk: new Set(D.MARKETS.map(m => m.id)), open: new Set() }; // เลือกทั้งหมดอยู่ → ย่อทุกกลุ่มไว้ก่อน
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
  const groups = D.GROUPS.map(g => {
    const ms = D.MARKETS.filter(m => m.g === g.id && !m.stop), n = ms.filter(m => d.mk.has(m.id)).length, open = d.open.has(g.id);
    return `<div class="mkgroup"><div class="mkhead"><label class="check"><input type="checkbox" data-mkg="${g.id}" ${n === ms.length ? 'checked' : ''} ${n && n < ms.length ? 'data-ind="1"' : ''}> ${g.title}</label>
        <span class="mut small">${n}/${ms.length}</span><button class="ibtn" data-mktoggle="${g.id}" aria-label="${open ? 'ย่อ' : 'ขยาย'}">${open ? '▴' : '▾'}</button></div>
      ${open ? `<div class="mklist">${ms.map(m => `<label class="check"><input type="checkbox" data-mk="${m.id}" ${d.mk.has(m.id) ? 'checked' : ''}> ${m.n}</label>`).join('')}</div>` : ''}</div>`;
  }).join('');
  // ยังไม่กดค้นหา → ยังไม่แสดงตาราง (ไม่แสดงอัตโนมัติ)
  const A2 = sumApplied || { from: d.from, to: d.to, mk: new Set() }, f = A2.from <= A2.to ? A2 : { ...A2, from: A2.to, to: A2.from };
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
    </div>` + (!sumApplied ? `<div class="empty sumwait">เลือกช่วงวันที่และตลาด แล้วกด <b>ค้นหา</b> เพื่อดูรายงานสรุป</div>` : `
    <p class="mut small" style="margin:14px 0 0">ผลการค้นหา: งวดวันที่ ${fmtDate(f.from)}${f.from !== f.to ? ' – ' + fmtDate(f.to) : ''} · ${A2.mk.size === D.MARKETS.length ? 'ทุกตลาด' : A2.mk.size + ' ตลาด'}</p>
    <div class="scroll" style="margin-top:8px"><table class="stack"><thead><tr><th>ตลาด</th><th class="right">บิล</th><th class="right">ยอดแทง</th><th class="right">ส่วนลด</th><th class="right">จ่ายจริง</th><th class="right">ถูกรางวัล</th><th class="right">ได้/เสีย</th><th class="right">คงค้าง</th></tr></thead><tbody>
      ${mk.map(x => `<tr><td data-l="ตลาด"><span class="dot" style="background:${UI.mcolor(x.m)};box-shadow:0 0 8px ${UI.mcolor(x.m)}"></span>${x.m.n}</td><td data-l="บิล" class="right">${x.n}</td>
        <td data-l="ยอดแทง" class="right num">${money(x.gross)}</td><td data-l="ส่วนลด" class="right num ok">${money(x.disc)}</td><td data-l="จ่ายจริง" class="right num">${money(x.net)}</td>
        <td data-l="ถูกรางวัล" class="right num ok">${money(x.win)}</td><td data-l="ได้/เสีย" class="right num ${wlCls(x.wl)}">${wlTxt(x.wl)}</td><td data-l="คงค้าง" class="right num pri">${money(x.pend)}</td></tr>`).join('')
        || '<tr><td colspan="8" class="empty">ไม่พบรายการตามเงื่อนไขที่เลือก</td></tr>'}
      </tbody>${mk.length ? `<tfoot><tr><td data-l="">รวม</td><td data-l="บิล" class="right">${mk.reduce((s, x) => s + x.n, 0)}</td><td data-l="ยอดแทง" class="right num">${money(tot('gross'))}</td>
        <td data-l="ส่วนลด" class="right num ok">${money(tot('disc'))}</td><td data-l="จ่ายจริง" class="right num">${money(tot('net'))}</td><td data-l="ถูกรางวัล" class="right num ok">${money(tot('win'))}</td>
        <td data-l="ได้/เสีย" class="right num ${wlCls(tot('wl'))}">${wlTxt(tot('wl'))}</td><td data-l="คงค้าง" class="right num pri">${money(tot('pend'))}</td></tr></tfoot>` : ''}</table></div>
    <p class="mut small" style="margin:8px 0 0">ได้/เสีย นับเฉพาะบิลที่ออกผลแล้ว · คงค้าง = บิลที่ยังรอผล</p>`);
}
function onSummaryClick(e) {
  const d = sumDraft, b = e.target.closest('button'); if (!b) return;
  if (b.dataset.qr) { [d.from, d.to] = quickRange(b.dataset.qr); return render(); }
  if (b.dataset.mkall) {
    const all = b.dataset.mkall === '1';
    d.mk = all ? new Set(D.MARKETS.map(m => m.id)) : new Set();
    if (all) d.open = new Set(); // เลือกทั้งหมด → ปิดดรอปดาวน์ทุกกลุ่ม
    return render();
  }
  if (b.dataset.mkexp) { d.open = b.dataset.mkexp === '1' ? new Set(D.GROUPS.map(g => g.id)) : new Set(); return render(); }
  if (b.dataset.mktoggle) { const g = b.dataset.mktoggle; d.open.has(g) ? d.open.delete(g) : d.open.add(g); return render(); }
  if (b.dataset.search) {
    if (!d.mk.size) return toast('เลือกตลาดอย่างน้อย 1 ตลาด', true);
    if (!d.from || !d.to) return toast('เลือกช่วงวันที่ก่อน', true);
    sumApplied = { from: d.from, to: d.to, mk: new Set(d.mk) };
    return render();
  }
}
function onSummaryChange(e) {
  const d = sumDraft, el = e.target;
  if (el.id === 'sFrom') d.from = el.value;
  else if (el.id === 'sTo') d.to = el.value;
  else if (el.dataset.mk) { el.checked ? d.mk.add(el.dataset.mk) : d.mk.delete(el.dataset.mk); }
  else if (el.dataset.mkg) { D.MARKETS.filter(m => m.g === el.dataset.mkg).forEach(m => el.checked ? d.mk.add(m.id) : d.mk.delete(m.id)); }
  else return;
  render();
}
function roundDetail(x) {
  if (!x) return;
  const m = A.market(x.marketId), res = A.resultOf(A.roundById(x.roundId));
  modal(`ได้/เสีย · ${m.n}`, `<p style="margin:0 0 6px">งวด ${perTxt(x.date)}</p>
    ${res ? `<p style="margin:0 0 10px">ผล: 3 ตัวบน <b>${res.top3}</b> · 2 ตัวบน <b>${res.top3.slice(1)}</b> · 2 ตัวล่าง <b>${res.bottom2}</b></p>` : ''}
    <div class="scroll"><table class="small"><thead><tr><th>บิล</th><th>เวลา</th><th class="right">ยอดแทง</th><th class="right">จ่ายจริง</th><th class="right">ถูกรางวัล</th><th class="right">ได้/เสีย</th></tr></thead><tbody>
    ${x.bills.map(b => `<tr class="rowlink" data-rb="${b.id}" tabindex="0"><td><b>${b.id}</b></td><td class="num">${fmtDT(b.at).slice(-5)}</td><td class="right num">${money(b.gross ?? b.total)}</td>
      <td class="right num">${money(b.total)}</td><td class="right num ok">${money(b.win)}</td><td class="right num ${wlCls(b.win - b.total)}">${wlTxt(+(b.win - b.total).toFixed(2))}</td></tr>`).join('')}
    </tbody><tfoot><tr><td colspan="5">รวมงวดนี้</td><td class="right num ${wlCls(x.wl)}"><b>${wlTxt(x.wl)}</b></td></tr></tfoot></table></div>
    <p class="mut small" style="margin:8px 0 0">คลิกที่บิลเพื่อดูรายละเอียด</p>`);
  $('#dBody').onclick = e => { const r = e.target.closest('[data-rb]'); if (r) billDetail(x.bills.find(b => b.id === r.dataset.rb)); };
}

U.start('report', render);
}
