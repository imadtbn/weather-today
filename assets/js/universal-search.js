// universal-search.js — محرك البحث العالمي الموحد | Weather Today
// فهرس محلي موحد + تطبيع عربي + بحث جغرافي احتياطي + لوحة مفاتيح كاملة

const rootUrl = new URL("../../", import.meta.url).href;
const INDEX_URL = new URL("data/search-index.json", rootUrl).href;
const GEO_URL = "https://geocoding-api.open-meteo.com/v1/search";
const HISTORY_KEY = "wt-search-history-v1";
const MAX_HISTORY = 8;
const AR_DIACRITICS = /[ً-ْٰـ]/g;

function normalize(v) {
  return String(v || "").toLowerCase()
    .replace(AR_DIACRITICS, "")
    .replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي")
    .replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
}
function isSubsequence(n, h) {
  let i = 0;
  for (const ch of h) { if (ch === n[i]) i++; if (i === n.length) return true; }
  return false;
}

let INDEX = [];
let listboxSequence = 0;
async function loadIndex() {
  if (INDEX.length) return INDEX;
  const res = await fetch(INDEX_URL, { credentials: "same-origin" });
  if (!res.ok) throw new Error("index " + res.status);
  INDEX = await res.json();
  return INDEX;
}

function scoreEntry(e, q) {
  const nq = normalize(q);
  if (!nq) return 0;
  const fields = [e.name, e.latin, e.country, e.region, e.continent, ...(e.aliases || [])];
  let best = 0;
  for (const raw of fields) {
    const nf = normalize(raw);
    if (!nf) continue;
    let s = 0;
    if (nf === nq) s = 100;
    else if (nf.startsWith(nq)) s = 80;
    else if ((" " + nf).includes(" " + nq)) s = 60;
    else if (nf.includes(nq)) s = 40;
    else if (nq.length >= 4 && isSubsequence(nq, nf)) s = 20;
    if (s > best) best = s;
  }
  if (normalize(e.name) === nq) best += 10;
  return best;
}
function searchLocal(q, limit = 8) {
  return INDEX.map((e) => ({ e, s: scoreEntry(e, q) }))
    .filter((r) => r.s >= 20)
    .sort((a, b) => b.s - a.s)
    .slice(0, limit).map((r) => r.e);
}

let geoCtrl = null;
async function searchGeo(q) {
  try { geoCtrl?.abort(); } catch {}
  geoCtrl = new AbortController();
  const res = await fetch(`${GEO_URL}?name=${encodeURIComponent(q)}&count=8&language=ar&format=json`,
    { signal: geoCtrl.signal });
  if (!res.ok) return [];
  const data = await res.json();
  return (data.results || []).map((r) => ({
    id: "geo:" + r.id, type: "town", name: r.name, latin: r.name,
    country: r.country || "", region: r.admin1 || "", continent: "",
    lat: r.latitude, lon: r.longitude,
    url: `${rootUrl}world-search/?q=${encodeURIComponent(r.name)}&lat=${r.latitude}&lon=${r.longitude}`
  }));
}

function readHistory() {
  try { const v = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]"); return Array.isArray(v) ? v : []; }
  catch { return []; }
}
function pushHistory(item) {
  const list = readHistory().filter((h) => h.url !== item.url);
  list.unshift({ name: item.name, url: item.url });
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, MAX_HISTORY))); } catch {}
}

const META_LABEL = { wilaya: "ولاية جزائرية", "arab-capital": "عاصمة عربية", capital: "عاصمة عالمية", town: "مدينة أو بلدة", geo: "نتيجة عالمية", history: "بحث سابق" };

