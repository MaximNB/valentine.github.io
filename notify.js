(() => {
  const button = document.querySelector("button[data-event]");
  const step = button.dataset.event;
  const key = "date-v2:answers";
  const form = document.getElementById("dateForm");
  const date = document.getElementById("dateInput");
  const time = document.getElementById("timeInput");
  const count = document.getElementById("count");
  const boxes = [...document.querySelectorAll('input[type="checkbox"]')];
  const summary = document.getElementById("summary");
  const status = document.getElementById("status");
  const edit = new URLSearchParams(location.search).has("edit");
  let busy = false;
  let draft;

  function read() {
    return JSON.parse(sessionStorage.getItem(key) || "null") || {
      id: crypto.randomUUID(), plan: [], food: [], activities: []
    };
  }
  function save() {
    sessionStorage.setItem(key, JSON.stringify(draft));
  }
  function refresh() {
    if (date) date.min = firstDateInKyiv();
    const n = boxes.filter(box => box.checked).length;
    if (count) count.textContent = n ? " · " + n : "";
    button.disabled = busy || (!n && ["plan", "activities"].includes(step));
  }
  function record() {
    if (draft.sent || busy) return;
    if (date) {
      draft.date = date.value;
      draft.time = time.value;
    } else if (boxes.length) {
      draft[step] = boxes.filter(box => box.checked).map(box => box.value);
    }
    save();
    refresh();
  }
  function needed() {
    if (!draft.date || !draft.time || draft.date < firstDateInKyiv()) return "date.html";
    if (!draft.plan.length) return "plan.html";
    if (draft.plan.includes("food") && !draft.foodVisited) return "food.html";
    if (draft.plan.includes("activities") && !draft.activities.length) return "activities.html";
    return "confirm.html";
  }
  function showSummary() {
    const target = needed();
    if (target !== "confirm.html") return location.replace(target);
    summary.replaceChildren();
    function row(field, title, value) {
      const wrapper = document.createElement("div");
      const dt = document.createElement("dt");
      const dd = document.createElement("dd");
      const link = document.createElement("a");
      dt.textContent = title;
      dd.textContent = value;
      link.href = field + ".html?edit=1";
      link.textContent = "Изменить";
      link.setAttribute("aria-label", "Изменить — " + title);
      dd.append(link);
      wrapper.append(dt, dd);
      summary.append(wrapper);
    }
    const day = new Date(draft.date + "T12:00:00Z").toLocaleDateString("ru-RU", {
      weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Kyiv"
    });
    row("date", "Когда", day + " в " + draft.time);
    const labels = field => draft[field].map(id => menu[field].get(id)).join(", ");
    row("plan", "Планы", labels("plan"));
    if (draft.plan.includes("food")) row("food", "Что поедим", labels("food") || "Пока не выбрала");
    if (draft.plan.includes("activities")) row("activities", "Чем займёмся", labels("activities"));
  }
  function restore() {
    draft = read();
    if (draft.sent) return location.replace("lastpage.html");
    if (date) {
      date.value = draft.date || "";
      time.value = draft.time || "";
    }
    for (const box of boxes) box.checked = draft[step].includes(box.value);
    if (summary) showSummary();
    if (boxes.length) {
      const back = document.querySelector(".back") || document.createElement("a");
      back.className = "back";
      back.textContent = "← Назад";
      back.href = step === "plan" ? "date.html" :
        step === "activities" && draft.plan.includes("food") ? "food.html" : "plan.html";
      button.closest("footer").append(back);
    }
    refresh();
  }
  function pending(value) {
    busy = value;
    document.body.classList.toggle("busy", value);
    summary.inert = value;
    refresh();
  }
  async function confirmPlan() {
    if (read().sent) return location.replace("lastpage.html");
    const target = needed();
    if (target !== "confirm.html") return location.replace(target);
    pending(true);
    status.textContent = "Отправляю…";
    const { id, date, time, plan, food, activities } = draft;
    try {
      const response = await fetch("/api/telegram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event: "confirm", id, date, time, plan,
          food: plan.includes("food") ? food : [],
          activities: plan.includes("activities") ? activities : [] }),
        signal: AbortSignal.timeout(12000)
      });
      if (!response.ok || !(await response.json()).ok) throw new Error();
      sessionStorage.setItem(key, JSON.stringify({ sent: true }));
      location.replace(button.dataset.next);
    } catch {
      pending(false);
      status.textContent = "Не удалось подтвердить отправку. Твой выбор сохранён, попробуй ещё раз.";
    }
  }

  restore();
  window.addEventListener("pageshow", e => { if (e.persisted) restore(); });
  document.addEventListener("change", record);
  if (date) {
    setInterval(refresh, 30000);
    date.addEventListener("focus", refresh);
  }
  (form || button).addEventListener(form ? "submit" : "click", e => {
    e.preventDefault();
    refresh();
    if (button.disabled || (form && !form.reportValidity())) return;
    if (summary) return confirmPlan();
    record();
    if (step === "plan") {
      if (!draft.plan.includes("food")) {
        draft.food = [];
        draft.foodVisited = false;
      }
      if (!draft.plan.includes("activities")) draft.activities = [];
    }
    if (step === "food") draft.foodVisited = true;
    save();
    if (edit) return location.assign(needed());
    if (step === "plan") return location.assign(draft.plan.includes("food") ? "food.html" : "activities.html");
    if (step === "food" && draft.plan.includes("activities")) return location.assign("activities.html");
    location.assign(button.dataset.next);
  });
})();
