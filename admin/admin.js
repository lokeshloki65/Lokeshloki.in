// Lokesh M — Portfolio Admin v5
// Light/Dark theme synced with main site, OpenStreetMap (zero API key),
// Mobile-first Visitor Cards + Bot Cleanup, Full Bulk Inbox + Live Notifications,
// Visual Click-to-Edit Live Website Editor (including Footer LOKESH M & Photo Roles),
// Cloudinary Signed Upload & Fresh Firebase Setup.

import { app, db } from "/js/firebase-config.js?v=8";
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

/* ---------- Soft Web Audio Notification Chime (Zero external files) ---------- */
function playSoftChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.32);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.34);
  } catch (e) {}
}

/* ---------- State ---------- */
const state = {
  user: null,
  site: clone(DEFAULT_SITE),
  seededDocs: new Set(),
  settings: { cloudinaryPreset: "" },
  messages: [],
  messagesHydrated: false,
  knownMsgIds: new Set(),
  selectedMsgIds: new Set(),
  msgFilter: "all",
  msgSearch: "",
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
  currentView: "overview",
  editorLoaded: false
};

function getPreset() {
  return (state.settings && state.settings.cloudinaryPreset)
    || (() => { try { return localStorage.getItem("cloudinary_preset") || ""; } catch (e) { return ""; } })();
}

function isDarkTheme() {
  return document.documentElement.getAttribute("data-theme") === "dark";
}

/* ---------- 1. Main-Site-Matched Light / Dark Theme Toggle ---------- */
function applyTheme(theme) {
  const next = theme === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", next);
  try { localStorage.setItem("theme", next); } catch (e) {}
  const meta = $('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", next === "dark" ? "#080b10" : "#f8f7f4");
  if (state.user) renderCharts();
}

function initThemeToggle() {
  $$("[data-theme-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => applyTheme(isDarkTheme() ? "light" : "dark"));
  });
}

/* ---------- 2. Subtle Animated Login Canvas ---------- */
let stopAuthFx = null;
function initAuthCanvas() {
  const canvas = $("#auth-fx");
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext("2d");
  let w = 0, h = 0, raf = 0;
  const pts = [];

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    pts.length = 0;
    const n = w < 700 ? 22 : 42;
    for (let i = 0; i < n; i++) {
      pts.push({
        x: Math.random() * w, y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.34, vy: (Math.random() - 0.5) * 0.34,
        r: 1.2 + Math.random() * 1.4
      });
    }
  }

  function step() {
    if ($("#auth-gate").hidden) { raf = 0; return; }
    ctx.clearRect(0, 0, w, h);
    const dark = isDarkTheme();
    const col = dark ? "#14b8a6" : "#0d9488";
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0 || p.x > w) p.vx *= -1;
      if (p.y < 0 || p.y > h) p.vy *= -1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.globalAlpha = dark ? 0.36 : 0.24;
      ctx.fill();
      for (let j = i + 1; j < pts.length; j++) {
        const q = pts[j];
        const d = Math.hypot(p.x - q.x, p.y - q.y);
        if (d < 120) {
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.strokeStyle = col;
          ctx.globalAlpha = (1 - d / 120) * (dark ? 0.14 : 0.1);
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(step);
  }

  window.addEventListener("resize", resize, { passive: true });
  resize();
  raf = requestAnimationFrame(step);
  stopAuthFx = () => { if (raf) cancelAnimationFrame(raf); raf = 0; };
  window.__restartAuthFx = () => { if (!raf && !$("#auth-gate").hidden) raf = requestAnimationFrame(step); };
}

