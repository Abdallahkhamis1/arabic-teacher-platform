-- stage31: تشديد حدود الرفع على مستوى التخزين (دفاع على السيرفر مش في الواجهة بس)
-- ملفات الحصص: PDF فقط، ٥٠ ميجابايت للملف.
-- صور الحساب: صور فقط، ٣ ميجابايت.
-- ملاحظة: الحدود تخص الرفع الجديد، والملفات الموجودة مش بتتأثر.

update storage.buckets
   set file_size_limit = 52428800,
       allowed_mime_types = array['application/pdf']
 where id = 'lesson-files';

update storage.buckets
   set file_size_limit = 3145728,
       allowed_mime_types = array['image/jpeg','image/png','image/webp']
 where id = 'avatars';
