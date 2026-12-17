// Lokesh M — Portfolio Command Studio (Admin v2)
// Strict Firebase Auth (lokesh152005@gmail.com), Real-Time Firestore site_v2 CMS,
// Analytics v2 Intelligence (Chart.js + Leaflet), Messages Inbox & Cloudinary Signed Upload.

import { app, db } from "/js/firebase-config.js";
import {
  getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import {
  doc, collection, onSnapshot, setDoc, updateDoc, deleteDoc, getDocs,
  query, orderBy, limit, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import {
  ADMIN_EMAIL, CLOUDINARY_CLOUD_NAME, DEFAULT_SITE, FIRESTORE_RULES_SNIPPET
} from "/admin/defaults.js";

const auth = app ? getAuth(app) : null;
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));

/* ---------- Safe DOM & Formatting Helpers ---------- */
function el(tag, props, children) {
  const node = document.createElement(tag);
  if (props) {
    Object.keys(props).forEach((k) => {
      const v = props[k];
      if (v == null || v === false) return;
      if (k === "class") node.className = v;
      else if (k === "text") node.textContent = v;
      else if (k === "style" && typeof v === "object") Object.assign(node.style, v);
      else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2).toLowerCase(), v);
      else node.setAttribute(k, v === true ? "" : String(v));
    });
  }
  (children || []).forEach((c) => {
    if (c == null || c === false) return;
    node.appendChild(typeof c === "string" || typeof c === "number" ? document.createTextNode(String(c)) : c);
  });
  return node;
}

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function previewSrc(url) {
  const s = String(url || "").trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s) || s.startsWith("/") || s.startsWith("data:")) return s;
  return "/" + s;
}

function fmtRel(ms) {
  if (!ms) return "—";
  const diff = Math.max(0, Date.now() - ms);
  if (diff < 60000) return "Just now";
  if (diff < 3600000) return Math.floor(diff / 60000) + "m ago";
  if (diff < 86400000) return Math.floor(diff / 3600000) + "h ago";
  return Math.floor(diff / 86400000) + "d ago";
}

function fmtDur(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  if (s < 60) return s + "s";
  const m = Math.floor(s / 60);
  const r = s % 60;
  return r ? `${m}m ${r}s` : `${m}m`;
}

function fmtDate(ms) {
  if (!ms) return "—";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      dateStyle: "medium",
      timeStyle: "short"
    }).format(new Date(ms));
  } catch (e) {
    return new Date(ms).toLocaleString();
  }
}

let toastTimer = null;
function toast(msg, isErr = false) {
  const t = $("#toast");
  if (!t) return;
  t.textContent = msg;
  t.classList.toggle("is-err", !!isErr);
  t.classList.add("is-open");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("is-open"), 3400);
}

/* ---------- State ---------- */
const state = {
  user: null,
  site: clone(DEFAULT_SITE),
  seededDocs: new Set(),
  settings: { cloudinaryPreset: "" },
  messages: [],
  msgFilter: "all",
  visitors: [],
  visitorFilter: "all",
  visitorSearch: "",
  summary: { totalVisits: 0, uniqueVisitors: 0, mobileVisits: 0, desktopVisits: 0, tabletVisits: 0 },
  daily: {},
  monthly: {},
  pages: {},
  unsubs: [],
  charts: {},
  map: null,
  mapLayer: null,
  currentView: "overview"
};

function getPreset() {
  return (state.settings && state.settings.cloudinaryPreset)
    || (() => { try { return localStorage.getItem("cloudinary_preset") || ""; } catch (e) { return ""; } })();
}

/* ---------- Theme Toggle ---------- */
function initThemeToggle() {
  $$("[data-theme-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      try { localStorage.setItem("admin_theme", next); } catch (e) {}
      if (state.user) {
        renderCharts();
        updateMapTiles();
      }
    });
  });
}

