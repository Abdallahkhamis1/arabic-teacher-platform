create table profiles(id uuid primary key references auth.users on delete cascade,full_name text not null default '',grade int check(grade in(1,2,3)),role text not null default 'student',blocked boolean not null default false,created_at timestamptz default now());
create table units(id uuid primary key default gen_random_uuid(),grade int not null check(grade in(1,2,3)),title text not null,pos int default 0,created_at timestamptz default now());
create table lessons(id uuid primary key default gen_random_uuid(),unit_id uuid not null references units on delete cascade,title text not null,youtube_id text,description text,pos int default 0,created_at timestamptz default now());
create table lesson_files(id uuid primary key default gen_random_uuid(),lesson_id uuid not null references lessons on delete cascade,name text not null,path text not null,created_at timestamptz default now());
create table quizzes(id uuid primary key default gen_random_uuid(),lesson_id uuid not null references lessons on delete cascade,title text not null default 'اختبار');
create table quiz_questions(id uuid primary key default gen_random_uuid(),quiz_id uuid not null references quizzes on delete cascade,q text not null,options jsonb not null,correct_index int not null,pos int default 0);
create table quiz_attempts(id uuid primary key default gen_random_uuid(),quiz_id uuid not null references quizzes on delete cascade,user_id uuid not null references auth.users on delete cascade,score int,total int,created_at timestamptz default now());
create table qa_questions(id uuid primary key default gen_random_uuid(),lesson_id uuid not null references lessons on delete cascade,user_id uuid not null references auth.users on delete cascade,body text not null,status text not null default 'pending',created_at timestamptz default now());
create table qa_answers(id uuid primary key default gen_random_uuid(),question_id uuid not null references qa_questions on delete cascade,body text not null,created_at timestamptz default now());
create table notifications(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users on delete cascade,body text not null,link text,read boolean default false,created_at timestamptz default now());

create function is_admin() returns boolean language sql stable security definer set search_path=public as $$select exists(select 1 from profiles where id=auth.uid() and role='admin')$$;
create function not_blocked() returns boolean language sql stable security definer set search_path=public as $$select exists(select 1 from profiles where id=auth.uid() and not blocked)$$;

create function handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into profiles(id,full_name,grade) values(new.id,coalesce(new.raw_user_meta_data->>'full_name',''),nullif(new.raw_user_meta_data->>'grade','')::int); return new; end $$;
create trigger on_auth_user after insert on auth.users for each row execute function handle_new_user();

create function guard_profile() returns trigger language plpgsql security definer set search_path=public as $$
begin if auth.uid() is not null and not is_admin() then new.role:=old.role; new.blocked:=old.blocked; end if; return new; end $$;
create trigger guard before update on profiles for each row execute function guard_profile();

create function notify_answer() returns trigger language plpgsql security definer set search_path=public as $$
declare q qa_questions; begin select * into q from qa_questions where id=new.question_id;
insert into notifications(user_id,body,link) values(q.user_id,'رد المدرس على سؤالك','lesson.html?id='||q.lesson_id); return new; end $$;
create trigger on_answer after insert on qa_answers for each row execute function notify_answer();

create view qa_public with(security_invoker=false) as
select q.id,q.lesson_id,q.body,q.created_at,
 (select string_agg(w,' ') from (select w from unnest(string_to_array(trim(p.full_name),' ')) with ordinality t(w,i) where w<>'' order by i limit 2) s) as asker,
 (select a.body from qa_answers a where a.question_id=q.id order by a.created_at limit 1) as answer,
 (select a.created_at from qa_answers a where a.question_id=q.id order by a.created_at limit 1) as answered_at
from qa_questions q join profiles p on p.id=q.user_id where q.status='answered' and not_blocked();
create view quiz_questions_public with(security_invoker=false) as
select id,quiz_id,q,options,pos from quiz_questions where not_blocked();

create function submit_attempt(p_quiz uuid,p_answers jsonb) returns jsonb language plpgsql security definer set search_path=public as $$
declare r record; s int:=0; t int:=0; det jsonb:='[]'::jsonb; a int;
begin if not not_blocked() then raise exception 'blocked'; end if;
for r in select * from quiz_questions where quiz_id=p_quiz order by pos,id loop
 t:=t+1; a:=nullif(p_answers->>r.id::text,'')::int;
 if a=r.correct_index then s:=s+1; end if;
 det:=det||jsonb_build_object('id',r.id,'correct',r.correct_index,'ok',a=r.correct_index);
end loop;
insert into quiz_attempts(quiz_id,user_id,score,total) values(p_quiz,auth.uid(),s,t);
return jsonb_build_object('score',s,'total',t,'detail',det); end $$;

alter table profiles enable row level security;alter table units enable row level security;alter table lessons enable row level security;alter table lesson_files enable row level security;alter table quizzes enable row level security;alter table quiz_questions enable row level security;alter table quiz_attempts enable row level security;alter table qa_questions enable row level security;alter table qa_answers enable row level security;alter table notifications enable row level security;

create policy p_sel on profiles for select using(id=auth.uid() or is_admin());
create policy p_upd on profiles for update using(id=auth.uid() or is_admin());
create policy u_sel on units for select using(not_blocked());
create policy u_all on units for all using(is_admin()) with check(is_admin());
create policy l_sel on lessons for select using(not_blocked());
create policy l_all on lessons for all using(is_admin()) with check(is_admin());
create policy f_sel on lesson_files for select using(not_blocked());
create policy f_all on lesson_files for all using(is_admin()) with check(is_admin());
create policy z_sel on quizzes for select using(not_blocked());
create policy z_all on quizzes for all using(is_admin()) with check(is_admin());
create policy qq_all on quiz_questions for all using(is_admin()) with check(is_admin());
create policy at_sel on quiz_attempts for select using(user_id=auth.uid() or is_admin());
create policy qa_sel on qa_questions for select using(user_id=auth.uid() or is_admin());
create policy qa_ins on qa_questions for insert with check(user_id=auth.uid() and status='pending' and not_blocked());
create policy qa_upd on qa_questions for update using(is_admin());
create policy qa_del on qa_questions for delete using(is_admin());
create policy an_sel on qa_answers for select using(is_admin() or exists(select 1 from qa_questions q where q.id=question_id and q.user_id=auth.uid()));
create policy an_all on qa_answers for all using(is_admin()) with check(is_admin());
create policy n_sel on notifications for select using(user_id=auth.uid());
create policy n_upd on notifications for update using(user_id=auth.uid());

grant select on qa_public,quiz_questions_public to authenticated;
revoke all on qa_public,quiz_questions_public from anon;
revoke execute on function submit_attempt(uuid,jsonb) from anon,public; grant execute on function submit_attempt(uuid,jsonb) to authenticated;

insert into storage.buckets(id,name,public) values('lesson-files','lesson-files',true) on conflict do nothing;
create policy sf_w on storage.objects for insert with check(bucket_id='lesson-files' and public.is_admin());
create policy sf_d on storage.objects for delete using(bucket_id='lesson-files' and public.is_admin());
