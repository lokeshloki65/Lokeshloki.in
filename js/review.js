// Public review submission form (/review/) -> Firestore "reviews" collection.
// Preserves the v1 Firestore document schema read by index.html and admin/index.html.
import { db } from "./firebase-config.js";
import { collection, addDoc } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

const form = document.getElementById("reviewForm");
const nameEl = document.getElementById("reviewName");
const serviceEl = document.getElementById("reviewService");
const textEl = document.getElementById("reviewText");
const gotchaEl = document.getElementById("reviewGotcha");
const submitBtn = document.getElementById("submitBtn");
const submitLabel = document.getElementById("submitBtnLabel");
const statusEl = document.getElementById("reviewStatus");
const successEl = document.getElementById("successOverlay");

function setFieldError(id, msg) {
  const err = document.getElementById(id + "-err");
  if (err) err.textContent = msg;
  const input = document.getElementById(id);
  if (input) {
    input.setAttribute("aria-invalid", String(!!msg));
    const wrap = input.closest(".field");
    if (wrap) wrap.classList.toggle("field--invalid", !!msg);
  }
}

function setStatus(type, msg) {
  statusEl.className = msg ? `status status--${type}` : "";
  statusEl.textContent = msg;
}

if (form) {
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    setStatus("", "");

    const name = nameEl.value.trim();
    const ratingEl = form.querySelector('input[name="rating"]:checked');
    const service = serviceEl.value;
    const text = textEl.value.trim();

    let valid = true;
    if (name.length < 2) { setFieldError("reviewName", "Please enter your name."); valid = false; }
    else setFieldError("reviewName", "");

    if (!ratingEl) { setFieldError("reviewRating", "Please select a star rating."); valid = false; }
    else setFieldError("reviewRating", "");

    if (!service) { setFieldError("reviewService", "Please select the service used."); valid = false; }
    else setFieldError("reviewService", "");

    if (text.length < 10) { setFieldError("reviewText", "Please write at least 10 characters."); valid = false; }
    else setFieldError("reviewText", "");

    if (!valid) {
      const firstInvalid = form.querySelector('[aria-invalid="true"], input[name="rating"]');
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    // Honeypot: pretend success to bots without writing.
    if (gotchaEl && gotchaEl.value) {
      form.hidden = true;
      successEl.hidden = false;
      return;
    }

    submitBtn.disabled = true;
    submitLabel.textContent = "Submitting…";

    const review = {
      name: name.slice(0, 80),
      rating: parseInt(ratingEl.value, 10),
      service: service,
      text: text.slice(0, 1200),
      date: new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" }),
      avatar: name.charAt(0).toUpperCase(),
      timestamp: Date.now()
    };

    try {
      if (!db) throw new Error("Database unavailable");
      await addDoc(collection(db, "reviews"), review);
      form.hidden = true;
      successEl.hidden = false;
    } catch (error) {
      console.debug("[review] submit error:", error && error.message);
      setStatus("error", "Could not submit your review right now. Please try again shortly.");
      submitBtn.disabled = false;
      submitLabel.textContent = "Submit Review";
    }
  });
}