/* ---------- Cloudinary Uploader (Signed Vercel API Primary + Unsigned Preset Fallback) ---------- */
async function uploadToCloudinary(file, folder = "portfolio", onProgress) {
  if (!file) throw new Error("No file selected");
  if (!file.type.startsWith("image/")) throw new Error("Please select an image file (PNG, JPG, WebP, SVG).");
  if (file.size > 12 * 1024 * 1024) throw new Error("Image must be under 12 MB.");

  if (onProgress) onProgress("Authorizing upload…");

  // 1. Try Signed Upload via Vercel Serverless /api/cloudinary-sign (zero secret in client!)
  let signed = null;
  if (auth && auth.currentUser) {
    try {
      const idToken = await auth.currentUser.getIdToken();
      const signRes = await fetch("/api/cloudinary-sign", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + idToken
        },
        body: JSON.stringify({ folder })
      });
      if (signRes.ok) {
        signed = await signRes.json();
      }
    } catch (e) {
      signed = null;
    }
  }

  const fd = new FormData();
  fd.append("file", file);

  let cloudName = CLOUDINARY_CLOUD_NAME;
  if (signed && signed.signature && signed.apiKey) {
    cloudName = signed.cloudName || CLOUDINARY_CLOUD_NAME;
    fd.append("api_key", signed.apiKey);
    fd.append("timestamp", String(signed.timestamp));
    fd.append("signature", signed.signature);
    fd.append("folder", signed.folder || folder);
  } else {
    const preset = getPreset().trim();
    if (!preset) {
      throw new Error("Add CLOUDINARY_API_KEY & CLOUDINARY_API_SECRET in Vercel Env Vars, OR set an Unsigned Upload Preset in Cloud & Database Settings.");
    }
    fd.append("upload_preset", preset);
    fd.append("folder", folder);
  }

  if (onProgress) onProgress("Uploading to Cloudinary…");
  const upRes = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`, {
    method: "POST",
    body: fd
  });
  const data = await upRes.json();
  if (!upRes.ok || !data.secure_url) {
    throw new Error((data && data.error && data.error.message) || "Cloudinary upload failed");
  }
  return data.secure_url;
}

/* ---------- Modal Engine ---------- */
let modalSubmitHandler = null;
function openModal(title, fieldsBuilder, onSubmit, saveLabel = "Save Live") {
  $("#modal-title").textContent = title;
  $("#modal-save").textContent = saveLabel;
  const body = $("#modal-body");
  body.textContent = "";
  fieldsBuilder(body);
  modalSubmitHandler = onSubmit;
  $("#modal-backdrop").hidden = false;
  const firstInput = $("input:not([type=hidden]), textarea, select", body);
  if (firstInput) setTimeout(() => firstInput.focus(), 40);
}

function closeModal() {
  $("#modal-backdrop").hidden = true;
  modalSubmitHandler = null;
}

function initModalEvents() {
  $("#modal-close").addEventListener("click", closeModal);
  $("#modal-cancel").addEventListener("click", closeModal);
  $("#modal-backdrop").addEventListener("click", (e) => {
    if (e.target === $("#modal-backdrop")) closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("#modal-backdrop").hidden) closeModal();
  });
  $("#modal-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!modalSubmitHandler) return;
    const saveBtn = $("#modal-save");
    const orig = saveBtn.textContent;
    saveBtn.disabled = true;
    saveBtn.textContent = "Saving…";
    try {
      await modalSubmitHandler(new FormData(e.target), e.target);
      closeModal();
    } catch (err) {
      toast((err && err.message) || "Could not save changes", true);
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = orig;
    }
  });
}

function fieldInput(name, label, value = "", opts = {}) {
  const attrs = {
    class: "f-input",
    id: "f-" + name,
    name,
    type: opts.type || "text",
    value: value ?? "",
    placeholder: opts.placeholder || "",
    required: !!opts.required
  };
  return el("div", { class: "f-group" }, [
    el("label", { for: "f-" + name, text: label }),
    el("input", attrs),
    opts.hint ? el("span", { class: "f-hint", text: opts.hint }) : null
  ]);
}

function fieldTextarea(name, label, value = "", opts = {}) {
  const ta = el("textarea", {
    class: "f-textarea",
    id: "f-" + name,
    name,
    placeholder: opts.placeholder || "",
    required: !!opts.required
  });
  ta.value = value ?? "";
  if (opts.rows) ta.rows = opts.rows;
  return el("div", { class: "f-group" }, [
    el("label", { for: "f-" + name, text: label }),
    ta,
    opts.hint ? el("span", { class: "f-hint", text: opts.hint }) : null
  ]);
}

function fieldSelect(name, label, value, options) {
  const sel = el("select", { class: "f-select", id: "f-" + name, name },
    options.map(([val, text]) => {
      const opt = el("option", { value: val, text });
      if (String(val) === String(value)) opt.selected = true;
      return opt;
    })
  );
  return el("div", { class: "f-group" }, [
    el("label", { for: "f-" + name, text: label }),
    sel
  ]);
}

function fieldCheck(name, label, checked = false) {
  const inp = el("input", { type: "checkbox", name, id: "f-" + name });
  inp.checked = !!checked;
  return el("label", { class: "f-check", for: "f-" + name }, [inp, el("span", { text: label })]);
}

function fieldCloudinaryImage(name, label, currentUrl = "", folder = "portfolio") {
  const urlInput = el("input", {
    class: "f-input",
    id: "f-" + name,
    name,
    type: "text",
    value: currentUrl || "",
    placeholder: "https://res.cloudinary.com/... or image/..."
  });
  const imgPrev = el("img", {
    class: "cloud-upload__preview",
    src: previewSrc(currentUrl) || "/image/optimized/logo-128.png?v=6",
    alt: "Preview"
  });
  const statusEl = el("span", { class: "f-hint", text: "Paste an image URL or upload directly to Cloudinary." });
  const fileInput = el("input", { type: "file", accept: "image/*", hidden: true });
  const uploadBtn = el("button", { class: "btn btn--sm btn--primary", type: "button", text: "Upload to Cloudinary" });

  urlInput.addEventListener("input", () => {
    const p = previewSrc(urlInput.value);
    if (p) imgPrev.src = p;
  });

  uploadBtn.addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", async () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    uploadBtn.disabled = true;
    try {
      const url = await uploadToCloudinary(file, folder, (msg) => { statusEl.textContent = msg; });
      urlInput.value = url;
      imgPrev.src = url;
      statusEl.textContent = "Uploaded to Cloudinary successfully!";
      toast("Image uploaded to Cloudinary");
    } catch (err) {
      statusEl.textContent = err.message;
      toast(err.message, true);
    } finally {
      uploadBtn.disabled = false;
      fileInput.value = "";
    }
  });

  return el("div", { class: "f-group" }, [
    el("label", { for: "f-" + name, text: label }),
    el("div", { class: "cloud-upload" }, [
      el("div", { class: "cloud-upload__row" }, [imgPrev, uploadBtn, fileInput]),
      urlInput,
      statusEl
    ])
  ]);
}

/* ---------- Firestore Save Helper ---------- */
async function saveSiteDoc(docId, data, msg = "Saved & published live!") {
  if (!db) throw new Error("Firestore not initialized");
  await setDoc(doc(db, "site_v2", docId), {
    ...data,
    updatedAt: serverTimestamp()
  }, { merge: true });
  state.site[docId] = clone(data);
  state.seededDocs.add(docId);
  toast(msg);
}

/* ---------- Navigation & Mobile Drawer ---------- */
const VIEW_TITLES = {
  overview: "Overview & Insights",
  visitors: "Live Visitor Intelligence",
  messages: "Messages Inbox",
  mirror: "Click-to-Edit Live Site Mirror",
  experience: "Experience & Education",
  projects: "Work & Featured Projects",
  skills: "Technical Skills Stack",
  certifications: "Certifications Vault",
  achievements: "Achievements Deck",
  settings: "Cloud & Database Settings"
};

function switchView(viewId) {
  state.currentView = viewId;
  $$(".side-btn[data-view]").forEach((b) => b.classList.toggle("is-active", b.dataset.view === viewId));
  $$(".view").forEach((v) => v.classList.toggle("is-active", v.id === "view-" + viewId));
  $("#topbar-title").textContent = VIEW_TITLES[viewId] || "Command Studio";
  $("#sidebar").classList.remove("is-open");
  $("#drawer-scrim").classList.remove("is-open");

  if (viewId === "overview") {
    setTimeout(() => {
      renderCharts();
      if (state.map) state.map.invalidateSize();
    }, 80);
  }
}

function initNav() {
  $$(".side-btn[data-view]").forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.view));
  });
  $("#mobile-drawer-btn").addEventListener("click", () => {
    $("#sidebar").classList.toggle("is-open");
    $("#drawer-scrim").classList.toggle("is-open");
  });
  $("#drawer-scrim").addEventListener("click", () => {
    $("#sidebar").classList.remove("is-open");
    $("#drawer-scrim").classList.remove("is-open");
  });
}

/* ---------- Real-Time Listeners (Started ONLY after Admin Auth) ---------- */
function detachListeners() {
  state.unsubs.forEach((u) => { try { u(); } catch (e) {} });
  state.unsubs = [];
}

function attachListeners() {
  detachListeners();
  if (!db) return;

  // 1. site_v2 collection (live CMS + settings)
  state.unsubs.push(onSnapshot(collection(db, "site_v2"), (snap) => {
    state.seededDocs.clear();
    snap.forEach((d) => {
      if (d.id === "settings") {
        state.settings = { ...state.settings, ...d.data() };
        const inp = $("#set-cloud-preset");
        if (inp && state.settings.cloudinaryPreset) inp.value = state.settings.cloudinaryPreset;
      } else if (d.id in DEFAULT_SITE) {
        state.seededDocs.add(d.id);
        state.site[d.id] = { ...clone(DEFAULT_SITE[d.id]), ...d.data() };
      }
    });
    $("#seed-banner").hidden = state.seededDocs.size >= 5;
    renderAllCmsViews();
  }, (err) => toast("Firestore site_v2 error: " + err.message, true)));

  // 2. Contact Messages Inbox
  const msgQ = query(collection(db, "messages"), orderBy("timestamp", "desc"), limit(150));
  state.unsubs.push(onSnapshot(msgQ, (snap) => {
    state.messages = [];
    snap.forEach((d) => {
      const data = d.data();
      const tsMs = data.createdAtMs
        || (data.timestamp && data.timestamp.toMillis ? data.timestamp.toMillis() : 0);
      state.messages.push({ id: d.id, ...data, _tsMs: tsMs });
    });
    renderMessages();
    renderOverviewKPIs();
  }, () => {
    // Fallback without orderBy if legacy docs lack timestamp index
    state.unsubs.push(onSnapshot(collection(db, "messages"), (snap2) => {
      state.messages = [];
      snap2.forEach((d) => {
        const data = d.data();
        const tsMs = data.createdAtMs || (data.timestamp && data.timestamp.toMillis ? data.timestamp.toMillis() : 0);
        state.messages.push({ id: d.id, ...data, _tsMs: tsMs });
      });
      state.messages.sort((a, b) => (b._tsMs || 0) - (a._tsMs || 0));
      renderMessages();
      renderOverviewKPIs();
    }));
  }));

  // 3. Analytics v2 Summary
  state.unsubs.push(onSnapshot(doc(db, "analytics_v2", "summary"), (d) => {
    if (d.exists()) state.summary = { ...state.summary, ...d.data() };
    renderOverviewKPIs();
    renderCharts();
  }));

  // 4. Analytics v2 Visitors List
  const visQ = query(collection(db, "analytics_v2", "visitors", "list"), orderBy("lastActiveMs", "desc"), limit(250));
  state.unsubs.push(onSnapshot(visQ, (snap) => {
    state.visitors = [];
    snap.forEach((d) => state.visitors.push({ id: d.id, ...d.data() }));
    renderOverviewKPIs();
    renderVisitorsTable();
    renderStatesLeaderboard();
    renderVisitorMap();
  }, () => {}));

  // 5. Analytics v2 Daily (last 30 docs)
  state.unsubs.push(onSnapshot(collection(db, "analytics_v2", "daily", "days"), (snap) => {
    state.daily = {};
    snap.forEach((d) => { state.daily[d.id] = d.data(); });
    renderOverviewKPIs();
    renderCharts();
  }, () => {}));

  // 6. Analytics v2 Monthly
  state.unsubs.push(onSnapshot(collection(db, "analytics_v2", "monthly", "months"), (snap) => {
    state.monthly = {};
    snap.forEach((d) => { state.monthly[d.id] = d.data(); });
    renderOverviewKPIs();
    renderCharts();
  }, () => {}));

  // 7. Analytics v2 Section Views
  state.unsubs.push(onSnapshot(doc(db, "analytics_v2", "pages"), (d) => {
    state.pages = d.exists() ? d.data() : {};
    renderCharts();
  }, () => {}));
}

/* ---------- Render 1: Overview KPIs + Charts + Map + India States ---------- */
function getOnlineCount() {
  const cutoff = Date.now() - 95 * 1000;
  return state.visitors.filter((v) => (v.lastActiveMs || 0) >= cutoff).length;
}

function renderOverviewKPIs() {
  const online = getOnlineCount();
  const todayKey = new Date().toISOString().slice(0, 10);
  const monthKey = todayKey.slice(0, 7);
  const todayDoc = state.daily[todayKey] || {};
  const monthDoc = state.monthly[monthKey] || {};
  const unread = state.messages.filter((m) => m.read !== true).length;

  $("#live-now-count").textContent = String(online);
  $("#kpi-live").textContent = String(online);
  $("#kpi-today").textContent = String(todayDoc.visits || 0);
  $("#kpi-today-sub").textContent = `${todayDoc.unique || 0} new unique today`;
  $("#kpi-month").textContent = String(monthDoc.visits || 0);
  $("#kpi-month-sub").textContent = `${monthDoc.unique || 0} unique in ${monthKey}`;
  $("#kpi-total").textContent = String(state.summary.totalVisits || state.visitors.length || 0);
  $("#kpi-unique-sub").textContent = `${state.summary.uniqueVisitors || state.visitors.length || 0} unique devices`;
  $("#kpi-unread").textContent = String(unread);
  $("#kpi-msg-total").textContent = `${state.messages.length} total inquiries`;

  $("#nav-visitors-count").textContent = String(state.visitors.length);
  const badge = $("#nav-unread-badge");
  badge.textContent = String(unread);
  badge.hidden = unread === 0;
}

function renderCharts() {
  if (typeof window.Chart === "undefined") return;
  const isLight = document.documentElement.getAttribute("data-theme") === "light";
  const gridCol = isLight ? "rgba(15,23,42,0.08)" : "rgba(255,255,255,0.07)";
  const tickCol = isLight ? "#526074" : "#98a6b9";

  const baseScales = {
    x: { grid: { display: false }, ticks: { color: tickCol, font: { size: 11 } } },
    y: { beginAtZero: true, grid: { color: gridCol }, ticks: { color: tickCol, precision: 0, font: { size: 11 } } }
  };

  // 1. Daily 14-Day Line Chart
  const dLabels = [];
  const dVisits = [];
  const dUnique = [];
  for (let i = 13; i >= 0; i--) {
    const dt = new Date(Date.now() - i * 86400000);
    const key = dt.toISOString().slice(0, 10);
    dLabels.push(dt.toLocaleDateString("en-IN", { day: "numeric", month: "short" }));
    dVisits.push((state.daily[key] && state.daily[key].visits) || 0);
    dUnique.push((state.daily[key] && state.daily[key].unique) || 0);
  }
  upsertChart("daily", "#chart-daily", {
    type: "line",
    data: {
      labels: dLabels,
      datasets: [
        {
          label: "Total Visits",
          data: dVisits,
          borderColor: "#14b8a6",
          backgroundColor: "rgba(20,184,166,0.16)",
          fill: true,
          tension: 0.36,
          borderWidth: 2.2,
          pointRadius: 3
        },
        {
          label: "New Unique",
          data: dUnique,
          borderColor: "#38bdf8",
          backgroundColor: "transparent",
          borderDash: [5, 4],
          tension: 0.36,
          borderWidth: 2,
          pointRadius: 2.5
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { labels: { color: tickCol, boxWidth: 12, font: { size: 11 } } } },
      scales: baseScales
    }
  });

  // 2. Monthly 6-Month Bar Chart
  const mLabels = [];
  const mVisits = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
    mLabels.push(dt.toLocaleDateString("en-IN", { month: "short", year: "2-digit" }));
    mVisits.push((state.monthly[key] && state.monthly[key].visits) || 0);
  }
  upsertChart("monthly", "#chart-monthly", {
    type: "bar",
    data: {
      labels: mLabels,
      datasets: [{
        label: "Monthly Visits",
        data: mVisits,
        backgroundColor: "rgba(20,184,166,0.78)",
        borderRadius: 8,
        maxBarThickness: 36
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: baseScales
    }
  });

  // 3. Most Viewed Sections
  const secOrder = [
    ["home", "Home"],
    ["about", "About"],
    ["achievements", "Achievements"],
    ["timeline-section", "Experience"],
    ["projects", "Work"],
    ["skill", "Skills"],
    ["certifications", "Certifications"],
    ["contact", "Contact"]
  ];
  const sLabels = secOrder.map((s) => s[1]);
  const sViews = secOrder.map((s) => Number(state.pages[s[0] + "_views"] || 0));
  upsertChart("sections", "#chart-sections", {
    type: "bar",
    data: {
      labels: sLabels,
      datasets: [{
        label: "Section Views",
        data: sViews,
        backgroundColor: "rgba(56,189,248,0.75)",
        borderRadius: 6,
        maxBarThickness: 28
      }]
    },
    options: {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { beginAtZero: true, grid: { color: gridCol }, ticks: { color: tickCol, precision: 0 } },
        y: { grid: { display: false }, ticks: { color: tickCol, font: { size: 11 } } }
      }
    }
  });

  // 4. Device Breakdown Donut
  const mob = state.summary.mobileVisits || state.visitors.filter((v) => v.deviceType === "Mobile").length;
  const desk = state.summary.desktopVisits || state.visitors.filter((v) => v.deviceType === "Desktop").length;
  const tab = state.summary.tabletVisits || state.visitors.filter((v) => v.deviceType === "Tablet").length;
  upsertChart("devices", "#chart-devices", {
    type: "doughnut",
    data: {
      labels: ["Mobile", "Desktop", "Tablet"],
      datasets: [{
        data: [mob, desk, tab],
        backgroundColor: ["#14b8a6", "#38bdf8", "#f59e0b"],
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: "66%",
      plugins: { legend: { position: "bottom", labels: { color: tickCol, padding: 16, font: { size: 12 } } } }
    }
  });
}

function upsertChart(key, selector, config) {
  const canvas = $(selector);
  if (!canvas) return;
  if (state.charts[key]) {
    state.charts[key].destroy();
  }
  state.charts[key] = new window.Chart(canvas, config);
}

function updateMapTiles() {
  if (!state.map || typeof window.L === "undefined") return;
  const isLight = document.documentElement.getAttribute("data-theme") === "light";
  const url = isLight
    ? "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
    : "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png";
  if (state.mapTileLayer) state.map.removeLayer(state.mapTileLayer);
  state.mapTileLayer = window.L.tileLayer(url, { attribution: "© OpenStreetMap © CARTO", maxZoom: 18 }).addTo(state.map);
}

function renderVisitorMap() {
  const box = $("#visitor-map");
  if (!box || typeof window.L === "undefined") return;
  if (!state.map) {
    state.map = window.L.map(box, { zoomControl: true, scrollWheelZoom: false }).setView([18.5, 78.9], 4);
    updateMapTiles();
    state.mapLayer = window.L.layerGroup().addTo(state.map);
  }
  state.mapLayer.clearLayers();
  const cutoff = Date.now() - 95 * 1000;
  state.visitors.forEach((v) => {
    if (typeof v.lat !== "number" || typeof v.lon !== "number" || (!v.lat && !v.lon)) return;
    const isOnline = (v.lastActiveMs || 0) >= cutoff;
    const marker = window.L.circleMarker([v.lat, v.lon], {
      radius: isOnline ? 8 : 5.5,
      color: isOnline ? "#34d399" : "#38bdf8",
      fillColor: isOnline ? "#10b981" : "#0ea5e9",
      fillOpacity: 0.78,
      weight: 2
    });
    const who = v.identifiedName || v.handle || "Visitor";
    const loc = [v.city, v.region, v.country].filter(Boolean).join(", ");
    marker.bindPopup(`<strong>${who.replace(/</g, "&lt;")}</strong><br>${loc.replace(/</g, "&lt;")}<br><small>${(v.deviceModel || v.deviceType || "").replace(/</g, "&lt;")}</small>`);
    marker.addTo(state.mapLayer);
  });
}

function renderStatesLeaderboard() {
  const wrap = $("#states-leaderboard");
  if (!wrap) return;
  const counts = {};
  state.visitors.forEach((v) => {
    const label = v.country === "India" || v.countryCode === "IN"
      ? `${v.region || "India"} (India)`
      : [v.region, v.country].filter(Boolean).join(", ") || "Unknown";
    counts[label] = (counts[label] || 0) + (v.visits || 1);
  });
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 8);
  wrap.textContent = "";
  if (!sorted.length) {
    wrap.appendChild(el("div", { class: "empty-state", text: "No regional geo data recorded yet." }));
    return;
  }
  const max = sorted[0][1] || 1;
  sorted.forEach(([region, cnt]) => {
    wrap.appendChild(el("div", { class: "state-bar__row" }, [
      el("div", { class: "state-bar__meta" }, [
        el("strong", { text: region }),
        el("span", { text: `${cnt} visit${cnt === 1 ? "" : "s"}` })
      ]),
      el("div", { class: "state-bar__track" }, [
        el("div", { class: "state-bar__fill", style: { width: Math.max(8, Math.round((cnt / max) * 100)) + "%" } })
      ])
    ]));
  });
}

/* ---------- Render 2: Live Visitors Table ---------- */
function renderVisitorsTable() {
  const tbody = $("#visitors-tbody");
  if (!tbody) return;
  const cutoff = Date.now() - 95 * 1000;
  const q = state.visitorSearch.trim().toLowerCase();

  const filtered = state.visitors.filter((v) => {
    const online = (v.lastActiveMs || 0) >= cutoff;
    if (state.visitorFilter === "online" && !online) return false;
    if (state.visitorFilter === "mobile" && v.deviceType !== "Mobile") return false;
    if (state.visitorFilter === "desktop" && v.deviceType !== "Desktop") return false;
    if (state.visitorFilter === "identified" && !v.identifiedName && !v.identifiedEmail) return false;
    if (q) {
      const hay = [
        v.handle, v.identifiedName, v.identifiedEmail, v.ip,
        v.city, v.region, v.country, v.isp, v.deviceModel, v.os, v.browser, v.referrer
      ].join(" ").toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  tbody.textContent = "";
  if (!filtered.length) {
    tbody.appendChild(el("tr", null, [
      el("td", { colspan: "6", class: "empty-state", text: "No visitors match this filter yet." })
    ]));
    return;
  }

  filtered.forEach((v) => {
    const online = (v.lastActiveMs || 0) >= cutoff;
    const displayName = v.identifiedName || v.handle || ("Visitor #" + String(v.id || "").slice(-4).toUpperCase());
    const secStr = Array.isArray(v.sectionsViewed) && v.sectionsViewed.length
      ? v.sectionsViewed.slice(0, 4).join(", ")
      : (v.currentSection || "home");

    tbody.appendChild(el("tr", null, [
      el("td", null, [
        el("div", { style: { display: "flex", alignItems: "center", gap: "7px", flexWrap: "wrap" } }, [
          el("span", { class: online ? "pill pill--live" : "pill", text: online ? "● Online" : "Offline" }),
          el("strong", { text: displayName })
        ]),
        v.identifiedEmail ? el("div", { style: { fontSize: "12px", color: "var(--accent-bright)", marginTop: "3px" }, text: v.identifiedEmail }) : null,
        el("div", { style: { fontSize: "11.5px", color: "var(--ink-faint)", marginTop: "2px" }, text: `${v.visits || 1} visit${(v.visits || 1) === 1 ? "" : "s"} · Ref: ${v.referrer || "Direct"}` })
      ]),
      el("td", null, [
        el("strong", { text: [v.city, v.region].filter(Boolean).join(", ") || "Unknown" }),
        el("div", { style: { fontSize: "12px", color: "var(--ink-muted)" }, text: [v.country, v.timezone].filter(Boolean).join(" · ") })
      ]),
      el("td", null, [
        el("code", { style: { fontFamily: "var(--mono)", fontSize: "12px" }, text: v.ip || "Unknown" }),
        el("div", { style: { fontSize: "11.5px", color: "var(--ink-faint)", marginTop: "2px" }, text: v.isp || "—" })
      ]),
      el("td", null, [
        el("strong", { text: v.deviceModel || v.deviceType || "Device" }),
        el("div", { style: { fontSize: "12px", color: "var(--ink-muted)" }, text: `${v.deviceType || "—"} · ${v.os || "—"} · ${v.browser || "—"}` }),
        v.screen ? el("div", { style: { fontSize: "11px", color: "var(--ink-faint)" }, text: v.screen }) : null
      ]),
      el("td", null, [
        el("div", { style: { fontSize: "12.5px" }, text: secStr }),
        el("div", { style: { fontSize: "11.5px", color: "var(--accent-bright)", marginTop: "2px" }, text: "Dwell: " + fmtDur(v.dwellSec || 0) })
      ]),
      el("td", null, [
        el("strong", { text: fmtRel(v.lastActiveMs) }),
        el("div", { style: { fontSize: "11px", color: "var(--ink-faint)" }, text: fmtDate(v.lastActiveMs) })
      ])
    ]));
  });
}

/* ---------- Render 3: Messages Inbox ---------- */
function renderMessages() {
  const wrap = $("#messages-list");
  if (!wrap) return;
  const list = state.msgFilter === "unread"
    ? state.messages.filter((m) => m.read !== true)
    : state.messages;

  wrap.textContent = "";
  if (!list.length) {
    wrap.appendChild(el("div", { class: "panel" }, [
      el("div", { class: "empty-state", text: state.msgFilter === "unread" ? "All messages are read!" : "No contact messages received yet." })
    ]));
    return;
  }

  list.forEach((m) => {
    const unread = m.read !== true;
    const init = (String(m.name || "?").trim().charAt(0) || "?").toUpperCase();
    wrap.appendChild(el("article", { class: "msg-card" + (unread ? " is-unread" : "") }, [
      el("div", { class: "msg-card__top" }, [
        el("div", { class: "msg-card__sender" }, [
          el("span", { class: "msg-avatar", text: init }),
          el("div", null, [
            el("strong", { text: m.name || "Unknown Sender" }),
            el("div", { style: { fontSize: "12px", color: "var(--ink-muted)" }, text: `${m.email || "No email"} · ${fmtDate(m._tsMs)}` })
          ])
        ]),
        el("div", { class: "entity-row__actions" }, [
          unread ? el("span", { class: "pill pill--live", text: "Unread" }) : el("span", { class: "pill", text: "Read" }),
          m.email ? el("a", {
            class: "btn btn--sm btn--primary",
            href: `mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent("Re: Your message on lokeshloki.in")}`
          }, ["Reply"]) : null,
          el("button", {
            class: "btn btn--sm",
            type: "button",
            text: unread ? "Mark Read" : "Mark Unread",
            onClick: async () => {
              await updateDoc(doc(db, "messages", m.id), { read: unread });
              toast(unread ? "Marked as read" : "Marked as unread");
            }
          }),
          el("button", {
            class: "btn btn--sm btn--danger",
            type: "button",
            text: "Delete",
            onClick: async () => {
              if (!confirm(`Delete message from ${m.name || "this sender"}?`)) return;
              await deleteDoc(doc(db, "messages", m.id));
              toast("Message deleted");
            }
          })
        ])
      ]),
      el("p", { class: "msg-card__body", text: m.message || "" })
    ]));
  });
}

/* ---------- Render 4: Click-to-Edit Live Site Mirror ---------- */
function renderMirror() {
  const wrap = $("#mirror-canvas");
  if (!wrap) return;
  const { brand, hero, about, contact } = state.site;
  $("#sb-brand-name").textContent = [brand.firstName, brand.lastName].filter(Boolean).join(" ") || "Lokesh M";
  wrap.textContent = "";

  // Zone 1: Header Logo & Brand Name (Direct Click-to-Edit right next to Lokesh M!)
  wrap.appendChild(el("div", { class: "mirror-zone" }, [
    el("div", { class: "mirror-zone__bar" }, [
      el("span", { class: "mirror-zone__tag", text: "01 · Header & Brand Identity" }),
      el("button", { class: "btn btn--primary btn--sm", type: "button", text: "✎ Edit Brand Name & Tagline", onClick: editBrandModal })
    ]),
    el("div", { class: "mirror-brand-preview" }, [
      el("img", { src: "/image/optimized/logo-128.png?v=6", alt: "LM Logo" }),
      el("div", null, [
        el("strong", { text: `${brand.firstName || "Lokesh"} ${brand.lastName || "M"}` }),
        el("small", { text: brand.tagline || "" })
      ]),
      el("button", {
        class: "btn btn--sm",
        type: "button",
        text: "Edit",
        style: { marginLeft: "auto" },
        onClick: editBrandModal
      })
    ]),
    el("div", { class: "mirror-kv-grid" }, [
      el("div", { class: "mirror-kv" }, [el("span", { text: "Footer Bio" }), el("strong", { text: brand.footerBio || "" })]),
      el("div", { class: "mirror-kv" }, [el("span", { text: "Copyright" }), el("strong", { text: brand.copyright || "" })])
    ])
  ]));

  // Zone 2: Hero Section
  const roleStr = (hero.roles || []).map((r) => typeof r === "string" ? r : r.label).join(" · ");
  wrap.appendChild(el("div", { class: "mirror-zone" }, [
    el("div", { class: "mirror-zone__bar" }, [
      el("span", { class: "mirror-zone__tag", text: "02 · Home / Hero Stage & Metrics" }),
      el("button", { class: "btn btn--primary btn--sm", type: "button", text: "✎ Edit Hero & Metrics", onClick: editHeroModal })
    ]),
    el("div", { class: "mirror-kv-grid" }, [
      el("div", { class: "mirror-kv" }, [el("span", { text: "Hero Headline" }), el("strong", { text: `${hero.firstName || ""} ${hero.lastName || ""}` })]),
      el("div", { class: "mirror-kv" }, [el("span", { text: "Rotating Roles" }), el("strong", { text: roleStr })]),
      el("div", { class: "mirror-kv" }, [el("span", { text: "Role Tail" }), el("strong", { text: hero.roleTail || "" })]),
      el("div", { class: "mirror-kv" }, [el("span", { text: "Resume PDF URL" }), el("strong", { text: hero.resumeUrl || "RESUME.pdf" })])
    ]),
    el("div", { class: "mirror-kv" }, [el("span", { text: "Hero Summary" }), el("strong", { text: hero.lede || "" })]),
    el("div", { class: "mirror-kv-grid" }, (hero.metrics || []).map((m) =>
      el("div", { class: "mirror-kv" }, [
        el("span", { text: m.label || "" }),
        el("strong", { text: `${m.value}${m.suffix || ""} — ${m.sub || ""}` })
      ])
    ))
  ]));

  // Zone 3: About Section
  wrap.appendChild(el("div", { class: "mirror-zone" }, [
    el("div", { class: "mirror-zone__bar" }, [
      el("span", { class: "mirror-zone__tag", text: "03 · About Section & Portrait" }),
      el("button", { class: "btn btn--primary btn--sm", type: "button", text: "✎ Edit About Content", onClick: editAboutModal })
    ]),
    el("div", { class: "mirror-kv-grid" }, [
      el("div", { class: "mirror-kv" }, [el("span", { text: "Section Title" }), el("strong", { text: `${about.titleMain || ""} ${about.titleAccent || ""}` })]),
      el("div", { class: "mirror-kv" }, [el("span", { text: "Highlight Quote" }), el("strong", { text: about.quote || "" })])
    ]),
    el("div", { class: "mirror-kv" }, [el("span", { text: "Bio Paragraphs" }), el("strong", { text: (about.paragraphs || []).join("\n\n") })])
  ]));

  // Zone 4: Contact & Social Links
  wrap.appendChild(el("div", { class: "mirror-zone" }, [
    el("div", { class: "mirror-zone__bar" }, [
      el("span", { class: "mirror-zone__tag", text: "04 · Contact Channels & Social URLs" }),
      el("button", { class: "btn btn--primary btn--sm", type: "button", text: "✎ Edit Email, Phone & Socials", onClick: editContactModal })
    ]),
    el("div", { class: "mirror-kv-grid" }, [
      el("div", { class: "mirror-kv" }, [el("span", { text: "Direct Email" }), el("strong", { text: contact.email || "" })]),
      el("div", { class: "mirror-kv" }, [el("span", { text: "Phone / WhatsApp" }), el("strong", { text: contact.phoneDisplay || "" })]),
      el("div", { class: "mirror-kv" }, [el("span", { text: "Location" }), el("strong", { text: contact.location || "" })]),
      el("div", { class: "mirror-kv" }, [el("span", { text: "GitHub" }), el("strong", { text: contact.github || "" })]),
      el("div", { class: "mirror-kv" }, [el("span", { text: "LinkedIn" }), el("strong", { text: contact.linkedin || "" })]),
      el("div", { class: "mirror-kv" }, [el("span", { text: "Instagram" }), el("strong", { text: contact.instagram || "" })])
    ])
  ]));
}

function editBrandModal() {
  const b = state.site.brand;
  openModal("Edit Brand Name & Identity", (body) => {
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldInput("firstName", "First Name (e.g. Lokesh)", b.firstName, { required: true }),
      fieldInput("lastName", "Initial / Last Name (e.g. M)", b.lastName)
    ]));
    body.appendChild(fieldCheck("syncHeroName", "Also update main Hero Display Name immediately", true));
    body.appendChild(fieldInput("tagline", "Navbar Subtitle / Tagline", b.tagline));
    body.appendChild(fieldTextarea("footerBio", "Footer Bio Line", b.footerBio, { rows: 2 }));
    body.appendChild(fieldInput("copyright", "Footer Copyright Text", b.copyright));
  }, async (fd, form) => {
    const next = {
      firstName: fd.get("firstName").trim(),
      lastName: fd.get("lastName").trim(),
      tagline: fd.get("tagline").trim(),
      footerBio: fd.get("footerBio").trim(),
      copyright: fd.get("copyright").trim()
    };
    await saveSiteDoc("brand", next, "Brand identity updated live!");
    if (form.elements.syncHeroName && form.elements.syncHeroName.checked) {
      const heroNext = { ...state.site.hero, firstName: next.firstName, lastName: next.lastName };
      await saveSiteDoc("hero", heroNext, "Brand & Hero name updated live!");
    }
    renderMirror();
  });
}

function editHeroModal() {
  const h = state.site.hero;
  const rolesText = (h.roles || []).map((r) => typeof r === "string" ? r : `${r.label} | ${r.main} | ${r.accent}`).join("\n");
  const metricsText = (h.metrics || []).map((m) => `${m.value}${m.suffix || ""} | ${m.label} | ${m.sub}`).join("\n");
  openModal("Edit Home / Hero Section", (body) => {
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldInput("firstName", "Hero First Name", h.firstName, { required: true }),
      fieldInput("lastName", "Hero Accent Initial", h.lastName)
    ]));
    body.appendChild(fieldInput("roleTail", "Role Tagline Tail", h.roleTail));
    body.appendChild(fieldTextarea("roles", "Rotating Roles (1 per line: Label | BIG WORD | ACCENT WORD)", rolesText, { rows: 4 }));
    body.appendChild(fieldTextarea("lede", "Hero Bio Description", h.lede, { rows: 4 }));
    body.appendChild(fieldTextarea("metrics", "4 Metrics Strip (1 per line: 65+ | Projects Built | Subtitle)", metricsText, { rows: 4 }));
    body.appendChild(fieldInput("resumeUrl", "Resume PDF Link", h.resumeUrl || "RESUME.pdf"));
    body.appendChild(fieldCloudinaryImage("photoUrl", "Custom Hero Portrait Override (leave empty for built-in cutout)", h.photoUrl || "", "portfolio/portraits"));
  }, async (fd) => {
    const roles = fd.get("roles").split("\n").map((l) => l.trim()).filter(Boolean).map((line) => {
      const [label, main, accent] = line.split("|").map((s) => s.trim());
      return {
        label: label || "Developer",
        main: main || (label || "WEB").split(" ")[0].toUpperCase(),
        accent: accent || (label || "DEVELOPER").split(" ").slice(1).join(" ").toUpperCase() || "DEVELOPER"
      };
    });
    const metrics = fd.get("metrics").split("\n").map((l) => l.trim()).filter(Boolean).map((line) => {
      const [numRaw, label, sub] = line.split("|").map((s) => s.trim());
      const m = /^(\d+)(.*)$/.exec(numRaw || "0");
      return {
        value: m ? parseInt(m[1], 10) : 0,
        suffix: m ? m[2] : "",
        label: label || "",
        sub: sub || ""
      };
    });
    await saveSiteDoc("hero", {
      firstName: fd.get("firstName").trim(),
      lastName: fd.get("lastName").trim(),
      roleTail: fd.get("roleTail").trim(),
      roles: roles.length ? roles : h.roles,
      lede: fd.get("lede").trim(),
      metrics: metrics.length ? metrics : h.metrics,
      resumeUrl: fd.get("resumeUrl").trim() || "RESUME.pdf",
      photoUrl: fd.get("photoUrl").trim()
    }, "Hero section updated live!");
    renderMirror();
  });
}

function editAboutModal() {
  const a = state.site.about;
  openModal("Edit About Section", (body) => {
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldInput("titleMain", "Title Main", a.titleMain),
      fieldInput("titleAccent", "Title Italic Accent", a.titleAccent)
    ]));
    body.appendChild(fieldTextarea("lede", "Section Sub-Headline", a.lede, { rows: 2 }));
    body.appendChild(fieldTextarea("quote", "Featured Pull Quote", a.quote, { rows: 2 }));
    body.appendChild(fieldTextarea("paragraphs", "Bio Paragraphs (separate paragraphs with a blank line)", (a.paragraphs || []).join("\n\n"), { rows: 6 }));
    body.appendChild(fieldCloudinaryImage("photoUrl", "Custom About Cutout Photo Override (leave empty to keep default cutout)", a.photoUrl || "", "portfolio/portraits"));
  }, async (fd) => {
    const paragraphs = fd.get("paragraphs").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
    await saveSiteDoc("about", {
      kicker: a.kicker || "About",
      titleMain: fd.get("titleMain").trim(),
      titleAccent: fd.get("titleAccent").trim(),
      lede: fd.get("lede").trim(),
      quote: fd.get("quote").trim(),
      paragraphs,
      photoUrl: fd.get("photoUrl").trim()
    }, "About section updated live!");
    renderMirror();
  });
}

function editContactModal() {
  const c = state.site.contact;
  openModal("Edit Contact & Social Links", (body) => {
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldInput("titleMain", "Contact Headline", c.titleMain),
      fieldInput("titleAccent", "Headline Accent", c.titleAccent)
    ]));
    body.appendChild(fieldTextarea("lede", "Contact Intro Copy", c.lede, { rows: 3 }));
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldInput("email", "Direct Email", c.email, { type: "email", required: true }),
      fieldInput("phoneDisplay", "Phone Display (e.g. +91 96558 65777)", c.phoneDisplay, { required: true })
    ]));
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldInput("location", "City / Location", c.location),
      fieldInput("linkedinLabel", "LinkedIn Display Handle", c.linkedinLabel)
    ]));
    body.appendChild(fieldInput("github", "GitHub Profile URL", c.github));
    body.appendChild(fieldInput("linkedin", "LinkedIn URL", c.linkedin));
    body.appendChild(fieldInput("instagram", "Instagram URL", c.instagram));
    body.appendChild(fieldInput("formspreeUrl", "Formspree Endpoint URL", c.formspreeUrl || "https://formspree.io/f/xnjaveww"));
  }, async (fd) => {
    const disp = fd.get("phoneDisplay").trim();
    const raw = disp.replace(/[^\d]/g, "");
    await saveSiteDoc("contact", {
      titleMain: fd.get("titleMain").trim(),
      titleAccent: fd.get("titleAccent").trim(),
      lede: fd.get("lede").trim(),
      email: fd.get("email").trim(),
      phoneDisplay: disp,
      phoneRaw: raw,
      location: fd.get("location").trim(),
      github: fd.get("github").trim(),
      linkedin: fd.get("linkedin").trim(),
      linkedinLabel: fd.get("linkedinLabel").trim(),
      instagram: fd.get("instagram").trim(),
      formspreeUrl: fd.get("formspreeUrl").trim()
    }, "Contact info & social links updated live!");
    renderMirror();
  });
}

/* ---------- Array Reorder Helper ---------- */
function moveItem(arr, from, to) {
  const next = clone(arr);
  if (to < 0 || to >= next.length || from === to) return next;
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

/* ---------- Render 5: Experience & Education CRUD ---------- */
function renderExperience() {
  const list = $("#exp-list");
  if (!list) return;
  const items = state.site.experience.items || [];
  $("#nav-exp-count").textContent = String(items.length);
  list.textContent = "";

  if (!items.length) {
    list.appendChild(el("div", { class: "panel" }, [el("div", { class: "empty-state", text: "No experience or education entries yet." })]));
    return;
  }

  items.forEach((item, idx) => {
    list.appendChild(el("article", { class: "entity-row" }, [
      el("div", { class: "entity-row__main" }, [
        el("div", { style: { display: "flex", gap: "7px", flexWrap: "wrap", alignItems: "center" } }, [
          el("span", { class: item.kind === "education" ? "pill pill--azure" : "pill pill--live", text: item.kind === "education" ? "Education" : "Experience" }),
          el("span", { class: "pill", text: item.period || item.year }),
          item.tag ? el("span", { class: "pill pill--gold", text: item.tag }) : null
        ]),
        el("h3", { text: item.role }),
        el("div", { style: { fontSize: "13px", fontWeight: "600", color: "var(--accent-bright)" }, text: item.org }),
        el("p", { text: item.description })
      ]),
      el("div", { class: "entity-row__actions" }, [
        el("button", { class: "btn btn--sm", type: "button", text: "↑", title: "Move up", disabled: idx === 0, onClick: () => saveExpList(moveItem(items, idx, idx - 1)) }),
        el("button", { class: "btn btn--sm", type: "button", text: "↓", title: "Move down", disabled: idx === items.length - 1, onClick: () => saveExpList(moveItem(items, idx, idx + 1)) }),
        el("button", { class: "btn btn--sm btn--primary", type: "button", text: "Edit", onClick: () => openExpModal(item, idx) }),
        el("button", {
          class: "btn btn--sm btn--danger", type: "button", text: "Delete",
          onClick: async () => {
            if (!confirm(`Delete "${item.role}"?`)) return;
            const next = items.filter((_, i) => i !== idx);
            await saveExpList(next, "Entry deleted");
          }
        })
      ])
    ]));
  });
}

async function saveExpList(items, msg = "Experience & Education updated live!") {
  await saveSiteDoc("experience", { items }, msg);
  renderExperience();
}

function openExpModal(item = null, editIdx = -1) {
  const isNew = !item;
  const d = item || {
    kind: "experience", isCurrent: false, year: String(new Date().getFullYear()),
    period: "", sub: "", shortTitle: "", shortOrg: "", typeLabel: "Experience",
    tag: "", tagTone: "accent", icon: "briefcase", role: "", org: "", description: "", highlights: []
  };
  openModal(isNew ? "Add Experience / Education" : "Edit Experience / Education", (body) => {
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldSelect("kind", "Category", d.kind, [["experience", "Experience / Internship"], ["education", "Education / Degree"]]),
      fieldInput("year", "Sticky Display Year (e.g. 2026)", d.year, { required: true })
    ]));
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldInput("period", "Date Period (e.g. MAY 2026 – Present)", d.period, { required: true }),
      fieldInput("tag", "Highlight Tag (e.g. Offline Internship)", d.tag)
    ]));
    body.appendChild(fieldInput("role", "Role / Degree Title", d.role, { required: true }));
    body.appendChild(fieldInput("org", "Company / Institution Name", d.org, { required: true }));
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldInput("shortTitle", "Sidebar Short Title (optional)", d.shortTitle),
      fieldInput("sub", "Sidebar Telemeter Subtitle", d.sub)
    ]));
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldSelect("icon", "Card Icon", d.icon || "briefcase", [
        ["brain", "AI / Brain"], ["code", "Code / Web"], ["briefcase", "Briefcase / Work"],
        ["graduation-cap", "Graduation Cap"], ["award", "Award / Honor"]
      ]),
      fieldSelect("tagTone", "Tag Style", d.tagTone || "accent", [
        ["accent", "Emerald Accent"], ["default", "Neutral"], ["gold", "Gold Highlight"]
      ])
    ]));
    body.appendChild(fieldCheck("isCurrent", "Mark as Current Active Role", d.isCurrent));
    body.appendChild(fieldTextarea("description", "Role / Academic Description", d.description, { rows: 3, required: true }));
    body.appendChild(fieldInput("highlights", "3 Focus Highlights (comma-separated)", (d.highlights || []).join(", "), {
      placeholder: "Applied AI & ML, React UI, Cloud Deployment"
    }));
  }, async (fd, form) => {
    const kind = fd.get("kind");
    const isCurrent = !!(form.elements.isCurrent && form.elements.isCurrent.checked);
    const entry = {
      id: d.id || ("exp-" + Date.now()),
      kind,
      isCurrent,
      year: fd.get("year").trim(),
      period: fd.get("period").trim(),
      sub: fd.get("sub").trim() || fd.get("org").trim(),
      shortTitle: fd.get("shortTitle").trim() || fd.get("role").trim().slice(0, 26),
      shortOrg: fd.get("org").trim().slice(0, 32),
      typeLabel: isCurrent ? "Current Role" : (kind === "education" ? "Education" : "Experience"),
      tag: fd.get("tag").trim(),
      tagTone: fd.get("tagTone"),
      icon: fd.get("icon"),
      role: fd.get("role").trim(),
      org: fd.get("org").trim(),
      description: fd.get("description").trim(),
      highlights: fd.get("highlights").split(",").map((s) => s.trim()).filter(Boolean)
    };
    const next = clone(state.site.experience.items || []);
    if (editIdx >= 0) next[editIdx] = entry;
    else next.unshift(entry);
    await saveExpList(next, isNew ? "Added to Track Record live!" : "Updated Track Record live!");
  });
}

/* ---------- Render 6: Work / Projects CRUD ---------- */
function renderProjects() {
  const grid = $("#proj-grid");
  if (!grid) return;
  const items = state.site.projects.items || [];
  $("#nav-proj-count").textContent = String(items.length);
  grid.textContent = "";

  items.forEach((p, idx) => {
    grid.appendChild(el("article", { class: "entity-card" }, [
      el("div", { class: "entity-card__media" }, [
        el("img", { src: previewSrc(p.imageUrl) || "/image/optimized/logo-128.png?v=6", alt: p.title }),
        el("span", { class: "entity-card__pos", text: `#${String(idx + 1).padStart(2, "0")} · ${p.categoryLabel || p.category}` })
      ]),
      el("div", { class: "entity-card__body" }, [
        el("h3", { text: p.title }),
        el("p", { text: p.description }),
        el("div", { style: { display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "auto" } },
          (p.tags || []).map((t) => el("span", { class: "pill", text: t }))
        )
      ]),
      el("div", { class: "entity-card__foot" }, [
        el("div", { style: { display: "flex", gap: "5px" } }, [
          el("button", { class: "btn btn--sm", type: "button", text: "←", title: "Move earlier", disabled: idx === 0, onClick: () => saveProjList(moveItem(items, idx, idx - 1)) }),
          el("button", { class: "btn btn--sm", type: "button", text: "→", title: "Move later", disabled: idx === items.length - 1, onClick: () => saveProjList(moveItem(items, idx, idx + 1)) })
        ]),
        el("div", { style: { display: "flex", gap: "6px" } }, [
          el("button", { class: "btn btn--sm btn--primary", type: "button", text: "Edit", onClick: () => openProjModal(p, idx) }),
          el("button", {
            class: "btn btn--sm btn--danger", type: "button", text: "Delete",
            onClick: async () => {
              if (!confirm(`Delete project "${p.title}"?`)) return;
              await saveProjList(items.filter((_, i) => i !== idx), "Project deleted");
            }
          })
        ])
      ])
    ]));
  });
}

