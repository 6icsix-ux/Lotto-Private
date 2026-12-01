-- =====================================================================
-- LUCKY BOARD · โครงสร้างฐานข้อมูล (Supabase / PostgreSQL)
-- ระบบเครดิตสำหรับเล่น (play credit) ไม่มีการฝาก/ถอนเงินจริง และไม่เชื่อมระบบชำระเงิน
-- เวลาทั้งหมดเก็บเป็น timestamptz และตีความวันงวดตามเวลาไทย (Asia/Bangkok)
--
-- บทบาทผู้ใช้ (ลำดับ: owner → agent → admin · member อยู่ในสายของ agent)
--   owner  : เจ้าของเว็บ · งานกลาง: ออกผลรางวัล ยกเลิกงวด จัดการตลาด สร้าง/ตั้งบทบาทผู้ใช้
--            ทำทุกอย่างของ agent ได้ (มีสายของตัวเอง แทงในสายตัวเองได้) และดูแลทุกสายได้
--   agent  : หัวสาย · อัตราจ่าย ส่วนลด ยอดรับต่อเลข เลขจ่ายครึ่ง เลขปิดรับ ของสายตัวเอง
--            เพิ่มสมาชิก/แอดมินในสาย · ปรับเครดิตเล่นให้สมาชิกในสาย
--            agent ชั้นบนมี agent ลูกได้ 1 ชั้น (profiles.agent_id ของ agent ลูก = agent แม่)
--            แต่ละสายแยกกัน (เลขปิดรับ ยอดรับ) · agent ลูกตั้งอัตราจ่าย/ส่วนลดได้ไม่เกินที่ agent แม่ได้
--   admin  : คนในสายของ agent 1 คน (agent มีแอดมินได้หลายคน)
--            มีหน้าที่ลงเลขปิดรับของสายเท่านั้น · ไม่เห็นบิล สมาชิก หรือยอดในสาย
--   member : คีย์แทงหวย (สมาชิกทุกคนอยู่ในสายของ agent 1 คน)
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) ผู้ใช้ (ผูกกับ auth.users ของ Supabase)
-- ---------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  username    text not null unique check (username ~ '^[a-z0-9_]{3,20}$'),
  role        text not null default 'member' check (role in ('owner', 'admin', 'agent', 'member')),
  agent_id    uuid references public.profiles (id),          -- member / admin: agent ที่สังกัด · agent ลูก: agent แม่ · อื่น ๆ: null
  status      text not null default 'active' check (status in ('active', 'suspended')),
  balance     numeric(14,2) not null default 0 check (balance >= 0),
  created_at  timestamptz not null default now(),
  check (role in ('member', 'admin', 'agent') or agent_id is null)
);
create index profiles_agent_idx on public.profiles (agent_id);
comment on table public.profiles is 'ผู้ใช้ทุกบทบาท · balance แก้ได้ผ่านฟังก์ชันในไฟล์นี้เท่านั้น';

-- สร้างโปรไฟล์อัตโนมัติเมื่อสร้างผู้ใช้ใน auth
--   user_metadata: {"username": "..."}                      ← ผู้ใช้ตั้งเองได้ ใช้แค่ชื่อ
--   app_metadata : {"role": "agent", "agent": "<username>"} ← ตั้งได้เฉพาะ service role (Edge Function / Admin API)
-- role/agent อ่านจาก app_metadata เท่านั้น เพื่อไม่ให้ใครสมัครเองแล้วตั้งตัวเป็น admin
-- ไม่มี app_metadata = member ที่ยังไม่มีสาย (แทงไม่ได้จนกว่า admin จะผูกสายให้)
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_role text := coalesce(new.raw_app_meta_data ->> 'role', 'member');
  v_agent uuid;
begin
  if v_role not in ('owner', 'admin', 'agent', 'member') then v_role := 'member'; end if;
  if v_role in ('member', 'admin') and new.raw_app_meta_data ? 'agent' then
    select id into v_agent from profiles where username = lower(new.raw_app_meta_data ->> 'agent') and role in ('agent', 'owner');
  elsif v_role = 'agent' and new.raw_app_meta_data ? 'agent' then   -- agent ลูก: แม่ต้องเป็น agent ชั้นบน
    select id into v_agent from profiles where username = lower(new.raw_app_meta_data ->> 'agent') and role = 'agent' and agent_id is null;
  end if;
  if new.raw_app_meta_data ? 'agent' and v_agent is null then
    raise exception 'ไม่พบ agent "%" ที่จะสังกัด (agent ลูกต้องอยู่ใต้ agent ชั้นบน)', new.raw_app_meta_data ->> 'agent'; end if;
  insert into public.profiles (id, username, role, agent_id)
  values (new.id, lower(coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1))), v_role, v_agent);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- สายมีได้ 2 ชั้น: agent ลูกต้องอยู่ใต้ agent ชั้นบน และ agent ที่มีลูกแล้วจะไปเป็นลูกของคนอื่นไม่ได้
create function public.check_agent_levels() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.role = 'agent' and new.agent_id is not null then
    if new.agent_id = new.id or not exists (select 1 from profiles where id = new.agent_id and role = 'agent' and agent_id is null) then
      raise exception 'agent แม่ต้องเป็น agent ชั้นบน (มีได้ 2 ชั้น)'; end if;
    if exists (select 1 from profiles where agent_id = new.id and role = 'agent') then
      raise exception 'agent นี้มี agent ลูกอยู่ ไปเป็น agent ลูกไม่ได้'; end if;
  end if;
  if new.role in ('member', 'admin') and new.agent_id is not null
     and not exists (select 1 from profiles where id = new.agent_id and role in ('agent', 'owner')) then
    raise exception 'ต้องสังกัด agent'; end if;
  return new;
