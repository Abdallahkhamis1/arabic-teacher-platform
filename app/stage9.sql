-- stage 9: username login for students without an email
-- Student accounts use an internal address (<phone>@students.local) that never receives mail.
-- It is confirmed at creation, because there is no real inbox to confirm.
create or replace function public.confirm_internal_student() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.email is not null and lower(new.email) like '%@students.local' and new.email_confirmed_at is null then
    new.email_confirmed_at := now();
  end if;
  return new;
end $$;

drop trigger if exists confirm_internal_student on auth.users;
create trigger confirm_internal_student before insert on auth.users for each row execute function public.confirm_internal_student();

-- lets the signup form check a username without exposing any profile data
create or replace function public.username_available(p_username text) returns boolean language sql stable security definer set search_path=public as $$
  select not exists(select 1 from profiles where lower(username)=lower(trim(p_username)));
$$;
grant execute on function public.username_available(text) to anon, authenticated;

select 'ok';
