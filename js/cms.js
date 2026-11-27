// CMS bridge: renders admin-managed Firestore content into the static page.
// Loaded lazily by js/main.js. Static HTML content is the baseline and is never
// removed — CMS items are *added* (marked data-source="cms") and re-rendered on change.
//
// Firestore paths (must match admin/index.html):
//   cms/config     { showStats, showTimeline, showCerts, useCmsText }
//   cms/home       { title, subtitle, description }      (applied only if useCmsText === true)
//   cms/about      { content }                            (applied only if useCmsText === true)
//   skills/*       { name, icon, level }
//   projects/*     { title, description, imageUrl, githubLink, liveLink }
//   certificates/* { title, issuer, img }
//   reviews/*      { name, rating, service, text, date, avatar, timestamp }
//   messages/*     { name, email, message, timestamp }    (write-only from the site)
import { db } from "./firebase-config.js";
import {
  doc, onSnapshot, collection, addDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

const P = window.__portfolio || {};
const el = P.el;
const icon = P.icon;
const safeUrl = P.safeUrl;
const $ = (s, c) => (c || document).querySelector(s);
const $$ = (s, c) => Array.from((c || document).querySelectorAll(s));

/* ---------- Minimal HTML sanitiser for admin-authored rich text ---------- */
const ALLOWED = new Set(["B", "STRONG", "EM", "I", "U", "BR", "P", "SPAN", "A", "UL", "OL", "LI"]);
function sanitize(html) {
  const tpl = document.createElement("template");
  tpl.innerHTML = String(html || "");
  (function walk(node) {
    Array.from(node.childNodes).forEach((child) => {
      if (child.nodeType === 1) {
        if (!ALLOWED.has(child.tagName)) {
          child.replaceWith(document.createTextNode(child.textContent));
          return;
        }
        Array.from(child.attributes).forEach((attr) => {
          const keep = child.tagName === "A" && attr.name === "href" && safeUrl(attr.value);
          if (!keep) child.removeAttribute(attr.name);
        });
        if (child.tagName === "A") {
          child.setAttribute("target", "_blank");
          child.setAttribute("rel", "noopener noreferrer");
        }
        walk(child);
      } else if (child.nodeType !== 3) {
        child.remove();
      }
    });
  })(tpl.content);
  return tpl.content;
}

function clearCms(container) {
  $$('[data-source="cms"]', container).forEach((n) => n.remove());
}

function quiet(label) {
  return (err) => console.debug(`[portfolio] ${label}:`, err && err.message);
}

/* ---------- Section visibility + opt-in text overrides ---------- */
let config = {};
const textCache = { home: null, about: null };

function applyText() {
  if (config.useCmsText !== true) return; // default: keep the curated static copy
  const home = textCache.home;
  if (home) {
    const title = $('[data-cms="home-title"]');
    const sub = $('[data-cms="home-subtitle"]');
    const desc = $('[data-cms="home-desc"]');
    if (home.title && title) title.textContent = home.title;
    if (home.subtitle && sub) { sub.textContent = ""; sub.appendChild(sanitize(home.subtitle)); }
    if (home.description && desc) desc.textContent = home.description;
  }
  const about = textCache.about;
  const aboutEl = $('[data-cms="about"]');
  if (about && about.content && aboutEl) {
    aboutEl.textContent = "";
    const p = document.createElement("p");
    p.appendChild(sanitize(about.content));
    aboutEl.appendChild(p);
  }
}

function applyConfig() {
  const show = (id, flag) => {
    const node = document.getElementById(id);
    if (node) node.hidden = flag === false;
  };
  show("tech-stats", config.showStats);
  show("timeline-section", config.showTimeline);
  show("certifications", config.showCerts);
  document.querySelectorAll('a[href="#timeline-section"]').forEach((a) => {
    a.closest("li").hidden = config.showTimeline === false;
  });
  document.querySelectorAll('a[href="#certifications"]').forEach((a) => {
    a.closest("li").hidden = config.showCerts === false;
  });
  applyText();
}

/* ---------- Renderers ---------- */
function renderSkills(snapshot) {
  const grid = $("#skills-grid");
  if (!grid) return;
  clearCms(grid);
  let added = 0;
  snapshot.forEach((d) => {
    const s = d.data();
    if (!s || !s.name) return;
    added++;
    grid.appendChild(el("li", { class: "card spotlight skill", "data-category": "other", "data-source": "cms" }, [
      el("span", { class: "skill__pedestal skill__icon", "aria-hidden": "true" }, [icon("code")]),
      el("span", { class: "skill__info" }, [
        el("span", { class: "skill__name", text: s.name }),
        el("span", { class: "skill__cat", text: s.level || "Skill" })
      ])
    ]));
  });
  const moreBtn = $('.filter-bar__btn[data-filter="other"]');
  if (moreBtn) moreBtn.hidden = added === 0;
  if (P.refreshFilter) P.refreshFilter("skills-grid");
}

function renderProjects(snapshot) {
  const grid = $("#projects-grid");
  if (!grid) return;
  clearCms(grid);
  snapshot.forEach((d) => {
    const p = d.data();
    if (!p || !p.title) return;
    const live = safeUrl(p.liveLink);
    const gh = safeUrl(p.githubLink);
    const img = safeUrl(p.imageUrl);
    const links = [];
    if (live) links.push(el("a", { class: "btn btn--sm btn--primary", href: live, target: "_blank", rel: "noopener noreferrer" },
      [icon("external-link"), "Live Demo", el("span", { class: "sr-only", text: ` of ${p.title} (opens in a new tab)` })]));
    if (gh) links.push(el("a", { class: "btn btn--sm btn--surface", href: gh, target: "_blank", rel: "noopener noreferrer" },
      [icon("github", "icon--fill"), "GitHub", el("span", { class: "sr-only", text: `: ${p.title} (opens in a new tab)` })]));
    grid.appendChild(el("li", { class: "project", "data-category": "other", "data-source": "cms" }, [
      el("article", { class: "card spotlight card--interactive project__card" }, [
        img && !/via\.placeholder\.com/.test(img)
          ? el("div", { class: "project__media" }, [
            el("img", { src: img, alt: `${p.title} preview`, width: "480", height: "300", loading: "lazy", decoding: "async" })
          ])
          : null,
        el("div", { class: "card__body" }, [
          el("h3", { class: "card__title", text: p.title }),
          el("p", { class: "card__text", text: p.description || "" }),
          el("div", { class: "project__links" }, links)
        ])
      ])
    ]));
  });
  if (P.refreshFilter) P.refreshFilter("projects-grid");
}

function renderCertificates(snapshot) {
  const grid = $("#featured-certs-grid");
  if (!grid) return;
  clearCms(grid);
  snapshot.forEach((d) => {
    const c = d.data();
    const img = safeUrl(c && c.img);
    if (!c || !c.title || !img || /via\.placeholder\.com/.test(img)) return;
    grid.appendChild(el("li", {
      class: "card spotlight cert", "data-cert": true, "data-source": "cms",
      "data-title": c.title, "data-issuer": c.issuer || "", "data-full": img
    }, [
      el("button", { class: "cert__thumb", type: "button", "aria-label": `View certificate: ${c.title}` }, [
        el("img", { src: img, alt: "", width: "480", height: "360", loading: "lazy", decoding: "async" }),
        el("span", { class: "cert__overlay", "aria-hidden": "true" }, [icon("zoom-in"), " Inspect"])
      ]),
      el("div", { class: "cert__info" }, [
        el("h3", { class: "cert__title", text: c.title }),
        el("p", { class: "cert__meta" }, [el("span", { text: c.issuer || "" })])
      ])
    ]));
  });
}

/* ---------- Reviews carousel ---------- */
function stars(rating) {
  const wrap = el("p", { class: "review__stars", "aria-label": `Rated ${rating} out of 5` });
  for (let i = 1; i <= 5; i++) wrap.appendChild(icon("star", i <= rating ? "is-filled" : ""));
  return wrap;
}

function reviewCard(r, i, total) {
  const rating = Math.max(1, Math.min(5, parseInt(r.rating, 10) || 5));
  const name = String(r.name || "Anonymous").slice(0, 80);
  const initial = (String(r.avatar || name).trim().charAt(0) || "?").toUpperCase();
  return el("article", {
    class: "review", role: "group", "aria-roledescription": "slide", "aria-label": `${i + 1} of ${total}`
  }, [
    icon("quote", "review__quote-icon"),
    el("div", { class: "review__head" }, [
      el("span", { class: "review__avatar", "aria-hidden": "true", text: initial }),
      el("div", null, [
        el("h3", { class: "review__name", text: name }),
        r.date ? el("p", { class: "review__date", text: String(r.date) }) : null
      ])
    ]),
    stars(rating),
    el("blockquote", { class: "review__text" }, [el("p", { text: `“${String(r.text || "").slice(0, 1200)}”` })]),
    r.service ? el("p", { class: "chip chip--accent review__service" }, [icon("briefcase"), String(r.service)]) : null
  ]);
}

function initCarouselControls() {
  const track = $("#reviews-track");
  if (!track || track.dataset.ready) return;
  track.dataset.ready = "1";
  const status = $("#reviews-status");
  const slides = () => $$(".review:not(.review--skeleton)", track);
  const stepSize = () => {
    const first = slides()[0];
    return first ? first.getBoundingClientRect().width + parseFloat(getComputedStyle(track).columnGap || 0) : track.clientWidth;
  };
  const update = () => {
    const list = slides();
    if (!list.length || !status) return;
    const idx = Math.min(list.length - 1, Math.round(track.scrollLeft / stepSize()));
    status.textContent = `${idx + 1} / ${list.length}`;
  };
  const go = (dir) => {
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollBy({ left: dir * stepSize(), behavior: smooth ? "smooth" : "auto" });
  };
  $("[data-carousel-prev]").addEventListener("click", () => go(-1));
  $("[data-carousel-next]").addEventListener("click", () => go(1));
  track.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
  });
  let t;
  track.addEventListener("scroll", () => { clearTimeout(t); t = setTimeout(update, 80); }, { passive: true });
  track.__update = update;
}

