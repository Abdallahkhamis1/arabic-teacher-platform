create or replace function admin_set_password(p_user uuid,p_pw text) returns void language plpgsql security definer set search_path=public,extensions,auth as $$
begin if not is_admin() then raise exception 'not allowed'; end if; if length(p_pw)<8 then raise exception 'short'; end if;
update auth.users set encrypted_password=crypt(p_pw,gen_salt('bf')),updated_at=now() where id=p_user; end $$;
revoke execute on function admin_set_password(uuid,text) from public,anon; grant execute on function admin_set_password(uuid,text) to authenticated;
select 'ok';
