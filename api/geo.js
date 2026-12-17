// Vercel Serverless Function: /api/geo
// Cloudflare-aware real visitor IP + City + Indian State + Country + ISP + Lat/Lon resolver.
// Correctly extracts `cf-connecting-ip` when proxied through Cloudflare so visitors in
// India (Vellore / Tiruchirappalli / Chennai etc.) never show Cloudflare's Amsterdam/Singapore IP!

const IN_STATES = {
  AN: "Andaman & Nicobar Islands", AP: "Andhra Pradesh", AR: "Arunachal Pradesh",
  AS: "Assam", BR: "Bihar", CH: "Chandigarh", CT: "Chhattisgarh", CG: "Chhattisgarh",
  DN: "Dadra & Nagar Haveli", DD: "Daman & Diu", DH: "Dadra & Nagar Haveli and Daman & Diu",
  DL: "Delhi", GA: "Goa", GJ: "Gujarat", HR: "Haryana", HP: "Himachal Pradesh",
  JK: "Jammu & Kashmir", JH: "Jharkhand", KA: "Karnataka", KL: "Kerala",
  LA: "Ladakh", LD: "Lakshadweep", MP: "Madhya Pradesh", MH: "Maharashtra",
  MN: "Manipur", ML: "Meghalaya", MZ: "Mizoram", NL: "Nagaland",
  OR: "Odisha", OD: "Odisha", PY: "Puducherry", PB: "Punjab",
  RJ: "Rajasthan", SK: "Sikkim", TN: "Tamil Nadu", TG: "Telangana", TS: "Telangana",
  TR: "Tripura", UP: "Uttar Pradesh", UT: "Uttarakhand", UK: "Uttarakhand", WB: "West Bengal"
};

const COUNTRIES = {
  IN: "India", US: "United States", GB: "United Kingdom", CA: "Canada",
  AU: "Australia", DE: "Germany", FR: "France", SG: "Singapore",
  AE: "United Arab Emirates", NL: "Netherlands", JP: "Japan", IE: "Ireland",
  MY: "Malaysia", SE: "Sweden", CH: "Switzerland", NZ: "New Zealand"
};

function decodeHeader(val) {
  if (!val) return "";
  try { return decodeURIComponent(String(val)); } catch (e) { return String(val); }
}

async function fetchJsonTimeout(url, ms) {
  const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), ms) : null;
  try {
    const res = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
    if (!res.ok) return null;
    return await res.json();
  } catch (e) {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  const h = req.headers || {};
  const cfIp = String(h["cf-connecting-ip"] || h["true-client-ip"] || "").split(",")[0].trim();
  const fwdIp = String(h["x-forwarded-for"] || h["x-real-ip"] || "").split(",")[0].trim();
  const ip = cfIp || fwdIp || "Unknown";

  const cfCountry = String(h["cf-ipcountry"] || "").toUpperCase();
  const cfCity = decodeHeader(h["cf-ipcity"] || "");
  const cfRegion = decodeHeader(h["cf-region"] || "");
  const cfLat = parseFloat(h["cf-iplatitude"] || "0") || 0;
  const cfLon = parseFloat(h["cf-iplongitude"] || "0") || 0;

  // When behind Cloudflare, Vercel's x-vercel-ip-* headers belong to Cloudflare's edge node, NOT the visitor!
  const behindCloudflare = !!(cfIp || h["cf-ray"]);

  let countryCode = cfCountry || (!behindCloudflare ? String(h["x-vercel-ip-country"] || "").toUpperCase() : "");
  let regionRaw = cfRegion || (!behindCloudflare ? decodeHeader(h["x-vercel-ip-country-region"] || "") : "");
  let city = cfCity || (!behindCloudflare ? decodeHeader(h["x-vercel-ip-city"] || "") : "");
  let lat = cfLat || (!behindCloudflare ? (parseFloat(h["x-vercel-ip-latitude"] || "0") || 0) : 0);
  let lon = cfLon || (!behindCloudflare ? (parseFloat(h["x-vercel-ip-longitude"] || "0") || 0) : 0);
  let timezone = !behindCloudflare ? decodeHeader(h["x-vercel-ip-timezone"] || "") : "";
  let isp = "";
  let source = behindCloudflare ? "cloudflare-ip" : "vercel-edge";

  // Server-side IP lookup on the REAL visitor IP (never blocked by browser ad-blockers!)
  if (ip && ip !== "Unknown" && !/^(127\.|10\.|192\.168\.|::1)/.test(ip)) {
    const p1 = await fetchJsonTimeout(`https://ipwho.is/${encodeURIComponent(ip)}`, 2200);
    if (p1 && p1.success !== false && p1.ip) {
      city = p1.city || city;
      regionRaw = p1.region || regionRaw;
      countryCode = String(p1.country_code || countryCode || "").toUpperCase();
      isp = (p1.connection && (p1.connection.isp || p1.connection.org)) || isp;
      lat = Number(p1.latitude) || lat;
      lon = Number(p1.longitude) || lon;
      timezone = (p1.timezone && p1.timezone.id) || timezone;
      source = "ipwhois-server";
    } else if (!city) {
      const p2 = await fetchJsonTimeout(`https://get.geojs.io/v1/ip/geo/${encodeURIComponent(ip)}.json`, 2200);
      if (p2 && p2.ip) {
        city = p2.city || city;
        regionRaw = p2.region || regionRaw;
        countryCode = String(p2.country_code || countryCode || "").toUpperCase();
        isp = p2.organization_name || isp;
        lat = Number(p2.latitude) || lat;
        lon = Number(p2.longitude) || lon;
        timezone = p2.timezone || timezone;
        source = "geojs-server";
      }
    }
  }

  const regionUpper = regionRaw.toUpperCase();
  const state = countryCode === "IN"
    ? (IN_STATES[regionUpper] || regionRaw)
    : regionRaw;

  let country = COUNTRIES[countryCode] || countryCode || "Unknown";
  if (countryCode && !COUNTRIES[countryCode] && typeof Intl !== "undefined" && Intl.DisplayNames) {
    try {
      const dn = new Intl.DisplayNames(["en"], { type: "region" });
      country = dn.of(countryCode) || countryCode;
    } catch (e) {}
  }

  return res.status(200).json({
    ok: !!(ip && ip !== "Unknown"),
    ip,
    city: city || "Unknown",
    state: state || "",
    country,
    countryCode,
    lat,
    lon,
    timezone,
    isp,
    source
  });
};
