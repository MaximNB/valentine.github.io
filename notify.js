(() => {
  const button = document.querySelector("button[data-event]");
  const form = document.getElementById("dateForm");
  const date = document.getElementById("dateInput");
  const count = document.getElementById("count");
  const event = button.dataset.event;
  const both = new URLSearchParams(location.search).get("both") === "1";
  const choices = () => Array.from(document.querySelectorAll("input:checked"), el => el.value);
  let sending = false;

  function refresh() {
    if (date) date.min = firstDateInKyiv();
    const n = choices().length;
    if (count) count.textContent = n ? " · " + n : "";
    button.disabled = sending || (!n && (event === "plan" || event === "activities"));
  }

  function next(items) {
    if (event === "plan") {
      if (!items.includes("food")) return "activities.html";
      return items.includes("activities") ? "food.html?both=1" : "food.html";
    }
    if (both && event === "food") return "dessert.html?both=1";
    if (both && event === "dessert") return "activities.html";
    return button.dataset.next;
  }

  fetch("/api/telegram", { cache: "no-store" })
    .then(response => response.json())
    .then(info => {
      if (info.preview) {
        const note = document.createElement("small");
        note.textContent = "Предпросмотр · без отправки в Telegram";
        note.style.cssText = "display:block;text-align:center;font:12px/1.5 Arial;color:#86545a;margin:12px auto";
        (button.closest("footer") || document.body).append(note);
      }
    }).catch(() => {});

  refresh();
  if (date) {
    setInterval(refresh, 30000);
    date.addEventListener("focus", refresh);
  }
  document.addEventListener("change", refresh);
  window.addEventListener("pageshow", () => { sending = false; refresh(); });

  (form || button).addEventListener(form ? "submit" : "click", async e => {
    e.preventDefault();
    refresh();
    if (button.disabled || (form && !form.reportValidity())) return;
    sending = true;
    refresh();
    const data = { event };
    if (form) {
      data.date = date.value;
      data.time = document.getElementById("timeInput").value;
    } else if (event !== "yes") {
      data.items = choices();
    }
    try {
      const response = await fetch("/api/telegram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(12000)
      });
      if (!response.ok || !(await response.json()).ok) throw new Error();
      window.location.href = next(data.items);
    } catch {
      sending = false;
      refresh();
      if (form && !form.reportValidity()) return;
      alert("Не удалось отправить ответ. Попробуй ещё раз чуть позже.");
    }
  });
})();