/* ---------- 3. Cloudinary Uploader ---------- */
async function uploadToCloudinary(file, folder = "portfolio", onProgress) {
  if (!file) throw new Error("No file selected");
  if (!file.type.startsWith("image/")) throw new Error("Please select an image file.");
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
      throw new Error("Add CLOUDINARY_API_KEY & CLOUDINARY_API_SECRET in Vercel Env Vars, OR set an Unsigned Upload Preset in Firebase & Cloud.");
    }
    fd.append("upload_preset", preset);
    fd.append("folder", folder);
  }

  if (onProgress) onProgress("Uploading to Cloudinary…");
  const upRes = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`, { method: "POST", body: fd });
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
  $("#modal-backdrop").addEventListener("click", (e) => { if (e.target === $("#modal-backdrop")) closeModal(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#modal-backdrop").hidden) closeModal(); });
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
    el("input", { class: "f-input", id: "f-" + name, name, type: opts.type || "text", value: value ?? "", placeholder: opts.placeholder || "", required: !!opts.required }),
    opts.hint ? el("span", { class: "f-hint", text: opts.hint }) : null
  ]);
}

function fieldTextarea(name, label, value = "", opts = {}) {
  const ta = el("textarea", { class: "f-textarea", id: "f-" + name, name, placeholder: opts.placeholder || "", required: !!opts.required });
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
  const urlInput = el("input", { class: "f-input", id: "f-" + name, name, type: "text", value: currentUrl || "", placeholder: "https://res.cloudinary.com/... or image/..." });
  const imgPrev = el("img", { class: "cloud-upload__preview", src: previewSrc(currentUrl) || "/image/optimized/logo-128.png?v=6", alt: "Preview" });
  const statusEl = el("span", { class: "f-hint", text: "Upload directly to Cloudinary or paste URL." });
  const fileInput = el("input", { type: "file", accept: "image/*", hidden: true });
  const uploadBtn = el("button", { class: "btn btn--sm btn--primary", type: "button", text: "Upload to Cloudinary" });

  urlInput.addEventListener("input", () => { const p = previewSrc(urlInput.value); if (p) imgPrev.src = p; });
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
    } finally { uploadBtn.disabled = false; fileInput.value = ""; }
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

async function saveSiteDoc(docId, data, msg = "Saved & published live!") {
  if (!db) throw new Error("Firestore unavailable");
  await setDoc(doc(db, "site_v2", docId), { ...data, updatedAt: serverTimestamp() }, { merge: true });
  state.site[docId] = clone(data);
  state.seededDocs.add(docId);
  toast(msg);
}

/* ---------- 5. Navigation (Desktop Sidebar + Mobile Bottom Bar) ---------- */
const VIEW_TITLES = {
  overview: "Overview",
  visitors: "Visitors",
  messages: "Inbox",
  editor: "Live Website Editor",
  experience: "Experience & Education",
  projects: "Work / Projects",
  skills: "Technical Skills",
  certifications: "Certifications",
  achievements: "Achievements",
  settings: "Firebase & Cloud"
};

function ensureLiveEditorLoaded() {
  const frame = $("#live-editor-frame");
  if (!frame || state.editorLoaded) return;
  state.editorLoaded = true;
  frame.src = "/?admin_edit=1";
}

function switchView(viewId) {
  state.currentView = viewId;
  $$("[data-view]").forEach((b) => b.classList.toggle("is-active", b.dataset.view === viewId));
  $$(".view").forEach((v) => v.classList.toggle("is-active", v.id === "view-" + viewId));
  $("#topbar-title").textContent = VIEW_TITLES[viewId] || "Admin";
  $("#sidebar").classList.remove("is-open");
  $("#drawer-scrim").classList.remove("is-open");

  if (viewId === "overview") {
    setTimeout(() => { renderCharts(); if (state.map) state.map.invalidateSize(); }, 80);
  }
  if (viewId === "editor") ensureLiveEditorLoaded();
  if (viewId === "settings") scanCollections();
}

function initNav() {
  $$("[data-view]").forEach((btn) => btn.addEventListener("click", () => switchView(btn.dataset.view)));
  const toggleDrawer = () => {
    $("#sidebar").classList.toggle("is-open");
    $("#drawer-scrim").classList.toggle("is-open");
  };
  $("#mobile-drawer-btn").addEventListener("click", toggleDrawer);
  $("#mobile-more-btn").addEventListener("click", toggleDrawer);
  $("#drawer-scrim").addEventListener("click", () => {
    $("#sidebar").classList.remove("is-open");
    $("#drawer-scrim").classList.remove("is-open");
  });

  // Live notification bell
  $("#notif-bell-btn").addEventListener("click", async () => {
    if ("Notification" in window && Notification.permission === "default") {
      try {
        const perm = await Notification.requestPermission();
        if (perm === "granted") toast("Browser notifications enabled for incoming messages!");
      } catch (e) {}
    }
    switchView("messages");
  });

  $("#live-alert-open").addEventListener("click", () => {
    $("#live-alert").hidden = true;
    switchView("messages");
  });
  $("#live-alert-close").addEventListener("click", () => { $("#live-alert").hidden = true; });
}

/* ---------- 6. Live Incoming Message Alert ---------- */
let alertTimer = null;
function triggerIncomingMessageAlert(msg) {
  playSoftChime();
  $("#live-alert-title").textContent = `New message from ${msg.name || "Visitor"}`;
  $("#live-alert-text").textContent = `${msg.email || ""} — ${String(msg.message || "").slice(0, 90)}`;
  $("#live-alert").hidden = false;
  clearTimeout(alertTimer);
  alertTimer = setTimeout(() => { $("#live-alert").hidden = true; }, 9000);

  if ("Notification" in window && Notification.permission === "granted") {
    try {
      const n = new Notification(`New Message: ${msg.name || "Portfolio Visitor"}`, {
        body: String(msg.message || "").slice(0, 120),
        icon: "/image/favicon/icon-192.png?v=6"
      });
      n.onclick = () => { window.focus(); switchView("messages"); n.close(); };
    } catch (e) {}
  }
}

/* ---------- 7. Real-Time Firestore Listeners ---------- */
function detachListeners() {
  state.unsubs.forEach((u) => { try { u(); } catch (e) {} });
  state.unsubs = [];
}

function attachListeners() {
  detachListeners();
  if (!db) return;
  state.messagesHydrated = false;
  state.knownMsgIds.clear();

  // 1. site_v2 CMS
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

  // 2. Contact Messages Inbox + Live Incoming Alert
  const handleMessagesSnap = (snap) => {
    const incoming = [];
    const nextList = [];
    snap.forEach((d) => {
      const data = d.data();
      const tsMs = data.createdAtMs || (data.timestamp && data.timestamp.toMillis ? data.timestamp.toMillis() : 0);
      const item = { id: d.id, ...data, _tsMs: tsMs };
      nextList.push(item);
      if (state.messagesHydrated && !state.knownMsgIds.has(d.id)) {
        incoming.push(item);
      }
      state.knownMsgIds.add(d.id);
    });
    nextList.sort((a, b) => (b._tsMs || 0) - (a._tsMs || 0));
    state.messages = nextList;
    state.messagesHydrated = true;

    // Prune deleted IDs from selection
    const validIds = new Set(nextList.map((m) => m.id));
    Array.from(state.selectedMsgIds).forEach((id) => { if (!validIds.has(id)) state.selectedMsgIds.delete(id); });

    renderMessages();
    renderOverviewKPIs();
    if (incoming.length) triggerIncomingMessageAlert(incoming[0]);
  };

  const msgQ = query(collection(db, "messages"), orderBy("timestamp", "desc"), limit(200));
  state.unsubs.push(onSnapshot(msgQ, handleMessagesSnap, () => {
    state.unsubs.push(onSnapshot(collection(db, "messages"), handleMessagesSnap));
  }));

  // 3. Analytics v2 Summary
  state.unsubs.push(onSnapshot(doc(db, "analytics_v2", "summary"), (d) => {
    state.summary = d.exists() ? d.data() : { totalVisits: 0, uniqueVisitors: 0 };
    renderOverviewKPIs();
    renderCharts();
  }, () => {}));

  // 4. Analytics v2 Visitors (direct collection listener so NO visitor row is ever excluded!)
  const handleVisSnap = (snap) => {
    state.visitors = [];
    snap.forEach((d) => state.visitors.push({ id: d.id, ...d.data() }));
    state.visitors.sort((a, b) => {
      const ta = a.lastActiveMs || (a.lastActive && a.lastActive.toMillis ? a.lastActive.toMillis() : 0);
      const tb = b.lastActiveMs || (b.lastActive && b.lastActive.toMillis ? b.lastActive.toMillis() : 0);
      return tb - ta;
    });
    if (state.visitors.length > 300) state.visitors = state.visitors.slice(0, 300);
    renderOverviewKPIs();
    renderVisitors();
    renderStatesLeaderboard();
    renderVisitorMap();
    renderCharts();
  };
  state.unsubs.push(onSnapshot(collection(db, "analytics_v2", "visitors", "list"), handleVisSnap, (err) => {
    toast("Visitors sync: " + err.message, true);
  }));

  // 5. Daily, Monthly, Pages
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

/* ---------- 8. Visitor Normalization, Bot Detection & Overview ---------- */
function isBotVisitorRecord(v) {
  const isp = String(v.isp || "");
  const tz = String(v.timezone || "");
  const scr = String(v.screen || "");
  return (/Amazon\.com|AWS|DigitalOcean|Hetzner|OVH/i.test(isp) && (tz === "UTC" || tz === "Etc/UTC"))
    || (scr === "800x600" && (tz === "UTC" || !tz) && /Linux/i.test(String(v.os || "")));
}

function normVisitor(v) {
  const cutoff = Date.now() - 125 * 1000;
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
  const isBot = isBotVisitorRecord(v);
  return { ...v, lastMs, online, deviceType, stateName, visits, realName, realEmail, pages, currentPage, dwell, isBot };
}

function renderOverviewKPIs() {
  const norm = state.visitors.map(normVisitor).filter((v) => !v.isBot);
  const online = norm.filter((v) => v.online).length;
  const now = new Date();
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const monthKey = todayKey.slice(0, 7);
  const todayDoc = state.daily[todayKey] || {};
  const monthDoc = state.monthly[monthKey] || {};
  const unread = state.messages.filter((m) => m.read !== true).length;

  const todayUnique = todayDoc.unique ?? todayDoc.uniqueVisits ?? 0;
  const monthUnique = monthDoc.unique ?? monthDoc.uniqueVisits ?? 0;
  const totalUnique = norm.length || (state.summary.uniqueVisitors ?? state.summary.totalUnique ?? 0);

  $("#live-now-count").textContent = String(online);
  $("#kpi-live").textContent = String(online);
  $("#kpi-today").textContent = String(todayDoc.visits || norm.filter((v) => v.lastDay === todayKey).length || 0);
  $("#kpi-today-sub").textContent = `${todayUnique} unique today`;
  $("#kpi-month").textContent = String(monthDoc.visits || norm.length || 0);
  $("#kpi-month-sub").textContent = `${monthUnique} unique in ${monthKey}`;
  $("#kpi-total").textContent = String(state.summary.totalVisits || norm.reduce((s, v) => s + v.visits, 0) || 0);
  $("#kpi-unique-sub").textContent = `${totalUnique} unique devices`;
  $("#kpi-unread").textContent = String(unread);
  $("#kpi-msg-total").textContent = `${state.messages.length} total messages`;

  $("#nav-visitors-count").textContent = String(state.visitors.length);
  ["#nav-unread-badge", "#topbar-unread-count", "#mob-unread-badge"].forEach((sel) => {
    const b = $(sel);
    if (!b) return;
    b.textContent = String(unread);
    b.hidden = unread === 0;
  });
}

function renderCharts() {
  if (typeof window.Chart === "undefined") return;
  const dark = isDarkTheme();
  const c1 = dark ? "#14b8a6" : "#0d9488";
  const c2 = dark ? "#38bdf8" : "#2563eb";
  const gridCol = dark ? "rgba(255,255,255,0.07)" : "rgba(15,23,42,0.07)";
  const tickCol = dark ? "#98a6b9" : "#526074";

  const baseScales = {
    x: { grid: { display: false }, ticks: { color: tickCol, font: { size: 11 } } },
    y: { beginAtZero: true, grid: { color: gridCol }, ticks: { color: tickCol, precision: 0, font: { size: 11 } } }
  };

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
        { label: "Visits", data: dVisits, borderColor: c1, backgroundColor: c1 + "22", fill: true, tension: 0.35, borderWidth: 2, pointRadius: 2.5 },
        { label: "Unique", data: dUnique, borderColor: c2, backgroundColor: "transparent", borderDash: [5, 4], tension: 0.35, borderWidth: 1.8, pointRadius: 2 }
      ]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: tickCol, boxWidth: 11, font: { size: 11 } } } }, scales: baseScales }
  });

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
    data: { labels: mLabels, datasets: [{ label: "Visits", data: mVisits, backgroundColor: c1 + "cc", borderRadius: 7, maxBarThickness: 32 }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: baseScales }
  });

  const secOrder = [
    ["home", "/home"], ["about", "/about"], ["achievements", "/achievements"],
    ["timeline-section", "/experience"], ["projects", "/work"],
    ["skill", "/skills"], ["certifications", "/certifications"], ["contact", "/contact"]
  ];
  upsertChart("sections", "#chart-sections", {
    type: "bar",
    data: {
      labels: secOrder.map((s) => s[1]),
      datasets: [{ label: "Views", data: secOrder.map((s) => Number(state.pages[s[0] + "_views"] || 0)), backgroundColor: c2 + "cc", borderRadius: 6, maxBarThickness: 24 }]
    },
    options: {
      indexAxis: "y", responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } },
      scales: { x: { beginAtZero: true, grid: { color: gridCol }, ticks: { color: tickCol, precision: 0 } }, y: { grid: { display: false }, ticks: { color: tickCol, font: { size: 11 } } } }
    }
  });

  const norm = state.visitors.map(normVisitor).filter((v) => !v.isBot);
  const mob = norm.filter((v) => v.deviceType === "Mobile").length || (state.summary.mobileVisits ?? 0);
  const desk = norm.filter((v) => v.deviceType === "Desktop").length || (state.summary.desktopVisits ?? 0);
  const tab = norm.filter((v) => v.deviceType === "Tablet").length || (state.summary.tabletVisits ?? 0);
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

/* ---------- OpenStreetMap (100% Free, Zero API Key, Zero Watermarks) ---------- */
function renderVisitorMap() {
  const box = $("#visitor-map");
  if (!box || typeof window.L === "undefined") return;
  if (!state.map) {
    state.map = window.L.map(box, { zoomControl: true, scrollWheelZoom: false }).setView([13.08, 79.13], 5);
    window.L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap contributors",
      maxZoom: 18
    }).addTo(state.map);
    state.mapLayer = window.L.layerGroup().addTo(state.map);
  }
  state.mapLayer.clearLayers();
  const realVisitors = state.visitors.map(normVisitor).filter((v) => !v.isBot && typeof v.lat === "number" && typeof v.lon === "number" && (v.lat || v.lon));
  realVisitors.forEach((v) => {
    const marker = window.L.circleMarker([v.lat, v.lon], {
      radius: v.online ? 8 : 6,
      color: "#0d9488",
      fillColor: "#14b8a6",
      fillOpacity: 0.8,
      weight: 2
    });
    const who = (v.realName || v.handle || "Visitor").replace(/</g, "&lt;");
    const loc = [v.city, v.stateName, v.country].filter((x) => x && x !== "Unknown").join(", ").replace(/</g, "&lt;");
    marker.bindPopup(`<strong>${who}</strong><br>${loc}<br><small>${(v.deviceModel || v.deviceType).replace(/</g, "&lt;")} · ${(v.ip || "").replace(/</g, "&lt;")}</small>`);
    marker.addTo(state.mapLayer);
  });
  if (realVisitors.length === 1) {
    state.map.setView([realVisitors[0].lat, realVisitors[0].lon], 9);
  }
}

function makePinIconSvg() {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("width", "14");
  svg.setAttribute("height", "14");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2.2");
  const p = document.createElementNS(ns, "path");
  p.setAttribute("d", "M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z");
  const c = document.createElementNS(ns, "circle");
  c.setAttribute("cx", "12");
  c.setAttribute("cy", "10");
  c.setAttribute("r", "3");
  svg.append(p, c);
  return svg;
}

const KNOWN_CITY_COORDS = {
  tiruchirappalli: [10.7905, 78.7047],
  trichy: [10.7905, 78.7047],
  vellore: [12.9165, 79.1325],
  chennai: [13.0827, 80.2707],
  coimbatore: [11.0168, 76.9558],
  madurai: [9.9252, 78.1198],
  salem: [11.6643, 78.146],
  erode: [11.341, 77.7172],
  gobichettipalayam: [11.4547, 77.4422],
  thanjavur: [10.787, 79.1378],
  tirunelveli: [8.7139, 77.7567],
  hosur: [12.7409, 77.8253],
  bengaluru: [12.9716, 77.5946],
  bangalore: [12.9716, 77.5946],
  hyderabad: [17.385, 78.4867],
  mumbai: [19.076, 72.8777],
  delhi: [28.6139, 77.209],
  "new delhi": [28.6139, 77.209],
  kolkata: [22.5726, 88.3639],
  pune: [18.5204, 73.8567],
  kochi: [9.9312, 76.2673],
  puducherry: [11.9416, 79.8083],
  "tamil nadu": [11.1271, 78.6569],
  india: [20.5937, 78.9629]
};

let miniMapInst = null;
let miniMapLayer = null;
let miniMapCoords = [12.9165, 79.1325];

async function resolveVisitorCoords(v) {
  if (typeof v.lat === "number" && typeof v.lon === "number" && (Math.abs(v.lat) > 0.01 || Math.abs(v.lon) > 0.01)) {
    return [v.lat, v.lon];
  }
  const keys = [v.city, v.stateName, v.country].map((s) => String(s || "").trim().toLowerCase()).filter(Boolean);
  for (const k of keys) {
    if (KNOWN_CITY_COORDS[k]) return KNOWN_CITY_COORDS[k];
  }
  const queryText = [v.city, v.stateName, v.country].filter((x) => x && x !== "Unknown").join(", ");
  if (queryText) {
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(queryText)}`);
      if (res.ok) {
        const arr = await res.json();
        if (arr && arr[0] && arr[0].lat && arr[0].lon) {
          return [Number(arr[0].lat), Number(arr[0].lon)];
        }
      }
    } catch (e) {}
  }
  return [12.9165, 79.1325];
}

