-- 24: حالة المشاهدة بقاعدة «الحصة التالية» + إحصاءات المستوى لولي الأمر
-- الحالة: ontime = شاهدها قبل نزول الحصة التالية · late = شاهدها بعد نزولها · backlog = لم يشاهدها ونزلت التالية · pending = لم يشاهدها ولا توجد تالية
create or replace function public.parent_lesson_activity(p_child uuid)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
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
      'status',case
        when a.first_opened_at is null then (case when nx.created_at is not null then 'backlog' else 'pending' end)
        when nx.created_at is not null and a.first_opened_at>nx.created_at then 'late'
        else 'ontime' end) r
    from lessons l join units u on u.id=l.unit_id and not l.tg_hold
    left join lateral (
      select n.created_at from lessons n join units u2 on u2.id=n.unit_id
      where not n.tg_hold and u2.grade=kid.grade and n.created_at>l.created_at
      order by n.created_at limit 1) nx on true
    left join lesson_activity a on a.lesson_id=l.id and a.student_id=kid.id
    where u.grade=kid.grade) x;
  return out;
end $function$;

-- ملخص الحالات في رقم واحد (للوحة المعلم ولولي الأمر)
create or replace function public.watch_summary(p_child uuid)
returns jsonb language sql stable security definer set search_path to 'public' as $function$
  with s as (select x->>'status' st from jsonb_array_elements(public.parent_lesson_activity(p_child)) x)
  select jsonb_build_object(
    'total',(select count(*) from s),
    'ontime',(select count(*) from s where st='ontime'),
    'late',(select count(*) from s where st='late'),
    'backlog',(select count(*) from s where st='backlog'),
    'pending',(select count(*) from s where st='pending'))
$function$;

create or replace function public.parent_overview()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
declare my_phone text; kids jsonb;
begin
  select phone into my_phone from profiles where id=auth.uid();
  if my_phone is null or length(trim(my_phone))=0 then return jsonb_build_object('children','[]'::jsonb); end if;
  select coalesce(jsonb_agg(c order by c->>'name'),'[]'::jsonb) into kids from (
    select jsonb_build_object(
      'id',p.id,'name',coalesce(nullif(p.full_name,''),'طالب'),'grade',p.grade,
      'lessons_total',(select count(*) from lessons l join units u on u.id=l.unit_id where not l.tg_hold and u.grade=p.grade),
      'lessons_done',(select count(*) from lesson_done d where d.user_id=p.id),
      'lessons_watched',(select count(*) from lesson_activity a where a.student_id=p.id),
      'attempts_total',(select count(*) from quiz_attempts a where a.user_id=p.id),
      'score_sum',coalesce((select sum(a.score) from quiz_attempts a where a.user_id=p.id),0),
      'total_sum',coalesce((select sum(a.total) from quiz_attempts a where a.user_id=p.id),0),
      'avg_pct',coalesce((select round(avg(case when a.total>0 then a.score::numeric*100/a.total else null end)) from quiz_attempts a where a.user_id=p.id),0),
      'watch',public.watch_summary(p.id),
      'units',coalesce((select jsonb_agg(jsonb_build_object('title',t.title,'total',t.total,'done',t.done,'pct',case when t.total>0 then round(t.done::numeric*100/t.total) else 0 end) order by t.title)
        from (select u.title,
                (select count(*) from lessons l where l.unit_id=u.id and not l.tg_hold) total,
                (select count(*) from lessons l join lesson_activity a on a.lesson_id=l.id and a.student_id=p.id where l.unit_id=u.id and not l.tg_hold) done
              from units u where u.grade=p.grade) t),'[]'::jsonb),
      'results',coalesce((select jsonb_agg(jsonb_build_object('title',coalesce(z.title,'اختبار'),'lesson',coalesce(l.title,''),'score',a.score,'total',a.total,
          'pct',case when a.total>0 then round(a.score::numeric*100/a.total) else 0 end,'at',a.created_at) order by a.created_at desc)
        from (select * from quiz_attempts where user_id=p.id order by created_at desc limit 8) a
        left join quizzes z on z.id=a.quiz_id
        left join lessons l on l.id=z.lesson_id),'[]'::jsonb),
      'upcoming',coalesce((select jsonb_agg(jsonb_build_object('title',coalesce(z.title,'اختبار'),'lesson',coalesce(l.title,'حصة')) order by l.pos)
        from quizzes z join lessons l on l.id=z.lesson_id and not l.tg_hold join units u on u.id=l.unit_id
        where u.grade=p.grade and not exists(select 1 from quiz_attempts a where a.quiz_id=z.id and a.user_id=p.id)),'[]'::jsonb),
      'series',coalesce((select jsonb_agg(jsonb_build_object('label',to_char(t.created_at,'MM-DD'),'score',t.score,'total',t.total,'value',case when t.total>0 then round(t.score::numeric*100/t.total) else 0 end) order by t.created_at)
        from (select * from quiz_attempts where user_id=p.id order by created_at desc limit 7) t),'[]'::jsonb),
      'alerts',coalesce((select jsonb_agg(jsonb_build_object('title',n.body,'at',n.created_at,'kind','notice') order by n.created_at desc)
        from (select * from notifications where user_id=p.id order by created_at desc limit 4) n),'[]'::jsonb)
    ) c
    from profiles p
    where p.guardian_phone = my_phone and p.role not in ('admin','parent')
  ) x;
  return jsonb_build_object('children',kids);
end $function$;
