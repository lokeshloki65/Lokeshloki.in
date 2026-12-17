// Lokesh M — Admin Studio v4
// Strict Firebase Auth (lokesh152005@gmail.com), Animated Multi-Theme Canvas,
// True Visual Click-to-Edit Live Website Editor, Unified Real-Time Visitor Intelligence,
// Full Section CRUD, Cloudinary Signed Upload & 1-Click Fresh Firebase Reset.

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

function clone(obj) { return JSON.parse(JSON.stringify(obj)); }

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
    return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(ms));
  } catch (e) {
    return new Date(ms).toLocaleString();
  }
}

function totalDwellFromVisitor(v) {
  if (typeof v.dwellSec === "number" && v.dwellSec > 0) return v.dwellSec;
  if (v.pageTimes && typeof v.pageTimes === "object") {
    return Object.values(v.pageTimes).reduce((acc, n) => acc + (Number(n) || 0), 0);
  }
  return 0;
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
  mapTileLayer: null,
  currentView: "overview",
  editorLoaded: false
};

function getPreset() {
  return (state.settings && state.settings.cloudinaryPreset)
    || (() => { try { return localStorage.getItem("cloudinary_preset") || ""; } catch (e) { return ""; } })();
}

function getStudioTheme() {
  return document.documentElement.getAttribute("data-studio-theme") || "noir";
}

function isLightStudio() {
  return getStudioTheme() === "light";
}

function getAccentHex() {
  const t = getStudioTheme();
  if (t === "indigo") return ["#818cf8", "#c084fc"];
  if (t === "emerald") return ["#14b8a6", "#34d399"];
  if (t === "light") return ["#0d9488", "#2563eb"];
  return ["#38bdf8", "#818cf8"];
}

/* ---------- 1. Multi-Theme Studio Switcher ---------- */
function applyStudioTheme(theme) {
  document.documentElement.setAttribute("data-studio-theme", theme);
  try { localStorage.setItem("studio_theme", theme); } catch (e) {}
  $$("[data-set-theme]").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.setTheme === theme);
  });
  const metaTheme = $('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute("content", theme === "light" ? "#f6f6f3" : theme === "indigo" ? "#070714" : "#05070b");
  }
  if (state.user) {
    renderCharts();
    updateMapTiles();
  }
}

function initStudioThemes() {
  applyStudioTheme(getStudioTheme());
  $$("[data-set-theme]").forEach((btn) => {
    btn.addEventListener("click", () => applyStudioTheme(btn.dataset.setTheme));
  });
}

/* ---------- 2. Living Login Constellation Canvas Animation ---------- */
let stopAuthFx = null;
function initAuthCanvas() {
  const canvas = $("#auth-fx");
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext("2d");
  let w = 0, h = 0, raf = 0;
  let mx = -999, my = -999;
  const pts = [];

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    pts.length = 0;
    const n = w < 700 ? 28 : 54;
    for (let i = 0; i < n; i++) {
      pts.push({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.42,
        vy: (Math.random() - 0.5) * 0.42,
        r: 1.2 + Math.random() * 1.8
      });
    }
  }

  function step() {
    if ($("#auth-gate").hidden) { raf = 0; return; }
    ctx.clearRect(0, 0, w, h);
    const [c1, c2] = getAccentHex();
    const light = isLightStudio();
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0 || p.x > w) p.vx *= -1;
      if (p.y < 0 || p.y > h) p.vy *= -1;
      if (mx > 0) {
        const dx = p.x - mx, dy = p.y - my;
        const dist = Math.hypot(dx, dy);
        if (dist < 130 && dist > 1) {
          p.x += (dx / dist) * 0.45;
          p.y += (dy / dist) * 0.45;
        }
      }
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = i % 2 === 0 ? c1 : c2;
      ctx.globalAlpha = light ? 0.32 : 0.48;
      ctx.fill();

      for (let j = i + 1; j < pts.length; j++) {
        const q = pts[j];
        const d = Math.hypot(p.x - q.x, p.y - q.y);
        if (d < 125) {
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.strokeStyle = c1;
          ctx.globalAlpha = (1 - d / 125) * (light ? 0.14 : 0.2);
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(step);
  }

  const onMove = (e) => { mx = e.clientX; my = e.clientY; };
  const onLeave = () => { mx = -999; my = -999; };
  window.addEventListener("resize", resize, { passive: true });
  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerleave", onLeave, { passive: true });
  resize();
  raf = requestAnimationFrame(step);

  stopAuthFx = () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  };
  window.__restartAuthFx = () => {
    if (!raf && !$("#auth-gate").hidden) raf = requestAnimationFrame(step);
  };
}

/* ---------- 3. Cloudinary Uploader (Signed Vercel API + Unsigned Fallback) ---------- */
async function uploadToCloudinary(file, folder = "portfolio", onProgress) {
  if (!file) throw new Error("No file selected");
  if (!file.type.startsWith("image/")) throw new Error("Please choose an image file (PNG, JPG, WebP, SVG).");
  if (file.size > 12 * 1024 * 1024) throw new Error("Image must be under 12 MB.");

  if (onProgress) onProgress("Authorizing upload…");
  let signed = null;
  if (auth && auth.currentUser) {
    try {
      const idToken = await auth.currentUser.getIdToken();
      const signRes = await fetch("/api/cloudinary-sign", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + idToken },
        body: JSON.stringify({ folder })
      });
      if (signRes.ok) signed = await signRes.json();
    } catch (e) { signed = null; }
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
      throw new Error("Add CLOUDINARY_API_KEY & CLOUDINARY_API_SECRET in Vercel Env Vars, OR enter an Unsigned Upload Preset in Firebase & Cloud Settings.");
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

/* ---------- 4. Modal Engine ---------- */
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
  return el("div", { class: "f-group" }, [
    el("label", { for: "f-" + name, text: label }),
    el("input", {
      class: "f-input", id: "f-" + name, name, type: opts.type || "text",
      value: value ?? "", placeholder: opts.placeholder || "", required: !!opts.required
    }),
    opts.hint ? el("span", { class: "f-hint", text: opts.hint }) : null
  ]);
}

