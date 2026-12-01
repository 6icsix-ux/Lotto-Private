// ===== ส่วนเอเย่นต์: อัตราจ่าย / ส่วนลด (agent/rates.html) =====
// ตั้งได้ 2 ระดับ: "ทุกตลาด" (ค่าหลักของสาย) และ "เฉพาะตลาด" (ทับค่าหลักเฉพาะตลาดนั้น)
// ช่องที่ไม่ได้ตั้ง ใช้ค่าเริ่มต้นของระบบ (เอเย่นต์ลูก: ใช้อัตราของเอเย่นต์แม่ และตั้งได้ไม่เกินนั้น)
{
const D = window.LOTTO_DATA, A = window.API, U = window.UI;
const { $, $$, esc, toast, modal } = U;
const V = $('#view');
let pkgId = D.PACKAGES[0].id, scope = '';   // scope '' = ทุกตลาด
async function render() {
  const r = await A.getRates(); if (!r.ok) { V.innerHTML = `<p class="bad">${esc(r.error)}</p>`; return; }
  const list = r.data.list, P = D.PACKAGES.find(p => p.id === pkgId), sub = !!A.myRateCap(pkgId, D.BET_TYPES[0].id, scope);
  const mine = t => list.find(x => x.pkg === pkgId && x.type === t && (x.market || '') === scope);
  const general = t => list.find(x => x.pkg === pkgId && x.type === t && !x.market);
  // ตลาดที่มีการตั้งค่าแยก
  const overridden = [...new Set(list.filter(x => x.market).map(x => x.market))];
  const groups = D.GROUPS.map(g => `<optgroup label="${g.title}">${D.MARKETS.filter(m => m.g === g.id && !m.stop).map(m =>
    `<option value="${m.id}" ${m.id === scope ? 'selected' : ''}>${m.n}${overridden.includes(m.id) ? ' ●' : ''}</option>`).join('')}</optgroup>`).join('');
  V.innerHTML = `<section class="panel"><h2>อัตราจ่าย / ส่วนลด</h2>
    <div class="formrow">
      <div class="field"><label>แพ็กเกจ</label><div class="seg">${D.PACKAGES.map(p => `<button data-pkg="${p.id}" class="${p.id === pkgId ? 'on' : ''}">${p.name}</button>`).join('')}</div></div>
      <div class="field"><label for="scope">ใช้กับ</label><select class="input" id="scope"><option value="">ทุกตลาด (ค่าหลักของสาย)</option>${groups}</select></div>
    </div>
    <p class="hint">${scope ? `ตั้งเฉพาะ <b>${A.market(scope).n}</b> · ช่องที่เว้นว่างจะใช้ค่าหลักของสาย` : (sub ? 'ค่าหลักของสาย ใช้กับทุกตลาด · ช่องที่เว้นว่างจะใช้อัตราของเอเย่นต์แม่ · ตั้งได้ไม่เกินคอลัมน์ "สูงสุด"' : 'ค่าหลักของสาย ใช้กับทุกตลาด · ช่องที่เว้นว่างจะใช้ค่าเริ่มต้นของระบบ')} · ● = ตลาดที่ตั้งแยกไว้</p>
    <div class="scroll" style="margin-top:12px"><table class="stack rtab"><thead><tr><th>ประเภท</th><th class="right">จ่าย (บาทละ)</th><th class="right">ส่วนลด (%)</th><th class="right">ที่ใช้อยู่ตอนนี้</th>${sub ? '<th class="right">สูงสุด (จากเอเย่นต์แม่)</th>' : ''}<th class="right">ค่าเริ่มต้นระบบ</th></tr></thead><tbody>
    ${D.BET_TYPES.map(t => {
      const x = mine(t.id), def = P.rates[t.id], cap = A.myRateCap(pkgId, t.id, scope);
      const eff = A.rateOf(U.me().username, pkgId, t.id, scope || null);
      return `<tr><td data-l="ประเภท"><b>${t.name}</b></td>
        <td data-l="จ่าย" class="right"><input class="input ratein" data-t="${t.id}" data-k="rate" inputmode="decimal" value="${x ? x.rate : ''}" placeholder="${eff[0]}"></td>
        <td data-l="ส่วนลด" class="right"><input class="input ratein" data-t="${t.id}" data-k="disc" inputmode="decimal" value="${x ? x.disc : ''}" placeholder="${eff[1]}"></td>
        <td data-l="ใช้อยู่" class="right num"><b>${eff[0]}</b> / ${eff[1]}%</td>${sub ? `<td data-l="สูงสุด" class="right num warn">${cap[0]} / ${cap[1]}%</td>` : ''}
        <td data-l="ค่าเริ่มต้น" class="right num mut">${def[0]} / ${def[1]}%</td></tr>`;
    }).join('')}</tbody></table></div>
    <div class="actions" style="justify-content:flex-start"><button class="btn gold" data-act="save">บันทึก</button>
      <button class="btn danger" data-act="clear">ล้างค่าที่ตั้ง${scope ? 'ของตลาดนี้' : 'หลัก'}</button></div></section>`;
}
V.addEventListener('click', async e => {
  const p = e.target.closest('[data-pkg]'); if (p) { pkgId = p.dataset.pkg; return render(); }
  const b = e.target.closest('[data-act]'); if (!b) return;
  if (b.dataset.act === 'save') {
    const rows = {};
    for (const t of D.BET_TYPES) {
      const rate = $(`[data-t="${t.id}"][data-k="rate"]`).value.trim(), disc = $(`[data-t="${t.id}"][data-k="disc"]`).value.trim();
      if (rate === '' && disc === '') continue;
      // กรอกช่องเดียว: อีกช่องใช้ค่าที่แสดงอยู่ (placeholder)
      rows[t.id] = [+(rate || $(`[data-t="${t.id}"][data-k="rate"]`).placeholder), +(disc || $(`[data-t="${t.id}"][data-k="disc"]`).placeholder)];
    }
    if (!Object.keys(rows).length) return toast('ยังไม่ได้กรอกค่า', true);
    const r = await A.saveRates(pkgId, scope || null, rows);
    if (!r.ok) return toast(r.error, true);
    toast('บันทึกอัตราจ่ายแล้ว'); render();
  }
  if (b.dataset.act === 'clear') modal('ล้างค่าที่ตั้ง', `<p>${scope ? `ล้างอัตราที่ตั้งเฉพาะ ${A.market(scope).n} แล้วกลับไปใช้ค่าหลักของสาย` : 'ล้างค่าหลักของสาย แล้วกลับไปใช้ค่าเริ่มต้นของระบบ'} (เฉพาะแพ็กเกจที่เลือก)</p>`,
    [{ label: 'ยกเลิก' }, { label: 'ล้างค่า', cls: 'danger', fn: async () => { await A.clearRates(pkgId, scope || null); toast('ล้างค่าแล้ว'); render(); } }]);
});
V.addEventListener('change', e => { if (e.target.id === 'scope') { scope = e.target.value; render(); } });
U.start('rates', render);
}
