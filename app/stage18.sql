-- stage18: جلسة واحدة لكل حساب (إضافة فقط) + تسجيل الدخول بالموبايل فقط
create table if not exists public.active_session(
  user_id uuid primary key references auth.users(id) on delete cascade,
  session_id uuid not null,
  updated_at timestamptz not null default now());
alter table public.active_session enable row level security;
revoke all on public.active_session from anon, authenticated;

create or replace function public.claim_session() returns boolean language plpgsql security definer set search_path=public as $$
declare sid uuid;
begin
  if auth.uid() is null then return false; end if;
  begin sid:=(auth.jwt()->>'session_id')::uuid; exception when others then sid:=null; end;
  if sid is null or exists(select 1 from profiles where id=auth.uid() and role='admin') then return false; end if;
  insert into active_session(user_id,session_id) values(auth.uid(),sid)
  on conflict(user_id) do update set session_id=excluded.session_id,updated_at=now();
  return true;
end $$;

create or replace function public.session_valid() returns boolean language plpgsql stable security definer set search_path=public as $$
declare sid uuid; cur uuid;
begin
  if auth.uid() is null then return false; end if;
  begin sid:=(auth.jwt()->>'session_id')::uuid; exception when others then sid:=null; end;
  if exists(select 1 from profiles where id=auth.uid() and role='admin') then return true; end if;
  select session_id into cur from active_session where user_id=auth.uid();
  return cur is null or sid is null or cur=sid;
end $$;
revoke execute on function public.claim_session(), public.session_valid() from public, anon;
grant execute on function public.claim_session(), public.session_valid() to authenticated, service_role;

-- كل سياسات الوصول تمر عبر not_blocked: الجلسة القديمة تفقد الوصول فورًا على السيرفر
create or replace function public.not_blocked() returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from profiles where id=auth.uid() and not blocked) and public.session_valid();
$$;

-- الدخول بالموبايل فقط (لا اسم مستخدم)
create or replace function public.login_email(p_ident text) returns text language sql security definer set search_path to 'public','auth' as $$
  select u.email from profiles p join auth.users u on u.id=p.id where p.phone=trim(p_ident) and p.role<>'parent' limit 1;
$$;

-- المعلم يعدّل ويحذف نتائج الطلاب
drop policy if exists at_admin on public.quiz_attempts;
create policy at_admin on public.quiz_attempts for all to authenticated using (public.is_admin()) with check (public.is_admin());
