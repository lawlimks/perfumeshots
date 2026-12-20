import { supportsCollectionNotes, noteKey, noteCheckboxMarkup, noteFieldMarkup, bindCollectionNotes, initMyNotes, renderMyNotes } from "./my-notes.js?v=20261221-sitewide";
const app = document.querySelector("#app");
let data = { launches: [], brands: [], stores: [], articles: [] };
const homeHeroImage = "https://pub-437a56093e434d13b968029d18f3bbf8.r2.dev/assets/vyrao_banner.webp";
const homeHeroLink = "/brands/vyrao/";
const siteHeader = document.querySelector(".site-header");
function updateHeaderOnScroll() {
  siteHeader.classList.toggle("is-scrolled", window.scrollY > 60);
}
window.addEventListener("scroll", updateHeaderOnScroll, { passive: true });
updateHeaderOnScroll();

const footerParallax = document.querySelector(".footer-parallax-banner");
const mobileParallaxQuery = window.matchMedia("(max-width: 48rem)");
let parallaxFrame = 0;
function updateMobileParallax() {
  if (!footerParallax || !mobileParallaxQuery.matches) {
    footerParallax?.style.removeProperty("--parallax-offset");
    return;
  }
  const rect = footerParallax.getBoundingClientRect();
  const offset = (window.innerHeight / 2 - rect.top - rect.height / 2) * 0.18;
  footerParallax.style.setProperty("--parallax-offset", `${offset.toFixed(1)}px`);
}
function scheduleMobileParallax() {
  if (parallaxFrame) return;
  parallaxFrame = window.requestAnimationFrame(() => {
    updateMobileParallax();
    parallaxFrame = 0;
  });
}
window.addEventListener("scroll", scheduleMobileParallax, { passive: true });
window.addEventListener("resize", scheduleMobileParallax, { passive: true });
updateMobileParallax();

const menuToggle = document.querySelector(".menu-toggle");
const primaryNavigation = document.querySelector("#primary-navigation");
function closeMenu() {
  siteHeader.classList.remove("menu-open");
  document.body.classList.remove("menu-is-open");
  menuToggle.setAttribute("aria-expanded", "false");
  menuToggle.setAttribute("aria-label", "Open menu");
}
menuToggle.addEventListener("click", () => {
  const isOpen = siteHeader.classList.toggle("menu-open");
  document.body.classList.toggle("menu-is-open", isOpen);
  menuToggle.setAttribute("aria-expanded", String(isOpen));
  menuToggle.setAttribute("aria-label", isOpen ? "Close menu" : "Open menu");
});
primaryNavigation.querySelectorAll("a").forEach(link => link.addEventListener("click", closeMenu));
document.addEventListener("keydown", event => {
  if (event.key === "Escape") closeMenu();
});
window.addEventListener("resize", () => {
  if (window.innerWidth > 768) closeMenu();
});

