// Server tomonidagi matnlar: API xatolari va Telegram bot xabarlari (4 tilda).
import type { OrderStatus } from "@/lib/types";
import { type Lang, fmtMoney, getDict } from "./index";

export type NotFoundWhat = "order" | "product" | "file" | "admin" | "message" | "data";

type ErrDict = {
  unauthorized: string;
  forbidden: string;
  notFound: (what: NotFoundWhat) => string;
  badRequest: string;
  internal: string;
  botNotConfigured: string;
  dbNotConfigured: string;
  invalidJson: string;
  phoneInvalid: string;
  courierDisabled: string;
  pickupDisabled: string;
  addressRequired: string;
  tooManyOrders: string;
  onlyLeft: (title: string, n: number) => string;
  soldOut: (title: string) => string;
  minOrder: (amount: number) => string;
  statusConflict: (status: OrderStatus) => string;
  shipCourierOnly: string;
  readyPickupOnly: string;
  promoNotFound: string;
  promoExpired: string;
  promoLimit: string;
  promoMin: (amount: number) => string;
  promoUsed: string;
  promoEnter: string;
  cartEmpty: string;
  nameRequired: string;
  phoneRequired: string;
  receiptNotNeeded: string;
  imageMissing: string;
  imageType: string;
  imageSize: string;
  ratingRequired: string;
  reviewOnlyPurchased: string;
  tokenFormat: string;
  tokenInvalid: string;
  ownerExists: string;
  telegram: (msg: string) => string;
  setupCodeMissing: string;
  productTitleRequired: string;
  categoryNameRequired: string;
  bannerImageRequired: string;
  promoCodeMin: string;
  promoCodeChars: string;
  promoValueRequired: string;
  percentMax: string;
  promoExists: string;
  broadcastTextRequired: string;
  broadcastCaptionTooLong: string;
  broadcastRunning: string;
  broadcastSendFailed: string;
  storeNameRequired: string;
  cardNumberInvalid: string;
  deliveryMethodRequired: string;
  cannotRemoveSelf: string;
  cannotRemoveOwner: string;
  invalidAction: string;
};

type BotDict = {
  shopButton: string;
  ordersButton: string;
  adminButton: string;
  openAdmin: string;
  viewShop: string;
  welcome: (name: string, store: string, tagline: string) => string;
  helpCta: string;
  ordersText: string;
  adminOnly: string;
  adminPanelText: string;
  fallback: string;
  productView: string;
  alreadyAdmin: string;
  linkUsed: string;
  linkInvalid: string;
  ownerWelcome: string;
  inviteInvalid: string;
  inviteOk: string;
  adminAdded: (who: string) => string;
  receiptNoOrder: string;
  receiptError: string;
  noPermission: string;
  tgError: string;
  genericError: string;
  actionDone: Record<"confirm_payment" | "reject_payment" | "ship" | "ready" | "complete" | "cancel", string>;
  commands: { start: string; orders: string; help: string; admin: string };
  shortDescription: (store: string, tagline: string) => string;
  description: (store: string, tagline: string) => string;
  menuButton: string;
  c: {
    details: string;
    createdTitle: (n: string) => string;
    amount: (total: string) => string;
    cardsTitle: string;
    afterCards: string;
    noCards: string;
    paymentPage: string;
    receipt: (n: string) => string;
    confirmed: (n: string) => string;
    rejected: (n: string, note: string | null) => string;
    reupload: string;
    shipping: (n: string) => string;
    ready: (n: string) => string;
    completed: (n: string) => string;
    rate: string;
    cancelled: (n: string) => string;
    reason: (r: string) => string;
    toShop: string;
  };
  a: {
    orderTitle: (n: number) => string;
    courier: (addr: string) => string;
    noAddress: string;
    map: string;
    pickup: string;
    items: string;
    discount: (code: string | null) => string;
    delivery: string;
    free: string;
    total: string;
    rejectedNote: (note: string) => string;
    cancelReason: (r: string) => string;
    statusLabel: string;
    btn: {
      paid: string;
      confirm: string;
      reject: string;
      cancel: string;
      cancelYes: string;
      cancelNo: string;
      ship: string;
      ready: string;
      done: string;
      details: string;
    };
    receiptTitle: (n: number) => string;
    sum: string;
  };
};

export type SrvDict = { err: ErrDict; bot: BotDict };

const st = (lang: Lang) => (s: OrderStatus) => getDict(lang).status[s];

