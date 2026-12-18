const STORAGE_KEY = "perfumeshots.my-notes.v1";
const PILOT_BRAND = "diptyque";
const RATINGS = ["Love", "Maybe", "Pass"];
let entries = new Map();
let storageReadable = true;
let storageAvailable = true;
let bar;

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[character]));

export const isNotesPilot = brandId => brandId === PILOT_BRAND;
export const noteKey = (brandId, item) => JSON.stringify([brandId, item.name, item.concentration || ""]);
const onNotesPage = () => /^\/my-notes(?:\/|$)/.test(location.pathname);

function loadNotes() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const saved = raw ? JSON.parse(raw) : { version: 1, entries: [] };
    if (saved.version !== 1 || !Array.isArray(saved.entries)) throw new Error("Unrecognized saved notes");
    entries = new Map(saved.entries.filter(entry =>
      entry && typeof entry.key === "string" && typeof entry.name === "string" &&
      typeof entry.brandName === "string" && typeof entry.note === "string"
    ).map(entry => [entry.key, entry]));
    storageReadable = true;
    storageAvailable = true;
  } catch {
    storageReadable = false;
    storageAvailable = false;
  }
}

function saveNotes() {
  if (storageReadable) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, entries: [...entries.values()] }));
      storageAvailable = true;
    } catch {
      storageAvailable = false;
    }
  }
  updateNotesBar();
  const status = document.querySelector(".notes-save-state");
  if (status) status.textContent = storageAvailable ? "Saved in this browser." : "Browser storage is unavailable. Export your notes before leaving.";
}

function removeEntry(key) {
  const entry = entries.get(key);
  if (!entry) return false;
  if ((entry.note.trim() || entry.rating) && !window.confirm("Remove this fragrance, its comment and rating?")) return false;
  entries.delete(key);
  saveNotes();
  return true;
}

function commentMarkup(note, className) {
  return '<label class="notes-comment"><span class="notes-sr-only">Comment</span><textarea class="' + className +
    '" rows="1" maxlength="5000" placeholder="What did you think of this fragrance?">' +
    escapeHtml(note || "") + '</textarea></label>';
}

function ratingMarkup(key, rating, name) {
  const group = "rating-" + encodeURIComponent(key);
  return '<fieldset class="notes-ratings"><legend class="notes-sr-only">' + escapeHtml("Quick rating for " + name) + '</legend>' +
    RATINGS.map(value => '<label><input type="radio" name="' + escapeHtml(group) + '" value="' + value + '"' +
      (rating === value ? " checked" : "") + '> ' + value + '</label>').join("") + '</fieldset>';
}

function fitComment(input) {
  if (!input || !input.getClientRects().length) return;
  input.style.height = "auto";
  input.style.height = (input.scrollHeight + input.offsetHeight - input.clientHeight) + "px";
}

function fitVisibleComments() {
  document.querySelectorAll(".collection-note-input, .my-notes-input").forEach(fitComment);
}

function bindRating(row, key) {
  row.querySelectorAll(".notes-ratings input").forEach(input => {
    input.addEventListener("click", () => {
      const entry = entries.get(key);
      if (!entry) return;
      if (entry.rating === input.value) {
        entry.rating = "";
        input.checked = false;
      } else {
        entry.rating = input.value;
      }
      saveNotes();
    });
  });
}

export function noteCheckboxMarkup(item, brand) {
  if (!isNotesPilot(brand.id)) return "";
  const checked = entries.has(noteKey(brand.id, item)) ? " checked" : "";
  const name = item.name + (item.concentration ? " (" + item.concentration + ")" : "");
  return '<label class="tested-control"><input type="checkbox" class="tested-checkbox"' + checked +
    '><span class="notes-sr-only">' + escapeHtml("Mark " + name + " as checked") + '</span></label>';
}

