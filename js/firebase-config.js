// Firebase initialisation shared by the public site (index, review) — loaded lazily.
// NOTE: a Firebase web apiKey is not a secret; access is controlled by Firestore
// security rules + API-key HTTP-referrer restrictions (see REPORT.md -> Security).
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getFirestore, setLogLevel } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCOBCwwbE7xjtVDEJQxSkX7pLZdInN8ggs",
  authDomain: "admin--portfolio.firebaseapp.com",
  projectId: "admin--portfolio",
  storageBucket: "admin--portfolio.firebasestorage.app",
  messagingSenderId: "241041092728",
  appId: "1:241041092728:web:39bec82f069cd8d1efbd8d"
};

let app = null;
let db = null;

try {
  setLogLevel("silent");
  app = initializeApp(firebaseConfig);
  db = getFirestore(app);
} catch (error) {
  console.debug("[portfolio] Firebase init failed:", error && error.message);
}

// Only load Firebase Analytics (GA4) when a measurementId is configured, avoiding
// wasted gtag/js?id=undefined requests and ad-blocker fetch errors.
const analytics = firebaseConfig.measurementId
  ? import("https://www.gstatic.com/firebasejs/10.7.1/firebase-analytics.js")
    .then(async (mod) => ((app && (await mod.isSupported())) ? mod.getAnalytics(app) : null))
    .catch(() => null)
  : Promise.resolve(null);

export { app, db, analytics };