const uz: SrvDict = {
  err: {
    unauthorized: "Sessiya eskirgan. Ilovani yopib, qaytadan oching.",
    forbidden: "Bu amal uchun ruxsat yoʻq.",
    notFound: (w) =>
      ({ order: "Buyurtma", product: "Mahsulot", file: "Fayl", admin: "Admin", message: "Xabar", data: "Maʼlumot" })[w] +
      " topilmadi.",
    badRequest: "Maʼlumotlar notoʻgʻri.",
    internal: "Serverda xatolik yuz berdi. Birozdan soʻng qayta urinib koʻring.",
    botNotConfigured: "Bot hali ulanmagan. Doʻkon egasi sozlashni yakunlashi kerak.",
    dbNotConfigured: "Maʼlumotlar bazasi ulanmagan.",
    invalidJson: "Notoʻgʻri soʻrov maʼlumoti.",
    phoneInvalid: "Telefon raqam notoʻgʻri. Masalan: +998 90 123 45 67",
    courierDisabled: "Kuryer orqali yetkazib berish hozircha mavjud emas.",
    pickupDisabled: "Doʻkondan olib ketish hozircha mavjud emas.",
    addressRequired: "Yetkazib berish manzilini kiriting yoki lokatsiya yuboring.",
    tooManyOrders: "Juda koʻp buyurtma berildi. Birozdan soʻng urinib koʻring.",
    onlyLeft: (t, n) => `«${t}» dan faqat ${n} ta qoldi. Savatni yangilang.`,
    soldOut: (t) => `«${t}» tugab qoldi. Savatdan olib tashlang.`,
    minOrder: (a) => `Minimal buyurtma summasi — ${fmtMoney(a, "uz")}.`,
    statusConflict: (s) => `Buyurtma holati: «${st("uz")(s)}». Bu amalni bajarib boʻlmaydi.`,
    shipCourierOnly: "Bu buyurtma olib ketish uchun.",
    readyPickupOnly: "Bu buyurtma kuryer orqali yetkaziladi.",
    promoNotFound: "Promokod topilmadi yoki faol emas.",
    promoExpired: "Bu promokodning muddati tugagan.",
    promoLimit: "Bu promokoddan foydalanish limiti tugagan.",
    promoMin: (a) => `Bu promokod ${fmtMoney(a, "uz")} va undan ortiq xarid uchun amal qiladi.`,
    promoUsed: "Siz bu promokoddan allaqachon foydalangansiz.",
    promoEnter: "Promokodni kiriting.",
    cartEmpty: "Savat boʻsh.",
    nameRequired: "Ismingizni kiriting.",
    phoneRequired: "Telefon raqamni kiriting.",
    receiptNotNeeded: "Bu buyurtma uchun chek yuklash shart emas.",
    imageMissing: "Rasm tanlanmagan.",
    imageType: "Faqat JPG, PNG yoki WEBP rasm yuklash mumkin.",
    imageSize: "Rasm hajmi 4 MB dan oshmasligi kerak.",
    ratingRequired: "Bahoni tanlang (1–5 yulduz).",
    reviewOnlyPurchased: "Faqat sotib olingan (yetkazilgan) mahsulotni baholash mumkin.",
    tokenFormat: "Token formati notoʻgʻri. U «123456789:AAH...» koʻrinishida boʻladi — BotFather yuborgan xabardan toʻliq nusxalang.",
    tokenInvalid: "Token notoʻgʻri yoki bekor qilingan. BotFather'dan yangi token oling.",
    ownerExists: "Doʻkon egasi allaqachon belgilangan. Botni qayta ulash uchun admin panel → Sozlamalar → Bot boʻlimidan foydalaning.",
    telegram: (m) => `Telegram xatosi: ${m}`,
    setupCodeMissing: "SETUP_CODE serverda oʻrnatilmagan.",
    productTitleRequired: "Mahsulot nomini kiriting.",
    categoryNameRequired: "Kategoriya nomini kiriting.",
    bannerImageRequired: "Banner rasmini yuklang.",
    promoCodeMin: "Kod kamida 3 belgidan iborat boʻlsin.",
    promoCodeChars: "Kodda faqat lotin harflari, raqamlar, «-» va «_» boʻlishi mumkin.",
    promoValueRequired: "Chegirma miqdorini kiriting.",
    percentMax: "Foiz 100 dan oshmasligi kerak.",
    promoExists: "Bunday promokod allaqachon mavjud.",
    broadcastTextRequired: "Xabar matnini yozing.",
    broadcastCaptionTooLong: "Rasmli xabar matni 1024 belgidan oshmasligi kerak.",
    broadcastRunning: "Oldingi xabar hali yuborilmoqda. U tugashini kuting.",
    broadcastSendFailed: "Xabarni yuborib boʻlmadi. Botga /start yozganingizni tekshiring.",
    storeNameRequired: "Doʻkon nomini kiriting.",
    cardNumberInvalid: "Karta raqami 16 xonali boʻlishi kerak.",
    deliveryMethodRequired: "Kamida bitta yetkazib berish usuli yoqilgan boʻlishi kerak.",
    cannotRemoveSelf: "Oʻzingizni adminlikdan olib tashlay olmaysiz.",
    cannotRemoveOwner: "Doʻkon egasini olib tashlab boʻlmaydi.",
    invalidAction: "Notoʻgʻri amal.",
  },
  bot: {
    shopButton: "🛍 Doʻkonni ochish",
    ordersButton: "📦 Buyurtmalarim",
    adminButton: "⚙️ Admin panel",
    openAdmin: "⚙️ Admin panelni ochish",
    viewShop: "🛍 Doʻkonni koʻrish",
    welcome: (name, store, tagline) =>
      [
        `Assalomu alaykum${name ? `, ${name}` : ""}! 👋`,
        "",
        `<b>${store}</b> — ${tagline}.`,
        "",
        "🛍 Katalogni koʻring, oʻlchamni tanlang va bir necha bosishda buyurtma bering.",
        "📦 Buyurtma holati haqida shu chatda xabar beramiz.",
      ].join("\n"),
    helpCta: "Buyurtma berish uchun doʻkonni oching 👇",
    ordersText: "📦 Buyurtmalaringiz holatini shu yerda koʻrishingiz mumkin:",
    adminOnly: "Bu buyruq faqat doʻkon adminlari uchun.",
    adminPanelText: "⚙️ Admin panel:",
    fallback: "Assalomu alaykum! 👋 Xarid qilish uchun pastdagi tugma orqali doʻkonni oching. Savollar boʻlsa — /help",
    productView: "👀 Koʻrish va buyurtma berish",
    alreadyAdmin: "✅ Siz allaqachon adminsiz.",
    linkUsed: "Bu havola allaqachon ishlatilgan.",
    linkInvalid: "Havola notoʻgʻri yoki eskirgan. Sozlash sahifasidagi yangi havoladan foydalaning.",
    ownerWelcome:
      "🎉 <b>Tabriklaymiz! Siz doʻkon egasi (admin) boʻldingiz.</b>\n\nEndi yangi buyurtmalar va cheklar shu chatga keladi — ularni shu yerning oʻzida tasdiqlaysiz.\n\nBoshlash uchun admin panelni oching: karta raqamingizni kiriting va mahsulotlaringizni qoʻshing.",
    inviteInvalid: "Taklif havolasi notoʻgʻri yoki muddati tugagan. Doʻkon egasidan yangi havola soʻrang.",
    inviteOk: "✅ Siz doʻkon admini boʻldingiz! Yangi buyurtmalar endi sizga ham keladi.",
    adminAdded: (who) => `👤 ${who} admin sifatida qoʻshildi.`,
    receiptNoOrder: "Rasm uchun rahmat! Ammo sizda toʻlov kutilayotgan buyurtma topilmadi. Buyurtma berish uchun doʻkonni oching.",
    receiptError: "Chekni qabul qilib boʻlmadi.",
    noPermission: "Ruxsat yoʻq",
    tgError: "Telegram xatosi",
    genericError: "Xatolik yuz berdi",
    actionDone: {
      confirm_payment: "✅ Toʻlov tasdiqlandi",
      reject_payment: "↩️ Chek rad etildi",
      ship: "🚚 Yoʻlga chiqdi",
      ready: "🏬 Olib ketishga tayyor",
      complete: "🎉 Yakunlandi",
      cancel: "❌ Bekor qilindi",
    },
    commands: { start: "Doʻkonni ochish", orders: "Mening buyurtmalarim", help: "Yordam va aloqa", admin: "Admin panel" },
    shortDescription: (s, t) => `${s} — ${t}`,
    description: (s, t) =>
      `🛍 ${s} — ${t}.\n\nKatalogni koʻring, oʻlchamni tanlang va bir necha bosishda buyurtma bering. Buyurtma holati haqida shu yerda xabar olasiz.\n\nBoshlash uchun «Start» tugmasini bosing 👇`,
    menuButton: "Doʻkon",
    c: {
      details: "📦 Buyurtmani koʻrish",
      createdTitle: (n) => `✅ <b>Buyurtmangiz qabul qilindi!</b> ${n}`,
      amount: (t) => `Toʻlov summasi: <b>${t}</b>`,
      cardsTitle: "💳 Toʻlov uchun karta:",
      afterCards: "Pulni oʻtkazgach, chek rasmini ilovada yuklang yoki shu chatga rasm qilib yuboring.",
      noCards: "Tez orada siz bilan bogʻlanib, toʻlov tafsilotlarini aytamiz.",
      paymentPage: "💳 Toʻlov sahifasi",
      receipt: (n) => `🧾 ${n}: chekingiz qabul qilindi. Tez orada tekshirib, xabar beramiz.`,
      confirmed: (n) => `✅ ${n}: toʻlovingiz tasdiqlandi! Buyurtmangizni tayyorlayapmiz.`,
      rejected: (n, note) =>
        `↩️ ${n}: chek tasdiqlanmadi.\n${note ? `Sabab: ${note}\n` : ""}Iltimos, toʻgʻri chekni qayta yuboring yoki biz bilan bogʻlaning.`,
      reupload: "🧾 Chekni qayta yuklash",
      shipping: (n) => `🚚 ${n}: buyurtmangiz yoʻlda! Kuryer tez orada siz bilan bogʻlanadi.`,
      ready: (n) => `🏬 ${n}: buyurtmangiz tayyor, olib ketishingiz mumkin!`,
      completed: (n) => `🎉 ${n}: buyurtma yakunlandi. Xaridingiz uchun rahmat!\nMahsulotlarni baholab, fikringizni qoldiring ⭐`,
      rate: "⭐ Baholash",
      cancelled: (n) => `❌ ${n}: buyurtma bekor qilindi.`,
      reason: (r) => `Sabab: ${r}`,
      toShop: "🛍 Doʻkonga oʻtish",
    },
    a: {
      orderTitle: (n) => `🛍 <b>Buyurtma #${n}</b>`,
      courier: (a) => `🚚 Kuryer: ${a}`,
      noAddress: "manzil koʻrsatilmagan",
      map: "📍 Xaritada koʻrish",
      pickup: "🏬 Doʻkondan olib ketadi",
      items: "Mahsulotlar",
      discount: (c) => (c ? `Chegirma (${c})` : "Chegirma"),
      delivery: "Yetkazish",
      free: "bepul",
      total: "Jami",
      rejectedNote: (n) => `↩️ Chek rad etilgan: ${n}`,
      cancelReason: (r) => `❌ Sabab: ${r}`,
      statusLabel: "Holat",
      btn: {
        paid: "✅ Toʻlov qabul qilindi",
        confirm: "✅ Tasdiqlash",
        reject: "↩️ Rad etish",
        cancel: "❌ Bekor qilish",
        cancelYes: "❗ Ha, bekor qilinsin",
        cancelNo: "↩️ Yoʻq, qaytish",
        ship: "🚚 Yoʻlga chiqdi",
        ready: "🏬 Olib ketishga tayyor",
        done: "🎉 Yakunlandi",
        details: "📋 Batafsil",
      },
      receiptTitle: (n) => `🧾 <b>Chek · #${n}</b>`,
      sum: "Summa",
    },
  },
};