async function openVisitorLocationMap(v) {
  const backdrop = $("#vmap-backdrop");
  if (!backdrop) return;
  const cityLine = [v.city, v.stateName, v.country].filter((x) => x && x !== "Unknown").join(", ") || "India";
  const who = v.realName || v.handle || "Visitor";
  $("#vmap-title").textContent = cityLine;
  $("#vmap-sub").textContent = `${who} · ${v.currentPage || "/home"} · ${fmtDate(v.lastMs)}`;

  const metaWrap = $("#vmap-meta");
  metaWrap.textContent = "";
  [
    ["City & State", [v.city, v.stateName].filter((x) => x && x !== "Unknown").join(", ") || "Unknown"],
    ["IP & ISP", `${v.ip || "Unknown"} · ${v.isp || "—"}`],
    ["Device", `${v.deviceModel || v.deviceType || "Device"} · ${v.os || ""}`],
    ["Active / Time", `${fmtRel(v.lastMs)} · Dwell ${fmtDur(v.dwell)}`]
  ].forEach(([k, val]) => {
    metaWrap.appendChild(el("div", { class: "vmap-meta__cell" }, [el("span", { text: k }), el("strong", { text: val })]));
  });

  backdrop.hidden = false;
  $$("#vmap-zoom-tabs .seg-tab").forEach((b) => b.classList.toggle("is-active", b.dataset.vzoom === "12"));

  const [lat, lon] = await resolveVisitorCoords(v);
  miniMapCoords = [lat, lon];
  const gmaps = $("#vmap-gmaps");
  if (gmaps) gmaps.href = `https://www.google.com/maps?q=${encodeURIComponent(lat + "," + lon)}`;

  if (typeof window.L === "undefined") return;
  const box = $("#vmap-canvas");
  if (!miniMapInst) {
    miniMapInst = window.L.map(box, { zoomControl: true, scrollWheelZoom: true }).setView([lat, lon], 12);
    window.L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap contributors",
      maxZoom: 18
    }).addTo(miniMapInst);
    miniMapLayer = window.L.layerGroup().addTo(miniMapInst);
  }
  setTimeout(() => {
    miniMapInst.invalidateSize();
    miniMapInst.setView([lat, lon], 12, { animate: true });
    miniMapLayer.clearLayers();
    window.L.circle([lat, lon], {
      radius: 2600, color: "#0d9488", fillColor: "#14b8a6", fillOpacity: 0.14, weight: 1.5
    }).addTo(miniMapLayer);
    const pin = window.L.circleMarker([lat, lon], {
      radius: 9, color: "#ffffff", fillColor: "#0d9488", fillOpacity: 0.96, weight: 2.5
    }).addTo(miniMapLayer);
    pin.bindPopup(`<strong>${who.replace(/</g, "&lt;")}</strong><br>${cityLine.replace(/</g, "&lt;")}`).openPopup();
  }, 60);
}

