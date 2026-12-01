// ===== ส่วนแอดมิน (เมนูเจ้าของเว็บ): ภาพรวม (admin/home.html) =====
// เจ้าของเว็บ: ภาพรวมสายที่เลือก + ภาพรวมทั้งระบบ + งวดที่รอกรอกผล
// แอดมินเปิดหน้านี้ไม่ได้ (ระบบพาไปหน้าเลขปิดรับ)
{
const A = window.API, T = A.time, U = window.UI;
const { $, esc, money, sum, toast } = U;
const V = $('#view');
async function render() {
  const owner = U.me().role === 'owner', line = A.currentLine();
  const [ru, rb, rr] = await Promise.all([A.listUsers(), A.lineBills(), A.todayRounds()]);
  if (!rb.ok) { V.innerHTML = `<p class="bad">${esc(rb.error)}</p>`; return; }
  const today = T.dateStr(), members = (ru.data || []).filter(u => u.role === 'member' && u.agent === line);
  const todays = rb.data.filter(b => T.dateStr(b.at) === today && b.status !== 'cancelled');
  const rounds = rr.data, open = rounds.filter(x => x.code === 'open');
  const closedCount = open.reduce((s, x) => s + Object.values(A.riskNumbers(x.round)).reduce((a, v) => a + v.closed.length, 0), 0);
  let html = `<section class="panel"><h2>สาย ${esc(line)} · วันนี้</h2>
    <div class="kpis">
      <div class="kpi"><small>สมาชิกในสาย</small><b>${members.length}</b></div>
      <div class="kpi"><small>บิลวันนี้</small><b>${todays.length}</b></div>
      <div class="kpi hl"><small>ยอดรับวันนี้ (จ่ายจริง)</small><b class="num">${money(sum(todays, b => b.total))}</b></div>
      <div class="kpi"><small>บิลรอผล</small><b>${todays.filter(b => b.status === 'pending').length}</b></div>
      <a class="kpi link" href="closed.html"><small>งวดเปิดรับ / เลขปิดรับที่ลงแล้ว</small><b>${open.length} / ${closedCount}</b></a>
    </div>
    <div class="inrow" style="margin-top:12px"><a class="btn gold" href="closed.html">ลงเลขปิดรับ</a><a class="btn" href="users.html">ผู้ใช้ทั้งหมด</a></div></section>`;
  if (owner) {
    const s = await A.adminStats(), d = s.data, waiting = rounds.filter(x => x.code === 'wait');
    html += `<section class="panel"><h2>ทั้งระบบ (เจ้าของเว็บ)</h2>
      <div class="kpis">
        <div class="kpi"><small>เอเย่นต์</small><b>${d.roles.agent}</b></div>
        <div class="kpi"><small>แอดมิน (ลงเลขปิดรับ)</small><b>${d.roles.admin}</b></div>
        <div class="kpi"><small>สมาชิก</small><b>${d.roles.member}</b></div>
        <div class="kpi hl"><small>ยอดรับวันนี้ทุกสาย</small><b class="num">${money(d.totalToday)}</b></div>
        <div class="kpi"><small>จ่ายรางวัลวันนี้</small><b class="num ok">${money(d.winToday)}</b></div>
        <div class="kpi"><small>เครดิตเล่นในระบบ</small><b class="num">${money(d.credit)}</b></div>
        <a class="kpi link ${waiting.length ? 'hl' : ''}" href="results.html"><small>งวดปิดรับแล้ว รอกรอกผล</small><b>${waiting.length}</b></a>
      </div>
      ${A.LIVE ? '' : `<label class="check" style="margin-top:12px"><input type="checkbox" id="auto" ${A.getAutoResult() ? 'checked' : ''}> ผลอัตโนมัติ (จำลอง ใช้ทดสอบเท่านั้น) · ปกติปิดไว้ เจ้าของเว็บกรอกผลเองทุกงวด</label>`}</section>`;
  }
  V.innerHTML = html;
}
V.addEventListener('change', async e => {
  if (e.target.id !== 'auto') return;
  const r = await A.setAutoResult(e.target.checked);
  if (!r.ok) return toast(r.error, true);
  toast(r.data ? 'เปิดผลอัตโนมัติแล้ว' : 'ปิดผลอัตโนมัติแล้ว · กรอกผลที่เมนู "ออกผลรางวัล"'); render();
});
U.start('home', render);
}