async function saveProjList(items, msg = "Work showcase updated live!") {
  await saveSiteDoc("projects", { items }, msg);
  renderProjects();
}

function openProjModal(item = null, editIdx = -1) {
  const isNew = !item;
  const d = item || {
    title: "", category: "web", categoryLabel: "Web App", subtitle: "",
    tint: "#14b8a6", description: "", features: [], tags: [], imageUrl: "", liveUrl: "", githubUrl: ""
  };
  openModal(isNew ? "Add New Project" : `Edit Project — ${d.title}`, (body) => {
    body.appendChild(fieldInput("title", "Project Name", d.title, { required: true }));
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldSelect("category", "Filter Category", d.category, [["ai", "AI & ML"], ["web", "Web Apps"]]),
      fieldInput("subtitle", "Domain Subtitle (e.g. Smart Agriculture)", d.subtitle)
    ]));
    body.appendChild(fieldTextarea("description", "Project Description", d.description, { rows: 3, required: true }));
    body.appendChild(fieldTextarea("features", "Key Features (1 per line)", (d.features || []).join("\n"), { rows: 3 }));
    body.appendChild(fieldInput("tags", "Tech / Domain Chips (comma-separated)", (d.tags || []).join(", ")));
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldInput("liveUrl", "Live Demo URL (optional)", d.liveUrl, { placeholder: "https://..." }),
      fieldInput("githubUrl", "GitHub Repository URL (optional)", d.githubUrl, { placeholder: "https://github.com/..." })
    ]));
    body.appendChild(fieldCloudinaryImage("imageUrl", "Project Cover Image (Upload to Cloudinary or URL)", d.imageUrl, "portfolio/projects"));
  }, async (fd) => {
    const cat = fd.get("category");
    const entry = {
      id: d.id || ("proj-" + Date.now()),
      title: fd.get("title").trim(),
      category: cat,
      categoryLabel: cat === "ai" ? "AI & ML" : "Web App",
      subtitle: fd.get("subtitle").trim(),
      tint: d.tint || "#14b8a6",
      description: fd.get("description").trim(),
      features: fd.get("features").split("\n").map((s) => s.trim()).filter(Boolean),
      tags: fd.get("tags").split(",").map((s) => s.trim()).filter(Boolean),
      imageUrl: fd.get("imageUrl").trim(),
      liveUrl: fd.get("liveUrl").trim(),
      githubUrl: fd.get("githubUrl").trim()
    };
    const next = clone(state.site.projects.items || []);
    if (editIdx >= 0) next[editIdx] = entry;
    else next.unshift(entry);
    await saveProjList(next, isNew ? "New project published live!" : "Project updated live!");
  });
}

