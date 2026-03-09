# Loyiha Infratuzilmasi va Oylik Harajatlar Tahlili (1 Million Foydalanuvchi uchun)

Bu yerda loyihangizga hozirda ulangan barcha xizmatlar, ularning vazifalari va **1 million faol foydalanuvchi (MAU)** uchun tahminiy oylik harajatlari ko'rsatilgan. Biz bu tahlilni sizga iloji boricha oddiy tushuntirib berdik.

## 🟢 Hozir Ulangan va Majburiy Xizmatlar

### 1. Supabase (Asosiy "Miya" va Ma'lumotlar Bazasi)
- **Vazifasi:** Loyihaning yuragi. Barcha ma'lumotlar (mahsulotlar raqami, odamlar logini, parollari, rasmlar, videolar) shu yerda xavfsiz saqlanadi. Bundan tashqari, real-vaqt rejimida ishlash funksiyasini ham bajaradi (masalan, aynan hozir rostan kim saytda o'tirganligini ko'rsatish).
- **Nima uchun kerak?** Muqobil variant o'zimiz server sotib olib uni minish - buning uchun katta DevOps komanda kerak. Supabase esa hammasini bulutli holatda xavfsiz qilib beradi.
- **Tahminiy narxi (1 mln user uchun):** Oltin o'rtacha ~ **$90 - $250 / oy**. (Ma'lumotlar o'sishiga qarab oshadi).

### 2. Upstash Redis (Kesh xotirasi – "Tezkor Xotira")
- **Vazifasi:** Ma'lumotlarni sekundning yuzdan bir ulushida o'qish uchun "vaqtinchalik vizual xotira". Millionlab odam tizimga yopirilganda, statistika hovliqmasdan avvaldan yozib qo'yilgan ushbu bazadan chaqiriladi.
- **Nima uchun kerak?** API qotib qolib, server yonib ketmasligi va sahifalar "chaqmoqdek" tez ochilishi uchun.
- **Tahminiy narxi:** So'rovlar soniga (qancha odam bosishiga) qarab to'lanadi. O'rtacha ~ **$30 - $60 / oy**.

### 3. Vercel (Yoki Front-end xosting turi)
- **Vazifasi:** Saytingiz va React app'ni butun dunyo bo'ylab odamlarga hech qanday uzilishlarsiz ishlashini taminlaydi.
- **Nima uchun kerak?** Yuqori tezlik, himoya va domenlarni barqaror ushlab turish ushun.
- **Tahminiy narxi:** ~ **$40 - $100 / oy** (Pro tarif + qo'shimcha trafik qarab).

### 4. OpenAI & Groq (Sun'iy Intellekt yordamchisi)
- **Vazifasi:** Tizimdagi "House-AI" miyasi. Mijozlarni savollarini analiz qilish va aqlli qidiruvni amalga oshirishda ishtirok etadi.
- **Nima uchun kerak?** Tizimni "odamdek fikrlaydigan" qiladi va inson aralashuvisiz support rolini bajaradi.
- **Tahminiy narxi:** Savollar qanchalik ko'p bo'lishiga qarab ~ **$50 - $150 / oy**.

### 5. Sentry (Kuzatuv markazi)
- **Vazifasi:** Agar qaysidir foydalanuvchining telefonida dastur qotib qolsa, yoki siz sezmagan holda kod ishlamay qolsa xabarni aynan qaysi joyda singanligini rasmi bilan Sentry sizga yuboradi.
- **Nima uchun kerak?** Xatolarni mijozlar nolishidan avval orqa fonda tutib, yashirincha tuzatib qo'yish uchun eng zo'r vosita.
- **Tahminiy narxi:** ~ **$29 - $80 / oy** (Eventlar soniga qarab Team formati).

---

## 🟡 Tizimda Bor Ammo Kelajakda Faollashadigan Xizmatlar

### 6. Firebase Cloud Messaging (FCM - Push Xabarlar)
- **Vazifasi:** Odamlarning telefoni tepasidan tushadigan bepul xabarnomalar.
- **Nima uchun kerak?** Foydalanuvchini platformaga tinimsiz qayta qayta qiziqtirib olib kirish uchun eng muhim bepul vosita.
- **Tahminiy narxi:** **$0 (Mutlaqo Bepul)**.

### 7. Eskiz.uz (Yoki boshqa SMS agregatorlari)
- **Vazifasi:** OTP kodlar va Pullik Reklama (SMS) jo'natish.
- **Nima uchun kerak?** Nomerlarni aniq tasdiqlash uchun va SMS orqali target reklamalarni o'tkazish.
- **XAVF / Tahminiy narx:** 1 ta SMS narxi o'rtacha 80-100 so'm atrofida. Ehtiyot bo'ling, agar 1 Million foydalanuvchiga SMS yubormoqchi bo'lsangiz narx yuz millionlab so'm bo'lib ketishi mumkin. Shu sabab faqat eng kritik vaziyatda SMS, qolgan hamma holat uchun FCM (Пуш-хабар) ishlating.

---

## 📊 Umumiy Tahminiy Oylik Harajat Xulosasi

Agar siz **Har oy 1 millionta barqaror, faol foydalanuvchiga (1M MAU)** xizmat ko'rsatsangiz, infrastuktura o'rtacha quyidagicha xarajat talab qiladi (bunga marketing, xodimlar yoki domenni uzaytirish aralashmagan):

- Supabase: **~$150**
- Redis (Upstash): **~$50**
- Hosting (Vercel): **~$60**
- AI Xizmatlari: **~$80**
- Xatolarni Qayd Qilish (Sentry): **~$40**
- Push Xabarlar: **$0**

💡 **JAMI OYLIK TAHMINIY SERVER/XIZMAT HARAJATI:** ~ **$350 - $450** atrofida bo'ladi.

*Maslahat: SMS xarajatlaridan qochish uchun, ro'yxatdan o'tish jarayoniga Telegram Bot ulanishini qo'shsak bo'ladi (House Mobile Bot). Bu kunlik o'nlab dollar SMS xarajatni tejab qoladi.*