function fieldTextarea(name, label, value = "", opts = {}) {
  const ta = el("textarea", {
    class: "f-textarea", id: "f-" + name, name,
    placeholder: opts.placeholder || "", required: !!opts.required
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
  return el("div", { class: "f-group" }, [el("label", { for: "f-" + name, text: label }), sel]);
}

function fieldCheck(name, label, checked = false) {
  const inp = el("input", { type: "checkbox", name, id: "f-" + name });
  inp.checked = !!checked;
  return el("label", { class: "f-check", for: "f-" + name }, [inp, el("span", { text: label })]);
}

function fieldCloudinaryImage(name, label, currentUrl = "", folder = "portfolio") {
  const urlInput = el("input", {
    class: "f-input", id: "f-" + name, name, type: "text",
    value: currentUrl || "", placeholder: "https://res.cloudinary.com/... or image/..."
  });
  const imgPrev = el("img", {
    class: "cloud-upload__preview",
    src: previewSrc(currentUrl) || "/image/optimized/logo-128.png?v=6",
    alt: "Preview"
  });
  const statusEl = el("span", { class: "f-hint", text: "Upload straight to Cloudinary or paste any image URL." });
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
      statusEl.textContent = "Uploaded to Cloudinary!";
      toast("Uploaded to Cloudinary");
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

/* ---------- Navigation & Live Visual Editor Loader ---------- */
const VIEW_TITLES = {
  overview: "Overview",
  visitors: "Live Visitors",
  messages: "Messages Inbox",
  editor: "Visual Live Website Editor",
  experience: "Experience & Education",
  projects: "Work / Projects",
  skills: "Technical Skills",
  certifications: "Certifications",
  achievements: "Achievements",
  settings: "Firebase & Cloud Center"
};

function ensureLiveEditorLoaded() {
  const frame = $("#live-editor-frame");
  if (!frame || state.editorLoaded) return;
  state.editorLoaded = true;
  frame.src = "/?admin_edit=1";
}

function switchView(viewId) {
  state.currentView = viewId;
  $$(".side-btn[data-view]").forEach((b) => b.classList.toggle("is-active", b.dataset.view === viewId));
  $$(".view").forEach((v) => v.classList.toggle("is-active", v.id === "view-" + viewId));
  $("#topbar-title").textContent = VIEW_TITLES[viewId] || "Admin Studio";
  $("#sidebar").classList.remove("is-open");
  $("#drawer-scrim").classList.remove("is-open");

  if (viewId === "overview") {
    setTimeout(() => {
      renderCharts();
      if (state.map) state.map.invalidateSize();
    }, 80);
  }
  if (viewId === "editor") {
    ensureLiveEditorLoaded();
  }
  if (viewId === "settings") {
    scanCollections();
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

/* ---------- Real-Time Firestore Listeners ---------- */
function detachListeners() {
  state.unsubs.forEach((u) => { try { u(); } catch (e) {} });
  state.unsubs = [];
}

function attachListeners() {
  detachListeners();
  if (!db) return;

  // 1. site_v2 real-time CMS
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
    const b = state.site.brand || {};
    $("#sb-brand-name").textContent = [b.firstName, b.lastName].filter(Boolean).join(" ") || "Lokesh M";
    renderAllCmsViews();
  }, (err) => toast("Firestore site_v2: " + err.message, true)));

  // 2. Contact Messages Inbox
  const msgQ = query(collection(db, "messages"), orderBy("timestamp", "desc"), limit(150));
  state.unsubs.push(onSnapshot(msgQ, (snap) => {
    state.messages = [];
    snap.forEach((d) => {
      const data = d.data();
      const tsMs = data.createdAtMs || (data.timestamp && data.timestamp.toMillis ? data.timestamp.toMillis() : 0);
      state.messages.push({ id: d.id, ...data, _tsMs: tsMs });
    });
    renderMessages();
    renderOverviewKPIs();
  }, () => {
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
    state.summary = d.exists() ? d.data() : { totalVisits: 0, uniqueVisitors: 0 };
    renderOverviewKPIs();
    renderCharts();
  }, () => {}));

  // 4. Analytics v2 Live Visitors (Ordered by most recent activity)
  const visQ = query(collection(db, "analytics_v2", "visitors", "list"), orderBy("lastActiveMs", "desc"), limit(250));
  state.unsubs.push(onSnapshot(visQ, (snap) => {
    state.visitors = [];
    snap.forEach((d) => state.visitors.push({ id: d.id, ...d.data() }));
    renderOverviewKPIs();
    renderVisitorsTable();
    renderStatesLeaderboard();
    renderVisitorMap();
    renderCharts();
  }, () => {
    state.unsubs.push(onSnapshot(collection(db, "analytics_v2", "visitors", "list"), (snap2) => {
      state.visitors = [];
      snap2.forEach((d) => state.visitors.push({ id: d.id, ...d.data() }));
      state.visitors.sort((a, b) => (b.lastActiveMs || 0) - (a.lastActiveMs || 0));
      renderOverviewKPIs();
      renderVisitorsTable();
      renderStatesLeaderboard();
      renderVisitorMap();
      renderCharts();
    }));
  }));

  // 5. Daily & Monthly & Pages
  state.unsubs.push(onSnapshot(collection(db, "analytics_v2", "daily", "days"), (snap) => {
    state.daily = {};
    snap.forEach((d) => { state.daily[d.id] = d.data(); });
    renderOverviewKPIs();
    renderCharts();
  }, () => {}));

  state.unsubs.push(onSnapshot(collection(db, "analytics_v2", "monthly", "months"), (snap) => {
    state.monthly = {};
    snap.forEach((d) => { state.monthly[d.id] = d.data(); });
    renderOverviewKPIs();
    renderCharts();
  }, () => {}));

  state.unsubs.push(onSnapshot(doc(db, "analytics_v2", "pages"), (d) => {
    state.pages = d.exists() ? d.data() : {};
    renderCharts();
  }, () => {}));
}

/* ---------- Unified Visitor Normalization Helpers ---------- */
function normVisitor(v) {
  const cutoff = Date.now() - 95 * 1000;
  const lastMs = v.lastActiveMs || (v.lastActive && v.lastActive.toMillis ? v.lastActive.toMillis() : 0);
  const online = lastMs >= cutoff && v.online !== false;
  const deviceType = v.device || v.deviceType || "Desktop";
  const stateName = v.state || v.region || "";
  const visits = v.visitCount || v.visits || 1;
  const realName = v.visitorName || v.identifiedName || "";
  const realEmail = v.visitorEmail || v.identifiedEmail || "";
  const pages = Array.isArray(v.pagesVisited) && v.pagesVisited.length
    ? v.pagesVisited
    : (v.pageTimes ? Object.keys(v.pageTimes).map((s) => "/" + s) : [v.currentPath || v.lastPath || "/home"]);
  const currentPage = v.currentPath || v.lastPath || pages[pages.length - 1] || "/home";
  const dwell = totalDwellFromVisitor(v);
  return { ...v, lastMs, online, deviceType, stateName, visits, realName, realEmail, pages, currentPage, dwell };
}

/* ---------- Overview KPIs, Charts, Map & India States ---------- */
function renderOverviewKPIs() {
  const norm = state.visitors.map(normVisitor);
  const online = norm.filter((v) => v.online).length;
  const now = new Date();
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const monthKey = todayKey.slice(0, 7);
  const todayDoc = state.daily[todayKey] || {};
  const monthDoc = state.monthly[monthKey] || {};
  const unread = state.messages.filter((m) => m.read !== true).length;

  const todayUnique = todayDoc.unique ?? todayDoc.uniqueVisits ?? 0;
  const monthUnique = monthDoc.unique ?? monthDoc.uniqueVisits ?? 0;
  const totalUnique = state.summary.uniqueVisitors ?? state.summary.totalUnique ?? norm.length;

  $("#live-now-count").textContent = String(online);
  $("#kpi-live").textContent = String(online);
  $("#kpi-today").textContent = String(todayDoc.visits || 0);
  $("#kpi-today-sub").textContent = `${todayUnique} unique today`;
  $("#kpi-month").textContent = String(monthDoc.visits || 0);
  $("#kpi-month-sub").textContent = `${monthUnique} unique in ${monthKey}`;
  $("#kpi-total").textContent = String(state.summary.totalVisits || norm.reduce((s, v) => s + v.visits, 0) || 0);
  $("#kpi-unique-sub").textContent = `${totalUnique} unique devices`;
  $("#kpi-unread").textContent = String(unread);
  $("#kpi-msg-total").textContent = `${state.messages.length} total messages`;

  $("#nav-visitors-count").textContent = String(norm.length);
  const badge = $("#nav-unread-badge");
  badge.textContent = String(unread);
  badge.hidden = unread === 0;
}

function renderCharts() {
  if (typeof window.Chart === "undefined") return;
  const [c1, c2] = getAccentHex();
  const light = isLightStudio();
  const gridCol = light ? "rgba(15,23,42,0.08)" : "rgba(255,255,255,0.07)";
  const tickCol = light ? "#4b5a6e" : "#94a3b8";

  const baseScales = {
    x: { grid: { display: false }, ticks: { color: tickCol, font: { size: 11 } } },
    y: { beginAtZero: true, grid: { color: gridCol }, ticks: { color: tickCol, precision: 0, font: { size: 11 } } }
  };

  // Daily 14d
  const dLabels = [], dVisits = [], dUnique = [];
  for (let i = 13; i >= 0; i--) {
    const dt = new Date(Date.now() - i * 86400000);
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
    const docData = state.daily[key] || {};
    dLabels.push(dt.toLocaleDateString("en-IN", { day: "numeric", month: "short" }));
    dVisits.push(docData.visits || 0);
    dUnique.push(docData.unique ?? docData.uniqueVisits ?? 0);
  }
  upsertChart("daily", "#chart-daily", {
    type: "line",
    data: {
      labels: dLabels,
      datasets: [
        { label: "Visits", data: dVisits, borderColor: c1, backgroundColor: c1 + "26", fill: true, tension: 0.36, borderWidth: 2.2, pointRadius: 3 },
        { label: "Unique", data: dUnique, borderColor: c2, backgroundColor: "transparent", borderDash: [5, 4], tension: 0.36, borderWidth: 2, pointRadius: 2.5 }
      ]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: tickCol, boxWidth: 11, font: { size: 11 } } } }, scales: baseScales }
  });

  // Monthly 6m
  const mLabels = [], mVisits = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
    mLabels.push(dt.toLocaleDateString("en-IN", { month: "short", year: "2-digit" }));
    mVisits.push((state.monthly[key] && state.monthly[key].visits) || 0);
  }
  upsertChart("monthly", "#chart-monthly", {
    type: "bar",
    data: { labels: mLabels, datasets: [{ label: "Visits", data: mVisits, backgroundColor: c1 + "cc", borderRadius: 8, maxBarThickness: 34 }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: baseScales }
  });

  // Top Pages
  const secOrder = [
    ["home", "/home"], ["about", "/about"], ["achievements", "/achievements"],
    ["timeline-section", "/experience"], ["projects", "/work"],
    ["skill", "/skills"], ["certifications", "/certifications"], ["contact", "/contact"]
  ];
  upsertChart("sections", "#chart-sections", {
    type: "bar",
    data: {
      labels: secOrder.map((s) => s[1]),
      datasets: [{ label: "Views", data: secOrder.map((s) => Number(state.pages[s[0] + "_views"] || 0)), backgroundColor: c2 + "cc", borderRadius: 6, maxBarThickness: 26 }]
    },
    options: {
      indexAxis: "y", responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { x: { beginAtZero: true, grid: { color: gridCol }, ticks: { color: tickCol, precision: 0 } }, y: { grid: { display: false }, ticks: { color: tickCol, font: { size: 11 } } } }
    }
  });

  // Devices
  const norm = state.visitors.map(normVisitor);
  const mob = (state.summary.mobileVisits ?? state.summary.mobile) || norm.filter((v) => v.deviceType === "Mobile").length;
  const desk = (state.summary.desktopVisits ?? state.summary.desktop) || norm.filter((v) => v.deviceType === "Desktop").length;
  const tab = (state.summary.tabletVisits ?? state.summary.tablet) || norm.filter((v) => v.deviceType === "Tablet").length;
  upsertChart("devices", "#chart-devices", {
    type: "doughnut",
    data: { labels: ["Mobile", "Desktop", "Tablet"], datasets: [{ data: [mob, desk, tab], backgroundColor: [c1, c2, "#f59e0b"], borderWidth: 0 }] },
    options: { responsive: true, maintainAspectRatio: false, cutout: "66%", plugins: { legend: { position: "bottom", labels: { color: tickCol, padding: 14, font: { size: 12 } } } } }
  });
}

