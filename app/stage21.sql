-- سجل رسائل النشر الجماعي من لوحة المعلم
create table if not exists public.tg_broadcast(
  id uuid primary key default gen_random_uuid(),
  text text not null,
  target_type text not null default 'all',
  target_id uuid,
  recipients int not null default 0,
  sent int not null default 0,
  failed int not null default 0,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
alter table public.tg_broadcast enable row level security;
drop policy if exists bc_admin on public.tg_broadcast;
create policy bc_admin on public.tg_broadcast for all to authenticated using (is_admin()) with check (is_admin());
grant select,insert,update on public.tg_broadcast to authenticated, service_role;
select 'ok' as result;
