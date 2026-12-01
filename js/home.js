// ===== หน้าแทงหวย: รายการตลาด (home.html) =====
{
const D = window.LOTTO_DATA, A = window.API, U = window.UI, $ = U.$;
const V = $('#view');
let homeFilter = 'all', showStop = false;
async function render() {
  const { data } = await A.listMarkets();
  const order = { open: 0, wait: 1, done: 2, off: 3 };
  const groups = D.GROUPS.filter(g => homeFilter === 'all' || g.id === homeFilter).map(g => {
    const all = data.filter(m => m.g === g.id), nStop = all.filter(m => m.stop).length;
    const list = all.filter(m => showStop || !m.stop)
      .sort((a, b) => order[a.state.code] - order[b.state.code] || (a.state.left || 0) - (b.state.left || 0));
    return `<section class="panel"><h2>${g.title} <span class="mut gcount">${list.filter(m => m.state.code === 'open').length} ตลาดเปิดอยู่</span></h2><div class="grid">${list.map(marketCard).join('')}</div>${nStop && !showStop ? `<p class="mut small stopnote">ซ่อนตลาดที่งดให้บริการ ${nStop} ตลาด</p>` : ''}</section>`;
  }).join('');
  V.innerHTML = `<div class="pills" id="hf">${[{ id: 'all', title: 'ทั้งหมด' }, ...D.GROUPS].map(g =>
    `<button data-hf="${g.id}" class="${g.id === homeFilter ? 'on' : ''}">${g.title.replace('กลุ่ม', '')}</button>`).join('')}</div>
    <label class="check stoptoggle"><input type="checkbox" id="showStop" ${showStop ? 'checked' : ''}> แสดงตลาดที่งดให้บริการ</label>${groups}`;
}
function marketCard(m) {
  const s = m.state, open = s.code === 'open';
  const per = s.round ? U.fmtDate(s.round.date) : '—';
  const left = open ? `⏱ <span class="cd" data-close="${s.round.closeAt}">${U.hms(s.left)}</span>` : `<span class="mut">⛔ ปิดรับแทง</span>`;
  let foot;
  if (open) foot = `<div class="ok"><span class="live"></span>${s.label}</div><div class="ok">${m.next ? 'หลังเที่ยงคืน' : 'วันนี้'} เวลา ${m.close} น.</div>`;
  else if (s.code === 'done') foot = `<div class="mut">ออกผลแล้ว</div><div><b>${s.result.top3}</b> / <b>${s.result.bottom2}</b></div>`;
  else foot = `<div class="bad">${s.label}</div><div class="bad">${s.sub || ''}</div>`;
  const inner = `<div class="head" style="background:${U.grad(m)}">${U.flag(m)}<span class="name">${m.n}</span></div>
    <div class="body"><div class="pair"><div class="box">${left}</div><div class="box">งวด ${per}</div></div><div class="foot">${foot}</div></div>`;
  return open ? `<a class="card" href="bet.html#${m.id}">${inner}</a>` : `<div class="card closed">${inner}</div>`;
}
V.addEventListener('change', e => { if (e.target.id === 'showStop') { showStop = e.target.checked; render(); } });
V.addEventListener('click', e => { const b = e.target.closest('[data-hf]'); if (b) { homeFilter = b.dataset.hf; render(); } });
U.onExpire = render; // ตลาดปิดรับ → วาดการ์ดใหม่
U.start('home', render);
}