function upsertChart(key, selector, config) {
  const canvas = $(selector);
  if (!canvas) return;
  if (state.charts[key]) state.charts[key].destroy();
  state.charts[key] = new window.Chart(canvas, config);
}

function updateMapTiles() {
  if (!state.map || typeof window.L === "undefined") return;
  const url = isLightStudio()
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
  const [c1] = getAccentHex();
  state.visitors.map(normVisitor).forEach((v) => {
    if (typeof v.lat !== "number" || typeof v.lon !== "number" || (!v.lat && !v.lon)) return;
    const marker = window.L.circleMarker([v.lat, v.lon], {
      radius: v.online ? 8 : 5.5,
      color: v.online ? "#34d399" : c1,
      fillColor: v.online ? "#10b981" : c1,
      fillOpacity: 0.78,
      weight: 2
    });
    const who = (v.realName || v.handle || "Visitor").replace(/</g, "&lt;");
    const loc = [v.city, v.stateName, v.country].filter((x) => x && x !== "Unknown").join(", ").replace(/</g, "&lt;");
    marker.bindPopup(`<strong>${who}</strong><br>${loc}<br><small>${(v.deviceModel || v.deviceType).replace(/</g, "&lt;")} · ${(v.ip || "").replace(/</g, "&lt;")}</small>`);
    marker.addTo(state.mapLayer);
  });
}

function renderStatesLeaderboard() {
  const wrap = $("#states-leaderboard");
  if (!wrap) return;
  const counts = {};
  state.visitors.map(normVisitor).forEach((v) => {
    const label = [v.city, v.stateName].filter((x) => x && x !== "Unknown").join(", ")
      || [v.stateName, v.country].filter((x) => x && x !== "Unknown").join(", ")
      || "Unknown";
    counts[label] = (counts[label] || 0) + v.visits;
  });
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 8);
  wrap.textContent = "";
  if (!sorted.length) {
    wrap.appendChild(el("div", { class: "empty-state", text: "Open your live portfolio in a tab — live city & state telemetry will appear here immediately." }));
    return;
  }
  const max = sorted[0][1] || 1;
  sorted.forEach(([region, cnt]) => {
    wrap.appendChild(el("div", { class: "state-bar__row" }, [
      el("div", { class: "state-bar__meta" }, [el("strong", { text: region }), el("span", { text: `${cnt} visit${cnt === 1 ? "" : "s"}` })]),
      el("div", { class: "state-bar__track" }, [el("div", { class: "state-bar__fill", style: { width: Math.max(8, Math.round((cnt / max) * 100)) + "%" } })])
    ]));
  });
}

/* ---------- Live Visitors Table (Real-Time User, Pages, City/State, IP, Mobile) ---------- */
function renderVisitorsTable() {
  const tbody = $("#visitors-tbody");
  if (!tbody) return;
  const q = state.visitorSearch.trim().toLowerCase();
  const filtered = state.visitors.map(normVisitor).filter((v) => {
    if (state.visitorFilter === "online" && !v.online) return false;
    if (state.visitorFilter === "mobile" && v.deviceType !== "Mobile") return false;
    if (state.visitorFilter === "desktop" && v.deviceType !== "Desktop") return false;
    if (state.visitorFilter === "identified" && !v.realName && !v.realEmail) return false;
    if (q) {
      const hay = [
        v.handle, v.realName, v.realEmail, v.ip, v.city, v.stateName, v.country,
        v.isp, v.deviceModel, v.deviceType, v.os, v.browser, v.currentPage, v.pages.join(" ")
      ].join(" ").toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  tbody.textContent = "";
  if (!filtered.length) {
    tbody.appendChild(el("tr", null, [el("td", { colspan: "6", class: "empty-state", text: "No visitors recorded for this filter yet." })]));
    return;
  }

  filtered.forEach((v) => {
    const displayName = v.realName || v.handle || ("Visitor #" + String(v.id || "").slice(-4).toUpperCase());
    const cityLine = [v.city, v.stateName].filter((x) => x && x !== "Unknown").join(", ") || "Resolving…";
    tbody.appendChild(el("tr", null, [
      el("td", null, [
        el("div", { style: { display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" } }, [
          el("span", { class: v.online ? "pill pill--live" : "pill", text: v.online ? "● Live" : "Offline" }),
          el("strong", { text: displayName })
        ]),
        v.realEmail ? el("div", { style: { fontSize: "12px", color: "var(--accent-bright)", marginTop: "3px" }, text: v.realEmail }) : null,
        el("div", { style: { fontSize: "11.5px", color: "var(--ink-faint)", marginTop: "2px" }, text: `${v.visits} visit${v.visits === 1 ? "" : "s"} · Ref: ${v.referrer || "Direct"}` })
      ]),
      el("td", null, [
        el("span", { class: "pill pill--accent", text: v.currentPage }),
        el("div", { style: { fontSize: "11.5px", color: "var(--ink-muted)", marginTop: "4px" }, text: v.pages.slice(0, 5).join(" → ") })
      ]),
      el("td", null, [
        el("strong", { text: cityLine }),
        el("div", { style: { fontSize: "12px", color: "var(--ink-muted)" }, text: [v.country, v.timezone].filter((x) => x && x !== "Unknown").join(" · ") })
      ]),
      el("td", null, [
        el("code", { style: { fontFamily: "var(--mono)", fontSize: "12px" }, text: v.ip || "Unknown" }),
        el("div", { style: { fontSize: "11.5px", color: "var(--ink-faint)", marginTop: "2px" }, text: v.isp || "Direct Network" })
      ]),
      el("td", null, [
        el("strong", { text: v.deviceModel || v.deviceType }),
        el("div", { style: { fontSize: "12px", color: "var(--ink-muted)" }, text: `${v.deviceType} · ${v.os || "—"} · ${v.browser || "—"}` }),
        v.screen ? el("div", { style: { fontSize: "11px", color: "var(--ink-faint)" }, text: v.screen }) : null
      ]),
      el("td", null, [
        el("strong", { text: fmtRel(v.lastMs) }),
        el("div", { style: { fontSize: "11.5px", color: "var(--green)" }, text: "Dwell: " + fmtDur(v.dwell) }),
        el("div", { style: { fontSize: "11px", color: "var(--ink-faint)" }, text: fmtDate(v.lastMs) })
      ])
    ]));
  });
}

/* ---------- Messages Inbox ---------- */
function renderMessages() {
  const wrap = $("#messages-list");
  if (!wrap) return;
  const list = state.msgFilter === "unread" ? state.messages.filter((m) => m.read !== true) : state.messages;
  wrap.textContent = "";
  if (!list.length) {
    wrap.appendChild(el("div", { class: "panel" }, [el("div", { class: "empty-state", text: state.msgFilter === "unread" ? "All caught up!" : "No contact messages yet." })]));
    return;
  }
  list.forEach((m) => {
    const unread = m.read !== true;
    wrap.appendChild(el("article", { class: "msg-card" + (unread ? " is-unread" : "") }, [
      el("div", { class: "msg-card__top" }, [
        el("div", { class: "msg-card__sender" }, [
          el("span", { class: "msg-avatar", text: (String(m.name || "?").trim().charAt(0) || "?").toUpperCase() }),
          el("div", null, [
            el("strong", { text: m.name || "Unknown" }),
            el("div", { style: { fontSize: "12px", color: "var(--ink-muted)" }, text: `${m.email || "No email"} · ${fmtDate(m._tsMs)}` })
          ])
        ]),
        el("div", { class: "entity-row__actions" }, [
          el("span", { class: unread ? "pill pill--live" : "pill", text: unread ? "Unread" : "Read" }),
          m.email ? el("a", { class: "btn btn--sm btn--primary", href: `mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent("Re: Your message on lokeshloki.in")}` }, ["Reply"]) : null,
          el("button", { class: "btn btn--sm", type: "button", text: unread ? "Mark Read" : "Mark Unread", onClick: async () => { await updateDoc(doc(db, "messages", m.id), { read: unread }); toast(unread ? "Marked as read" : "Marked unread"); } }),
          el("button", { class: "btn btn--sm btn--danger", type: "button", text: "Delete", onClick: async () => { if (!confirm(`Delete message from ${m.name || "sender"}?`)) return; await deleteDoc(doc(db, "messages", m.id)); toast("Deleted"); } })
        ])
      ]),
      el("p", { class: "msg-card__body", text: m.message || "" })
    ]));
  });
}

/* ---------- Dedicated Modals (Including Photo Roles Editor for "Full Stack Developer" below photo!) ---------- */
function editPhotoRolesModal() {
  const h = state.site.hero;
  let draft = clone(h.roles || DEFAULT_SITE.hero.roles);

  openModal("Edit Rotating Roles (Below Photo & Hero)", (body) => {
    const listWrap = el("div", { style: { display: "grid", gap: "10px" } });

    function drawRows() {
      listWrap.textContent = "";
      draft.forEach((r, idx) => {
        const card = el("div", {
          style: { padding: "12px", borderRadius: "12px", background: "var(--bg-input)", border: "1px solid var(--border)", display: "grid", gap: "8px" }
        }, [
          el("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center" } }, [
            el("strong", { style: { fontSize: "12px", color: "var(--accent-bright)" }, text: `Role #${idx + 1}` }),
            draft.length > 1 ? el("button", {
              class: "btn btn--sm btn--danger", type: "button", text: "Remove",
              onClick: () => { draft.splice(idx, 1); drawRows(); }
            }) : null
          ]),
          el("div", { class: "f-group" }, [
            el("label", { text: "Hero Top Rotating Label" }),
            el("input", {
              class: "f-input", value: r.label || "", placeholder: "e.g. Full Stack Developer",
              onInput: (e) => { draft[idx].label = e.target.value; }
            })
          ]),
          el("div", { class: "form-grid-2" }, [
            el("div", { class: "f-group" }, [
              el("label", { text: "Below Photo — Word 1" }),
              el("input", {
                class: "f-input", value: r.main || "", placeholder: "e.g. FULL STACK",
                onInput: (e) => { draft[idx].main = e.target.value; }
              })
            ]),
            el("div", { class: "f-group" }, [
              el("label", { text: "Below Photo — Green Accent Word 2" }),
              el("input", {
                class: "f-input", value: r.accent || "", placeholder: "e.g. DEVELOPER",
                onInput: (e) => { draft[idx].accent = e.target.value; }
              })
            ])
          ])
        ]);
        listWrap.appendChild(card);
      });
    }

    drawRows();
    body.appendChild(listWrap);
    body.appendChild(el("button", {
      class: "btn btn--sm", type: "button", text: "+ Add Another Role",
      onClick: () => { draft.push({ label: "Full Stack Developer", main: "FULL STACK", accent: "DEVELOPER" }); drawRows(); }
    }));
  }, async () => {
    const cleanRoles = draft.filter((r) => (r.label || r.main || r.accent).trim()).map((r) => ({
      label: (r.label || `${r.main} ${r.accent}`).trim(),
      main: (r.main || "DEVELOPER").trim().toUpperCase(),
      accent: (r.accent || "").trim().toUpperCase()
    }));
    await saveSiteDoc("hero", { ...state.site.hero, roles: cleanRoles }, "Roles below photo updated live!");
  });
}

function editBrandModal() {
  const b = state.site.brand;
  openModal("Edit Brand Name & Identity", (body) => {
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldInput("firstName", "First Name (e.g. Lokesh)", b.firstName, { required: true }),
      fieldInput("lastName", "Initial / Last Name (e.g. M)", b.lastName)
    ]));
    body.appendChild(fieldCheck("syncHeroName", "Also update Hero Display Name immediately", true));
    body.appendChild(fieldInput("tagline", "Navbar Tagline", b.tagline));
    body.appendChild(fieldTextarea("footerBio", "Footer Bio", b.footerBio, { rows: 2 }));
    body.appendChild(fieldInput("copyright", "Footer Copyright", b.copyright));
  }, async (fd, form) => {
    const next = {
      firstName: fd.get("firstName").trim(),
      lastName: fd.get("lastName").trim(),
      tagline: fd.get("tagline").trim(),
      footerBio: fd.get("footerBio").trim(),
      copyright: fd.get("copyright").trim()
    };
    await saveSiteDoc("brand", next, "Brand updated live!");
    if (form.elements.syncHeroName && form.elements.syncHeroName.checked) {
      await saveSiteDoc("hero", { ...state.site.hero, firstName: next.firstName, lastName: next.lastName }, "Brand & Hero updated live!");
    }
  });
}

