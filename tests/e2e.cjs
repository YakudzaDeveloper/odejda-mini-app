/* eslint-disable */
// To'liq E2E sinov: Telegram oynasini taqlid qiluvchi "harness" ichida mini app'ni ochadi.
// Talab: lokal server (http://localhost:3000), mock Telegram (http://localhost:8081), Postgres.
// Ishga tushirish: node tests/e2e.cjs
const { chromium } = require("playwright");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const BASE = process.env.BASE_URL || "http://localhost:3000";
const MOCK = process.env.MOCK_URL || "http://localhost:8081";
const TOKEN = process.env.TEST_BOT_TOKEN || "7000000001:AAtest_token_for_local_testing_only_123";
const SETUP_CODE = process.env.TEST_SETUP_CODE || "test-setup-code";
const OUT = process.env.SHOTS_DIR || path.join(process.cwd(), "tests", "screenshots");
fs.mkdirSync(OUT, { recursive: true });

const OWNER = { id: 111111, first_name: "Azamat", last_name: "Saburbaev", username: "azamat_owner", language_code: "uz", allows_write_to_pm: true };
const CUSTOMER = { id: 222222, first_name: "Aziza", last_name: "Karimova", username: "aziza_k", language_code: "uz", allows_write_to_pm: true };
const CUSTOMER_RU = { id: 333333, first_name: "Иван", last_name: "Петров", username: "ivan_p", language_code: "ru", allows_write_to_pm: true };

const LIGHT = {
  bg_color: "#ffffff", text_color: "#000000", hint_color: "#8e8e93", link_color: "#007aff", button_color: "#007aff",
  button_text_color: "#ffffff", secondary_bg_color: "#efeff4", header_bg_color: "#f8f8f8", accent_text_color: "#007aff",
  section_bg_color: "#ffffff", section_header_text_color: "#6d6d72", subtitle_text_color: "#8e8e93", destructive_text_color: "#ff3b30",
  bottom_bar_bg_color: "#f2f2f2", section_separator_color: "#c8c7cc",
};
const DARK = {
  bg_color: "#000000", text_color: "#ffffff", hint_color: "#98989e", link_color: "#3e88f7", button_color: "#3e88f7",
  button_text_color: "#ffffff", secondary_bg_color: "#1c1c1d", header_bg_color: "#1a1a1a", accent_text_color: "#3e88f7",
  section_bg_color: "#2c2c2e", section_header_text_color: "#8d8e93", subtitle_text_color: "#98989e", destructive_text_color: "#eb5545",
  bottom_bar_bg_color: "#1d1d1d", section_separator_color: "#545458",
};

function initData(user) {
  const params = {
    auth_date: String(Math.floor(Date.now() / 1000)),
    query_id: "AAH" + crypto.randomBytes(6).toString("hex"),
    user: JSON.stringify(user),
  };
  const check = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join("\n");
  const secret = crypto.createHmac("sha256", "WebAppData").update(TOKEN).digest();
  const hash = crypto.createHmac("sha256", secret).update(check).digest("hex");
  return new URLSearchParams({ ...params, hash }).toString();
}

