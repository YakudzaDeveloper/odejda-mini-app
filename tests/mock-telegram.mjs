// Lokal sinov uchun Telegram Bot API'ning soxta (mock) serveri.
// Ishga tushirish: TEST_BOT_TOKEN=... node tests/mock-telegram.mjs  (port 8081)
import { createServer } from "node:http";

const PORT = Number(process.env.MOCK_TG_PORT || 8081);
const TOKEN = process.env.TEST_BOT_TOKEN || "7000000001:AAtest_token_for_local_testing_only_123";
const calls = [];
let msgId = 100;
let webhookUrl = "";

// 1x1 kulrang JPEG (getFile orqali yuklab olish uchun)
const JPEG = Buffer.from(
  "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==",
  "base64",
);

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const buf = Buffer.concat(chunks);
  const type = req.headers["content-type"] || "";
  if (type.includes("application/json")) {
    try {
      return JSON.parse(buf.toString("utf8") || "{}");
    } catch {
      return {};
    }
  }
  if (type.includes("multipart/form-data")) {
    // Oddiy tahlil: faqat matnli maydonlarni olamiz
    const boundary = type.split("boundary=")[1];
    const out = { _multipart: true, _bytes: buf.length };
    for (const part of buf.toString("latin1").split(`--${boundary}`)) {
      const m = part.match(/name="([^"]+)"(?:; filename="([^"]+)")?\r\n(?:Content-Type: [^\r\n]+\r\n)?\r\n([\s\S]*)\r\n$/);
      if (m) out[m[1]] = m[2] ? `<file ${m[2]}>` : Buffer.from(m[3], "latin1").toString("utf8");
    }
    return out;
  }
  return {};
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const send = (status, data) => {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(data));
  };
  if (url.pathname === "/__calls") return send(200, calls);
  if (url.pathname === "/__reset") {
    calls.length = 0;
    return send(200, { ok: true });
  }
  if (url.pathname.startsWith("/file/")) {
    res.writeHead(200, { "content-type": "image/jpeg" });
    return res.end(JPEG);
  }
  const m = url.pathname.match(/^\/bot([^/]+)\/(\w+)$/);
  if (!m) return send(404, { ok: false, error_code: 404, description: "Not Found" });
  const [, token, method] = m;
  const params = await readBody(req);
  calls.push({ method, params, at: Date.now() });
  if (token !== TOKEN) return send(401, { ok: false, error_code: 401, description: "Unauthorized" });

  const chatId = Number(params.chat_id) || 0;
  switch (method) {
    case "getMe":
      return send(200, {
        ok: true,
        result: { id: 7000000001, is_bot: true, first_name: "Odejda Test", username: "odejda_test_bot", has_main_web_app: false },
      });
    case "setWebhook":
      webhookUrl = params.url;
      return send(200, { ok: true, result: true });
    case "getWebhookInfo":
      return send(200, { ok: true, result: { url: webhookUrl, pending_update_count: 0 } });
    case "sendMessage":
    case "sendLocation":
      return send(200, { ok: true, result: { message_id: ++msgId, chat: { id: chatId, type: "private" }, date: Date.now() / 1000 } });
    case "sendPhoto":
      return send(200, {
        ok: true,
        result: {
          message_id: ++msgId,
          chat: { id: chatId, type: "private" },
          photo: [{ file_id: `small_${msgId}` }, { file_id: `AgACAgIAAxkBAAI_${msgId}` }],
        },
      });
    case "getFile":
      return send(200, { ok: true, result: { file_id: params.file_id, file_path: "photos/file_1.jpg" } });
    default:
      return send(200, { ok: true, result: true });
  }
});

server.listen(PORT, () => console.log(`[mock-telegram] http://localhost:${PORT}`));
