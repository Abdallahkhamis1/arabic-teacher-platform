-- stage29: تسجيل الطلاب الذاتي مع انتظار تفعيل المدرس
-- 1) عمود pending على profiles (افتراضيًا false لكل الحسابات الحالية — لا يتغير أي سلوك قائم).
-- 2) not_blocked() هي البوابة اللي كل سياسات المحتوى بتستخدمها: بقت ترفض كمان
--    أي حساب لسه قيد المراجعة، فالطالب الجديد يقدر يدخل ويشوف صفحة «قيد المراجعة»
--    بس مايشوفش أي حصة أو اختبار أو محتوى من السيرفر نفسه.

alter table public.profiles add column if not exists pending boolean not null default false;

create or replace function public.not_blocked() returns boolean
 language sql stable security definer set search_path to 'public'
as $function$
  select exists(
    select 1 from profiles
     where id = auth.uid()
       and not blocked
       and not coalesce(pending, false)
  ) and public.session_valid();
$function$;
