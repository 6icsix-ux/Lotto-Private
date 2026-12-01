// ===== ส่วนแอดมิน: สมาชิกในสาย (admin/members.html) =====
// แอดมิน (รองเอเย่นต์) เพิ่มสมาชิก · ระงับ/เปิดใช้ · ตั้งรหัสผ่านใหม่ · ดูประวัติเครดิต
// การเพิ่ม/ลดเครดิตทำได้เฉพาะเอเย่นต์ (และเจ้าของเว็บ)
{
const A = window.API, U = window.UI;
const { $, esc, money, fmtDT, toast, modal } = U;
const V = $('#view');
let q = '';
const owner = () => U.me().role === 'owner';
async function render() {
  const r = await A.listUsers(); if (!r.ok) { V.innerHTML = `<p class="bad">${esc(r.error)}</p>`; return; }
  const line = A.currentLine(), all = r.data.filter(u => u.role === 'member' && u.agent === line);
  const list = all.filter(m => !q || m.username.includes(q));
  V.innerHTML = `<section class="panel"><h2>สมาชิกในสาย <span class="mut" style="font-size:16px;font-weight:400">(${all.length} คน · สาย ${esc(line)})</span></h2>
    <div class="inrow"><input class="input" id="q" placeholder="ค้นหาชื่อผู้ใช้" value="${esc(q)}" style="max-width:260px"><span class="grow"></span>
      <button class="btn pri" data-act="new">+ เพิ่มสมาชิก</button></div>
    <div class="scroll" style="margin-top:12px"><table class="stack"><thead><tr><th>ชื่อผู้ใช้</th><th>สถานะ</th><th class="right">เครดิตคงเหลือ</th><th class="right">ใช้วันนี้</th><th class="right">รอผล</th><th>จัดการ</th></tr></thead><tbody>
    ${list.map(m => `<tr><td data-l="ชื่อผู้ใช้"><b>${esc(m.username)}</b></td>
      <td data-l="สถานะ">${m.status === 'active' ? '<span class="tag ok">ปกติ</span>' : '<span class="tag bad">ระงับ</span>'}</td>
      <td data-l="เครดิต" class="right num">${money(m.balance)}</td><td data-l="ใช้วันนี้" class="right num">${money(m.usedToday)}</td>
      <td data-l="รอผล" class="right num">${money(m.pending)}</td>
      <td data-l="จัดการ"><div class="inrow">${owner() ? `<button class="btn sm pri" data-act="credit" data-u="${m.username}">เครดิต</button>` : ''}
        <button class="btn sm" data-act="tx" data-u="${m.username}">ประวัติ</button>
        <button class="btn sm" data-act="pw" data-u="${m.username}">รหัสผ่าน</button>
        <button class="btn sm ${m.status === 'active' ? 'danger' : ''}" data-act="status" data-u="${m.username}" data-s="${m.status}">${m.status === 'active' ? 'ระงับ' : 'เปิดใช้'}</button></div></td></tr>`).join('')
      || '<tr><td colspan="6" class="empty">ยังไม่มีสมาชิก</td></tr>'}
    </tbody></table></div>
    <p class="hint">${owner() ? 'เจ้าของเว็บปรับเครดิตได้' : 'การเพิ่ม/ลดเครดิตทำได้เฉพาะเอเย่นต์'} · เครดิตเป็นเครดิตเล่น ไม่ใช่เงินจริง</p></section>`;
}
function newMember() {
  modal('เพิ่มสมาชิก', `
    <div class="field"><label for="nu">ชื่อผู้ใช้ (a-z 0-9 _)</label><input class="input" id="nu" autocapitalize="off"></div>
    <div class="field"><label for="np">รหัสผ่าน</label><input class="input" id="np" type="text"></div>
    ${owner() ? '<div class="field"><label for="nc">เครดิตเริ่มต้น</label><input class="input" id="nc" inputmode="decimal" value="0"></div>' : '<p class="hint">เครดิตเริ่มต้นให้เอเย่นต์เป็นคนเติม</p>'}
    <div class="bad" id="nerr" style="min-height:22px"></div>`,
  [{ label: 'ยกเลิก' }, { label: 'เพิ่มสมาชิก', cls: 'pri', fn: async () => {
    const r = await A.createUser({ username: $('#nu').value, password: $('#np').value, role: 'member', agent: A.currentLine(), credit: owner() ? +$('#nc').value || 0 : 0 });
    if (!r.ok) { $('#nerr').textContent = r.error; return false; }
    toast(`เพิ่มสมาชิก ${r.data.username} แล้ว`); render();
  } }]);
  $('#nu').focus();
}
function creditModal(u) {
  modal(`เครดิตของ ${u}`, `
    <div class="seg" id="cdir"><button data-d="1" class="on">เพิ่มเครดิต</button><button data-d="-1">ลดเครดิต</button></div>
    <div class="field" style="margin-top:12px"><label for="camt">จำนวน</label><input class="input" id="camt" inputmode="decimal"></div>
    <div class="field"><label for="cnote">หมายเหตุ</label><input class="input" id="cnote" maxlength="50"></div>
    <div class="bad" id="cerr" style="min-height:22px"></div>`,
  [{ label: 'ยกเลิก' }, { label: 'บันทึก', cls: 'pri', fn: async () => {
    const dir = +$('#cdir .on').dataset.d, amt = +$('#camt').value;
    if (!(amt > 0)) { $('#cerr').textContent = 'ใส่จำนวนมากกว่า 0'; return false; }
    const r = await A.adjustCredit(u, dir * amt, $('#cnote').value);
    if (!r.ok) { $('#cerr').textContent = r.error; return false; }
    toast(`เครดิต ${u} คงเหลือ ${money(r.data)}`); render();
  } }]);
  $('#cdir').onclick = e => { const b = e.target.closest('button'); if (!b) return; $('#cdir .on').classList.remove('on'); b.classList.add('on'); };
  $('#camt').focus();
}
const TXN = { bet: 'แทง', refund: 'คืนเครดิต', win: 'ถูกรางวัล', adjust: 'ปรับเครดิต' };
async function txModal(u) {
  const r = await A.userTx(u); if (!r.ok) return toast(r.error, true);
  modal(`ประวัติเครดิต ${u}`, `<div class="scroll" style="max-height:60vh"><table class="small"><thead><tr><th>เวลา</th><th>รายการ</th><th class="right">จำนวน</th><th class="right">คงเหลือ</th></tr></thead><tbody>
    ${r.data.map(t => `<tr><td class="num">${fmtDT(t.at)}</td><td>${TXN[t.type] || t.type}${t.ref ? ' ' + esc(t.ref) : ''}${t.note ? `<div class="mut small">${esc(t.note)}</div>` : ''}</td>
      <td class="right num ${t.amount > 0 ? 'ok' : 'bad'}">${t.amount > 0 ? '+' : ''}${money(t.amount)}</td><td class="right num">${money(t.balanceAfter)}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">ยังไม่มีรายการ</td></tr>'}
    </tbody></table></div>`);
}
function pwModal(u) {
  modal(`ตั้งรหัสผ่านใหม่ให้ ${u}`, `<div class="field"><label for="npw">รหัสผ่านใหม่</label><input class="input" id="npw"></div><div class="bad" id="perr" style="min-height:22px"></div>`,
    [{ label: 'ยกเลิก' }, { label: 'บันทึก', cls: 'pri', fn: async () => {
      const r = await A.updateUser(u, { password: $('#npw').value });
      if (!r.ok) { $('#perr').textContent = r.error; return false; }
      toast('ตั้งรหัสผ่านใหม่แล้ว');
    } }]);
}
V.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const u = b.dataset.u;
  if (b.dataset.act === 'new') return newMember();
  if (b.dataset.act === 'credit') return creditModal(u);
  if (b.dataset.act === 'tx') return txModal(u);
  if (b.dataset.act === 'pw') return pwModal(u);
  if (b.dataset.act === 'status') {
    const to = b.dataset.s === 'active' ? 'suspended' : 'active';
    const r = await A.updateUser(u, { status: to });
    if (!r.ok) return toast(r.error, true);
    toast(to === 'active' ? `เปิดใช้ ${u} แล้ว` : `ระงับ ${u} แล้ว`); render();
  }
});
V.addEventListener('input', e => { if (e.target.id === 'q') { q = e.target.value.trim().toLowerCase(); const pos = e.target.selectionStart; render().then(() => { const i = $('#q'); i.focus(); i.setSelectionRange(pos, pos); }); } });
U.start('members', render);
}
