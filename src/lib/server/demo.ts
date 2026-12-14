import "server-only";
import { rawQuery } from "./db";

/**
 * Namuna (demo) ma'lumotlar. Ular FAQAT adminlarga ko'rinadi — mijozlar ko'rmaydi.
 * Admin panel → Bosh sahifadagi «Namuna mahsulotlarni o'chirish» tugmasi bilan bir bosishda o'chiriladi.
 */

type DemoProduct = {
  key: string;
  cat: string;
  title: string;
  description: string;
  price: number;
  oldPrice?: number;
  color: [string, string];
  images: string[];
  tags?: string[];
  sizes: [string, number][];
  group?: string;
  rating?: [number, number];
  sold?: number;
};

const CATEGORIES = [
  { key: "tee", name: "Futbolkalar", image: "/demo/tee-black.svg" },
  { key: "hoodie", name: "Xudi va svitshot", image: "/demo/hoodie-beige.svg" },
  { key: "pants", name: "Shimlar", image: "/demo/jeans-blue.svg" },
  { key: "dress", name: "Koʻylaklar", image: "/demo/dress-bordo.svg" },
  { key: "outer", name: "Ustki kiyim", image: "/demo/puffer-navy.svg" },
  { key: "acc", name: "Aksessuarlar", image: "/demo/cap-black.svg" },
];

const CLOTHES: [string, number][] = [
  ["S", 4],
  ["M", 7],
  ["L", 5],
  ["XL", 2],
];

