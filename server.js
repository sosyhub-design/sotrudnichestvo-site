const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const PORT = Number(process.env.PORT || 10000);
const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const CHAT_ID = process.env.TELEGRAM_CHAT_ID;
const ROOT = path.join(__dirname, "public");
const INDEX = path.join(ROOT, "index.html");

function send(res, status, body) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  res.end(JSON.stringify(body));
}

function clean(value, max = 500) {
  return String(value || "").replace(/[<>]/g, "").trim().slice(0, max);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);

  if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-cache",
      "X-Content-Type-Options": "nosniff"
    });
    fs.createReadStream(INDEX).pipe(res);
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/application") {
    if (!BOT_TOKEN || !CHAT_ID) {
      send(res, 503, { ok: false, error: "Заявки временно не настроены." });
      return;
    }

    let raw = "";
    req.on("data", chunk => {
      raw += chunk;
      if (raw.length > 20000) req.destroy();
    });

    req.on("end", async () => {
      try {
        const d = JSON.parse(raw || "{}");
        const required = ["name", "city", "contactType", "contact", "direction", "consent"];
        if (required.some(k => !d[k])) {
          send(res, 400, { ok: false, error: "Заполните обязательные поля." });
          return;
        }

        const lines = [
          "🟢 НОВАЯ ЗАЯВКА — ПАРК «ДВИЖЕНИЕ»",
          "",
          `Имя: ${clean(d.name, 60)}`,
          `Город: ${clean(d.city, 80)}`,
          `Способ связи: ${clean(d.contactType, 40)}`,
          `Контакт: ${clean(d.contact, 100)}`,
          `Направление: ${clean(d.direction, 100)}`,
          `Когда готов начать: ${clean(d.start || "Не указано", 80)}`,
          `Возраст: ${clean(d.age || "Не указан", 40)}`,
          `Комментарий: ${clean(d.comment || "Нет", 500)}`
        ];

        const tg = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: CHAT_ID,
            text: lines.join("\n"),
            disable_web_page_preview: true
          })
        });

        const result = await tg.json();
        if (!tg.ok || !result.ok) {
          send(res, 502, { ok: false, error: "Не удалось передать заявку в Telegram." });
          return;
        }

        send(res, 200, { ok: true });
      } catch (e) {
        send(res, 400, { ok: false, error: "Не удалось обработать заявку." });
      }
    });
    return;
  }

  if (req.method === "GET" && url.pathname === "/health") {
    send(res, 200, { ok: true, service: "park-dvizhenie" });
    return;
  }

  send(res, 404, { ok: false, error: "Not found" });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Park Dvizhenie is listening on ${PORT}`);
});