function renderReviews(snapshot) {
  const track = $("#reviews-track");
  if (!track) return;
  const reviews = [];
  snapshot.forEach((d) => reviews.push({ id: d.id, ...d.data() }));
  reviews.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

  // Preserve v1 behaviour: "Clients Served" reflects the number of reviews.
  const counter = $("#clients-counter");
  if (counter && reviews.length) {
    counter.setAttribute("data-target", String(reviews.length));
    counter.textContent = String(reviews.length);
  }

  track.textContent = "";
  const empty = $("#reviews-empty");
  const controls = $(".carousel__controls");
  const summary = $("#reviews-summary");
  if (!reviews.length) {
    if (empty) empty.hidden = false;
    if (controls) controls.hidden = true;
    track.hidden = true;
    return;
  }
  if (empty) empty.hidden = true;
  track.hidden = false;
  if (controls) controls.hidden = reviews.length < 2;
  reviews.forEach((r, i) => track.appendChild(reviewCard(r, i, reviews.length)));
  if (summary) {
    const avg = reviews.reduce((s, r) => s + (Math.max(1, Math.min(5, parseInt(r.rating, 10) || 5))), 0) / reviews.length;
    summary.textContent = `Rated ${avg.toFixed(1)} / 5 across ${reviews.length} review${reviews.length === 1 ? "" : "s"}.`;
  }
  initCarouselControls();
  if (track.__update) track.__update();
}

