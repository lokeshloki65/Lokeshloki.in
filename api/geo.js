// Vercel Serverless Function: /api/geo
// Zero-dependency same-origin visitor IP + City + Indian State + Country + Lat/Lon resolver.
// Never blocked by ad-blockers, zero external rate limits, <30ms latency.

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

module.exports = function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  const h = req.headers || {};
  const rawFwd = String(h["x-forwarded-for"] || h["x-real-ip"] || "").split(",")[0].trim();
  const ip = rawFwd || "Unknown";
  const countryCode = String(h["x-vercel-ip-country"] || "").toUpperCase();
  const regionCode = decodeHeader(h["x-vercel-ip-country-region"] || "").toUpperCase();
  const city = decodeHeader(h["x-vercel-ip-city"] || "");
  const lat = parseFloat(h["x-vercel-ip-latitude"] || "0") || 0;
  const lon = parseFloat(h["x-vercel-ip-longitude"] || "0") || 0;
  const timezone = decodeHeader(h["x-vercel-ip-timezone"] || "");

  const state = countryCode === "IN"
    ? (IN_STATES[regionCode] || regionCode)
    : regionCode;

  let country = COUNTRIES[countryCode] || countryCode || "Unknown";
  if (countryCode && !COUNTRIES[countryCode] && typeof Intl !== "undefined" && Intl.DisplayNames) {
    try {
      const dn = new Intl.DisplayNames(["en"], { type: "region" });
      country = dn.of(countryCode) || countryCode;
    } catch (e) {}
  }

  return res.status(200).json({
    ok: !!(ip && ip !== "Unknown" && (city || state || countryCode)),
    ip,
    city: city || "Unknown",
    state: state || "",
    country,
    countryCode,
    lat,
    lon,
    timezone,
    isp: "",
    source: "vercel-edge"
  });
};