export function noteFieldMarkup(item, brand) {
  if (!isNotesPilot(brand.id)) return "";
  const key = noteKey(brand.id, item);
  const entry = entries.get(key);
  return '<div class="collection-note-field"' + (entry ? "" : " hidden") + '>' +
    commentMarkup(entry?.note, "collection-note-input") +
    ratingMarkup(key, entry?.rating, item.name) + '</div>';
}

export function bindCollectionNotes(brand, collection) {
  if (!isNotesPilot(brand.id)) return;
  const items = new Map(collection.map(item => [noteKey(brand.id, item), item]));
  document.querySelectorAll(".perfume-collection-item[data-note-key]").forEach(row => {
    const key = row.dataset.noteKey;
    const item = items.get(key);
    const checkbox = row.querySelector(".tested-checkbox");
    const field = row.querySelector(".collection-note-field");
    const input = row.querySelector(".collection-note-input");
    if (!item || !checkbox || !field || !input) return;
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) {
        if (!entries.has(key)) {
          entries.set(key, {
            key, brandId: brand.id, brandName: brand.name,
            brandUrl: "/brands/" + encodeURIComponent(brand.urlSlug || brand.id) + "/",
            name: item.name, concentration: item.concentration || "",
            year: item.year || "", genre: item.genre || "", scentNotes: item.notes || "",
            collectionName: item.collectionName || "", note: "", rating: ""
          });
          saveNotes();
        }
        field.hidden = false;
        syncRow(row);
      } else {
        if (!removeEntry(key)) { checkbox.checked = true; return; }
        syncRow(row);
      }
    });
    input.addEventListener("input", () => {
      fitComment(input);
      const entry = entries.get(key);
      if (entry) { entry.note = input.value; saveNotes(); }
    });
    bindRating(row, key);
  });
  requestAnimationFrame(fitVisibleComments);
}

function syncRow(row) {
  const entry = entries.get(row.dataset.noteKey);
  const checkbox = row.querySelector(".tested-checkbox");
  const field = row.querySelector(".collection-note-field");
  const input = row.querySelector(".collection-note-input");
  if (!checkbox || !field || !input) return;
  checkbox.checked = Boolean(entry);
  field.hidden = !entry;
  input.value = entry?.note || "";
  row.querySelectorAll(".notes-ratings input").forEach(radio => { radio.checked = radio.value === entry?.rating; });
  fitComment(input);
}

function exportNotes() {
  if (!entries.size) return;
  const lines = ["PerfumeShots — My Notes", ""];
  const groups = new Map();
  [...entries.values()].sort((a, b) => a.brandName.localeCompare(b.brandName) || a.name.localeCompare(b.name))
    .forEach(entry => {
      if (!groups.has(entry.brandName)) groups.set(entry.brandName, []);
      groups.get(entry.brandName).push(entry);
    });
  groups.forEach((items, brandName) => {
    lines.push(brandName, "");
    items.forEach(entry => {
      lines.push(entry.name + (entry.concentration ? " (" + entry.concentration + ")" : ""));
      if (entry.genre) lines.push(entry.genre);
      if (entry.scentNotes) lines.push(entry.scentNotes);
      lines.push("Rating: " + (RATINGS.includes(entry.rating) ? entry.rating : "Not Rated"));
      lines.push("Comment: " + (entry.note || "No comment added"), "");
    });
  });
  const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "perfumeshots-my-notes.txt";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function updateNotesBar() {
  if (!bar) return;
  const count = entries.size;
  const visible = count > 0 && !onNotesPage();
  bar.hidden = !visible;
  document.body.classList.toggle("has-saved-notes", visible);
  bar.querySelector(".notes-bar-count").textContent = count + " checked";
  bar.querySelector(".notes-bar-warning").hidden = storageAvailable;
}

export function initMyNotes() {
  loadNotes();
  bar = document.createElement("aside");
  bar.className = "notes-bar";
  bar.setAttribute("aria-label", "My Notes shortcuts");
  bar.innerHTML = '<div class="notes-bar-inner"><span class="notes-bar-count" aria-live="polite"></span>' +
    '<a href="/my-notes/">View list</a><button type="button" class="notes-clear">Clear list</button>' +
    '<span class="notes-bar-warning" hidden>Storage unavailable. Open My Notes to export.</span></div>';
  document.body.append(bar);
  bar.querySelector(".notes-clear").addEventListener("click", () => {
    if (!entries.size || !window.confirm("Clear the entire list? All checked fragrances, comments and ratings will be removed from this browser.")) return;
    entries.clear();
    saveNotes();
    document.querySelectorAll(".perfume-collection-item[data-note-key]").forEach(syncRow);
  });
  updateNotesBar();
  window.addEventListener("resize", fitVisibleComments);
  window.addEventListener("storage", event => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    loadNotes();
    updateNotesBar();
    document.querySelectorAll(".perfume-collection-item[data-note-key]").forEach(syncRow);
    const page = document.querySelector(".my-notes-page");
    if (page) renderMyNotes(page.parentElement);
  });
}

