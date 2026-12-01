// ===== ส่วนเอเย่นต์: ยอดรับต่อเลข (agent/limits.html) =====
// ยอดรับสูงสุดของแต่ละเลขต่องวด รวมทุกบิลของสมาชิกในสาย
// ลำดับที่ใช้: (ตลาด + เลข) → (ทุกตลาด + เลข) → (ตลาด ทุกเลข) → (ทุกตลาด ทุกเลข) → ไม่จำกัด
{
const D = window.LOTTO_DATA, A = window.API, U = window.UI;
const { $, esc, money, toast } = U;
const V = $('#view');
const tName = id => A.betType(id).name;
async function render() {
  const r = await A.getLimits(); if (!r.ok) { V.innerHTML = `<p class="bad">${esc(r.error)}</p>`; return; }
  const all = r.data, base = t => all.find(x => x.type === t && !x.market && !x.number);
  const rules = all.filter(x => x.market || x.number).sort((a, b) => (a.market || '').localeCompare(b.market || '') || a.type.localeCompare(b.type) || (a.number || '').localeCompare(b.number || ''));
  const mkOpts = `<option value="">ทุกตลาด</option>` + D.GROUPS.map(g => `<optgroup label="${g.title}">${D.MARKETS.filter(m => m.g === g.id && !m.stop).map(m => `<option value="${m.id}">${m.n}</option>`).join('')}</optgroup>`).join('');
  V.innerHTML = `<section class="panel"><h2>ยอดรับต่อเลข · ค่าหลัก (ทุกตลาด ทุกเลข)</h2>
    <p class="hint" style="margin:0 0 10px">ยอดรวมสูงสุดที่สายรับได้ต่อ 1 เลขต่องวด · เว้นว่าง = ไม่จำกัด · ใส่ 0 = ไม่รับ</p>
    <div class="scroll"><table class="stack"><thead><tr><th>ประเภท</th><th class="right">ยอดรับสูงสุดต่อเลข (บาท)</th></tr></thead><tbody>
    ${D.BET_TYPES.map(t => `<tr><td data-l="ประเภท"><b>${t.name}</b></td><td data-l="ยอดรับ" class="right"><input class="input ratein" data-base="${t.id}" inputmode="decimal" value="${base(t.id) ? base(t.id).max : ''}" placeholder="ไม่จำกัด" style="width:150px"></td></tr>`).join('')}
    </tbody></table></div>
    <div class="actions" style="justify-content:flex-start"><button class="btn gold" data-act="saveBase">บันทึกค่าหลัก</button></div></section>
  <section class="panel"><h2>ตั้งเฉพาะตลาด / เฉพาะเลข</h2>
    <div class="formrow">
      <div class="field"><label for="lt">ประเภท</label><select class="input" id="lt">${D.BET_TYPES.map(t => `<option value="${t.id}">${t.name}</option>`).join('')}</select></div>
      <div class="field"><label for="lm">ตลาด</label><select class="input" id="lm">${mkOpts}</select></div>
      <div class="field"><label for="ln">เลข (เว้นว่าง = ทุกเลข)</label><input class="input" id="ln" inputmode="numeric" maxlength="3" style="width:140px"></div>
      <div class="field"><label for="lx">ยอดรับสูงสุด (0 = ไม่รับ)</label><input class="input" id="lx" inputmode="decimal" style="width:160px"></div>
      <button class="btn pri" data-act="add">+ เพิ่ม/แก้</button>
    </div>
    <div class="scroll" style="margin-top:12px"><table class="stack"><thead><tr><th>ตลาด</th><th>ประเภท</th><th>เลข</th><th class="right">ยอดรับสูงสุด</th><th></th></tr></thead><tbody>
    ${rules.map(x => `<tr><td data-l="ตลาด">${x.market ? A.market(x.market).n : '<span class="mut">ทุกตลาด</span>'}</td><td data-l="ประเภท">${tName(x.type)}</td>
      <td data-l="เลข">${x.number ? `<b class="num">${x.number}</b>` : '<span class="mut">ทุกเลข</span>'}</td>
      <td data-l="ยอดรับ" class="right num">${x.max === 0 ? '<span class="tag bad">ไม่รับ</span>' : money(x.max)}</td>
      <td><button class="ibtn del" data-del="${x.id}" aria-label="ลบ">✕</button></td></tr>`).join('') || '<tr><td colspan="5" class="empty">ยังไม่มีการตั้งเฉพาะ</td></tr>'}
    </tbody></table></div></section>`;
}
V.addEventListener('click', async e => {
  const d = e.target.closest('[data-del]');
  if (d) { await A.deleteLimit(d.dataset.del); toast('ลบแล้ว'); return render(); }
  const b = e.target.closest('[data-act]'); if (!b) return;
  if (b.dataset.act === 'saveBase') {
    const r0 = await A.getLimits(), all = r0.data;
    for (const t of D.BET_TYPES) {
      const v = $(`[data-base="${t.id}"]`).value.trim(), cur = all.find(x => x.type === t.id && !x.market && !x.number);
      if (v === '') { if (cur) await A.deleteLimit(cur.id); continue; }
      const r = await A.saveLimit({ type: t.id, max: +v });
      if (!r.ok) return toast(`${t.name}: ${r.error}`, true);
    }
    toast('บันทึกค่าหลักแล้ว'); render();
  }
  if (b.dataset.act === 'add') {
    const max = $('#lx').value.trim();
    if (max === '') return toast('ใส่ยอดรับสูงสุด', true);
    if (!$('#lm').value && !$('#ln').value.trim()) return toast('เลือกตลาดหรือใส่เลข (ค่าทุกตลาดทุกเลขตั้งที่ด้านบน)', true);
    const r = await A.saveLimit({ type: $('#lt').value, market: $('#lm').value || null, number: $('#ln').value.trim() || null, max: +max });
    if (!r.ok) return toast(r.error, true);
    toast('บันทึกแล้ว'); render();
  }
});
U.start('limits', render);
}
