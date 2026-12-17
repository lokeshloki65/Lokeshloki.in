// Real-time Visitor Intelligence & Analytics → Firestore (analytics_v2)
// Bot-filtered, same-origin /api/geo + multi-provider ISP/city enrichment,
// unified schema 1:1 with /admin Command Studio.

import { db } from "./firebase-config.js?v=8";
import {
  doc, setDoc, updateDoc, serverTimestamp, increment, arrayUnion
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

const HEARTBEAT_MS = 12000;
let visitorRef = null;
let disabled = false;
let heartbeat = null;
let started = false;

const SECTION_PATH_MAP = {
  home: "/home",
  about: "/about",
  achievements: "/achievements",
  "timeline-section": "/experience",
  projects: "/work",
  skill: "/skills",
  certifications: "/certifications",
  contact: "/contact"
};

function store(key, value) {
  try {
    if (value === undefined) return localStorage.getItem(key);
    localStorage.setItem(key, value);
  } catch (e) {}
  return null;
}

function uuid() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function dateKeys() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return { day: `${y}-${m}-${d}`, month: `${y}-${m}` };
}

function shortHandle(vid) {
  const clean = String(vid || "").replace(/[^a-zA-Z0-9]/g, "").slice(0, 4).toUpperCase();
  return `Visitor #${clean || "LIVE"}`;
}

function isAutomatedBot() {
  const ua = navigator.userAgent || "";
  if (navigator.webdriver === true) return true;
  if (/HeadlessChrome|PhantomJS|Playwright|Puppeteer|Lighthouse|GTmetrix|Pingdom|Vercel|bot\b|crawler|spider|slurp|facebookexternalhit|WhatsApp|TelegramBot|Discordbot|Slackbot/i.test(ua)) {
    return true;
  }
  const tz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { return ""; } })();
  // Classic headless AWS/Vercel screenshot viewport (800x600 Linux UTC)
  if (/Linux/i.test(ua) && !/Android/i.test(ua) && window.screen.width === 800 && window.screen.height === 600 && (tz === "UTC" || tz === "Etc/UTC" || !tz)) {
    return true;
  }
  return false;
}

async function detectSystem() {
  const ua = navigator.userAgent || "";
  let os = "Unknown OS";
  let device = "Desktop";
  let deviceModel = "";

  if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || (navigator.maxTouchPoints > 1 && /Macintosh/i.test(ua))) {
    device = "Tablet";
  } else if (/Mobile|Android|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua)) {
    device = "Mobile";
  }

  if (/Windows NT 10\.0/i.test(ua)) os = "Windows 10/11";
  else if (/Windows/i.test(ua)) os = "Windows";
  else if (/Android\s([\d.]+)/i.test(ua)) {
    const m = ua.match(/Android\s([\d.]+)/i);
    os = `Android ${m ? m[1] : ""}`.trim();
  } else if (/iPhone|iPad|iPod/i.test(ua)) {
    const m = ua.match(/OS\s([\d_]+)/i);
    os = `iOS ${m ? m[1].replace(/_/g, ".") : ""}`.trim();
  } else if (/Mac OS X/i.test(ua)) os = "macOS";
  else if (/CrOS/i.test(ua)) os = "ChromeOS";
  else if (/Linux/i.test(ua)) os = "Linux";

  try {
    if (navigator.userAgentData && navigator.userAgentData.getHighEntropyValues) {
      const hints = await navigator.userAgentData.getHighEntropyValues([
        "model", "platform", "platformVersion", "mobile"
      ]);
      if (hints.model) deviceModel = hints.model;
      if (hints.mobile === true && device === "Desktop") device = "Mobile";
      if (hints.platform === "Windows" && hints.platformVersion) {
        const major = parseInt(String(hints.platformVersion).split(".")[0], 10);
        if (major >= 13) os = "Windows 11";
        else if (major >= 1) os = "Windows 10";
      }
    }
  } catch (e) {}

  if (!deviceModel) {
    if (/iPhone/i.test(ua)) deviceModel = "Apple iPhone";
    else if (/iPad/i.test(ua)) deviceModel = "Apple iPad";
    else if (/Macintosh/i.test(ua)) deviceModel = "Apple Mac";
    else if (/Android/i.test(ua)) {
      const m = ua.match(/Android[^;]*;\s*([^;)]+?)(?:\s+Build\/|[;)])/i);
      if (m && m[1] && !/^K$/i.test(m[1].trim())) deviceModel = m[1].trim();
      else deviceModel = "Android Mobile";
    } else if (/Windows/i.test(ua)) deviceModel = "Windows PC";
    else if (/Linux/i.test(ua)) deviceModel = "Linux PC";
    else deviceModel = device;
  }

  let browser = "Browser";
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/OPR\/|Opera/i.test(ua)) browser = "Opera";
  else if (/SamsungBrowser/i.test(ua)) browser = "Samsung Internet";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = "Chrome";
  else if (/Safari\//i.test(ua)) browser = "Safari";

  let referrer = "Direct";
  if (document.referrer) {
    try {
      const u = new URL(document.referrer);
      if (u.hostname && u.hostname !== location.hostname) {
        referrer = u.hostname.replace(/^www\./, "");
      }
    } catch (e) {}
  }

  const tz = (() => {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { return ""; }
  })();

  return {
    os,
    device,
    deviceModel,
    browser,
    referrer,
    timezone: tz,
    language: navigator.language || "en",
    screen: `${window.screen.width}x${window.screen.height}`
  };
}

