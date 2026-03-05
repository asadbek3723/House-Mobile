# 🛠️ PROFESSIONAL MASLAHATLAR VA SHAXSIY TO-DO LIST (V2.0)
> **Siz uchun qo'llanma:** Investorlar loyihaning faqat "kod" emas, balki "biznes infratuzilmasi" qanchalik mustahkamligiga qaraydi.

---

## 🏗️ 1. SERVISLAR TANLOVI: QAYSI BIRI YAXSHI?

### 📩 SMS OTP: Eskiz vs DevSMS
| Xizmat | Tavsiya | Sababi |
|--------|:-------:|--------|
| **Eskiz.uz** | ⭐⭐⭐⭐⭐ | Rasmiy hamkor, narxi juda arzon, uzilishlar deyarli yo'q. API dokumentatsiyasi mukammal. |
| **DevSMS.uz** | ⭐⭐⭐ | Ikkinchi darajali variant. Ba'zan kechikishlar bo'lishi mumkin. |

**Mening maslahatim:** **Eskiz.uz** dan foydalaning. Ro'yxatdan o'tib, 10 000 so'm hisobni to'ldirib qo'ying, bu 1000 ta SMS uchun yetadi.

### 🤖 HOSTING: Render vs Railway
- **Render (house-ai uchun):** Yaxshi, lekin "Free Tier" uyquga ketadi. Agar investor demo qilayotgan soatda u uyquda bo'lsa, 30 soniya kutishga to'g'ri keladi. Bu yomon taassurot qoldiradi.
- **Railway (Bot uchun):** Dockerni oson ko'taradi.
- **Maslahat:** Investor bilan uchrashishdan 1 kun oldin foydalanuvchi interfeysini "ping" qilib turuvchi cron-job ulab qo'yaman.

---

## ⚡ 2. SIZNING SHREKLI VAZIFALARINGIZ (BIRINCHI QADAMLAR)

### A. Supabase SQL — (BUGUN!!)
Supabase-da yangi funksiyalar (Search va Reviews) ishlashi uchun migratsiya faylini ishga tushirishingiz shart.
1. `c:\Users\user\Desktop\house-mobile\database\migrations\001_mvp_week_schema.sql` faylini oching.
2. Ichidagi barcha kodni nusxalash (Copy).
3. [Supabase Dashboard](https://supabase.com/dashboard) → **SQL Editor** ga o'ting.
4. "New Query" ochib, kodni tashlang va **Run** bosing.

### B. Eskiz.uz Integratsiyasi
1. [eskiz.uz](https://eskiz.uz) da ro'yxatdan o'ting.
2. "Profil" bo'limidan **API Token** oling.
3. Menga token va loginni yuboring yoki `.env` fayliga yozing.

### C. Google OAuth (Login uchun)
Google bilan kirishni 100% ishlatish uchun:
1. [Google Cloud Console](https://console.cloud.google.com) ga kiring.
2. "OAuth client ID" yarating.
3. Redirect URL: `https://gpnquxjrquunglquypnj.supabase.co/auth/v1/callback`
4. Client ID va Secret-ni Supabase → Auth → Providers → Google bo'limiga kiriting.

---

## 🛡️ 3. XAVFSIZLIK VA STABILIK MASLAHATLARI

- **Limitlar:** Saytda kishi bitta raqamdan 100 tadan SMS yuborib yubormasligi uchun men kodda "Rate Limiting" qildim. Siz esa Supabase-da `Rate Limits` ni tekshirib qo'ying.
- **Sentry (Monitoring):** Bu sizga xatolarni real-time ko'rish imkonini beradi. Bepul akkaunt ochib, **DSN**ni menga bersangiz, har qanday xato haqida Telegramizga xabar kelishini sozlaymiz.

---

## 💰 4. TO'LOV TIZIMI (SESHANBA REJASI)

Ertaga (Seshanba) to'lov tizimiga kirishamiz. Buning uchun sizga:
1. **Payme Merchant ID** (Sandbox)
2. **Click Service ID** (Sandbox) kerak bo'ladi.

*Bularni olish qiyin emas, hozirdan [developer.paycom.uz](https://developer.paycom.uz) ga kirib akkaunt ochib turing.*

---

## 🚀 QANDAY BOSHLASH KERAK? (KETMA-KETLIK)

1. **1-qadam:** Supabase SQL-ni ishga tushirish (Migratsiya).
2. **2-qadam:** Eskiz.uz dan kalit olib `.env` ga qo'shish.
3. **3-qadam:** Google Cloud orqali loginni sozlash.
4. **4-qadam:** Ertaga seshanba to'lov tizimi uchun tayyor bo'lish.

---

*Agar biron bir joyda tushunmovchilik bo'lsa, darhol so'rang. Biz MVP emas, Super-App quryapmiz!*