function editHeroModal() {
  const h = state.site.hero;
  const metricsText = (h.metrics || []).map((m) => `${m.value}${m.suffix || ""} | ${m.label} | ${m.sub}`).join("\n");
  openModal("Edit Hero & Metrics", (body) => {
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldInput("firstName", "Hero First Name", h.firstName, { required: true }),
      fieldInput("lastName", "Hero Accent Initial", h.lastName)
    ]));
    body.appendChild(fieldInput("roleTail", "Role Tagline Tail", h.roleTail));
    body.appendChild(fieldTextarea("lede", "Hero Summary Paragraph", h.lede, { rows: 4 }));
    body.appendChild(fieldTextarea("metrics", "4 Metrics Strip (1 per line: 65+ | Projects Built | Subtitle)", metricsText, { rows: 4 }));
    body.appendChild(fieldInput("resumeUrl", "Resume PDF URL", h.resumeUrl || "RESUME.pdf"));
    body.appendChild(fieldCloudinaryImage("photoUrl", "Custom Hero Photo Override (blank keeps built-in cutout)", h.photoUrl || "", "portfolio/portraits"));
  }, async (fd) => {
    const metrics = fd.get("metrics").split("\n").map((l) => l.trim()).filter(Boolean).map((line) => {
      const [numRaw, label, sub] = line.split("|").map((s) => s.trim());
      const m = /^(\d+)(.*)$/.exec(numRaw || "0");
      return { value: m ? parseInt(m[1], 10) : 0, suffix: m ? m[2] : "", label: label || "", sub: sub || "" };
    });
    await saveSiteDoc("hero", {
      ...state.site.hero,
      firstName: fd.get("firstName").trim(),
      lastName: fd.get("lastName").trim(),
      roleTail: fd.get("roleTail").trim(),
      lede: fd.get("lede").trim(),
      metrics: metrics.length ? metrics : h.metrics,
      resumeUrl: fd.get("resumeUrl").trim() || "RESUME.pdf",
      photoUrl: fd.get("photoUrl").trim()
    }, "Hero & Metrics updated live!");
  });
}

function editAboutModal() {
  const a = state.site.about;
  openModal("Edit About Section", (body) => {
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldInput("titleMain", "Title Main", a.titleMain),
      fieldInput("titleAccent", "Title Italic Accent", a.titleAccent)
    ]));
    body.appendChild(fieldTextarea("lede", "Sub-Headline", a.lede, { rows: 2 }));
    body.appendChild(fieldTextarea("quote", "Featured Quote", a.quote, { rows: 2 }));
    body.appendChild(fieldTextarea("paragraphs", "Bio Paragraphs (blank line between paragraphs)", (a.paragraphs || []).join("\n\n"), { rows: 6 }));
    body.appendChild(fieldCloudinaryImage("photoUrl", "Custom About Portrait Override (blank keeps default cutout)", a.photoUrl || "", "portfolio/portraits"));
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
      fieldInput("phoneDisplay", "Phone / WhatsApp", c.phoneDisplay, { required: true })
    ]));
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldInput("location", "Location", c.location),
      fieldInput("linkedinLabel", "LinkedIn Label", c.linkedinLabel)
    ]));
    body.appendChild(fieldInput("github", "GitHub URL", c.github));
    body.appendChild(fieldInput("linkedin", "LinkedIn URL", c.linkedin));
    body.appendChild(fieldInput("instagram", "Instagram URL", c.instagram));
    body.appendChild(fieldInput("formspreeUrl", "Formspree Endpoint", c.formspreeUrl || "https://formspree.io/f/xnjaveww"));
  }, async (fd) => {
    const disp = fd.get("phoneDisplay").trim();
    await saveSiteDoc("contact", {
      titleMain: fd.get("titleMain").trim(),
      titleAccent: fd.get("titleAccent").trim(),
      lede: fd.get("lede").trim(),
      email: fd.get("email").trim(),
      phoneDisplay: disp,
      phoneRaw: disp.replace(/[^\d]/g, ""),
      location: fd.get("location").trim(),
      github: fd.get("github").trim(),
      linkedin: fd.get("linkedin").trim(),
      linkedinLabel: fd.get("linkedinLabel").trim(),
      instagram: fd.get("instagram").trim(),
      formspreeUrl: fd.get("formspreeUrl").trim()
    }, "Contact & socials updated live!");
  });
}