function renderStatesLeaderboard() {
  const wrap = $("#states-leaderboard");
  if (!wrap) return;
  const counts = {};
  const samples = {};
  state.visitors.map(normVisitor).filter((v) => !v.isBot).forEach((v) => {
    const label = [v.city, v.stateName].filter((x) => x && x !== "Unknown").join(", ")
      || [v.stateName, v.country].filter((x) => x && x !== "Unknown").join(", ")
      || "Unknown";
    counts[label] = (counts[label] || 0) + v.visits;
    if (!samples[label]) samples[label] = v;
  });
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 8);
  wrap.textContent = "";
  if (!sorted.length) {
    wrap.appendChild(el("div", { class: "empty-state", text: "Open lokeshloki.in in another tab to see your real city & state appear here." }));
    return;
  }
  const max = sorted[0][1] || 1;
  sorted.forEach(([region, cnt]) => {
    const sampleVis = samples[region];
    const rowBtn = el("button", {
      class: "loc-pin-btn",
      type: "button",
      title: `View ${region} on interactive map`,
      onClick: () => sampleVis && openVisitorLocationMap(sampleVis)
    }, [makePinIconSvg(), el("span", { text: region })]);
    wrap.appendChild(el("div", { class: "state-bar__row" }, [
      el("div", { class: "state-bar__meta" }, [rowBtn, el("span", { text: `${cnt} visit${cnt === 1 ? "" : "s"}` })]),
      el("div", { class: "state-bar__track" }, [el("div", { class: "state-bar__fill", style: { width: Math.max(8, Math.round((cnt / max) * 100)) + "%" } })])
    ]));
  });
}