function enhance(form) {
  const input = form.querySelector('input[type="search"]');
  if (!input || input.dataset.wsBound) return;
  input.dataset.wsBound = "1";
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-autocomplete", "list");
  input.setAttribute("aria-expanded", "false");
  const listboxId = form.id === "global-search" ? "global-search-listbox" : `universal-search-listbox-${++listboxSequence}`;
  input.setAttribute("aria-controls", listboxId);
  input.setAttribute("aria-haspopup", "listbox");
  input.setAttribute("dir", "auto");

  const list = document.createElement("ul");
  list.id = listboxId;
  list.className = "ws-listbox";
  list.setAttribute("role", "listbox");
  list.hidden = true;
  form.append(list);

  const status = document.createElement("div");
  status.className = "ws-status";
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  form.append(status);

  let items = [], active = -1, timer = null, seq = 0;
  const initialQuery = new URLSearchParams(window.location.search).get("q")?.trim().slice(0, 80) || "";
  if (!input.value && initialQuery) input.value = initialQuery;

  const close = () => {
    list.hidden = true; active = -1;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
  };
  const open = () => input.setAttribute("aria-expanded", "true");

  function render(results) {
    items = results; active = -1;
    list.replaceChildren();
    if (!results.length) { close(); status.textContent = "لا توجد نتائج مطابقة."; return; }
    results.forEach((r, i) => {
      const li = document.createElement("li");
      li.id = `ws-opt-${i}`;
      li.setAttribute("role", "option");
      li.setAttribute("aria-selected", "false");
      li.dataset.kind = r.type || "result";
      const a = document.createElement("a");
      a.href = r.url;
      a.className = "ws-option";
      const name = document.createElement("span"); name.className = "ws-name";
      name.textContent = r.name + (r.country && normalize(r.country) !== normalize(r.name) ? " — " + r.country : "");
      const meta = document.createElement("span"); meta.className = "ws-meta";
      meta.textContent = META_LABEL[r.type] || "";
      a.append(name, meta);
      a.addEventListener("click", () => pushHistory(r));
      li.append(a);
      list.append(li);
    });
    list.hidden = false; open();
    status.textContent = `${results.length} نتائج. تنقّل بالأسهم واختر بإدخال.`;
  }

  function setActive(next) {
    if (!items.length) return;
    active = (next + items.length) % items.length;
    [...list.children].forEach((li, i) => li.setAttribute("aria-selected", String(i === active)));
    input.setAttribute("aria-activedescendant", list.children[active].id);
    list.children[active].scrollIntoView({ block: "nearest" });
  }

  async function run(q) {
    const my = ++seq;
    try {
      await loadIndex();
      let results = searchLocal(q, 8);
      status.textContent = "جارٍ البحث في المدن والبلدات…";
      if (results.length < 5 || q.length >= 4) {
        try {
          const geo = await searchGeo(q);
          if (my === seq) {
            const known = new Set(results.map((r) => normalize(r.name)));
            results = results.concat(geo.filter((g) => !known.has(normalize(g.name))));
          }
        } catch (e) { if (e.name !== "AbortError") console.warn(e); }
      }
      if (my === seq) render(results.slice(0, 8));
    } catch (e) { console.warn("search failed", e); }
  }

  input.addEventListener("input", () => {
    clearTimeout(timer);
    try { geoCtrl?.abort(); } catch {}
    const q = input.value.trim();
    timer = setTimeout(() => {
      if (q.length >= 2) run(q);
      else if (!q) render(readHistory().map((h) => ({ ...h, type: "history", latin: "", aliases: [] })));
      else close();
    }, 250);
  });
  input.addEventListener("focus", () => {
    if (!input.value.trim() && readHistory().length)
      render(readHistory().map((h) => ({ ...h, type: "history", latin: "", aliases: [] })));
  });
  input.addEventListener("keydown", (ev) => {
    if (list.hidden) { if (ev.key === "ArrowDown" && items.length) { ev.preventDefault(); setActive(0); } return; }
    if (ev.key === "ArrowDown") { ev.preventDefault(); setActive(active + 1); }
    else if (ev.key === "ArrowUp") { ev.preventDefault(); setActive(active - 1); }
    else if (ev.key === "Enter" && active >= 0) {
      ev.preventDefault(); pushHistory(items[active]);
      window.location.href = items[active].url;
    }
    else if (ev.key === "Escape") { close(); input.blur(); }
  });
  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const q = input.value.trim();
    if (active >= 0 && items[active]) { pushHistory(items[active]); window.location.href = items[active].url; }
    else if (q) window.location.href = `${rootUrl}world-search/?q=${encodeURIComponent(q)}`;
  });
  document.addEventListener("click", (ev) => { if (!form.contains(ev.target)) close(); });
  if (input.value.trim().length >= 2) run(input.value.trim());
}

document.querySelectorAll("#global-search, form[data-universal-search]").forEach(enhance);

document.addEventListener("keydown", (event) => {
  const isShortcut = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k";
  const isSlash = event.key === "/" && !/input|textarea|select/i.test(document.activeElement?.tagName || "");
  if (!isShortcut && !isSlash) return;
  event.preventDefault();
  const input = document.querySelector("#global-search input[type=search], form[data-universal-search] input[type=search]");
  if (input) { input.focus(); input.select(); }
});