/* ---------- Array Reorder & Section CRUD ---------- */
function moveItem(arr, from, to) {
  const next = clone(arr);
  if (to < 0 || to >= next.length || from === to) return next;
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

function renderExperience() {
  const list = $("#exp-list");
  if (!list) return;
  const items = state.site.experience.items || [];
  $("#nav-exp-count").textContent = String(items.length);
  list.textContent = "";
  items.forEach((item, idx) => {
    list.appendChild(el("article", { class: "entity-row" }, [
      el("div", { class: "entity-row__main" }, [
        el("div", { style: { display: "flex", gap: "6px", flexWrap: "wrap" } }, [
          el("span", { class: item.kind === "education" ? "pill pill--accent" : "pill pill--live", text: item.kind === "education" ? "Education" : "Experience" }),
          el("span", { class: "pill", text: item.period || item.year }),
          item.tag ? el("span", { class: "pill pill--gold", text: item.tag }) : null
        ]),
        el("h3", { text: item.role }),
        el("div", { style: { fontSize: "13px", fontWeight: "600", color: "var(--accent-bright)" }, text: item.org }),
        el("p", { text: item.description })
      ]),
      el("div", { class: "entity-row__actions" }, [
        el("button", { class: "btn btn--sm", type: "button", text: "↑", disabled: idx === 0, onClick: () => saveExpList(moveItem(items, idx, idx - 1)) }),
        el("button", { class: "btn btn--sm", type: "button", text: "↓", disabled: idx === items.length - 1, onClick: () => saveExpList(moveItem(items, idx, idx + 1)) }),
        el("button", { class: "btn btn--sm btn--primary", type: "button", text: "Edit", onClick: () => openExpModal(item, idx) }),
        el("button", { class: "btn btn--sm btn--danger", type: "button", text: "Delete", onClick: async () => { if (!confirm(`Delete "${item.role}"?`)) return; await saveExpList(items.filter((_, i) => i !== idx), "Deleted"); } })
      ])
    ]));
  });
}

async function saveExpList(items, msg = "Experience updated live!") {
  await saveSiteDoc("experience", { items }, msg);
  renderExperience();
}

function openExpModal(item = null, editIdx = -1) {
  const isNew = !item;
  const d = item || { kind: "experience", isCurrent: false, year: String(new Date().getFullYear()), period: "", sub: "", shortTitle: "", tag: "", tagTone: "accent", icon: "briefcase", role: "", org: "", description: "", highlights: [] };
  openModal(isNew ? "Add Experience / Education" : "Edit Experience / Education", (body) => {
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldSelect("kind", "Category", d.kind, [["experience", "Experience / Internship"], ["education", "Education / Degree"]]),
      fieldInput("year", "Sticky Display Year", d.year, { required: true })
    ]));
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldInput("period", "Date Period", d.period, { required: true }),
      fieldInput("tag", "Tag", d.tag)
    ]));
    body.appendChild(fieldInput("role", "Role / Degree Title", d.role, { required: true }));
    body.appendChild(fieldInput("org", "Company / Institution", d.org, { required: true }));
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldInput("shortTitle", "Short Index Title", d.shortTitle),
      fieldInput("sub", "Telemeter Subtitle", d.sub)
    ]));
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldSelect("icon", "Icon", d.icon || "briefcase", [["brain", "AI / Brain"], ["code", "Code"], ["briefcase", "Briefcase"], ["graduation-cap", "Graduation"], ["award", "Award"]]),
      fieldSelect("tagTone", "Tag Tone", d.tagTone || "accent", [["accent", "Accent"], ["default", "Neutral"], ["gold", "Gold"]])
    ]));
    body.appendChild(fieldCheck("isCurrent", "Current Active Role", d.isCurrent));
    body.appendChild(fieldTextarea("description", "Description", d.description, { rows: 3, required: true }));
    body.appendChild(fieldInput("highlights", "3 Focus Highlights (comma-separated)", (d.highlights || []).join(", ")));
  }, async (fd, form) => {
    const kind = fd.get("kind");
    const isCurrent = !!(form.elements.isCurrent && form.elements.isCurrent.checked);
    const entry = {
      id: d.id || ("exp-" + Date.now()), kind, isCurrent,
      year: fd.get("year").trim(), period: fd.get("period").trim(),
      sub: fd.get("sub").trim() || fd.get("org").trim(),
      shortTitle: fd.get("shortTitle").trim() || fd.get("role").trim().slice(0, 26),
      shortOrg: fd.get("org").trim().slice(0, 32),
      typeLabel: isCurrent ? "Current Role" : (kind === "education" ? "Education" : "Experience"),
      tag: fd.get("tag").trim(), tagTone: fd.get("tagTone"), icon: fd.get("icon"),
      role: fd.get("role").trim(), org: fd.get("org").trim(), description: fd.get("description").trim(),
      highlights: fd.get("highlights").split(",").map((s) => s.trim()).filter(Boolean)
    };
    const next = clone(state.site.experience.items || []);
    if (editIdx >= 0) next[editIdx] = entry; else next.unshift(entry);
    await saveExpList(next, isNew ? "Added live!" : "Updated live!");
  });
}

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
        el("div", { style: { display: "flex", gap: "5px", flexWrap: "wrap", marginTop: "auto" } }, (p.tags || []).map((t) => el("span", { class: "pill", text: t })))
      ]),
      el("div", { class: "entity-card__foot" }, [
        el("div", { style: { display: "flex", gap: "4px" } }, [
          el("button", { class: "btn btn--sm", type: "button", text: "←", disabled: idx === 0, onClick: () => saveProjList(moveItem(items, idx, idx - 1)) }),
          el("button", { class: "btn btn--sm", type: "button", text: "→", disabled: idx === items.length - 1, onClick: () => saveProjList(moveItem(items, idx, idx + 1)) })
        ]),
        el("div", { style: { display: "flex", gap: "6px" } }, [
          el("button", { class: "btn btn--sm btn--primary", type: "button", text: "Edit", onClick: () => openProjModal(p, idx) }),
          el("button", { class: "btn btn--sm btn--danger", type: "button", text: "Delete", onClick: async () => { if (!confirm(`Delete "${p.title}"?`)) return; await saveProjList(items.filter((_, i) => i !== idx), "Deleted"); } })
        ])
      ])
    ]));
  });
}

async function saveProjList(items, msg = "Projects updated live!") {
  await saveSiteDoc("projects", { items }, msg);
  renderProjects();
}

function openProjModal(item = null, editIdx = -1) {
  const isNew = !item;
  const d = item || { title: "", category: "web", subtitle: "", tint: "#14b8a6", description: "", features: [], tags: [], imageUrl: "", liveUrl: "", githubUrl: "" };
  openModal(isNew ? "Add Project" : `Edit — ${d.title}`, (body) => {
    body.appendChild(fieldInput("title", "Project Name", d.title, { required: true }));
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldSelect("category", "Category", d.category, [["ai", "AI & ML"], ["web", "Web Apps"]]),
      fieldInput("subtitle", "Subtitle", d.subtitle)
    ]));
    body.appendChild(fieldTextarea("description", "Description", d.description, { rows: 3, required: true }));
    body.appendChild(fieldTextarea("features", "Key Features (1 per line)", (d.features || []).join("\n"), { rows: 3 }));
    body.appendChild(fieldInput("tags", "Tags (comma-separated)", (d.tags || []).join(", ")));
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldInput("liveUrl", "Live Demo URL", d.liveUrl),
      fieldInput("githubUrl", "GitHub URL", d.githubUrl)
    ]));
    body.appendChild(fieldCloudinaryImage("imageUrl", "Project Image (Cloudinary Upload or URL)", d.imageUrl, "portfolio/projects"));
  }, async (fd) => {
    const cat = fd.get("category");
    const entry = {
      id: d.id || ("proj-" + Date.now()), title: fd.get("title").trim(), category: cat,
      categoryLabel: cat === "ai" ? "AI & ML" : "Web App", subtitle: fd.get("subtitle").trim(),
      tint: d.tint || "#14b8a6", description: fd.get("description").trim(),
      features: fd.get("features").split("\n").map((s) => s.trim()).filter(Boolean),
      tags: fd.get("tags").split(",").map((s) => s.trim()).filter(Boolean),
      imageUrl: fd.get("imageUrl").trim(), liveUrl: fd.get("liveUrl").trim(), githubUrl: fd.get("githubUrl").trim()
    };
    const next = clone(state.site.projects.items || []);
    if (editIdx >= 0) next[editIdx] = entry; else next.unshift(entry);
    await saveProjList(next, isNew ? "Project published live!" : "Project updated live!");
  });
}

