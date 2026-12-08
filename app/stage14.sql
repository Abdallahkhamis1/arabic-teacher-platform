-- stage 14: بوابة ولي الأمر + تفعيل الحسابات + إحصاءات الصفحة الرئيسية
-- كل التغييرات إضافية وآمنة: لا حذف ولا تعديل لبيانات موجودة.

-- 1) دور «ولي أمر» يُسجَّل من بيانات التسجيل، مع بقاء الدور الافتراضي طالبًا
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  insert into profiles(id,full_name,grade,email,username,phone,governorate,guardian_phone,role)
  values(new.id, coalesce(new.raw_user_meta_data->>'full_name',''),
    nullif(new.raw_user_meta_data->>'grade','')::int, new.email,
    nullif(new.raw_user_meta_data->>'username',''), nullif(new.raw_user_meta_data->>'phone',''),
    nullif(new.raw_user_meta_data->>'governorate',''), nullif(new.raw_user_meta_data->>'guardian_phone',''),
    case when new.raw_user_meta_data->>'role'='parent' then 'parent' else 'student' end);
  return new;
end $function$;

-- 2) المدرس يفعّل حساب طالب من لوحته
create or replace function public.admin_activate(p_user uuid) returns void
language plpgsql security definer set search_path=public,auth as $$
begin
  if not is_admin() then raise exception 'not allowed'; end if;
  update auth.users set email_confirmed_at=coalesce(email_confirmed_at,now()), updated_at=now() where id=p_user;
end $$;
revoke execute on function public.admin_activate(uuid) from public,anon;
grant execute on function public.admin_activate(uuid) to authenticated;

-- 3) ملخص ولي الأمر: أبناءه المسجَّلون بنفس رقم موبايل ولي الأمر (قراءة فقط)
create or replace function public.parent_overview() returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare my_phone text; kids jsonb;
begin
  select phone into my_phone from profiles where id=auth.uid();
  if my_phone is null or length(trim(my_phone))=0 then return jsonb_build_object('children','[]'::jsonb); end if;
  select coalesce(jsonb_agg(c order by c->>'name'),'[]'::jsonb) into kids from (
    select jsonb_build_object(
      'id',p.id,'name',coalesce(nullif(p.full_name,''),'طالب'),'grade',p.grade,
      'lessons_total',(select count(*) from lessons l join units u on u.id=l.unit_id where u.grade=p.grade),
      'lessons_done',(select count(*) from lesson_done d where d.user_id=p.id),
      'attempts_total',(select count(*) from quiz_attempts a where a.user_id=p.id),
      'avg_pct',coalesce((select round(avg(case when a.total>0 then a.score::numeric*100/a.total else null end)) from quiz_attempts a where a.user_id=p.id),0),
      'results',coalesce((select jsonb_agg(jsonb_build_object('title',coalesce(z.title,'اختبار'),'score',a.score,'total',a.total,
          'pct',case when a.total>0 then round(a.score::numeric*100/a.total) else 0 end,'at',a.created_at) order by a.created_at desc)
        from (select * from quiz_attempts where user_id=p.id order by created_at desc limit 6) a
        left join quizzes z on z.id=a.quiz_id),'[]'::jsonb),
      'upcoming',coalesce((select jsonb_agg(jsonb_build_object('title',coalesce(z.title,'اختبار'),'lesson',coalesce(l.title,'حصة')) order by l.pos)
        from quizzes z join lessons l on l.id=z.lesson_id join units u on u.id=l.unit_id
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
end $$;
revoke execute on function public.parent_overview() from public,anon;
grant execute on function public.parent_overview() to authenticated;

-- 4) إحصاءات عامة للصفحة الرئيسية (أرقام حقيقية، بلا أي بيانات شخصية)
create or replace function public.public_stats() returns jsonb language sql stable security definer set search_path=public as $$
  select jsonb_build_object(
    'students',(select count(*) from profiles where role not in ('admin','parent')),
    'lessons',(select count(*) from lessons),
    'units',(select count(*) from units),
    'quizzes',(select count(*) from quizzes));
$$;
grant execute on function public.public_stats() to anon,authenticated;

select 'ok';
