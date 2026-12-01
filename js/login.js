// ===== หน้าเข้าสู่ระบบ (index.html) =====
{
const A = window.API, U = window.UI, $ = U.$;
// ล็อกอินอยู่แล้ว → ไปหน้าแทงหวย
if (A.isLoggedIn()) location.replace('home.html');
const msg = U.store.get(U.MSG_KEY);
if (msg) { $('#lerr').textContent = msg; U.store.del(U.MSG_KEY); }
$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  $('#lbtn').disabled = true; $('#lerr').textContent = '';
  const r = await A.login($('#lu').value, $('#lp').value);
  $('#lbtn').disabled = false;
  if (!r.ok) { $('#lerr').textContent = r.error; return; }
  U.store.set('lotto-active', String(Date.now()));
  location.href = 'home.html';
});
$('#lu').focus();
}