const PRODUCTS: DemoProduct[] = [
  {
    key: "tee-black",
    cat: "tee",
    title: "Oversize futbolka «Basic»",
    description:
      "Qalin, yumshoq 100% paxta matosidan tikilgan erkin bichimli futbolka. Kundalik kiyinish uchun ideal — yuvilganda shaklini yoʻqotmaydi.\n\nMato: 100% paxta, 240 g/m²\nParvarish: 30°C da yuvish",
    price: 189000,
    oldPrice: 239000,
    color: ["Qora", "#111111"],
    images: ["/demo/tee-black.svg", "/demo/tee-black-2.svg"],
    tags: ["new"],
    sizes: CLOTHES,
    group: "tee",
    rating: [4.8, 12],
    sold: 34,
  },
  {
    key: "tee-white",
    cat: "tee",
    title: "Oversize futbolka «Basic»",
    description:
      "Qalin, yumshoq 100% paxta matosidan tikilgan erkin bichimli futbolka. Kundalik kiyinish uchun ideal — yuvilganda shaklini yoʻqotmaydi.\n\nMato: 100% paxta, 240 g/m²\nParvarish: 30°C da yuvish",
    price: 189000,
    oldPrice: 239000,
    color: ["Oq", "#F5F5F4"],
    images: ["/demo/tee-white.svg", "/demo/tee-white-2.svg"],
    sizes: [
      ["S", 3],
      ["M", 0],
      ["L", 6],
      ["XL", 1],
    ],
    group: "tee",
    rating: [4.7, 8],
    sold: 21,
  },
  {
    key: "hoodie-beige",
    cat: "hoodie",
    title: "Xudi «Urban» fleece",
    description:
      "Ichi yumshoq flisli issiq xudi. Kenguru choʻntak, qalin kapyushon va manjetlar. Kuz-qish mavsumi uchun eng qulay tanlov.\n\nMato: 80% paxta, 20% poliester",
    price: 349000,
    color: ["Bej", "#D8C3A5"],
    images: ["/demo/hoodie-beige.svg", "/demo/hoodie-beige-2.svg"],
    tags: ["hit"],
    sizes: CLOTHES,
    rating: [4.9, 21],
    sold: 58,
  },
  {
    key: "sweat-grey",
    cat: "hoodie",
    title: "Svitshot «Classic»",
    description: "Klassik bichimdagi svitshot. Ofis va kundalik uslubga birdek mos.\n\nMato: 70% paxta, 30% poliester",
    price: 279000,
    color: ["Kulrang", "#9CA3AF"],
    images: ["/demo/sweat-grey.svg", "/demo/sweat-grey-2.svg"],
    sizes: CLOTHES,
    rating: [4.6, 5],
    sold: 12,
  },
  {
    key: "jeans-blue",
    cat: "pants",
    title: "Mom jeans",
    description: "Baland belli, erkin bichimdagi denim shim. Har qanday futbolka va svitshot bilan oson moslashadi.\n\nMato: 100% paxta denim",
    price: 329000,
    color: ["Koʻk", "#3B82F6"],
    images: ["/demo/jeans-blue.svg", "/demo/jeans-blue-2.svg"],
    tags: ["hit"],
    sizes: [
      ["26", 2],
      ["28", 5],
      ["30", 4],
      ["32", 3],
    ],
    rating: [4.7, 16],
    sold: 40,
  },
  {
    key: "trousers-black",
    cat: "pants",
    title: "Klassik shim «Office»",
    description: "Toʻgʻri bichimli klassik shim. Ofis va tadbirlar uchun.\n\nMato: 65% poliester, 35% viskoza",
    price: 299000,
    color: ["Qora", "#111111"],
    images: ["/demo/trousers-black.svg", "/demo/trousers-black-2.svg"],
    sizes: [
      ["28", 3],
      ["30", 4],
      ["32", 4],
      ["34", 2],
    ],
    sold: 9,
  },
  {
    key: "dress-bordo",
    cat: "dress",
    title: "Midi koʻylak «Satin»",
    description: "Atlas matodan tikilgan nafis midi koʻylak. Bayram va kechki tadbirlar uchun.\n\nMato: 97% poliester, 3% elastan",
    price: 459000,
    oldPrice: 549000,
    color: ["Bordo", "#7B1E2B"],
    images: ["/demo/dress-bordo.svg", "/demo/dress-bordo-2.svg"],
    tags: ["new"],
    sizes: [
      ["XS", 2],
      ["S", 3],
      ["M", 3],
      ["L", 1],
    ],
    rating: [5, 6],
    sold: 15,
  },
  {
    key: "puffer-navy",
    cat: "outer",
    title: "Kurtka-puxovik «Nord»",
    description:
      "Yengil, ammo juda issiq qishki kurtka. Shamol va namlikdan himoya qiladi, −20°C gacha mos.\n\nToʻldiruvchi: ekopux\nUstki mato: suv oʻtkazmaydigan neylon",
    price: 899000,
    oldPrice: 1090000,
    color: ["Toʻq koʻk", "#1E3A5F"],
    images: ["/demo/puffer-navy.svg", "/demo/puffer-navy-2.svg"],
    tags: ["hit"],
    sizes: CLOTHES,
    rating: [4.9, 27],
    sold: 63,
  },
  {
    key: "trench-beige",
    cat: "outer",
    title: "Trench palto",
    description: "Klassik trench palto — kuz va bahor uchun nafis tanlov. Belbog' bilan.\n\nMato: 100% paxta gabardin",
    price: 749000,
    color: ["Bej", "#D8C3A5"],
    images: ["/demo/trench-beige.svg", "/demo/trench-beige-2.svg"],
    tags: ["new"],
    sizes: [
      ["S", 2],
      ["M", 2],
      ["L", 1],
    ],
    sold: 7,
  },
  {
    key: "cap-black",
    cat: "acc",
    title: "Kepka «Logo»",
    description: "Sozlanadigan orqa qismli paxta kepka. Barcha oʻlchamlarga mos.",
    price: 99000,
    color: ["Qora", "#111111"],
    images: ["/demo/cap-black.svg", "/demo/cap-black-2.svg"],
    sizes: [["", 15]],
    rating: [4.5, 4],
    sold: 18,
  },
  {
    key: "bag-beige",
    cat: "acc",
    title: "Shopper sumka",
    description: "Mustahkam kanvas matodan keng shopper sumka. Ichki choʻntagi bor.",
    price: 149000,
    oldPrice: 179000,
    color: ["Bej", "#D8C3A5"],
    images: ["/demo/bag-beige.svg", "/demo/bag-beige-2.svg"],
    sizes: [["", 9]],
    sold: 11,
  },
];

type Tr = Record<"kaa" | "ru" | "en", Record<string, string>>;

const CATEGORY_I18N: Record<string, Tr> = {
  Futbolkalar: { kaa: { name: "Futbolkalar" }, ru: { name: "Футболки" }, en: { name: "T-shirts" } },
  "Xudi va svitshot": { kaa: { name: "Xudi hám svitshot" }, ru: { name: "Худи и свитшоты" }, en: { name: "Hoodies & sweatshirts" } },
  Shimlar: { kaa: { name: "Shalbarlar" }, ru: { name: "Брюки и джинсы" }, en: { name: "Trousers & jeans" } },
  "Koʻylaklar": { kaa: { name: "Kóylekler" }, ru: { name: "Платья" }, en: { name: "Dresses" } },
  "Ustki kiyim": { kaa: { name: "Sırtqı kiyim" }, ru: { name: "Верхняя одежда" }, en: { name: "Outerwear" } },
  Aksessuarlar: { kaa: { name: "Aksessuarlar" }, ru: { name: "Аксессуары" }, en: { name: "Accessories" } },
};