function harnessHtml(src, theme) {
  return `<!doctype html><html><head><meta name="viewport" content="width=390"><style>
  *{box-sizing:border-box} body{margin:0;background:${theme.bg_color};font-family:-apple-system,system-ui,sans-serif}
  #phone{width:390px;height:844px;display:flex;flex-direction:column;overflow:hidden;background:${theme.bg_color}}
  #hdr{height:52px;flex:none;display:flex;align-items:center;justify-content:space-between;padding:0 14px;color:${theme.text_color};font-size:16px;transition:background .2s}
  #hdr .l{color:${theme.link_color};min-width:84px} #hdr .r{min-width:84px;text-align:right;color:${theme.link_color};font-size:20px}
  #title{font-weight:600;text-align:center;line-height:1.1} #title small{display:block;font-weight:400;font-size:12px;color:${theme.hint_color}}
  iframe{border:0;width:390px;flex:1;display:block;background:${theme.bg_color}}
  #bar{display:none;flex:none;padding:8px 16px 28px;background:${theme.bottom_bar_bg_color}}
  #mb{width:100%;height:50px;border:0;border-radius:12px;font-size:17px;font-weight:600;display:flex;align-items:center;justify-content:center;gap:8px}
  .spin{width:18px;height:18px;border:2.5px solid currentColor;border-right-color:transparent;border-radius:50%;animation:s .8s linear infinite}@keyframes s{to{transform:rotate(1turn)}}
  </style></head><body><div id="phone">
  <div id="hdr"><span class="l" id="back">✕ Yopish</span><div id="title">Odejda Test<small>mini ilova</small></div><span class="r">⋯</span></div>
  <iframe id="app" src="${src}" allow="clipboard-write"></iframe>
  <div id="bar"><button id="mb"></button></div></div>
  <script>
  const app=document.getElementById('app'), bar=document.getElementById('bar'), mb=document.getElementById('mb'), back=document.getElementById('back'), hdr=document.getElementById('hdr');
  const theme=${JSON.stringify(theme)}; const store={}; window.__events=[];
  function send(t,d){app.contentWindow.postMessage(JSON.stringify({eventType:t,eventData:d||{}}),'*')}
  function vp(){send('viewport_changed',{height:app.clientHeight,width:390,is_expanded:true,is_state_stable:true})}
  mb.onclick=()=>send('main_button_pressed'); back.onclick=()=>{ if(back.dataset.on==='1') send('back_button_pressed') };
  window.addEventListener('message',e=>{let m;try{m=JSON.parse(e.data)}catch{return} if(!m||!m.eventType)return; const d=m.eventData||{}; window.__events.push(m.eventType);
    switch(m.eventType){
      case 'web_app_request_theme': send('theme_changed',{theme_params:theme}); break;
      case 'web_app_request_viewport': vp(); break;
      case 'web_app_request_safe_area': send('safe_area_changed',{top:0,bottom:0,left:0,right:0}); break;
      case 'web_app_request_content_safe_area': send('content_safe_area_changed',{top:0,bottom:0,left:0,right:0}); break;
      case 'web_app_setup_main_button': {
        const vis=!!d.is_visible && !!d.text; bar.style.display=vis?'block':'none';
        mb.style.background=d.color||theme.button_color; mb.style.color=d.text_color||theme.button_text_color; mb.style.opacity=d.is_active===false?.55:1;
        mb.innerHTML=(d.is_progress_visible?'<span class="spin"></span>':'')+(d.text||''); setTimeout(vp,0); break; }
      case 'web_app_setup_back_button': back.dataset.on=d.is_visible?'1':'0'; back.textContent=d.is_visible?'‹ Orqaga':'✕ Yopish'; break;
      case 'web_app_set_header_color': if(d.color) hdr.style.background=d.color; break;
      case 'web_app_open_popup': { const b=(d.buttons||[]).find(x=>x.type!=='cancel')||{}; setTimeout(()=>send('popup_closed',{button_id:b.id||'ok'}),50); break; }
      case 'web_app_request_write_access': send('write_access_requested',{status:'allowed'}); break;
      case 'web_app_invoke_custom_method': {
        let result=true; const p=d.params||{};
        if(d.method==='getStorageValues'){ result={}; (p.keys||[]).forEach(k=>result[k]=store[k]||'') }
        else if(d.method==='saveStorageValue'){ store[p.key]=p.value }
        else if(d.method==='getStorageKeys'){ result=Object.keys(store) }
        send('custom_method_invoked',{req_id:d.req_id,result}); break; }
    }
  });
  </script></body></html>`;
}

let browser;
const results = [];
function log(ok, name, extra = "") {
  results.push({ ok, name });
  console.log(`${ok ? "✅" : "❌"} ${name}${extra ? " — " + extra : ""}`);
}

async function openApp(user, appPath = "/", theme = LIGHT) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("   [pageerror]", e.message));
  const hash = `#tgWebAppData=${encodeURIComponent(initData(user))}&tgWebAppVersion=9.1&tgWebAppPlatform=ios&tgWebAppThemeParams=${encodeURIComponent(JSON.stringify(theme))}`;
  await page.setContent(harnessHtml(`${BASE}${appPath}${hash}`, theme));
  const frame = page.frameLocator("#app");
  const api = {
    page,
    frame,
    ctx,
    async shot(name) {
      await page.waitForTimeout(450);
      await page.locator("#phone").screenshot({ path: path.join(OUT, `${name}.png`) });
    },
    async main() {
      await page.locator("#bar").waitFor({ state: "visible", timeout: 8000 });
      await page.locator("#mb").click();
    },
    async mainText() {
      return (await page.locator("#mb").textContent()) || "";
    },
    async back() {
      await page.locator("#back").click();
    },
    appFrame() {
      return page.frames().find((f) => f.url().startsWith(BASE));
    },
    async goto(p) {
      const f = api.appFrame();
      await f.evaluate((to) => {
        window.location.href = to;
      }, p);
      await page.waitForTimeout(400);
    },
    /** Birinchi ochilishdagi til tanlash oynasi chiqsa — tilni tanlaydi */
    async pickLanguage(name, shotName) {
      const sheet = frame.getByRole("dialog");
      await sheet.waitFor({ timeout: 15000 });
      await page.waitForTimeout(450);
      if (shotName) await api.shot(shotName);
      await sheet.getByRole("button", { name: new RegExp(name) }).click();
      await sheet.waitFor({ state: "detached", timeout: 5000 });
    },
    close: () => ctx.close(),
  };
  return api;
}