async function fetchJsonTimeout(url, ms) {
  const controller = "AbortController" in window ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), ms) : null;
  try {
    const res = await fetch(url, controller ? { signal: controller.signal, cache: "no-store" } : { cache: "no-store" });
    if (!res.ok) return null;
    return await res.json();
  } catch (e) {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function resolveEdgeGeoFast() {
  if (/^(localhost|127\.0\.0\.1|\[::1\])$/i.test(location.hostname)) {
    return {
      ip: "127.0.0.1 (Local)", city: "Vellore", state: "Tamil Nadu",
      country: "India", countryCode: "IN", isp: "Local Dev", lat: 12.9165, lon: 79.1325
    };
  }
  const edge = await fetchJsonTimeout("/api/geo", 2800);
  if (edge && edge.ip && edge.ip !== "Unknown") {
    return {
      ip: edge.ip,
      city: edge.city || "Unknown",
      state: edge.state || "",
      country: edge.country || "Unknown",
      countryCode: edge.countryCode || "",
      isp: edge.isp || "",
      lat: Number(edge.lat) || 0,
      lon: Number(edge.lon) || 0
    };
  }
  return { ip: "Unknown", city: "Unknown", state: "", country: "Unknown", countryCode: "", isp: "", lat: 0, lon: 0 };
}

async function enrichGeoFromProviders(baseGeo) {
  if (/^(localhost|127\.0\.0\.1|\[::1\])$/i.test(location.hostname)) return null;
  let enriched = null;
  const p1 = await fetchJsonTimeout("https://ipwho.is/", 3200);
  if (p1 && p1.success !== false && p1.ip) {
    enriched = {
      ip: p1.ip || baseGeo.ip || "Unknown",
      city: p1.city || baseGeo.city || "Unknown",
      state: p1.region || baseGeo.state || "",
      country: p1.country || baseGeo.country || "Unknown",
      countryCode: p1.country_code || baseGeo.countryCode || "",
      isp: (p1.connection && p1.connection.isp) || baseGeo.isp || "",
      lat: Number(p1.latitude) || baseGeo.lat || 0,
      lon: Number(p1.longitude) || baseGeo.lon || 0
    };
  } else {
    const p2 = await fetchJsonTimeout("https://get.geojs.io/v1/ip/geo.json", 3200);
    if (p2 && p2.ip) {
      enriched = {
        ip: p2.ip || baseGeo.ip || "Unknown",
        city: p2.city || baseGeo.city || "Unknown",
        state: p2.region || baseGeo.state || "",
        country: p2.country || baseGeo.country || "Unknown",
        countryCode: p2.country_code || baseGeo.countryCode || "",
        isp: p2.organization_name || baseGeo.isp || "",
        lat: Number(p2.latitude) || baseGeo.lat || 0,
        lon: Number(p2.longitude) || baseGeo.lon || 0
      };
    } else if (!baseGeo.ip || baseGeo.ip === "Unknown") {
      const p3 = await fetchJsonTimeout("https://ipapi.co/json/", 3200);
      if (p3 && p3.ip) {
        enriched = {
          ip: p3.ip,
          city: p3.city || "Unknown",
          state: p3.region || "",
          country: p3.country_name || "Unknown",
          countryCode: p3.country_code || "",
          isp: p3.org || "",
          lat: Number(p3.latitude) || 0,
          lon: Number(p3.longitude) || 0
        };
      }
    }
  }
  return enriched;
}

function safeWrite(fn) {
  if (disabled || !db) return Promise.resolve();
  return fn().catch((err) => {
    if (err && (err.code === "permission-denied" || err.code === "unauthenticated")) {
      disabled = true;
      if (heartbeat) clearInterval(heartbeat);
    }
    console.debug("[portfolio] analytics:", err && (err.code || err.message));
  });
}

function trackSections() {
  if (!("IntersectionObserver" in window)) return;
  let current = "home";
  let since = Date.now();
  const seen = { home: true };

  const pagesRef = doc(db, "analytics_v2", "pages");
  safeWrite(() => setDoc(pagesRef, { home_views: increment(1) }, { merge: true }));

  const flush = () => {
    const seconds = Math.round(((Date.now() - since) / 1000) * 10) / 10;
    since = Date.now();
    if (seconds < 1 || disabled || !visitorRef) return;
    const sec = current;
    const path = SECTION_PATH_MAP[sec] || ("/" + sec);
    safeWrite(() => setDoc(visitorRef, {
      [`pageTimes.${sec}`]: increment(seconds),
      dwellSec: increment(seconds),
      currentSection: sec,
      currentPath: path,
      lastActive: serverTimestamp(),
      lastActiveMs: Date.now()
    }, { merge: true }));
    safeWrite(() => setDoc(pagesRef, {
      [`${sec}_sec`]: increment(seconds)
    }, { merge: true }));
  };

  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting && entry.target.id && entry.target.id !== current) {
        flush();
        current = entry.target.id;
        const path = SECTION_PATH_MAP[current] || ("/" + current);
        safeWrite(() => setDoc(visitorRef, {
          currentSection: current,
          currentPath: path,
          pagesVisited: arrayUnion(path),
          lastActive: serverTimestamp(),
          lastActiveMs: Date.now()
        }, { merge: true }));
        if (!seen[current]) {
          seen[current] = true;
          safeWrite(() => setDoc(pagesRef, { [`${current}_views`]: increment(1) }, { merge: true }));
        }
      }
    });
  }, { rootMargin: "-45% 0px -45% 0px" });

  document.querySelectorAll("main section[id]").forEach((s) => io.observe(s));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
  });
  window.addEventListener("pagehide", flush);
}