/* ---------- Public API ---------- */
let started = false;
export function initCMS() {
  if (started || !db) {
    if (!db) throw new Error("Firestore unavailable");
    return;
  }
  started = true;
  onSnapshot(doc(db, "cms", "config"), (d) => { config = d.exists() ? d.data() : {}; applyConfig(); }, quiet("config"));
  onSnapshot(doc(db, "cms", "home"), (d) => { textCache.home = d.exists() ? d.data() : null; applyText(); }, quiet("home"));
  onSnapshot(doc(db, "cms", "about"), (d) => { textCache.about = d.exists() ? d.data() : null; applyText(); }, quiet("about"));
  onSnapshot(collection(db, "skills"), renderSkills, quiet("skills"));
  onSnapshot(collection(db, "projects"), renderProjects, quiet("projects"));
  onSnapshot(collection(db, "certificates"), renderCertificates, quiet("certificates"));
  if ($("#reviews-track")) {
    onSnapshot(collection(db, "reviews"), renderReviews, (err) => {
      quiet("reviews")(err);
      $$(".review--skeleton").forEach((s) => s.remove());
      const empty = $("#reviews-empty");
      if (empty) empty.hidden = false;
    });
  }
}

/** Stores a contact message for the admin dashboard. */
export function sendMessage({ name, email, message }) {
  if (!db) return Promise.reject(new Error("Firestore unavailable"));
  return addDoc(collection(db, "messages"), {
    name: String(name).slice(0, 80),
    email: String(email).slice(0, 120),
    message: String(message).slice(0, 3000),
    timestamp: serverTimestamp()
  });
}
