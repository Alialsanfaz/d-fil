# D-FIL Landing Page

صفحة هبوط ثابتة بالعربية. لا تحتاج إلى خادم خاص أو قاعدة بيانات.

- للمعاينة: افتح `index.html` بالضغط المزدوج.
- للنشر: `npm run build` يجمع ملفات الموقع فقط في مجلد `dist/`، وهو ما يُرفع إلى أي استضافة ثابتة.
- بيانات التواصل في `site-config.js`، وأي حقل فارغ لا يظهر.
- النصوص في `index.html`، والتنسيق في `assets/app.css`.

## النشر على Cloudflare

يتطلب Node.js. اختر طريقة واحدة:

- **من الطرفية (Workers):** `npm install` ثم `npm run deploy`. أول مرة يفتح المتصفح لتسجيل الدخول إلى Cloudflare، والإعدادات في `wrangler.jsonc`.
- **من GitHub (Pages):** اربط المستودع في لوحة Cloudflare، واجعل أمر البناء `npm run build` ومجلد الإخراج `dist`.
- **بدون أوامر (Pages):** شغّل `npm run build` ثم اسحب مجلد `dist` إلى صفحة رفع Pages في لوحة Cloudflare.

ترويسات الاستجابة (مثل تخزين الخطوط في المتصفح لمدة سنة) في ملف `_headers`.

## تعديل كود الصفحة أو 3D

المصدر في `src/`، و`npm run build` يبنيه إلى `assets/main.js` و`assets/scene.js` قبل تجهيز `dist/`.

- `src/main.js`: تفاعل الصفحة.
- `src/scene.js`: المشهد ثلاثي الأبعاد، ويُحمَّل بعد ظهور الصفحة.
- `src/filter.js`: نموذج الفلتر.
- `src/mini.js`: الفلتر في منتصف قسم «أين تعمل فلاترنا».
- `src/logo3d.js`: الشعار ثلاثي الأبعاد في قسم التواصل.
- `src/studio.js`: الإضاءة المشتركة بين المجسمات.
