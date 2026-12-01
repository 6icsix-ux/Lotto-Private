// ===== ส่วนเอเย่นต์: ภาพรวมสาย (agent/home.html) =====
{
const D = window.LOTTO_DATA, A = window.API, T = A.time, U = window.UI;
const { $, esc, money, sum, wlCls, wlTxt, fmtDT } = U;
const V = $('#view');
async function render() {
  const [ru, rb] = await Promise.all([A.listUsers(), A.lineBills()]);
  if (!ru.ok || !rb.ok) { V.innerHTML = `<p class="bad">${esc(ru.error || rb.error)}</p>`; return; }
  const members = ru.data.filter(u => u.role === 'member'), today = T.dateStr();
  const todays = rb.data.filter(b => T.dateStr(b.at) === today && b.status !== 'cancelled');
  const settled = todays.filter(b => b.status === 'won' || b.status === 'lost');
  // ได้/เสียของสาย = ยอดที่สมาชิกจ่าย − รางวัลที่จ่ายออก (เฉพาะบิลที่ออกผลแล้ว)
  const lineWl = sum(settled, b => b.total - b.win);
  const byUser = members.map(m => {
    const l = todays.filter(b => b.username === m.username);
    return { ...m, n: l.length, total: sum(l, b => b.total), win: sum(l, b => b.win) };
  }).sort((a, b) => b.total - a.total);
  V.innerHTML = `<section class="panel"><h2>ภาพรวมสายวันนี้</h2>
    <div class="kpis">
      <div class="kpi"><small>สมาชิกในสาย</small><b>${members.length}</b></div>
      <div class="kpi"><small>เครดิตรวมของสมาชิก</small><b class="num">${money(sum(members, m => m.balance))}</b></div>
      <div class="kpi"><small>บิลวันนี้</small><b>${todays.length}</b></div>
      <div class="kpi hl"><small>ยอดรับวันนี้ (จ่ายจริง)</small><b class="num">${money(sum(todays, b => b.total))}</b></div>
      <div class="kpi"><small>บิลรอผล</small><b>${todays.filter(b => b.status === 'pending').length}</b></div>
      <div class="kpi"><small>ได้/เสียของสาย (ออกผลแล้ว)</small><b class="num ${wlCls(lineWl)}">${wlTxt(lineWl)}</b></div>
    </div></section>
  <section class="panel"><h2>สมาชิกวันนี้</h2>
    <div class="scroll"><table class="stack"><thead><tr><th>สมาชิก</th><th>สถานะ</th><th class="right">บิล</th><th class="right">ยอดแทง (จ่ายจริง)</th><th class="right">ถูกรางวัล</th><th class="right">เครดิตคงเหลือ</th></tr></thead><tbody>
    ${byUser.map(m => `<tr><td data-l="สมาชิก"><b>${esc(m.username)}</b></td><td data-l="สถานะ">${m.status === 'active' ? '<span class="tag ok">ปกติ</span>' : '<span class="tag bad">ระงับ</span>'}</td>
      <td data-l="บิล" class="right">${m.n}</td><td data-l="ยอดแทง" class="right num">${money(m.total)}</td><td data-l="ถูกรางวัล" class="right num ok">${money(m.win)}</td>
      <td data-l="เครดิต" class="right num">${money(m.balance)}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">ยังไม่มีสมาชิกในสาย · เพิ่มได้ที่เมนู "สมาชิก"</td></tr>'}
    </tbody></table></div></section>
  <section class="panel"><h2>ตั้งค่าสาย</h2>
    <div class="inrow"><a class="btn" href="rates.html">อัตราจ่าย/ส่วนลด</a><a class="btn" href="limits.html">ยอดรับต่อเลข</a><a class="btn" href="numbers.html">เลขในงวด/จ่ายครึ่ง</a><a class="btn pri" href="members.html">+ เพิ่มสมาชิก</a></div>
    <p class="hint">อัปเดตล่าสุด ${fmtDT(Date.now())}</p></section>`;
}
U.start('home', render);
}
