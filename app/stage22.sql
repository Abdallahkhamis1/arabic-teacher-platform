-- امتحان واحد فقط لكل طالب: حذف المحاولة الزائدة للحساب التجريبي ثم قيد فريد + مشغّل يمنع أي إدراج ثانٍ
delete from quiz_attempts a using quiz_attempts b
 where a.user_id=b.user_id and a.quiz_id=b.quiz_id
   and a.created_at<b.created_at
   and a.user_id='fded15f5-f8e3-4cd5-8f01-ec587aa5ab02'::uuid;
create unique index if not exists quiz_attempts_once on public.quiz_attempts(user_id,quiz_id);
create or replace function public.quiz_once() returns trigger language plpgsql set search_path=public as $$
begin
  if exists(select 1 from public.quiz_attempts where quiz_id=new.quiz_id and user_id=new.user_id) then
    raise exception 'already_submitted';
  end if;
  return new;
end $$;
drop trigger if exists quiz_once_t on public.quiz_attempts;
create trigger quiz_once_t before insert on public.quiz_attempts for each row execute function public.quiz_once();

-- تسجيل نتيجة كل سؤال داخليًا (لا يُعرض تفصيله لولي الأمر)
create table if not exists public.quiz_answers(
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.quiz_attempts(id) on delete cascade,
  question_id uuid not null,
  chosen int,
  correct boolean not null default false,
  points int not null default 0,
  unique(attempt_id,question_id)
);
alter table public.quiz_answers enable row level security;
drop policy if exists qa_admin on public.quiz_answers;
create policy qa_admin on public.quiz_answers for all to authenticated using (is_admin()) with check (is_admin());
drop policy if exists qa_own on public.quiz_answers;
create policy qa_own on public.quiz_answers for select to authenticated using (
  exists(select 1 from public.quiz_attempts a where a.id=quiz_answers.attempt_id and a.user_id=auth.uid()));
grant select,insert,update,delete on public.quiz_answers to authenticated, service_role;
select 'ok' as result;
