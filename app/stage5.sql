-- email verification gate (admin exempt)
create or replace function is_verified() returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from profiles p join auth.users u on u.id=p.id
    where p.id=auth.uid() and (p.role='admin' or u.email_confirmed_at is not null));
$$;
grant execute on function is_verified() to authenticated;

drop policy if exists u_sel on units;
create policy u_sel on units for select using(not_blocked() and is_verified() and (is_admin() or grade=(select grade from profiles where id=auth.uid())));
drop policy if exists l_sel on lessons;
create policy l_sel on lessons for select using(not_blocked() and is_verified() and can_see_unit(unit_id));
drop policy if exists f_sel on lesson_files;
create policy f_sel on lesson_files for select using(not_blocked() and is_verified() and exists(select 1 from lessons l where l.id=lesson_id and can_see_unit(l.unit_id)));
drop policy if exists z_sel on quizzes;
create policy z_sel on quizzes for select using(not_blocked() and is_verified() and exists(select 1 from lessons l where l.id=lesson_id and can_see_unit(l.unit_id)));
drop policy if exists qq_all on quiz_questions;
create policy qq_all on quiz_questions for all using(is_admin()) with check(is_admin());
drop policy if exists qq_sel on quiz_questions;
create policy qq_sel on quiz_questions for select using(not_blocked() and is_verified());
create or replace view quiz_questions_public with(security_invoker=false) as
select id,quiz_id,q,options,pos from quiz_questions where not_blocked() and is_verified();
create or replace view qa_public with(security_invoker=false) as
select q.id,q.lesson_id,q.body,q.created_at,
 (select string_agg(w,' ') from (select w from unnest(string_to_array(trim(p.full_name),' ')) with ordinality t(w,i) where w<>'' order by i limit 2) s) as asker,
 (select a.body from qa_answers a where a.question_id=q.id order by a.created_at limit 1) as answer,
 (select a.created_at from qa_answers a where a.question_id=q.id order by a.created_at limit 1) as answered_at
from qa_questions q join profiles p on p.id=q.user_id where q.status='answered' and not_blocked() and is_verified();
select 'ok';
