const STORAGE_KEY = "perfumeshots.my-notes.v1";
const NOTES_BRANDS = new Set(["diptyque", "yealn-zhang"]);
const RATINGS = ["Love", "Maybe", "Pass"];
let entries = new Map();
let storageReadable = true;
let storageAvailable = true;
let bar;
let availableBrands = [];

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[character]));

export const supportsCollectionNotes = brandId => NOTES_BRANDS.has(brandId);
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
  if ((entry.manual || entry.note.trim() || entry.rating) && !window.confirm("Remove this fragrance, its comment and rating?")) return false;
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
  if (!supportsCollectionNotes(brand.id)) return "";
  const checked = entries.has(noteKey(brand.id, item)) ? " checked" : "";
  const name = item.name + (item.concentration ? " (" + item.concentration + ")" : "");
  return '<label class="tested-control"><input type="checkbox" class="tested-checkbox"' + checked +
    '><span class="notes-sr-only">' + escapeHtml("Mark " + name + " as checked") + '</span></label>';
}

export function noteFieldMarkup(item, brand) {
  if (!supportsCollectionNotes(brand.id)) return "";
  const key = noteKey(brand.id, item);
  const entry = entries.get(key);
  return '<div class="collection-note-field"' + (entry ? "" : " hidden") + '>' +
    commentMarkup(entry?.note, "collection-note-input") +
    ratingMarkup(key, entry?.rating, item.name) + '</div>';
}

export function bindCollectionNotes(brand, collection) {
  if (!supportsCollectionNotes(brand.id)) return;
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
            name: item.name, originalName: item.originalName || "", concentration: item.concentration || "",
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
      lines.push((entry.originalName ? entry.originalName + " | " : "") + entry.name + (entry.concentration ? " (" + entry.concentration + ")" : ""));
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

const normalizeBrand = value => String(value || "").normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleLowerCase();
const brandPath = brand => "/brands/" + encodeURIComponent(brand.urlSlug || brand.id) + "/";

function manualBrandDetails(name) {
  const normalized = normalizeBrand(name);
  const directoryBrand = availableBrands.find(brand => normalizeBrand(brand.name) === normalized);
  if (directoryBrand) return { brandId: directoryBrand.id, brandName: directoryBrand.name, brandUrl: brandPath(directoryBrand) };
  const existing = [...entries.values()].find(entry => normalizeBrand(entry.brandName) === normalized);
  if (existing) return { brandId: existing.brandId, brandName: existing.brandName, brandUrl: existing.brandUrl || "" };
  return { brandId: "manual:" + normalized, brandName: name, brandUrl: "" };
}

function newManualKey() {
  let key;
  do {
    key = "manual:" + (globalThis.crypto?.randomUUID?.() || Date.now() + "-" + Math.random().toString(36).slice(2));
  } while (entries.has(key));
  return key;
}

function openEntryDialog(container, key, opener) {
  const existing = key ? entries.get(key) : null;
  if (key && (!existing || !existing.manual)) return;
  const dialog = document.createElement("dialog");
  dialog.className = "notes-entry-dialog";
  dialog.setAttribute("aria-labelledby", "notes-entry-title");
  dialog.innerHTML = '<form class="notes-entry-form">' +
    '<div class="notes-dialog-heading"><h2 id="notes-entry-title">' + (existing ? "Edit entry" : "New entry") +
    '</h2><button type="button" class="notes-dialog-close" aria-label="Close">×</button></div>' +
    '<label><span class="notes-sr-only">Brand</span><input name="brand" type="text" maxlength="120" required autocomplete="off" placeholder="Brand *"></label>' +
    '<label><span class="notes-sr-only">Fragrance</span><input name="fragrance" type="text" maxlength="160" required autocomplete="off" placeholder="Fragrance *"></label>' +
    '<label><span class="notes-sr-only">Prominent notes</span><input name="prominent" type="text" maxlength="250" placeholder="Prominent notes"></label>' +
    '<label class="notes-dialog-comment"><span class="notes-sr-only">Comment</span><textarea name="comment" class="my-notes-input" rows="1" maxlength="5000" placeholder="What did you think of this fragrance?"></textarea></label>' +
    ratingMarkup(key || "new-entry-dialog", existing?.rating, "this fragrance") +
    '<div class="notes-dialog-actions"><button type="submit" class="notes-dialog-save">Save</button>' +
    '<button type="button" class="notes-dialog-cancel">Cancel</button></div></form>';
  document.body.append(dialog);
  const form = dialog.querySelector("form");
  const brandInput = form.elements.namedItem("brand");
  const fragranceInput = form.elements.namedItem("fragrance");
  const comment = form.elements.namedItem("comment");
  brandInput.value = existing?.brandName || "";
  fragranceInput.value = existing?.name || "";
  form.elements.namedItem("prominent").value = existing?.scentNotes || "";
  comment.value = existing?.note || "";
  let rating = RATINGS.includes(existing?.rating) ? existing.rating : "";
  form.querySelectorAll(".notes-ratings input").forEach(input => {
    input.addEventListener("click", () => {
      if (rating === input.value) { rating = ""; input.checked = false; }
      else rating = input.value;
    });
  });
  [brandInput, fragranceInput].forEach(input => input.addEventListener("input", () => input.setCustomValidity("")));
  comment.addEventListener("input", () => fitComment(comment));
  dialog.querySelector(".notes-dialog-close").addEventListener("click", () => dialog.close());
  dialog.querySelector(".notes-dialog-cancel").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    dialog.remove();
    if (opener?.isConnected) opener.focus();
  }, { once: true });
  form.addEventListener("submit", event => {
    event.preventDefault();
    const brandName = brandInput.value.trim();
    const name = fragranceInput.value.trim();
    if (!brandName || !name) {
      const input = !brandName ? brandInput : fragranceInput;
      input.setCustomValidity("Please enter a value.");
      input.reportValidity();
      return;
    }
    const entryKey = key || newManualKey();
    const details = manualBrandDetails(brandName);
    entries.set(entryKey, {
      ...(existing || {}), key: entryKey, manual: true, ...details, name,
      concentration: existing?.concentration || "", year: existing?.year || "",
      genre: existing?.genre || "", collectionName: existing?.collectionName || "",
      scentNotes: form.elements.namedItem("prominent").value.trim(),
      note: comment.value.trim(), rating
    });
    saveNotes();
    dialog.close();
    renderMyNotes(container);
    container.querySelector(".notes-new-entry")?.focus();
  });
  dialog.showModal();
  fitComment(comment);
  brandInput.focus();
}

