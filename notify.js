(() => {
  const button = document.querySelector("button[data-event]");
  const form = document.getElementById("dateForm");
  (form || button).addEventListener(form ? "submit" : "click", async e => {
    e.preventDefault();
    if (button.disabled) return;
    button.disabled = true;
    const data = { event: button.dataset.event };
    if (form) {
      data.date = document.getElementById("dateInput").value;
      data.time = document.getElementById("timeInput").value;
    } else if (data.event !== "yes") {
      data.items = Array.from(document.querySelectorAll("input[type=checkbox]:checked"), el => el.value);
    }
    try {
      const response = await fetch("/api/telegram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(12000)
      });
      if (!response.ok || !(await response.json()).ok) throw new Error();
      window.location.href = button.dataset.next;
    } catch {
      button.disabled = false;
      alert("Не удалось отправить ответ. Попробуй ещё раз чуть позже.");
    }
  });
  window.addEventListener("pageshow", () => { button.disabled = false; });
})();
