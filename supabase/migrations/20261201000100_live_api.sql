-- =====================================================================
-- LUCKY BOARD · ฟังก์ชันเพิ่มเติมสำหรับหน้าเว็บจริง (shared/js/api.js เวอร์ชัน Supabase)
-- รันต่อจาก 20261201000000_init.sql
-- =====================================================================

-- รายชื่อผู้ใช้ที่จัดการได้ พร้อมยอดสรุป
--   p_all = true  : เจ้าของเว็บ (ส่วนแอดมิน) เห็นทุกคน
--   p_all = false : agent / owner (ส่วนเอเย่นต์) เห็นคนในสายตัวเอง
create function public.list_users(p_all boolean default false)
returns table (id uuid, username text, role text, agent text, status text, balance numeric,
               used_today numeric, created_at timestamptz, members int, pending numeric)
language sql stable security definer set search_path = public as $$
  select p.id, p.username, p.role, a.username, p.status, p.balance,
    coalesce((select -sum(t.amount) from credit_tx t
               where t.user_id = p.id and t.kind in ('bet', 'refund')
                 and (t.created_at at time zone 'Asia/Bangkok')::date = public.bkk_today()), 0),
    p.created_at,
    (select count(*)::int from profiles c where c.agent_id = p.id),
    coalesce((select sum(b.total) from bills b where b.user_id = p.id and b.status = 'pending'), 0)
  from profiles p left join profiles a on a.id = p.agent_id
  where (p_all and public.is_owner())
     or (not p_all and public.is_agent() and p.agent_id = auth.uid())
  order by p.username
$$;

-- สรุปทั้งระบบ (เจ้าของเว็บ)
create function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v jsonb;
begin
  if not is_owner() then raise exception 'สำหรับเจ้าของเว็บเท่านั้น'; end if;
  select jsonb_build_object(
    'roles', (select jsonb_object_agg(r, (select count(*) from profiles where role = r)) from unnest(array['owner', 'admin', 'agent', 'member']) r),
    'billsToday', count(*), 'grossToday', coalesce(sum(gross), 0), 'totalToday', coalesce(sum(total), 0), 'winToday', coalesce(sum(win), 0),
    'pending', (select count(*) from bills where status = 'pending'),
    'credit', (select coalesce(sum(balance), 0) from profiles))
  into v
  from bills where status <> 'cancelled' and (created_at at time zone 'Asia/Bangkok')::date = bkk_today();
  return v;
end $$;

-- อัตราจ่ายของสายผู้ใช้ (ใช้แสดงในหน้าเว็บ · ราคาจริงคิดใหม่ที่ place_bill ทุกครั้ง)
--   line   : สายของผู้ใช้ · parent : agent แม่ของสาย (ถ้าเป็นสาย agent ลูก)
--   rows   : อัตราที่ตั้งเองของสายและของ agent แม่
create function public.rate_context() returns jsonb
language sql stable security definer set search_path = public as $$
  with l as (select public.my_line() id),
       p as (select pr.agent_id id from profiles pr, l where pr.id = l.id and pr.role = 'agent')
  select jsonb_build_object(
    'line', (select id from l), 'parent', (select id from p),
    'rows', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'agent', r.agent_id, 'pkg', r.package_id, 'type', r.bet_type_id,
                        'market', r.market_id, 'rate', r.rate, 'disc', r.discount_pct))
                        from agent_rates r where r.agent_id in (select id from l union all select id from p where id is not null)), '[]'::jsonb))
$$;

-- เลขปิดรับ: แทนที่ทั้งชุดของ (สาย, งวด, ประเภท) · p_line ว่าง = สายของผู้ที่ล็อกอิน (owner ระบุสายได้)
create function public.set_closed_numbers(p_round bigint, p_type text, p_numbers text[], p_line uuid default null)
returns text[] language plpgsql security definer set search_path = public as $$
declare v_line uuid := coalesce(p_line, public.my_line()); bt bet_types;
begin
  if v_line is null or not is_line_staff(v_line) then raise exception 'ไม่มีสิทธิ์ลงเลขปิดรับของสายนี้'; end if;
  if not exists (select 1 from rounds where id = p_round and status = 'open' and close_at > now()) then
    raise exception 'งวดนี้ปิดรับแล้ว แก้เลขปิดรับไม่ได้'; end if;
  select * into bt from bet_types where id = p_type;
  if bt.id is null then raise exception 'ประเภทการแทงไม่ถูกต้อง'; end if;
  delete from closed_numbers where agent_id = v_line and round_id = p_round and bet_type_id = p_type;
  insert into closed_numbers (agent_id, round_id, bet_type_id, number, created_by)
  select distinct v_line, p_round, p_type, n, auth.uid() from unnest(coalesce(p_numbers, '{}')) n where n ~ ('^\d{' || bt.digits || '}$');
  return array(select number from closed_numbers where agent_id = v_line and round_id = p_round and bet_type_id = p_type order by number);