export function renderMyNotes(container) {
  document.title = "My Notes — PerfumeShots";
  updateNotesBar();
  const groups = new Map();
  [...entries.values()].sort((a, b) => a.brandName.localeCompare(b.brandName) || a.name.localeCompare(b.name))
    .forEach(entry => {
      if (!groups.has(entry.brandId)) groups.set(entry.brandId, []);
      groups.get(entry.brandId).push(entry);
    });
  container.innerHTML = '<section class="my-notes-page"><h1>My Notes</h1>' +
    '<p class="my-notes-disclaimer">Saved locally in this browser. Clearing your browser data may remove these notes. Export a copy to keep them.</p>' +
    '<div class="my-notes-actions"><button type="button" class="notes-export"' + (entries.size ? "" : " disabled") +
    '>Export notes</button><span class="notes-save-state" role="status">' +
    (storageAvailable ? "" : "Browser storage is unavailable. Export your notes before leaving.") + '</span></div>' +
    (entries.size ? [...groups.values()].map(items => {
      const brand = items[0];
      const url = typeof brand.brandUrl === "string" && /^\/brands\/[a-z0-9-]+\/$/.test(brand.brandUrl) ? brand.brandUrl : "/brands/";
      return '<section class="my-notes-brand"><h2><a href="' + escapeHtml(url) + '">' + escapeHtml(brand.brandName) + '</a></h2>' +
        items.map(entry => '<article class="my-notes-entry" data-note-key="' + escapeHtml(entry.key) + '">' +
          '<div class="my-notes-entry-heading"><h3>' + escapeHtml(entry.name) + (entry.concentration ? " (" + escapeHtml(entry.concentration) + ")" : "") + '</h3>' +
          '<label class="tested-control"><input type="checkbox" class="tested-checkbox" checked><span class="notes-sr-only">' +
          escapeHtml("Keep " + entry.name + " in the list") + '</span></label></div>' +
          '<p class="my-notes-reference">' + escapeHtml([entry.genre, entry.scentNotes].filter(Boolean).join(" · ")) + '</p>' +
          commentMarkup(entry.note, "my-notes-input") + ratingMarkup(entry.key, entry.rating, entry.name) + '</article>').join("") + '</section>';
    }).join("") : '<p class="my-notes-empty">No fragrances checked yet. Visit <a href="/brands/diptyque/">Diptyque</a> to start your notes.</p>') +
    '</section>';
  container.querySelector(".my-notes-page .notes-export").addEventListener("click", exportNotes);
  container.querySelectorAll(".my-notes-entry").forEach(row => {
    const key = row.dataset.noteKey;
    const input = row.querySelector(".my-notes-input");
    input.addEventListener("input", () => {
      fitComment(input);
      const entry = entries.get(key);
      if (entry) { entry.note = input.value; saveNotes(); }
    });
    row.querySelector(".tested-checkbox").addEventListener("change", event => {
      if (removeEntry(key)) renderMyNotes(container);
      else event.target.checked = true;
    });
    bindRating(row, key);
  });
  requestAnimationFrame(fitVisibleComments);
}
