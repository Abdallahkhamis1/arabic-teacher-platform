-- المسودة: الحصة المخفية (tg_hold) لا تظهر للطلاب في أي سياسة أو دالة
drop policy if exists l_sel on public.lessons;
create policy l_sel on public.lessons for select to authenticated using (not_blocked() and is_verified() and can_see_unit(unit_id) and (not tg_hold or is_admin()));
drop policy if exists qq_sel on public.quiz_questions;
create policy qq_sel on public.quiz_questions for select to authenticated using (not_blocked() and is_verified() and exists(select 1 from public.quizzes z where z.id=quiz_questions.quiz_id));
CREATE OR REPLACE FUNCTION public.my_resume()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object('lesson_id',v.lesson_id,'unit_id',l.unit_id,'title',l.title,'unit',(select title from units u where u.id=l.unit_id),'at',v.created_at)
  from lesson_views v join lessons l on l.id=v.lesson_id and not l.tg_hold
  where v.user_id=auth.uid()
  order by v.created_at desc limit 1;
$function$;
CREATE OR REPLACE FUNCTION public.parent_lesson_activity(p_child uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
    from lessons l join units u on u.id=l.unit_id and not l.tg_hold
    left join lateral (select n.created_at from lessons n where not n.tg_hold and n.unit_id=l.unit_id and n.pos>l.pos order by n.pos limit 1) nx on true
    left join lesson_activity a on a.lesson_id=l.id and a.student_id=kid.id
    where u.grade=kid.grade) x;
  return out;
end $function$;
CREATE OR REPLACE FUNCTION public.parent_overview()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare my_phone text; kids jsonb;
begin
  select phone into my_phone from profiles where id=auth.uid();
  if my_phone is null or length(trim(my_phone))=0 then return jsonb_build_object('children','[]'::jsonb); end if;
  select coalesce(jsonb_agg(c order by c->>'name'),'[]'::jsonb) into kids from (
    select jsonb_build_object(
      'id',p.id,'name',coalesce(nullif(p.full_name,''),'طالب'),'grade',p.grade,
      'lessons_total',(select count(*) from lessons l join units u on u.id=l.unit_id where not l.tg_hold and u.grade=p.grade),
      'lessons_done',(select count(*) from lesson_done d where d.user_id=p.id),
      'attempts_total',(select count(*) from quiz_attempts a where a.user_id=p.id),
      'avg_pct',coalesce((select round(avg(case when a.total>0 then a.score::numeric*100/a.total else null end)) from quiz_attempts a where a.user_id=p.id),0),
      'results',coalesce((select jsonb_agg(jsonb_build_object('title',coalesce(z.title,'اختبار'),'score',a.score,'total',a.total,
          'pct',case when a.total>0 then round(a.score::numeric*100/a.total) else 0 end,'at',a.created_at) order by a.created_at desc)
        from (select * from quiz_attempts where user_id=p.id order by created_at desc limit 6) a
        left join quizzes z on z.id=a.quiz_id),'[]'::jsonb),
      'upcoming',coalesce((select jsonb_agg(jsonb_build_object('title',coalesce(z.title,'اختبار'),'lesson',coalesce(l.title,'حصة')) order by l.pos)
        from quizzes z join lessons l on l.id=z.lesson_id and not l.tg_hold join units u on u.id=l.unit_id
        where u.grade=p.grade and not exists(select 1 from quiz_attempts a where a.quiz_id=z.id and a.user_id=p.id)),'[]'::jsonb),
      'series',coalesce((select jsonb_agg(jsonb_build_object('label',to_char(t.created_at,'MM-DD'),'value',case when t.total>0 then round(t.score::numeric*100/t.total) else 0 end) order by t.created_at)
        from (select * from quiz_attempts where user_id=p.id order by created_at desc limit 7) t),'[]'::jsonb),
      'alerts',coalesce((select jsonb_agg(jsonb_build_object('title',n.body,'at',n.created_at,'kind','notice') order by n.created_at desc)
        from (select * from notifications where user_id=p.id order by created_at desc limit 4) n),'[]'::jsonb)
    ) c
    from profiles p
    where p.guardian_phone = my_phone and p.role not in ('admin','parent')
  ) x;
  return jsonb_build_object('children',kids);
end $function$;
CREATE OR REPLACE FUNCTION public.public_first_lesson(p_grade integer)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with u as (select id,title from units where grade=p_grade order by pos,created_at limit 1),
  l as (select ls.id,ls.title,ls.description,ls.youtube_id,ls.pos from lessons ls join u on ls.unit_id=u.id and not ls.tg_hold order by ls.pos,ls.created_at limit 1)
  select jsonb_build_object(
    'unit',(select title from u),
    'lesson',(select jsonb_build_object('id',id,'title',title,'description',description,'youtube_id',youtube_id) from l),
    'files',coalesce((select jsonb_agg(jsonb_build_object('name',f.name,'path',f.path) order by f.created_at) from lesson_files f join l on f.lesson_id=l.id),'[]'::jsonb),
    'has_quiz',exists(select 1 from quizzes z join l on z.lesson_id=l.id)
  );
$function$;
CREATE OR REPLACE FUNCTION public.public_stats()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object(
    'students',(select count(*) from profiles where role not in ('admin','parent')),
    'lessons',(select count(*) from lessons where not tg_hold),
    'units',(select count(*) from units),
    'quizzes',(select count(*) from quizzes));
$function$;
CREATE OR REPLACE FUNCTION public.track_lesson(p_lesson uuid, p_kind text DEFAULT 'open'::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if auth.uid() is null or not exists(select 1 from lessons where id=p_lesson and not tg_hold) then return; end if;
  if p_kind='download' then
    insert into lesson_activity(student_id,lesson_id,download_count) values(auth.uid(),p_lesson,1)
    on conflict(student_id,lesson_id) do update set download_count=lesson_activity.download_count+1,last_opened_at=now();
  else
    insert into lesson_activity(student_id,lesson_id) values(auth.uid(),p_lesson)
    on conflict(student_id,lesson_id) do update set last_opened_at=now();
  end if;
end $function$;
CREATE OR REPLACE FUNCTION public.unit_path(p_unit uuid)
 RETURNS TABLE(lesson_id uuid, title text, pos integer, youtube_id text, quiz_id uuid, questions integer, locked boolean, requires_title text, requires_lesson_id uuid, quiz_lesson_id uuid, done boolean, best integer, best_total integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  where not l.tg_hold and l.unit_id=p_unit order by l.pos, l.created_at;
$function$;
-- عدّ الامتحانات يستثني امتحانات المسودات أيضًا
create or replace function public.public_stats()
returns jsonb language sql stable security definer set search_path to 'public' as $function$
  select jsonb_build_object(
    'students',(select count(*) from profiles where role not in ('admin','parent')),
    'lessons',(select count(*) from lessons where not tg_hold),
    'units',(select count(*) from units),
    'quizzes',(select count(*) from quizzes z join lessons l on l.id=z.lesson_id where not l.tg_hold));
$function$;
