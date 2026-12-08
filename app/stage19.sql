-- stage19: ربط تليجرام وإشعارات التذكير (إضافي فقط، لا حذف ولا تعديل لبيانات قائمة)
create table if not exists public.telegram_links(
 student_id uuid primary key references public.profiles(id) on delete cascade,
 chat_id bigint unique,
 pending_chat_id bigint,
 telegram_user_id bigint,
 telegram_phone text,
 verified_at timestamptz,
 active boolean not null default true,
 created_at timestamptz not null default now());
create table if not exists public.telegram_sent(
 student_id uuid not null references public.profiles(id) on delete cascade,
 ref text not null,
 kind text not null,
 sent_at timestamptz not null default now(),
 primary key(student_id,ref,kind));
create table if not exists public.telegram_reviews(
 id bigserial primary key,
 student_id uuid not null references public.profiles(id) on delete cascade,
 telegram_phone text,
 registered_phone text,
 resolved boolean not null default false,
 created_at timestamptz not null default now());
create table if not exists public.tg_private(k text primary key, v text not null);
alter table public.telegram_links enable row level security;
alter table public.telegram_sent enable row level security;
alter table public.telegram_reviews enable row level security;
alter table public.tg_private enable row level security;
revoke all on public.tg_private from anon,authenticated;
revoke all on public.telegram_sent from anon,authenticated;
revoke insert,update,delete on public.telegram_links from anon,authenticated;
revoke all on public.telegram_links from anon;
revoke all on public.telegram_reviews from anon;
drop policy if exists tl_sel on public.telegram_links;
create policy tl_sel on public.telegram_links for select to authenticated using (student_id=auth.uid() or public.is_admin());
drop policy if exists tr_admin on public.telegram_reviews;
create policy tr_admin on public.telegram_reviews for all to authenticated using (public.is_admin()) with check (public.is_admin());
-- وقت نشر الاختبار (الاختبارات القائمة تأخذ وقت نشر حصتها)
alter table public.quizzes add column if not exists created_at timestamptz;
update public.quizzes q set created_at=coalesce((select l.created_at from public.lessons l where l.id=q.lesson_id),now()) where q.created_at is null;
alter table public.quizzes alter column created_at set default now();
-- إشعار فوري عند نشر حصة أو اختبار: يستدعي نقطة الفحص على الموقع
create extension if not exists pg_net;
create or replace function public.tg_ping() returns trigger language plpgsql security definer set search_path=public as $$
declare k text;
begin
 select v into k from public.tg_private where tg_private.k='run_key';
 if k is not null then
  perform net.http_post(url:='https://abdallahkhamis.pages.dev/api/tg-run',headers:=jsonb_build_object('Content-Type','application/json','x-run-key',k),body:='{}'::jsonb);
 end if;
 return null;
