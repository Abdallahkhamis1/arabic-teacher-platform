alter table profiles add column if not exists avatar_path text;
insert into storage.buckets(id,name,public) values('avatars','avatars',true) on conflict do nothing;
drop policy if exists av_w on storage.objects;
create policy av_w on storage.objects for insert to authenticated with check(bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists av_u on storage.objects;
create policy av_u on storage.objects for update to authenticated using(bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists av_d on storage.objects;
create policy av_d on storage.objects for delete to authenticated using(bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text);