end $$;
create trigger profiles_levels before insert or update of role, agent_id on public.profiles
  for each row execute function public.check_agent_levels();

create function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and status = 'active';
$$;
create function public.is_owner() returns boolean
language sql stable security definer set search_path = public as $$ select coalesce(public.my_role() = 'owner', false) $$;
-- หัวสาย: agent หรือ owner (owner มีสายของตัวเอง)
create function public.is_agent() returns boolean
language sql stable security definer set search_path = public as $$ select coalesce(public.my_role() in ('agent', 'owner'), false) $$;
-- สายของผู้ที่ล็อกอิน: agent/owner = ตัวเอง · admin/member = agent ที่สังกัด
create function public.my_line() returns uuid
language sql stable security definer set search_path = public as $$
  select case when role in ('agent', 'owner') then id else agent_id end from public.profiles where id = auth.uid() and status = 'active';
$$;
-- ลงเลขปิดรับให้สาย p_line ได้: owner ทุกสาย · agent สายตัวเอง · admin สายที่สังกัด
create function public.is_line_staff(p_line uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.is_owner()
    or (public.is_agent() and p_line = auth.uid())
    or (public.my_role() = 'admin' and p_line = public.my_line()), false);
$$;
-- ผู้ใช้ p_user อยู่ในสายของ agent ที่ล็อกอินอยู่หรือไม่
create function public.is_my_member(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = p_user and agent_id = auth.uid()) and public.is_agent();
$$;

-- ดูข้อมูลในสาย p_line ได้ (บิล ผู้ใช้ ยอดรับ): owner ทุกสาย · agent สายตัวเอง · admin ไม่ได้
create function public.is_line_manager(p_line uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.is_owner() or (public.is_agent() and p_line = auth.uid()), false);
$$;

-- จัดการผู้ใช้นี้ได้ไหม: owner ทุกคน · agent คนในสาย (สมาชิก / แอดมิน / agent ลูก) · admin ไม่ได้
create function public.can_manage(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select case when public.is_owner() then true
              when public.is_agent() then exists (select 1 from public.profiles where id = p_user and agent_id = auth.uid())
              else false end;
$$;

-- ---------------------------------------------------------------------
-- 2) ตลาดหวย / ประเภทการแทง / แพ็กเกจ (ข้อมูลกลาง แอดมินดูแล)
-- ---------------------------------------------------------------------
create table public.market_groups (
  id     text primary key,
  title  text not null,
  sort   int  not null default 0
);

create table public.markets (
  id           text primary key,
  group_id     text not null references public.market_groups (id),
  name         text not null,
  short        text not null,                      -- ตัวย่อ เช่น TH, VN
  flag         text not null,                      -- รหัสธง/ป้าย ที่หน้าเว็บใช้วาด
  color1       text not null,
  color2       text not null,
  close_time   time not null,                      -- เวลาปิดรับ (เวลาไทย)
  days         smallint[] not null default '{0,1,2,3,4,5,6}', -- 0 = อาทิตย์ … 6 = เสาร์
  next_day     boolean not null default false,     -- ปิดรับหลังเที่ยงคืนของวันถัดไป (เช่น ดาวโจนส์)
  status       text not null default 'active' check (status in ('active', 'paused', 'retired')),
  reopen_note  text,                               -- ข้อความตอน paused เช่น "วันที่ 10 ธ.ค. เวลา 00:01"
  result_link  text,                               -- เว็บผลทางการ
  sort         int not null default 0
);

create table public.bet_types (
  id          text primary key,                    -- 3top, 3tod, 2top, 2bottom, runTop, runBottom
  name        text not null,
  digits      smallint not null check (digits between 1 and 3),
  min_amount  numeric(12,2) not null default 1,    -- ยอดต่ำสุด/สูงสุดต่อ 1 รายการ (เพดานกลางของระบบ)
  max_amount  numeric(12,2) not null,
  active      boolean not null default true,       -- ปิดประเภทที่เลิกใช้ (เช่น 3 ตัวล่าง) โดยไม่ลบข้อมูลบิลเก่า
  sort        int not null default 0
);

create table public.packages (
  id      text primary key,                        -- R090 = บาทละ 90 มีส่วนลด, R095 = บาทละ 95 ไม่มีส่วนลด
  name    text not null,
  active  boolean not null default true,
  sort    int not null default 0
);

-- อัตราจ่าย/ส่วนลด "ค่าเริ่มต้น" ของระบบ · ใช้เมื่อ agent ยังไม่ได้ตั้งของตัวเอง
create table public.package_rates (
  package_id    text not null references public.packages (id) on delete cascade,
  bet_type_id   text not null references public.bet_types (id),
  rate          numeric(10,2) not null check (rate > 0),          -- จ่ายบาทละ
  discount_pct  numeric(5,2)  not null default 0 check (discount_pct between 0 and 100),
  primary key (package_id, bet_type_id)
);

-- ---------------------------------------------------------------------
-- 3) ค่าที่ agent กำหนดให้สายตัวเอง
-- ---------------------------------------------------------------------
-- อัตราจ่าย + ส่วนลด · market_id = null คือใช้กับทุกตลาด, ระบุตลาดเพื่อตั้งแยกเฉพาะตลาดนั้น
create table public.agent_rates (
  id            bigint generated always as identity primary key,
  agent_id      uuid not null references public.profiles (id) on delete cascade,
  package_id    text not null references public.packages (id),
  bet_type_id   text not null references public.bet_types (id),
  market_id     text references public.markets (id),
  rate          numeric(10,2) not null check (rate > 0),
  discount_pct  numeric(5,2)  not null default 0 check (discount_pct between 0 and 100),
  updated_at    timestamptz not null default now()
);
create unique index agent_rates_uq on public.agent_rates (agent_id, package_id, bet_type_id, coalesce(market_id, ''));