const TEE: Tr = {
  kaa: {
    title: "Oversize futbolka «Basic»",
    description:
      "Qalıń, jumsaq 100% paxta gezlemeden tigilgen erkin pishimdegi futbolka. Kúndelikli kiyiniw ushın ideal — juwılǵanda formasın joǵaltpaydı.\n\nGezleme: 100% paxta, 240 g/m²\nKútim: 30°C ta juwıw",
  },
  ru: {
    title: "Футболка оверсайз «Basic»",
    description:
      "Футболка свободного кроя из плотного мягкого хлопка. Идеальна на каждый день — не теряет форму после стирки.\n\nСостав: 100% хлопок, 240 г/м²\nУход: стирка при 30°C",
  },
  en: {
    title: "Oversized T-shirt “Basic”",
    description:
      "A relaxed-fit tee made of thick, soft 100% cotton. Perfect for everyday wear — keeps its shape after washing.\n\nFabric: 100% cotton, 240 g/m²\nCare: machine wash at 30°C",
  },
};

const PRODUCT_I18N: Record<string, Tr> = {
  "tee-black": TEE,
  "tee-white": TEE,
  "hoodie-beige": {
    kaa: {
      title: "Xudi «Urban» flis",
      description:
        "Ishi jumsaq flisli jılı xudi. Kenguru qaltası, qalıń kapyushon hám manjetler. Gúz-qıs máwsimi ushın eń qolaylı tańlaw.\n\nGezleme: 80% paxta, 20% poliester",
    },
    ru: {
      title: "Худи «Urban» с флисом",
      description:
        "Тёплое худи с мягким флисом внутри. Карман-кенгуру, плотный капюшон и манжеты. Лучший выбор на осень и зиму.\n\nСостав: 80% хлопок, 20% полиэстер",
    },
    en: {
      title: "“Urban” fleece hoodie",
      description:
        "A warm hoodie with a soft fleece lining. Kangaroo pocket, thick hood and cuffs. The coziest choice for autumn and winter.\n\nFabric: 80% cotton, 20% polyester",
    },
  },
  "sweat-grey": {
    kaa: {
      title: "Svitshot «Classic»",
      description: "Klassik pishimdegi svitshot. Ofis hám kúndelikli stilge birdey sáykes keledi.\n\nGezleme: 70% paxta, 30% poliester",
    },
    ru: {
      title: "Свитшот «Classic»",
      description: "Свитшот классического кроя. Одинаково подходит для офиса и на каждый день.\n\nСостав: 70% хлопок, 30% полиэстер",
    },
    en: {
      title: "“Classic” sweatshirt",
      description: "A sweatshirt with a classic fit. Works equally well for the office and everyday wear.\n\nFabric: 70% cotton, 30% polyester",
    },
  },
  "jeans-blue": {
    kaa: {
      title: "Mom jinsı",
      description: "Biyik belli, erkin pishimdegi denim shalbar. Hár qanday futbolka hám svitshot menen ańsat úylesedi.\n\nGezleme: 100% paxta denim",
    },
    ru: {
      title: "Джинсы mom",
      description: "Джинсы свободного кроя с высокой посадкой. Легко сочетаются с любой футболкой и свитшотом.\n\nСостав: 100% хлопок (деним)",
    },
    en: { title: "Mom jeans", description: "High-waisted, relaxed-fit denim. Easy to pair with any tee or sweatshirt.\n\nFabric: 100% cotton denim" },
  },
  "trousers-black": {
    kaa: {
      title: "Klassik shalbar «Office»",
      description: "Tuwrı pishimdegi klassik shalbar. Ofis hám is-sharalar ushın.\n\nGezleme: 65% poliester, 35% viskoza",
    },
    ru: {
      title: "Классические брюки «Office»",
      description: "Классические брюки прямого кроя. Для офиса и мероприятий.\n\nСостав: 65% полиэстер, 35% вискоза",
    },
    en: {
      title: "“Office” classic trousers",
      description: "Straight-cut classic trousers for the office and special occasions.\n\nFabric: 65% polyester, 35% viscose",
    },
  },
  "dress-bordo": {
    kaa: {
      title: "Midi kóylek «Satin»",
      description: "Atlas gezlemeden tigilgen nápis midi kóylek. Bayram hám keshki is-sharalar ushın.\n\nGezleme: 97% poliester, 3% elastan",
    },
    ru: {
      title: "Платье миди «Satin»",
      description: "Изящное платье миди из атласа. Для праздников и вечерних мероприятий.\n\nСостав: 97% полиэстер, 3% эластан",
    },
    en: { title: "“Satin” midi dress", description: "An elegant satin midi dress for celebrations and evening events.\n\nFabric: 97% polyester, 3% elastane" },
  },
  "puffer-navy": {
    kaa: {
      title: "Kurtka-puxovik «Nord»",
      description:
        "Jeńil, biraq júdá jılı qısqı kurtka. Samal hám ızǵardan qorǵaydı, −20°C qa shekem sáykes.\n\nToltırıwshı: ekopux\nSırtqı gezleme: suw ótkermeytuǵın neylon",
    },
    ru: {
      title: "Пуховик «Nord»",
      description:
        "Лёгкая, но очень тёплая зимняя куртка. Защищает от ветра и влаги, подходит до −20°C.\n\nУтеплитель: экопух\nВерх: водоотталкивающий нейлон",
    },
    en: {
      title: "“Nord” puffer jacket",
      description:
        "A light yet very warm winter jacket. Protects from wind and moisture, suitable down to −20°C.\n\nFill: eco-down\nShell: water-repellent nylon",
    },
  },
  "trench-beige": {
    kaa: { title: "Trench palto", description: "Klassik trench palto — gúz hám báhár ushın nápis tańlaw. Belbaw menen.\n\nGezleme: 100% paxta gabardin" },
    ru: { title: "Тренч", description: "Классический тренч — элегантный выбор на осень и весну. С поясом.\n\nСостав: 100% хлопок (габардин)" },
    en: { title: "Trench coat", description: "A classic trench coat — an elegant choice for autumn and spring. Comes with a belt.\n\nFabric: 100% cotton gabardine" },
  },
  "cap-black": {
    kaa: { title: "Kepka «Logo»", description: "Artqı bólimi sazlanatuǵın paxta kepka. Barlıq ólshemlerge sáykes." },
    ru: { title: "Кепка «Logo»", description: "Хлопковая кепка с регулируемой застёжкой сзади. Подходит на любой размер." },
    en: { title: "“Logo” cap", description: "A cotton cap with an adjustable back strap. One size fits all." },
  },
  "bag-beige": {
    kaa: { title: "Shopper sumka", description: "Bekkem kanvas gezlemeden keń shopper sumka. Ishki qaltası bar." },
    ru: { title: "Сумка-шоппер", description: "Вместительный шоппер из прочного канваса. Есть внутренний карман." },
    en: { title: "Shopper tote bag", description: "A roomy shopper made of durable canvas, with an inner pocket." },
  },
};

