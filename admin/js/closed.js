// ===== ส่วนแอดมิน: เลขปิดรับ (admin/closed.html) — หน้าเดียวของแอดมิน =====
// เลขปิดรับของสาย (agent ที่แอดมินสังกัด) · ลงได้เฉพาะงวดที่ยังเปิดรับ
{
const D = window.LOTTO_DATA, A = window.API, U = window.UI;
const { $, toast, fmtDT, flag } = U;
const V = $('#view');
let roundId = null;
async function render() {
  const rr = await A.todayRounds(), rounds = rr.data.filter(x => x.code === 'open');
  if (!roundId || !rounds.some(x => x.round.id === roundId)) roundId = rounds[0]?.round.id;
  const cur = rounds.find(x => x.round.id === roundId);
  if (!cur) { V.innerHTML = '<section class="panel"><h2>เลขปิดรับ</h2><p class="empty">ตอนนี้ไม่มีงวดที่เปิดรับ</p></section>'; return; }
  const risk = A.riskNumbers(cur.round);
  const opts = D.GROUPS.map(g => {
    const l = rounds.filter(x => x.market.g === g.id); if (!l.length) return '';
    return `<optgroup label="${g.title}">${l.map(x => {
      const n = Object.values(A.riskNumbers(x.round)).reduce((s, v) => s + v.closed.length, 0);
      return `<option value="${x.round.id}" ${x.round.id === roundId ? 'selected' : ''}>${x.market.n}${n ? ` (${n} เลข)` : ''}</option>`;
    }).join('')}</optgroup>`;
  }).join('');
  V.innerHTML = `<section class="panel"><h2>เลขปิดรับ</h2>
    <div class="formrow"><div class="field"><label for="rsel">งวดที่เปิดรับอยู่</label><select class="input" id="rsel">${opts}</select></div>
      <div class="rinfo">${flag(cur.market, 'mini')}<b>${cur.market.n}</b> <span class="mut">ปิดรับ ${fmtDT(cur.round.closeAt)}</span></div></div>
    <p class="hint">มีผลกับสมาชิกในสาย <b>${A.currentLine()}</b> · พิมพ์เลขแล้วกด Enter · ใส่หลายเลขพร้อมกันได้ คั่นด้วยเว้นวรรคหรือจุลภาค</p>
    <div class="scroll" style="margin-top:10px"><table class="stack"><thead><tr><th>ประเภท</th><th>เลขปิดรับ</th><th></th></tr></thead><tbody>
    ${D.BET_TYPES.map(t => `<tr><td data-l="ประเภท"><b>${t.name}</b></td>
      <td data-l="เลขปิดรับ"><div class="numchips">${risk[t.id].closed.map(n => `<span class="numchip bad">${n}<button data-rm="${t.id}" data-n="${n}" aria-label="ลบ ${n}">✕</button></span>`).join('')}
        <input class="input addnum" data-add="${t.id}" inputmode="numeric" placeholder="+ ${t.digits} หลัก"></div></td>
      <td>${risk[t.id].closed.length ? `<button class="btn sm danger" data-clear="${t.id}">ล้าง</button>` : ''}</td></tr>`).join('')}
    </tbody></table></div></section>`;
}
async function save(type, list) {
  const r = await A.setClosed(roundId, type, list);
  if (!r.ok) return toast(r.error, true);
  await render();
  const i = document.querySelector(`[data-add="${type}"]`); if (i) i.focus();
}
const current = t => A.riskNumbers(A.roundById(roundId))[t].closed;
V.addEventListener('change', e => { if (e.target.id === 'rsel') { roundId = e.target.value; render(); } });
V.addEventListener('click', e => {
  const b = e.target.closest('[data-rm]'); if (b) return save(b.dataset.rm, current(b.dataset.rm).filter(n => n !== b.dataset.n));
  const c = e.target.closest('[data-clear]'); if (c) return save(c.dataset.clear, []);
});
V.addEventListener('keydown', e => {
  const i = e.target.closest('[data-add]'); if (!i || e.key !== 'Enter') return;
  e.preventDefault();
  const t = A.betType(i.dataset.add), nums = i.value.split(/[\s,]+/).filter(Boolean);
  const bad = nums.filter(n => !new RegExp('^\\d{' + t.digits + '}$').test(n));
  if (bad.length) return toast(`${t.name} ต้องเป็นเลข ${t.digits} หลัก: ${bad.join(', ')}`, true);
  save(t.id, current(t.id).concat(nums));
});
U.onExpire = render;
U.start('closed', render);
}