-- ยอดรับสูงสุดต่อเลข ต่องวด (รวมทุกบิลของสมาชิกในสาย)
-- ลำดับการหา: (ตลาด + เลข) → (ทุกตลาด + เลข) → (ตลาด, ทุกเลข) → (ทุกตลาด, ทุกเลข) · ไม่มีแถวไหนเลย = ไม่จำกัด
-- max_total = 0 คือไม่รับเลขนั้น
create table public.agent_limits (
  id           bigint generated always as identity primary key,
  agent_id     uuid not null references public.profiles (id) on delete cascade,
  bet_type_id  text not null references public.bet_types (id),
  market_id    text references public.markets (id),
  number       text check (number ~ '^\d{1,3}$'),
  max_total    numeric(14,2) not null check (max_total >= 0),
  updated_at   timestamptz not null default now()
);
create unique index agent_limits_uq on public.agent_limits (agent_id, bet_type_id, coalesce(market_id, ''), coalesce(number, ''));

-- ---------------------------------------------------------------------
-- 4) งวด / ผลรางวัล / เลขปิดรับ (admin) / เลขจ่ายครึ่ง (agent)
-- ---------------------------------------------------------------------
create table public.rounds (
  id          bigint generated always as identity primary key,
  market_id   text not null references public.markets (id),
  round_date  date not null,                       -- วันที่ของงวด (เวลาไทย)
  close_at    timestamptz not null,
  status      text not null default 'open' check (status in ('open', 'resulted', 'cancelled')),
  created_at  timestamptz not null default now(),
  unique (market_id, round_date)
);
create index rounds_close_at_idx on public.rounds (close_at);

create table public.round_results (
  round_id      bigint primary key references public.rounds (id) on delete cascade,
  top3          char(3) not null check (top3 ~ '^\d{3}$'),
  bottom2       char(2) not null check (bottom2 ~ '^\d{2}$'),
  first6        char(6) check (first6 ~ '^\d{6}$'),               -- รางวัลที่ 1 (เฉพาะหวยรัฐบาล)
  announced_at  timestamptz not null default now(),
  entered_by    uuid references public.profiles (id),
  check (first6 is null or right(first6, 3) = top3)
);

-- เลขปิดรับของแต่ละสาย: agent หรือแอดมินของสายลง (owner ลงได้ทุกสาย)
create table public.closed_numbers (
  agent_id     uuid not null references public.profiles (id) on delete cascade default public.my_line(),
  round_id     bigint not null references public.rounds (id) on delete cascade,
  bet_type_id  text not null references public.bet_types (id),
  number       text not null check (number ~ '^\d{1,3}$'),
  created_by   uuid references public.profiles (id) default auth.uid(),
  created_at   timestamptz not null default now(),
  primary key (agent_id, round_id, bet_type_id, number)
);

-- เลขจ่ายครึ่ง: agent ลงให้สายตัวเอง
create table public.half_numbers (
  agent_id     uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  round_id     bigint not null references public.rounds (id) on delete cascade,
  bet_type_id  text not null references public.bet_types (id),
  number       text not null check (number ~ '^\d{1,3}$'),
  created_at   timestamptz not null default now(),
  primary key (agent_id, round_id, bet_type_id, number)
);

-- ---------------------------------------------------------------------
-- 5) บิล / รายการในบิล / สมุดบัญชีเครดิต
-- ---------------------------------------------------------------------
create table public.bills (
  id            bigint generated always as identity primary key,
  code          text generated always as ('B' || lpad(id::text, 7, '0')) stored unique,
  user_id       uuid not null references public.profiles (id),
  agent_id      uuid not null references public.profiles (id),   -- สายที่รับบิลนี้ (ใช้คิดยอดรับต่อเลข)
  round_id      bigint not null references public.rounds (id),
  package_id    text not null references public.packages (id),
  gross         numeric(14,2) not null,            -- ยอดแทง
  discount      numeric(14,2) not null default 0,  -- ส่วนลด
  total         numeric(14,2) not null,            -- เครดิตที่หัก = gross − discount
  win           numeric(14,2) not null default 0,
  status        text not null default 'pending' check (status in ('pending', 'won', 'lost', 'cancelled')),
  note          text not null default '' check (char_length(note) <= 50),
  created_at    timestamptz not null default now(),
  settled_at    timestamptz,
  cancelled_at  timestamptz
);
create index bills_user_idx  on public.bills (user_id, created_at desc);
create index bills_agent_idx on public.bills (agent_id, round_id, status);
create index bills_round_idx on public.bills (round_id, status);

create table public.bill_items (
  id           bigint generated always as identity primary key,
  bill_id      bigint not null references public.bills (id) on delete cascade,
  bet_type_id  text not null references public.bet_types (id),
  number       text not null,
  amount       numeric(12,2) not null check (amount > 0),
  rate         numeric(10,2) not null,             -- อัตราจ่ายจริงตอนแทง (จ่ายครึ่งแล้ว)
  half         boolean not null default false,
  discount     numeric(12,2) not null default 0,
  win          numeric(14,2) not null default 0
);
create index bill_items_bill_idx on public.bill_items (bill_id);
create index bill_items_num_idx  on public.bill_items (bet_type_id, number);

create table public.credit_tx (
  id             bigint generated always as identity primary key,
  user_id        uuid not null references public.profiles (id),
  kind           text not null check (kind in ('bet', 'refund', 'win', 'adjust')),
  amount         numeric(14,2) not null,           -- + เพิ่มเครดิต / − ลดเครดิต
  balance_after  numeric(14,2) not null,
  bill_id        bigint references public.bills (id),
  note           text not null default '',
  created_by     uuid references public.profiles (id),
  created_at     timestamptz not null default now()
);
create index credit_tx_user_idx on public.credit_tx (user_id, created_at desc);