const BANNER_I18N: Record<string, Tr> = {
  "/demo/banner-winter.svg": {
    kaa: { title: "Qısqı kolleksiya", subtitle: "Sırtqı kiyimlerge 20% ke shekem shegirme" },
    ru: { title: "Зимняя коллекция", subtitle: "Скидки до 20% на верхнюю одежду" },
    en: { title: "Winter collection", subtitle: "Up to 20% off outerwear" },
  },
  "/demo/banner-new.svg": {
    kaa: { title: "Jańa kelgenler", subtitle: "Hár kúni jańa modeller" },
    ru: { title: "Новинки", subtitle: "Новые модели каждый день" },
    en: { title: "New arrivals", subtitle: "New styles every day" },
  },
};

/** Namuna ma'lumotlarga tarjimalarni qo'shish (eski bazalar uchun ham, idempotent) */
export async function applyDemoTranslations(): Promise<void> {
  for (const [name, tr] of Object.entries(CATEGORY_I18N)) {
    await rawQuery("UPDATE categories SET i18n = $2::jsonb WHERE is_demo AND name = $1 AND i18n = '{}'::jsonb", [name, JSON.stringify(tr)]);
  }
  for (const [key, tr] of Object.entries(PRODUCT_I18N)) {
    await rawQuery(
      "UPDATE products SET i18n = $2::jsonb WHERE is_demo AND images->0->>'url' = $1 AND i18n = '{}'::jsonb",
      [`/demo/${key}.svg`, JSON.stringify(tr)],
    );
  }
  for (const [url, tr] of Object.entries(BANNER_I18N)) {
    await rawQuery("UPDATE banners SET i18n = $2::jsonb WHERE is_demo AND image->>'url' = $1 AND i18n = '{}'::jsonb", [url, JSON.stringify(tr)]);
  }
}

