-- bot overhaul: thread, clustering, seeds
create table if not exists bot_msgs(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users on delete cascade,role text not null check(role in('user','bot','teacher')),body text not null,created_at timestamptz default now());
alter table bot_msgs enable row level security;
drop policy if exists bm_sel on bot_msgs; create policy bm_sel on bot_msgs for select using(user_id=auth.uid() or is_admin());
drop policy if exists bm_ins on bot_msgs; create policy bm_ins on bot_msgs for insert with check(user_id=auth.uid());
create index if not exists bot_msgs_user on bot_msgs(user_id,created_at);

alter table bot_unanswered add column if not exists qkey text;
alter table bot_unanswered add column if not exists hits int not null default 1;
alter table bot_unanswered add column if not exists askers uuid[] not null default '{}';
alter table bot_unanswered add column if not exists last_at timestamptz default now();
alter table bot_unanswered add column if not exists status text not null default 'open';
create unique index if not exists bot_unanswered_qkey on bot_unanswered(qkey) where qkey is not null;

create or replace function fn_ask(p_secret text,p_user uuid,p_q text,p_key text) returns void language plpgsql security definer set search_path=public as $$
begin
 if not fn_ok(p_secret) then raise exception 'no'; end if;
 insert into bot_unanswered(user_id,question,qkey,askers) values(p_user,p_q,p_key,array[p_user])
 on conflict (qkey) where qkey is not null do update
  set hits=bot_unanswered.hits+1,last_at=now(),
      question=case when length(excluded.question)>length(bot_unanswered.question) then excluded.question else bot_unanswered.question end,
      askers=(select array(select distinct unnest(bot_unanswered.askers||excluded.askers)))
  where bot_unanswered.status='open';
end $$;
revoke execute on function fn_ask(text,uuid,text,text) from public;
grant execute on function fn_ask(text,uuid,text,text) to anon,authenticated;

create or replace function fn_answer_unanswered(p_id uuid,p_answer text,p_keywords text) returns uuid language plpgsql security definer set search_path=public as $$
declare r bot_unanswered; k uuid; u uuid;
begin
 if not is_admin() then raise exception 'admin only'; end if;
 select * into r from bot_unanswered where id=p_id;
 if r.id is null then raise exception 'not found'; end if;
 insert into bot_kb(title,keywords,answer) values(r.question,coalesce(p_keywords,''),p_answer) returning id into k;
 update bot_unanswered set status='answered',answer=p_answer where id=p_id;
 foreach u in array coalesce(r.askers,array[]::uuid[]) loop
  insert into notifications(user_id,body,link) values(u,'أجاب المدرس عن سؤالك في مساعد المنصة','dashboard.html');
  insert into bot_msgs(user_id,role,body) values(u,'teacher',p_answer);
 end loop;
 return k;
end $$;
revoke execute on function fn_answer_unanswered(uuid,text,text) from public,anon;
grant execute on function fn_answer_unanswered(uuid,text,text) to authenticated;

insert into bot_kb(title,keywords,answer) values
('من هو المدرس','المدرس المستر الاستاذ عبدالله خميس صاحب المنصة مين المدرس مين الاستاذ مين خميس','الأستاذ عبدالله خميس مدرّس اللغة العربية للمرحلة الإعدادية، وهو صاحب هذه المنصة ومَن يضع محتواها.'),
('المساعد','انت مين مين انت المساعد ايه ده ماذا تفعل كيف تساعدني ما دورك بتعمل ايه','أنا مساعد المنصة. أجيب عن الأسئلة المتعلقة بالمنصة: الحصص والملفات والاختبارات والتسجيل والتواصل مع المدرس. وإذا لم أعرف الإجابة، أسجّل سؤالك ليعرضه المدرس ويجيب عنه.'),
('مجانية المنصة','بكام السعر الثمن فلوس مجانا مجانية تكلفة اشتراك دفع مبلغ مصاريف','المنصة مجانية بالكامل، ولا يوجد اشتراك مدفوع ولا رسوم.'),
('الصفوف الدراسية','الصفوف المرحلة الاعدادية اولي اولي ثانية ثاني ثالثة ثالث اعدادي صف','المنصة تخدم المرحلة الإعدادية بصفوفها الثلاثة: الأول والثاني والثالث الإعدادي، ولكل صف محتواه الخاص.'),
('محتوى المنصة','ايه اللي فيها المحتوي حصص فيديو فيديوهات ملفات مذكرات بي دي اف pdf اختبارات امتحانات اسئلة شرح','تضم المنصة حصصًا مصوّرة على يوتيوب، وملفات PDF مع كل حصة، واختبارات قصيرة بعد الحصص، وإمكانية سؤال المدرس والاطلاع على إجاباته.'),
('التواصل مع المدرس','ازاي اكلمك تواصل واتساب رقم تليفون اتصل كلم المدرس واتس اب','يمكنك التواصل مع المدرس من زر «تواصل مع المدرس» الموجود في أسفل صفحات المنصة.'),
('التسجيل في المنصة','اسجل التسجيل حساب جديد انشاء حساب ازاي اسجل دخول اول مرة','للتسجيل اضغط «إنشاء حساب» في صفحة الدخول، واكتب اسمك وبياناتك، ثم تختار صفك الدراسي، وبعدها تدخل بحسابك وتظهر لك حصص صفك.'),
('نسيت كلمة المرور','نسيت كلمة السر الباسورد المرور استعادة تغيير','إذا نسيت كلمة المرور، اطلب من المدرس إعادة تعيينها لك من لوحة الطلاب.'),
('مشاهدة الحصة','اشاهد الحصة الفيديو مش بيفتح الفيديو لا يعمل تحميل فين الحصص','افتح صفحة «الدروس»، واختر الوحدة ثم الحصة، وسيظهر فيديو الحصة وملفاتها في صفحة الحصة.'),
('الأسئلة والإجابات','اسال سؤال اسئلة الاجابة ينشر تظهر اسئلتي السؤال بتاعي','يمكنك كتابة سؤالك في صفحة الحصة، ويصل إلى المدرس أولًا، وبعد أن يجيب عنه يظهر السؤال وإجابته لباقي الطلاب، ويظهر اسمك بالاسم الأول والثاني فقط.'),
('الاختبارات','اختبار امتحان درجة درجات نتيجة تصحيح','بعد كل حصة يوجد اختبار قصير، وتظهر نتيجتك فور إنهائه.'),
('الملفات','ملف ملفات مذكرة تحميل بي دي اف ملازم','ملفات كل حصة موجودة في صفحتها، ويمكنك فتحها أو تحميلها من هناك.'),
('مواعيد نشر الحصص','امتى تنزل الحصة موعد النشر جديد اسبوع نزلت','تُنشر الحصص على المنصة حسب ما يحدده المدرس، وتجد تاريخ نشر كل حصة في صفحتها.')
on conflict do nothing;
select 'ok';
