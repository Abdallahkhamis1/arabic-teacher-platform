-- stage 10: first lesson of each grade is readable without an account
create or replace function public.public_first_lesson(p_grade int) returns jsonb language sql stable security definer set search_path=public as $$
  with u as (
    select id,title from units where grade=p_grade order by pos,created_at limit 1
  ), l as (
    select ls.id,ls.title,ls.description,ls.youtube_id,ls.pos from lessons ls join u on ls.unit_id=u.id order by ls.pos,ls.created_at limit 1
  )
  select jsonb_build_object(
    'unit',(select title from u),
    'lesson',(select jsonb_build_object('id',id,'title',title,'description',description,'youtube_id',youtube_id) from l),
    'files',coalesce((select jsonb_agg(jsonb_build_object('name',f.name,'path',f.path) order by f.created_at) from lesson_files f join l on f.lesson_id=l.id),'[]'::jsonb),
    'has_quiz',exists(select 1 from quizzes z join l on z.lesson_id=l.id)
  );
$$;
grant execute on function public.public_first_lesson(int) to anon, authenticated;

select 'ok';