export async function seedDemoIfEmpty(): Promise<void> {
  const flag = await rawQuery<{ value: string }>("SELECT value FROM app_meta WHERE key = 'demo_seeded'");
  if (flag.length) return;
  const existing = await rawQuery<{ n: number }>("SELECT count(*)::int AS n FROM products");
  if ((existing[0]?.n ?? 0) > 0) {
    await rawQuery("INSERT INTO app_meta (key, value) VALUES ('demo_seeded', 'skipped') ON CONFLICT DO NOTHING");
    return;
  }
  const lock = await rawQuery<{ ok: boolean }>(
    "INSERT INTO app_meta (key, value) VALUES ('demo_seeded', 'yes') ON CONFLICT DO NOTHING RETURNING true AS ok",
  );
  if (!lock.length) return; // boshqa nusxa allaqachon boshlagan

  const catIds = new Map<string, number>();
  for (let i = 0; i < CATEGORIES.length; i++) {
    const c = CATEGORIES[i];
    const rows = await rawQuery<{ id: number }>(
      "INSERT INTO categories (name, image, sort, is_demo) VALUES ($1, $2::jsonb, $3, true) RETURNING id",
      [c.name, JSON.stringify({ url: c.image, w: 900, h: 1200 }), i],
    );
    catIds.set(c.key, rows[0].id);
  }
  const groupIds = new Map<string, number>();
  for (let i = 0; i < PRODUCTS.length; i++) {
    const p = PRODUCTS[i];
    const rows = await rawQuery<{ id: number }>(
      `INSERT INTO products (category_id, title, description, price, old_price, color_name, color_hex, images, tags,
         is_demo, sort, rating_avg, rating_count, sold_count, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9::text[], true, $10, $11, $12, $13, now() - ($14 || ' hours')::interval)
       RETURNING id`,
      [
        catIds.get(p.cat) ?? null,
        p.title,
        p.description,
        p.price,
        p.oldPrice ?? null,
        p.color[0],
        p.color[1],
        JSON.stringify(p.images.map((url) => ({ url, w: 900, h: 1200 }))),
        p.tags ?? [],
        PRODUCTS.length - i,
        p.rating?.[0] ?? 0,
        p.rating?.[1] ?? 0,
        p.sold ?? 0,
        String(i * 7),
      ],
    );
    const id = rows[0].id;
    if (p.group) {
      if (!groupIds.has(p.group)) groupIds.set(p.group, id);
      await rawQuery("UPDATE products SET group_id = $2 WHERE id = $1", [id, groupIds.get(p.group)]);
    }
    for (let j = 0; j < p.sizes.length; j++) {
      await rawQuery("INSERT INTO product_variants (product_id, size, stock, sort) VALUES ($1, $2, $3, $4)", [
        id,
        p.sizes[j][0],
        p.sizes[j][1],
        j,
      ]);
    }
  }
  const outer = catIds.get("outer");
  const tee = catIds.get("tee");
  await rawQuery(
    `INSERT INTO banners (image, title, subtitle, link, sort, is_demo) VALUES
     ($1::jsonb, 'Qishki kolleksiya', 'Ustki kiyimlarga 20% gacha chegirma', $2, 0, true),
     ($3::jsonb, 'Yangi kelganlar', 'Har kuni yangi modellar', $4, 1, true)`,
    [
      JSON.stringify({ url: "/demo/banner-winter.svg", w: 1200, h: 600 }),
      outer ? `category:${outer}` : null,
      JSON.stringify({ url: "/demo/banner-new.svg", w: 1200, h: 600 }),
      tee ? `category:${tee}` : null,
    ],
  );
  await rawQuery(
    `INSERT INTO app_meta (key, value) VALUES ('catalog_version', $1)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
    [Date.now().toString(36)],
  );
  await applyDemoTranslations();
  console.log("[demo] namuna maʼlumotlar qoʻshildi");
}
