// ===== Edge Function: manage-user =====
// สร้างผู้ใช้ / ตั้งรหัสผ่านใหม่ให้คนในสาย — ต้องใช้สิทธิ์ service role จึงทำในหน้าเว็บไม่ได้
// คีย์ลับอ่านจาก environment ของ Supabase เท่านั้น (ไม่อยู่ในหน้าเว็บหรือ git)
//
// body: { action: 'create', portal: 'agent' | 'admin', username, password, role, agent? }
//       { action: 'password', username, password }
// ตอบกลับ 200 เสมอ: { ok: true, id? } หรือ { ok: false, error }
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (body: unknown) => new Response(JSON.stringify(body), { headers: { ...CORS, 'Content-Type': 'application/json' } });
const fail = (error: string) => reply({ ok: false, error });
const EMAIL = (u: string) => `${u}@users.luckyboard.local`;

type Profile = { id: string; username: string; role: string; agent_id: string | null; status: string };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    // SUPABASE_SERVICE_ROLE_KEY มีให้อัตโนมัติ · ถ้าโปรเจกต์ปิดคีย์แบบเก่า ให้ตั้ง secret ชื่อ SERVICE_KEY เป็น secret key แทน
    const key = Deno.env.get('SERVICE_KEY') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !key) return fail('Edge Function ยังไม่ได้ตั้งค่า service key');
    const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

    // ผู้เรียก: ต้องล็อกอินและบัญชีปกติ
    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: au } = await admin.auth.getUser(jwt);
    if (!au?.user) return fail('กรุณาเข้าสู่ระบบ');
    const { data: me, error: pe } = await admin.from('profiles').select('id, username, role, agent_id, status').eq('id', au.user.id).maybeSingle<Profile>();
    if (pe) return fail('อ่านข้อมูลผู้ใช้ไม่ได้: ' + pe.message);
    if (!me) return fail('ไม่พบโปรไฟล์ของบัญชีนี้');
    if (me.status !== 'active') return fail('บัญชีถูกระงับ');

    const body = await req.json().catch(() => ({}));
    const name = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (password.length < 4) return fail('รหัสผ่านต้องมีอย่างน้อย 4 ตัวอักษร');
    const byName = async (u: string) => (await admin.from('profiles').select('id, username, role, agent_id, status').eq('username', u).maybeSingle<Profile>()).data;

    if (body.action === 'create') {
      if (!/^[a-z0-9_]{3,20}$/.test(name)) return fail('ชื่อผู้ใช้ใช้ a-z 0-9 _ ความยาว 3–20 ตัว');
      if (await byName(name)) return fail('มีชื่อผู้ใช้นี้แล้ว');
      let role = String(body.role || 'member');
      let agent: string | null = null;
      if (body.portal === 'agent') {
        // ส่วนเอเย่นต์: agent (หรือ owner) สร้างสมาชิก แอดมิน หรือ agent ลูก ในสายตัวเอง
        if (!['agent', 'owner'].includes(me.role)) return fail('ไม่มีสิทธิ์');
        if (!['member', 'admin', 'agent'].includes(role)) role = 'member';
        if (role === 'agent' && me.role === 'agent' && me.agent_id) return fail('เอเย่นต์ลูกสร้างเอเย่นต์ต่อไม่ได้ (มีได้ 2 ชั้น)');
        agent = role === 'agent' && me.role === 'owner' ? null : me.username;
      } else {
        // ส่วนแอดมิน: เจ้าของเว็บสร้างได้ทุกบทบาท
        if (me.role !== 'owner') return fail('สำหรับเจ้าของเว็บเท่านั้น');
        if (!['agent', 'admin', 'member'].includes(role)) return fail('บทบาทไม่ถูกต้อง');
        const a = body.agent ? await byName(String(body.agent).toLowerCase()) : null;
        if (role === 'agent') {
          if (body.agent && !(a && a.role === 'agent' && !a.agent_id)) return fail('เอเย่นต์แม่ต้องเป็นเอเย่นต์ชั้นบน (มีได้ 2 ชั้น)');
          agent = a ? a.username : null;
        } else {
          if (!a || !['agent', 'owner'].includes(a.role)) return fail('เลือกเอเย่นต์ที่สังกัด');
          agent = a.username;
        }
      }
      const { data, error } = await admin.auth.admin.createUser({
        email: EMAIL(name), password, email_confirm: true,
        user_metadata: { username: name },
        app_metadata: { role, ...(agent ? { agent } : {}) },
      });
      if (error) return fail(/already|exists|registered/i.test(error.message) ? 'มีชื่อผู้ใช้นี้แล้ว' : error.message);
      const id = data.user!.id;
      // Supabase ใส่ app_metadata หลังสร้างแถวใน auth.users แล้ว trigger จึงยังไม่เห็น role/agent
      // ตั้งบทบาทและสายที่โปรไฟล์ตรงนี้ (trigger profiles_levels ตรวจ 2 ชั้นให้) · ไม่สำเร็จ = ลบบัญชีที่เพิ่งสร้างทิ้ง
      const agentId = agent ? (await byName(agent))?.id ?? null : null;
      const { error: ue } = await admin.from('profiles').update({ role, agent_id: agentId }).eq('id', id);
      if (ue) { await admin.auth.admin.deleteUser(id); return fail(ue.message); }
      return reply({ ok: true, id });
    }

    if (body.action === 'password') {
      const t = await byName(name);
      if (!t) return fail('ไม่พบผู้ใช้');
      // owner ตั้งให้ทุกคน · agent ตั้งให้คนในสายตัวเอง
      const allowed = me.role === 'owner' || (me.role === 'agent' && t.agent_id === me.id);
      if (!allowed) return fail('ไม่มีสิทธิ์จัดการผู้ใช้นี้');
      const { error } = await admin.auth.admin.updateUserById(t.id, { password });
      if (error) return fail(error.message);
      return reply({ ok: true });
    }

    return fail('คำสั่งไม่ถูกต้อง');
  } catch (e) {
    return fail(String((e as Error)?.message || e));
  }
});
