-- stage15: المسار التعليمي التفاعلي (شروط فتح الدروس) — إضافي وآمن، لا يحذف شيئًا
create table if not exists public.lesson_prereqs(
  lesson_id uuid primary key references public.lessons(id) on delete cascade,
  requires_lesson_id uuid not null references public.lessons(id) on delete cascade,
  quiz_id uuid references public.quizzes(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint lesson_prereqs_not_self check (lesson_id <> requires_lesson_id)
);
alter table public.lesson_prereqs enable row level security;
drop policy if exists lp_read on public.lesson_prereqs;
create policy lp_read on public.lesson_prereqs for select to authenticated using (true);
drop policy if exists lp_admin on public.lesson_prereqs;
create policy lp_admin on public.lesson_prereqs for all to authenticated using (public.is_admin()) with check (public.is_admin());

create or replace function public.has_passed_quiz(p_quiz uuid) returns boolean
language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.quiz_attempts a
    where a.quiz_id=p_quiz and a.user_id=auth.uid() and coalesce(a.total,0)>0
      and (a.score::numeric/a.total) >= 0.5)
$$;

create or replace function public.lesson_gate(p_lesson uuid) returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare pr record; ok boolean; rt text; qt text; ql uuid;
begin
  select * into pr from public.lesson_prereqs where lesson_id=p_lesson;
  if pr is null then return jsonb_build_object('locked',false); end if;
  select title into rt from public.lessons where id=pr.requires_lesson_id;
  if pr.quiz_id is not null then
    select title, lesson_id into qt, ql from public.quizzes where id=pr.quiz_id;
    ok := public.has_passed_quiz(pr.quiz_id);
  else
    ok := exists(select 1 from public.lesson_done d where d.user_id=auth.uid() and d.lesson_id=pr.requires_lesson_id);
  end if;
  return jsonb_build_object('locked', not coalesce(ok,false),
    'requires_lesson_id',pr.requires_lesson_id,'requires_title',rt,
    'quiz_id',pr.quiz_id,'quiz_title',qt,'quiz_lesson_id',ql);
end $$;

create or replace function public.unit_path(p_unit uuid)
returns table(lesson_id uuid, title text, pos integer, youtube_id text, quiz_id uuid, questions integer,
  locked boolean, requires_title text, requires_lesson_id uuid, quiz_lesson_id uuid,
  done boolean, best integer, best_total integer)
language sql stable security definer set search_path=public as $$
  select l.id, l.title, l.pos, l.youtube_id, q.id,
    coalesce((select count(*) from public.quiz_questions qq where qq.quiz_id=q.id),0)::int,
    case when pr.lesson_id is null then false else not coalesce(
      case when pr.quiz_id is not null then public.has_passed_quiz(pr.quiz_id)
           else exists(select 1 from public.lesson_done d where d.user_id=auth.uid() and d.lesson_id=pr.requires_lesson_id) end,false) end,
    rl.title, pr.requires_lesson_id, (select z.lesson_id from public.quizzes z where z.id=pr.quiz_id),
    exists(select 1 from public.lesson_done d where d.user_id=auth.uid() and d.lesson_id=l.id),
    b.score, b.total
  from public.lessons l
  left join lateral (select z.* from public.quizzes z where z.lesson_id=l.id order by z.title limit 1) q on true
  left join public.lesson_prereqs pr on pr.lesson_id=l.id
  left join public.lessons rl on rl.id=pr.requires_lesson_id
  left join lateral (select a.score, a.total from public.quiz_attempts a
      where a.user_id=auth.uid() and a.quiz_id=q.id
      order by (a.score::numeric/nullif(a.total,0)) desc nulls last limit 1) b on true
  where l.unit_id=p_unit order by l.pos, l.created_at;
$$;

create or replace function public.admin_set_prereq(p_lesson uuid, p_requires uuid, p_quiz uuid) returns jsonb
language plpgsql security definer set search_path=public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_lesson = p_requires then raise exception 'self'; end if;
  if p_quiz is not null and not exists(select 1 from public.quizzes z where z.id=p_quiz) then raise exception 'quiz'; end if;
  insert into public.lesson_prereqs(lesson_id,requires_lesson_id,quiz_id) values(p_lesson,p_requires,p_quiz)
  on conflict (lesson_id) do update set requires_lesson_id=excluded.requires_lesson_id, quiz_id=excluded.quiz_id;
  return jsonb_build_object('ok',true);
end $$;

create or replace function public.admin_clear_prereq(p_lesson uuid) returns jsonb
language plpgsql security definer set search_path=public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  delete from public.lesson_prereqs where lesson_id=p_lesson;
  return jsonb_build_object('ok',true);
end $$;

create or replace function public.admin_path_tree() returns jsonb
language sql stable security definer set search_path=public as $$
  select coalesce(jsonb_agg(u order by u->>'pos'), '[]'::jsonb) from (
    select jsonb_build_object('id',un.id,'title',un.title,'grade',un.grade,'pos',un.pos,
      'lessons', coalesce((select jsonb_agg(jsonb_build_object(
          'id',l.id,'title',l.title,'pos',l.pos,
          'quiz_id',(select z.id from public.quizzes z where z.lesson_id=l.id order by z.title limit 1),
          'quiz_title',(select z.title from public.quizzes z where z.lesson_id=l.id order by z.title limit 1),
          'questions',(select count(*) from public.quiz_questions qq where qq.quiz_id in (select z.id from public.quizzes z where z.lesson_id=l.id)),
          'requires_lesson_id',pr.requires_lesson_id,
          'requires_title',(select r.title from public.lessons r where r.id=pr.requires_lesson_id),
          'prereq_quiz_id',pr.quiz_id,
          'prereq_quiz_title',(select z.title from public.quizzes z where z.id=pr.quiz_id)
        ) order by l.pos, l.created_at) from public.lessons l
        left join public.lesson_prereqs pr on pr.lesson_id=l.id
        where l.unit_id=un.id), '[]'::jsonb)
    ) as u
    from public.units un order by un.pos
  ) s;
$$;

grant execute on function public.has_passed_quiz(uuid) to authenticated;
grant execute on function public.lesson_gate(uuid) to authenticated;
grant execute on function public.unit_path(uuid) to authenticated;
grant execute on function public.admin_set_prereq(uuid,uuid,uuid) to authenticated;
grant execute on function public.admin_clear_prereq(uuid) to authenticated;
grant execute on function public.admin_path_tree() to authenticated;
select 'ok' as result;
