// Visitor analytics → Firestore (read by admin/index.html "Overview" & "Visitors" tabs).
// Loaded lazily by js/main.js after first interaction or once the page is idle, so it
// never blocks rendering. Every network call is guarded: with an ad-blocker or offline,
// tracking silently stops (no console errors, no retry storms).
//
// Data schema is unchanged from v1 so historical admin data stays compatible:
//   analytics/visitors/list/{visitorId} { visitorId, ip, country, city, device, os, browser,
//       renderer, lat, lon, screen, lastActive, online, firstVisit?, pageTimes.<sectionId> }
//   analytics/stats  { totalVisitors }
//   analytics/pages  { <sectionId>: seconds, <sectionId>_views: count }
import { db } from "./firebase-config.js";
import {
  doc, setDoc, updateDoc, serverTimestamp, increment
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

const HEARTBEAT_MS = 10000;
let visitorRef = null;
let disabled = false;
let heartbeat = null;

function store(key, value) {
  try {
    if (value === undefined) return localStorage.getItem(key);
    localStorage.setItem(key, value);
  } catch (e) { /* storage blocked */ }
  return null;
}

function uuid() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function systemInfo() {
  const ua = navigator.userAgent;
  let os = "Unknown OS";
  let device = "Desktop";
  if (ua.includes("Win")) os = "Windows";
  if (ua.includes("Mac")) os = "MacOS";
  if (ua.includes("Linux")) os = "Linux";
  if (ua.includes("Android")) { os = "Android"; device = "Mobile"; }
  if (ua.includes("like Mac")) { os = "iOS"; device = "Mobile"; }
  if (os === "Windows") {
    if (/Windows NT 10.0/.test(ua)) os = "Windows 10/11";
    else if (/Windows NT 6.3/.test(ua)) os = "Windows 8.1";
    else if (/Windows NT 6.2/.test(ua)) os = "Windows 8";
    else if (/Windows NT 6.1/.test(ua)) os = "Windows 7";
  }
  let browser = "Unknown";
  if (ua.includes("Firefox")) browser = "Firefox";
  else if (ua.includes("SamsungBrowser")) browser = "Samsung Internet";
  else if (ua.includes("Opera") || ua.includes("OPR")) browser = "Opera";
  else if (ua.includes("Edg")) browser = "Edge";
  else if (ua.includes("Chrome")) browser = "Chrome";
  else if (ua.includes("Safari")) browser = "Safari";
  return { os, device, browser };
}

async function ipInfo() {
  if (/^(localhost|127\.0\.0\.1|\[::1\])$/i.test(location.hostname)) return {};
  try {
    const cached = sessionStorage.getItem("portfolio_geo_v1");
    if (cached) return JSON.parse(cached);
  } catch (e) { }
  const controller = "AbortController" in window ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 4000) : null;
  try {
    const res = await fetch("https://ipapi.co/json/", controller ? { signal: controller.signal } : {});
    if (!res.ok) return {};
    const data = await res.json();
    try { sessionStorage.setItem("portfolio_geo_v1", JSON.stringify(data || {})); } catch (e) { }
    return data || {};
  } catch (e) {
    return {};
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Fire-and-forget write; disables tracking on the first permission/network failure. */
function write(promiseFactory) {
  if (disabled || !visitorRef) return Promise.resolve();
  return promiseFactory().catch((err) => {
    disabled = true;
    if (heartbeat) clearInterval(heartbeat);
    console.debug("[portfolio] tracking disabled:", err && (err.code || err.message));
  });
}

function trackSections() {
  if (!("IntersectionObserver" in window)) return;
  let current = "home";
  let since = Date.now();
  const flush = () => {
    const seconds = (Date.now() - since) / 1000;
    since = Date.now();
    if (seconds < 1 || disabled) return;
    const section = current;
    write(() => updateDoc(visitorRef, { [`pageTimes.${section}`]: increment(seconds) }));
    const pagesRef = doc(db, "analytics", "pages");
    updateDoc(pagesRef, { [section]: increment(seconds), [`${section}_views`]: increment(1) })
      .catch((e) => (e && e.code === "not-found"
        ? setDoc(pagesRef, { [section]: seconds, [`${section}_views`]: 1 }).catch(() => { })
        : null));
  };
  // A section is "current" while it crosses the vertical centre of the viewport
  // (works for sections taller than the screen, unlike a 50% threshold).
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting && entry.target.id && entry.target.id !== current) {
        flush();
        current = entry.target.id;
      }
    });
  }, { rootMargin: "-50% 0px -50% 0px" });
  document.querySelectorAll("main section[id]").forEach((s) => io.observe(s));
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(); });
}

let started = false;
export async function startTracking() {
  if (started || !db) return;
  started = true;

  let visitorId = store("visitorId");
  if (!visitorId) { visitorId = uuid(); store("visitorId", visitorId); }
  visitorRef = doc(db, "analytics", "visitors", "list", visitorId);

  const [geo, sys] = [await ipInfo(), systemInfo()];
  const data = {
    visitorId,
    ip: geo.ip || "Unknown",
    country: geo.country_name || "Unknown",
    city: geo.city || "Unknown",
    device: sys.device,
    os: sys.os,
    browser: sys.browser,
    renderer: "Unknown",
    lat: geo.latitude || 0,
    lon: geo.longitude || 0,
    screen: `${window.screen.width}x${window.screen.height}`,
    lastActive: serverTimestamp(),
    online: true
  };
  if (!store("visitedBefore")) {
    data.firstVisit = serverTimestamp();
    store("visitedBefore", "true");
  }

  await write(() => setDoc(visitorRef, data, { merge: true }));
  if (disabled) return;

  const statsRef = doc(db, "analytics", "stats");
  updateDoc(statsRef, { totalVisitors: increment(1) })
    .catch((e) => (e && e.code === "not-found" ? setDoc(statsRef, { totalVisitors: 1 }).catch(() => { }) : null));

  heartbeat = setInterval(() => {
    if (document.visibilityState === "visible") {
      write(() => updateDoc(visitorRef, { lastActive: serverTimestamp(), online: true }));
    }
  }, HEARTBEAT_MS);

  const setOffline = () => write(() => updateDoc(visitorRef, { online: false, lastActive: serverTimestamp() }));
  window.addEventListener("pagehide", setOffline);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") setOffline();
    else write(() => updateDoc(visitorRef, { online: true, lastActive: serverTimestamp() }));
  });

  trackSections();
}