/* ---------- Render 7: Skills CRUD ---------- */
function renderSkills() {
  const grid = $("#skills-admin-grid");
  if (!grid) return;
  const items = state.site.skills.items || [];
  $("#nav-skill-count").textContent = String(items.length);
  grid.textContent = "";

  items.forEach((s, idx) => {
    const ico = s.iconUrl && !s.iconUrl.startsWith("icon:") && s.iconUrl !== "figma:svg"
      ? el("img", { src: previewSrc(s.iconUrl), alt: "" })
      : el("span", { style: { fontSize: "12px", fontWeight: "800", color: "var(--accent-bright)" }, text: (s.name || "?").slice(0, 2).toUpperCase() });

    grid.appendChild(el("article", { class: "skill-admin-card" }, [
      el("div", { class: "skill-admin-card__head" }, [
        el("span", { class: "skill-admin-card__ico" }, [ico]),
        el("div", { style: { minWidth: 0, flex: 1 } }, [
          el("strong", { style: { display: "block", fontSize: "14px" }, text: s.name }),
          el("span", { style: { fontSize: "12px", color: "var(--ink-muted)" }, text: `${s.tagline || ""} · ${s.category}` })
        ]),
        s.core ? el("span", { class: "pill pill--live", text: "Core" }) : null
      ]),
      el("div", { style: { fontSize: "12px", color: "var(--ink-muted)", lineHeight: "1.45" }, text: s.note || "" }),
      el("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "6px", marginTop: "auto" } }, [
        el("div", { style: { display: "flex", gap: "4px" } }, [
          el("button", { class: "btn btn--sm", type: "button", text: "←", disabled: idx === 0, onClick: () => saveSkillList(moveItem(items, idx, idx - 1)) }),
          el("button", { class: "btn btn--sm", type: "button", text: "→", disabled: idx === items.length - 1, onClick: () => saveSkillList(moveItem(items, idx, idx + 1)) })
        ]),
        el("div", { style: { display: "flex", gap: "6px" } }, [
          el("button", { class: "btn btn--sm btn--primary", type: "button", text: "Edit", onClick: () => openSkillModal(s, idx) }),
          el("button", {
            class: "btn btn--sm btn--danger", type: "button", text: "Del",
            onClick: async () => {
              if (!confirm(`Delete skill "${s.name}"?`)) return;
              await saveSkillList(items.filter((_, i) => i !== idx), "Skill deleted");
            }
          })
        ])
      ])
    ]));
  });
}

