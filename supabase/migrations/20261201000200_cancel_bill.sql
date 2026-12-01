-- =====================================================================
-- LUCKY BOARD · ยกเลิกบิล (ไม่ลบ) โดยสมาชิก / เอเย่นต์ของสาย / เจ้าของเว็บ
-- รันต่อจาก 20261201000100_live_api.sql
--   - ยกเลิกได้เฉพาะบิลที่รอผล และก่อนเวลาปิดรับของงวดเท่านั้น
--   - บิลยังอยู่ครบ: เปลี่ยนสถานะเป็น cancelled + บันทึกผู้ยกเลิก เวลา เหตุผล
--   - คืนเครดิตเป็นรายการ refund ใหม่ในสมุดบัญชี
--   - เอเย่นต์ / เจ้าของเว็บ ยกเลิกบิลของคนอื่นต้องใส่เหตุผล
-- =====================================================================

alter table public.bills
  add column if not exists cancelled_by uuid references public.profiles (id),
  add column if not exists cancel_reason text check (char_length(cancel_reason) <= 100);

drop function if exists public.cancel_bill(bigint);

create function public.cancel_bill(p_bill bigint, p_reason text default null) returns public.bills
language plpgsql security definer set search_path = public as $$
declare v_bill bills; v_round rounds; v_own boolean; v_reason text := nullif(trim(coalesce(p_reason, '')), '');
begin
  select * into v_bill from bills where id = p_bill for update;
  if v_bill.id is null then raise exception 'ไม่พบบิล'; end if;
  v_own := v_bill.user_id = auth.uid();
  -- สิทธิ์: เจ้าของบิล · เอเย่นต์ของสาย (บิลของสมาชิกในสายตัวเอง) · เจ้าของเว็บ
  if not (v_own or is_owner() or (my_role() = 'agent' and v_bill.agent_id = auth.uid())) then
    raise exception 'ไม่มีสิทธิ์ยกเลิกบิลนี้'; end if;
  if (select status from profiles where id = auth.uid()) <> 'active' then raise exception 'บัญชีถูกระงับ'; end if;
  if v_bill.status = 'cancelled' then raise exception 'บิลนี้ถูกยกเลิกไปแล้ว'; end if;
  if v_bill.status <> 'pending' then raise exception 'บิลนี้ออกผลแล้ว ยกเลิกไม่ได้'; end if;
  select * into v_round from rounds where id = v_bill.round_id;
  if now() >= v_round.close_at then raise exception 'หวยงวดนี้ปิดรับแล้ว ยกเลิกไม่ได้'; end if;
  if not v_own and v_reason is null then raise exception 'ใส่เหตุผลที่ยกเลิกบิล'; end if;
  update bills set status = 'cancelled', cancelled_at = now(), cancelled_by = auth.uid(), cancel_reason = left(v_reason, 100)
   where id = p_bill returning * into v_bill;
  perform _credit(v_bill.user_id, v_bill.total, 'refund', v_bill.id,
    'ยกเลิกบิล' || case when v_own then '' else ' โดย ' || (select username from profiles where id = auth.uid()) end, auth.uid());
  return v_bill;
end $$;

grant execute on function public.cancel_bill(bigint, text) to authenticated, service_role;
revoke execute on function public.cancel_bill(bigint, text) from public, anon;