-- ---------------------------------------------------------------------
-- 6) ฟังก์ชันช่วย
-- ---------------------------------------------------------------------
create function public.bkk_today() returns date
language sql stable as $$ select (now() at time zone 'Asia/Bangkok')::date $$;

create function public.sort_digits(t text) returns text
language sql immutable as $$
  select string_agg(c, '' order by c) from regexp_split_to_table(t, '') as c
$$;

create function public.is_win(p_type text, p_num text, p_top3 text, p_bottom2 text) returns boolean
language sql immutable as $$
  select case p_type
    when '3top'      then p_num = p_top3
    when '3tod'      then public.sort_digits(p_num) = public.sort_digits(p_top3)
    when '2top'      then p_num = right(p_top3, 2)
    when '2bottom'   then p_num = p_bottom2
    when 'runTop'    then strpos(p_top3, p_num) > 0
    when 'runBottom' then strpos(p_bottom2, p_num) > 0
    else false end
$$;

-- อัตราจ่ายที่ใช้จริง: ของ agent (เฉพาะตลาด → ทุกตลาด) → agent ลูกใช้ของ agent แม่ / ค่าเริ่มต้นของระบบ
-- agent ลูกจ่าย/ลดได้ไม่เกินที่ agent แม่ได้จริง (ตัดให้อัตโนมัติ แม้ agent แม่จะลดอัตราทีหลัง)
create function public.effective_rate(p_agent uuid, p_package text, p_type text, p_market text,
  out rate numeric, out discount_pct numeric)
language plpgsql stable security definer set search_path = public as $$
declare v_parent uuid; cap record;
begin
  select p.agent_id into v_parent from profiles p where p.id = p_agent and p.role = 'agent';
  if v_parent is not null then select * into cap from effective_rate(v_parent, p_package, p_type, p_market); end if;
  select r.rate, r.discount_pct into rate, discount_pct from agent_rates r
   where r.agent_id = p_agent and r.package_id = p_package and r.bet_type_id = p_type
     and (r.market_id = p_market or r.market_id is null)
   order by (r.market_id is null) limit 1;
  if rate is null then
    if v_parent is not null then rate := cap.rate; discount_pct := cap.discount_pct;
    else select d.rate, d.discount_pct into rate, discount_pct from package_rates d where d.package_id = p_package and d.bet_type_id = p_type;
    end if;
  end if;
  if v_parent is not null then rate := least(rate, cap.rate); discount_pct := least(discount_pct, cap.discount_pct); end if;
end $$;

-- agent ลูกบันทึกอัตราเกินที่ agent แม่ได้ไม่ได้
create function public.check_rate_cap() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_parent uuid; cap record;
begin
  select agent_id into v_parent from profiles where id = new.agent_id and role = 'agent';
  if v_parent is null then return new; end if;
  select * into cap from effective_rate(v_parent, new.package_id, new.bet_type_id, new.market_id);
  if new.rate > cap.rate then raise exception 'จ่ายได้ไม่เกิน % (อัตราที่ agent แม่ให้)', cap.rate; end if;
  if new.discount_pct > cap.discount_pct then raise exception 'ส่วนลดได้ไม่เกิน % เปอร์เซ็นต์ (ที่ agent แม่ให้)', cap.discount_pct; end if;
  return new;
end $$;
create trigger agent_rates_cap before insert or update on public.agent_rates
  for each row execute function public.check_rate_cap();

-- ยอดรับสูงสุดต่อเลข (null = ไม่จำกัด)
create function public.effective_limit(p_agent uuid, p_type text, p_market text, p_number text)
returns numeric language sql stable security definer set search_path = public as $$
  select l.max_total from agent_limits l
   where l.agent_id = p_agent and l.bet_type_id = p_type
     and (l.market_id = p_market or l.market_id is null)
     and (l.number = p_number or l.number is null)
   order by (l.number is null), (l.market_id is null)
   limit 1
$$;

-- เพิ่ม/ลดเครดิต + บันทึกสมุดบัญชี (ใช้ภายในฟังก์ชันอื่นเท่านั้น)
create function public._credit(p_user uuid, p_amount numeric, p_kind text, p_bill bigint, p_note text, p_by uuid)
returns numeric language plpgsql security definer set search_path = public as $$
declare v_bal numeric;
begin
  update profiles set balance = balance + p_amount where id = p_user returning balance into v_bal;
  if v_bal is null then raise exception 'ไม่พบผู้ใช้'; end if;
  if v_bal < 0 then raise exception 'เครดิตไม่พอ'; end if;
  insert into credit_tx (user_id, kind, amount, balance_after, bill_id, note, created_by)
  values (p_user, p_kind, p_amount, v_bal, p_bill, coalesce(p_note, ''), p_by);
  return v_bal;
end $$;

-- ---------------------------------------------------------------------
-- 7) งวด: สร้างงวดประจำวัน (เรียกจาก cron วันละครั้ง หรือกดจากหน้าแอดมิน)
-- ---------------------------------------------------------------------
create function public.generate_rounds(p_date date default public.bkk_today())
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  -- cron (ไม่มีผู้ใช้) หรือเจ้าของเว็บเท่านั้น
  if auth.uid() is not null and not is_owner() then raise exception 'สำหรับเจ้าของเว็บเท่านั้น'; end if;
  insert into rounds (market_id, round_date, close_at)
  select m.id, p_date,
         ((p_date + case when m.next_day then 1 else 0 end) + m.close_time) at time zone 'Asia/Bangkok'
  from markets m
  where m.status = 'active' and extract(dow from p_date)::smallint = any (m.days)
  on conflict (market_id, round_date) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- งวดที่กำลังเปิดรับของตลาด (null = ไม่มี)
