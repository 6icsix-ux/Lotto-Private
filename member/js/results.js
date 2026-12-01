// ===== หน้าตรวจรางวัล (results.html) =====
{
const D = window.LOTTO_DATA, A = window.API, T = A.time, U = window.UI;
const { $, $$, esc, pad, money, DAYS, fmtDate, fmtDT, perTxt, hms, grad, sum, wlCls, wlTxt, STATUS, IDLE_MIN, toast, modal, pillset, billDetail, refreshMe } = U;
const V = $('#view');
let resDate = null, myNum = '';
const roundOn = (m, ds) => A.roundById(m.id + '_' + ds);
// งวดย้อนหลังที่ออกผลแล้วของตลาด (ไล่ย้อนวันละ 1 วัน)
function history(m, n, maxDays = 90) {
  const out = []; let ds = T.dateStr();
  for (let i = 0; i < maxDays && out.length < n; i++, ds = T.addDays(ds, -1)) {
    const r = roundOn(m, ds), res = A.resultOf(r);
    if (res) out.push({ r, res, date: ds });
  }
  return out;
}
const linkBtn = m => m.link ? `<a class="btn sm" href="${m.link}" target="_blank" rel="noopener">เว็บผลทางการ ↗</a>` : '';
const hm = t => fmtDT(t).slice(-5);
const SEARCH_ICO = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>';
// สถานะงวด: เปิดรับ / ปิดรับ รอผล / ออกผลแล้ว
function roundStatus(round, result) {
  const now = Date.now();
  if (result) return `<span class="ok">ออกผล ${hm(round.resultAt)} น.</span>`;
  if (now < round.closeAt) return `<span class="pri">เปิดรับถึง ${hm(round.closeAt)} น.</span>`;
  return `<span class="warn">ปิดรับ ${hm(round.closeAt)} / รอผล</span>`;
}
// หน้าต่างดูผลของงวด
function showResult(m, round) {
  const res = A.resultOf(round), isTH = m.id === 'th';
  const cell = (label, v, big) => `<div class="rbox${big ? ' big' : ''}"><small>${label}</small><b>${v ?? '-'}</b></div>`;
  const body = `<div class="rhead">${U.flag(m)}<div><b>${m.n}</b><div class="mut small">งวด ${perTxt(round.date)}</div></div></div>
    <div class="rmeta"><span>ปิดรับ <b>${fmtDT(round.closeAt)}</b></span><span>${res ? `ออกผล <b>${fmtDT(round.resultAt)}</b>` : `<span class="warn">รอผล (ประมาณ ${hm(round.resultAt)} น.)</span>`}</span></div>
    ${res ? `<div class="rgrid">${isTH ? cell('รางวัลที่ 1', res.first6, true) : ''}
      ${cell('3 ตัวบน', res.top3)}${cell('2 ตัวบน', res.top3.slice(1))}${cell('2 ตัวล่าง', res.bottom2)}</div>`
      : '<div class="empty">ยังไม่ออกผลงวดนี้</div>'}`;
  const acts = [{ label: 'ผลย้อนหลัง', fn: () => { location.hash = m.id; } }];
  if (m.link) acts.push({ label: 'เว็บผลทางการ ↗', fn: () => window.open(m.link, '_blank', 'noopener') });
  acts.push({ label: 'ปิด', cls: 'gold' });
  modal('ดูผลรางวัล', body, acts);
}
const ico = m => `${U.flag(m, 'mini')}`;
function hitOf(res) {
  if (!res || !myNum) return '';
  const h = [];
  if (myNum.length === 3) {
    if (myNum === res.top3) h.push('3 ตัวบน');
    else if ([...myNum].sort().join('') === [...res.top3].sort().join('')) h.push('3 ตัวโต๊ด');
  }
  if (myNum.length === 2) { if (myNum === res.top3.slice(1)) h.push('2 ตัวบน'); if (myNum === res.bottom2) h.push('2 ตัวล่าง'); }
  return h.join(' + ');
}
async function viewResults() {
  const today = T.dateStr();
  if (!resDate) resDate = today;
  if (A.preloadHistory) await A.preloadHistory('th', 5);
  const th = A.market('th'), thHist = history(th, 5);
  const r = await A.listResults(resDate);
  const rows = D.GROUPS.map(g => {
    const list = r.data.filter(x => x.market.g === g.id && x.round);
    if (!list.length) return '';
    return `<tr class="grprow"><td colspan="6">${g.title}</td></tr>` + list.map(({ market: m, round, result }) => {
      const hit = hitOf(result);
      const two = result ? result.top3.slice(1) : null;
      const dash = '<span class="mut">-</span>';
      return `<tr class="${hit ? 'hitrow' : ''}"><td data-l="ตลาดหวย"><a class="mlink" href="results.html#${m.id}">${ico(m)}${m.n}</a>${hit ? ` <span class="badge b-won">ถูก ${hit}</span>` : ''}</td>
        <td data-l="สถานะ" class="hide-sm small">${roundStatus(round, result)}</td>
        <td data-l="3 ตัวบน" class="center rnum">${result ? result.top3 : dash}</td>
        <td data-l="2 ตัวบน" class="center rnum hide-sm">${result ? two : dash}</td>
        <td data-l="2 ตัวล่าง" class="center rnum">${result ? result.bottom2 : dash}</td>
        <td data-l="ดูผล" class="center"><button class="btn sm viewbtn" data-view="${m.id}" data-date="${round.date}">${SEARCH_ICO}ดูผล</button></td></tr>`;
    }).join('');
  }).join('');
  V.innerHTML = `<section class="panel">
      <div class="reshead">${ico(th)}<h2 style="margin:0"><a href="results.html#th" class="mlink">${th.n}</a> <span class="mut" style="font-size:16px;font-weight:400">(ย้อนหลัง 5 งวดล่าสุด)</span></h2>${linkBtn(th)}</div>
      <div class="scroll"><table class="stack restab"><thead><tr><th>ชื่องวด</th><th class="center">รางวัลที่ 1</th><th class="center">3 ตัวบน</th><th class="center">2 ตัวบน</th><th class="center">2 ตัวล่าง</th></tr></thead><tbody>
      ${thHist.map(x => `<tr><td data-l="ชื่องวด"><b>${perTxt(x.date)}</b></td><td data-l="รางวัลที่ 1" class="center rnum big">${x.res.first6}</td>
        <td data-l="3 ตัวบน" class="center rnum">${x.res.top3}</td><td data-l="2 ตัวบน" class="center rnum">${x.res.top3.slice(1)}</td><td data-l="2 ตัวล่าง" class="center rnum">${x.res.bottom2}</td></tr>`).join('') || '<tr><td colspan="5" class="empty">ยังไม่มีผล</td></tr>'}
      </tbody></table></div></section>
    <section class="panel">
      <div class="datenav"><button class="btn pri" data-dnav="-1" aria-label="วันก่อนหน้า">‹</button>
        <input class="input" type="date" id="resDate" value="${resDate}" max="${today}" style="width:auto">
        <button class="btn pri" data-dnav="1" aria-label="วันถัดไป" ${resDate >= today ? 'disabled' : ''}>›</button>
        <span class="mut">${perTxt(resDate)}</span>
        <span class="grow"></span>
        <label for="myNum" class="mut">ตรวจเลขของฉัน</label><input class="input" id="myNum" inputmode="numeric" maxlength="3" placeholder="2 หรือ 3 หลัก" value="${esc(myNum)}" style="width:140px"></div>
      <div class="scroll" style="margin-top:12px"><table class="restab daytab"><thead><tr><th>ตลาดหวย</th><th class="hide-sm">สถานะ</th><th class="center">3 ตัวบน</th><th class="center hide-sm">2 ตัวบน</th><th class="center">2 ตัวล่าง</th><th class="center">ดูผล</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="6" class="empty">ไม่มีงวดในวันนี้</td></tr>'}</tbody></table></div>
      <p class="mut small" style="margin:8px 0 0">"-" = ยังไม่ออกผล · กด "ดูผล" เพื่อดูรายละเอียดงวด · กดชื่อตลาดเพื่อดูผลย้อนหลัง${A.LIVE ? "" : " · ผลในเวอร์ชันนี้เป็นผลจำลอง"}</p></section>`;
  V.onclick = e => {
    const v = e.target.closest('[data-view]');
    if (v) { const m = A.market(v.dataset.view); return showResult(m, roundOn(m, v.dataset.date)); }
    const b = e.target.closest('[data-dnav]'); if (b) { const n = T.addDays(resDate, +b.dataset.dnav); if (n <= today) { resDate = n; viewResults(); } }
  };
  V.onchange = e => {
    if (e.target.id === 'resDate' && e.target.value) { resDate = e.target.value > today ? today : e.target.value; viewResults(); }
    if (e.target.id === 'myNum') { myNum = e.target.value.replace(/\D/g, ''); viewResults(); }
  };
}
// ผลย้อนหลังของตลาดเดียว (#result-<id>)
async function viewMarketResults(id) {
  const m = A.market(id); if (!m) { location.hash = ''; return; }
  if (A.preloadHistory) await A.preloadHistory(m.id, 15);
  const isTH = m.id === 'th', list = history(m, 15);
  V.innerHTML = `<section class="panel">
    <div class="reshead"><a class="btn sm" href="results.html">« กลับ</a>${ico(m)}<h2 style="margin:0">${m.n} <span class="mut" style="font-size:16px;font-weight:400">(ย้อนหลัง ${list.length} งวด)</span></h2>${linkBtn(m)}</div>
    <div class="scroll"><table class="stack restab"><thead><tr><th>ชื่องวด</th>${isTH ? '<th class="center">รางวัลที่ 1</th>' : ''}<th class="center">3 ตัวบน</th><th class="center">2 ตัวบน</th><th class="center">2 ตัวล่าง</th></tr></thead><tbody>
    ${list.map(x => `<tr><td data-l="ชื่องวด"><b>${perTxt(x.date)}</b></td>${isTH ? `<td data-l="รางวัลที่ 1" class="center rnum big">${x.res.first6}</td>` : ''}
      <td data-l="3 ตัวบน" class="center rnum">${x.res.top3}</td><td data-l="2 ตัวบน" class="center rnum">${x.res.top3.slice(1)}</td>
      <td data-l="2 ตัวล่าง" class="center rnum">${x.res.bottom2}</td></tr>`).join('') || '<tr><td colspan="5" class="empty">ยังไม่มีผล</td></tr>'}
    </tbody></table></div>
    ${A.LIVE ? "" : `<p class="mut small" style="margin:8px 0 0">ผลในเวอร์ชันนี้เป็นผลจำลอง</p>`}</section>`;
}

// results.html = ผลรายวัน · results.html#<ตลาด> = ผลย้อนหลังของตลาดนั้น
function route() {
  V.onclick = null; V.onchange = null;
  const id = location.hash.slice(1);
  window.scrollTo(0, 0);
  return id ? viewMarketResults(id) : viewResults();
}
window.addEventListener('hashchange', route);
U.start('results', route);
}