async function saveSkillList(items, msg = "Technical skills updated live!") {
  await saveSiteDoc("skills", { items }, msg);
  renderSkills();
}

function openSkillModal(item = null, editIdx = -1) {
  const isNew = !item;
  const d = item || {
    name: "", category: "frontend", tagline: "", note: "", core: false, iconUrl: "", mono: false, marqueeRow: 1
  };
  openModal(isNew ? "Add New Skill" : `Edit Skill — ${d.name}`, (body) => {
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldInput("name", "Skill Name (e.g. Flutter, TypeScript)", d.name, { required: true }),
      fieldInput("tagline", "Short Role Label (e.g. Cross-Platform)", d.tagline, { required: true })
    ]));
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldSelect("category", "Skill Category", d.category, [
        ["frontend", "Frontend & UI/UX"], ["backend", "Backend & DB"], ["ai", "AI / ML"], ["cloud", "Cloud & Deploy"]
      ]),
      fieldSelect("marqueeRow", "Logo Marquee Showcase Row", String(d.marqueeRow ?? 1), [
        ["1", "Top Gliding Row (Frontend / AI)"], ["2", "Bottom Counter-Glide Row (Backend / Cloud)"], ["0", "Grid Only (Not in Marquee)"]
      ])
    ]));
    body.appendChild(fieldTextarea("note", "Live Stack Inspector Usage Note (shown when visitors hover/tap this skill)", d.note, {
      rows: 2, placeholder: "Describe how you use this skill in production builds..."
    }));
    body.appendChild(fieldCloudinaryImage("iconUrl", "Official Icon URL or Cloudinary Upload (e.g. image/skills/flutter.svg or SVG/PNG URL)", d.iconUrl, "portfolio/skills"));
    body.appendChild(el("div", { style: { display: "flex", gap: "18px", flexWrap: "wrap" } }, [
      fieldCheck("core", "Show in Core Stack (visible before Show More)", d.core),
      fieldCheck("mono", "Invert monochrome dark logo in dark mode (e.g. Vercel)", d.mono)
    ]));
  }, async (fd, form) => {
    const entry = {
      id: d.id || ("sk-" + Date.now()),
      name: fd.get("name").trim(),
      category: fd.get("category"),
      tagline: fd.get("tagline").trim(),
      note: fd.get("note").trim(),
      iconUrl: fd.get("iconUrl").trim(),
      core: !!(form.elements.core && form.elements.core.checked),
      mono: !!(form.elements.mono && form.elements.mono.checked),
      marqueeRow: parseInt(fd.get("marqueeRow"), 10) || 0
    };
    const next = clone(state.site.skills.items || []);
    if (editIdx >= 0) next[editIdx] = entry;
    else next.push(entry);
    await saveSkillList(next, isNew ? `Skill "${entry.name}" added live!` : `Skill "${entry.name}" updated live!`);
  });
}

