// ===== ส่วนเอเย่นต์: เลขในงวด / เลขจ่ายครึ่ง (agent/numbers.html) =====
// เลือกงวด → ตั้งเลขจ่ายครึ่งและเลขปิดรับของสาย (แอดมินในสายลงเลขปิดรับได้ด้วย) · ดูยอดรับต่อเลขเทียบยอดรับสูงสุด
{
const D = window.LOTTO_DATA, A = window.API, U = window.UI;
const { $, esc, money, toast, fmtDT, flag } = U;
const V = $('#view');
let roundId = null;
const CODE = { open: '<span class="tag ok">เปิดรับ</span>', wait: '<span class="tag warn">รอผล</span>', done: '<span class="tag">ออกผลแล้ว</span>' };
async function render() {
  const rr = await A.todayRounds(); const rounds = rr.data;
  if (!roundId || !rounds.some(x => x.round.id === roundId)) roundId = (rounds.find(x => x.code === 'open') || rounds[0] || {}).round?.id;
  const cur = rounds.find(x => x.round.id === roundId);
  if (!cur) { V.innerHTML = '<section class="panel"><h2>เลขในงวด</h2><p class="empty">วันนี้ไม่มีงวด</p></section>'; return; }
  const risk = A.riskNumbers(cur.round), ex = await A.exposure(roundId), open = cur.code === 'open';
  const opts = D.GROUPS.map(g => {
    const l = rounds.filter(x => x.market.g === g.id); if (!l.length) return '';
    return `<optgroup label="${g.title}">${l.map(x => `<option value="${x.round.id}" ${x.round.id === roundId ? 'selected' : ''}>${x.market.n} · ${{ open: 'เปิดรับ', wait: 'รอผล', done: 'ออกผลแล้ว' }[x.code]}</option>`).join('')}</optgroup>`;
  }).join('');
  V.innerHTML = `<section class="panel"><h2>เลขในงวด</h2>
    <div class="formrow"><div class="field"><label for="rsel">งวด (วันนี้)</label><select class="input" id="rsel">${opts}</select></div>
      <div class="rinfo">${flag(cur.market, 'mini')}<b>${cur.market.n}</b> ${CODE[cur.code]} <span class="mut">ปิดรับ ${fmtDT(cur.round.closeAt)}</span></div></div></section>
  <section class="panel"><h2>เลขจ่ายครึ่ง / เลขปิดรับ <span class="mut" style="font-size:15px;font-weight:400">(เฉพาะสายของคุณ)</span></h2>
    ${open ? '<p class="hint" style="margin:0 0 10px">พิมพ์เลขแล้วกด Enter · ใส่หลายเลขพร้อมกันได้ คั่นด้วยเว้นวรรคหรือจุลภาค</p>' : '<p class="hint" style="margin:0 0 10px">งวดนี้ปิดรับแล้ว แก้ไม่ได้</p>'}
    <div class="scroll"><table class="stack"><thead><tr><th>ประเภท</th><th>เลขจ่ายครึ่ง</th><th>เลขปิดรับ (คุณ / แอดมินในสาย)</th></tr></thead><tbody>
    ${D.BET_TYPES.filter(t => t.digits > 1).map(t => `<tr><td data-l="ประเภท"><b>${t.name}</b></td>
      <td data-l="จ่ายครึ่ง"><div class="numchips">${risk[t.id].half.map(n => `<span class="numchip">${n}${open ? `<button data-rm="${t.id}" data-n="${n}" aria-label="ลบ ${n}">✕</button>` : ''}</span>`).join('')}
        ${open ? `<input class="input addnum" data-add="${t.id}" inputmode="numeric" placeholder="+ ${t.digits} หลัก">` : risk[t.id].half.length ? '' : '<span class="mut">—</span>'}</div></td>
      <td data-l="ปิดรับ"><div class="numchips">${risk[t.id].closed.map(n => `<span class="numchip bad">${n}${open ? `<button data-rmc="${t.id}" data-n="${n}" aria-label="ลบ ${n}">✕</button>` : ''}</span>`).join('')}
        ${open ? `<input class="input addnum" data-addc="${t.id}" inputmode="numeric" placeholder="+ ${t.digits} หลัก">` : risk[t.id].closed.length ? '' : '<span class="mut">—</span>'}</div></td></tr>`).join('')}
    </tbody></table></div></section>
  <section class="panel"><h2>ยอดรับต่อเลข</h2>
    <div class="scroll"><table class="stack"><thead><tr><th>ประเภท</th><th>เลข</th><th class="right">บิล</th><th class="right">ยอดรับแล้ว</th><th class="right">ยอดรับสูงสุด</th><th class="right">เหลือรับ</th><th class="right">ต้องจ่ายถ้าออก</th></tr></thead><tbody>
    ${(ex.data || []).map(x => {
      const left = x.max == null ? null : Math.max(0, x.max - x.total), full = left === 0;
      return `<tr class="${full ? 'fullrow' : ''}"><td data-l="ประเภท">${A.betType(x.type).name}</td><td data-l="เลข"><b class="num">${x.number}</b></td>
        <td data-l="บิล" class="right">${x.bills}</td><td data-l="ยอดรับแล้ว" class="right num">${money(x.total)}</td>
        <td data-l="ยอดรับสูงสุด" class="right num">${x.max == null ? '<span class="mut">ไม่จำกัด</span>' : money(x.max)}</td>
        <td data-l="เหลือรับ" class="right num">${left == null ? '<span class="mut">—</span>' : full ? '<span class="tag bad">เต็ม</span>' : money(left)}</td>
        <td data-l="ต้องจ่ายถ้าออก" class="right num warn">${money(x.pay)}</td></tr>`;
    }).join('') || '<tr><td colspan="7" class="empty">ยังไม่มีบิลในงวดนี้</td></tr>'}
    </tbody></table></div></section>`;
}
async function saveHalf(type, list) {
  const r = await A.setHalf(roundId, type, list);
  if (!r.ok) return toast(r.error, true);
  await render();
  const i = document.querySelector(`[data-add="${type}"]`); if (i) i.focus();
}
async function saveClosed(type, list) {
  const r = await A.setClosed(roundId, type, list);
  if (!r.ok) return toast(r.error, true);
  await render();
  const i = document.querySelector(`[data-addc="${type}"]`); if (i) i.focus();
}
V.addEventListener('change', e => { if (e.target.id === 'rsel') { roundId = e.target.value; render(); } });
V.addEventListener('click', e => {
  const c = e.target.closest('[data-rmc]');
  if (c) return saveClosed(c.dataset.rmc, A.riskNumbers(A.roundById(roundId))[c.dataset.rmc].closed.filter(n => n !== c.dataset.n));
  const b = e.target.closest('[data-rm]'); if (!b) return;
  const cur = A.riskNumbers(A.roundById(roundId))[b.dataset.rm].half;
  saveHalf(b.dataset.rm, cur.filter(n => n !== b.dataset.n));
});
V.addEventListener('keydown', e => {
  const i = e.target.closest('[data-add],[data-addc]'); if (!i || e.key !== 'Enter') return;
  e.preventDefault();
  const closed = 'addc' in i.dataset, t = A.betType(closed ? i.dataset.addc : i.dataset.add), nums = i.value.split(/[\s,]+/).filter(Boolean);
  const bad = nums.filter(n => !new RegExp('^\\d{' + t.digits + '}$').test(n));
  if (bad.length) return toast(`${t.name} ต้องเป็นเลข ${t.digits} หลัก: ${bad.join(', ')}`, true);
  const cur = A.riskNumbers(A.roundById(roundId))[t.id];
  closed ? saveClosed(t.id, cur.closed.concat(nums)) : saveHalf(t.id, cur.half.concat(nums));
});
U.onExpire = render;
U.start('numbers', render);
}
