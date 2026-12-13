// Vercel Node function. The browser sends only a typed event, never a recipient or message.
const firstDateInKyiv = require("../kyiv-date.js");
const titles = {
  plan: "💌 Планы на свидание:",
  activities: "🎡 Чем займёмся:",
  food: "🍕 Выбрана еда:",
  dessert: "🍰 Выбраны десерты:"
};
const menu = {
  plan: new Map([["food", "Вкусно поесть"], ["activities", "Попробовать что-то новое"]]),
  activities: new Map([
    ["clay", "Пластилиновое свидание"],
    ["kart", "Картинг"],
    ["billiards", "Бильярд"],
    ["bowling", "Боулинг"],
    ["pottery", "Гончарная мастерская"],
    ["theatre", "Театр"],
    ["cinema", "Кино"],
    ["snowman", "Слепить снеговика"],
    ["rink", "Каток"],
    ["dark", "Третя після опівночі"],
    ["jellyfish", "Музей медуз"],
    ["science", "Экспериментариум"],
    ["pinchuk", "PinchukArtCentre"],
    ["m17", "Выставка в M17"]
  ]),
  food: new Map(["Бургеры", "Горячие собачки", "Корейская еда", "Паста",
    "Пицца", "Салат", "Стейк", "Суши", "Рамен", "Грузинская кухня", "Piggy Cafe", "Удиви меня"].map(name => [name, name])),
  dessert: new Map([
    ["boba", "Чай с козьими какашками"], ["churro", "Чуррос"],
    ["che", "Какой-то чай"], ["mochi", "Мочи"], ["randombun", "Твой вариант"]
  ])
};

function messageFor(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) return;
  const { event, date, time, items } = data;
  const count = Object.keys(data).length;
  if (event === "yes" && count === 1) return "❤️ Свидание подтверждено! ❤️";
  if (event === "date" && count === 3) {
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        typeof time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return;
    const instant = new Date(date + "T00:00:00Z");
    if (!Number.isFinite(+instant) || instant.toISOString().slice(0, 10) !== date || date < firstDateInKyiv()) return;
    return "📅 Выбраны дата и время:\n📆 Дата: " + date + "\n⏰ Время: " + time;
  }
  if (typeof event === "string" && Object.hasOwn(menu, event) && count === 2) {
    const choices = menu[event];
    if (!Array.isArray(items) || items.length > choices.size ||
        (!items.length && (event === "plan" || event === "activities")) ||
        new Set(items).size !== items.length || items.some(item => !choices.has(item))) return;
    const title = titles[event];
    return title + "\n" + (items.map(id => "- " + choices.get(id)).join("\n") || "Ничего не выбрано");
  }
}

// Best-effort burst protection per warm instance, bounded even under IP churn.
const limits = new Map();
function tooFrequent(ip) {
  const now = Date.now();
  const window = limits.get(ip);
  if (window && now < window.end) return ++window.count > 12;
  if (limits.size >= 2048) limits.delete(limits.keys().next().value);
  limits.set(ip, { count: 1, end: now + 60000 });
  return false;
}

module.exports = async function telegram(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const preview = process.env.VERCEL_ENV === "preview";
  if (req.method === "GET") return res.status(200).json({ preview });
  const reply = status => res.status(status).json({ ok: status === 200 });
  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return reply(405);
  }
  const headers = req.headers;
  if (!headers.host || headers.origin !== "https://" + headers.host) return reply(403);
  if (!/^application\/json(?:;|$)/i.test(headers["content-type"] || "")) return reply(415);
  if (Number(headers["content-length"]) > 1024) return reply(413);
  let text;
  try {
    text = messageFor(req.body);
  } catch {
    return reply(400);
  }
  if (!text) return reply(400);
  if (preview) return res.status(200).json({ ok: true, preview });
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chat = process.env.TELEGRAM_CHAT_ID?.trim();
  if (!token || !chat) return reply(503);
  const ip = headers["x-real-ip"] || headers["x-forwarded-for"]?.split(",")[0] || "unknown";
  if (tooFrequent(ip)) return reply(429);
  try {
    const upstream = await fetch("https://api.telegram.org/bot" + token + "/sendMessage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chat, text }),
      redirect: "error",
      signal: AbortSignal.timeout(6000)
    });
    if (!upstream.ok || (await upstream.json()).ok !== true) return reply(502);
    return reply(200);
  } catch {
    // Telegram URLs contain the token. Never log or forward the transport error.
    return reply(502);
  }
};