create function public.current_round(p_market text) returns public.rounds
language sql stable security definer set search_path = public as $$
  select r.* from rounds r join markets m on m.id = r.market_id
  where r.market_id = p_market and m.status = 'active' and r.status = 'open'
    and r.close_at > now() and r.round_date <= public.bkk_today()
  order by r.close_at limit 1
$$;

-- ---------------------------------------------------------------------
-- 8) ฝั่งสมาชิก: ข้อมูลหน้าแทง / แทง / ยกเลิกบิล — คิดราคาที่เซิร์ฟเวอร์ทั้งหมด
-- ---------------------------------------------------------------------
-- ข้อมูลประกอบหน้าแทงของงวดปัจจุบัน: อัตราจ่าย ส่วนลด เลขปิดรับ เลขจ่ายครึ่ง (ตามสายของสมาชิก)
create function public.bet_board(p_market text, p_package text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_agent uuid; v_round rounds;
begin
  -- สายของผู้แทง: member → agent ของตัวเอง · owner → สายตัวเอง
  select case when role = 'owner' then id when role = 'member' then agent_id end into v_agent from profiles where id = auth.uid();
  if v_agent is null then raise exception 'บัญชีนี้แทงไม่ได้ (ไม่ใช่สมาชิกหรือยังไม่มีสาย)'; end if;
  v_round := current_round(p_market);
  return jsonb_build_object(
    'round', case when v_round.id is null then null else jsonb_build_object('id', v_round.id, 'date', v_round.round_date, 'close_at', v_round.close_at) end,
    'types', (select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'digits', t.digits, 'min', t.min_amount, 'max', t.max_amount,
                       'rate', er.rate, 'discount_pct', er.discount_pct) order by t.sort)
                from bet_types t cross join lateral effective_rate(v_agent, p_package, t.id, p_market) er where t.active),
    'closed', coalesce((select jsonb_object_agg(bet_type_id, nums) from (
                select bet_type_id, jsonb_agg(number order by number) nums from closed_numbers where round_id = v_round.id and agent_id = v_agent group by 1) c), '{}'),
    'half',   coalesce((select jsonb_object_agg(bet_type_id, nums) from (
                select bet_type_id, jsonb_agg(number order by number) nums from half_numbers
                 where round_id = v_round.id and agent_id = v_agent group by 1) h), '{}'));
end $$;

-- p_items = [{"type":"3top","number":"123","amount":10}, ...]
create function public.place_bill(p_market text, p_package text, p_items jsonb, p_note text default '')
returns public.bills language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_prof profiles;
  v_round rounds;
  v_bill bills;
  it jsonb; bt bet_types; er record;
  v_num text; v_amt numeric; v_half boolean; v_limit numeric; v_used numeric;
  v_gross numeric := 0; v_disc numeric := 0; v_total numeric;
  v_rows jsonb := '[]'::jsonb;
begin
  if v_uid is null then raise exception 'กรุณาเข้าสู่ระบบ'; end if;
  select * into v_prof from profiles where id = v_uid for update;   -- ล็อกกันแทงซ้อนของผู้ใช้คนเดียวกัน
  if v_prof.status <> 'active' then raise exception 'บัญชีถูกระงับ'; end if;
  if v_prof.role = 'owner' then v_prof.agent_id := v_prof.id; end if;   -- owner แทงในสายตัวเอง
  if v_prof.role not in ('member', 'owner') or v_prof.agent_id is null then raise exception 'บัญชีนี้แทงไม่ได้ (ไม่ใช่สมาชิกหรือยังไม่มีสาย)'; end if;
  if not exists (select 1 from profiles a left join profiles up on up.id = a.agent_id
                  where a.id = v_prof.agent_id and a.role in ('agent', 'owner') and a.status = 'active'
                    and (up.id is null or up.status = 'active')) then
    raise exception 'สายของคุณถูกระงับ ติดต่อหัวสาย'; end if;

  v_round := current_round(p_market);
  if v_round.id is null then raise exception 'ตลาดนี้ปิดรับแทงแล้ว'; end if;
  if not exists (select 1 from packages where id = p_package and active) then raise exception 'แพ็กเกจไม่ถูกต้อง'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'ยังไม่มีรายการแทง'; end if;
  if jsonb_array_length(p_items) > 500 then raise exception 'รายการในบิลมากเกินไป'; end if;

  -- ล็อกยอดรับของสายนี้ในงวดนี้ กันสมาชิกหลายคนแทงเลขเดียวกันพร้อมกันจนเกินยอดรับ
  perform pg_advisory_xact_lock(hashtextextended(v_prof.agent_id::text || ':' || v_round.id, 0));

  for it in select * from jsonb_array_elements(p_items) loop
    select * into bt from bet_types where id = it ->> 'type' and active;
    if bt.id is null then raise exception 'ประเภทการแทงไม่ถูกต้อง'; end if;
    v_num := it ->> 'number';
    v_amt := round((it ->> 'amount')::numeric, 2);
    if v_num is null or v_num !~ ('^\d{' || bt.digits || '}$') then raise exception 'เลข % ไม่ถูกต้องสำหรับ %', v_num, bt.name; end if;
    if v_amt is null or v_amt < bt.min_amount or v_amt > bt.max_amount then
      raise exception '% เลข %: ยอดต้องอยู่ระหว่าง %–% บาท', bt.name, v_num, bt.min_amount, bt.max_amount; end if;

    -- เลขปิดรับของสาย (agent / แอดมินของสาย)
    if exists (select 1 from closed_numbers where agent_id = v_prof.agent_id and round_id = v_round.id and bet_type_id = bt.id and number = v_num) then
      raise exception '% เลข % ปิดรับในงวดนี้', bt.name, v_num; end if;

    -- ยอดรับสูงสุดต่อเลข (agent): ยอดที่รับไปแล้วในสาย + ยอดในบิลนี้
    v_limit := effective_limit(v_prof.agent_id, bt.id, p_market, v_num);
    if v_limit is not null then
      select coalesce(sum(i.amount), 0) into v_used from bill_items i join bills b on b.id = i.bill_id
       where b.agent_id = v_prof.agent_id and b.round_id = v_round.id and b.status <> 'cancelled'
         and i.bet_type_id = bt.id and i.number = v_num;
      v_used := v_used + coalesce((select sum((x ->> 'amount')::numeric) from jsonb_array_elements(v_rows) x
                                    where x ->> 'type' = bt.id and x ->> 'number' = v_num), 0);
      if v_used + v_amt > v_limit then
        raise exception '% เลข % รับได้อีก % บาท', bt.name, v_num, greatest(v_limit - v_used, 0); end if;
    end if;

    -- อัตราจ่าย/ส่วนลด (agent → ค่าเริ่มต้น) และเลขจ่ายครึ่ง (agent)
    select * into er from effective_rate(v_prof.agent_id, p_package, bt.id, p_market);
    if er.rate is null then raise exception 'แพ็กเกจนี้ไม่มีอัตราจ่ายของ %', bt.name; end if;
    v_half := exists (select 1 from half_numbers where agent_id = v_prof.agent_id and round_id = v_round.id
                        and bet_type_id = bt.id and number = v_num);

    v_rows := v_rows || jsonb_build_object('type', bt.id, 'number', v_num, 'amount', v_amt,
      'rate', case when v_half then er.rate / 2 else er.rate end, 'half', v_half,
      'discount', round(v_amt * er.discount_pct / 100, 2));
    v_gross := v_gross + v_amt;
    v_disc := v_disc + round(v_amt * er.discount_pct / 100, 2);
  end loop;

  v_total := v_gross - v_disc;                       -- หักเครดิต = ยอดแทง − ส่วนลด
  if v_total > v_prof.balance then raise exception 'เครดิตไม่พอ'; end if;

  insert into bills (user_id, agent_id, round_id, package_id, gross, discount, total, note)
  values (v_uid, v_prof.agent_id, v_round.id, p_package, v_gross, v_disc, v_total, left(coalesce(p_note, ''), 50))
  returning * into v_bill;

  insert into bill_items (bill_id, bet_type_id, number, amount, rate, half, discount)
  select v_bill.id, x ->> 'type', x ->> 'number', (x ->> 'amount')::numeric, (x ->> 'rate')::numeric,
         (x ->> 'half')::boolean, (x ->> 'discount')::numeric
  from jsonb_array_elements(v_rows) x;

  perform _credit(v_uid, -v_total, 'bet', v_bill.id, (select name from markets where id = p_market), v_uid);
  return v_bill;