export async function linkVisitorIdentity(name, email) {
  if (!visitorRef || disabled) return;
  const cleanName = String(name || "").trim().slice(0, 80);
  const cleanEmail = String(email || "").trim().slice(0, 120);
  if (!cleanName && !cleanEmail) return;
  await safeWrite(() => setDoc(visitorRef, {
    visitorName: cleanName,
    visitorEmail: cleanEmail,
    lastActive: serverTimestamp(),
    lastActiveMs: Date.now()
  }, { merge: true }));
}

export async function startTracking() {
  if (started || !db) return;
  if ((location.search || "").includes("admin_edit=1")) return;
  if (isAutomatedBot()) return;
  try { if (window.self !== window.top) return; } catch (e) {}

  started = true;

  let visitorId = store("v2_vid");
  const isNewUnique = !visitorId;
  if (!visitorId) {
    visitorId = uuid();
    store("v2_vid", visitorId);
  }
  visitorRef = doc(db, "analytics_v2", "visitors", "list", visitorId);

  // Fast first write using Cloudflare-aware /api/geo so phone & desktop visits appear INSTANTLY in Admin!
  const sys = await detectSystem();
  const { day, month } = dateKeys();
  const isNewSessionToday = store("v2_last_day") !== day;
  if (isNewSessionToday) store("v2_last_day", day);

  const initialPath = location.pathname && location.pathname !== "/" ? location.pathname : "/home";

  // 1) Immediate presence write (<150ms) so even a quick 2-second phone visit appears LIVE right away!
  const basePayload = {
    visitorId,
    handle: shortHandle(visitorId),
    ip: "Resolving…",
    city: "Locating…",
    state: "",
    country: "",
    countryCode: "",
    locationLabel: "Locating…",
    isp: "",
    lat: 0,
    lon: 0,
    device: sys.device,
    deviceModel: sys.deviceModel,
    os: sys.os,
    browser: sys.browser,
    screen: sys.screen,
    language: sys.language,
    timezone: sys.timezone,
    referrer: sys.referrer,
    currentSection: "home",
    currentPath: initialPath,
    pagesVisited: arrayUnion(initialPath),
    visitCount: increment(1),
    lastDay: day,
    lastMonth: month,
    lastActive: serverTimestamp(),
    lastActiveMs: Date.now(),
    online: true
  };
  if (isNewUnique) basePayload.firstVisit = serverTimestamp();

  await safeWrite(() => setDoc(visitorRef, basePayload, { merge: true }));
  if (disabled) return;

  // 2) Immediately resolve real IP, exact Indian city/state, ISP & coordinates via Cloudflare-aware /api/geo
  const geo = await resolveEdgeGeoFast();
  if (geo && geo.ip && geo.ip !== "Unknown") {
    const locationLabel = [geo.city, geo.state, geo.country]
      .filter((v) => v && v !== "Unknown")
      .join(", ") || "Unknown";
    safeWrite(() => setDoc(visitorRef, {
      ip: geo.ip,
      city: geo.city,
      state: geo.state,
      country: geo.country,
      countryCode: geo.countryCode || "",
      locationLabel,
      isp: geo.isp || "",
      lat: geo.lat || 0,
      lon: geo.lon || 0,
      lastActive: serverTimestamp(),
      lastActiveMs: Date.now(),
      online: true
    }, { merge: true }));
  }

  // 3) Fallback client-side enrichment only if server-side /api/geo missed city/ISP
  if (!geo || !geo.city || geo.city === "Unknown" || !geo.isp) {
    enrichGeoFromProviders(geo || {}).then((rich) => {
      if (!rich || disabled) return;
      if (/Amazon\.com|AWS|DigitalOcean|Hetzner|OVH/i.test(rich.isp || "") && (sys.timezone === "UTC" || sys.timezone === "Etc/UTC")) {
        return;
      }
      const richLabel = [rich.city, rich.state, rich.country].filter((v) => v && v !== "Unknown").join(", ") || "Unknown";
      safeWrite(() => setDoc(visitorRef, {
        ip: rich.ip,
        city: rich.city,
        state: rich.state,
        country: rich.country,
        countryCode: rich.countryCode || (geo && geo.countryCode) || "",
        locationLabel: richLabel,
        isp: rich.isp || (geo && geo.isp) || "",
        lat: rich.lat || (geo && geo.lat) || 0,
        lon: rich.lon || (geo && geo.lon) || 0,
        lastActiveMs: Date.now(),
        online: true
      }, { merge: true }));
    }).catch(() => {});
  }

  const devKey = sys.device.toLowerCase();
  const summaryDevKey = devKey + "Visits";
  const summaryRef = doc(db, "analytics_v2", "summary");
  const dayRef = doc(db, "analytics_v2", "daily", "days", day);
  const monthRef = doc(db, "analytics_v2", "monthly", "months", month);

  safeWrite(() => setDoc(summaryRef, {
    totalVisits: increment(1),
    uniqueVisitors: increment(isNewUnique ? 1 : 0),
    [summaryDevKey]: increment(1),
    updatedAt: serverTimestamp()
  }, { merge: true }));

  safeWrite(() => setDoc(dayRef, {
    date: day,
    visits: increment(1),
    unique: increment(isNewSessionToday ? 1 : 0),
    [devKey]: increment(1),
    updatedAt: serverTimestamp()
  }, { merge: true }));

  safeWrite(() => setDoc(monthRef, {
    month,
    visits: increment(1),
    unique: increment(isNewUnique ? 1 : 0),
    updatedAt: serverTimestamp()
  }, { merge: true }));

  heartbeat = setInterval(() => {
    if (!disabled) {
      safeWrite(() => setDoc(visitorRef, {
        lastActive: serverTimestamp(),
        lastActiveMs: Date.now(),
        currentPath: location.pathname && location.pathname !== "/" ? location.pathname : "/home",
        online: true
      }, { merge: true }));
    }
  }, HEARTBEAT_MS);

  const setOffline = () => {
    safeWrite(() => setDoc(visitorRef, {
      online: false,
      lastActive: serverTimestamp(),
      lastActiveMs: Date.now()
    }, { merge: true }));
  };
  // Only mark offline when the tab/page is actually closed — NOT when simply switching to another browser tab!
  window.addEventListener("pagehide", setOffline);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      safeWrite(() => setDoc(visitorRef, { online: true, lastActive: serverTimestamp(), lastActiveMs: Date.now() }, { merge: true }));
    }
  });

  if (window.__portfolio) {
    window.__portfolio.linkVisitorIdentity = linkVisitorIdentity;
  }

  trackSections();
}
