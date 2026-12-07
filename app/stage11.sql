-- stage 11: lesson completion and progress
create table if not exists lesson_done(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  lesson_id uuid not null references lessons on delete cascade,
  created_at timestamptz default now(),
  unique(user_id,lesson_id)
);
alter table lesson_done enable row level security;
drop policy if exists ld_sel on lesson_done;
create policy ld_sel on lesson_done for select using(user_id=auth.uid() or is_admin());
drop policy if exists ld_ins on lesson_done;
create policy ld_ins on lesson_done for insert with check(user_id=auth.uid() and not_blocked());
drop policy if exists ld_del on lesson_done;
create policy ld_del on lesson_done for delete using(user_id=auth.uid() or is_admin());
create index if not exists lesson_done_user on lesson_done(user_id);

-- last lesson the student opened, for «كمّل من حيث وقفت»
create or replace function public.my_resume() returns jsonb language sql stable security definer set search_path=public as $$
  select jsonb_build_object('lesson_id',v.lesson_id,'unit_id',l.unit_id,'title',l.title,'unit',(select title from units u where u.id=l.unit_id),'at',v.created_at)
  from lesson_views v join lessons l on l.id=v.lesson_id
  where v.user_id=auth.uid()
  order by v.created_at desc limit 1;
$$;
grant execute on function public.my_resume() to authenticated;

select 'ok';
