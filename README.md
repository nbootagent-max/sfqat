# صفقات | SAFQAT

منصة عربية للشراء الجماعي للمواد الغذائية. التقنية: Next.js 15، TypeScript، Prisma 6، PostgreSQL 16.

## قواعد العمل المعتمدة
- الاستضافة على جهاز Windows محلي.
- دخول العملاء عبر الإنترنت من خلال نطاق HTTPS / نفق آمن.
- يدفع العميل عربوناً مسترداً عند المشاركة؛ النسبة الافتراضية 10% ويمكن ضبطها لكل صفقة من نموذج إنشاء الصفقة (1% إلى 50%).
- لا تُحتسب الكمية ضمن تقدم المجموعة إلا بعد مراجعة إيصال العربون واعتماده. تُحجز الكمية مؤقتاً أثناء المراجعة لمنع تجاوز المستهدف.
- عند اكتمال الكمية، يُنشأ طلب سداد بالمبلغ المتبقي بعد خصم العربون بالكامل من قيمة المنتجات، مع احتساب الضريبة حسب إعداد المنصة.
- إذا انتهت مدة الصفقة قبل اكتمال الكمية، تُلغى. العربون المعتمد أو الذي وصل إيصال دفعه ينتقل إلى قائمة الاسترداد، ويؤكد المدير إتمام التحويل قبل إغلاقه.
- نسبة الضريبة وإحداثيات الحساب البنكي إعدادات قابلة للتغيير؛ القيمة الافتراضية للضريبة 0 حتى يحددها المشغل بعد التحقق النظامي.

## وظائف هذا الإصدار
- صفحات عامة للصفقات وتفاصيلها تقرأ من PostgreSQL.
- تسجيل حساب مشتري وتسجيل الدخول والخروج، كلمات مرور مشفرة بـ bcrypt، وCookie جلسة HttpOnly.
- طلب توثيق تاجر/مورد، ومراجعة إدارية وتفعيل الدور.
- إنشاء مسودات صفقات من بوابة الأعمال، واعتماد/نشر/إيقاف من الإدارة.
- مشاركة بعربون مسترد مع حجز ذري للكمية أثناء مراجعة الإيصال، ومنع تجاوز الكمية المستهدفة أو تكرار مشاركة المستخدم.
- اعتماد العربون من الإدارة يثبت الكمية؛ وعند اكتمال المجموعة يُنشأ طلب بالمبلغ المتبقي بعد خصم العربون.
- إدارة إيصالات العربون وقائمة الاسترداد، مع تأكيد المدير بعد تنفيذ التحويل البنكي يدوياً.
- رفع إيصالات JPG/PNG/PDF حتى 5MB في مجلد خاص؛ القراءة عبر endpoint يتحقق من الملكية أو صلاحية المدير.
- مراجعة الإيصالات، الإشعارات داخل المنصة، إعدادات الضريبة والحساب البنكي، وفحص صحة قاعدة البيانات.
- Endpoint مؤمن لإلغاء الصفقات المنتهية.

## إعداد Windows لأول مرة

### المتطلبات
Windows 10/11 أو Windows Server مدعوم، Docker Desktop مع WSL 2، Node.js 20 LTS أو أحدث، Git، PowerShell.

### إعداد الأسرار
انسخ ملف البيئة:
~~~powershell
Copy-Item .env.example .env
~~~
عدّل .env وضع كلمات مرور طويلة وفريدة. أنشئ الأسرار:
~~~powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
~~~
نفّذ الأمر مرتين: قيمة إلى AUTH_SECRET وأخرى إلى CRON_SECRET. عيّن POSTGRES_PASSWORD واجعل كلمة المرور في DATABASE_URL المحلية مطابقة لها. لا ترفع .env إلى GitHub.

### تشغيل قاعدة البيانات وتهيئة المخطط
~~~powershell
docker compose up -d db
npm install
npx prisma generate
npx prisma db push
npm run db:seed
~~~
لإنشاء مدير أولي، ضع ADMIN_EMAIL وADMIN_PASSWORD (14 حرفاً على الأقل) في .env قبل npm run db:seed. يحفظ البرنامج كلمة المرور مشفرة.

