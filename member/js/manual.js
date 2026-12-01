// ===== หน้าคู่มือการใช้งาน (manual.html) =====
{
const D = window.LOTTO_DATA, A = window.API, T = A.time, U = window.UI;
const { $, $$, esc, pad, money, DAYS, fmtDate, fmtDT, perTxt, hms, grad, sum, wlCls, wlTxt, STATUS, IDLE_MIN, toast, modal, pillset, billDetail, refreshMe } = U;
const V = $('#view');
function render() {
  V.innerHTML = `<section class="panel manual"><h2>คู่มือการใช้งาน</h2>
    <h3 style="margin:8px 0">วิธีแทง</h3>
    <ol style="margin:0 0 12px;padding-left:20px">
      <li>เมนู <b>แทงหวย</b> → กดการ์ดตลาดที่ยังเปิดรับ (มีเวลานับถอยหลัง)</li>
      <li>เลือกอัตราจ่าย และรูปแบบการแทง (A / B / มือถือ)</li>
      <li>ใส่เลขและราคา แล้วกดเพิ่มเข้าบิล</li>
      <li>ตรวจรายการในบิล แก้ราคาหรือลบได้ แล้วกด <b>บันทึก</b></li></ol>
    <h3 style="margin:8px 0">ประเภทและอัตราจ่าย (${D.PACKAGES[0].name})</h3>
    <div class="scroll"><table><thead><tr><th>ประเภท</th><th>ถูกเมื่อ</th><th class="right">บาทละ</th><th class="right">ต่ำสุด–สูงสุด</th></tr></thead><tbody>
    ${D.BET_TYPES.map(t => `<tr><td>${t.name}</td><td>${{ '3top': 'ตรงกับ 3 ตัวบนทุกตำแหน่ง', '3tod': 'ตัวเลขชุดเดียวกับ 3 ตัวบน สลับตำแหน่งได้', '2top': 'ตรงกับ 2 ตัวท้ายของ 3 ตัวบน', '2bottom': 'ตรงกับ 2 ตัวล่าง', runTop: 'มีเลขนี้อยู่ใน 3 ตัวบน', runBottom: 'มีเลขนี้อยู่ใน 2 ตัวล่าง' }[t.id]}</td>
      <td class="right">${D.PACKAGES[0].rates[t.id][0]}</td><td class="right num">${t.min}–${t.max.toLocaleString()}</td></tr>`).join('')}
    </tbody></table></div>
    <h3 style="margin:14px 0 8px">ตัวช่วย</h3>
    <ul style="margin:0 0 12px;padding-left:20px">
      <li><b>แทงแบบ A</b>: แทงเร็ว (2 ตัว, 3 ตัว, 6 กลับ, รูด-19 ประตู, วิ่ง), ตาราง 2 ตัว/3 ตัว, ตารางวิ่ง และจับวิน</li>
      <li><b>แทงแบบ B</b>: กดเลือกเลขจากแผง 00–99 หรือ 000–999</li>
      <li><b>แทงแบบมือถือ</b>: แป้นตัวเลขใหญ่ กดครบหลักแล้วเข้าบิลทันที</li>
      <li><b>กลับเลข / 6 กลับ</b>: เพิ่มเลขทุกการสลับตำแหน่ง เช่น 123 → 123, 132, 213, 231, 312, 321</li>
      <li><b>รูด-19 ประตู</b>: ใส่ 1 หลัก ได้เลข 2 ตัวที่มีเลขนั้นทั้งหมด 19 ตัว</li>
      <li><b>จับวิน</b>: ใส่หลายหลัก ระบบจับคู่เป็นเลข 2 หรือ 3 ตัวให้</li>
      <li><b>ส่วนลด</b>: แต่ละแพ็กเกจมีส่วนลดต่างกัน ยอดที่หักจริง = ยอดแทง − ส่วนลด</li>
      <li><b>เลขจ่ายครึ่ง / ปิดรับ</b>: เลขจ่ายครึ่งได้รางวัลครึ่งหนึ่ง เลขปิดรับแทงไม่ได้</li></ul>
    <h3 style="margin:8px 0">ยกเลิกบิล และตรวจผล</h3>
    <p style="margin:0 0 12px">กดที่บิลเพื่อดูรายละเอียด แล้วกด <b>ยกเลิกบิล</b> ได้ก่อนหวยงวดนั้นปิดรับ ระบบจะคืนเครดิตทันที (บิลไม่ถูกลบ ยังดูย้อนหลังได้) เมื่อผลออก ระบบจะตรวจบิลและเพิ่มเครดิตรางวัลให้เอง ดูความเคลื่อนไหวทั้งหมดได้ที่ <b>บัญชีการเงิน</b></p>
    <h3 style="margin:8px 0">ความปลอดภัย</h3>
    <p style="margin:0 0 12px">ต้องเข้าสู่ระบบใหม่ทุกครั้งที่ปิดแท็บหรือปิดเบราว์เซอร์ และระบบจะออกจากระบบเองเมื่อไม่ได้ใช้งาน ${IDLE_MIN} นาที</p>
    ${A.LIVE ? '' : `<div style="border-top:1px dashed var(--line);padding-top:12px;margin-top:12px">
      <p class="mut" style="margin:0 0 8px">สำหรับนักพัฒนา: ข้อมูลทั้งหมดในเวอร์ชันนี้เป็นข้อมูลจำลองที่เก็บในเบราว์เซอร์</p>
      <button class="btn danger" id="resetDemo">ล้างข้อมูลจำลอง</button></div>`}
  </section>`;
  if ($('#resetDemo')) $('#resetDemo').onclick = () => modal('ล้างข้อมูลจำลอง', '<p>บิล ประวัติ และเครดิตจะกลับเป็นค่าเริ่มต้น (5,000) และต้องเข้าสู่ระบบใหม่</p>',
    [{ label: 'ยกเลิก' }, { label: 'ล้างข้อมูล', cls: 'danger', fn: () => { A.resetDemo(); U.logout('ล้างข้อมูลแล้ว กรุณาเข้าสู่ระบบใหม่'); } }]);
}

U.start('manual', render);
}
