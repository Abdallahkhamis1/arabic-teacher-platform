-- stage30: التفعيل التلقائي بعد تأكيد الرقم على بوت تليجرام
-- الطالب بيسجّل بنفسه (pending = true)، وأول ما يأكّد رقمه من البوت
-- (telegram_links.verified_at) الحساب يتفعّل لوحده من غير أي موافقة يدوية.

create or replace function public.auto_activate_on_tg() returns trigger
 language plpgsql security definer set search_path to 'public'
as $function$
begin
  if new.verified_at is not null and coalesce(new.active, false) then
    update public.profiles set pending = false where id = new.student_id and pending;
  end if;
  return new;
end $function$;

drop trigger if exists auto_activate_on_tg on public.telegram_links;
create trigger auto_activate_on_tg
  after insert or update of verified_at, active on public.telegram_links
  for each row execute function public.auto_activate_on_tg();
