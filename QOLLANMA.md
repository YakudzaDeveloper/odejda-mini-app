# Odejda mini app — qo'llanma

Bu qo'llanma dasturlashni bilmaydigan do'kon egasi uchun yozilgan. Har bir qadamni ketma-ket bajaring.

- **Ilova manzili:** https://odejda-mini-app-seven.vercel.app
- **Bot:** [@odejda_newbot](https://t.me/odejda_newbot)

---

## 1-qadam. Botni ilovaga ulash (bir marta)

1. Claude chatda yuborgan **maxsus havolani** oching (`.../setup?code=...` ko'rinishida).
2. Telegram'da **@BotFather** ni oching → `/mybots` → **@odejda_newbot** → **API Token**. Chiqqan uzun kodni nusxalang.
3. Havoladagi sahifaga qayting, tokenni **«Tokenni shu yerga qo'ying»** maydoniga qo'ying va **«Botni ulash»** tugmasini bosing.
4. **«Bot ulandi»** degan yozuv chiqadi. Token chatga yozilmaydi, u serverda shifrlangan holda saqlanadi.

## 2-qadam. O'zingizni admin (do'kon egasi) qilish

1. Shu sahifadagi **«Botni ochib, admin bo'lish»** tugmasini bosing — Telegram'da botingiz ochiladi.
2. **«Start»** (yoki «Boshlash») tugmasini bosing.
3. Bot **«Tabriklaymiz! Siz do'kon egasi (admin) bo'ldingiz»** deb yozadi.
4. Sahifada **«Hammasi tayyor! 🎉»** chiqadi.

> ⚠️ Bu havolani hech kimga bermang: uni birinchi ochgan odam do'kon egasi bo'ladi.

## 3-qadam. BotFather'da Mini App'ni yoqish (botga manzilni bog'lash)

Bu qadam bot profilida **«Open»** tugmasini chiqaradi va mahsulot havolalarini ulashishga imkon beradi.

1. Telegram'da **@BotFather** ni oching.
2. `/mybots` yuboring → **@odejda_newbot** ni tanlang.
3. **Bot Settings** → **Configure Mini App** → **Enable Mini App** ni bosing.
4. BotFather manzil so'raydi. Quyidagini nusxalab yuboring:
   ```
   https://odejda-mini-app-seven.vercel.app
   ```
5. BotFather «Success» desa — tayyor.

Botning pastki chap burchagidagi **«Do'kon»** menyu tugmasi ilova tomonidan avtomatik o'rnatiladi. Agar u
ko'rinmasa: @BotFather → `/mybots` → bot → **Bot Settings** → **Menu Button** → **Configure menu button** →
yuqoridagi manzilni yuboring → tugma nomi uchun `Do'kon` deb yozing.

**Ixtiyoriy (chiroyli ko'rinish uchun):** @BotFather → `/mybots` → bot → **Edit Bot**:
- **Edit Botpic** — botga logotip qo'yish;
- **Edit Description** — bot ochilganda ko'rinadigan matn (ilova o'zi ham yozib qo'yadi).

## 4-qadam. Tekshirish

1. Botingizni oching va `/start` yuboring.
2. **«🛍 Do'konni ochish»** tugmasini bosing — ilova ochiladi.
3. Hozircha do'konda **namuna mahsulotlar** bor. Ularni faqat siz (admin) ko'rasiz, mijozlar ko'rmaydi.

## 5-qadam. Do'konni ishga tushirish (admin panel)

Ilovada **Profil → Admin panel** ga kiring (yoki botga `/admin` yozing). Bosh sahifada **«Do'konni ishga
tushirish»** ro'yxati bor — undagi har bir bandni bosib bajaring:

1. **Karta raqami** — Boshqa → Sozlamalar → «To'lov». Mijozlar pulni shu kartaga o'tkazadi.
2. **Telefon, manzil, ish vaqti** — Sozlamalar → «Aloqa».
3. **Yetkazish narxi** — Sozlamalar → «Yetkazib berish» (standart: 30 000 so'm, 500 000 so'mdan bepul).
4. **Kategoriyalar** — Boshqa → Kategoriyalar (masalan: Ko'ylaklar, Shimlar).
5. **Mahsulot qo'shish** — Mahsulotlar → «Qo'shish»: telefoningizdan rasm tanlang, nom, narx, o'lchamlar va
   har bir o'lchamdan nechta borligini kiriting → **«Mahsulotni qo'shish»**.
6. **Namunalarni o'chirish** — admin paneli bosh sahifasida **«Namunalarni o'chirish»** tugmasi.

Shundan so'ng do'konni mijozlarga ulashishingiz mumkin: `https://t.me/odejda_newbot`

---

## Buyurtmalar qanday ishlaydi

1. Mijoz mahsulot tanlaydi → savat → **rasmiylashtiradi** (ism, telefon, manzil yoki olib ketish).
2. Mijozga **karta raqamingiz** ko'rsatiladi. U pul o'tkazib, **chek rasmini** yuklaydi (yoki botga yuboradi).
3. Sizga Telegram'da **yangi buyurtma** va **chek rasmi** keladi, tugmalari bilan:
   - **✅ Tasdiqlash** — pul tushganini tekshirgach bosing;
   - **↩️ Rad etish** — chek noto'g'ri bo'lsa (mijozdan qayta so'raladi);
   - so'ng **🚚 Yo'lga chiqdi** / **🏬 Olib ketishga tayyor** → **🎉 Yakunlandi**.
4. Har bir o'zgarish haqida mijozga bot avtomatik xabar yuboradi. Yakunlangach, mijoz mahsulotni baholay oladi.
5. Ombordagi qoldiq buyurtma tushganda o'zi kamayadi. Buyurtma bekor qilinsa, qaytib qo'shiladi.
6. To'lanmagan buyurtmalar 24 soatdan keyin avtomatik bekor bo'ladi (Sozlamalarda o'zgartirsa bo'ladi).

## Foydali imkoniyatlar

- **Promokodlar** — Boshqa → Promokodlar (masalan `YANGI10` — 10% chegirma).
- **Reklama xabari** — Boshqa → Mijozlarga xabar yuborish (avval «O'zimga sinash»).
- **Statistika** — tushum, buyurtmalar, eng ko'p sotilganlar.
- **Menejer qo'shish** — Boshqa → Adminlar → «Admin qo'shish» → havolani menejerga yuboring.
- **Dizayn rangi** — Sozlamalar → Dizayn (qora-oq, Telegram ko'k yoki o'z rangingiz).
- **Bannerlar** — bosh sahifadagi aksiya rasmlari.

## Tillar: o'zbek, qoraqalpoq, rus, ingliz

- **Mijoz ilovani birinchi marta ochganda** til tanlash oynasi chiqadi (O'zbekcha, Qaraqalpaqsha, Русский,
  English). Keyin xohlagan paytda **Profil → Til** orqali almashtiradi.
- **Siz ham** admin panelni istalgan tilda ishlatishingiz mumkin: **Boshqa → Til**.
- **Bot xabarlari** (buyurtma qabul qilindi, to'lov tasdiqlandi va h.k.) har bir mijozga **uning o'zi tanlagan
  tilda** boradi. Bot menyusidagi tugma va buyruqlar ham shu tilga o'zgaradi.
- **Mahsulot nomi va tavsifi** — siz o'zbekcha yozasiz. Xohlasangiz, mahsulotni ochib, pastdagi
  **«Boshqa tillarda (ixtiyoriy)»** blokida Qaraqalpaq / Русский / English ni tanlab tarjimasini yozing va
  **«Saqlash»** ni bosing. Tarjima yozilmasa, mijozga o'zbekcha matn ko'rinadi — bu ham normal.
- Xuddi shunday tarjima bloki **kategoriyalar**, **bannerlar** va **Sozlamalar → «Tarjimalar»** (shior, do'kon
  haqida, manzil, ish vaqti, yetkazish/to'lov izohlari, o'lchamlar jadvali) uchun ham bor.
- Buyurtmani rad etish yoki bekor qilishda **tayyor sabablarni** tanlasangiz, mijozga ular uning tilida boradi.
  O'zingiz yozgan sabab esa qanday yozgan bo'lsangiz, shunday yuboriladi.
- Qidiruv barcha tillarda ishlaydi: mijoz «футболка» yoki «futbolka» deb yozsa ham mahsulot topiladi
  (tarjima kiritilgan bo'lsa).

## Savol-javob

- **Bot token yo'qoldi yoki /revoke qildim.** — Admin panel → Sozlamalar → Telegram bot → «Bot tokenini
  almashtirish» ga yangi tokenni qo'ying.
- **Bot javob bermayapti.** — Sozlamalar → Telegram bot → «Botni qayta sozlash».
- **Ilova manzili o'zgaradimi?** — Yo'q, manzil doimiy: https://odejda-mini-app-seven.vercel.app
- **Xavfsizlik.** — Vercel hisobingizda ikki bosqichli himoyani (2FA) yoqing:
  https://vercel.com/account/settings/authentication . Tokenlarni hech kimga yubormang.
- **Vercel tarifi.** — Bepul (Hobby) tarif rasman shaxsiy loyihalar uchun. Do'kon o'sgach Pro tarifiga
  ($20/oy) o'tish tavsiya etiladi.
