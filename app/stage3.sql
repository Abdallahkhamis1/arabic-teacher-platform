-- stage 3: username/phone identity, governorate, grade-enforced visibility
alter table profiles add column if not exists username text;
alter table profiles add column if not exists phone text;
alter table profiles add column if not exists governorate text;
create unique index if not exists profiles_username_key on profiles (lower(username)) where username is not null;
create unique index if not exists profiles_phone_key on profiles (phone) where phone is not null;

create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into profiles(id,full_name,grade,email,username,phone,governorate)
  values(new.id,
    coalesce(new.raw_user_meta_data->>'full_name',''),
    nullif(new.raw_user_meta_data->>'grade','')::int,
    new.email,
    nullif(new.raw_user_meta_data->>'username',''),
    nullif(new.raw_user_meta_data->>'phone',''),
    nullif(new.raw_user_meta_data->>'governorate',''));
  return new;
end $$;

create or replace function login_email(p_ident text) returns text language sql security definer set search_path=public,auth as $$
  select u.email from profiles p join auth.users u on u.id=p.id
  where lower(p.username)=lower(trim(p_ident)) or p.phone=trim(p_ident)
  limit 1;
$$;
grant execute on function login_email(text) to anon, authenticated;

create or replace function my_grade() returns int language sql stable security definer set search_path=public as $$
  select grade from profiles where id=auth.uid();
$$;
grant execute on function my_grade() to authenticated;

create or replace function can_see_unit(p_unit uuid) returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from units u where u.id=p_unit and (is_admin() or u.grade=(select grade from profiles where id=auth.uid())));
$$;
grant execute on function can_see_unit(uuid) to authenticated;

drop policy if exists u_sel on units;
create policy u_sel on units for select using(not_blocked() and (is_admin() or grade=(select grade from profiles where id=auth.uid())));
drop policy if exists l_sel on lessons;
create policy l_sel on lessons for select using(not_blocked() and can_see_unit(unit_id));
drop policy if exists f_sel on lesson_files;
create policy f_sel on lesson_files for select using(not_blocked() and exists(select 1 from lessons l where l.id=lesson_id and can_see_unit(l.unit_id)));
drop policy if exists z_sel on quizzes;
create policy z_sel on quizzes for select using(not_blocked() and exists(select 1 from lessons l where l.id=lesson_id and can_see_unit(l.unit_id)));