export function renderMyNotes(container, brands) {
  if (Array.isArray(brands)) availableBrands = brands;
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
    (entries.size || !storageAvailable ? '<div class="my-notes-actions">' +
      (entries.size ? '<button type="button" class="notes-export">Export notes</button>' : "") +
      '<span class="notes-save-state" role="status">' +
      (storageAvailable ? "" : "Browser storage is unavailable. Export your notes before leaving.") + '</span></div>' : "") +
    (entries.size ? [...groups.values()].map(items => {
      const brand = items[0];
      const url = typeof brand.brandUrl === "string" && /^\/brands\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\/$/.test(brand.brandUrl) ? brand.brandUrl : "";
      return '<section class="my-notes-brand"><h2>' +
        (url ? '<a href="' + escapeHtml(url) + '">' + escapeHtml(brand.brandName) + '</a>' : escapeHtml(brand.brandName)) + '</h2>' +
        items.map(entry => '<article class="my-notes-entry" data-note-key="' + escapeHtml(entry.key) + '">' +
          '<div class="my-notes-entry-heading"><h3>' + (entry.originalName ? '<span lang="zh">' + escapeHtml(entry.originalName) + '</span> · ' : "") + escapeHtml(entry.name) + (entry.concentration ? " (" + escapeHtml(entry.concentration) + ")" : "") + '</h3>' +
          '<label class="tested-control"><input type="checkbox" class="tested-checkbox" checked><span class="notes-sr-only">' +
          escapeHtml("Keep " + entry.name + " in the list") + '</span></label></div>' +
          (entry.genre || entry.scentNotes ? '<p class="my-notes-reference">' + escapeHtml([entry.genre, entry.scentNotes].filter(Boolean).join(" · ")) + '</p>' : "") +
          commentMarkup(entry.note, "my-notes-input") + ratingMarkup(entry.key, entry.rating, entry.name) +
          (entry.manual ? '<button type="button" class="notes-edit-entry">Edit entry</button>' : "") + '</article>').join("") + '</section>';
    }).join("") : "") +
    '<div class="notes-new-entry-row"><button type="button" class="notes-new-entry">+ New Entry</button>' +
    '<span class="notes-new-hint">Log a scent not in the directory</span></div></section>';
  const newButton = container.querySelector(".notes-new-entry");
  newButton.addEventListener("click", () => openEntryDialog(container, null, newButton));
  container.querySelector(".my-notes-page .notes-export")?.addEventListener("click", exportNotes);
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
    const editButton = row.querySelector(".notes-edit-entry");
    editButton?.addEventListener("click", () => openEntryDialog(container, key, editButton));
    bindRating(row, key);
  });
  requestAnimationFrame(fitVisibleComments);
}