/* ---------- Render 8: Certifications CRUD + Front/Back Priority Ordering ---------- */
function renderCerts() {
  const grid = $("#certs-admin-grid");
  if (!grid) return;
  const items = state.site.certifications.items || [];
  $("#nav-cert-count").textContent = String(items.length);
  grid.textContent = "";

  items.forEach((c, idx) => {
    const slotLabel = idx === 0
      ? "#01 · FRONT FLAGSHIP"
      : idx <= 2 ? `#0${idx + 1} · TOP PAIR` : `#${String(idx + 1).padStart(2, "0")} · VAULT GRID`;

    grid.appendChild(el("article", { class: "entity-card" }, [
      el("div", { class: "entity-card__media" }, [
        el("img", { src: previewSrc(c.thumbUrl || c.imageUrl) || "/image/optimized/logo-128.png?v=6", alt: c.title }),
        el("span", { class: "entity-card__pos", text: slotLabel })
      ]),
      el("div", { class: "entity-card__body" }, [
        el("div", { style: { display: "flex", gap: "6px", flexWrap: "wrap" } }, [
          el("span", { class: c.kickerTone === "gold" ? "pill pill--gold" : "pill pill--live", text: c.kicker || c.category }),
          el("span", { class: "pill", text: c.date || "" })
        ]),
        el("h3", { text: c.title }),
        el("p", { text: c.issuer })
      ]),
      el("div", { class: "entity-card__foot" }, [
        el("div", { style: { display: "flex", gap: "4px", flexWrap: "wrap" } }, [
          el("button", { class: "btn btn--sm", type: "button", text: "Front #1", title: "Pin to #1 Flagship Front", disabled: idx === 0, onClick: () => saveCertList(moveItem(items, idx, 0), "Pinned to Front #1!") }),
          el("button", { class: "btn btn--sm", type: "button", text: "↑", title: "Move forward", disabled: idx === 0, onClick: () => saveCertList(moveItem(items, idx, idx - 1)) }),
          el("button", { class: "btn btn--sm", type: "button", text: "↓", title: "Move backward", disabled: idx === items.length - 1, onClick: () => saveCertList(moveItem(items, idx, idx + 1)) }),
          el("button", { class: "btn btn--sm", type: "button", text: "Back", title: "Send to Back (Last)", disabled: idx === items.length - 1, onClick: () => saveCertList(moveItem(items, idx, items.length - 1), "Moved to Back!") })
        ]),
        el("div", { style: { display: "flex", gap: "6px" } }, [
          el("button", { class: "btn btn--sm btn--primary", type: "button", text: "Edit", onClick: () => openCertModal(c, idx) }),
          el("button", {
            class: "btn btn--sm btn--danger", type: "button", text: "Del",
            onClick: async () => {
              if (!confirm(`Delete certificate "${c.title}"?`)) return;
              await saveCertList(items.filter((_, i) => i !== idx), "Certificate deleted");
            }
          })
        ])
      ])
    ]));
  });
}

