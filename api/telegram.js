const firstDateInKyiv = require("../kyiv-date.js");
const menu = require("../menu.js");

function messageFor(data) {
  if (!data || data.event !== "confirm" || Object.keys(data).length !== 7) return;
  const { id, date, time, plan, food, activities } = data;
  if (typeof id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return;
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      typeof time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return;
  const instant = new Date(date + "T00:00:00Z");
  if (!Number.isFinite(+instant) || instant.toISOString().slice(0, 10) !== date || date < firstDateInKyiv()) return;
  for (const [field, options] of Object.entries(menu)) {
    const values = data[field];
    if (!Array.isArray(values) || values.length > options.size ||
        new Set(values).size !== values.length || values.some(v => !options.has(v))) return;
  }
  if (!plan.length || (!plan.includes("food") && food.length) ||
      plan.includes("activities") !== Boolean(activities.length)) return;
  const labels = field => data[field].map(id => menu[field].get(id)).join(", ");
  const lines = [
    "💌 Вика подтвердила свидание!",
    "",
    "📅 " + date.split("-").reverse().join(".") + " в " + time + " (Киев)",
    "♥ " + labels("plan")
  ];
  if (plan.includes("food")) lines.push("🍕 Еда — " + (labels("food") || "Пока не выбрала"));
  if (plan.includes("activities")) lines.push("🎡 Чем займёмся — " + labels("activities"));
  return lines.join("\n");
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

// Coalesce concurrent confirmations and retries handled by the same warm instance.
const confirmations = new Map();
const retention = 24 * 60 * 60 * 1000;

async function deliver(token, chat, text) {
  try {
    const upstream = await fetch("https://api.telegram.org/bot" + token + "/sendMessage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chat, text }),
      redirect: "error",
      signal: AbortSignal.timeout(6000)
    });
    if (!upstream.ok || (await upstream.json()).ok !== true) return false;
    return true;
  } catch {
    // Telegram URLs contain the token. Never log or forward the transport error.
    return false;
  }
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
  const { id } = req.body;
  const now = Date.now();
  for (const [key, entry] of confirmations) {
    if (entry.expires < now) confirmations.delete(key);
  }
  let entry = confirmations.get(id);
  if (entry && entry.text !== text) return reply(409);
  if (!entry) {
    if (confirmations.size >= 2048) confirmations.delete(confirmations.keys().next().value);
    entry = { text, expires: now + retention, result: deliver(token, chat, text) };
    confirmations.set(id, entry);
  }
  const ok = await entry.result;
  if (!ok && confirmations.get(id) === entry) confirmations.delete(id);
  return reply(ok ? 200 : 502);
};