end $$;

-- เลขจ่ายครึ่ง: agent / owner ลงให้สายตัวเอง
create function public.set_half_numbers(p_round bigint, p_type text, p_numbers text[])
returns text[] language plpgsql security definer set search_path = public as $$
declare bt bet_types;
begin
  if not is_agent() then raise exception 'ไม่มีสิทธิ์'; end if;
  select * into bt from bet_types where id = p_type;
  if bt.id is null then raise exception 'ประเภทการแทงไม่ถูกต้อง'; end if;
  if not exists (select 1 from rounds where id = p_round) then raise exception 'ไม่พบงวด'; end if;
  delete from half_numbers where agent_id = auth.uid() and round_id = p_round and bet_type_id = p_type;
  insert into half_numbers (agent_id, round_id, bet_type_id, number)
  select distinct auth.uid(), p_round, p_type, n from unnest(coalesce(p_numbers, '{}')) n where n ~ ('^\d{' || bt.digits || '}$');
  return array(select number from half_numbers where agent_id = auth.uid() and round_id = p_round and bet_type_id = p_type order by number);
end $$;

-- แก้ตลาด (เจ้าของเว็บ): สถานะ / เวลาปิดรับ / ข้อความตอนปิดชั่วคราว
-- เวลาปิดรับใหม่มีผลกับงวดที่ยังเปิดรับอยู่ทันที · เปิดตลาดกลับมาแล้วสร้างงวดวันนี้/พรุ่งนี้ให้ถ้ายังไม่มี
create function public.set_market(p_id text, p_status text, p_close time, p_reopen text)
returns public.markets language plpgsql security definer set search_path = public as $$
declare v markets;
begin
  if not is_owner() then raise exception 'สำหรับเจ้าของเว็บเท่านั้น'; end if;
  if p_status not in ('active', 'paused', 'retired') then raise exception 'สถานะไม่ถูกต้อง'; end if;
  update markets set status = p_status, close_time = p_close, reopen_note = case when p_status = 'paused' then p_reopen end
   where id = p_id returning * into v;
  if v.id is null then raise exception 'ไม่พบตลาด'; end if;
  update rounds r set close_at = ((r.round_date + case when v.next_day then 1 else 0 end) + v.close_time) at time zone 'Asia/Bangkok'
   where r.market_id = p_id and r.status = 'open' and r.close_at > now();
  if v.status = 'active' then
    insert into rounds (market_id, round_date, close_at)
    select v.id, d, ((d + case when v.next_day then 1 else 0 end) + v.close_time) at time zone 'Asia/Bangkok'
      from unnest(array[bkk_today(), bkk_today() + 1]) d
     where extract(dow from d)::smallint = any (v.days)
       and ((d + case when v.next_day then 1 else 0 end) + v.close_time) at time zone 'Asia/Bangkok' > now()
    on conflict (market_id, round_date) do nothing;
  end if;
  return v;
end $$;

grant execute on function public.list_users(boolean), public.admin_stats(), public.rate_context(),
  public.set_closed_numbers(bigint, text, text[], uuid), public.set_half_numbers(bigint, text, text[]),
  public.set_market(text, text, time, text) to authenticated;
revoke execute on function public.list_users(boolean), public.admin_stats(), public.rate_context(),
  public.set_closed_numbers(bigint, text, text[], uuid), public.set_half_numbers(bigint, text, text[]),
  public.set_market(text, text, time, text) from public, anon;

-- Edge Function (service role) อ่าน/เขียนตารางได้ · โปรเจกต์ใหม่ของ Supabase ไม่ให้สิทธิ์นี้อัตโนมัติ
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- สร้างงวดอัตโนมัติทุกวัน 00:01 เวลาไทย (ต้องเปิด pg_cron ก่อน: Dashboard → Integrations → Cron)
-- select cron.schedule('generate-rounds', '1 17 * * *', $$ select public.generate_rounds(public.bkk_today() + 1) $$);