async function saveCertList(items, msg = "Certification order updated live!") {
  await saveSiteDoc("certifications", { items }, msg);
  renderCerts();
}

function openCertModal(item = null, editIdx = -1) {
  const isNew = !item;
  const d = item || {
    title: "", issuer: "", date: "", category: "hackathon",
    kicker: "Certificate", kickerTone: "default", summary: "", imageUrl: "", thumbUrl: ""
  };
  openModal(isNew ? "Add New Certification" : `Edit Certification — ${d.title}`, (body) => {
    body.appendChild(fieldInput("title", "Certificate Title", d.title, { required: true }));
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldInput("issuer", "Issuing Organization", d.issuer, { required: true }),
      fieldInput("date", "Issue Date (e.g. Feb 2026)", d.date)
    ]));
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldSelect("category", "Filter Tab", d.category, [
        ["honor", "Honors & Internship"], ["oracle", "Oracle Certified"], ["hackathon", "Hackathons & Cloud"]
      ]),
      fieldInput("kicker", "Badge Kicker (e.g. 1st Prize · National Honor)", d.kicker)
    ]));
    if (isNew) {
      body.appendChild(fieldSelect("placement", "Placement Position (Front vs Back)", "front", [
        ["front", "Place at FRONT (#01 Flagship Spotlight)"],
        ["second", "Place in TOP PAIR (#02 Slot)"],
        ["back", "Place at BACK (Last Slot)"]
      ]));
    }
    body.appendChild(fieldTextarea("summary", "Flagship Summary (shown when in #01 Front slot)", d.summary, { rows: 2 }));
    body.appendChild(fieldCloudinaryImage("imageUrl", "Certificate Image (Upload to Cloudinary or paste URL)", d.imageUrl, "portfolio/certs"));
  }, async (fd) => {
    const imgUrl = fd.get("imageUrl").trim();
    const cat = fd.get("category");
    const entry = {
      id: d.id || ("cert-" + Date.now()),
      title: fd.get("title").trim(),
      issuer: fd.get("issuer").trim(),
      date: fd.get("date").trim(),
      category: cat,
      kicker: fd.get("kicker").trim() || "Certificate",
      kickerTone: cat === "oracle" ? "accent" : (cat === "honor" ? "gold" : "default"),
      summary: fd.get("summary").trim(),
      imageUrl: imgUrl,
      thumbUrl: d.thumbUrl && d.imageUrl === imgUrl ? d.thumbUrl : imgUrl
    };
    const next = clone(state.site.certifications.items || []);
    if (editIdx >= 0) {
      next[editIdx] = entry;
    } else {
      const place = fd.get("placement");
      if (place === "front") next.unshift(entry);
      else if (place === "second") next.splice(Math.min(1, next.length), 0, entry);
      else next.push(entry);
    }
    await saveCertList(next, isNew ? "Certification published live!" : "Certification updated live!");
  });
}

/* ---------- Render 9: Achievements CRUD ---------- */
function renderAchievements() {
  const list = $("#ach-list");
  if (!list) return;
  const items = state.site.achievements.items || [];
  $("#nav-ach-count").textContent = String(items.length);
  list.textContent = "";

  items.forEach((a, idx) => {
    list.appendChild(el("article", { class: "entity-row" }, [
      el("div", { class: "entity-row__main" }, [
        el("div", { style: { display: "flex", gap: "7px", flexWrap: "wrap" } }, [
          el("span", { class: "pill pill--gold", text: `${a.metricNumber || ""} ${a.metricUnit || ""}`.trim() }),
          el("span", { class: "pill", text: a.tag || "" })
        ]),
        el("h3", { text: a.title }),
        el("p", { text: a.description })
      ]),
      el("div", { class: "entity-row__actions" }, [
        el("button", { class: "btn btn--sm", type: "button", text: "↑", disabled: idx === 0, onClick: () => saveAchList(moveItem(items, idx, idx - 1)) }),
        el("button", { class: "btn btn--sm", type: "button", text: "↓", disabled: idx === items.length - 1, onClick: () => saveAchList(moveItem(items, idx, idx + 1)) }),
        el("button", { class: "btn btn--sm btn--primary", type: "button", text: "Edit", onClick: () => openAchModal(a, idx) }),
        el("button", {
          class: "btn btn--sm btn--danger", type: "button", text: "Delete",
          onClick: async () => {
            if (!confirm(`Delete achievement "${a.title}"?`)) return;
            await saveAchList(items.filter((_, i) => i !== idx), "Achievement deleted");
          }
        })
      ])
    ]));
  });
}

async function saveAchList(items, msg = "Achievements deck updated live!") {
  await saveSiteDoc("achievements", { items }, msg);
  renderAchievements();
}

