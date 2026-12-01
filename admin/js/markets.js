// ===== ส่วนแอดมิน (เมนูเจ้าของเว็บ): ตลาดหวย (admin/markets.html) =====
// เปิด / ปิดชั่วคราว / งดให้บริการ และเวลาปิดรับของแต่ละตลาด
{
const D = window.LOTTO_DATA, A = window.API, U = window.UI;
const { $, esc, toast, flag } = U;
const V = $('#view');
let grp = 'all';
const ST = { active: 'เปิดให้บริการ', paused: 'ปิดชั่วคราว', retired: 'งดให้บริการ' };
const DAYN = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];
const daysTxt = d => d.length === 7 ? 'ทุกวัน' : d.join() === '1,2,3,4,5' ? 'จ–ศ' : d.length ? d.map(i => DAYN[i]).join(' ') : '—';
function render() {
  const list = D.MARKETS.filter(m => grp === 'all' || m.g === grp);
  V.innerHTML = `<section class="panel"><h2>ตลาดหวย <span class="mut" style="font-size:16px;font-weight:400">(${D.MARKETS.length} ตลาด)</span></h2>
    <div class="pills"><button data-g="all" class="${grp === 'all' ? 'on' : ''}">ทั้งหมด</button>${D.GROUPS.map(g => `<button data-g="${g.id}" class="${grp === g.id ? 'on' : ''}">${g.title.replace('กลุ่ม', '')}</button>`).join('')}</div>
    <div class="scroll" style="margin-top:12px"><table class="stack mtab"><thead><tr><th>ตลาด</th><th>วันเปิด</th><th>ปิดรับ</th><th>สถานะ</th><th>ข้อความตอนปิดชั่วคราว</th><th></th></tr></thead><tbody>
    ${list.map(m => `<tr data-m="${m.id}"><td data-l="ตลาด">${flag(m, 'mini')}<b>${m.n}</b></td><td data-l="วันเปิด">${daysTxt(m.days)}</td>
      <td data-l="ปิดรับ"><input class="input" type="time" data-k="close" value="${m.close}">${m.next ? ' <small class="mut">(+1 วัน)</small>' : ''}</td>
      <td data-l="สถานะ"><select class="input" data-k="status">${Object.entries(ST).map(([k, t]) => `<option value="${k}" ${k === m.status ? 'selected' : ''}>${t}</option>`).join('')}</select></td>
      <td data-l="ข้อความ"><input class="input" data-k="reopen" value="${esc(m.reopen || '')}" placeholder="เช่น วันที่ 10 ธ.ค. เวลา 00:01" ${m.status === 'paused' ? '' : 'disabled'}></td>
      <td><button class="btn sm pri" data-save="${m.id}">บันทึก</button></td></tr>`).join('')}
    </tbody></table></div>
    <p class="hint">เปลี่ยนเวลาปิดรับมีผลกับงวดที่ยังไม่ถึงเวลาปิด · ปิดชั่วคราว/งดให้บริการ = สมาชิกแทงตลาดนั้นไม่ได้</p></section>`;
}
V.addEventListener('click', async e => {
  const g = e.target.closest('[data-g]'); if (g) { grp = g.dataset.g; return render(); }
  const s = e.target.closest('[data-save]'); if (!s) return;
  const tr = s.closest('tr'), v = k => tr.querySelector(`[data-k="${k}"]`).value;
  const r = await A.updateMarket(s.dataset.save, { close: v('close'), status: v('status'), reopen: v('reopen') });
  if (!r.ok) return toast(r.error, true);
  toast(`บันทึก ${r.data.n} แล้ว`); render();
});
V.addEventListener('change', e => { if (e.target.dataset.k === 'status') e.target.closest('tr').querySelector('[data-k="reopen"]').disabled = e.target.value !== 'paused'; });
U.start('markets', render);
}
