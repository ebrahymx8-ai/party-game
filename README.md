# لعبة التحدي (MVP)

لعبة ويب جماعية سريعة عبر الكاميرا مبنية بـ **Next.js App Router + TypeScript + Tailwind CSS + Firebase Firestore + WebRTC Mesh** بواجهة عربية كاملة (RTL) ومناسبة للجوال والكمبيوتر.

## فكرة اللعبة
- غرفة أونلاين تضم حتى **4 لاعبين** مع بث مباشر للكاميرا والصوت (شبكة 2×2).
- في كل جولة تبدأ اللعبة بعدّ تنازلي (**3، 2، 1، انطلق!**) ثم تعرض أمراً عشوائياً سريعاً من قائمة تضم **52 أمراً عربياً** بدون تكرار في نفس الجلسة.
- يركض اللاعبون لإحضار المطلوب، وأول من يعود أمام الكاميرا ويضغط **"وصلت! / جبته"** تُجمَّد الجولة عبر معاملة ذرية في Firestore (`runTransaction`) وتُلتقط صورة فورية (Canvas Snapshot) تُعرض للجميع للتصويت (**مقبول ✅** / **مرفوض ❌**).

## تغيير اسم اللعبة
اسم اللعبة المؤقت موجود في ثابت واحد داخل `src/lib/constants.ts`:
```ts
export const GAME_NAME = "لعبة التحدي";
```

## التشغيل المحلي

1. ثبّت الحزم:
```bash
npm install
```

2. انسخ ملف البيئة وأدخل بيانات مشروع Firebase الخاص بك:
```bash
cp .env.example .env.local
```

3. من [Firebase Console](https://console.firebase.google.com/)، فعّل **Cloud Firestore** وأضف قواعد الأمان المناسبة للتطوير/الاختبار (مثلاً السماح بالقراءة والكتابة لمجموعة `rooms`):
```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /rooms/{roomId}/{document=**} {
      allow read, write: if true;
    }
  }
}
```

4. شغّل السيرفر المحلي:
```bash
npm run dev
```

> **ملاحظة حول الكاميرا على الجوال:** المتصفحات تتطلب `HTTPS` لتفعيل الكاميرا والميكروفون على الأجهزة الخارجية (يعمل `http://localhost:3000` محلياً بدون HTTPS). عند النشر على Vercel سيعمل عبر HTTPS تلقائياً.
