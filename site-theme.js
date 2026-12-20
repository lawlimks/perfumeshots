const root = document.documentElement;
const storageKey = "perfumeshots.yealn-theme";
let mode = "auto";
try { const saved = localStorage.getItem(storageKey); if (saved === "day" || saved === "night") mode = saved; } catch {}
function applyTheme() {
  const hour = new Date().getHours();
  root.dataset.theme = mode === "auto" ? (hour >= 19 || hour < 6 ? "night" : "day") : mode;
}
applyTheme();
const control = document.createElement("div");
control.className = "site-theme-control";
control.setAttribute("role", "group");
control.setAttribute("aria-label", "Colour mode");
control.innerHTML = ["auto", "day", "night"].map(value => '<button type="button" data-mode="' + value + '">' + value[0].toUpperCase() + value.slice(1) + '</button>').join("");
document.querySelector("#primary-navigation")?.append(control);
const buttons = [...control.querySelectorAll("button")];
function updateButtons() { buttons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.mode === mode))); }
buttons.forEach(button => button.addEventListener("click", () => {
  mode = button.dataset.mode;
  try { if (mode === "auto") localStorage.removeItem(storageKey); else localStorage.setItem(storageKey, mode); } catch {}
  applyTheme(); updateButtons();
}));
updateButtons();
setInterval(() => { if (mode === "auto") applyTheme(); }, 60000);
document.addEventListener("visibilitychange", () => { if (mode === "auto") applyTheme(); });
