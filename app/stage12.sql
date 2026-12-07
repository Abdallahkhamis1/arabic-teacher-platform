-- stage 12: exam mode - explanation per question and richer correction detail
alter table quiz_questions add column if not exists explain text;

create or replace function submit_attempt(p_quiz uuid,p_answers jsonb,p_started timestamptz default null)
returns jsonb language plpgsql security definer set search_path=public as $$
declare r record; s int:=0; t int:=0; det jsonb:='[]'::jsonb; a int; z quizzes; lim int; el int;
begin
 if not not_blocked() then raise exception 'blocked'; end if;
 select * into z from quizzes where id=p_quiz;
 if z.id is null then raise exception 'no quiz'; end if;
 if z.require_watch and not exists(select 1 from lesson_views where user_id=auth.uid() and lesson_id=z.lesson_id) then
   raise exception 'watch first';
 end if;
 lim:=coalesce(z.time_limit_minutes,10)*60;
 if p_started is not null then
   el:=greatest(0,extract(epoch from (now()-p_started))::int);
   if el>lim+60 then raise exception 'timeout'; end if;
 else el:=null; end if;
 for r in select * from quiz_questions where quiz_id=p_quiz order by pos,id loop
  t:=t+1; a:=nullif(p_answers->>r.id::text,'')::int;
  if a=r.correct_index then s:=s+1; end if;
  det:=det||jsonb_build_object('id',r.id,'q',r.q,'options',r.options,'correct',r.correct_index,'chosen',a,'ok',a=r.correct_index,'explain',coalesce(r.explain,''));
 end loop;
 insert into quiz_attempts(quiz_id,user_id,score,total,duration_seconds) values(p_quiz,auth.uid(),s,t,el);
 return jsonb_build_object('score',s,'total',t,'detail',det,'duration',el);
end $$;
revoke execute on function submit_attempt(uuid,jsonb,timestamptz) from public;
grant execute on function submit_attempt(uuid,jsonb,timestamptz) to authenticated;

select 'ok';