const esc = (value = "") => String(value).replace(/[&<>"']/g, ch => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[ch]));
const slug = value => String(value || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const href = (type, name) => {
  if (!name) return `/${type}/`;
  const brand = type === "brands" ? data.brands.find(item => item.name === name) : null;
  return `/${type}/${encodeURIComponent(brand?.urlSlug || slug(name))}/`;
};
const parseLocation = (location, storeName = "") => {
  const raw = String(location).trim();
  const normalizeAddress = address => address.replace(/([^,])\s+(#[^,\s]+)(?=,|$)/, "$1, $2").replace(/,\s*,/g, ",");
  if (raw.includes("|")) {
    const [building, ...parts] = raw.split("|");
    return { building: building.trim(), address: normalizeAddress(parts.join("|").trim()) };
  }
  const colon = raw.match(/^([^:]+):\s*(.+)$/);
  if (colon) return { building: colon[1].trim(), address: normalizeAddress(colon[2].trim()) };
  const tangs = raw.match(/^(TANGS Beauty Hall(?: counter)?(?:, Level 1)?),\s*Tang Plaza,\s*(\d+ .+)$/i);
  if (tangs) return { building: tangs[1].trim(), address: tangs[2].trim() };
  const unit = raw.match(/^(.+?)\s+#([^,]+),\s*(.+)$/);
  if (unit) {
    const prefix = unit[1].trim(), unitNo = "#" + unit[2].trim();
    const tail = unit[3].split(",").map(part => part.trim()).filter(Boolean);
    if (/^\d+\s/.test(prefix)) {
      const possibleBuilding = tail[0] || "";
      const hasBuilding = possibleBuilding && !/^Singapore\b/i.test(possibleBuilding) && !/^\d+\s/.test(possibleBuilding);
      const building = hasBuilding ? possibleBuilding : prefix;
      const addressTail = hasBuilding ? tail.slice(1) : tail;
      return { building, address: [prefix, unitNo, ...addressTail].join(", ") };
    }
    const building = prefix;
    if (tail[0]?.toLowerCase() === building.toLowerCase()) tail.shift();
    const streetIndex = tail.findIndex(part => /^\d+\s/.test(part));
    if (streetIndex >= 0) {
      const street = tail.splice(streetIndex, 1)[0];
      return { building, address: [street, unitNo, ...tail].join(", ") };
    }
    return { building, address: [unitNo, ...tail].join(", ") };
  }
  const commaParts = raw.split(",").map(part => part.trim()).filter(Boolean);
  const roadIndex = commaParts.findIndex(part => /^\d+\s/.test(part));
  if (roadIndex > 0) {
    const building = commaParts[0].replace(/\s+counter$/i, "");
    const extras = commaParts.slice(1, roadIndex);
    const addressParts = commaParts.slice(roadIndex);
    return { building, address: [...addressParts, ...extras].join(", ") };
  }
  return { building: storeName, address: raw };
};
const locationDisplay = (location, store = {}) => {
  const { building, address } = parseLocation(location, store.name);
  return `<strong>${esc(building)}</strong><br>${esc(address)}`;
};
const locationMapLink = (location, store) => {
  const { building, address } = parseLocation(location, store.name);
  const query = [store.name, building, address].filter(Boolean).join(" ");
  return `${building ? `<strong>${esc(building)}</strong>` : ""}<a href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(query)}" target="_blank" rel="noopener noreferrer">${esc(address)}</a>`;
};
const findBySlug = (items, key, value) => items.find(item => slug(item[key]) === value || (key === "name" && (item.urlSlug === value || item.id === value || (item.urlAliases || []).includes(value))));
const stockistNames = launch => [...new Set((launch.stockists || []).map(id => data.stores.find(store => store.id === id)).filter(Boolean).map(store => store.id.startsWith("amaris-") ? "Amaris" : store.name))];
function safeExternalUrl(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? esc(url.href) : "";
  } catch {
    return "";
  }
}
function brandName(launch) {
  return data.brands.find(brand => brand.id === launch.brandId)?.name || launch.brand || "";
}

function launchRow(item) {
  const stores = stockistNames(item);
  const name = brandName(item);
  const brand = data.brands.find(entry => entry.id === item.brandId);
  const bannerImage = safeExternalUrl(item.bannerImage);
  const date = item.date && /^\d{4}-\d{2}-\d{2}$/.test(item.date)
    ? new Date(`${item.date}T00:00:00`)
    : null;
  const dateLabel = date && !Number.isNaN(date.getTime())
    ? `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}/${date.getFullYear()}`
    : "Date not recorded";
  const perfumeMarkup = Array.isArray(item.perfumes) && item.perfumes.length
    ? `<ul class="discovery-perfumes">${item.perfumes.map(perfume => `<li><strong>${esc(perfume.name)}</strong>${perfume.description ? `<span class="launch-scent-notes">${esc(perfume.description)}</span>` : ""}</li>`).join("")}</ul>`
    : `<strong>${esc(item.perfume || "—")}</strong>${item.scentNotes ? `<span class="launch-scent-notes">${esc(item.scentNotes)}</span>` : ""}`;
  const brandMarkup = `<span class="launch-brand">${brand ? `<a href="${href("brands", brand.name)}">${esc(name)}</a>` : esc(name)}</span>`;
  const dateMarkup = `<time class="launch-date"${date ? ` datetime="${esc(item.date)}"` : ""}>${dateLabel}</time>`;
  const retailerMarkup = `<span class="launch-retailer">${esc(item.retailerLabel || (stores.length ? stores.join(", ") : "To be confirmed"))}</span>`;
  if (bannerImage) {
    return `<li class="launch-row has-banner">
      <div class="launch-row-meta">${brandMarkup}${dateMarkup}${retailerMarkup}</div>
      <img class="launch-banner" src="${bannerImage}" alt="${esc(name)} fragrance collection" loading="lazy">
      <div class="launch-row-content"><div class="launch-name">${perfumeMarkup}</div></div>
    </li>`;
  }
  return `<li class="launch-row">
    <div class="launch-name">${perfumeMarkup}</div>
    ${brandMarkup}
    ${dateMarkup}
    ${retailerMarkup}
  </li>`;
}
function launchHeading() {
  return `<li class="launch-row launch-heading" aria-hidden="true"><span>Perfume</span><span>Brand</span><span>Date</span><span>Retailer</span></li>`;
}
function featuredCard(item, brand) {
  const url = safeExternalUrl(item.url);
  const image = safeExternalUrl(item.image);
  return `<li class="featured-fragrance">
    ${image ? `<img src="${image}" alt="${esc(item.name)} by ${esc(brand.name)}" loading="lazy">` : ""}
    ${url ? `<a href="${url}" target="_blank" rel="noopener noreferrer">${esc(item.name)}</a>` : esc(item.name)}
  </li>`;
}
function empty(message) { return `<p class="notice">${esc(message)}</p>`; }

function render() {
  const parts = location.pathname.split("/").filter(Boolean);
  const [section, id] = parts;
  document.body.classList.toggle("home", !section);
  if (!section) return renderLaunches();
  if (section === "brands") return id ? renderBrand(id) : renderBrands();
  if (section === "stores" || section === "stockists") return id ? renderStore(id) : renderStores();
  if (section === "articles") return id ? renderArticle(id) : renderArticles();
  if (section === "contact") return renderContact();
  if (section === "my-notes") return renderMyNotes(app, data.brands);
  app.innerHTML = `<h1>Page not found</h1><p><a href="/">Back to new launches</a></p>`;
}
function renderContact() {
  app.innerHTML = `<section class="contact-page">
    <h1>Contact</h1>
    <p>Have a question, correction or fragrance discovery to share?</p>
    <form class="contact-form" aria-describedby="contact-form-note">
      <label for="contact-name">Name</label>
      <input id="contact-name" name="name" type="text" autocomplete="name" maxlength="120" required>

      <label for="contact-email">Email</label>
      <input id="contact-email" name="email" type="email" autocomplete="email" maxlength="254" required>

      <label for="contact-message">Message</label>
      <textarea id="contact-message" name="message" rows="7" maxlength="5000" required></textarea>

      <label class="contact-honeypot" aria-hidden="true">Leave this field empty
        <input name="website" type="text" tabindex="-1" autocomplete="off">
      </label>
      <p id="contact-form-note" class="contact-form-note" aria-live="polite">Your message will be sent directly to PerfumeShots.</p>
      <button type="submit">Send message</button>
    </form>
  </section>`;
  const form = document.querySelector(".contact-form");
  const note = document.querySelector("#contact-form-note");
  const submit = form.querySelector('button[type="submit"]');
  form.addEventListener("submit", async event => {
    event.preventDefault();
    submit.disabled = true;
    note.textContent = "Sending your message…";
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(form)))
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Your message could not be sent. Please try again.");
      form.reset();
      note.textContent = "Thank you. Your message has been sent.";
    } catch (error) {
      note.textContent = error.message || "Your message could not be sent. Please try again.";
    } finally {
      submit.disabled = false;
    }
  });
}
function renderLaunches() {
  const launches = [...data.launches].sort((a, b) => {
    const dateOrder = (b.date || "").localeCompare(a.date || "");
    if (dateOrder) return dateOrder;
  });
  const rows = launches.map(launchRow);
  app.innerHTML = `<a class="home-hero" href="${homeHeroLink}" target="_blank" rel="noopener noreferrer" aria-label="Explore Vyrao fragrances">
      <img src="${homeHeroImage}" alt="Vyrao fragrance campaign image">
    </a>
    <h1>New discoveries in Singapore</h1>
    <p>Perfumes recently spotted, shared or confirmed in Singapore.</p>
    ${rows.length ? `<div class="launch-list-scroll"><ul class="launch-list">${launchHeading()}${rows.map((row, index) => index >= 10 ? row.replace('<li class="launch-row">', '<li class="launch-row" hidden>') : row).join("")}</ul></div>` : empty("No discoveries have been added yet.")}
    ${rows.length > 10 ? `<button class="load-more-launches" type="button">Load more discoveries</button>` : ""}`;
  const moreButton = document.querySelector(".load-more-launches");
  if (moreButton) {
    moreButton.addEventListener("click", () => {
      const hiddenRows = [...document.querySelectorAll(".launch-list .launch-row[hidden]")];
      hiddenRows.slice(0, 8).forEach(row => row.hidden = false);
      if (!document.querySelector(".launch-list .launch-row[hidden]")) moreButton.remove();
    });
  }
}
function renderBrands() {
  const brands = [...data.brands].sort((a, b) => a.name.localeCompare(b.name));
  const groups = new Map();
  data.stores.forEach(store => {
    const fallbackGroup = store.directoryGroup || (store.type === "brand-boutique" ? "" : store.name);
    const labels = (Array.isArray(store.directoryGroups) && store.directoryGroups.length ? store.directoryGroups : [fallbackGroup]).filter(Boolean);
    const brandIds = store.brands || [];
    if (!brandIds.length) return;
    labels.forEach(label => {
      if (!groups.has(label)) groups.set(label, new Set());
      brandIds.forEach(id => groups.get(label).add(id));
    });
  });
  (data.brandGroups || []).forEach(group => {
    groups.set(group.name, new Set(group.brandIds || []));
  });
  const filters = [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  app.innerHTML = `<h1>Fragrance Directory</h1>
    <p>A curated index of niche &amp; artistic fragrance houses—in Singapore and beyond.</p>
    ${filters.length ? `<section class="brand-filter-section"><h2>Filter by stockist</h2>
      <div class="brand-filters" role="group" aria-label="Filter brands by stockist">
        <button type="button" class="brand-filter is-active" data-filter="all" aria-pressed="true">All</button>
        ${filters.map(([label]) => `<button type="button" class="brand-filter" data-filter="${esc(label)}" aria-pressed="false">${esc(label)}</button>`).join("")}
      </div>
    </section>` : ""}
    ${brands.length ? `<div class="brand-search">
      <svg class="brand-search-icon" aria-hidden="true" viewBox="0 0 24 24" focusable="false"><circle cx="10.8" cy="10.8" r="6.8"></circle><path d="m16 16 4.2 4.2"></path></svg>
      <input id="brand-search-input" type="search" aria-label="Search brands" placeholder="Search brands..." autocomplete="off">
    </div>
    <ul id="brand-results" class="brand-list">${brands.map(brand => `<li data-brand-id="${esc(brand.id)}"><a href="${href("brands", brand.name)}">${esc(brand.name)}</a></li>`).join("")}</ul>
    <p id="brand-search-empty" class="notice" role="status" hidden>No brands found.</p>` : empty("Brand listings will appear here as they are added.")}`;
  const buttons = [...document.querySelectorAll(".brand-filter")];
  const list = document.querySelector("#brand-results");
  if (!list) return;
  const search = document.querySelector("#brand-search-input");
  const emptyState = document.querySelector("#brand-search-empty");
  let activeFilter = "all";
  const applyFilters = () => {
    const allowed = activeFilter === "all" ? null : groups.get(activeFilter);
    const query = (search?.value || "").trim().toLocaleLowerCase();
    let visibleCount = 0;
    list.querySelectorAll("[data-brand-id]").forEach(row => {
      const matchesFilter = !allowed || allowed.has(row.dataset.brandId);
      const matchesSearch = !query || row.textContent.trim().toLocaleLowerCase().includes(query);
      row.hidden = !(matchesFilter && matchesSearch);
      if (!row.hidden) visibleCount++;
    });
    if (emptyState) emptyState.hidden = visibleCount !== 0;
  };
  const setFilter = label => {
    activeFilter = label;
    buttons.forEach(button => {
      const active = button.dataset.filter === label;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    applyFilters();
  };
  buttons.forEach(button => button.addEventListener("click", () => setFilter(button.dataset.filter)));
  search?.addEventListener("input", applyFilters);
}
function renderBrand(id) {
  const brand = findBySlug(data.brands, "name", id);
  if (!brand) { app.innerHTML = `<h1>Brand not found</h1><p><a href="/brands/">Browse all brands</a></p>`; return; }
  const launches = data.launches.filter(item => item.brandId === brand.id);
  const stores = data.stores.filter(store => (store.brands || []).includes(brand.id));
  const retailers = stores.filter(store => store.type !== "brand-boutique");
  const boutiques = stores.filter(store => store.type === "brand-boutique");
  const locationCount = entries => entries.reduce((count, store) => count + (store.locations || []).length, 0);
  const parseLocation = location => {
    const [building, ...addressParts] = String(location).split("|");
    return addressParts.length ? { building: building.trim(), address: addressParts.join("|").trim() } : { building: "", address: String(location).trim() };
  };
  const renderLocation = (store, location) => {
    const parsed = parseLocation(location);
    const query = [store.name, parsed.building, parsed.address].filter(Boolean).join(" ");
    return `<li class="brand-location-address">${parsed.building ? `<strong>${esc(parsed.building)}</strong>` : ""}<a href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(query)}" target="_blank" rel="noopener noreferrer">${esc(parsed.address)}</a></li>`;
  };
  const renderStoreGroup = (label, entries) => entries.length ? `<details class="brand-location-group"><summary><span>${esc(label)}</span> <span class="brand-location-count">(${locationCount(entries)})</span></summary><div class="brand-location-stores">${entries.map(store => `<section>${store.type === "brand-boutique" && (store.brands || []).includes(brand.id) ? "" : `<h3 class="brand-location-store-name"><a href="${href("stockists", store.name)}">${esc(store.name)}</a></h3>`}${store.locations?.length ? `<ul class="brand-location-addresses">${store.locations.map(location => renderLocation(store, location)).join("")}</ul>` : ""}${store.availabilityNote ? `<p class="brand-location-note">${esc(store.availabilityNote)}</p>` : ""}</section>`).join("")}</div></details>` : "";
  const officialWebsite = safeExternalUrl(brand.website);
  const officialWebsiteLabel = officialWebsite ? new URL(officialWebsite).hostname.replace(/^www\\./, "") : "";
  const logo = safeExternalUrl(brand.logoImage);
  const hero = safeExternalUrl(brand.heroImage);
  const featured = brand.featuredPerfumes || [];
  const perfumeCollection = [...(brand.perfumeCollection || [])].sort((a, b) => (Number(b.year) || 0) - (Number(a.year) || 0) || (a.sequence && b.sequence ? a.sequence - b.sequence : a.name.localeCompare(b.name)));
  app.innerHTML = `<nav class="breadcrumbs" aria-label="Breadcrumb"><ol><li><a href="/">Home</a></li><li><a href="/brands/">Fragrance Directory</a></li><li aria-current="page">${esc(brand.name)}</li></ol></nav>
    <section class="brand-identity-banner">
      <div class="brand-identity-inner">
        <section class="brand-heading">
          ${logo ? `<img class="brand-logo" src="${logo}" alt="${esc(brand.name)} logo">` : ""}
          <div><h1>${esc(brand.name)}</h1>${officialWebsite ? `<a class="brand-official-link" href="${officialWebsite}" target="_blank" rel="noopener noreferrer">${esc(officialWebsiteLabel)}</a>` : ""}${brand.description ? `<p class="brand-description">${esc(brand.description)}</p>` : ""}</div>
        </section>
      </div>
    </section>
    ${hero ? `<img class="brand-hero" src="${hero}" alt="${esc(brand.name)} campaign image" loading="lazy">` : ""}
    ${stores.length ? `<section class="brand-location-groups" aria-label="Where to find ${esc(brand.name)}">${renderStoreGroup("Multi-brand retailer", retailers)}${renderStoreGroup("Brand Boutiques", boutiques)}</section>` : ""}
    ${featured.length ? `<h2>Featured fragrances</h2><ul class="featured-fragrance-list">${featured.map(item => featuredCard(item, brand)).join("")}</ul>` : ""}
    ${perfumeCollection.length ? `<section class="perfume-collection"><h2>PERFUME COLLECTION</h2>${brand.perfumeCollectionNote ? `<p class="perfume-collection-note">${esc(brand.perfumeCollectionNote)}</p>` : ""}<input class="collection-search" id="collection-search" type="search" autocomplete="off" aria-label="Search perfume, collection, genre or notes" placeholder="Search perfume, collection, genre or notes"><p class="collection-search-count" aria-live="polite">${perfumeCollection.length} perfumes</p><ol class="perfume-collection-list">${perfumeCollection.map(item => `<li class="perfume-collection-item"${supportsCollectionNotes(brand.id) ? ` data-note-key="${esc(noteKey(brand.id, item))}"` : ""} data-search="${esc([item.name,item.year,item.collectionName,item.concentration,item.genre,item.notes,item.status,item.originalName,item.profile,...(item.aliases || []),...Object.values(item.pyramid || {})].filter(Boolean).join(" "))}"><time>${esc(item.year)}</time>${noteCheckboxMarkup(item, brand)}<div>${item.originalName ? `<strong lang="zh" class="perfume-original-name">${esc(item.originalName)}</strong><span class="perfume-english-name">${esc(item.name)}${item.concentration ? ` (${esc(item.concentration)})` : ""}</span>` : `<strong>${esc(item.name)}${item.concentration ? ` (${esc(item.concentration)})` : ""}</strong>`}${item.purchase ? `<span class="perfume-collection-status">[${esc(item.purchase.type)}] ${esc(item.purchase.ml)} mL</span>` : ""}${item.collectionName ? `<span class="perfume-collection-collection${item.collectionName === "Les Essences de Diptyque" ? " perfume-collection-essences" : ""}">${esc(item.collectionName)}</span>` : ""}<span>${esc(item.genre)}</span><span class="perfume-collection-notes">${esc(item.notes)}</span>${item.status ? `<span class="perfume-collection-status">${esc(item.status)}</span>` : ""}${item.pyramid ? `<details class="scent-pyramid"><summary>Scent notes</summary>${item.profile ? `<p><strong>Profile</strong> ${esc(item.profile)}</p>` : ""}${[["Top",item.pyramid.top],["Heart",item.pyramid.mid],["Base",item.pyramid.base]].map(([label,value]) => `<p><strong>${label}</strong> ${esc(value)}</p>`).join("")}</details>` : ""}${item.vibes ? `<details class="scent-pyramid"><summary>Vibes</summary><p>${esc(item.vibes)}</p></details>` : ""}${noteFieldMarkup(item, brand)}</div></li>`).join("")}</ol></section>` : ""}
`;
  bindCollectionNotes(brand, perfumeCollection);
  const locationAccordions = [...document.querySelectorAll(".brand-location-group")];
  locationAccordions.forEach(accordion => accordion.addEventListener("toggle", () => {
    if (accordion.open) locationAccordions.forEach(other => { if (other !== accordion) other.open = false; });
  }));
  const collectionSearch = document.querySelector("#collection-search");
  if (collectionSearch) {
    const collectionRows = [...document.querySelectorAll(".perfume-collection-item")];
    const count = document.querySelector(".collection-search-count");
    collectionSearch.addEventListener("input", () => {
      const query = collectionSearch.value.trim().toLocaleLowerCase();
      let visible = 0;
      collectionRows.forEach(row => {
        const matches = row.dataset.search.toLocaleLowerCase().includes(query);
        row.hidden = !matches;
        if (matches) visible++;
      });
      count.textContent = query ? `${visible} of ${collectionRows.length} perfumes` : `${collectionRows.length} perfumes`;
    });
  }

}

function renderArticles() {
  const articles = [...(data.articles || [])].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const categories = [...new Set(articles.map(article => article.category).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  app.innerHTML = `<h1>Articles</h1>
    <p>Perfume notes, reviews and stories from Singapore.</p>
    ${categories.length ? `<section class="brand-filter-section"><h2>Filter by category</h2>
      <div class="brand-filters" role="group" aria-label="Filter articles by category">
        <button type="button" class="brand-filter is-active" data-category-filter="all" aria-pressed="true">All</button>
        ${categories.map(category => `<button type="button" class="brand-filter" data-category-filter="${esc(category)}" aria-pressed="false">${esc(category)}</button>`).join("")}
      </div>
    </section>` : ""}
    ${articles.length ? `<section class="grid article-grid">${articles.map(article => {
      const brand = data.brands.find(item => item.id === article.brandId);
      return `<article class="card article-card" data-category="${esc(article.category || "")}">
        ${article.category ? `<p class="article-category">${esc(article.category)}</p>` : ""}
        <h2><a href="${href("articles", article.slug || article.id)}">${esc(article.title)}</a></h2>
        ${article.date ? `<p class="article-date"><time datetime="${esc(article.date)}">${esc(article.date)}</time></p>` : ""}
        <p>${esc(article.excerpt || "")}</p>
        ${brand ? `<p><a href="${href("brands", brand.name)}">${esc(brand.name)}</a></p>` : ""}
      </article>`;
    }).join("")}</section>` : empty("Articles will appear here as they are added.")}`;
  const buttons = [...document.querySelectorAll("[data-category-filter]")];
  const cards = [...document.querySelectorAll(".article-card")];
  buttons.forEach(button => button.addEventListener("click", () => {
    const category = button.dataset.categoryFilter;
    cards.forEach(card => { card.hidden = category !== "all" && card.dataset.category !== category; });
    buttons.forEach(item => {
      const active = item === button;
      item.classList.toggle("is-active", active);
      item.setAttribute("aria-pressed", String(active));
    });
  }));
}
function renderArticle(slugValue) {
  const article = (data.articles || []).find(item => (item.slug || item.id) === slugValue);
  if (!article) { app.innerHTML = `<h1>Article not found</h1><p><a href="/articles/">Browse articles</a></p>`; return; }
  const brand = data.brands.find(item => item.id === article.brandId);
  const stores = (article.storeIds || []).map(id => data.stores.find(store => store.id === id)).filter(Boolean);
  const productUrl = safeExternalUrl(article.productUrl);
  app.innerHTML = `<p><a href="/articles/">All articles</a></p>
    <article class="article">
      <h1>${esc(article.title)}</h1>
      ${article.category ? `<p class="article-category">${esc(article.category)}</p>` : ""}
      ${article.date ? `<p class="article-date"><time datetime="${esc(article.date)}">${esc(article.date)}</time></p>` : ""}
      ${brand ? `<p class="article-brand">About <a href="${href("brands", brand.name)}">${esc(brand.name)}</a></p>` : ""}
      <div class="article-body">${(article.body || []).map(paragraph => `<p>${esc(paragraph)}</p>`).join("")}</div>
      ${stores.length ? `<h2>Find it in Singapore</h2><ul>${stores.map(store => `<li><a href="${href("stockists", store.name)}">${esc(store.name)}</a></li>`).join("")}</ul>` : ""}
      ${productUrl ? `<p class="article-retailer"><a href="${productUrl}" target="_blank" rel="noopener noreferrer">View ${esc(article.perfume || "this perfume")} at Amaris</a></p>` : ""}
    </article>`;
}

function renderStores() {
  const stores = data.stores.filter(store => store.showInStockistDirectory !== false).sort((a, b) => a.name.localeCompare(b.name));
  const renderEntry = store => {
    const locations = store.locations || [];
    const brands = (store.brands || []).map(id => data.brands.find(brand => brand.id === id)).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));
    const destination = store.type === "brand-boutique"
      ? brands.map(brand => `<a href="${href("brands", brand.name)}">View ${esc(brand.name)} fragrance collection</a>`).join("")
      : `<a href="${href("stockists", store.name)}">View ${esc(store.name)} stockist details and brands</a>`;
    const displayName = store.type === "brand-boutique" && brands.length === 1 ? brands[0].name : store.name;
    return `<details class="stockist-accordion"><summary>${esc(displayName)}${locations.length > 1 ? ` <span class="stockist-accordion-count">(${locations.length})</span>` : ""}</summary><div class="stockist-accordion-content">${locations.length ? `<ul class="stockist-accordion-addresses">${locations.map(location => `<li>${locationMapLink(location, store)}</li>`).join("")}</ul>` : ""}<div class="stockist-accordion-links">${destination}</div></div></details>`;
  };
  const group = (items, title) => items.length ? `<section class="stockist-group"><h2>${title}</h2><div class="stockist-accordion-list">${items.map(renderEntry).join("")}</div></section>` : "";
  const boutiques = stores.filter(store => store.type === "brand-boutique");
  const multiBrand = stores.filter(store => store.type !== "brand-boutique");
  app.innerHTML = `<nav class="breadcrumbs" aria-label="Breadcrumb"><ol><li><a href="/">Home</a></li><li aria-current="page">Stockists</li></ol></nav><section class="stockists-page-banner"><div class="stockists-page-banner-inner"><h1>Stockists</h1><p>Find multi-brand retailers and brand boutiques in Singapore.</p></div></section>${stores.length ? `${group(multiBrand, "Multi-brand retailers")}${group(boutiques, "Brand Boutiques")}` : empty("Stockist listings will appear here as they are added.")}`;
  const accordions = [...document.querySelectorAll(".stockist-accordion")];
  accordions.forEach(accordion => accordion.addEventListener("toggle", () => {
    if (accordion.open) accordions.forEach(other => { if (other !== accordion) other.open = false; });
  }));
}
function renderStore(id) {
  const store = findBySlug(data.stores, "name", id);
  if (!store) { app.innerHTML = `<h1>Stockist not found</h1><p><a href="/stockists/">Browse all stockists</a></p>`; return; }
  const brands = (store.brands || []).map(id => data.brands.find(brand => brand.id === id)).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));
  const launches = data.launches.filter(item => (item.stockists || []).includes(store.id));
  const stockistName = store.type === "brand-boutique" && brands.length === 1 ? brands[0].name : store.name;
  const storeUrl = safeExternalUrl(store.url);
  const storeWebsiteLabel = storeUrl ? new URL(store.url).hostname.replace("www.", "") : "";
  const locations = store.locations || [];
  app.innerHTML = `<nav class="breadcrumbs" aria-label="Breadcrumb"><ol><li><a href="/">Home</a></li><li><a href="/stockists/">Stockists</a></li><li aria-current="page">${esc(stockistName)}</li></ol></nav>
    <section class="stockist-identity-banner">
      <div class="stockist-identity-inner">
        <h1>${esc(stockistName)}</h1>
        ${storeUrl ? `<a class="stockist-official-link" href="${storeUrl}" target="_blank" rel="noopener noreferrer">${esc(storeWebsiteLabel)}</a>` : ""}
      </div>
    </section>
    ${locations.length ? `<section class="stockist-detail-locations"><h2>${locations.length === 1 ? "Address" : "Locations"}</h2><ul class="stockist-detail-addresses">${locations.map(location => `<li>${locationMapLink(location, store)}</li>`).join("")}</ul></section>` : ""}
    ${store.availabilityNote ? `<p class="notice">${esc(store.availabilityNote)}</p>` : ""}
    ${store.type === "brand-boutique" ? "" : `<h2>Brands carried</h2>${brands.length ? `<ul class="brand-list stockist-brand-list">${brands.map(brand => `<li><a href="${href("brands", brand.name)}">${esc(brand.name)}</a></li>`).join("")}</ul>` : empty("No brands are listed for this store yet.")}`}
    <h2>Recent discoveries</h2>${launches.length ? `<div class="launch-list-scroll"><ul class="launch-list">${launchHeading()}${launches.map(launchRow).join("")}</ul></div>` : empty("No recent discoveries are listed for this store yet.")}`;
}

initMyNotes();
window.addEventListener("popstate", render);
fetch("/data.json", { cache: "no-cache" }).then(response => {
  if (!response.ok) throw new Error("Unable to load site data");
  return response.json();
}).then(async siteData => {
  // Keep hidden records in data.json while excluding them from public site views.
  const hiddenBrandIds = new Set((siteData.brands || []).filter(brand => brand.hidden).map(brand => brand.id));
  siteData.brands = (siteData.brands || []).filter(brand => !brand.hidden);
  siteData.stores = (siteData.stores || [])
    .filter(store => !store.hidden)
    .map(store => ({ ...store, brands: (store.brands || []).filter(brandId => !hiddenBrandIds.has(brandId)) }));
  siteData.brandGroups = (siteData.brandGroups || [])
    .map(group => ({ ...group, brandIds: (group.brandIds || []).filter(brandId => !hiddenBrandIds.has(brandId)) }));
  siteData.launches = (siteData.launches || []).filter(item =>
    !hiddenBrandIds.has(item.brandId) &&
    !(item.brandId === "pana-dora" && String(item.perfume || "").trim().toLowerCase() === "aswan")
  );
  try {
    const response = await fetch("/aswan-brand.json", { cache: "no-cache" });
    if (response.ok) {
      const aswan = await response.json();
      if (!siteData.brands.some(brand => brand.id === aswan.id)) siteData.brands.push(aswan);
      const amaris = siteData.stores.find(store => store.id === "amaris");
      if (amaris) {
        amaris.brands = amaris.brands || [];
        if (!amaris.brands.includes(aswan.id)) amaris.brands.push(aswan.id);
      }
    }
  } catch (error) {
    console.error("Unable to load Aswan directory data", error);
  }
  const unlistedSlug = document.documentElement.dataset.unlistedBrand;
  if (unlistedSlug && location.pathname.replace(/\/$/, "") === "/brands/" + unlistedSlug) {
    try {
      const response = await fetch("/api/unlisted-brand?slug=" + encodeURIComponent(unlistedSlug), { cache: "no-store" });
      if (!response.ok) throw new Error("Unable to load unlisted brand");
      const brand = await response.json();
      if (!siteData.brands.some(item => item.id === brand.id)) siteData.brands.push(brand);
    } catch (error) {
      console.error("Unable to load unlisted brand", error);
    }
  }
  data = siteData;
  render();
}).catch(() => {
  app.innerHTML = "<h1>Site data could not be loaded</h1><p>Please refresh the page later.</p>";
});