async function mockCalls() {
  return (await fetch(`${MOCK}/__calls`)).json();
}

async function webhook(update, secret) {
  const res = await fetch(`${BASE}/api/telegram/webhook`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": secret },
    body: JSON.stringify(update),
  });
  return res.status;
}

async function apiAs(user, p, opts = {}) {
  const res = await fetch(`${BASE}${p}`, {
    method: opts.method || (opts.body ? "POST" : "GET"),
    headers: { authorization: `tma ${initData(user)}`, ...(opts.body ? { "content-type": "application/json" } : {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`${p}: ${res.status} ${JSON.stringify(data)}`);
  return data;
}

let upd = 1;
const msg = (from, text) => ({ update_id: upd++, message: { message_id: upd, from: { ...from, is_bot: false }, chat: { id: from.id, type: "private" }, date: Math.floor(Date.now() / 1000), text } });

(async () => {
  browser = await chromium.launch();
  await fetch(`${MOCK}/__reset`);

  // Test uchun PNG rasm (chek va mahsulot rasmi)
  const imgPage = await browser.newPage({ viewport: { width: 600, height: 800 } });
  await imgPage.setContent(`<body style="margin:0"><img src="${BASE}/demo/hoodie-beige.svg" style="width:600px;height:800px;display:block"></body>`);
  await imgPage.waitForTimeout(500);
  const productPng = path.join(OUT, "_product.png");
  await imgPage.screenshot({ path: productPng });
  await imgPage.setContent(`<div style="width:600px;height:800px;background:#fff;font:28px sans-serif;padding:40px"><h1>CHEK</h1><p>Click · 8600 **** 1234</p><p>Summa: 270 000 soʻm</p><p>Holat: Muvaffaqiyatli ✅</p></div>`);
  const receiptPng = path.join(OUT, "_receipt.png");
  await imgPage.screenshot({ path: receiptPng });
  await imgPage.close();

  // 1. Setup sahifasi
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    const p = await ctx.newPage();
    await p.goto(`${BASE}/setup?code=wrong`);
    await p.getByText("Havola notoʻgʻri").waitFor({ timeout: 15000 });
    log(true, "Setup: notoʻgʻri kod rad etildi");
    await p.goto(`${BASE}/setup?code=${SETUP_CODE}`);
    await p.getByText("Bot tokenini kiriting").waitFor({ timeout: 15000 });
    await p.waitForTimeout(600);
    await p.screenshot({ path: path.join(OUT, "01-setup-token.png") });
    await p.getByPlaceholder("Tokenni shu yerga qoʻying").fill("123:bad-token-which-is-long-enough-1234567");
    await p.getByRole("button", { name: "Botni ulash" }).click();
    await p.waitForTimeout(800);
    await p.getByPlaceholder("Tokenni shu yerga qoʻying").fill(TOKEN);
    await p.getByRole("button", { name: "Botni ulash" }).click();
    await p.getByText("Oʻzingizni admin qiling").waitFor({ timeout: 15000 });
    await p.screenshot({ path: path.join(OUT, "02-setup-claim.png") });
    log(true, "Setup: bot ulandi");
    const status = await (await fetch(`${BASE}/api/setup?code=${SETUP_CODE}`)).json();
    const calls = await mockCalls();
    const wh = calls.find((c) => c.method === "setWebhook");
    const secret = wh.params.secret_token;
    log(!!wh && wh.params.url.endsWith("/api/telegram/webhook"), "Setup: setWebhook chaqirildi", wh?.params.url);
    log(calls.some((c) => c.method === "setChatMenuButton"), "Setup: menyu tugmasi oʻrnatildi");
    const claim = status.claimLink.split("start=")[1];
    log((await webhook(msg({ id: 999, first_name: "Begona" }, "/start owner_wrongcode"), secret)) === 200, "Webhook: notoʻgʻri kod");
    log((await webhook(msg(OWNER, `/start ${claim}`), "bad-secret")) === 401, "Webhook: notoʻgʻri secret rad etildi");
    await webhook(msg(OWNER, `/start ${claim}`), secret);
    await webhook(msg(CUSTOMER, "/start"), secret);
    const c2 = await mockCalls();
    log(c2.some((c) => c.method === "sendMessage" && c.params.chat_id === OWNER.id && /Tabriklaymiz/.test(c.params.text)), "Bot: egasi admin boʻldi");
    log(c2.some((c) => c.method === "sendMessage" && c.params.chat_id === CUSTOMER.id && /Assalomu alaykum/.test(c.params.text)), "Bot: mijozga salom xabari");
    await p.reload();
    await p.getByText("Hammasi tayyor").waitFor({ timeout: 15000 });
    await p.waitForTimeout(600);
    await p.screenshot({ path: path.join(OUT, "03-setup-done.png") });
    await ctx.close();
    global.SECRET = secret;
  }

  // 2. Egasi: bosh sahifa (namuna mahsulotlar faqat adminga)
  let owner = await openApp(OWNER, "/");
  await owner.pickLanguage("Oʻzbekcha", "04a-language-picker");
  log(true, "Til: birinchi ochilishda til tanlash oynasi chiqdi");
  await owner.frame.getByText("Namuna rejimi").waitFor({ timeout: 20000 });
  await owner.frame.getByText("Barcha mahsulotlar").waitFor();
  await owner.shot("04-home-admin-demo");
  log(true, "Admin: namuna mahsulotlar koʻrinadi");

  // 3. Mijoz: namunalar ko'rinmaydi
  let customer = await openApp(CUSTOMER, "/");
  await customer.pickLanguage("Oʻzbekcha");
  await customer.frame.getByText("Tez orada yangi kolleksiya").waitFor({ timeout: 20000 });
  await customer.shot("05-home-customer-empty");
  log(true, "Mijoz: namunalar koʻrinmaydi (boʻsh holat)");
  await customer.close();

  // 4. Admin panel
  await owner.goto("/admin");
  await owner.frame.getByText("Doʻkonni ishga tushirish").waitFor({ timeout: 15000 });
  await owner.shot("06-admin-dashboard");
  log(true, "Admin: boshqaruv paneli");

  // 5. Sozlamalar: karta, telefon, manzil
  await owner.goto("/admin/settings");
  await owner.frame.getByText("Toʻlov (kartaga oʻtkazma)").waitFor({ timeout: 15000 });
  await owner.frame.getByRole("button", { name: "Karta qoʻshish" }).click();
  await owner.frame.getByPlaceholder("8600 1234 5678 9012").fill("8600123412341234");
  await owner.frame.getByPlaceholder("Karta egasi (masalan: ALIYEV ALI)").fill("AZAMAT SABURBAEV");
  await owner.frame.getByPlaceholder("+998 90 123 45 67").fill("+998 90 111 22 33");
  await owner.frame.getByPlaceholder("Toshkent, Chilonzor tumani, ...").fill("Toshkent, Chilonzor tumani, 9-kvartal, 12-uy");
  await owner.frame.getByPlaceholder("username").fill("odejda_admin");
  await owner.page.waitForTimeout(300);
  await owner.shot("07-admin-settings");
  await owner.main();
  await owner.frame.getByText("Sozlamalar saqlandi").waitFor({ timeout: 10000 });
  log(true, "Admin: sozlamalar saqlandi (karta)");

  // 6. Mahsulot qo'shish (UI orqali, rasm yuklash bilan)
  await owner.goto("/admin/products/new");
  await owner.frame.getByText("Yangi mahsulot").waitFor({ timeout: 15000 });
  const fileInput = owner.frame.locator('input[type="file"][multiple]');
  await fileInput.setInputFiles(productPng);
  await owner.frame.getByText("Asosiy").waitFor({ timeout: 20000 });
  await owner.frame.getByPlaceholder("Masalan: Oversize futbolka").fill("Xudi «Street» oversize");
  await owner.frame.locator("select").first().selectOption({ label: "Xudi va svitshot" });
  const money = owner.frame.locator('input[inputmode="numeric"]');
  await money.nth(0).fill("269000");
  await money.nth(1).fill("329000");
  await owner.frame.getByRole("button", { name: "+ Kiyim" }).click();
  await owner.frame.getByRole("button", { name: "Bej", exact: true }).click();
  await owner.frame.getByPlaceholder("Mato, bichim, parvarish, model boʻyi va kiygan oʻlchami...").fill("Ichi yumshoq flisli, keng bichimli xudi. Mato: 80% paxta, 20% poliester.");
  await owner.shot("08-admin-product-form");
  await owner.main();
  await owner.frame.getByText("Mahsulot qoʻshildi").waitFor({ timeout: 15000 });
  await owner.frame.getByText("Tahrirlash").waitFor({ timeout: 15000 });
  log(true, "Admin: mahsulot UI orqali qoʻshildi (rasm bilan)");

  // Qo'shimcha haqiqiy mahsulotlar va promokod (API orqali)
  const cats = (await apiAs(OWNER, "/api/admin/categories")).categories;
  const catId = (n) => cats.find((c) => c.name === n)?.id ?? null;
  const add = (b) => apiAs(OWNER, "/api/admin/products", { body: b });
  await add({ title: "Klassik futbolka", description: "100% paxta, yumshoq va nafas oladigan mato.", categoryId: catId("Futbolkalar"), price: 149000, oldPrice: null, colorName: "Qora", colorHex: "#111111", images: [{ url: "/demo/tee-black.svg", w: 900, h: 1200 }, { url: "/demo/tee-black-2.svg", w: 900, h: 1200 }], tags: ["new"], isActive: true, variants: [{ size: "S", stock: 5 }, { size: "M", stock: 2 }, { size: "L", stock: 0 }] });
  await add({ title: "Kurtka-puxovik «Nord»", description: "−20°C gacha issiq, suv oʻtkazmaydigan.", categoryId: catId("Ustki kiyim"), price: 849000, oldPrice: 999000, colorName: "Toʻq koʻk", colorHex: "#1E3A5F", images: [{ url: "/demo/puffer-navy.svg", w: 900, h: 1200 }], tags: ["hit"], isActive: true, variants: [{ size: "M", stock: 3 }, { size: "L", stock: 4 }] });
  await add({ title: "Midi koʻylak «Satin»", description: "Atlas matodan nafis koʻylak.", categoryId: catId("Koʻylaklar"), price: 459000, oldPrice: null, colorName: "Bordo", colorHex: "#7B1E2B", images: [{ url: "/demo/dress-bordo.svg", w: 900, h: 1200 }], tags: [], isActive: true, variants: [{ size: "S", stock: 2 }, { size: "M", stock: 2 }] });
  await apiAs(OWNER, "/api/admin/promos", { body: { code: "YANGI10", kind: "percent", value: 10, minTotal: 0, maxUses: null, perUserLimit: 1, expiresAt: null, isActive: true } });
  log(true, "Admin: qoʻshimcha mahsulotlar va promokod");
  await owner.close();

  // 7. Mijoz xaridi
  customer = await openApp(CUSTOMER, "/");
  await customer.frame.getByText("Barcha mahsulotlar").waitFor({ timeout: 20000 });
  await customer.page.waitForTimeout(800);
  await customer.shot("09-home-customer");
  log(true, "Mijoz: bosh sahifa");

  await customer.frame.getByText("Xudi «Street» oversize").first().click();
  await customer.frame.getByText("Oʻlcham:").waitFor({ timeout: 10000 });
  await customer.page.waitForTimeout(500);
  await customer.shot("10-product");
  const t1 = await customer.mainText();
  log(/Savatga qoʻshish/.test(t1), "Mahsulot: MainButton matni", t1);
  await customer.main(); // o'lcham tanlanmagan — ogohlantirish
  await customer.frame.getByText("Avval oʻlchamni tanlang").waitFor({ timeout: 5000 });
  log(true, "Mahsulot: oʻlchamsiz qoʻshib boʻlmaydi");
  await customer.frame.getByRole("button", { name: "M", exact: true }).click();
  await customer.main();
  await customer.frame.getByText("Savatga qoʻshildi").waitFor({ timeout: 5000 });
  await customer.page.waitForTimeout(400);
  log(/Savatga oʻtish/.test(await customer.mainText()), "Mahsulot: savatga qoʻshildi, tugma «Savatga oʻtish»");
  await customer.shot("11-product-added");

  await customer.back();
  await customer.frame.getByText("Klassik futbolka").first().click();
  await customer.frame.getByRole("button", { name: "M", exact: true }).click();
  await customer.main();
  await customer.page.waitForTimeout(300);
  await customer.main(); // savatga o'tish
  await customer.frame.getByText("Rasmiylashtirish").first().waitFor({ timeout: 10000 });
  await customer.frame.getByRole("button", { name: "Promokod bormi?" }).click();
  await customer.frame.getByPlaceholder("PROMOKOD").fill("YANGI10");
  await customer.frame.getByRole("button", { name: "Qoʻllash" }).click();
  await customer.frame.getByText(/Promokod qoʻllandi/).waitFor({ timeout: 10000 });
  await customer.page.waitForTimeout(400);
  await customer.shot("12-cart");
  log(true, "Savat: promokod qoʻllandi");

  await customer.frame.getByRole("button", { name: "Rasmiylashtirish" }).click();
  await customer.frame.getByText("Qabul qiluvchi").waitFor({ timeout: 10000 });
  await customer.frame.getByPlaceholder("+998 (90) 123-45-67").fill("901234567");
  await customer.frame.getByPlaceholder("Tuman, koʻcha, uy, xonadon, moʻljal").fill("Yunusobod 4-mavze, 15-uy, 32-xonadon");
  await customer.page.waitForTimeout(300);
  await customer.shot("13-checkout");
  await customer.main();
  await customer.frame.getByText("Buyurtma qabul qilindi!").waitFor({ timeout: 15000 });
  await customer.page.waitForTimeout(500);
  await customer.shot("14-order-payment");
  log(true, "Buyurtma yaratildi, toʻlov sahifasi");

  const orders = (await apiAs(CUSTOMER, "/api/orders")).orders;
  const order = orders[0];
  log(order.total === 418000 - 41800 + 30000, "Buyurtma summasi toʻgʻri (promokod −10% va yetkazish 30 000)", String(order.total));
  await new Promise((r) => setTimeout(r, 800));
  let calls = await mockCalls();
  log(calls.some((c) => c.method === "sendMessage" && c.params.chat_id === OWNER.id && /Buyurtma #/.test(c.params.text)), "Bot: adminga yangi buyurtma xabari");
  log(calls.some((c) => c.method === "sendMessage" && c.params.chat_id === CUSTOMER.id && /qabul qilindi/.test(c.params.text)), "Bot: mijozga tasdiq xabari");

  // Chek yuklash
  await customer.frame.locator('input[type="file"]').first().setInputFiles(receiptPng);
  await customer.frame.getByText("Chekingiz tekshirilmoqda").waitFor({ timeout: 15000 });
  await customer.page.waitForTimeout(400);
  await customer.shot("15-order-receipt-sent");
  await new Promise((r) => setTimeout(r, 800));
  calls = await mockCalls();
  const photo = calls.find((c) => c.method === "sendPhoto" && String(c.params.chat_id) === String(OWNER.id));
  log(!!photo, "Bot: chek adminga rasm boʻlib bordi");

  // Admin Telegram'dagi tugmani bosadi: to'lovni tasdiqlash
  await webhook(
    { update_id: upd++, callback_query: { id: "cb1", from: { ...OWNER, is_bot: false }, message: { message_id: 101, chat: { id: OWNER.id, type: "private" }, date: 0 }, data: `o:${order.id}:paid` } },
    global.SECRET,
  );
  const afterPaid = (await apiAs(CUSTOMER, `/api/orders/${order.id}`)).order;
  log(afterPaid.status === "confirmed", "Telegram tugmasi: toʻlov tasdiqlandi", afterPaid.status);
  calls = await mockCalls();
  log(calls.some((c) => c.method === "sendMessage" && c.params.chat_id === CUSTOMER.id && /tasdiqlandi/.test(c.params.text)), "Bot: mijozga «toʻlov tasdiqlandi»");
  log(calls.some((c) => c.method === "answerCallbackQuery"), "Bot: callback javobi");

  // 8. Admin: buyurtma sahifasi
  owner = await openApp(OWNER, `/admin/orders/${order.id}`);
  await owner.frame.getByText("Yoʻlga chiqdi").waitFor({ timeout: 15000 });
  await owner.shot("16-admin-order");
  await owner.frame.getByRole("button", { name: /Yoʻlga chiqdi/ }).click();
  await owner.frame.getByText(/Holat yangilandi/).waitFor({ timeout: 10000 });
  await owner.page.waitForTimeout(400);
  await owner.frame.getByRole("button", { name: /Yakunlandi/ }).click();
  await owner.page.waitForTimeout(1200);
  const done = (await apiAs(CUSTOMER, `/api/orders/${order.id}`)).order;
  log(done.status === "completed", "Admin: buyurtma yakunlandi", done.status);

  // 9. Mijoz: baho qoldirish
  await customer.goto(`/orders/${order.id}`);
  await customer.frame.getByText("Mahsulotlarni baholang").waitFor({ timeout: 15000 });
  await customer.frame.getByRole("button", { name: "5 yulduz" }).first().click();
  await customer.frame.getByPlaceholder(/Mahsulot sizga yoqdimi/).first().fill("Juda yoqdi! Oʻlchami aynan mos keldi, mato sifatli.");
  await customer.frame.getByRole("button", { name: "Bahoni yuborish" }).first().click();
  await customer.frame.getByText("Rahmat! Bahoyingiz saqlandi.").waitFor({ timeout: 10000 });
  await customer.shot("17-order-review");
  log(true, "Mijoz: baho qoldirildi");

  // Ombor: M o'lchamidan 1 ta kamaygan bo'lishi kerak
  const cat = await (await fetch(`${BASE}/api/catalog?t=${Date.now()}`)).json();
  const hoodie = cat.products.find((p) => p.title === "Xudi «Street» oversize");
  const m = hoodie?.variants.find((v) => v.size === "M");
  log(m && m.stock === 0, "Ombor: buyurtmadan keyin qoldiq kamaydi", `M=${m?.stock}`);
  log(hoodie?.ratingCount === 1 && hoodie?.ratingAvg === 5, "Reyting yangilandi", `${hoodie?.ratingAvg} (${hoodie?.ratingCount})`);

  // 10. Admin statistika va mahsulotlar
  await owner.goto("/admin");
  await owner.frame.getByText("Bugungi tushum").waitFor({ timeout: 15000 });
  await owner.page.waitForTimeout(600);
  await owner.shot("18-admin-dashboard-after");
  await owner.goto("/admin/products");
  await owner.frame.getByText("Xudi «Street» oversize").first().waitFor({ timeout: 15000 });
  await owner.shot("19-admin-products");
  await owner.goto("/admin/orders?group=done");
  await owner.page.waitForTimeout(1200);
  await owner.shot("20-admin-orders");
  await owner.close();

  // 11. Katalog qidiruv va qorong'i rejim
  await customer.goto("/catalog");
  await customer.frame.getByPlaceholder(/Qidirish/).fill("kurtka");
  await customer.page.waitForTimeout(900);
  await customer.shot("21-catalog-search");
  await customer.close();

  const dark = await openApp(CUSTOMER, "/", DARK);
  await dark.frame.getByText("Barcha mahsulotlar").waitFor({ timeout: 20000 });
  await dark.page.waitForTimeout(800);
  await dark.shot("22-home-dark");
  await dark.frame.getByText("Kurtka-puxovik «Nord»").first().click();
  await dark.frame.getByText("Oʻlcham:").waitFor({ timeout: 10000 });
  await dark.page.waitForTimeout(500);
  await dark.shot("23-product-dark");
  await dark.goto("/profile");
  await dark.page.waitForTimeout(800);
  await dark.shot("24-profile-dark");
  await dark.close();

  // 12. Ko'p tillilik: admin mahsulotga ruscha nom kiritadi
  owner = await openApp(OWNER, "/admin/products");
  await owner.frame.getByText("Klassik futbolka").first().click();
  await owner.frame.getByText("Tahrirlash").waitFor({ timeout: 15000 });
  await owner.frame.getByRole("button", { name: /Boshqa tillarda/ }).click();
  await owner.frame.getByRole("button", { name: "Русский", exact: true }).click();
  await owner.frame.getByPlaceholder("Klassik futbolka").fill("Классическая футболка");
  await owner.frame.getByRole("button", { name: "English", exact: true }).click();
  await owner.frame.getByPlaceholder("Klassik futbolka").fill("Classic T-shirt");
  await owner.page.waitForTimeout(300);
  await owner.shot("25-admin-translations");
  await owner.main();
  await owner.frame.getByText("Saqlandi").first().waitFor({ timeout: 10000 });
  log(true, "Admin: mahsulot nomi rus va ingliz tiliga tarjima qilindi");
  await owner.close();

  // 13. Rus tilidagi mijoz: bot salomi, til oynasi, ruscha interfeys
  await webhook(msg(CUSTOMER_RU, "/start"), global.SECRET);
  calls = await mockCalls();
  log(
    calls.some((c) => c.method === "sendPhoto" || c.method === "sendMessage" ? String(c.params.chat_id) === String(CUSTOMER_RU.id) && /Здравствуйте/.test(c.params.caption || c.params.text || "") : false),
    "Bot: rus tilidagi foydalanuvchiga ruscha salom",
  );
  const ru = await openApp(CUSTOMER_RU, "/");
  await ru.frame.getByText("Выберите язык").waitFor({ timeout: 20000 });
  log(true, "Til oynasi foydalanuvchi tilida (ruscha) ochildi");
  await ru.pickLanguage("Русский");
  await ru.frame.getByText("Все товары").waitFor({ timeout: 15000 });
  await ru.page.waitForTimeout(600);
  await ru.shot("26-home-ru");
  log(true, "Interfeys: ruscha");
  await ru.frame.getByText("Классическая футболка").first().click();
  await ru.frame.getByText("Размер:").waitFor({ timeout: 10000 });
  await ru.page.waitForTimeout(400);
  const ruBtn = await ru.mainText();
  log(/В корзину/.test(ruBtn) && /сум/.test(ruBtn), "Mahsulot sahifasi ruscha (tarjima qilingan nom, сум)", ruBtn);
  await ru.shot("27-product-ru");
  await ru.main();
  await ru.frame.getByText("Сначала выберите размер").waitFor({ timeout: 5000 });
  log(true, "Ruscha ogohlantirish (oʻlcham tanlanmagan)");

  // Server xatolari tanlangan tilda
  const promoRes = await fetch(`${BASE}/api/promo`, {
    method: "POST",
    headers: { authorization: `tma ${initData(CUSTOMER_RU)}`, "content-type": "application/json", "x-lang": "ru" },
    body: JSON.stringify({ code: "NOPE", subtotal: 100000 }),
  });
  const promoErr = await promoRes.json();
  log(/Промокод не найден/.test(promoErr?.error?.message || ""), "API xatosi ruscha", promoErr?.error?.message);

  // Ruscha mijoz buyurtma beradi — bot xabarlari ruscha
  const ruCat = await (await fetch(`${BASE}/api/catalog?t=${Date.now()}`)).json();
  const tee = ruCat.products.find((p) => p.title === "Klassik futbolka");
  const teeS = tee.variants.find((v) => v.size === "S");
  await fetch(`${MOCK}/__reset`);
  await apiAs(CUSTOMER_RU, "/api/orders", {
    body: { items: [{ variantId: teeS.id, qty: 1 }], name: "Иван Петров", phone: "+998901112233", deliveryType: "pickup", address: null, location: null, comment: null, promoCode: null },
  });
  await new Promise((r) => setTimeout(r, 800));
  calls = await mockCalls();
  log(
    calls.some((c) => c.method === "sendMessage" && String(c.params.chat_id) === String(CUSTOMER_RU.id) && /Ваш заказ принят/.test(c.params.text)),
    "Bot: buyurtma xabari mijozga ruscha",
  );
  log(
    calls.some((c) => c.method === "sendMessage" && String(c.params.chat_id) === String(OWNER.id) && /Buyurtma #/.test(c.params.text)),
    "Bot: admin xabari admin tilida (oʻzbekcha)",
  );

  // Profil orqali tilni almashtirish: qoraqalpoqcha, keyin inglizcha
  await ru.goto("/profile");
  await ru.frame.getByText("Язык").click();
  await ru.frame.getByRole("dialog").getByRole("button", { name: /Qaraqalpaqsha/ }).click();
  await ru.goto("/");
  await ru.frame.getByText("Barlıq tovarlar").waitFor({ timeout: 15000 });
  await ru.page.waitForTimeout(600);
  await ru.shot("28-home-kaa");
  log(true, "Interfeys: qaraqalpaqcha");
  await ru.goto("/profile");
  await ru.frame.getByText("Til", { exact: true }).click();
  await ru.page.waitForTimeout(400);
  await ru.shot("29-language-switch");
  await ru.frame.getByRole("dialog").getByRole("button", { name: /English/ }).click();
  await ru.goto("/cart");
  await ru.page.waitForTimeout(800);
  await ru.goto("/catalog");
  await ru.frame.getByPlaceholder(/Search:/).fill("футболка");
  await ru.page.waitForTimeout(900);
  await ru.frame.getByText("Classic T-shirt").first().waitFor({ timeout: 10000 });
  log(true, "Qidiruv: ruscha soʻz bilan inglizcha interfeysda topildi");
  await ru.shot("30-catalog-en");
  await ru.goto("/orders");
  await ru.frame.getByText("My orders").waitFor({ timeout: 15000 });
  await ru.page.waitForTimeout(600);
  await ru.shot("31-orders-en");
  log(true, "Interfeys: inglizcha");
  const langNow = await apiAs(CUSTOMER_RU, "/api/session", { body: {} });
  log(langNow.lang === "en", "Server: tanlangan til saqlandi", langNow.lang);
  await ru.close();

  await browser.close();
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} tekshiruv muvaffaqiyatli`);
  process.exit(failed.length ? 1 : 0);
})().catch(async (err) => {
  console.error("❌ XATO:", err);
  try {
    await browser?.close();
  } catch {}
  process.exit(1);
});