const kaa: SrvDict = {
  err: {
    unauthorized: "Sessiya eskirgen. Ilovanı jabıp, qaytadan ashıń.",
    forbidden: "Bul ámel ushın ruqsat joq.",
    notFound: (w) =>
      ({ order: "Buyırtpa", product: "Tovar", file: "Fayl", admin: "Admin", message: "Xabar", data: "Maǵlıwmat" })[w] +
      " tabılmadı.",
    badRequest: "Maǵlıwmatlar qáte.",
    internal: "Serverde qáte júz berdi. Sál keyinirek qaytadan urınıp kóriń.",
    botNotConfigured: "Bot ele jalǵanbaǵan. Dúkan iyesi sazlawdı juwmaqlawı kerek.",
    dbNotConfigured: "Maǵlıwmatlar bazası jalǵanbaǵan.",
    invalidJson: "Soraw maǵlıwmatı qáte.",
    phoneInvalid: "Telefon nomeri qáte. Mısalı: +998 90 123 45 67",
    courierDisabled: "Kuryer arqalı jetkerip beriw házirshe joq.",
    pickupDisabled: "Dúkannan alıp ketiw házirshe joq.",
    addressRequired: "Jetkerip beriw mánzilin kirgiziń yamasa lokaciya jiberiń.",
    tooManyOrders: "Júdá kóp buyırtpa berildi. Sál keyinirek urınıp kóriń.",
    onlyLeft: (t, n) => `«${t}» tovarınan tek ${n} dana qaldı. Sebetti jańalań.`,
    soldOut: (t) => `«${t}» tawsıldı. Onı sebetten alıp taslań.`,
    minOrder: (a) => `Eń kem buyırtpa summası — ${fmtMoney(a, "kaa")}.`,
    statusConflict: (s) => `Buyırtpa jaǵdayı: «${st("kaa")(s)}». Bul ámeldi orınlap bolmaydı.`,
    shipCourierOnly: "Bul buyırtpa alıp ketiw ushın.",
    readyPickupOnly: "Bul buyırtpa kuryer arqalı jetkeriledi.",
    promoNotFound: "Promokod tabılmadı yamasa aktiv emes.",
    promoExpired: "Bul promokodtıń múddeti ótken.",
    promoLimit: "Bul promokodtan paydalanıw limiti tawsıldı.",
    promoMin: (a) => `Bul promokod ${fmtMoney(a, "kaa")} hám onnan artıq satıp alıwǵa ámel etedi.`,
    promoUsed: "Siz bul promokodtan álleqashan paydalanǵansız.",
    promoEnter: "Promokodtı kirgiziń.",
    cartEmpty: "Sebet bos.",
    nameRequired: "Atıńızdı kirgiziń.",
    phoneRequired: "Telefon nomerin kirgiziń.",
    receiptNotNeeded: "Bul buyırtpa ushın chek júklew shárt emes.",
    imageMissing: "Súwret tańlanbaǵan.",
    imageType: "Tek JPG, PNG yamasa WEBP súwret júklew múmkin.",
    imageSize: "Súwret kólemi 4 MB dan artıq bolmawı kerek.",
    ratingRequired: "Bahanı tańlań (1–5 juldız).",
    reviewOnlyPurchased: "Tek satıp alınǵan (jetkerilgen) tovardı bahalaw múmkin.",
    tokenFormat: "Token formatı qáte. Ol «123456789:AAH...» kórinisinde boladı — BotFather jibergen xabardan tolıq kóshirip alıń.",
    tokenInvalid: "Token qáte yamasa biykar etilgen. BotFather'den jańa token alıń.",
    ownerExists: "Dúkan iyesi álleqashan belgilengen. Bottı qayta jalǵaw ushın admin panel → Sazlawlar → Bot bóliminen paydalanıń.",
    telegram: (m) => `Telegram qátesi: ${m}`,
    setupCodeMissing: "SETUP_CODE serverde ornatılmaǵan.",
    productTitleRequired: "Tovar atın kirgiziń.",
    categoryNameRequired: "Kategoriya atın kirgiziń.",
    bannerImageRequired: "Banner súwretin júkleń.",
    promoCodeMin: "Kod keminde 3 belgiden ibarat bolsın.",
    promoCodeChars: "Kodta tek latın háripleri, sanlar, «-» hám «_» bolıwı múmkin.",
    promoValueRequired: "Shegirme muǵdarın kirgiziń.",
    percentMax: "Procent 100 den artıq bolmawı kerek.",
    promoExists: "Bunday promokod álleqashan bar.",
    broadcastTextRequired: "Xabar tekstin jazıń.",
    broadcastCaptionTooLong: "Súwretli xabar teksti 1024 belgiden artıq bolmawı kerek.",
    broadcastRunning: "Aldıńǵı xabar ele jiberilip atır. Onıń tamamlanıwın kútiń.",
    broadcastSendFailed: "Xabardı jiberiw múmkin bolmadı. Botqa /start jazǵanıńızdı tekseriń.",
    storeNameRequired: "Dúkan atın kirgiziń.",
    cardNumberInvalid: "Karta nomeri 16 xanalı bolıwı kerek.",
    deliveryMethodRequired: "Keminde bir jetkerip beriw usılı qosılǵan bolıwı kerek.",
    cannotRemoveSelf: "Ózińizdi adminlikten alıp taslay almaysız.",
    cannotRemoveOwner: "Dúkan iyesin alıp taslawǵa bolmaydı.",
    invalidAction: "Qáte ámel.",
  },
  bot: {
    shopButton: "🛍 Dúkandı ashıw",
    ordersButton: "📦 Buyırtpalarım",
    adminButton: "⚙️ Admin panel",
    openAdmin: "⚙️ Admin paneldi ashıw",
    viewShop: "🛍 Dúkandı kóriw",
    welcome: (name, store, tagline) =>
      [
        `Assalawma áleykum${name ? `, ${name}` : ""}! 👋`,
        "",
        `<b>${store}</b> — ${tagline}.`,
        "",
        "🛍 Katalogtı kóriń, ólshemdi tańlań hám bir neshe basıwda buyırtpa beriń.",
        "📦 Buyırtpa jaǵdayı haqqında usı chatta xabar beremiz.",
      ].join("\n"),
    helpCta: "Buyırtpa beriw ushın dúkandı ashıń 👇",
    ordersText: "📦 Buyırtpalarıńızdıń jaǵdayın usı jerde kóre alasız:",
    adminOnly: "Bul buyrıq tek dúkan adminleri ushın.",
    adminPanelText: "⚙️ Admin panel:",
    fallback: "Assalawma áleykum! 👋 Satıp alıw ushın tómendegi túyme arqalı dúkandı ashıń. Sorawlarıńız bolsa — /help",
    productView: "👀 Kóriw hám buyırtpa beriw",
    alreadyAdmin: "✅ Siz álleqashan adminsiz.",
    linkUsed: "Bul siltew álleqashan qollanılǵan.",
    linkInvalid: "Siltew qáte yamasa eskirgen. Sazlaw betindegi jańa siltewden paydalanıń.",
    ownerWelcome:
      "🎉 <b>Qutlıqlaymız! Siz dúkan iyesi (admin) boldıńız.</b>\n\nEndi jańa buyırtpalar hám chekler usı chatqa keledi — olardı usı jerdiń ózinde tastıyıqlaysız.\n\nBaslaw ushın admin paneldi ashıń: karta nomerin kirgiziń hám tovarlarıńızdı qosıń.",
    inviteInvalid: "Shaqırıw siltewi qáte yamasa múddeti ótken. Dúkan iyesinen jańa siltew sorań.",
    inviteOk: "✅ Siz dúkan admini boldıńız! Jańa buyırtpalar endi sizge de keledi.",
    adminAdded: (who) => `👤 ${who} admin sıpatında qosıldı.`,
    receiptNoOrder: "Súwret ushın raxmet! Biraq sizde tólem kútilip atırǵan buyırtpa tabılmadı. Buyırtpa beriw ushın dúkandı ashıń.",
    receiptError: "Chekti qabıl etiw múmkin bolmadı.",
    noPermission: "Ruqsat joq",
    tgError: "Telegram qátesi",
    genericError: "Qáte júz berdi",
    actionDone: {
      confirm_payment: "✅ Tólem tastıyıqlandı",
      reject_payment: "↩️ Chek qaytarıldı",
      ship: "🚚 Jolǵa shıqtı",
      ready: "🏬 Alıp ketiwge tayar",
      complete: "🎉 Juwmaqlandı",
      cancel: "❌ Biykar etildi",
    },
    commands: { start: "Dúkandı ashıw", orders: "Meniń buyırtpalarım", help: "Járdem hám baylanıs", admin: "Admin panel" },
    shortDescription: (s, t) => `${s} — ${t}`,
    description: (s, t) =>
      `🛍 ${s} — ${t}.\n\nKatalogtı kóriń, ólshemdi tańlań hám bir neshe basıwda buyırtpa beriń. Buyırtpa jaǵdayı haqqında usı jerde xabar alasız.\n\nBaslaw ushın «Start» túymesin basıń 👇`,
    menuButton: "Dúkan",
    c: {
      details: "📦 Buyırtpanı kóriw",
      createdTitle: (n) => `✅ <b>Buyırtpańız qabıl etildi!</b> ${n}`,
      amount: (t) => `Tólem summası: <b>${t}</b>`,
      cardsTitle: "💳 Tólem ushın karta:",
      afterCards: "Puldı ótkergennen keyin chek súwretin ilovada júkleń yamasa usı chatqa súwret etip jiberiń.",
      noCards: "Jaqında siz menen baylanısıp, tólem maǵlıwmatların aytamız.",
      paymentPage: "💳 Tólem beti",
      receipt: (n) => `🧾 ${n}: chegińiz qabıl etildi. Jaqında tekserip, xabar beremiz.`,
      confirmed: (n) => `✅ ${n}: tólemińiz tastıyıqlandı! Buyırtpańızdı tayarlap atırmız.`,
      rejected: (n, note) =>
        `↩️ ${n}: chek tastıyıqlanbadı.\n${note ? `Sebebi: ${note}\n` : ""}Iltimas, durıs chekti qaytadan jiberiń yamasa biz menen baylanısıń.`,
      reupload: "🧾 Chekti qaytadan júklew",
      shipping: (n) => `🚚 ${n}: buyırtpańız jolda! Kuryer jaqında siz menen baylanısadı.`,
      ready: (n) => `🏬 ${n}: buyırtpańız tayar, alıp ketiwińiz múmkin!`,
      completed: (n) => `🎉 ${n}: buyırtpa juwmaqlandı. Satıp alǵanıńız ushın raxmet!\nTovarlardı bahalap, pikirińizdi qaldırıń ⭐`,
      rate: "⭐ Bahalaw",
      cancelled: (n) => `❌ ${n}: buyırtpa biykar etildi.`,
      reason: (r) => `Sebebi: ${r}`,
      toShop: "🛍 Dúkanǵa ótiw",
    },
    a: {
      orderTitle: (n) => `🛍 <b>Buyırtpa #${n}</b>`,
      courier: (a) => `🚚 Kuryer: ${a}`,
      noAddress: "mánzil kórsetilmegen",
      map: "📍 Kartadan kóriw",
      pickup: "🏬 Dúkannan alıp ketedi",
      items: "Tovarlar",
      discount: (c) => (c ? `Shegirme (${c})` : "Shegirme"),
      delivery: "Jetkerip beriw",
      free: "biypul",
      total: "Jámi",
      rejectedNote: (n) => `↩️ Chek qaytarılǵan: ${n}`,
      cancelReason: (r) => `❌ Sebebi: ${r}`,
      statusLabel: "Jaǵdayı",
      btn: {
        paid: "✅ Tólem qabıl etildi",
        confirm: "✅ Tastıyıqlaw",
        reject: "↩️ Qaytarıw",
        cancel: "❌ Biykar etiw",
        cancelYes: "❗ Awa, biykar etilsin",
        cancelNo: "↩️ Yaq, qaytıw",
        ship: "🚚 Jolǵa shıqtı",
        ready: "🏬 Alıp ketiwge tayar",
        done: "🎉 Juwmaqlandı",
        details: "📋 Tolıǵıraq",
      },
      receiptTitle: (n) => `🧾 <b>Chek · #${n}</b>`,
      sum: "Summa",
    },
  },
};

