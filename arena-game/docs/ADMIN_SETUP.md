# ARKAZIN Admin access

The private Admin Dashboard is authorized on the server by the verified Google account email in `ADMIN_EMAIL`.

Default administrator: `yokotsko@gmail.com`

You can list several admins by separating emails with commas: `ADMIN_EMAIL=me@gmail.com,friend@gmail.com`.

To change it later, set `ADMIN_EMAIL` in the server environment and restart the game server. Do not put admin credentials or secrets in frontend files.

After signing in with the authorized Google account, an **Admin** navigation item appears. The first available tool lets the administrator select and save characters in the Standard pool. Featured banner scheduling, Elemental banner selection, wishlists, and publishing controls are planned for the next implementation stage.


## لوحة الأدمن الجديدة (3 تبويبات)

**1) الشخصيات** — لكل شخصية 3 مفاتيح + اختيار الظهور:
- **ظاهرة / مخفية / تظهر في موعد**: الشخصية المخفية اللاعبين مش بيشوفوها خالص (لا في البانرات ولا الشوب ولا الكولكشن ولا الدرافت)، وتقدر تجهزها من دلوقتي.
- **البانر العادي**: داخلة في الـ Standard أو لا.
- **الشوب**: ظاهرة في Shard Shop أو لا.
- **خصم**: عليها خصم في الشوب (النسبة والموعد من صندوق "الخصم في الشوب" فوق).
- فيه "تعديل مجموعة" للتطبيق على كل المعروض مرة واحدة، وكل التعديلات ما تتنفذش غير لما تدوس **حفظ التعديلات**.

**2) البانرات** — "بانر جديد": اختار النوع (مميز 4–7 أيام / عنصري يوم)، الاسم، **ميعاد النزول**، الشخصيات (أو "كمّل عشوائي")، وانشره أو سيبه مسودة. البانر المجدول مخفي عن اللاعبين لحد ميعاده وينزل لوحده. أي شخصية مخفية جوه البانر بتظهر تلقائي مع بدايته.
تقدر تعدّل / توقف / تنسخ / تحذف أي بانر.

**3) متقدم** — نسب السحب والـ pity، الأهداف، وسجل التغييرات.

> الأوقات كلها بتوقيت جهازك. السيرفر بيطبق نفس القواعد (لازم تركيبة البانر المميز 2 SSR + 6 SR + 4 R، والعنصري 3 SSR + 5 SR + 4 R من البانر العادي ونفس العنصر).
