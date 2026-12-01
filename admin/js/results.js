// ===== ส่วนแอดมิน (เมนูเจ้าของเว็บ): ออกผลรางวัล (admin/results.html) =====
// กรอกผลงวดที่ปิดรับแล้ว → ระบบตัดสินทุกบิลในงวดและจ่ายเครดิตรางวัลทันที (ออกผลซ้ำไม่ได้)
{
const D = window.LOTTO_DATA, A = window.API, T = A.time, U = window.UI;
const { $, esc, toast, modal, fmtDT, perTxt, flag } = U;
const V = $('#view');
let day = null, only = 'all';
const ONLY = { all: 'ทั้งหมด', wait: 'รอกรอกผล', done: 'ออกผลแล้ว', open: 'ยังเปิดรับ' };
async function render() {
  const today = T.dateStr(); day ||= today;
  const rr = await A.todayRounds(day), rounds = rr.data.filter(x => only === 'all' || x.code === only);
  const rows = D.GROUPS.map(g => {
    const l = rounds.filter(x => x.market.g === g.id); if (!l.length) return '';
    return `<tr class="grprow"><td colspan="6">${g.title}</td></tr>` + l.map(x => `<tr>
      <td data-l="ตลาด">${flag(x.market, 'mini')}<b>${x.market.n}</b></td>
      <td data-l="ปิดรับ" class="num">${fmtDT(x.round.closeAt)}</td>
      <td data-l="สถานะ">${x.code === 'open' ? '<span class="tag ok">เปิดรับ</span>' : x.code === 'wait' ? '<span class="tag warn">รอกรอกผล</span>' : `<span class="tag">ออกผลแล้ว${x.result.manual ? '' : ' (อัตโนมัติ)'}</span>`}</td>
      <td data-l="3 ตัวบน" class="center rnum">${x.result ? x.result.top3 : '<span class="mut">-</span>'}</td>
      <td data-l="2 ตัวล่าง" class="center rnum">${x.result ? x.result.bottom2 : '<span class="mut">-</span>'}</td>
      <td data-l="" class="center">${x.code === 'wait' ? `<button class="btn sm gold" data-set="${x.round.id}">กรอกผล</button>` : ''}</td></tr>`).join('');
  }).join('');
  V.innerHTML = `<section class="panel"><h2>ออกผลรางวัล</h2>
    <div class="datenav"><button class="btn pri" data-dnav="-1" aria-label="วันก่อนหน้า">‹</button>
      <input class="input" type="date" id="day" value="${day}" max="${today}" style="width:auto">
      <button class="btn pri" data-dnav="1" aria-label="วันถัดไป" ${day >= today ? 'disabled' : ''}>›</button>
      <span class="mut">${perTxt(day)}</span></div>
    <div class="pills" style="margin-top:10px">${Object.entries(ONLY).map(([k, t]) => `<button data-only="${k}" class="${k === only ? 'on' : ''}">${t}</button>`).join('')}</div>
    ${A.LIVE ? '' : `<label class="check"><input type="checkbox" id="auto" ${A.getAutoResult() ? 'checked' : ''}> ผลอัตโนมัติ (จำลอง ใช้ทดสอบเท่านั้น · ปกติปิดไว้และกรอกผลเอง)</label>`}
    <div class="scroll"><table class="restab"><thead><tr><th>ตลาด</th><th>ปิดรับ</th><th>สถานะ</th><th class="center">3 ตัวบน</th><th class="center">2 ตัวล่าง</th><th></th></tr></thead>
    <tbody>${rows || '<tr><td colspan="6" class="empty">ไม่มีงวด</td></tr>'}</tbody></table></div></section>`;
}
function setModal(id) {
  const r = A.roundById(id), m = A.market(r.marketId), th = m.id === 'th';
  modal(`กรอกผล ${m.n}`, `<p class="mut" style="margin:0 0 10px">งวด ${perTxt(r.date)} · ปิดรับ ${fmtDT(r.closeAt)}</p>
    ${th ? '<div class="field"><label for="f6">รางวัลที่ 1 (6 หลัก)</label><input class="input bignum" id="f6" inputmode="numeric" maxlength="6"></div>' : ''}
    <div class="formrow"><div class="field"><label for="t3">3 ตัวบน</label><input class="input bignum" id="t3" inputmode="numeric" maxlength="3"></div>
      <div class="field"><label for="b2">2 ตัวล่าง</label><input class="input bignum" id="b2" inputmode="numeric" maxlength="2"></div></div>
    <p class="hint">2 ตัวบน = 2 ตัวท้ายของ 3 ตัวบน · บันทึกแล้วแก้ไม่ได้ ตรวจให้ถูกก่อนยืนยัน</p>
    <div class="bad" id="rerr" style="min-height:22px"></div>`,
  [{ label: 'ยกเลิก' }, { label: 'ยืนยันผล', cls: 'gold', fn: async () => {
    const res = await A.setResult(id, $('#t3').value.trim(), $('#b2').value.trim(), th ? $('#f6').value.trim() : null);
    if (!res.ok) { $('#rerr').textContent = res.error; return false; }
    toast(`ออกผล ${m.n} แล้ว · ตัดสิน ${res.data} บิล`); render();
  } }]);
  if (th) $('#f6').oninput = e => { if (e.target.value.length === 6) $('#t3').value = e.target.value.slice(3); };
  (th ? $('#f6') : $('#t3')).focus();
}
V.addEventListener('click', e => {
  const s = e.target.closest('[data-set]'); if (s) return setModal(s.dataset.set);
  const o = e.target.closest('[data-only]'); if (o) { only = o.dataset.only; return render(); }
  const d = e.target.closest('[data-dnav]'); if (d) { const n = T.addDays(day, +d.dataset.dnav); if (n <= T.dateStr()) { day = n; render(); } }
});
V.addEventListener('change', async e => {
  if (e.target.id === 'day' && e.target.value) { day = e.target.value > T.dateStr() ? T.dateStr() : e.target.value; render(); }
  if (e.target.id === 'auto') { const r = await A.setAutoResult(e.target.checked); if (!r.ok) return toast(r.error, true); toast(r.data ? 'เปิดผลอัตโนมัติแล้ว' : 'ปิดผลอัตโนมัติแล้ว'); render(); }
});
U.onExpire = render;
U.start('results', render);
}