end $$;

create function public.cancel_bill(p_bill bigint) returns public.bills
language plpgsql security definer set search_path = public as $$
declare v_bill bills; v_round rounds;
begin
  select * into v_bill from bills where id = p_bill and user_id = auth.uid() for update;
  if v_bill.id is null then raise exception 'ไม่พบบิล'; end if;
  if v_bill.status <> 'pending' then raise exception 'บิลนี้ยกเลิกไม่ได้'; end if;
  select * into v_round from rounds where id = v_bill.round_id;
  if now() >= v_round.close_at then raise exception 'เลยเวลาปิดรับแล้ว ยกเลิกไม่ได้'; end if;
  update bills set status = 'cancelled', cancelled_at = now() where id = p_bill returning * into v_bill;
  perform _credit(v_bill.user_id, v_bill.total, 'refund', v_bill.id, 'ยกเลิกบิล', auth.uid());
  return v_bill;
end $$;

-- สรุปของฉัน: เครดิตคงเหลือ / ใช้ไปวันนี้ (แถบข้าง)
create function public.my_summary() returns table (username text, role text, status text, agent text, balance numeric, used_today numeric)
language sql stable security definer set search_path = public as $$
  select p.username, p.role, p.status, a.username, p.balance,
    coalesce((select -sum(t.amount) from credit_tx t
              where t.user_id = p.id and t.kind in ('bet', 'refund')
                and (t.created_at at time zone 'Asia/Bangkok')::date = public.bkk_today()), 0)
  from profiles p left join profiles a on a.id = p.agent_id
  where p.id = auth.uid()
$$;

-- ---------------------------------------------------------------------
-- 9) ฝั่งสาย (agent / admin): ยอดรับต่อเลข / ปรับเครดิต / ระงับผู้ใช้
--    อัตราจ่าย ยอดรับ เลขจ่ายครึ่ง (agent) และเลขปิดรับ (agent / admin) แก้ตรงที่ตารางได้ตาม RLS
-- ---------------------------------------------------------------------
-- ยอดรับต่อเลขของสายในงวด · p_line ว่าง = สายของผู้ที่ล็อกอิน (owner ระบุสายได้)
create function public.agent_exposure(p_round bigint, p_line uuid default null)
returns table (bet_type_id text, number text, bills int, total numeric, max_total numeric, potential_pay numeric)
language sql stable security definer set search_path = public as $$
  select i.bet_type_id, i.number, count(distinct b.id)::int, sum(i.amount),
         effective_limit(b.agent_id, i.bet_type_id, r.market_id, i.number), round(sum(i.amount * i.rate), 2)
    from bills b join bill_items i on i.bill_id = b.id join rounds r on r.id = b.round_id
   where b.agent_id = coalesce(p_line, public.my_line()) and public.is_line_manager(b.agent_id)
     and b.round_id = p_round and b.status <> 'cancelled'
   group by i.bet_type_id, i.number, r.market_id, b.agent_id
   order by sum(i.amount * i.rate) desc
$$;