function renderSkills() {
  const grid = $("#skills-admin-grid");
  if (!grid) return;
  const items = state.site.skills.items || [];
  $("#nav-skill-count").textContent = String(items.length);
  grid.textContent = "";
  items.forEach((s, idx) => {
    const ico = s.iconUrl && !s.iconUrl.startsWith("icon:") && s.iconUrl !== "figma:svg"
      ? el("img", { src: previewSrc(s.iconUrl), alt: "" })
      : el("span", { style: { fontSize: "11.5px", fontWeight: "800", color: "var(--accent-bright)" }, text: (s.name || "?").slice(0, 2).toUpperCase() });
    grid.appendChild(el("article", { class: "skill-admin-card" }, [
      el("div", { class: "skill-admin-card__head" }, [
        el("span", { class: "skill-admin-card__ico" }, [ico]),
        el("div", { style: { minWidth: 0, flex: 1 } }, [
          el("strong", { style: { display: "block", fontSize: "13.5px" }, text: s.name }),
          el("span", { style: { fontSize: "11.5px", color: "var(--ink-muted)" }, text: `${s.tagline || ""} · ${s.category}` })
        ]),
        s.core ? el("span", { class: "pill pill--live", text: "Core" }) : null
      ]),
      el("div", { style: { fontSize: "12px", color: "var(--ink-muted)", lineHeight: "1.4" }, text: s.note || "" }),
      el("div", { style: { display: "flex", justifyContent: "space-between", gap: "6px", marginTop: "auto" } }, [
        el("div", { style: { display: "flex", gap: "4px" } }, [
          el("button", { class: "btn btn--sm", type: "button", text: "←", disabled: idx === 0, onClick: () => saveSkillList(moveItem(items, idx, idx - 1)) }),
          el("button", { class: "btn btn--sm", type: "button", text: "→", disabled: idx === items.length - 1, onClick: () => saveSkillList(moveItem(items, idx, idx + 1)) })
        ]),
        el("div", { style: { display: "flex", gap: "6px" } }, [
          el("button", { class: "btn btn--sm btn--primary", type: "button", text: "Edit", onClick: () => openSkillModal(s, idx) }),
          el("button", { class: "btn btn--sm btn--danger", type: "button", text: "Del", onClick: async () => { if (!confirm(`Delete "${s.name}"?`)) return; await saveSkillList(items.filter((_, i) => i !== idx), "Deleted"); } })
        ])
      ])
    ]));
  });
}

async function saveSkillList(items, msg = "Skills updated live!") {
  await saveSiteDoc("skills", { items }, msg);
  renderSkills();
}

function openSkillModal(item = null, editIdx = -1) {
  const isNew = !item;
  const d = item || { name: "", category: "frontend", tagline: "", note: "", core: false, iconUrl: "", mono: false, marqueeRow: 1 };
  openModal(isNew ? "Add Skill" : `Edit — ${d.name}`, (body) => {
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldInput("name", "Skill Name", d.name, { required: true }),
      fieldInput("tagline", "Short Role Label", d.tagline, { required: true })
    ]));
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldSelect("category", "Category", d.category, [["frontend", "Frontend & UI/UX"], ["backend", "Backend & DB"], ["ai", "AI / ML"], ["cloud", "Cloud & Deploy"]]),
      fieldSelect("marqueeRow", "Marquee Row", String(d.marqueeRow ?? 1), [["1", "Top Row"], ["2", "Bottom Row"], ["0", "Grid Only"]])
    ]));
    body.appendChild(fieldTextarea("note", "Inspector Usage Note", d.note, { rows: 2 }));
    body.appendChild(fieldCloudinaryImage("iconUrl", "Icon URL or Cloudinary Upload", d.iconUrl, "portfolio/skills"));
    body.appendChild(el("div", { style: { display: "flex", gap: "18px", flexWrap: "wrap" } }, [
      fieldCheck("core", "Core Stack (Always visible)", d.core),
      fieldCheck("mono", "Monochrome invert in dark mode", d.mono)
    ]));
  }, async (fd, form) => {
    const entry = {
      id: d.id || ("sk-" + Date.now()), name: fd.get("name").trim(), category: fd.get("category"),
      tagline: fd.get("tagline").trim(), note: fd.get("note").trim(), iconUrl: fd.get("iconUrl").trim(),
      core: !!(form.elements.core && form.elements.core.checked), mono: !!(form.elements.mono && form.elements.mono.checked),
      marqueeRow: parseInt(fd.get("marqueeRow"), 10) || 0
    };
    const next = clone(state.site.skills.items || []);
    if (editIdx >= 0) next[editIdx] = entry; else next.push(entry);
    await saveSkillList(next, isNew ? "Skill added live!" : "Skill updated live!");
  });
}

function renderCerts() {
  const grid = $("#certs-admin-grid");
  if (!grid) return;
  const items = state.site.certifications.items || [];
  $("#nav-cert-count").textContent = String(items.length);
  grid.textContent = "";
  items.forEach((c, idx) => {
    const slotLabel = idx === 0 ? "#01 · FRONT" : idx <= 2 ? `#0${idx + 1} · TOP PAIR` : `#${String(idx + 1).padStart(2, "0")} · GRID`;
    grid.appendChild(el("article", { class: "entity-card" }, [
      el("div", { class: "entity-card__media" }, [
        el("img", { src: previewSrc(c.thumbUrl || c.imageUrl) || "/image/optimized/logo-128.png?v=6", alt: c.title }),
        el("span", { class: "entity-card__pos", text: slotLabel })
      ]),
      el("div", { class: "entity-card__body" }, [
        el("div", { style: { display: "flex", gap: "5px", flexWrap: "wrap" } }, [
          el("span", { class: c.kickerTone === "gold" ? "pill pill--gold" : "pill pill--accent", text: c.kicker || c.category }),
          el("span", { class: "pill", text: c.date || "" })
        ]),
        el("h3", { text: c.title }),
        el("p", { text: c.issuer })
      ]),
      el("div", { class: "entity-card__foot" }, [
        el("div", { style: { display: "flex", gap: "4px", flexWrap: "wrap" } }, [
          el("button", { class: "btn btn--sm", type: "button", text: "Front #1", disabled: idx === 0, onClick: () => saveCertList(moveItem(items, idx, 0), "Pinned to Front #1!") }),
          el("button", { class: "btn btn--sm", type: "button", text: "↑", disabled: idx === 0, onClick: () => saveCertList(moveItem(items, idx, idx - 1)) }),
          el("button", { class: "btn btn--sm", type: "button", text: "↓", disabled: idx === items.length - 1, onClick: () => saveCertList(moveItem(items, idx, idx + 1)) }),
          el("button", { class: "btn btn--sm", type: "button", text: "Back", disabled: idx === items.length - 1, onClick: () => saveCertList(moveItem(items, idx, items.length - 1), "Moved to Back!") })
        ]),
        el("div", { style: { display: "flex", gap: "6px" } }, [
          el("button", { class: "btn btn--sm btn--primary", type: "button", text: "Edit", onClick: () => openCertModal(c, idx) }),
          el("button", { class: "btn btn--sm btn--danger", type: "button", text: "Del", onClick: async () => { if (!confirm(`Delete "${c.title}"?`)) return; await saveCertList(items.filter((_, i) => i !== idx), "Deleted"); } })
        ])
      ])
    ]));
  });
}

async function saveCertList(items, msg = "Certifications updated live!") {
  await saveSiteDoc("certifications", { items }, msg);
  renderCerts();
}