const ru: SrvDict = {
  err: {
    unauthorized: "Сессия устарела. Закройте приложение и откройте его снова.",
    forbidden: "Недостаточно прав для этого действия.",
    notFound: (w) =>
      ({ order: "Заказ не найден.", product: "Товар не найден.", file: "Файл не найден.", admin: "Администратор не найден.", message: "Сообщение не найдено.", data: "Данные не найдены." })[w],
    badRequest: "Неверные данные.",
    internal: "Ошибка на сервере. Попробуйте чуть позже.",
    botNotConfigured: "Бот ещё не подключён. Владелец магазина должен завершить настройку.",
    dbNotConfigured: "База данных не подключена.",
    invalidJson: "Неверные данные запроса.",
    phoneInvalid: "Неверный номер телефона. Например: +998 90 123 45 67",
    courierDisabled: "Доставка курьером сейчас недоступна.",
    pickupDisabled: "Самовывоз сейчас недоступен.",
    addressRequired: "Укажите адрес доставки или отправьте геолокацию.",
    tooManyOrders: "Слишком много заказов. Попробуйте чуть позже.",
    onlyLeft: (t, n) => `«${t}»: осталось только ${n} шт. Обновите корзину.`,
    soldOut: (t) => `«${t}» закончился. Уберите его из корзины.`,
    minOrder: (a) => `Минимальная сумма заказа — ${fmtMoney(a, "ru")}.`,
    statusConflict: (s) => `Статус заказа: «${st("ru")(s)}». Это действие недоступно.`,
    shipCourierOnly: "Этот заказ оформлен на самовывоз.",
    readyPickupOnly: "Этот заказ доставляется курьером.",
    promoNotFound: "Промокод не найден или неактивен.",
    promoExpired: "Срок действия промокода истёк.",
    promoLimit: "Лимит использования промокода исчерпан.",
    promoMin: (a) => `Промокод действует на покупки от ${fmtMoney(a, "ru")}.`,
    promoUsed: "Вы уже использовали этот промокод.",
    promoEnter: "Введите промокод.",
    cartEmpty: "Корзина пуста.",
    nameRequired: "Введите имя.",
    phoneRequired: "Введите номер телефона.",
    receiptNotNeeded: "Для этого заказа чек не нужен.",
    imageMissing: "Фото не выбрано.",
    imageType: "Можно загрузить только JPG, PNG или WEBP.",
    imageSize: "Размер фото не должен превышать 4 МБ.",
    ratingRequired: "Выберите оценку (1–5 звёзд).",
    reviewOnlyPurchased: "Оценить можно только купленный (полученный) товар.",
    tokenFormat: "Неверный формат токена. Он выглядит как «123456789:AAH...» — скопируйте его целиком из сообщения BotFather.",
    tokenInvalid: "Токен неверный или отозван. Получите новый токен в BotFather.",
    ownerExists: "Владелец магазина уже назначен. Чтобы переподключить бота, используйте админ-панель → Настройки → Бот.",
    telegram: (m) => `Ошибка Telegram: ${m}`,
    setupCodeMissing: "SETUP_CODE не задан на сервере.",
    productTitleRequired: "Введите название товара.",
    categoryNameRequired: "Введите название категории.",
    bannerImageRequired: "Загрузите фото баннера.",
    promoCodeMin: "Код должен содержать не менее 3 символов.",
    promoCodeChars: "В коде допустимы только латинские буквы, цифры, «-» и «_».",
    promoValueRequired: "Укажите размер скидки.",
    percentMax: "Процент не может быть больше 100.",
    promoExists: "Такой промокод уже существует.",
    broadcastTextRequired: "Введите текст сообщения.",
    broadcastCaptionTooLong: "Текст сообщения с фото не должен превышать 1024 символа.",
    broadcastRunning: "Предыдущая рассылка ещё идёт. Дождитесь её завершения.",
    broadcastSendFailed: "Не удалось отправить сообщение. Проверьте, что вы написали боту /start.",
    storeNameRequired: "Введите название магазина.",
    cardNumberInvalid: "Номер карты должен содержать 16 цифр.",
    deliveryMethodRequired: "Должен быть включён хотя бы один способ получения.",
    cannotRemoveSelf: "Нельзя убрать из администраторов самого себя.",
    cannotRemoveOwner: "Нельзя удалить владельца магазина.",
    invalidAction: "Недопустимое действие.",
  },
  bot: {
    shopButton: "🛍 Открыть магазин",
    ordersButton: "📦 Мои заказы",
    adminButton: "⚙️ Админ-панель",
    openAdmin: "⚙️ Открыть админ-панель",
    viewShop: "🛍 Посмотреть магазин",
    welcome: (name, store, tagline) =>
      [
        `Здравствуйте${name ? `, ${name}` : ""}! 👋`,
        "",
        `<b>${store}</b> — ${tagline}.`,
        "",
        "🛍 Смотрите каталог, выбирайте размер и оформляйте заказ в пару нажатий.",
        "📦 О статусе заказа мы сообщим в этом чате.",
      ].join("\n"),
    helpCta: "Чтобы оформить заказ, откройте магазин 👇",
    ordersText: "📦 Статус ваших заказов можно посмотреть здесь:",
    adminOnly: "Эта команда только для администраторов магазина.",
    adminPanelText: "⚙️ Админ-панель:",
    fallback: "Здравствуйте! 👋 Чтобы сделать покупку, откройте магазин кнопкой ниже. Есть вопросы — /help",
    productView: "👀 Посмотреть и заказать",
    alreadyAdmin: "✅ Вы уже администратор.",
    linkUsed: "Эта ссылка уже использована.",
    linkInvalid: "Ссылка неверная или устарела. Используйте новую ссылку со страницы настройки.",
    ownerWelcome:
      "🎉 <b>Поздравляем! Вы — владелец магазина (администратор).</b>\n\nТеперь новые заказы и чеки будут приходить в этот чат — подтверждайте их прямо здесь.\n\nДля начала откройте админ-панель: укажите номер карты и добавьте товары.",
    inviteInvalid: "Ссылка-приглашение неверная или истекла. Попросите у владельца новую.",
    inviteOk: "✅ Вы стали администратором магазина! Теперь новые заказы будут приходить и вам.",
    adminAdded: (who) => `👤 ${who} добавлен(а) как администратор.`,
    receiptNoOrder: "Спасибо за фото! Но у вас нет заказа, ожидающего оплаты. Чтобы сделать заказ, откройте магазин.",
    receiptError: "Не удалось принять чек.",
    noPermission: "Нет доступа",
    tgError: "Ошибка Telegram",
    genericError: "Произошла ошибка",
    actionDone: {
      confirm_payment: "✅ Оплата подтверждена",
      reject_payment: "↩️ Чек отклонён",
      ship: "🚚 Передан курьеру",
      ready: "🏬 Готов к выдаче",
      complete: "🎉 Завершён",
      cancel: "❌ Отменён",
    },
    commands: { start: "Открыть магазин", orders: "Мои заказы", help: "Помощь и контакты", admin: "Админ-панель" },
    shortDescription: (s, t) => `${s} — ${t}`,
    description: (s, t) =>
      `🛍 ${s} — ${t}.\n\nСмотрите каталог, выбирайте размер и оформляйте заказ в пару нажатий. Статус заказа будем присылать сюда.\n\nНажмите «Start», чтобы начать 👇`,
    menuButton: "Магазин",
    c: {
      details: "📦 Посмотреть заказ",
      createdTitle: (n) => `✅ <b>Ваш заказ принят!</b> ${n}`,
      amount: (t) => `Сумма к оплате: <b>${t}</b>`,
      cardsTitle: "💳 Карта для оплаты:",
      afterCards: "После перевода загрузите фото чека в приложении или отправьте его в этот чат.",
      noCards: "Скоро свяжемся с вами и сообщим реквизиты для оплаты.",
      paymentPage: "💳 Страница оплаты",
      receipt: (n) => `🧾 ${n}: чек получен. Скоро проверим и сообщим.`,
      confirmed: (n) => `✅ ${n}: оплата подтверждена! Готовим ваш заказ.`,
      rejected: (n, note) =>
        `↩️ ${n}: чек не подтверждён.\n${note ? `Причина: ${note}\n` : ""}Пожалуйста, отправьте правильный чек или свяжитесь с нами.`,
      reupload: "🧾 Загрузить чек заново",
      shipping: (n) => `🚚 ${n}: заказ в пути! Курьер скоро с вами свяжется.`,
      ready: (n) => `🏬 ${n}: заказ готов, можно забирать!`,
      completed: (n) => `🎉 ${n}: заказ завершён. Спасибо за покупку!\nОцените товары и оставьте отзыв ⭐`,
      rate: "⭐ Оценить",
      cancelled: (n) => `❌ ${n}: заказ отменён.`,
      reason: (r) => `Причина: ${r}`,
      toShop: "🛍 Перейти в магазин",
    },
    a: {
      orderTitle: (n) => `🛍 <b>Заказ #${n}</b>`,
      courier: (a) => `🚚 Курьер: ${a}`,
      noAddress: "адрес не указан",
      map: "📍 Открыть на карте",
      pickup: "🏬 Самовывоз",
      items: "Товары",
      discount: (c) => (c ? `Скидка (${c})` : "Скидка"),
      delivery: "Доставка",
      free: "бесплатно",
      total: "Итого",
      rejectedNote: (n) => `↩️ Чек отклонён: ${n}`,
      cancelReason: (r) => `❌ Причина: ${r}`,
      statusLabel: "Статус",
      btn: {
        paid: "✅ Оплата получена",
        confirm: "✅ Подтвердить",
        reject: "↩️ Отклонить",
        cancel: "❌ Отменить",
        cancelYes: "❗ Да, отменить",
        cancelNo: "↩️ Нет, назад",
        ship: "🚚 Передан курьеру",
        ready: "🏬 Готов к выдаче",
        done: "🎉 Завершён",
        details: "📋 Подробнее",
      },
      receiptTitle: (n) => `🧾 <b>Чек · #${n}</b>`,
      sum: "Сумма",
    },
  },
};

