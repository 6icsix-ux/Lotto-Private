// ===== ส่วนเอเย่นต์: บิลในสาย (agent/bills.html) =====
{
const A = window.API, T = A.time, U = window.UI;
const { $, esc, money, fmtDT, fmtDate, sum, STATUS, pillset, billDetail, modal, toast } = U;
const V = $('#view');
let range = 'today', status = 'all', who = new URLSearchParams(location.search).get('who') || '';
if (who) range = 'all';   // มาจากหน้าบัญชีการเงิน: แสดงบิลทั้งหมดของสมาชิกคนนั้น
const RANGES = { today: 'วันนี้', week: '7 วัน', all: 'ทั้งหมด' };
const STS = { all: 'ทุกสถานะ', pending: 'รอผล', won: 'ถูกรางวัล', lost: 'ไม่ถูก', cancelled: 'ยกเลิก' };
let cache = [];
async function render() {
  const r = await A.lineBills(); if (!r.ok) { V.innerHTML = `<p class="bad">${esc(r.error)}</p>`; return; }
  cache = r.data;
  const from = range === 'all' ? 0 : T.epoch(range === 'today' ? T.dateStr() : T.addDays(T.dateStr(), -6), '00:00');
  const users = [...new Set(cache.map(b => b.username))].sort();
  const list = cache.filter(b => b.at >= from && (status === 'all' || b.status === status) && (!who || b.username === who));
  const live = list.filter(b => b.status !== 'cancelled');
  V.innerHTML = `<section class="panel"><h2>บิลในสาย</h2>
    <div class="pills">${pillset('range', RANGES, range)}</div>
    <div class="formrow" style="margin-top:10px">
      <div class="field"><label for="st">สถานะ</label><select class="input" id="st">${Object.entries(STS).map(([k, t]) => `<option value="${k}" ${k === status ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div class="field"><label for="who">สมาชิก</label><select class="input" id="who"><option value="">ทุกคน</option>${users.map(u => `<option ${u === who ? 'selected' : ''}>${esc(u)}</option>`).join('')}</select></div>
    </div>
    <div class="scroll" style="margin-top:12px"><table class="stack"><thead><tr><th>บิล</th><th>เวลา</th><th>สมาชิก</th><th>ตลาด</th><th>งวด</th><th class="right">ยอดแทง</th><th class="right">จ่ายจริง</th><th class="right">ได้</th><th>สถานะ</th><th></th></tr></thead><tbody>
    ${list.map(b => `<tr class="rowlink" tabindex="0" data-bill="${b.id}"><td data-l="บิล"><b>${b.id}</b></td><td data-l="เวลา" class="num">${fmtDT(b.at)}</td>
      <td data-l="สมาชิก">${esc(b.username)}</td><td data-l="ตลาด">${A.market(b.marketId).n}</td><td data-l="งวด">${fmtDate(b.date)}</td>
      <td data-l="ยอดแทง" class="right num">${money(b.gross)}</td><td data-l="จ่ายจริง" class="right num">${money(b.total)}</td>
      <td data-l="ได้" class="right num ${b.win ? 'ok' : ''}">${money(b.win)}</td><td data-l="สถานะ"><span class="badge b-${b.status}">${STATUS[b.status]}</span>${b.status === 'cancelled' && b.cancelledBy ? `<small class="mut cby">โดย ${esc(b.cancelledBy)}</small>` : ''}</td>
      <td data-l="">${canCancel(b) ? `<button class="btn sm danger" data-cancel="${b.id}">ยกเลิก</button>` : ''}</td></tr>`).join('')
      || '<tr><td colspan="10" class="empty">ไม่มีบิล</td></tr>'}
    </tbody>${list.length ? `<tfoot><tr><td colspan="5" data-l="">รวม ${list.length} บิล (ไม่นับบิลยกเลิก)</td><td class="right num" data-l="ยอดแทง">${money(sum(live, b => b.gross))}</td>
      <td class="right num" data-l="จ่ายจริง">${money(sum(live, b => b.total))}</td><td class="right num ok" data-l="ได้">${money(sum(live, b => b.win))}</td><td></td><td></td></tr></tfoot>` : ''}</table></div></section>`;
}
// ยกเลิกได้เฉพาะบิลที่รอผล และหวยงวดนั้นยังไม่ปิด
const canCancel = b => { const r = A.roundById(b.roundId); return b.status === 'pending' && !!r && Date.now() < r.closeAt; };
function askCancel(id) {
  const b = cache.find(x => x.id === id); if (!b) return;
  modal('ยกเลิกบิล', `<p style="margin:0 0 10px">ยกเลิกบิล <b>${esc(id)}</b> ของ <b>${esc(b.username)}</b> (${money(b.total)} ฿) และคืนเครดิตให้สมาชิก<br><span class="mut small">บิลไม่ถูกลบ ยังดูย้อนหลังได้ พร้อมบันทึกว่าใครยกเลิก</span></p>
    <div class="field"><label for="cReason">เหตุผล (จำเป็น)</label><input class="input" id="cReason" maxlength="100" placeholder="เช่น สมาชิกแทงผิดเลข" autocomplete="off"></div>`,
    [{ label: 'ไม่' }, { label: 'ยกเลิกบิล', cls: 'danger', fn: async () => {
      const reason = ($('#cReason').value || '').trim();
      if (!reason) { toast('ใส่เหตุผลที่ยกเลิกบิล', true); $('#cReason').focus(); return false; }
      const x = await A.cancelBill(id, reason);
      if (!x.ok) { toast(x.error, true); return false; }
      toast('ยกเลิกบิลและคืนเครดิตแล้ว'); render();
    } }]);
  setTimeout(() => $('#cReason') && $('#cReason').focus(), 50);
}
V.addEventListener('click', e => {
  const c = e.target.closest('[data-cancel]'); if (c) { e.stopPropagation(); return askCancel(c.dataset.cancel); }
  const p = e.target.closest('[data-pill="range"]'); if (p) { range = p.dataset.v; return render(); }
  const r = e.target.closest('[data-bill]'); if (r) billDetail(cache.find(b => b.id === r.dataset.bill), render);
});
V.addEventListener('keydown', e => { const r = e.target.closest('[data-bill]'); if (r && e.key === 'Enter') billDetail(cache.find(b => b.id === r.dataset.bill), render); });
V.addEventListener('change', e => { if (e.target.id === 'st') { status = e.target.value; render(); } if (e.target.id === 'who') { who = e.target.value; render(); } });
U.start('bills', render);
}