function openCertModal(item = null, editIdx = -1) {
  const isNew = !item;
  const d = item || { title: "", issuer: "", date: "", category: "hackathon", kicker: "Certificate", summary: "", imageUrl: "", thumbUrl: "" };
  openModal(isNew ? "Add Certification" : `Edit — ${d.title}`, (body) => {
    body.appendChild(fieldInput("title", "Title", d.title, { required: true }));
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldInput("issuer", "Issuer", d.issuer, { required: true }),
      fieldInput("date", "Date (e.g. Feb 2026)", d.date)
    ]));
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldSelect("category", "Tab", d.category, [["honor", "Honors & Internship"], ["oracle", "Oracle Certified"], ["hackathon", "Hackathons & Cloud"]]),
      fieldInput("kicker", "Badge Kicker", d.kicker)
    ]));
    if (isNew) {
      body.appendChild(fieldSelect("placement", "Order Placement", "front", [
        ["front", "FRONT (#01 Flagship Spotlight)"], ["second", "TOP PAIR (#02 Slot)"], ["back", "BACK (Last Slot)"]
      ]));
    }
    body.appendChild(fieldTextarea("summary", "Flagship Summary (for #01 slot)", d.summary, { rows: 2 }));
    body.appendChild(fieldCloudinaryImage("imageUrl", "Certificate Image (Cloudinary Upload or URL)", d.imageUrl, "portfolio/certs"));
  }, async (fd) => {
    const imgUrl = fd.get("imageUrl").trim();
    const cat = fd.get("category");
    const entry = {
      id: d.id || ("cert-" + Date.now()), title: fd.get("title").trim(), issuer: fd.get("issuer").trim(),
      date: fd.get("date").trim(), category: cat, kicker: fd.get("kicker").trim() || "Certificate",
      kickerTone: cat === "oracle" ? "accent" : (cat === "honor" ? "gold" : "default"),
      summary: fd.get("summary").trim(), imageUrl: imgUrl,
      thumbUrl: d.thumbUrl && d.imageUrl === imgUrl ? d.thumbUrl : imgUrl
    };
    const next = clone(state.site.certifications.items || []);
    if (editIdx >= 0) next[editIdx] = entry;
    else {
      const place = fd.get("placement");
      if (place === "front") next.unshift(entry);
      else if (place === "second") next.splice(Math.min(1, next.length), 0, entry);
      else next.push(entry);
    }
    await saveCertList(next, isNew ? "Certification published live!" : "Certification updated live!");
  });
}

function renderAchievements() {
  const list = $("#ach-list");
  if (!list) return;
  const items = state.site.achievements.items || [];
  $("#nav-ach-count").textContent = String(items.length);
  list.textContent = "";
  items.forEach((a, idx) => {
    list.appendChild(el("article", { class: "entity-row" }, [
      el("div", { class: "entity-row__main" }, [
        el("div", { style: { display: "flex", gap: "6px", flexWrap: "wrap" } }, [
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
        el("button", { class: "btn btn--sm btn--danger", type: "button", text: "Delete", onClick: async () => { if (!confirm(`Delete "${a.title}"?`)) return; await saveAchList(items.filter((_, i) => i !== idx), "Deleted"); } })
      ])
    ]));
  });
}

async function saveAchList(items, msg = "Achievements updated live!") {
  await saveSiteDoc("achievements", { items }, msg);
  renderAchievements();
}

function openAchModal(item = null, editIdx = -1) {
  const isNew = !item;
  const d = item || { variant: "feature", tag: "", metricNumber: "", metricColor: "teal", metricUnit: "", title: "", description: "", linkLabel: "", linkUrl: "", link2Label: "", link2Url: "", showcaseType: "scope", scopeKicker: "Highlights", scopeDomain: "", scopeItems: [] };
  openModal(isNew ? "Add Achievement" : "Edit Achievement", (body) => {
    body.appendChild(fieldInput("title", "Title", d.title, { required: true }));
    body.appendChild(fieldInput("tag", "Kicker Tag", d.tag));
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldInput("metricNumber", "Big Metric (e.g. 1st, ₹40K)", d.metricNumber),
      fieldInput("metricUnit", "Metric Label", d.metricUnit)
    ]));
    body.appendChild(fieldTextarea("description", "Description", d.description, { rows: 4, required: true }));
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldInput("linkLabel", "Link 1 Text", d.linkLabel),
      fieldInput("linkUrl", "Link 1 URL", d.linkUrl)
    ]));
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldInput("link2Label", "Link 2 Text", d.link2Label),
      fieldInput("link2Url", "Link 2 URL", d.link2Url)
    ]));
    body.appendChild(fieldTextarea("scopeItems", "Scope Items (1 per line)", (d.scopeItems || []).join("\n"), { rows: 3 }));
  }, async (fd) => {
    const entry = {
      ...d, id: d.id || ("ach-" + Date.now()), title: fd.get("title").trim(), tag: fd.get("tag").trim(),
      metricNumber: fd.get("metricNumber").trim(), metricUnit: fd.get("metricUnit").trim(),
      description: fd.get("description").trim(), linkLabel: fd.get("linkLabel").trim(), linkUrl: fd.get("linkUrl").trim(),
      link2Label: fd.get("link2Label").trim(), link2Url: fd.get("link2Url").trim(),
      scopeItems: fd.get("scopeItems").split("\n").map((s) => s.trim()).filter(Boolean)
    };
    const next = clone(state.site.achievements.items || []);
    if (editIdx >= 0) next[editIdx] = entry; else next.push(entry);
    await saveAchList(next, isNew ? "Achievement added live!" : "Achievement updated live!");
  });
}

function renderAllCmsViews() {
  renderExperience();
  renderProjects();
  renderSkills();
  renderCerts();
  renderAchievements();
}

/* ---------- Visual Live Website Editor postMessage Bridge ---------- */
function initVisualEditorControls() {
  const frame = $("#live-editor-frame");
  $("#quick-edit-roles-btn").addEventListener("click", editPhotoRolesModal);
  $("#quick-edit-brand-btn").addEventListener("click", editBrandModal);
  $("#quick-edit-hero-btn").addEventListener("click", editHeroModal);
  $("#quick-edit-about-btn").addEventListener("click", editAboutModal);
  $("#quick-edit-contact-btn").addEventListener("click", editContactModal);
  $("#reload-editor-frame").addEventListener("click", () => {
    if (frame) frame.src = "/?admin_edit=1&t=" + Date.now();
  });

  $$("#editor-device-tabs .seg-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      $$("#editor-device-tabs .seg-tab").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      frame.classList.remove("is-tablet", "is-mobile");
      if (btn.dataset.device === "tablet") frame.classList.add("is-tablet");
      if (btn.dataset.device === "mobile") frame.classList.add("is-mobile");
    });
  });

  $$("#editor-site-theme-tabs .seg-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      $$("#editor-site-theme-tabs .seg-tab").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      if (frame && frame.contentWindow) {
        frame.contentWindow.postMessage({ type: "portfolio-set-theme", theme: btn.dataset.siteTheme }, location.origin);
      }
    });
  });

  $$("[data-scroll-sec]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (frame && frame.contentWindow) {
        frame.contentWindow.postMessage({ type: "portfolio-scroll-section", sectionId: btn.dataset.scrollSec }, location.origin);
      }
    });
  });

  // Handle direct click-to-edit events from the live embedded portfolio!
  window.addEventListener("message", async (e) => {
    if (e.origin !== location.origin || !e.data) return;
    const msg = e.data;

    if (msg.type === "portfolio-live-inline-save" && msg.doc && msg.field) {
      const currentDoc = clone(state.site[msg.doc] || DEFAULT_SITE[msg.doc] || {});
      currentDoc[msg.field] = msg.value;
      try {
        await saveSiteDoc(msg.doc, currentDoc, "Saved live directly on website!");
      } catch (err) {
        toast("Save failed: " + err.message, true);
      }
      return;
    }

    if (msg.type === "portfolio-live-edit") {
      const idx = typeof msg.index === "number" ? msg.index : -1;
      if (msg.action === "brand") editBrandModal();
      else if (msg.action === "hero-roles") editPhotoRolesModal();
      else if (msg.action === "hero") editHeroModal();
      else if (msg.action === "about") editAboutModal();
      else if (msg.action === "contact") editContactModal();
      else if (msg.action === "achievement-item") openAchModal((state.site.achievements.items || [])[idx] || null, idx);
      else if (msg.action === "experience-item") openExpModal((state.site.experience.items || [])[idx] || null, idx);
      else if (msg.action === "project-item") openProjModal((state.site.projects.items || [])[idx] || null, idx);
      else if (msg.action === "skill-item") openSkillModal((state.site.skills.items || [])[idx] || null, idx);
      else if (msg.action === "cert-item") openCertModal((state.site.certifications.items || [])[idx] || null, idx);
    }
  });
}

/* ---------- Fresh Firebase Diagnostics, Legacy Wipe & Setup ---------- */
function logDb(line, clear = false) {
  const box = $("#db-log");
  if (!box) return;
  box.textContent = clear ? line : (box.textContent + "\n" + line);
  box.scrollTop = box.scrollHeight;
}

async function scanCollections() {
  if (!db) return;
  logDb("Scanning Firestore collections…", true);
  const checks = [
    ["LEGACY: cms", collection(db, "cms")],
    ["LEGACY: analytics", collection(db, "analytics")],
    ["LEGACY: analytics/visitors/list", collection(db, "analytics", "visitors", "list")],
    ["LEGACY: reviews", collection(db, "reviews")],
    ["LEGACY: skills", collection(db, "skills")],
    ["LEGACY: projects", collection(db, "projects")],
    ["LEGACY: certificates", collection(db, "certificates")],
    ["ACTIVE: site_v2", collection(db, "site_v2")],
    ["ACTIVE: analytics_v2/visitors/list", collection(db, "analytics_v2", "visitors", "list")],
    ["ACTIVE: messages", collection(db, "messages")]
  ];
  for (const [label, ref] of checks) {
    try {
      const snap = await getDocs(ref);
      logDb(`• ${label}: ${snap.size} doc(s)`);
    } catch (e) {
      logDb(`• ${label}: (skipped — ${e.code || e.message})`);
    }
  }
}