const en: SrvDict = {
  err: {
    unauthorized: "Your session has expired. Close the app and open it again.",
    forbidden: "You don’t have permission for this action.",
    notFound: (w) =>
      ({ order: "Order not found.", product: "Product not found.", file: "File not found.", admin: "Admin not found.", message: "Message not found.", data: "Not found." })[w],
    badRequest: "Invalid data.",
    internal: "Server error. Please try again a bit later.",
    botNotConfigured: "The bot isn’t connected yet. The store owner needs to finish setup.",
    dbNotConfigured: "The database isn’t connected.",
    invalidJson: "Invalid request data.",
    phoneInvalid: "Invalid phone number. Example: +998 90 123 45 67",
    courierDisabled: "Courier delivery isn’t available right now.",
    pickupDisabled: "Store pickup isn’t available right now.",
    addressRequired: "Enter a delivery address or send your location.",
    tooManyOrders: "Too many orders. Please try again later.",
    onlyLeft: (t, n) => `Only ${n} of “${t}” left. Please update your cart.`,
    soldOut: (t) => `“${t}” is sold out. Please remove it from your cart.`,
    minOrder: (a) => `The minimum order amount is ${fmtMoney(a, "en")}.`,
    statusConflict: (s) => `Order status: “${st("en")(s)}”. This action isn’t available.`,
    shipCourierOnly: "This order is for store pickup.",
    readyPickupOnly: "This order is delivered by courier.",
    promoNotFound: "Promo code not found or inactive.",
    promoExpired: "This promo code has expired.",
    promoLimit: "This promo code has reached its usage limit.",
    promoMin: (a) => `This promo code applies to purchases of ${fmtMoney(a, "en")} or more.`,
    promoUsed: "You’ve already used this promo code.",
    promoEnter: "Enter a promo code.",
    cartEmpty: "Your cart is empty.",
    nameRequired: "Please enter your name.",
    phoneRequired: "Please enter your phone number.",
    receiptNotNeeded: "This order doesn’t need a receipt.",
    imageMissing: "No photo selected.",
    imageType: "Only JPG, PNG or WEBP images can be uploaded.",
    imageSize: "The photo must not exceed 4 MB.",
    ratingRequired: "Choose a rating (1–5 stars).",
    reviewOnlyPurchased: "You can only rate products you have bought and received.",
    tokenFormat: "Invalid token format. It looks like “123456789:AAH...” — copy it in full from the BotFather message.",
    tokenInvalid: "The token is invalid or revoked. Get a new token from BotFather.",
    ownerExists: "The store owner is already set. To reconnect the bot, use Admin panel → Settings → Bot.",
    telegram: (m) => `Telegram error: ${m}`,
    setupCodeMissing: "SETUP_CODE is not set on the server.",
    productTitleRequired: "Enter the product name.",
    categoryNameRequired: "Enter the category name.",
    bannerImageRequired: "Upload a banner photo.",
    promoCodeMin: "The code must be at least 3 characters long.",
    promoCodeChars: "The code may contain only Latin letters, digits, “-” and “_”.",
    promoValueRequired: "Enter the discount amount.",
    percentMax: "The percentage can’t exceed 100.",
    promoExists: "This promo code already exists.",
    broadcastTextRequired: "Enter the message text.",
    broadcastCaptionTooLong: "A message with a photo can have at most 1024 characters.",
    broadcastRunning: "The previous broadcast is still sending. Please wait until it finishes.",
    broadcastSendFailed: "Couldn’t send the message. Make sure you’ve sent /start to the bot.",
    storeNameRequired: "Enter the store name.",
    cardNumberInvalid: "The card number must have 16 digits.",
    deliveryMethodRequired: "At least one way to receive orders must be enabled.",
    cannotRemoveSelf: "You can’t remove yourself from admins.",
    cannotRemoveOwner: "The store owner can’t be removed.",
    invalidAction: "Invalid action.",
  },
  bot: {
    shopButton: "🛍 Open the store",
    ordersButton: "📦 My orders",
    adminButton: "⚙️ Admin panel",
    openAdmin: "⚙️ Open admin panel",
    viewShop: "🛍 View the store",
    welcome: (name, store, tagline) =>
      [
        `Hello${name ? `, ${name}` : ""}! 👋`,
        "",
        `<b>${store}</b> — ${tagline}.`,
        "",
        "🛍 Browse the catalog, pick your size and order in a few taps.",
        "📦 We’ll update you on your order status right here.",
      ].join("\n"),
    helpCta: "Open the store to place an order 👇",
    ordersText: "📦 You can check the status of your orders here:",
    adminOnly: "This command is for store admins only.",
    adminPanelText: "⚙️ Admin panel:",
    fallback: "Hello! 👋 Tap the button below to open the store. Questions? — /help",
    productView: "👀 View and order",
    alreadyAdmin: "✅ You are already an admin.",
    linkUsed: "This link has already been used.",
    linkInvalid: "The link is invalid or outdated. Use the new link from the setup page.",
    ownerWelcome:
      "🎉 <b>Congratulations! You are now the store owner (admin).</b>\n\nNew orders and receipts will arrive in this chat — you can confirm them right here.\n\nTo get started, open the admin panel: add your card number and your products.",
    inviteInvalid: "The invitation link is invalid or expired. Ask the store owner for a new one.",
    inviteOk: "✅ You are now a store admin! New orders will be sent to you too.",
    adminAdded: (who) => `👤 ${who} was added as an admin.`,
    receiptNoOrder: "Thanks for the photo! But you have no orders awaiting payment. Open the store to place an order.",
    receiptError: "Couldn’t accept the receipt.",
    noPermission: "No access",
    tgError: "Telegram error",
    genericError: "Something went wrong",
    actionDone: {
      confirm_payment: "✅ Payment confirmed",
      reject_payment: "↩️ Receipt rejected",
      ship: "🚚 Shipped",
      ready: "🏬 Ready for pickup",
      complete: "🎉 Completed",
      cancel: "❌ Cancelled",
    },
    commands: { start: "Open the store", orders: "My orders", help: "Help & contacts", admin: "Admin panel" },
    shortDescription: (s, t) => `${s} — ${t}`,
    description: (s, t) =>
      `🛍 ${s} — ${t}.\n\nBrowse the catalog, pick your size and order in a few taps. We’ll keep you posted on your order status here.\n\nTap “Start” to begin 👇`,
    menuButton: "Store",
    c: {
      details: "📦 View order",
      createdTitle: (n) => `✅ <b>Your order has been placed!</b> ${n}`,
      amount: (t) => `Amount to pay: <b>${t}</b>`,
      cardsTitle: "💳 Card for payment:",
      afterCards: "After the transfer, upload the receipt photo in the app or send it to this chat.",
      noCards: "We’ll contact you shortly with the payment details.",
      paymentPage: "💳 Payment page",
      receipt: (n) => `🧾 ${n}: we got your receipt. We’ll check it and let you know soon.`,
      confirmed: (n) => `✅ ${n}: payment confirmed! We’re preparing your order.`,
      rejected: (n, note) =>
        `↩️ ${n}: the receipt wasn’t accepted.\n${note ? `Reason: ${note}\n` : ""}Please send the correct receipt or contact us.`,
      reupload: "🧾 Upload the receipt again",
      shipping: (n) => `🚚 ${n}: your order is on the way! The courier will contact you soon.`,
      ready: (n) => `🏬 ${n}: your order is ready for pickup!`,
      completed: (n) => `🎉 ${n}: order completed. Thank you for shopping with us!\nPlease rate the products and leave a review ⭐`,
      rate: "⭐ Rate",
      cancelled: (n) => `❌ ${n}: the order was cancelled.`,
      reason: (r) => `Reason: ${r}`,
      toShop: "🛍 Go to the store",
    },
    a: {
      orderTitle: (n) => `🛍 <b>Order #${n}</b>`,
      courier: (a) => `🚚 Courier: ${a}`,
      noAddress: "no address given",
      map: "📍 Open in maps",
      pickup: "🏬 Store pickup",
      items: "Items",
      discount: (c) => (c ? `Discount (${c})` : "Discount"),
      delivery: "Delivery",
      free: "free",
      total: "Total",
      rejectedNote: (n) => `↩️ Receipt rejected: ${n}`,
      cancelReason: (r) => `❌ Reason: ${r}`,
      statusLabel: "Status",
      btn: {
        paid: "✅ Payment received",
        confirm: "✅ Confirm",
        reject: "↩️ Reject",
        cancel: "❌ Cancel",
        cancelYes: "❗ Yes, cancel it",
        cancelNo: "↩️ No, go back",
        ship: "🚚 Shipped",
        ready: "🏬 Ready for pickup",
        done: "🎉 Completed",
        details: "📋 Details",
      },
      receiptTitle: (n) => `🧾 <b>Receipt · #${n}</b>`,
      sum: "Amount",
    },
  },
};

const SRV: Record<Lang, SrvDict> = { uz, kaa, ru, en };

export function srv(lang: Lang): SrvDict {
  return SRV[lang] ?? uz;
}

export type ErrKey = keyof ErrDict;

/** Tarjimalari bor matn parametri (masalan, mahsulot nomi) — javob tilida tanlanadi */
export type LocalText = { __local: true; base: string; i18n?: Partial<Record<Lang, string | undefined>> };

export function localText(base: string, i18n?: Partial<Record<Lang, string | undefined>>): LocalText {
  return { __local: true, base, i18n };
}

function resolveParam(p: unknown, lang: Lang): unknown {
  if (p && typeof p === "object" && (p as LocalText).__local) {
    const lt = p as LocalText;
    return lt.i18n?.[lang]?.trim() || lt.base;
  }
  return p;
}

export function errText(lang: Lang, key: ErrKey, params: unknown[] = []): string {
  const v = srv(lang).err[key] as unknown;
  if (typeof v === "function") return (v as (...a: unknown[]) => string)(...params.map((p) => resolveParam(p, lang)));
  return String(v ?? srv(lang).err.badRequest);
}

export function isErrKey(x: unknown): x is ErrKey {
  return typeof x === "string" && x in uz.err;
}
