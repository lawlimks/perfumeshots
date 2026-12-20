// This preview is loaded only on the unlisted yealn.zhang page.
const root = document.documentElement;
const storageKey = "perfumeshots.yealn-theme";
let mode = "auto";
try {
  const saved = localStorage.getItem(storageKey);
  if (saved === "day" || saved === "night") mode = saved;
} catch {}
function applyTheme() {
  const hour = new Date().getHours();
  root.dataset.yealnTheme = mode === "auto" ? (hour >= 19 || hour < 6 ? "night" : "day") : mode;
}
applyTheme();
const preview = document.createElement("div");
preview.className = "yealn-theme-preview";
preview.innerHTML = '<span>Colour preview</span><div class="yealn-theme-options" role="group" aria-label="Colour preview">' +
  '<button type="button" data-mode="auto">Auto</button><button type="button" data-mode="day">Day</button><button type="button" data-mode="night">Night</button></div>';
document.querySelector(".site-header")?.after(preview);
const buttons = [...preview.querySelectorAll("button")];
function updateButtons() {
  buttons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.mode === mode)));
}
buttons.forEach(button => button.addEventListener("click", () => {
  mode = button.dataset.mode;
  try {
    if (mode === "auto") localStorage.removeItem(storageKey);
    else localStorage.setItem(storageKey, mode);
  } catch {}
  applyTheme();
  updateButtons();
}));
updateButtons();
setInterval(() => { if (mode === "auto") applyTheme(); }, 60000);
document.addEventListener("visibilitychange", () => { if (mode === "auto") applyTheme(); });
