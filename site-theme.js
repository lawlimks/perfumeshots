const root = document.documentElement;
const storageKey = "perfumeshots.yealn-theme";
const mobileMenu = window.matchMedia("(max-width: 48rem)");
let mode = "auto";
try { const saved = localStorage.getItem(storageKey); if (saved === "day" || saved === "night") mode = saved; } catch {}
function applyTheme() {
  const hour = new Date().getHours();
  const effectiveMode = mobileMenu.matches ? mode : "auto";
  root.dataset.theme = effectiveMode === "auto" ? (hour >= 19 || hour < 6 ? "night" : "day") : effectiveMode;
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
mobileMenu.addEventListener("change", applyTheme);
setInterval(applyTheme, 60000);
document.addEventListener("visibilitychange", applyTheme);
