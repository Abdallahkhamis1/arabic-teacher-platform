-- المرحلة 16: إغلاق المحتوى أمام غير المسجلين (إضافي، بدون حذف أي جدول أو عمود أو سياسة قائمة)
-- 1) ملفات الحصص: من عام إلى خاص، والقراءة لمن يحق له رؤية الحصة فقط
update storage.buckets set public=false where id='lesson-files';
drop policy if exists sf_r on storage.objects;
create policy sf_r on storage.objects for select to authenticated using(
  bucket_id='lesson-files' and (public.is_admin() or (public.not_blocked() and public.is_verified() and exists(
    select 1 from public.lesson_files f join public.lessons l on l.id=f.lesson_id
    where f.path=storage.objects.name and public.can_see_unit(l.unit_id)))));
-- 2) سحب صلاحية التنفيذ من الزائر (anon) عن الدوال التي ترجع محتوى أو تنفذ عملًا للمسجلين
revoke execute on function public.public_first_lesson(integer) from public, anon, authenticated;
revoke execute on function public.unit_path(uuid) from public, anon;
revoke execute on function public.lesson_gate(uuid) from public, anon;
revoke execute on function public.my_resume() from public, anon;
revoke execute on function public.has_passed_quiz(uuid) from public, anon;
revoke execute on function public.admin_path_tree() from public, anon;
grant execute on function public.unit_path(uuid), public.lesson_gate(uuid), public.my_resume(), public.has_passed_quiz(uuid), public.admin_path_tree() to authenticated, service_role;
-- 3) قاعدة معرفة المساعد للزوار (بدون تسجيل): دالة محمية بالسر نفسه الذي تستخدمه fn_ask وغيرها، وترجع معلومات المنصة العامة فقط
create or replace function public.fn_kb(p_secret text) returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
begin
  if not fn_ok(p_secret) then raise exception 'no'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',id,'title',title,'keywords',keywords,'answer',answer) order by created_at) from bot_kb),'[]'::jsonb);
end $function$;
revoke execute on function public.admin_set_prereq(uuid,uuid,uuid), public.admin_clear_prereq(uuid) from public, anon;
grant execute on function public.admin_set_prereq(uuid,uuid,uuid), public.admin_clear_prereq(uuid) to authenticated, service_role;
revoke execute on function public.submit_attempt(uuid,jsonb), public.submit_attempt(uuid,jsonb,timestamptz) from public, anon;
grant execute on function public.submit_attempt(uuid,jsonb), public.submit_attempt(uuid,jsonb,timestamptz) to authenticated, service_role;