/* ---------- 9. Visitors (Desktop Table + Mobile Stacked Cards + Bot Cleanup) ---------- */
function renderVisitors() {
  const tbody = $("#visitors-tbody");
  const mobileWrap = $("#visitors-mobile-list");
  if (!tbody || !mobileWrap) return;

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
  mobileWrap.textContent = "";

  if (!filtered.length) {
    tbody.appendChild(el("tr", null, [el("td", { colspan: "7", class: "empty-state", text: "No visitors yet." })]));
    mobileWrap.appendChild(el("div", { class: "panel" }, [el("div", { class: "empty-state", text: "No visitors yet." })]));
    return;
  }

  filtered.forEach((v) => {
    const displayName = v.realName || v.handle || ("Visitor #" + String(v.id || "").slice(-4).toUpperCase());
    const cityLine = [v.city, v.stateName].filter((x) => x && x !== "Unknown").join(", ") || "Unknown";
    const statusPill = v.isBot
      ? el("span", { class: "pill pill--gold", text: "Bot / Crawler" })
      : el("span", { class: v.online ? "pill pill--live" : "pill", text: v.online ? "Online" : "Offline" });

    const delVisitor = async () => {
      await deleteDoc(doc(db, "analytics_v2", "visitors", "list", v.id));
      toast("Visitor entry removed");
    };

    // Desktop Row
    tbody.appendChild(el("tr", null, [
      el("td", null, [
        el("div", { style: { display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" } }, [
          statusPill.cloneNode(true),
          el("strong", { text: displayName })
        ]),
        v.realEmail ? el("div", { style: { fontSize: "12px", color: "var(--accent)", marginTop: "3px" }, text: v.realEmail }) : null,
        el("div", { style: { fontSize: "11.5px", color: "var(--ink-faint)", marginTop: "2px" }, text: `${v.visits} visit${v.visits === 1 ? "" : "s"} · ${v.referrer || "Direct"}` })
      ]),
      el("td", null, [
        el("span", { class: "pill pill--live", text: v.currentPage }),
        el("div", { style: { fontSize: "11.5px", color: "var(--ink-muted)", marginTop: "4px" }, text: v.pages.slice(0, 5).join(" → ") })
      ]),
      el("td", null, [
        el("button", {
          class: "loc-pin-btn",
          type: "button",
          title: "Click to open interactive mini-map",
          onClick: () => openVisitorLocationMap(v)
        }, [makePinIconSvg(), el("span", { text: cityLine })]),
        el("div", { style: { fontSize: "12px", color: "var(--ink-muted)" }, text: [v.country, v.timezone].filter((x) => x && x !== "Unknown").join(" · ") })
      ]),
      el("td", null, [
        el("code", { style: { fontFamily: "var(--mono)", fontSize: "12px" }, text: v.ip || "Unknown" }),
        el("div", { style: { fontSize: "11.5px", color: "var(--ink-faint)", marginTop: "2px" }, text: v.isp || "—" })
      ]),
      el("td", null, [
        el("strong", { text: v.deviceModel || v.deviceType }),
        el("div", { style: { fontSize: "12px", color: "var(--ink-muted)" }, text: `${v.deviceType} · ${v.os || "—"} · ${v.browser || "—"}` })
      ]),
      el("td", null, [
        el("strong", { text: fmtRel(v.lastMs) }),
        el("div", { style: { fontSize: "11.5px", color: "var(--accent)" }, text: "Dwell: " + fmtDur(v.dwell) }),
        el("div", { style: { fontSize: "11px", color: "var(--ink-faint)" }, text: fmtDate(v.lastMs) })
      ]),
      el("td", null, [
        el("button", { class: "btn btn--sm btn--ghost", type: "button", text: "×", title: "Remove entry", onClick: delVisitor })
      ])
    ]));

    // Mobile Stacked Card
    mobileWrap.appendChild(el("article", { class: "visitor-mcard" }, [
      el("div", { class: "visitor-mcard__top" }, [
        el("div", { style: { display: "flex", alignItems: "center", gap: "7px", flexWrap: "wrap" } }, [
          statusPill,
          el("strong", { text: displayName })
        ]),
        el("button", { class: "btn btn--sm btn--ghost", type: "button", text: "Remove", onClick: delVisitor })
      ]),
      el("div", { class: "visitor-mcard__grid" }, [
        el("div", { class: "visitor-mcard__cell" }, [el("span", { text: "Page" }), el("strong", { text: v.currentPage })]),
        el("div", { class: "visitor-mcard__cell" }, [
          el("span", { text: "City / State (Tap for Map)" }),
          el("button", {
            class: "loc-pin-btn",
            type: "button",
            style: { margin: "2px 0 0 -6px", fontSize: "12.5px" },
            onClick: () => openVisitorLocationMap(v)
          }, [makePinIconSvg(), el("span", { text: `${cityLine}${v.country && v.country !== "Unknown" ? ", " + v.country : ""}` })])
        ]),
        el("div", { class: "visitor-mcard__cell" }, [el("span", { text: "IP Address" }), el("strong", { text: v.ip || "Unknown" })]),
        el("div", { class: "visitor-mcard__cell" }, [el("span", { text: "Device" }), el("strong", { text: `${v.deviceModel || v.deviceType} · ${v.os || ""}` })]),
        el("div", { class: "visitor-mcard__cell" }, [el("span", { text: "Network ISP" }), el("strong", { text: v.isp || "—" })]),
        el("div", { class: "visitor-mcard__cell" }, [el("span", { text: "Active / Dwell" }), el("strong", { text: `${fmtRel(v.lastMs)} · ${fmtDur(v.dwell)}` })])
      ])
    ]));
  });
}

/* ---------- 10. Full Power Inbox (Select All, Mark All Read, Delete Selected, Delete All) ---------- */
function getFilteredMessages() {
  const q = state.msgSearch.trim().toLowerCase();
  return state.messages.filter((m) => {
    if (state.msgFilter === "unread" && m.read === true) return false;
    if (state.msgFilter === "read" && m.read !== true) return false;
    if (q) {
      const hay = [m.name, m.email, m.message].join(" ").toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function syncInboxBulkBar(visibleList) {
  const selCount = state.selectedMsgIds.size;
  $("#msg-selected-info").textContent = `${selCount} selected`;
  const delSelBtn = $("#msg-delete-selected");
  delSelBtn.disabled = selCount === 0;
  delSelBtn.textContent = selCount ? `Delete Selected (${selCount})` : "Delete Selected";

  const allChecked = visibleList.length > 0 && visibleList.every((m) => state.selectedMsgIds.has(m.id));
  $("#msg-select-all").checked = allChecked;
  $("#msg-delete-all").disabled = state.messages.length === 0;
  $("#msg-mark-all-read").disabled = state.messages.filter((m) => m.read !== true).length === 0;
}

function renderMessages() {
  const wrap = $("#messages-list");
  if (!wrap) return;
  const list = getFilteredMessages();
  syncInboxBulkBar(list);

  wrap.textContent = "";
  if (!list.length) {
    wrap.appendChild(el("div", { class: "panel" }, [
      el("div", { class: "empty-state", text: state.msgFilter === "unread" ? "No unread messages." : "No messages found." })
    ]));
    return;
  }

  list.forEach((m) => {
    const unread = m.read !== true;
    const checked = state.selectedMsgIds.has(m.id);
    const cb = el("input", { class: "msg-check", type: "checkbox", "aria-label": `Select message from ${m.name || "sender"}` });
    cb.checked = checked;
    cb.addEventListener("change", () => {
      if (cb.checked) state.selectedMsgIds.add(m.id);
      else state.selectedMsgIds.delete(m.id);
      renderMessages();
    });

    wrap.appendChild(el("article", { class: "msg-card" + (unread ? " is-unread" : "") + (checked ? " is-selected" : "") }, [
      el("div", { class: "msg-card__top" }, [
        el("div", { class: "msg-card__sender" }, [
          cb,
          el("span", { class: "msg-avatar", text: (String(m.name || "?").trim().charAt(0) || "?").toUpperCase() }),
          el("div", { style: { minWidth: 0 } }, [
            el("strong", { text: m.name || "Unknown" }),
            el("div", { style: { fontSize: "12px", color: "var(--ink-muted)", wordBreak: "break-word" }, text: `${m.email || "No email"} · ${fmtDate(m._tsMs)}` })
          ])
        ]),
        el("div", { class: "entity-row__actions" }, [
          el("span", { class: unread ? "pill pill--live" : "pill", text: unread ? "Unread" : "Read" }),
          m.email ? el("button", {
            class: "btn btn--sm", type: "button", text: "Copy Email",
            onClick: async () => { try { await navigator.clipboard.writeText(m.email); toast("Copied " + m.email); } catch (e) {} }
          }) : null,
          m.email ? el("a", {
            class: "btn btn--sm btn--primary",
            href: `mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent("Re: Your message on lokeshloki.in")}`
          }, ["Reply"]) : null,
          el("button", {
            class: "btn btn--sm", type: "button", text: unread ? "Mark Read" : "Mark Unread",
            onClick: async () => { await updateDoc(doc(db, "messages", m.id), { read: unread }); toast(unread ? "Marked as read" : "Marked unread"); }
          }),
          el("button", {
            class: "btn btn--sm btn--danger", type: "button", text: "Delete",
            onClick: async () => { if (!confirm(`Delete message from ${m.name || "sender"}?`)) return; await deleteDoc(doc(db, "messages", m.id)); toast("Message deleted"); }
          })
        ])
      ]),
      el("p", { class: "msg-card__body", text: m.message || "" })
    ]));
  });
}

/* ---------- 11. Modals (Photo Roles, Brand/Footer LOKESH M, Hero, About, Contact, CRUD) ---------- */
function editPhotoRolesModal() {
  const h = state.site.hero;
  let draft = clone(h.roles || DEFAULT_SITE.hero.roles);
  openModal("Edit Roles Below Photo & Hero", (body) => {
    const listWrap = el("div", { style: { display: "grid", gap: "10px" } });
    function drawRows() {
      listWrap.textContent = "";
      draft.forEach((r, idx) => {
        listWrap.appendChild(el("div", {
          style: { padding: "12px", borderRadius: "12px", background: "var(--bg-subtle)", border: "1px solid var(--border)", display: "grid", gap: "8px" }
        }, [
          el("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center" } }, [
            el("strong", { style: { fontSize: "12px", color: "var(--accent)" }, text: `Role #${idx + 1}` }),
            draft.length > 1 ? el("button", { class: "btn btn--sm btn--danger", type: "button", text: "Remove", onClick: () => { draft.splice(idx, 1); drawRows(); } }) : null
          ]),
          el("div", { class: "f-group" }, [
            el("label", { text: "Hero Top Rotating Text" }),
            el("input", { class: "f-input", value: r.label || "", onInput: (e) => { draft[idx].label = e.target.value; } })
          ]),
          el("div", { class: "form-grid-2" }, [
            el("div", { class: "f-group" }, [
              el("label", { text: "Below Photo — Word 1" }),
              el("input", { class: "f-input", value: r.main || "", onInput: (e) => { draft[idx].main = e.target.value; } })
            ]),
            el("div", { class: "f-group" }, [
              el("label", { text: "Below Photo — Word 2 (Emerald)" }),
              el("input", { class: "f-input", value: r.accent || "", onInput: (e) => { draft[idx].accent = e.target.value; } })
            ])
          ])
        ]));
      });
    }
    drawRows();
    body.appendChild(listWrap);
    body.appendChild(el("button", {
      class: "btn btn--sm", type: "button", text: "+ Add Role",
      onClick: () => { draft.push({ label: "Full Stack Developer", main: "FULL STACK", accent: "DEVELOPER" }); drawRows(); }
    }));
  }, async () => {
    const cleanRoles = draft.filter((r) => (r.label || r.main || r.accent).trim()).map((r) => ({
      label: (r.label || `${r.main} ${r.accent}`).trim(),
      main: (r.main || "DEVELOPER").trim().toUpperCase(),
      accent: (r.accent || "").trim().toUpperCase()
    }));
    await saveSiteDoc("hero", { ...state.site.hero, roles: cleanRoles }, "Photo roles updated live!");
  });
}

function editBrandModal() {
  const b = state.site.brand;
  openModal("Edit Brand & Footer Name", (body) => {
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldInput("firstName", "First Name (e.g. Lokesh)", b.firstName, { required: true }),
      fieldInput("lastName", "Initial / Last Name (e.g. M)", b.lastName)
    ]));
    body.appendChild(fieldCheck("syncHeroName", "Also update Hero Display Name", true));
    body.appendChild(fieldInput("tagline", "Navbar Tagline", b.tagline));
    body.appendChild(fieldInput("footerWordmark", "Footer Large Wordmark (e.g. LOKESH M)", b.footerWordmark || `${b.firstName || "LOKESH"} ${b.lastName || "M"}`));
    body.appendChild(fieldTextarea("footerBio", "Footer Bio", b.footerBio, { rows: 2 }));
    body.appendChild(fieldInput("copyright", "Copyright Line", b.copyright));
  }, async (fd, form) => {
    const next = {
      ...state.site.brand,
      firstName: fd.get("firstName").trim(),
      lastName: fd.get("lastName").trim(),
      tagline: fd.get("tagline").trim(),
      footerWordmark: fd.get("footerWordmark").trim(),
      footerBio: fd.get("footerBio").trim(),
      copyright: fd.get("copyright").trim()
    };
    await saveSiteDoc("brand", next, "Brand & Footer updated live!");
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
    body.appendChild(fieldTextarea("lede", "Hero Bio", h.lede, { rows: 4 }));
    body.appendChild(fieldTextarea("metrics", "4 Metrics (1 per line: 65+ | Projects Built | Subtitle)", metricsText, { rows: 4 }));
    body.appendChild(fieldInput("resumeUrl", "Resume PDF URL", h.resumeUrl || "RESUME.pdf"));
    body.appendChild(fieldCloudinaryImage("photoUrl", "Custom Hero Portrait Override (blank keeps default)", h.photoUrl || "", "portfolio/portraits"));
  }, async (fd) => {
    const metrics = fd.get("metrics").split("\n").map((l) => l.trim()).filter(Boolean).map((line) => {
      const [numRaw, label, sub] = line.split("|").map((s) => s.trim());
      const m = /^(\d+)(.*)$/.exec(numRaw || "0");
      return { value: m ? parseInt(m[1], 10) : 0, suffix: m ? m[2] : "", label: label || "", sub: sub || "" };
    });
    await saveSiteDoc("hero", {
      ...state.site.hero, firstName: fd.get("firstName").trim(), lastName: fd.get("lastName").trim(),
      roleTail: fd.get("roleTail").trim(), lede: fd.get("lede").trim(),
      metrics: metrics.length ? metrics : h.metrics,
      resumeUrl: fd.get("resumeUrl").trim() || "RESUME.pdf", photoUrl: fd.get("photoUrl").trim()
    }, "Hero updated live!");
  });
}

