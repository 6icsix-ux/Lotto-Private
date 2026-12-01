// ===== ส่วนเอเย่นต์: บัญชีการเงิน (agent/finance.html) =====
// ตารางแยกของสมาชิกแต่ละคน (รายตลาด เหมือนรายงานของสมาชิก): ยอดแทง ส่วนลด ใช้เครดิตจริง ถูกรางวัล และได้/เสีย (+ สมาชิกได้ / − สมาชิกเสีย)
// นับตามวันที่ของงวด · ไม่นับบิลที่ยกเลิก · บิลที่ยังรอผลแยกไว้อีกช่อง ไม่นำมาคิดได้/เสีย
{
const D = window.LOTTO_DATA, A = window.API, T = A.time, U = window.UI;
const { $, esc, money, sum, fmtDate } = U;
const V = $('#view');
const today = T.dateStr();
// สัปดาห์ของเว็บ: เริ่มวันจันทร์ · สรุปยอดสิ้นวันอาทิตย์
const monday = d => T.addDays(d, -((T.dow(d) + 6) % 7));
const RANGES = {
  today: ['วันนี้', () => [today, today]],
  yday: ['เมื่อวาน', () => { const d = T.addDays(today, -1); return [d, d]; }],
  week: ['สัปดาห์นี้', () => [monday(today), today]],   // ยังไม่ครบสัปดาห์: ถึงวันนี้
  lastweek: ['สัปดาห์ที่แล้ว', () => [T.addDays(monday(today), -7), T.addDays(monday(today), -1)]]
};
let range = 'today', [from, to] = RANGES.today[1]();
const smoney = n => (n > 0 ? '+' : '') + money(n);   // ได้/เสีย: ใส่ + หน้าค่าบวก
const sign = n => n > 0 ? 'pos ok' : n < 0 ? 'neg bad' : '';
async function render() {
  const [ru, rb] = await Promise.all([A.listUsers(), A.lineBills()]);
  if (!rb.ok) { V.innerHTML = `<p class="bad">${esc(rb.error)}</p>`; return; }
  const line = A.currentLine();
  const members = (ru.data || []).filter(u => u.role === 'member' && u.agent === line).map(u => u.username);
  const bills = rb.data.filter(b => b.status !== 'cancelled' && b.date >= from && b.date <= to);
  // สรุปรายตลาดของบิลชุดหนึ่ง (ได้/เสียนับเฉพาะบิลที่ออกผลแล้ว · รอผลแยกไว้)
  const calc = l => {
    const done = l.filter(b => b.status !== 'pending');
    const used = sum(done, b => b.total), win = sum(done, b => b.win);
    return { n: l.length, gross: sum(done, b => b.gross), disc: sum(done, b => b.discount), used, win, net: +(win - used).toFixed(2), wait: sum(l.filter(b => b.status === 'pending'), b => b.total) };
  };
  const people = [...new Set([...members, ...bills.map(b => b.username)])].map(name => {
    const mine = bills.filter(b => b.username === name);
    const byMk = [...new Set(mine.map(b => b.marketId))].map(id => ({ m: A.market(id), ...calc(mine.filter(b => b.marketId === id)) }))
      .sort((a, b) => D.MARKETS.indexOf(a.m) - D.MARKETS.indexOf(b.m));
    return { name, rows: byMk, ...calc(mine) };
  });
  const active = people.filter(p => p.n).sort((a, b) => a.net - b.net || a.name.localeCompare(b.name));
  const idle = people.filter(p => !p.n).map(p => p.name).sort();
  const all = calc(bills), net = all.net;
  const row = (x, label, cls = '') => `<tr class="${cls}"><td data-l="ตลาด">${label}</td><td data-l="บิล" class="right num">${x.n}</td>
      <td data-l="ยอดแทง" class="right num">${money(x.gross)}</td><td data-l="ส่วนลด" class="right num ok">${money(x.disc)}</td>
      <td data-l="ใช้เครดิต" class="right num">${money(x.used)}</td><td data-l="ถูกรางวัล" class="right num ${x.win ? 'ok' : ''}">${money(x.win)}</td>
      <td data-l="ได้/เสีย" class="right num net ${sign(x.net)}">${smoney(x.net)}</td><td data-l="รอผล" class="right num">${money(x.wait)}</td></tr>`;
  const card = p => `<section class="fin-card">
      <div class="fin-head"><b class="fin-name">${esc(p.name)}</b><span class="mut">${p.n} บิล</span><span class="grow"></span>
        <span class="fin-net ${sign(p.net)}">${smoney(p.net)}</span><a class="btn sm" href="bills.html?who=${encodeURIComponent(p.name)}">ดูบิล</a></div>
      <div class="scroll"><table class="stack fin"><thead><tr><th>ตลาด</th><th class="right">บิล</th><th class="right">ยอดแทง</th><th class="right">ส่วนลด</th><th class="right">ใช้เครดิต</th><th class="right">ถูกรางวัล</th><th class="right">ได้/เสีย</th><th class="right">รอผล</th></tr></thead>
      <tbody>${p.rows.map(x => row(x, `<span class="dot" style="background:${U.mcolor(x.m)};box-shadow:0 0 8px ${U.mcolor(x.m)}"></span>${esc(x.m.n)}`)).join('')}</tbody>
      <tfoot>${row(p, 'รวม ' + esc(p.name))}</tfoot></table></div></section>`;
  V.innerHTML = `<section class="panel"><h2>บัญชีการเงิน · สมาชิกในสาย ${esc(line)}</h2>
    <div class="pills">${Object.entries(RANGES).map(([k, [t]]) => `<button data-pill="range" data-v="${k}" class="${k === range ? 'on' : ''}">${t}</button>`).join('')}</div>
    <p class="mut fin-range">งวดวันที่ ${fmtDate(from)}${from !== to ? ' – ' + fmtDate(to) : ''}${range === 'week' || range === 'lastweek' ? ' · สัปดาห์เริ่มวันจันทร์ สรุปยอดสิ้นวันอาทิตย์' : ''}</p>
    <div class="kpis fin-kpis" style="margin-top:14px">
      <div class="kpi"><small>ยอดแทง</small><b class="num">${money(all.gross)}</b></div>
      <div class="kpi"><small>ส่วนลด</small><b class="num">${money(all.disc)}</b></div>
      <div class="kpi"><small>ถูกรางวัล</small><b class="num">${money(all.win)}</b></div>
      <div class="kpi hl"><small>สมาชิกได้/เสียรวม</small><b class="num ${sign(net)}">${smoney(net)}</b></div>
      <div class="kpi"><small>สายได้/เสีย</small><b class="num ${sign(-net)}">${smoney(-net || 0)}</b></div>
      <div class="kpi"><small>รอผล (ยังไม่คิด)</small><b class="num">${money(all.wait)}</b></div>
    </div>
    ${active.map(card).join('') || '<div class="empty fin-empty">ไม่มีรายการแทงในช่วงวันที่นี้</div>'}
    ${idle.length ? `<p class="mut fin-idle">ไม่มีรายการในช่วงนี้ (${idle.length} คน): ${idle.map(esc).join(', ')}</p>` : ''}
    <p class="mut fin-note">ได้/เสีย = ถูกรางวัล − ใช้เครดิต (ยอดแทง − ส่วนลด) · <span class="ok">+ สมาชิกได้</span> · <span class="bad">− สมาชิกเสีย</span> · นับเฉพาะบิลที่ออกผลแล้ว ไม่นับบิลยกเลิก</p></section>`;
}
V.addEventListener('click', e => {
  const p = e.target.closest('[data-pill="range"]');
  if (p) { range = p.dataset.v; [from, to] = RANGES[range][1](); return render(); }
});
U.start('finance', render);
}
