// ===== หน้ารายการแทง (bills.html) =====
{
const D = window.LOTTO_DATA, A = window.API, T = A.time, U = window.UI;
const { $, $$, esc, pad, money, DAYS, fmtDate, fmtDT, perTxt, hms, grad, sum, wlCls, wlTxt, STATUS, IDLE_MIN, toast, modal, pillset, billDetail, refreshMe } = U;
const V = $('#view');
let billF = { range: 'today', status: 'all', market: 'all' };
const inRange = (ms, range) => range === 'all' || (range === 'today' ? T.dateStr(ms) === T.dateStr() : Date.now() - ms < 7 * 864e5);
async function render() {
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
      <div class="mghead" style="background:${grad(m)}">${U.flag(m)}<b class="grow">${m.n}</b>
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
    ${list.length ? groups : '<div class="empty">ไม่มีรายการในช่วงนี้ — <a href="home.html">ไปแทงหวย</a></div>'}
  </section>`;
  V.onclick = async e => {
    const p = e.target.closest('[data-pill]');
    if (p) { billF[p.dataset.pill] = p.dataset.v; return render(); }
    const c = e.target.closest('[data-cancel]');
    if (!c) { const v = e.target.closest('[data-bill]'); if (v) return billDetail(r.data.find(b => b.id === v.dataset.bill), render); }
    if (c) modal('ยกเลิกบิล', `<p>ยกเลิกบิล <b>${c.dataset.cancel}</b> และคืนเครดิตใช่ไหม?</p>`, [{ label: 'ไม่' }, { label: 'ยกเลิกบิล', cls: 'danger', fn: async () => {
      const x = await A.cancelBill(c.dataset.cancel);
      if (!x.ok) { toast(x.error, true); return false; }
      toast('ยกเลิกบิลและคืนเครดิตแล้ว'); await refreshMe(); render();
    } }]);
  };
  V.onkeydown = e => { const v = e.key === 'Enter' && e.target.closest('[data-bill]'); if (v) billDetail(r.data.find(b => b.id === v.dataset.bill), render); };
}
U.start('bills', render);
}
