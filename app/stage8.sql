alter table profiles add column if not exists guardian_phone text;
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin insert into profiles(id,full_name,grade,email,username,phone,governorate,guardian_phone)
values(new.id, coalesce(new.raw_user_meta_data->>'full_name',''), nullif(new.raw_user_meta_data->>'grade','')::int, new.email,
 nullif(new.raw_user_meta_data->>'username',''), nullif(new.raw_user_meta_data->>'phone',''),
 nullif(new.raw_user_meta_data->>'governorate',''), nullif(new.raw_user_meta_data->>'guardian_phone',''));
return new; end $function$;
