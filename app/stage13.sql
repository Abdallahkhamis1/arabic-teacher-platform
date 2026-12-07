-- stage 13: file sizes so storage use can be shown to the teacher
alter table lesson_files add column if not exists size_bytes bigint not null default 0;
select 'ok';
