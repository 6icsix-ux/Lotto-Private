// ===== ส่วนแอดมิน (เมนูเจ้าของเว็บ): ผู้ใช้ทั้งหมด (admin/users.html) =====
// เจ้าของเว็บสร้างผู้ใช้ทุกบทบาท · ตั้งบทบาท/ย้ายสาย/ระงับ · ปรับเครดิต
// แอดมิน (ลงเลขปิดรับของสาย) และสมาชิก ต้องสังกัดเอเย่นต์ (หรือเจ้าของเว็บ)
{
const A = window.API, U = window.UI;
const { $, esc, money, toast, modal } = U;
const V = $('#view');
let role = 'all', q = '', users = [];
const ROLES = { all: 'ทั้งหมด', owner: 'เจ้าของเว็บ', agent: 'เอเย่นต์', admin: 'แอดมิน', member: 'สมาชิก' };
const canManage = () => true;   // หน้านี้เปิดได้เฉพาะเจ้าของเว็บ
async function render() {
  const r = await A.listUsers(); if (!r.ok) { V.innerHTML = `<p class="bad">${esc(r.error)}</p>`; return; }
  users = r.data;
  const list = users.filter(u => (role === 'all' || u.role === role) && (!q || u.username.includes(q)));
  V.innerHTML = `<section class="panel"><h2>ผู้ใช้ <span class="mut" style="font-size:16px;font-weight:400">(${users.length} บัญชี)</span></h2>
    <div class="pills">${Object.entries(ROLES).map(([k, t]) => `<button data-role="${k}" class="${k === role ? 'on' : ''}">${t} ${k === 'all' ? '' : `<small class="mut">${users.filter(u => u.role === k).length}</small>`}</button>`).join('')}</div>
    <div class="inrow" style="margin-top:10px"><input class="input" id="q" placeholder="ค้นหาชื่อผู้ใช้" value="${esc(q)}" style="max-width:260px"><span class="grow"></span><button class="btn pri" data-act="new">+ สร้างผู้ใช้</button></div>
    <div class="scroll" style="margin-top:12px"><table class="stack"><thead><tr><th>ชื่อผู้ใช้</th><th>บทบาท</th><th>สังกัด</th><th>สถานะ</th><th class="right">คนในสาย</th><th class="right">เครดิต</th><th>จัดการ</th></tr></thead><tbody>
    ${list.map(u => `<tr><td data-l="ชื่อผู้ใช้"><b>${esc(u.username)}</b></td><td data-l="บทบาท"><span class="tag ${u.role === 'owner' ? 'warn' : ''}">${u.roleName}</span></td>
      <td data-l="สังกัด">${u.agent ? esc(u.agent) : '<span class="mut">—</span>'}</td>
      <td data-l="สถานะ">${u.status === 'active' ? '<span class="tag ok">ปกติ</span>' : '<span class="tag bad">ระงับ</span>'}</td>
      <td data-l="ในสาย" class="right">${u.role === 'agent' || u.role === 'owner' ? u.members : '—'}</td>
      <td data-l="เครดิต" class="right num">${money(u.balance)}</td>
      <td data-l="จัดการ">${canManage(u) ? `<div class="inrow"><button class="btn sm" data-edit="${u.username}">แก้ไข</button><button class="btn sm pri" data-credit="${u.username}">เครดิต</button></div>` : '<span class="mut small">เฉพาะเจ้าของเว็บ</span>'}</td></tr>`).join('')
      || '<tr><td colspan="7" class="empty">ไม่พบผู้ใช้</td></tr>'}
    </tbody></table></div>
    <p class="hint">ลำดับ: เจ้าของเว็บ → เอเย่นต์ (→ เอเย่นต์ลูก ได้ 1 ชั้น) · แอดมิน (ลงเลขปิดรับได้อย่างเดียว) และสมาชิกต้องสังกัดเอเย่นต์ (หรือเจ้าของเว็บ) · เครดิตเป็นเครดิตเล่น ไม่ใช่เงินจริง</p></section>`;
}
const agentOpts = cur => users.filter(u => u.role === 'agent' || u.role === 'owner').map(u => `<option value="${u.username}" ${u.username === cur ? 'selected' : ''}>${esc(u.username)} (${u.roleName})</option>`).join('');
const roleOpts = cur => ['member', 'admin', 'agent'].map(k => `<option value="${k}" ${k === cur ? 'selected' : ''}>${ROLES[k]}</option>`).join('');
// สมาชิก/แอดมิน: เลือกเอเย่นต์ที่สังกัด · เอเย่นต์: เลือกเอเย่นต์แม่ได้ (ว่าง = ชั้นบน · มีได้ 2 ชั้น)
function toggleAgent() {
  const isAg = $('#urole').value === 'agent', sel = $('#uag'), cur = sel.value;
  $('#uagLbl').textContent = isAg ? 'เอเย่นต์แม่ (ว่าง = เอเย่นต์ชั้นบน)' : 'สังกัดเอเย่นต์';
  sel.innerHTML = isAg ? '<option value="">— ชั้นบน —</option>' + users.filter(u => u.role === 'agent' && !u.agent && u.username !== sel.dataset.self).map(u => `<option value="${u.username}" ${u.username === cur ? 'selected' : ''}>${esc(u.username)}</option>`).join('') : agentOpts(cur);
}
function newUser() {
  modal('สร้างผู้ใช้', `
    <div class="field"><label for="nu">ชื่อผู้ใช้ (a-z 0-9 _)</label><input class="input" id="nu" autocapitalize="off"></div>
    <div class="field"><label for="np">รหัสผ่าน</label><input class="input" id="np"></div>
    <div class="field"><label for="urole">บทบาท</label><select class="input" id="urole">${roleOpts('member')}</select></div>
    <div class="field" id="uagWrap"><label for="uag" id="uagLbl">สังกัดเอเย่นต์</label><select class="input" id="uag">${agentOpts()}</select></div>
    <div class="field"><label for="nc">เครดิตเริ่มต้น</label><input class="input" id="nc" inputmode="decimal" value="0"></div>
    <div class="bad" id="nerr" style="min-height:22px"></div>`,
  [{ label: 'ยกเลิก' }, { label: 'สร้าง', cls: 'pri', fn: async () => {
    const r = await A.createUser({ username: $('#nu').value, password: $('#np').value, role: $('#urole').value, agent: $('#uag').value, credit: +$('#nc').value || 0 });
    if (!r.ok) { $('#nerr').textContent = r.error; return false; }
    toast(`สร้าง ${r.data.username} (${r.data.roleName}) แล้ว`); render();
  } }]);
  $('#urole').onchange = toggleAgent; toggleAgent(); $('#nu').focus();
}
function editUser(name) {
  const u = users.find(x => x.username === name), owner = u.role === 'owner';
  modal(`แก้ไข ${name}`, `
    ${owner ? '<p class="mut">บัญชีเจ้าของเว็บ เปลี่ยนบทบาทไม่ได้</p>' : `<div class="field"><label for="urole">บทบาท</label><select class="input" id="urole">${roleOpts(u.role)}</select></div>
    <div class="field" id="uagWrap"><label for="uag" id="uagLbl">สังกัดเอเย่นต์</label><select class="input" id="uag" data-self="${u.username}">${agentOpts(u.agent)}</select></div>`}
    <div class="field"><label for="ust">สถานะ</label><select class="input" id="ust"><option value="active" ${u.status === 'active' ? 'selected' : ''}>ปกติ</option><option value="suspended" ${u.status !== 'active' ? 'selected' : ''}>ระงับ</option></select></div>
    <div class="field"><label for="upw">ตั้งรหัสผ่านใหม่ (เว้นว่าง = ไม่เปลี่ยน)</label><input class="input" id="upw"></div>
    <div class="bad" id="eerr" style="min-height:22px"></div>`,
  [{ label: 'ยกเลิก' }, { label: 'บันทึก', cls: 'pri', fn: async () => {
    const body = { status: $('#ust').value };
    if (!owner) { body.role = $('#urole').value; body.agent = $('#uag').value; }
    if ($('#upw').value) body.password = $('#upw').value;
    const r = await A.updateUser(name, body);
    if (!r.ok) { $('#eerr').textContent = r.error; return false; }
    toast('บันทึกแล้ว'); render();
  } }]);
  if (!owner) { $('#urole').onchange = toggleAgent; toggleAgent(); }
}
function creditModal(name) {
  modal(`เครดิตของ ${name}`, `
    <div class="seg" id="cdir" style="width:100%"><button data-d="1" class="on" style="flex:1">เพิ่มเครดิต</button><button data-d="-1" style="flex:1">ลดเครดิต</button></div>
    <div class="field" style="margin-top:12px"><label for="camt">จำนวน</label><input class="input" id="camt" inputmode="decimal"></div>
    <div class="field"><label for="cnote">หมายเหตุ</label><input class="input" id="cnote" maxlength="50"></div>
    <div class="bad" id="cerr" style="min-height:22px"></div>`,
  [{ label: 'ยกเลิก' }, { label: 'บันทึก', cls: 'pri', fn: async () => {
    const amt = +$('#camt').value;
    if (!(amt > 0)) { $('#cerr').textContent = 'ใส่จำนวนมากกว่า 0'; return false; }
    const r = await A.adjustCredit(name, +$('#cdir .on').dataset.d * amt, $('#cnote').value);
    if (!r.ok) { $('#cerr').textContent = r.error; return false; }
    toast(`เครดิต ${name} คงเหลือ ${money(r.data)}`); render();
  } }]);
  $('#cdir').onclick = e => { const b = e.target.closest('button'); if (!b) return; $('#cdir .on').classList.remove('on'); b.classList.add('on'); };
  $('#camt').focus();
}
V.addEventListener('click', e => {
  const t = e.target.closest('[data-role]'); if (t) { role = t.dataset.role; return render(); }
  if (e.target.closest('[data-act="new"]')) return newUser();
  const ed = e.target.closest('[data-edit]'); if (ed) return editUser(ed.dataset.edit);
  const cr = e.target.closest('[data-credit]'); if (cr) return creditModal(cr.dataset.credit);
});
V.addEventListener('input', e => { if (e.target.id === 'q') { q = e.target.value.trim().toLowerCase(); const pos = e.target.selectionStart; render().then(() => { const i = $('#q'); i.focus(); i.setSelectionRange(pos, pos); }); } });
U.start('users', render);
}