function editAboutModal() {
  const a = state.site.about;
  openModal("Edit About Section", (body) => {
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldInput("titleMain", "Title Main", a.titleMain),
      fieldInput("titleAccent", "Title Accent", a.titleAccent)
    ]));
    body.appendChild(fieldTextarea("lede", "Sub-Headline", a.lede, { rows: 2 }));
    body.appendChild(fieldTextarea("quote", "Pull Quote", a.quote, { rows: 2 }));
    body.appendChild(fieldTextarea("paragraphs", "Bio Paragraphs (blank line between)", (a.paragraphs || []).join("\n\n"), { rows: 6 }));
    body.appendChild(fieldCloudinaryImage("photoUrl", "Custom About Photo Override (blank keeps default)", a.photoUrl || "", "portfolio/portraits"));
  }, async (fd) => {
    await saveSiteDoc("about", {
      kicker: a.kicker || "About", titleMain: fd.get("titleMain").trim(), titleAccent: fd.get("titleAccent").trim(),
      lede: fd.get("lede").trim(), quote: fd.get("quote").trim(),
      paragraphs: fd.get("paragraphs").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean),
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
    body.appendChild(fieldTextarea("lede", "Contact Intro", c.lede, { rows: 3 }));
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldInput("email", "Email", c.email, { type: "email", required: true }),
      fieldInput("phoneDisplay", "Phone / WhatsApp", c.phoneDisplay, { required: true })
    ]));
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldInput("location", "Location", c.location),
      fieldInput("linkedinLabel", "LinkedIn Label", c.linkedinLabel)
    ]));
    body.appendChild(fieldInput("github", "GitHub URL", c.github));
    body.appendChild(fieldInput("linkedin", "LinkedIn URL", c.linkedin));
    body.appendChild(fieldInput("instagram", "Instagram URL", c.instagram));
    body.appendChild(fieldInput("formspreeUrl", "Formspree URL", c.formspreeUrl || "https://formspree.io/f/xnjaveww"));
  }, async (fd) => {
    const disp = fd.get("phoneDisplay").trim();
    await saveSiteDoc("contact", {
      titleMain: fd.get("titleMain").trim(), titleAccent: fd.get("titleAccent").trim(), lede: fd.get("lede").trim(),
      email: fd.get("email").trim(), phoneDisplay: disp, phoneRaw: disp.replace(/[^\d]/g, ""),
      location: fd.get("location").trim(), github: fd.get("github").trim(), linkedin: fd.get("linkedin").trim(),
      linkedinLabel: fd.get("linkedinLabel").trim(), instagram: fd.get("instagram").trim(),
      formspreeUrl: fd.get("formspreeUrl").trim()
    }, "Contact & socials updated live!");
  });
}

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
          el("span", { class: item.kind === "education" ? "pill" : "pill pill--live", text: item.kind === "education" ? "Education" : "Experience" }),
          el("span", { class: "pill", text: item.period || item.year }),
          item.tag ? el("span", { class: "pill pill--gold", text: item.tag }) : null
        ]),
        el("h3", { text: item.role }),
        el("div", { style: { fontSize: "13px", fontWeight: "600", color: "var(--accent)" }, text: item.org }),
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
      fieldInput("year", "Year", d.year, { required: true })
    ]));
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldInput("period", "Date Period", d.period, { required: true }),
      fieldInput("tag", "Tag", d.tag)
    ]));
    body.appendChild(fieldInput("role", "Role / Degree Title", d.role, { required: true }));
    body.appendChild(fieldInput("org", "Organization / College", d.org, { required: true }));
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldInput("shortTitle", "Short Index Title", d.shortTitle),
      fieldInput("sub", "Subtitle", d.sub)
    ]));
    body.appendChild(el("div", { class: "form-grid-2" }, [
      fieldSelect("icon", "Icon", d.icon || "briefcase", [["brain", "AI / Brain"], ["code", "Code"], ["briefcase", "Briefcase"], ["graduation-cap", "Graduation"], ["award", "Award"]]),
      fieldSelect("tagTone", "Tag Style", d.tagTone || "accent", [["accent", "Accent"], ["default", "Neutral"], ["gold", "Gold"]])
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
  const d = item || { title: "", category: "web", subtitle: "", tint: "#0d9488", description: "", features: [], tags: [], imageUrl: "", liveUrl: "", githubUrl: "" };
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
      tint: d.tint || "#0d9488", description: fd.get("description").trim(),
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
      : el("span", { style: { fontSize: "11.5px", fontWeight: "800", color: "var(--accent)" }, text: (s.name || "?").slice(0, 2).toUpperCase() });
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
          el("span", { class: c.kickerTone === "gold" ? "pill pill--gold" : "pill pill--live", text: c.kicker || c.category }),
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

/* ---------- 12. Visual Live Website Editor Controls ---------- */
function initVisualEditorControls() {
  const frame = $("#live-editor-frame");
  const shell = $("#live-editor-shell");

  $("#quick-edit-roles-btn").addEventListener("click", editPhotoRolesModal);
  $("#quick-edit-brand-btn").addEventListener("click", editBrandModal);
  $("#quick-edit-hero-btn").addEventListener("click", editHeroModal);
  $("#quick-edit-about-btn").addEventListener("click", editAboutModal);
  $("#quick-edit-contact-btn").addEventListener("click", editContactModal);

  $("#editor-fullscreen-btn").addEventListener("click", () => {
    const on = shell.classList.toggle("is-fullscreen");
    $("#editor-fullscreen-btn").textContent = on ? "Exit Full" : "Expand";
  });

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

  window.addEventListener("message", async (e) => {
    if (e.origin !== location.origin || !e.data) return;
    const msg = e.data;

    if (msg.type === "portfolio-live-inline-save" && msg.doc && msg.field) {
      const currentDoc = clone(state.site[msg.doc] || DEFAULT_SITE[msg.doc] || {});
      currentDoc[msg.field] = msg.value;
      try {
        await saveSiteDoc(msg.doc, currentDoc, "Saved live on website!");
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

/* ---------- 13. Fresh Firebase Maintenance, Bulk Inbox & Visitor Bot Removal ---------- */
function logDb(line, clear = false) {
  const box = $("#db-log");
  if (!box) return;
  box.textContent = clear ? line : (box.textContent + "\n" + line);
  box.scrollTop = box.scrollHeight;
}

async function scanCollections() {
  if (!db) return;
  logDb("Scanning Firestore…", true);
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
    try { const snap = await getDocs(ref); logDb(`• ${label}: ${snap.size} doc(s)`); }
    catch (e) { logDb(`• ${label}: skipped`); }
  }
}

async function wipeLegacyOnly() {
  const paths = [
    collection(db, "analytics", "visitors", "list"),
    collection(db, "analytics"), collection(db, "cms"), collection(db, "reviews"),
    collection(db, "skills"), collection(db, "projects"), collection(db, "certificates")
  ];
  let total = 0;
  for (const colRef of paths) {
    try {
      const snap = await getDocs(colRef);
      for (const d of snap.docs) { await deleteDoc(d.ref); total++; }
      if (snap.size) logDb(`✓ Deleted ${snap.size} old doc(s) from ${colRef.path}`);
    } catch (e) {}
  }
  return total;
}

async function seedFreshSiteV2() {
  for (const key of Object.keys(DEFAULT_SITE)) {
    await setDoc(doc(db, "site_v2", key), { ...clone(DEFAULT_SITE[key]), updatedAt: serverTimestamp() });
    logDb(`✓ Seeded site_v2/${key}`);
  }
}

async function wipeOldAndSetupFresh() {
  if (!confirm("Delete ALL old legacy Firebase collections and set up a spotless fresh site_v2 database?")) return;
  logDb("=== Starting Fresh Firebase Setup ===", true);
  const removed = await wipeLegacyOnly();
  await seedFreshSiteV2();
  logDb(`=== Done! Cleaned ${removed} old doc(s) & seeded fresh site_v2. ===`);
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
    try { const snap = await getDocs(c); for (const d of snap.docs) { await deleteDoc(d.ref); cnt++; } } catch (e) {}
  }
  try { await deleteDoc(doc(db, "analytics_v2", "summary")); cnt++; } catch (e) {}
  try { await deleteDoc(doc(db, "analytics_v2", "pages")); cnt++; } catch (e) {}
  logDb(`✓ Reset analytics_v2 (${cnt} cleared).`);
  toast("Visitors reset to zero!");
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
    if (!confirm("Delete old legacy collections?")) return;
    logDb("Deleting legacy collections…", true);
    const n = await wipeLegacyOnly();
    toast(`Deleted ${n} old document(s)`);
  });
  $("#reset-analytics-btn").addEventListener("click", resetAnalyticsV2);
  $("#copy-rules-btn").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(FIRESTORE_RULES_SNIPPET); toast("Rules copied!"); }
    catch (e) { toast("Copy from code block below", true); }
  });

  // Remove automated bot/crawler entries (e.g. San Jose AWS 800x600)
  $("#clean-bots-btn").addEventListener("click", async () => {
    const bots = state.visitors.map(normVisitor).filter((v) => v.isBot);
    if (!bots.length) { toast("No bot entries detected!"); return; }
    for (const b of bots) {
      await deleteDoc(doc(db, "analytics_v2", "visitors", "list", b.id));
    }
    toast(`Removed ${bots.length} automated bot entr${bots.length === 1 ? "y" : "ies"}!`);
  });

  // Bulk Inbox Controls: Select All, Mark All Read, Delete Selected, Delete All, Search
  $("#msg-search").addEventListener("input", (e) => { state.msgSearch = e.target.value; renderMessages(); });
  $$("#msg-filter-tabs .seg-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      $$("#msg-filter-tabs .seg-tab").forEach((t) => t.classList.remove("is-active"));
      tab.classList.add("is-active");
      state.msgFilter = tab.dataset.mfilter;
      renderMessages();
    });
  });

  $("#msg-select-all").addEventListener("change", (e) => {
    const visible = getFilteredMessages();
    if (e.target.checked) visible.forEach((m) => state.selectedMsgIds.add(m.id));
    else visible.forEach((m) => state.selectedMsgIds.delete(m.id));
    renderMessages();
  });

  $("#msg-mark-all-read").addEventListener("click", async () => {
    const unread = state.messages.filter((m) => m.read !== true);
    if (!unread.length) return;
    for (const m of unread) {
      await updateDoc(doc(db, "messages", m.id), { read: true });
    }
    toast(`Marked ${unread.length} message${unread.length === 1 ? "" : "s"} as read`);
  });

  $("#msg-delete-selected").addEventListener("click", async () => {
    const ids = Array.from(state.selectedMsgIds);
    if (!ids.length) return;
    if (!confirm(`Delete ${ids.length} selected message${ids.length === 1 ? "" : "s"} permanently?`)) return;
    for (const id of ids) {
      await deleteDoc(doc(db, "messages", id));
      state.selectedMsgIds.delete(id);
    }
    toast(`Deleted ${ids.length} message${ids.length === 1 ? "" : "s"}`);
  });

  $("#msg-delete-all").addEventListener("click", async () => {
    if (!state.messages.length) return;
    if (!confirm(`Permanently delete ALL ${state.messages.length} messages in your Inbox?`)) return;
    const all = state.messages.map((m) => m.id);
    for (const id of all) {
      await deleteDoc(doc(db, "messages", id));
    }
    state.selectedMsgIds.clear();
    toast(`Deleted all ${all.length} messages`);
  });

  $("#add-exp-btn").addEventListener("click", () => openExpModal(null, -1));
  $("#add-proj-btn").addEventListener("click", () => openProjModal(null, -1));
  $("#add-skill-btn").addEventListener("click", () => openSkillModal(null, -1));
  $("#add-cert-btn").addEventListener("click", () => openCertModal(null, -1));
  $("#add-ach-btn").addEventListener("click", () => openAchModal(null, -1));

  $("#visitor-search").addEventListener("input", (e) => { state.visitorSearch = e.target.value; renderVisitors(); });
  $$("#visitor-filter-tabs .seg-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      $$("#visitor-filter-tabs .seg-tab").forEach((t) => t.classList.remove("is-active"));
      tab.classList.add("is-active");
      state.visitorFilter = tab.dataset.vfilter;
      renderVisitors();
    });
  });

  // Visitor Mini-Map Popup controls (zoom in/out presets + close)
  const vmapBackdrop = $("#vmap-backdrop");
  const closeVmap = () => { if (vmapBackdrop) vmapBackdrop.hidden = true; };
  $("#vmap-close").addEventListener("click", closeVmap);
  vmapBackdrop.addEventListener("click", (e) => { if (e.target === vmapBackdrop) closeVmap(); });
  $$("#vmap-zoom-tabs .seg-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      $$("#vmap-zoom-tabs .seg-tab").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      const z = parseInt(btn.dataset.vzoom, 10) || 11;
      if (miniMapInst) miniMapInst.setView(miniMapCoords, z, { animate: true });
    });
  });
}

/* ---------- 14. Strict Firebase Auth Gate ---------- */
function initAuth() {
  const loginForm = $("#login-form");
  const emailInp = $("#login-email");
  const passInp = $("#login-pass");
  const errBox = $("#login-error");
  const submitBtn = $("#login-submit");
  const btnText = $("#login-btn-text");
  const vault = $("#auth-vault");

  $("#pw-toggle").addEventListener("click", () => { passInp.type = passInp.type === "password" ? "text" : "password"; });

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
      showAuthError(code === "auth/invalid-credential" || code === "auth/wrong-password" ? "Invalid email or password." : (err && err.message) || "Sign in failed.");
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
initThemeToggle();
initAuthCanvas();
initNav();
initModalEvents();
initVisualEditorControls();
initSettingsAndActions();
initAuth();

setInterval(() => {
  if (state.user) {
    renderOverviewKPIs();
    if (state.currentView === "visitors") renderVisitors();
  }
}, 15000);