### بناء وتشغيل الإنتاج
~~~powershell
docker compose up -d --build app
docker compose ps
Invoke-RestMethod http://localhost:3000/api/health
~~~
التطبيق يستمع محلياً على 127.0.0.1:3000 فقط. لا تفتح منفذ PostgreSQL أو Next.js مباشرة إلى الإنترنت.

### الوصول من الإنترنت
اربط نطاقاً تملكه بخدمة نفق أو Reverse Proxy تدعم HTTPS مثل Cloudflare Tunnel، واجعل وجهة النفق http://localhost:3000. لا تنشئ توجيه منافذ عام للمنفذ 5432. بعد إعداد النطاق غيّر NEXT_PUBLIC_APP_URL إلى عنوان HTTPS ثم أعد بناء التطبيق. فعّل مراقبة الخدمة والنسخ الاحتياطي.

### إغلاق الصفقات المنتهية آلياً
عيّن CRON_SECRET في .env ثم نفّذ:
~~~powershell
.\scripts\register-expiry-task.ps1
~~~
المهمة تستدعي endpoint محلياً كل خمس دقائق. اختبرها يدوياً:
~~~powershell
.\scripts\expire-deals.ps1
~~~

### النسخ الاحتياطي
~~~powershell
New-Item -ItemType Directory -Force .\backups
docker exec safqat-db-1 sh -c 'pg_dump -U safqat -d safqat -Fc' > .\backups\safqat-backup.dump
~~~
احفظ نسخ قاعدة البيانات ومجلد Docker volume الخاص بالإيصالات في مكان منفصل ومشفّر، واختبر الاستعادة دورياً.

## إعدادات الإدارة
من لوحة الإدارة > إعدادات المنصة:
- VAT_RATE: قيمة عشرية بين 0 و1 (مثلاً 0.15 = 15%). تحقق من النسبة النظامية قبل ضبطها.
- اسم البنك، اسم المستفيد، رقم الآيبان والحساب.
- نسبة العربون الافتراضية 10% وتُضبط لكل صفقة؛ يراجع المشغل شروط العربون والاسترداد قانونياً قبل الإطلاق.

## واجهات API الأساسية
- POST /api/auth/register, POST /api/auth/login, POST /api/auth/logout, GET /api/auth/me
- POST /api/deals/:slug/join
- POST /api/participations/:id/deposit-receipt
- GET /api/admin/deposits, PATCH /api/admin/deposits/:id/review
- GET /api/account/participations, GET/PATCH /api/account/notifications
- POST/GET /api/payments/:id/receipt
- GET/POST /api/business/applications
- GET/POST /api/admin/deals, PATCH /api/admin/deals/:id
- GET /api/admin/payments, PATCH /api/admin/payments/:id/review
- GET/PATCH /api/admin/settings
- GET /api/cron/expire-deals (Authorization: Bearer CRON_SECRET)
- GET /api/health

## ما لا يزال مطلوباً قبل إطلاق تجاري حقيقي
- لا يوجد تكامل بوابة دفع إلكترونية أو استرداد آلي؛ التحويل البنكي ومراجعة الإيصالات وتنفيذ الاسترداد يدوياً، ويؤكد المدير إتمام الاسترداد داخل النظام.
- لا يوجد إرسال بريد أو SMS أو WhatsApp؛ الإشعارات الحالية داخل المنصة فقط.
- استعادة كلمة المرور والتحقق من البريد/الجوال غير مفعّلين.
- رفع صور المنتجات/الصفقات، إدارة المخزون، الشحن والتتبع، سجل التدقيق الكامل، واختبارات التكامل والأمان تحتاج توسعة.
- صفحات الشروط والخصوصية المضافة مسودات أولية فقط وليست وثائق قانونية معتمدة. راجعها قانونياً مع سياسة الضريبة والاسترداد قبل الإطلاق.
- نفّذ اختبارات قبول وأمان على نسخة staging، واختبر النسخ الاحتياطي والاستعادة. نجاح CI لا يغني عن اختبار بيئة الإنتاج.

## أوامر التطوير
~~~powershell
npm run dev
npm run typecheck
npm run build
npx prisma studio
~~~
