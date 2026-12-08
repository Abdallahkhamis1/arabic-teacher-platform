-- stage27: قراءة آمنة لأسئلة الاختبار + منع التلاعب ببيانات التقدم
-- 1) الطالب لا يقرأ الإجابات النموذجية من الجدول مباشرة (التصحيح على السيرفر فقط).
--    قراءة الطالب تمر عبر العرض quiz_questions_public الذي لا يحتوي correct_index.
drop policy if exists qq_sel on public.quiz_questions;
create policy qq_sel on public.quiz_questions for select to authenticated using (is_admin());

-- 2) العرض للقراءة فقط
revoke insert, update, delete, truncate on public.quiz_questions_public from anon, authenticated;
grant select on public.quiz_questions_public to authenticated;

-- 3) سياسات الإدراج تُثبّت صاحب السجل (WITH CHECK) — لا كتابة باسم مستخدم آخر
drop policy if exists ld_ins on public.lesson_done;
create policy ld_ins on public.lesson_done for insert to authenticated
  with check ((user_id = auth.uid()) and not_blocked());

drop policy if exists lv_ins on public.lesson_views;
create policy lv_ins on public.lesson_views for insert to authenticated
  with check ((user_id = auth.uid()) and not_blocked());

drop policy if exists qa_ins on public.qa_questions;
create policy qa_ins on public.qa_questions for insert to authenticated
  with check ((user_id = auth.uid()) and (status = 'pending'::text) and not_blocked());

drop policy if exists bm_ins on public.bot_msgs;
create policy bm_ins on public.bot_msgs for insert to authenticated
  with check (user_id = auth.uid());
