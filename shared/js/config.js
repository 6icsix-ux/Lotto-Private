// ===== ค่าตั้งของเว็บ =====
// url + publishable (anon) key ใส่ในหน้าเว็บได้ สิทธิ์ทั้งหมดคุมด้วย RLS ในฐานข้อมูล
// ห้ามใส่ service_role / secret key ในไฟล์นี้หรือไฟล์ใดในหน้าเว็บ
(function () {
  const url = 'https://hevzqlbhxvczxgbwrsqb.supabase.co';
  const key = 'sb_publishable_jdzJE2ANxfjy7qgJmDC8-Q_FU4ONuuo';
  // โหมด demo (ข้อมูลจำลองในเบราว์เซอร์): เปิดไฟล์ในเครื่อง, หน้าตัวอย่างบน claude.ai หรือใส่ ?demo=1
  let demo = location.protocol === 'file:' || /claude\.ai|claudeusercontent|anthropic/.test(location.hostname);
  try {
    const q = new URLSearchParams(location.search).get('demo');
    if (q !== null) sessionStorage.setItem('lotto-demo', q === '0' ? '0' : '1');
    const s = sessionStorage.getItem('lotto-demo'); if (s !== null) demo = s === '1';
  } catch (e) {}
  window.LOTTO_CONFIG = { url, key, mode: demo ? 'mock' : 'live' };
})();
