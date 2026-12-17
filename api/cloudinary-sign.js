// Vercel Serverless Function: Signed Cloudinary Upload Token Generator
// Keeps CLOUDINARY_API_SECRET 100% server-side in Vercel Environment Variables (never exposed in Git or browser JS).
// Required Vercel Env Vars:
//   CLOUDINARY_CLOUD_NAME = dk7tldvvb
//   CLOUDINARY_API_KEY    = <your Cloudinary API Key>
//   CLOUDINARY_API_SECRET = <your Cloudinary API Secret>
//   FIREBASE_WEB_API_KEY  = AIzaSyCOBCwwbE7xjtVDEJQxSkX7pLZdInN8ggs  (optional; falls back to project key)
const crypto = require("crypto");

const ADMIN_EMAIL = "lokesh152005@gmail.com";
const DEFAULT_FB_KEY = "AIzaSyCOBCwwbE7xjtVDEJQxSkX7pLZdInN8ggs";

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME || "dk7tldvvb";
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!apiKey || !apiSecret) {
    return res.status(503).json({
      error: "Signed uploads not configured yet on Vercel. Add CLOUDINARY_API_KEY & CLOUDINARY_API_SECRET in Vercel Env Vars, or use an Unsigned Upload Preset in Admin Settings."
    });
  }

  // Verify Firebase Auth ID token so ONLY the authenticated admin email can mint upload signatures
  const authHeader = req.headers.authorization || "";
  const idToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!idToken) {
    return res.status(401).json({ error: "Missing Firebase ID token" });
  }

  try {
    const fbKey = process.env.FIREBASE_WEB_API_KEY || DEFAULT_FB_KEY;
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(fbKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken })
      }
    );
    if (!lookupRes.ok) {
      return res.status(401).json({ error: "Invalid Firebase session" });
    }
    const lookupData = await lookupRes.json();
    const user = lookupData && Array.isArray(lookupData.users) ? lookupData.users[0] : null;
    if (!user || String(user.email || "").toLowerCase() !== ADMIN_EMAIL) {
      return res.status(403).json({ error: "Unauthorized admin account" });
    }

    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const rawFolder = String(body.folder || "portfolio").replace(/[^a-zA-Z0-9/_-]/g, "");
    const folder = rawFolder || "portfolio";
    const timestamp = Math.floor(Date.now() / 1000);

    // Cloudinary SHA-1 signature over sorted params + secret
    const toSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
    const signature = crypto.createHash("sha1").update(toSign).digest("hex");

    return res.status(200).json({
      cloudName,
      apiKey,
      folder,
      timestamp,
      signature
    });
  } catch (err) {
    return res.status(500).json({ error: "Signature generation failed" });
  }
};