-- ระงับ / เปิดใช้ผู้ใช้ในสาย (owner ทุกคน · agent คนในสาย)
create function public.set_user_status(p_user uuid, p_status text)
returns public.profiles language plpgsql security definer set search_path = public as $$
declare v profiles;
begin
  if p_status not in ('active', 'suspended') then raise exception 'สถานะไม่ถูกต้อง'; end if;
  if p_user = auth.uid() then raise exception 'เปลี่ยนสถานะบัญชีตัวเองไม่ได้'; end if;
  if not can_manage(p_user) then raise exception 'ไม่มีสิทธิ์จัดการผู้ใช้นี้'; end if;
  update profiles set status = p_status where id = p_user returning * into v;
  return v;
end $$;

-- ปรับเครดิตเล่น: owner ปรับได้ทุกคน · agent ปรับได้เฉพาะสมาชิกในสาย · admin ปรับไม่ได้ · ไม่ใช่การรับ/จ่ายเงินจริง
create function public.adjust_credit(p_user uuid, p_amount numeric, p_note text)
returns numeric language plpgsql security definer set search_path = public as $$
begin
  if not (is_owner() or is_my_member(p_user)) then raise exception 'ไม่มีสิทธิ์ปรับเครดิตผู้ใช้นี้'; end if;
  if p_amount = 0 then raise exception 'จำนวนต้องไม่เป็น 0'; end if;
  return _credit(p_user, round(p_amount, 2), 'adjust', null, p_note, auth.uid());
end $$;

-- ---------------------------------------------------------------------
-- 10) งานกลาง (owner): ออกผล + ตัดสินบิล / ยกเลิกงวด / ตั้งบทบาทและย้ายสายผู้ใช้
-- ---------------------------------------------------------------------
create function public.set_result(p_round bigint, p_top3 text, p_bottom2 text, p_first6 text default null)
returns int language plpgsql security definer set search_path = public as $$
declare v_round rounds; b record; v_win numeric; n int := 0;
begin
  if not is_owner() then raise exception 'สำหรับเจ้าของเว็บเท่านั้น'; end if;
  select * into v_round from rounds where id = p_round for update;
  if v_round.id is null then raise exception 'ไม่พบงวด'; end if;
  if v_round.status <> 'open' then raise exception 'งวดนี้ออกผลหรือยกเลิกไปแล้ว'; end if;
  if now() < v_round.close_at then raise exception 'ยังไม่ถึงเวลาปิดรับ'; end if;

  insert into round_results (round_id, top3, bottom2, first6, entered_by)
  values (p_round, p_top3, p_bottom2, p_first6, auth.uid());
  update rounds set status = 'resulted' where id = p_round;

  update bill_items i set win = case when is_win(i.bet_type_id, i.number, p_top3, p_bottom2) then round(i.amount * i.rate, 2) else 0 end
  from bills bl where bl.id = i.bill_id and bl.round_id = p_round and bl.status = 'pending';

  for b in select id, user_id from bills where round_id = p_round and status = 'pending' for update loop
    select coalesce(sum(win), 0) into v_win from bill_items where bill_id = b.id;
    update bills set win = v_win, status = case when v_win > 0 then 'won' else 'lost' end, settled_at = now() where id = b.id;
    if v_win > 0 then perform _credit(b.user_id, v_win, 'win', b.id, 'ถูกรางวัล', auth.uid()); end if;
    n := n + 1;
  end loop;
  return n;                                          -- จำนวนบิลที่ตัดสิน
end $$;

create function public.cancel_round(p_round bigint, p_note text default 'ยกเลิกงวด')
returns int language plpgsql security definer set search_path = public as $$
declare b record; n int := 0;
begin
  if not is_owner() then raise exception 'สำหรับเจ้าของเว็บเท่านั้น'; end if;
  update rounds set status = 'cancelled' where id = p_round and status = 'open';
  if not found then raise exception 'ยกเลิกงวดนี้ไม่ได้'; end if;
  for b in select id, user_id, total from bills where round_id = p_round and status = 'pending' for update loop
    update bills set status = 'cancelled', cancelled_at = now() where id = b.id;
    perform _credit(b.user_id, b.total, 'refund', b.id, p_note, auth.uid());
    n := n + 1;
  end loop;
  return n;
end $$;

-- ตั้งบทบาท / ย้ายสาย / ระงับผู้ใช้
create function public.admin_set_user(p_user uuid, p_role text, p_agent uuid default null, p_status text default 'active')
returns public.profiles language plpgsql security definer set search_path = public as $$
declare v profiles;
begin
  if not is_owner() then raise exception 'สำหรับเจ้าของเว็บเท่านั้น'; end if;
  if p_role not in ('admin', 'agent', 'member') then raise exception 'บทบาทไม่ถูกต้อง'; end if;
  if (select role from profiles where id = p_user) = 'owner' then raise exception 'เปลี่ยนบทบาทเจ้าของเว็บไม่ได้'; end if;
  if p_role in ('member', 'admin') and not exists (select 1 from profiles where id = p_agent and role in ('agent', 'owner')) then
    raise exception 'สมาชิกและแอดมินต้องสังกัด agent'; end if;
  if p_role <> 'agent' and exists (select 1 from profiles where agent_id = p_user) then
    raise exception 'ผู้ใช้นี้ยังมีคนในสาย ย้ายออกก่อน'; end if;
  -- p_role = 'agent': p_agent ว่าง = agent ชั้นบน · ระบุ = agent ลูก (ตรวจ 2 ชั้นด้วย trigger profiles_levels)
  update profiles set role = p_role, agent_id = p_agent, status = p_status
   where id = p_user returning * into v;
  if v.id is null then raise exception 'ไม่พบผู้ใช้'; end if;
  return v;
end $$;