end $$;
drop trigger if exists tg_ping_lessons on public.lessons;
create trigger tg_ping_lessons after insert on public.lessons for each statement execute function public.tg_ping();
drop trigger if exists tg_ping_quizzes on public.quizzes;
create trigger tg_ping_quizzes after insert on public.quizzes for each statement execute function public.tg_ping();
-- الفحص الدوري كل ساعة (التذكيرات بعد ٤٨ و٩٦ ساعة)
create extension if not exists pg_cron;
select cron.unschedule(jobid) from cron.job where jobname='tg-hourly';
select cron.schedule('tg-hourly','0 * * * *',$cron$select net.http_post(url:='https://abdallahkhamis.pages.dev/api/tg-run',headers:=jsonb_build_object('Content-Type','application/json','x-run-key',(select v from public.tg_private where k='run_key')),body:='{}'::jsonb)$cron$);
-- تدوير العبارات التحفيزية لكل طالب (آخر عبارة أُرسلت لكل نوع رسالة)
alter table public.telegram_links add column if not exists phrases jsonb not null default '{}'::jsonb;
-- بوابة تأكيد تليجرام (مطفأة افتراضيًا) وسياسة عدم التطابق: block = منع وطلب مراجعة، allow = سماح مع تنبيه
create table if not exists public.tg_settings(k text primary key, v text not null);
insert into public.tg_settings(k,v) values('gate','off'),('mismatch','block') on conflict do nothing;
alter table public.tg_settings enable row level security;
drop policy if exists tgs_sel on public.tg_settings;
create policy tgs_sel on public.tg_settings for select to authenticated using (true);
drop policy if exists tgs_adm on public.tg_settings;
create policy tgs_adm on public.tg_settings for update to authenticated using (public.is_admin()) with check (public.is_admin());
revoke insert,delete on public.tg_settings from anon,authenticated; revoke all on public.tg_settings from anon;
alter table public.telegram_reviews add column if not exists mode text;
create or replace function public.is_verified() returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from profiles p where p.id=auth.uid() and (
    p.role<>'student'
    or coalesce((select v from tg_settings where k='gate'),'off')<>'on'
    or exists(select 1 from telegram_links l where l.student_id=p.id and l.verified_at is not null and l.active)));
$$;
-- موافقة المعلم اليدوية: بيانات المحادثة في طلب المراجعة
alter table public.telegram_reviews add column if not exists chat_id bigint;
alter table public.telegram_reviews add column if not exists telegram_user_id bigint;
-- اختيار صيغة الرسالة لكل حصة/اختبار مرة واحدة وبشكل ذري: لا تتكرر صيغة حتى تنتهي كل الصيغ ثم يبدأ الدوران من جديد
create table if not exists public.tg_rotation(type text primary key, idx int not null default -1);
create table if not exists public.tg_item_template(ref text not null, type text not null, idx int not null, primary key(ref,type));
alter table public.tg_rotation enable row level security; alter table public.tg_item_template enable row level security;
revoke all on public.tg_rotation, public.tg_item_template from anon, authenticated;
create or replace function public.tg_pick(p_ref text,p_type text,p_n int) returns int language plpgsql security definer set search_path=public as $$
declare r int;
begin
 if p_n<=1 then return 0; end if;
 perform pg_advisory_xact_lock(hashtext('tg_pick:'||p_type));
 select idx into r from tg_item_template where ref=p_ref and type=p_type;
 if found then return r%p_n; end if;
 insert into tg_rotation(type,idx) values(p_type,0) on conflict(type) do update set idx=(tg_rotation.idx+1)%p_n returning idx into r;
 insert into tg_item_template(ref,type,idx) values(p_ref,p_type,r);
 return r;
end $$;
revoke all on function public.tg_pick(text,text,int) from public, anon, authenticated;
grant execute on function public.tg_pick(text,text,int) to service_role;
-- الحصة التي ينشئها المعالج تبقى بلا إشعار تليجرام حتى يؤكد المعلم النشر في الخطوة الأخيرة
alter table public.lessons add column if not exists tg_hold boolean not null default false;
create or replace function public.tg_ping_row() returns trigger language plpgsql security definer set search_path=public as $$
begin perform public.tg_ping(); return null; end $$;

-- (نسخة نهائية)
create or replace function public.tg_ping_row() returns trigger language plpgsql security definer set search_path=public as $$
declare k text;
begin
 select v into k from public.tg_private where tg_private.k='run_key';
 if k is not null then perform net.http_post(url:='https://abdallahkhamis.pages.dev/api/tg-run',headers:=jsonb_build_object('Content-Type','application/json','x-run-key',k),body:='{}'::jsonb); end if;
 return null;
end $$;
alter table public.lessons add column if not exists tg_hold boolean not null default false;
drop trigger if exists tg_ping_unhold on public.lessons;
create trigger tg_ping_unhold after update of tg_hold on public.lessons for each row when (old.tg_hold and not new.tg_hold) execute function public.tg_ping_row();