function openAchModal(item = null, editIdx = -1) {
  const isNew = !item;
  const d = item || {
    variant: "feature", tag: "", metricNumber: "", metricColor: "teal", metricUnit: "",
    title: "", description: "", linkLabel: "", linkUrl: "", link2Label: "", link2Url: "",
    showcaseType: "scope", scopeKicker: "Highlights", scopeDomain: "", scopeItems: []
  };
  openModal(isNew ? "Add Achievement" : `Edit Achievement`, (body) => {
    body.appendChild(fieldInput("title", "Milestone Title", d.title, { required: true }));
    body.appendChild(fieldInput("tag", "Top Kicker Tag", d.tag));
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldInput("metricNumber", "Big Metric (e.g. 1st, ₹40K, 350+)", d.metricNumber),
      fieldInput("metricUnit", "Metric Label", d.metricUnit)
    ]));
    body.appendChild(fieldTextarea("description", "Story & Impact Description", d.description, { rows: 4, required: true }));
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldInput("linkLabel", "Primary Link Text", d.linkLabel),
      fieldInput("linkUrl", "Primary Link URL", d.linkUrl)
    ]));
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldInput("link2Label", "Secondary Link Text (optional)", d.link2Label),
      fieldInput("link2Url", "Secondary Link URL (optional)", d.link2Url)
    ]));
    body.appendChild(fieldTextarea("scopeItems", "Delivered Scope / Bullet Points (1 per line, optional)", (d.scopeItems || []).join("\n"), { rows: 3 }));
  }, async (fd) => {
    const scopeItems = fd.get("scopeItems").split("\n").map((s) => s.trim()).filter(Boolean);
    const entry = {
      ...d,
      id: d.id || ("ach-" + Date.now()),
      title: fd.get("title").trim(),
      tag: fd.get("tag").trim(),
      metricNumber: fd.get("metricNumber").trim(),
      metricUnit: fd.get("metricUnit").trim(),
      description: fd.get("description").trim(),
      linkLabel: fd.get("linkLabel").trim(),
      linkUrl: fd.get("linkUrl").trim(),
      link2Label: fd.get("link2Label").trim(),
      link2Url: fd.get("link2Url").trim(),
      scopeItems
    };
    const next = clone(state.site.achievements.items || []);
    if (editIdx >= 0) next[editIdx] = entry;
    else next.push(entry);
    await saveAchList(next, isNew ? "Achievement added live!" : "Achievement updated live!");
  });
}

function renderAllCmsViews() {
  renderMirror();
  renderExperience();
  renderProjects();
  renderSkills();
  renderCerts();
  renderAchievements();
}

/* ---------- Settings, Seeding & Legacy Data Cleanup ---------- */
async function seedCurrentSiteToFirestore() {
  if (!confirm("Seed all current live portfolio content (Brand, Hero, About, Contact, Achievements, 4 Experience, 6 Projects, 19 Skills, 9 Certifications) into Firestore site_v2?")) {
    return;
  }
  const keys = Object.keys(DEFAULT_SITE);
  for (const key of keys) {
    await setDoc(doc(db, "site_v2", key), {
      ...clone(DEFAULT_SITE[key]),
      updatedAt: serverTimestamp()
    });
  }
  toast("All 9 sections seeded cleanly into Firestore site_v2!");
}

async function clearLegacyCollections() {
  if (!confirm("Permanently delete old messy documents from legacy collections (cms, analytics, reviews, skills, projects, certificates)? Your new site_v2, analytics_v2, and messages will NOT be touched.")) {
    return;
  }
  const legacyTop = ["cms", "reviews", "skills", "projects", "certificates", "analytics"];
  let deleted = 0;
  for (const colName of legacyTop) {
    try {
      const snap = await getDocs(collection(db, colName));
      for (const d of snap.docs) {
        await deleteDoc(d.ref);
        deleted++;
      }
    } catch (e) {}
  }
  // Also attempt legacy nested analytics/visitors/list
  try {
    const oldVis = await getDocs(collection(db, "analytics", "visitors", "list"));
    for (const d of oldVis.docs) {
      await deleteDoc(d.ref);
      deleted++;
    }
  } catch (e) {}
  toast(deleted ? `Cleaned ${deleted} legacy old documents from Firebase!` : "No legacy documents found (already clean!).");
}

function initSettingsAndActions() {
  $("#firestore-rules-code").textContent = FIRESTORE_RULES_SNIPPET;

  const savedPreset = getPreset();
  if (savedPreset) $("#set-cloud-preset").value = savedPreset;

  $("#save-cloud-preset-btn").addEventListener("click", async () => {
    const preset = $("#set-cloud-preset").value.trim();
    try { localStorage.setItem("cloudinary_preset", preset); } catch (e) {}
    state.settings.cloudinaryPreset = preset;
    if (db) {
      await setDoc(doc(db, "site_v2", "settings"), { cloudinaryPreset: preset, updatedAt: serverTimestamp() }, { merge: true });
    }
    toast("Cloudinary preset saved!");
  });

  $("#test-cloud-file").addEventListener("change", async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const resEl = $("#cloud-test-result");
    try {
      const url = await uploadToCloudinary(file, "portfolio/test", (m) => { resEl.textContent = m; });
      resEl.textContent = "Uploaded cleanly: " + url;
      toast("Cloudinary upload test succeeded!");
    } catch (err) {
      resEl.textContent = "Error: " + err.message;
      toast(err.message, true);
    } finally {
      e.target.value = "";
    }
  });

  $$("[data-seed-site]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      btn.disabled = true;
      try { await seedCurrentSiteToFirestore(); }
      catch (err) { toast("Seed failed: " + err.message, true); }
      finally { btn.disabled = false; }
    });
  });

  $("#clear-legacy-btn").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try { await clearLegacyCollections(); }
    catch (err) { toast("Cleanup failed: " + err.message, true); }
    finally { btn.disabled = false; }
  });

  $("#copy-rules-btn").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(FIRESTORE_RULES_SNIPPET);
      toast("Firestore Security Rules copied to clipboard!");
    } catch (e) {
      toast("Select and copy the rules from the code block.", true);
    }
  });

  // Add buttons
  $("#add-exp-btn").addEventListener("click", () => openExpModal(null, -1));
  $("#add-proj-btn").addEventListener("click", () => openProjModal(null, -1));
  $("#add-skill-btn").addEventListener("click", () => openSkillModal(null, -1));
  $("#add-cert-btn").addEventListener("click", () => openCertModal(null, -1));
  $("#add-ach-btn").addEventListener("click", () => openAchModal(null, -1));

  // Visitor filters
  $("#visitor-search").addEventListener("input", (e) => {
    state.visitorSearch = e.target.value;
    renderVisitorsTable();
  });
  $$("#visitor-filter-tabs .seg-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      $$("#visitor-filter-tabs .seg-tab").forEach((t) => t.classList.remove("is-active"));
      tab.classList.add("is-active");
      state.visitorFilter = tab.dataset.vfilter;
      renderVisitorsTable();
    });
  });

  // Message filters
  $$("#msg-filter-tabs .seg-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      $$("#msg-filter-tabs .seg-tab").forEach((t) => t.classList.remove("is-active"));
      tab.classList.add("is-active");
      state.msgFilter = tab.dataset.mfilter;
      renderMessages();
    });
  });
}

/* ---------- Strict Firebase Authentication Gate ---------- */
function initAuth() {
  const loginForm = $("#login-form");
  const emailInp = $("#login-email");
  const passInp = $("#login-pass");
  const errBox = $("#login-error");
  const submitBtn = $("#login-submit");
  const btnText = $("#login-btn-text");
  const vault = $("#auth-vault");

  $("#pw-toggle").addEventListener("click", () => {
    const isPw = passInp.type === "password";
    passInp.type = isPw ? "text" : "password";
    $("#pw-toggle").setAttribute("aria-label", isPw ? "Hide password" : "Show password");
  });

  function showAuthError(msg) {
    errBox.textContent = msg;
    errBox.hidden = false;
    vault.classList.remove("is-shake");
    void vault.offsetWidth;
    vault.classList.add("is-shake");
  }

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    errBox.hidden = true;
    const email = emailInp.value.trim();
    const pass = passInp.value;

    if (!email || !pass) {
      showAuthError("Please enter both your administrator email and password.");
      return;
    }
    if (email.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
      showAuthError("Access denied. Only the verified portfolio administrator can sign in.");
      return;
    }
    if (!auth) {
      showAuthError("Firebase Authentication failed to initialize.");
      return;
    }

    submitBtn.disabled = true;
    btnText.textContent = "Verifying credentials…";
    try {
      await signInWithEmailAndPassword(auth, email, pass);
      passInp.value = "";
    } catch (err) {
      const code = err && err.code;
      const friendly = code === "auth/invalid-credential" || code === "auth/wrong-password"
        ? "Incorrect email or password. Please verify your Firebase Auth credentials."
        : code === "auth/too-many-requests"
          ? "Too many failed attempts. Please wait a minute and try again."
          : (err && err.message) || "Sign in failed.";
      showAuthError(friendly);
    } finally {
      submitBtn.disabled = false;
      btnText.textContent = "Unlock Command Studio";
    }
  });

  $("#signout-btn").addEventListener("click", async () => {
    detachListeners();
    if (auth) await signOut(auth);
    toast("Signed out cleanly");
  });

  if (!auth) return;
  onAuthStateChanged(auth, async (user) => {
    if (user && String(user.email || "").toLowerCase() === ADMIN_EMAIL.toLowerCase()) {
      state.user = user;
      $("#admin-user-email").textContent = user.email;
      $("#auth-gate").hidden = true;
      $("#studio-shell").hidden = false;
      renderAllCmsViews();
      attachListeners();
      setTimeout(() => {
        renderCharts();
        renderVisitorMap();
      }, 220);
    } else {
      if (user) {
        await signOut(auth);
        showAuthError("Unauthorized account signed out automatically.");
      }
      state.user = null;
      detachListeners();
      $("#studio-shell").hidden = true;
      $("#auth-gate").hidden = false;
    }
  });
}

/* ---------- Boot ---------- */
initThemeToggle();
initNav();
initModalEvents();
initSettingsAndActions();
initAuth();

// Keep live-online indicator fresh every 20s even when no new Firestore docs arrive
setInterval(() => {
  if (state.user) {
    renderOverviewKPIs();
    if (state.currentView === "visitors") renderVisitorsTable();
  }
}, 20000);