async function wipeLegacyOnly() {
  const paths = [
    collection(db, "analytics", "visitors", "list"),
    collection(db, "analytics"),
    collection(db, "cms"),
    collection(db, "reviews"),
    collection(db, "skills"),
    collection(db, "projects"),
    collection(db, "certificates")
  ];
  let total = 0;
  for (const colRef of paths) {
    try {
      const snap = await getDocs(colRef);
      for (const d of snap.docs) {
        await deleteDoc(d.ref);
        total++;
      }
      if (snap.size) logDb(`✓ Deleted ${snap.size} old doc(s) from ${colRef.path}`);
    } catch (e) {
      logDb(`! Could not clear ${colRef.path}: ${e.code || e.message}`);
    }
  }
  return total;
}

async function seedFreshSiteV2() {
  const keys = Object.keys(DEFAULT_SITE);
  for (const key of keys) {
    await setDoc(doc(db, "site_v2", key), { ...clone(DEFAULT_SITE[key]), updatedAt: serverTimestamp() });
    logDb(`✓ Seeded fresh site_v2/${key}`);
  }
}

async function wipeOldAndSetupFresh() {
  if (!confirm("Delete ALL old legacy Firebase collections (cms, analytics, reviews, skills, projects, certificates) and set up a spotless fresh site_v2 database now?")) return;
  logDb("=== Starting Complete Fresh Firebase Setup ===", true);
  const removed = await wipeLegacyOnly();
  logDb(`Removed ${removed} legacy document(s).`);
  await seedFreshSiteV2();
  logDb("=== COMPLETE! Your Firebase database is now 100% clean & live. ===");
  toast(`Cleaned ${removed} old docs & seeded fresh Firebase!`);
}

async function resetAnalyticsV2() {
  if (!confirm("Reset ALL analytics_v2 visitor logs & counters to zero?")) return;
  logDb("Resetting analytics_v2…", true);
  const cols = [
    collection(db, "analytics_v2", "visitors", "list"),
    collection(db, "analytics_v2", "daily", "days"),
    collection(db, "analytics_v2", "monthly", "months")
  ];
  let cnt = 0;
  for (const c of cols) {
    try {
      const snap = await getDocs(c);
      for (const d of snap.docs) { await deleteDoc(d.ref); cnt++; }
    } catch (e) {}
  }
  try { await deleteDoc(doc(db, "analytics_v2", "summary")); cnt++; } catch (e) {}
  try { await deleteDoc(doc(db, "analytics_v2", "pages")); cnt++; } catch (e) {}
  logDb(`✓ Reset analytics_v2 (${cnt} doc(s) cleared).`);
  toast("Analytics reset to zero!");
}

function initSettingsAndActions() {
  $("#firestore-rules-code").textContent = FIRESTORE_RULES_SNIPPET;
  const savedPreset = getPreset();
  if (savedPreset) $("#set-cloud-preset").value = savedPreset;

  $("#save-cloud-preset-btn").addEventListener("click", async () => {
    const preset = $("#set-cloud-preset").value.trim();
    try { localStorage.setItem("cloudinary_preset", preset); } catch (e) {}
    state.settings.cloudinaryPreset = preset;
    if (db) await setDoc(doc(db, "site_v2", "settings"), { cloudinaryPreset: preset, updatedAt: serverTimestamp() }, { merge: true });
    toast("Cloudinary preset saved!");
  });

  $("#test-cloud-file").addEventListener("change", async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const resEl = $("#cloud-test-result");
    try {
      const url = await uploadToCloudinary(file, "portfolio/test", (m) => { resEl.textContent = m; });
      resEl.textContent = "Uploaded cleanly: " + url;
      toast("Cloudinary upload succeeded!");
    } catch (err) {
      resEl.textContent = "Error: " + err.message;
      toast(err.message, true);
    } finally { e.target.value = ""; }
  });

  $("#scan-db-btn").addEventListener("click", scanCollections);
  $$("[data-fresh-setup]").forEach((b) => b.addEventListener("click", wipeOldAndSetupFresh));
  $$("[data-seed-site]").forEach((b) => b.addEventListener("click", async () => {
    if (!confirm("Write all 9 portfolio sections into site_v2?")) return;
    logDb("Seeding site_v2…", true);
    await seedFreshSiteV2();
    toast("Seeded fresh site_v2!");
  }));
  $("#clear-legacy-btn").addEventListener("click", async () => {
    if (!confirm("Delete old legacy collections (cms, analytics, reviews, skills, projects, certificates)?")) return;
    logDb("Deleting legacy collections…", true);
    const n = await wipeLegacyOnly();
    toast(`Deleted ${n} old document(s)`);
  });
  $("#reset-analytics-btn").addEventListener("click", resetAnalyticsV2);

  $("#copy-rules-btn").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(FIRESTORE_RULES_SNIPPET); toast("Rules copied!"); }
    catch (e) { toast("Copy from code block below", true); }
  });

  $("#add-exp-btn").addEventListener("click", () => openExpModal(null, -1));
  $("#add-proj-btn").addEventListener("click", () => openProjModal(null, -1));
  $("#add-skill-btn").addEventListener("click", () => openSkillModal(null, -1));
  $("#add-cert-btn").addEventListener("click", () => openCertModal(null, -1));
  $("#add-ach-btn").addEventListener("click", () => openAchModal(null, -1));

  $("#visitor-search").addEventListener("input", (e) => { state.visitorSearch = e.target.value; renderVisitorsTable(); });
  $$("#visitor-filter-tabs .seg-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      $$("#visitor-filter-tabs .seg-tab").forEach((t) => t.classList.remove("is-active"));
      tab.classList.add("is-active");
      state.visitorFilter = tab.dataset.vfilter;
      renderVisitorsTable();
    });
  });

  $$("#msg-filter-tabs .seg-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      $$("#msg-filter-tabs .seg-tab").forEach((t) => t.classList.remove("is-active"));
      tab.classList.add("is-active");
      state.msgFilter = tab.dataset.mfilter;
      renderMessages();
    });
  });
}

/* ---------- Strict Firebase Auth Gate ---------- */
function initAuth() {
  const loginForm = $("#login-form");
  const emailInp = $("#login-email");
  const passInp = $("#login-pass");
  const errBox = $("#login-error");
  const submitBtn = $("#login-submit");
  const btnText = $("#login-btn-text");
  const vault = $("#auth-vault");

  $("#pw-toggle").addEventListener("click", () => {
    passInp.type = passInp.type === "password" ? "text" : "password";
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
    if (!email || !pass) return showAuthError("Enter admin email and password.");
    if (email.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) return showAuthError("Access restricted to verified admin.");
    if (!auth) return showAuthError("Firebase Auth unavailable.");

    submitBtn.disabled = true;
    btnText.textContent = "Signing in…";
    try {
      await signInWithEmailAndPassword(auth, email, pass);
      passInp.value = "";
    } catch (err) {
      const code = err && err.code;
      showAuthError(
        code === "auth/invalid-credential" || code === "auth/wrong-password"
          ? "Invalid email or password."
          : (err && err.message) || "Sign in failed."
      );
    } finally {
      submitBtn.disabled = false;
      btnText.textContent = "Sign In";
    }
  });

  $("#signout-btn").addEventListener("click", async () => {
    detachListeners();
    if (auth) await signOut(auth);
    toast("Signed out");
  });

  if (!auth) return;
  onAuthStateChanged(auth, async (user) => {
    if (user && String(user.email || "").toLowerCase() === ADMIN_EMAIL.toLowerCase()) {
      state.user = user;
      $("#admin-user-email").textContent = user.email;
      $("#auth-gate").hidden = true;
      $("#studio-shell").hidden = false;
      if (stopAuthFx) stopAuthFx();
      renderAllCmsViews();
      attachListeners();
      setTimeout(() => { renderCharts(); renderVisitorMap(); }, 200);
    } else {
      if (user) { await signOut(auth); showAuthError("Unauthorized account blocked."); }
      state.user = null;
      detachListeners();
      $("#studio-shell").hidden = true;
      $("#auth-gate").hidden = false;
      if (window.__restartAuthFx) window.__restartAuthFx();
    }
  });
}

/* ---------- Boot ---------- */
initStudioThemes();
initAuthCanvas();
initNav();
initModalEvents();
initVisualEditorControls();
initSettingsAndActions();
initAuth();

setInterval(() => {
  if (state.user) {
    renderOverviewKPIs();
    if (state.currentView === "visitors") renderVisitorsTable();
  }
}, 15000);