-- ---------------------------------------------------------------------
-- 11) สิทธิ์การเข้าถึง (RLS)
-- ---------------------------------------------------------------------
alter table public.profiles       enable row level security;
alter table public.market_groups  enable row level security;
alter table public.markets        enable row level security;
alter table public.bet_types      enable row level security;
alter table public.packages       enable row level security;
alter table public.package_rates  enable row level security;
alter table public.agent_rates    enable row level security;
alter table public.agent_limits   enable row level security;
alter table public.rounds         enable row level security;
alter table public.round_results  enable row level security;
alter table public.closed_numbers enable row level security;
alter table public.half_numbers   enable row level security;
alter table public.bills          enable row level security;
alter table public.bill_items     enable row level security;
alter table public.credit_tx      enable row level security;

-- ข้อมูลกลาง: ทุกคนที่ล็อกอินอ่านได้ · admin แก้ได้
create policy read_all on public.market_groups  for select to authenticated using (true);
create policy read_all on public.markets        for select to authenticated using (true);
create policy read_all on public.bet_types      for select to authenticated using (true);
create policy read_all on public.packages       for select to authenticated using (true);
create policy read_all on public.package_rates  for select to authenticated using (true);
create policy read_all on public.rounds         for select to authenticated using (true);
create policy read_all on public.round_results  for select to authenticated using (true);
create policy admin_write on public.market_groups  for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy admin_write on public.markets        for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy admin_write on public.bet_types      for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy admin_write on public.packages       for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy admin_write on public.package_rates  for all to authenticated using (public.is_owner()) with check (public.is_owner());
-- เลขปิดรับ: สมาชิกอ่านของสายตัวเอง · ผู้ดูแลสาย (agent / admin ของสาย / owner) แก้ได้เฉพาะงวดที่ยังเปิดรับ
create policy read_line on public.closed_numbers for select to authenticated
  using (agent_id = public.my_line() or public.is_line_staff(agent_id));
create policy line_write on public.closed_numbers for all to authenticated
  using (public.is_line_staff(agent_id) and exists (select 1 from public.rounds r where r.id = round_id and r.close_at > now()))
  with check (public.is_line_staff(agent_id) and exists (select 1 from public.rounds r where r.id = round_id and r.close_at > now()));

-- ค่าของ agent: agent จัดการของตัวเอง · สมาชิกอ่านของ agent ตัวเองได้ · admin อ่านได้ทั้งหมด
create policy agent_own on public.agent_rates  for all to authenticated
  using (agent_id = auth.uid() and public.is_agent()) with check (agent_id = auth.uid() and public.is_agent());
create policy agent_own on public.agent_limits for all to authenticated
  using (agent_id = auth.uid() and public.is_agent()) with check (agent_id = auth.uid() and public.is_agent());
create policy agent_own on public.half_numbers for all to authenticated
  using (agent_id = auth.uid() and public.is_agent()) with check (agent_id = auth.uid() and public.is_agent());
create policy read_line on public.agent_rates  for select to authenticated using (public.is_owner() or agent_id = public.my_line());
create policy read_line on public.half_numbers for select to authenticated using (public.is_owner() or agent_id = public.my_line());
create policy read_line on public.agent_limits for select to authenticated using (public.is_line_manager(agent_id));

-- ข้อมูลส่วนตัว: ตัวเอง · agent เห็นคนในสาย · owner เห็นทั้งหมด · admin เห็นแค่ของตัวเอง
create policy see_profile on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_line_manager(agent_id) or public.is_owner());
create policy see_bills on public.bills for select to authenticated
  using (user_id = auth.uid() or public.is_line_manager(agent_id));
create policy see_items on public.bill_items for select to authenticated
  using (exists (select 1 from public.bills b where b.id = bill_id and (b.user_id = auth.uid() or public.is_line_manager(b.agent_id))));
create policy see_tx on public.credit_tx for select to authenticated
  using (user_id = auth.uid() or public.is_owner()
         or exists (select 1 from public.profiles p where p.id = user_id and public.is_line_manager(p.agent_id)));

-- สิทธิ์ระดับตาราง (RLS กรองแถวอีกชั้น): anon ไม่ได้อะไรเลย · เขียนตรงได้เฉพาะตารางที่มี policy เขียน
revoke all on all tables in schema public from anon;
revoke insert, update, delete on all tables in schema public from authenticated;
grant select on all tables in schema public to authenticated;
grant insert, update, delete on public.markets, public.market_groups, public.bet_types, public.packages,
  public.package_rates,                                                -- owner
  public.closed_numbers,                                               -- agent / admin ของสาย
  public.agent_rates, public.agent_limits, public.half_numbers         -- agent
  to authenticated;

-- ฟังก์ชัน: anon เรียกไม่ได้ · ฟังก์ชันภายในไม่เปิดให้ใครเรียกตรง
revoke execute on all functions in schema public from public, anon;
grant execute on function public.my_role(), public.is_owner(), public.is_agent(), public.my_line(), public.is_line_staff(uuid), public.is_line_manager(uuid), public.is_my_member(uuid), public.can_manage(uuid),
  public.bkk_today(), public.current_round(text) to authenticated;
grant execute on function public.bet_board(text, text), public.place_bill(text, text, jsonb, text),
  public.cancel_bill(bigint), public.my_summary() to authenticated;                         -- member
grant execute on function public.agent_exposure(bigint, uuid), public.adjust_credit(uuid, numeric, text), public.set_user_status(uuid, text) to authenticated;  -- สาย (ตรวจสิทธิ์ข้างใน)
grant execute on function public.set_result(bigint, text, text, text), public.cancel_round(bigint, text),
  public.admin_set_user(uuid, text, uuid, text), public.generate_rounds(date) to authenticated;   -- owner (ตรวจสิทธิ์ข้างใน)
revoke execute on function public._credit(uuid, numeric, text, bigint, text, uuid) from authenticated;
