-- stage28: تشديد أمني بسيط
-- 1) دالة التنظيف parent_otp_cleanup كانت SECURITY DEFINER بدون search_path ثابت
--    (خطر اختطاف search_path). نثبته على public و pg_temp.
-- لا تغيير في أي بيانات أو صلاحيات مستخدمين.

alter function public.parent_otp_cleanup() set search_path = public, pg_temp;
