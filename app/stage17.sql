-- stage17: تسجيل أول فتح لكل حصة وعدد التنزيلات (إضافة فقط، لا تعديل لأي جدول موجود)
create table if not exists public.lesson_activity(
  student_id uuid not null references auth.users(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  first_opened_at timestamptz not null default now(),
  last_opened_at timestamptz not null default now(),
  download_count integer not null default 0,
  primary key(student_id,lesson_id));
alter table public.lesson_activity enable row level security;
drop policy if exists la_sel on public.lesson_activity;
create policy la_sel on public.lesson_activity for select to authenticated using (student_id=auth.uid() or public.is_admin());
revoke all on public.lesson_activity from anon, authenticated;
grant select on public.lesson_activity to authenticated;

-- أول فتح يُسجَّل مرة واحدة فقط من السيرفر، ولا يتغير بعدها
create or replace function public.track_lesson(p_lesson uuid, p_kind text default 'open') returns void
language plpgsql security definer set search_path=public as $$
begin
  if auth.uid() is null or not exists(select 1 from lessons where id=p_lesson) then return; end if;
  if p_kind='download' then
    insert into lesson_activity(student_id,lesson_id,download_count) values(auth.uid(),p_lesson,1)
    on conflict(student_id,lesson_id) do update set download_count=lesson_activity.download_count+1,last_opened_at=now();
  else
    insert into lesson_activity(student_id,lesson_id) values(auth.uid(),p_lesson)
    on conflict(student_id,lesson_id) do update set last_opened_at=now();
  end if;
end $$;
revoke execute on function public.track_lesson(uuid,text) from public, anon;
grant execute on function public.track_lesson(uuid,text) to authenticated, service_role;

-- كل فتح جديد في lesson_views (القديم) يُسجَّل تلقائيًا أيضًا
create or replace function public.lv_to_activity() returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into lesson_activity(student_id,lesson_id,first_opened_at,last_opened_at) values(new.user_id,new.lesson_id,new.created_at,new.created_at) on conflict do nothing;
  return new;
end $$;
drop trigger if exists lv_activity_t on public.lesson_views;
create trigger lv_activity_t after insert on public.lesson_views for each row execute function public.lv_to_activity();
insert into public.lesson_activity(student_id,lesson_id,first_opened_at,last_opened_at)
  select user_id,lesson_id,created_at,created_at from public.lesson_views on conflict do nothing;

-- حساب حالة المشاهدة في دالة واحدة على السيرفر
create or replace function public.parent_lesson_activity(p_child uuid) returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare me profiles; kid profiles; out jsonb;
begin
  select * into me from profiles where id=auth.uid();
  select * into kid from profiles where id=p_child;
  if me.id is null or kid.id is null then return '[]'::jsonb; end if;
  if not (me.role='admin' or (coalesce(me.phone,'')<>'' and kid.guardian_phone=me.phone) or me.id=kid.id) then return '[]'::jsonb; end if;
  select coalesce(jsonb_agg(r order by r->>'unit', (r->>'pos')::int),'[]'::jsonb) into out from (
    select jsonb_build_object('lesson_id',l.id,'title',l.title,'unit',u.title,'pos',l.pos,
      'released_at',l.created_at,'next_released_at',nx.created_at,
      'first_opened_at',a.first_opened_at,'last_opened_at',a.last_opened_at,'download_count',coalesce(a.download_count,0),
      'status',case when a.first_opened_at is null then 'none'
                    when nx.created_at is not null and a.first_opened_at>nx.created_at then 'late' else 'ontime' end) r
    from lessons l join units u on u.id=l.unit_id
    left join lateral (select n.created_at from lessons n where n.unit_id=l.unit_id and n.pos>l.pos order by n.pos limit 1) nx on true
    left join lesson_activity a on a.lesson_id=l.id and a.student_id=kid.id
    where u.grade=kid.grade) x;
  return out;
end $$;
revoke execute on function public.parent_lesson_activity(uuid) from public, anon;
grant execute on function public.parent_lesson_activity(uuid) to authenticated, service_role;

-- لا يُطلب بريد إلكتروني في المنصة: التحقق يعتمد على وجود الحساب فقط (عمود البريد في auth يبقى كما هو)
create or replace function public.is_verified() returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from profiles p where p.id=auth.uid());
$$;
