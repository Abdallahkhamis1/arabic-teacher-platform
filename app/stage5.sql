-- بوابة ولي الأمر: رموز تحقق قصيرة العمر (OTP) لفتح بوابة المتابعة برقم ولي الأمر.
-- الجدول للقراءة والكتابة من السيرفر بمفتاح الخدمة فقط، ولا يوجد وصول مباشر للواجهة.

create table if not exists parent_otp(
  id uuid primary key default gen_random_uuid(),
  phone text not null,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts int not null default 0,
  used boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists parent_otp_phone_idx on parent_otp(phone, created_at desc);

alter table parent_otp enable row level security;
revoke all on parent_otp from public, anon, authenticated;

-- تنظيف الرموز القديمة (أقدم من يوم) عند كل طلب جديد
create or replace function parent_otp_cleanup() returns void
language sql security definer as $$
  delete from parent_otp where created_at < now() - interval '1 day';
$$;
revoke execute on function parent_otp_cleanup() from public, anon, authenticated;

comment on table parent_otp is 'رموز تحقق بوابة ولي الأمر — تُكتب وتُقرأ من /api/parent-otp بمفتاح الخدمة فقط';
