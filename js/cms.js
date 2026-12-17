// Real-Time Portfolio CMS Bridge (v2 — site_v2 collection + messages inbox)
// Loaded asynchronously by js/main.js so initial FCP/LCP stays instant.
// Static HTML is the zero-latency baseline; whenever a document exists in
// Firestore `site_v2/*`, it patches the corresponding section live in real time.
import { db } from "./firebase-config.js?v=8";
import {
  doc, collection, onSnapshot, addDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

const P = window.__portfolio || {};
const el = P.el;
const icon = P.icon;
const safeUrl = P.safeUrl;
const $ = (s, c) => (c || document).querySelector(s);
const $$ = (s, c) => Array.from((c || document).querySelectorAll(s));

function safeMediaUrl(url) {
  if (typeof url !== "string" || !url.trim()) return "";
  const raw = url.trim();
  if (/^(image\/|\/image\/|RESUME\.pdf|\/RESUME\.pdf)/i.test(raw)) return raw;
  try {
    const u = new URL(raw, location.href);
    return /^https?:$/.test(u.protocol) ? u.href : "";
  } catch (e) {
    return "";
  }
}

function safeHref(url) {
  if (typeof url !== "string" || !url.trim()) return "";
  const raw = url.trim();
  if (/^(mailto:|tel:)/i.test(raw)) return raw;
  return safeUrl ? safeUrl(raw) : "";
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

function makeFigmaSvg(cls) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("class", cls);
  svg.setAttribute("viewBox", "0 0 38 57");
  svg.setAttribute("fill", "none");
  [
    ["path", { d: "M19 0H9.5a9.5 9.5 0 0 0 0 19H19V0Z", fill: "#F24E1E" }],
    ["path", { d: "M19 0h9.5a9.5 9.5 0 0 1 0 19H19V0Z", fill: "#FF7262" }],
    ["path", { d: "M19 19H9.5a9.5 9.5 0 0 0 0 19H19V19Z", fill: "#A259FF" }],
    ["circle", { cx: "28.5", cy: "28.5", r: "9.5", fill: "#1ABCFE" }],
    ["path", { d: "M9.5 57A9.5 9.5 0 0 0 19 47.5V38H9.5a9.5 9.5 0 0 0 0 19Z", fill: "#0ACF83" }]
  ].forEach(([tag, attrs]) => {
    const node = document.createElementNS(ns, tag);
    Object.keys(attrs).forEach((k) => node.setAttribute(k, attrs[k]));
    svg.appendChild(node);
  });
  return svg;
}

const LEGACY_SKILL_ICONS = {
  "icon:brain": "image/skills/ai.svg",
  "icon:cog": "image/skills/ml.svg",
  "icon:eye": "image/skills/opencv.svg",
  "icon:layout-template": "image/skills/uiux.svg"
};

function makeSkillGlyph(item, size, svgCls) {
  let raw = String(item.iconUrl || "").trim();
  if (LEGACY_SKILL_ICONS[raw]) raw = LEGACY_SKILL_ICONS[raw];
  if (raw === "figma:svg" || (!raw && /^figma$/i.test(item.name || ""))) {
    return makeFigmaSvg(svgCls || "skill__svg");
  }
  if (raw.startsWith("icon:")) {
    return icon(raw.slice(5) || "code");
  }
  const src = safeMediaUrl(raw);
  if (src) {
    return el("img", {
      class: item.mono ? "skill__logo--mono" : "",
      src,
      alt: "",
      width: String(size || 24),
      height: String(size || 24),
      loading: "lazy"
    });
  }
  return icon("code");
}

/* ---------- 1. Brand (Header, Footer, Wordmarks) ---------- */
function applyBrand(d) {
  if (!d) return;
  const first = String(d.firstName || "").trim();
  const last = String(d.lastName || "").trim();
  const fullName = [first, last].filter(Boolean).join(" ");

  if (first || last) {
    $$(".brand__name").forEach((wrap) => {
      const spans = $$("span", wrap);
      if (spans.length >= 2) {
        spans[0].textContent = first;
        spans[1].textContent = last;
      } else {
        wrap.textContent = fullName;
      }
    });
  }

  const renderWordmark = (containerSel, mainCls, accCls, customText) => {
    const box = $(containerSel);
    if (!box) return;
    const raw = (customText && String(customText).trim()) ? String(customText).trim() : fullName;
    if (!raw) return;
    const parts = raw.split(/\s+/);
    const lastPart = parts.length > 1 ? parts.pop() : "";
    const mainPart = parts.join(" ");
    box.textContent = "";
    if (mainPart) box.appendChild(el("span", { class: mainCls, text: mainPart.toUpperCase() }));
    if (lastPart) box.appendChild(el("span", { class: accCls, text: lastPart.toUpperCase() }));
  };

  if (d.footerWordmark || first || last) {
    renderWordmark(".site-footer__wordmark", "site-footer__wm-main", "site-footer__wm-accent", d.footerWordmark);
  }
  if (d.aboutWordmark || first || last) {
    renderWordmark(".about__wordmark", "about__wordmark-main", "about__wordmark-accent", d.aboutWordmark);
  }

  if (typeof d.tagline === "string" && d.tagline.trim()) {
    $$(".brand__sub").forEach((s) => { s.textContent = d.tagline.trim(); });
    if (window.__portfolio && window.__portfolio.setDefaultBrandSub) {
      window.__portfolio.setDefaultBrandSub(d.tagline.trim());
    }
  }

  if (typeof d.footerBio === "string" && d.footerBio.trim()) {
    const bio = $(".site-footer__brand > p");
    if (bio) bio.textContent = d.footerBio.trim();
  }

  if (typeof d.copyright === "string" && d.copyright.trim()) {
    const p = $(".site-footer__bottom p");
    if (p) {
      const yr = new Date().getFullYear();
      p.textContent = "";
      p.appendChild(document.createTextNode("© "));
      p.appendChild(el("span", { "data-year": true, text: String(yr) }));
      p.appendChild(document.createTextNode(" " + d.copyright.trim()));
    }
  }
}

/* ---------- 2. Hero ---------- */
function applyHero(d) {
  if (!d) return;
  const nameEl = $('[data-cms="home-title"]');
  if (nameEl && (d.firstName || d.lastName)) {
    const first = String(d.firstName || "").trim();
    const last = String(d.lastName || "").trim();
    nameEl.textContent = "";
    nameEl.appendChild(document.createTextNode(first + (last ? " " : "")));
    if (last) nameEl.appendChild(el("span", { class: "hero__name-accent", text: last }));
  }

  if (typeof d.roleTail === "string" && d.roleTail.trim()) {
    const tail = $(".hero__role-tail");
    if (tail) tail.textContent = d.roleTail.trim();
  }

  if (typeof d.lede === "string" && d.lede.trim()) {
    const lede = $('[data-cms="home-desc"]');
    if (lede) lede.textContent = d.lede.trim();
  }

  if (Array.isArray(d.roles) && d.roles.length) {
    const flipWrap = $("[data-role-flip]");
    const pTrack = $("[data-portrait-roles] .portrait-roles__track");
    if (flipWrap) {
      flipWrap.textContent = "";
      d.roles.forEach((r, i) => {
        const label = typeof r === "string" ? r : (r.label || "");
        if (!label) return;
        flipWrap.appendChild(el("span", {
          class: "role-flip__item",
          "data-state": i === 0 ? "active" : "hidden",
          "aria-hidden": i === 0 ? false : "true",
          text: label
        }));
      });
      flipWrap.appendChild(el("span", { class: "role-flip__bar", "aria-hidden": "true" }));
    }
    if (pTrack) {
      pTrack.textContent = "";
      d.roles.forEach((r, i) => {
        const main = typeof r === "string" ? r.split(" ")[0].toUpperCase() : String(r.main || "").toUpperCase();
        const accent = typeof r === "string" ? r.split(" ").slice(1).join(" ").toUpperCase() : String(r.accent || "").toUpperCase();
        const wide = (main + accent).length >= 11;
        pTrack.appendChild(el("span", {
          class: "portrait-roles__item" + (wide ? " portrait-roles__item--wide" : ""),
          "data-state": i === 0 ? "active" : "hidden",
          "data-role-idx": String(i)
        }, [
          el("span", { class: "portrait-roles__main", text: main || "DEVELOPER" }),
          el("span", { class: "portrait-roles__accent", text: accent || "" })
        ]));
      });
      const pWrap = $("[data-portrait-roles]");
      if (pWrap) pWrap.classList.remove("is-split");
    }
    if (window.__portfolio && window.__portfolio.rebindRoleFlip) {
      window.__portfolio.rebindRoleFlip();
    }
  }

  if (typeof d.resumeUrl === "string" && d.resumeUrl.trim()) {
    const rUrl = safeMediaUrl(d.resumeUrl) || safeHref(d.resumeUrl);
    if (rUrl) {
      $$("[data-resume-download], [data-resume-view]").forEach((a) => a.setAttribute("href", rUrl));
    }
  }

  if (typeof d.photoUrl === "string" && d.photoUrl.trim()) {
    const pUrl = safeMediaUrl(d.photoUrl);
    const img = $(".hero__img--cutout");
    if (pUrl && img) {
      const pic = img.closest("picture");
      if (pic) $$("source", pic).forEach((s) => s.remove());
      img.src = pUrl;
    }
  }

  if (Array.isArray(d.metrics) && d.metrics.length) {
    const list = $("#tech-stats");
    if (list) {
      list.textContent = "";
      d.metrics.forEach((m, idx) => {
        const val = String(m.value ?? "0");
        const suffix = String(m.suffix ?? "");
        list.appendChild(el("li", { class: "metric" }, [
          el("span", { class: "metric__value" }, [
            el("span", {
              class: "counter",
              id: idx === d.metrics.length - 1 ? "clients-counter" : null,
              "data-target": val,
              text: val
            }),
            suffix ? el("span", { class: "metric__plus", text: suffix }) : null
          ]),
          el("span", { class: "metric__meta" }, [
            el("span", { class: "metric__label", text: m.label || "" }),
            el("span", { class: "metric__sub", text: m.sub || "" })
          ])
        ]));
      });
    }
  }
}

/* ---------- 3. About ---------- */
function applyAbout(d) {
  if (!d) return;
  const titleEl = $("#about-title");
  if (titleEl && (d.titleMain || d.titleAccent)) {
    titleEl.textContent = "";
    titleEl.appendChild(document.createTextNode((d.titleMain || "").trim() + " "));
    if (d.titleAccent) titleEl.appendChild(el("em", { text: d.titleAccent.trim() }));
  }
  const ledeEl = $("#about .section-lede");
  if (ledeEl && d.lede) ledeEl.textContent = d.lede;

  const quoteEl = $(".about__quote");
  if (quoteEl && d.quote) quoteEl.textContent = d.quote;

  const bodyEl = $("#about-text");
  if (bodyEl && Array.isArray(d.paragraphs) && d.paragraphs.length) {
    bodyEl.textContent = "";
    d.paragraphs.forEach((txt) => {
      if (String(txt || "").trim()) bodyEl.appendChild(el("p", { text: String(txt).trim() }));
    });
  }

  if (typeof d.photoUrl === "string" && d.photoUrl.trim()) {
    const pUrl = safeMediaUrl(d.photoUrl);
    const img = $(".about__cutout-img");
    if (pUrl && img) {
      const pic = img.closest("picture");
      if (pic) $$("source", pic).forEach((s) => s.remove());
      img.src = pUrl;
    }
  }
}

/* ---------- 4. Contact & Social Links ---------- */
function applyContact(d) {
  if (!d) return;
  const titleEl = $("#contact-title");
  if (titleEl && (d.titleMain || d.titleAccent)) {
    titleEl.textContent = "";
    titleEl.appendChild(document.createTextNode((d.titleMain || "").trim() + " "));
    if (d.titleAccent) titleEl.appendChild(el("span", { text: d.titleAccent.trim() }));
  }
  const ledeEl = $(".contact__lede");
  if (ledeEl && d.lede) ledeEl.textContent = d.lede;

  if (d.email) {
    const email = String(d.email).trim();
    $$('a[href^="mailto:"]').forEach((a) => {
      a.setAttribute("href", "mailto:" + email);
      if (a.classList.contains("contact__value") || a.closest(".site-footer__links--contact")) {
        a.textContent = email;
      }
    });
    $$('button[data-copy*="@"]').forEach((btn) => btn.setAttribute("data-copy", email));
  }

  if (d.phoneDisplay || d.phoneRaw) {
    const disp = String(d.phoneDisplay || d.phoneRaw).trim();
    const digits = String(d.phoneRaw || disp).replace(/[^\d]/g, "");
    if (digits) {
      $$('a[href^="tel:"]').forEach((a) => {
        a.setAttribute("href", "tel:+" + digits);
        a.textContent = disp;
      });
      $$('a[href*="wa.me/"]').forEach((a) => a.setAttribute("href", "https://wa.me/" + digits));
      $$('button[data-copy^="+"]').forEach((btn) => btn.setAttribute("data-copy", disp));
    }
  }

  if (d.github) {
    const gh = safeHref(d.github);
    if (gh) {
      $$('a[href*="github.com/lokesh"], .socials a[aria-label*="GitHub"]').forEach((a) => {
        if (!a.getAttribute("href").includes("?tab=repositories")) a.setAttribute("href", gh);
      });
      const reposBtn = $('.work-explore a[href*="?tab=repositories"]');
      if (reposBtn) reposBtn.setAttribute("href", gh.replace(/\/$/, "") + "?tab=repositories");
    }
  }

  if (d.linkedin) {
    const li = safeHref(d.linkedin);
    if (li) {
      $$('.socials a[aria-label*="LinkedIn"], .contact__method a[href*="linkedin.com"]').forEach((a) => {
        a.setAttribute("href", li);
        if (a.classList.contains("contact__value") && d.linkedinLabel) {
          a.textContent = "";
          a.appendChild(document.createTextNode(d.linkedinLabel));
          a.appendChild(el("span", { class: "sr-only", text: " (opens in a new tab)" }));
        }
      });
    }
  }

  if (d.instagram) {
    const ig = safeHref(d.instagram);
    if (ig) {
      $$('.socials a[aria-label*="Instagram"]').forEach((a) => a.setAttribute("href", ig));
    }
  }

  if (d.location) {
    const locLi = $(".site-footer__links--contact li:first-child");
    if (locLi) {
      const svg = $("svg", locLi);
      locLi.textContent = "";
      if (svg) locLi.appendChild(svg);
      locLi.appendChild(document.createTextNode(String(d.location).trim()));
    }
  }

  if (d.formspreeUrl) {
    const fUrl = safeHref(d.formspreeUrl);
    const form = $("#contact-form");
    if (fUrl && form) form.setAttribute("action", fUrl);
  }
}

/* ---------- 5. Achievements (Sticky Stack) ---------- */
function applyAchievements(d) {
  if (!d || !Array.isArray(d.items) || !d.items.length) return;
  const stack = $(".awards-stack");
  if (!stack) return;

  // Preserve original rich judge SVG showcase if a card uses showcaseType === "judges"
  const existingJudges = $(".scope-ledger--judges", stack);
  const judgesClone = existingJudges ? existingJudges.cloneNode(true) : null;

  stack.textContent = "";
  const total = d.items.length;

  d.items.forEach((item, idx) => {
    const variant = item.variant || (idx === 0 ? "feature" : idx === 1 ? "client" : "community");
    const color = item.metricColor || (idx === 0 ? "gold" : idx === 1 ? "teal" : "azure");
    const links = [];
    const u1 = safeHref(item.linkUrl);
    if (u1 && item.linkLabel) {
      links.push(el("a", { class: "text-link", href: u1, target: "_blank", rel: "noopener noreferrer" }, [
        item.linkLabel, icon("arrow-up-right"), el("span", { class: "sr-only", text: " (opens in a new tab)" })
      ]));
    }
    const u2 = safeHref(item.link2Url);
    if (u2 && item.link2Label) {
      links.push(el("a", { class: "text-link", href: u2, target: "_blank", rel: "noopener noreferrer" }, [
        item.link2Label, icon("arrow-up-right"), el("span", { class: "sr-only", text: " (opens in a new tab)" })
      ]));
    }

    let showcase = null;
    if (item.showcaseType === "cert" && (item.certThumb || item.certId)) {
      const thumb = safeMediaUrl(item.certThumb);
      showcase = el("button", {
        class: "cert-spotlight",
        type: "button",
        "data-lightbox-open": item.certId || "cert-nit-ideathon-2026"
      }, [
        thumb ? el("span", { class: "cert-spotlight__frame" }, [
          el("img", { src: thumb, alt: "", width: "480", height: "339", loading: "lazy", decoding: "async" })
        ]) : null,
        el("span", { class: "cert-spotlight__caption" }, [
          el("span", null, [
            el("strong", { text: item.certCaption || "Inspect Certificate" }),
            el("small", { text: "Opens full-resolution viewer" })
          ]),
          el("span", { class: "cert-spotlight__zoom", "aria-hidden": "true" }, [icon("zoom-in")])
        ])
      ]);
    } else if (item.showcaseType === "judges" && judgesClone) {
      showcase = judgesClone.cloneNode(true);
    } else if (Array.isArray(item.scopeItems) && item.scopeItems.length) {
      showcase = el("div", { class: "scope-ledger" }, [
        el("div", { class: "scope-ledger__head" }, [
          el("span", { class: "scope-ledger__kicker", text: item.scopeKicker || "Delivered Scope" }),
          el("p", { class: "scope-ledger__domain", text: item.scopeDomain || "" })
        ]),
        el("ol", { class: "scope-ledger__list", role: "list" },
          item.scopeItems.map((s, si) => el("li", null, [
            el("span", { class: "scope-ledger__num", "aria-hidden": "true", text: pad2(si + 1) }),
            el("span", { class: "scope-ledger__label", text: String(s) }),
            icon("check", "scope-ledger__check")
          ]))
        )
      ]);
    }

    const articleChildren = [
      el("div", { class: "award__content" }, [
        el("div", { class: "award__deck-bar" }, [
          el("p", { class: "award__tag", text: item.tag || "" })
        ]),
        el("div", { class: "award__top" }, [
          el("p", { class: "award__value" }, [
            el("span", { class: `award__number award__number--${color}`, text: item.metricNumber || "" }),
            el("span", { class: "award__unit", text: item.metricUnit || "" })
          ])
        ]),
        el("h3", { class: "award__title", text: item.title || "" }),
        el("p", { class: "award__text", text: item.description || "" }),
        links.length ? el("div", { class: "award__links" }, links) : null
      ])
    ];
    if (showcase) articleChildren.push(el("div", { class: "award__showcase" }, [showcase]));

    const itemWrap = el("div", { class: "award-stack__item", "data-stack-item": true }, [
      el("div", { class: "award-stack__scaler", "data-stack-scaler": true }, [
        el("article", { class: `card card--sheen award award--stack award--${variant}` }, articleChildren)
      ])
    ]);
    itemWrap.style.setProperty("--stack-i", String(idx));
    stack.appendChild(itemWrap);
  });

  if (window.__portfolio && window.__portfolio.rebindStickyStack) {
    window.__portfolio.rebindStickyStack();
  }
}

/* ---------- 6. Experience & Education Chronicle ---------- */
function applyExperience(d) {
  if (!d || !Array.isArray(d.items) || !d.items.length) return;
  const list = $("#timeline-container");
  const idxList = $(".chronicle-index__list");
  if (!list) return;

  list.textContent = "";
  if (idxList) idxList.textContent = "";

  let expCount = 0;
  let eduCount = 0;

  d.items.forEach((item, i) => {
    const kind = item.kind === "education" ? "education" : "experience";
    if (kind === "education") eduCount++;
    else expCount++;

    const ch = pad2(i + 1);
    const yr = String(item.year || "");
    const period = String(item.period || "");
    const sub = String(item.sub || item.org || "");
    const iconName = item.icon || (kind === "education" ? "graduation-cap" : "briefcase");
    const iconTone = item.iconTone || (item.tagTone === "gold" ? "gold" : kind === "education" ? "edu" : "exp");
    const typeClass = item.isCurrent ? "timeline__type timeline__type--live"
      : (kind === "education" ? "timeline__type timeline__type--edu" : "timeline__type");
    const typeLabel = item.typeLabel || (item.isCurrent ? "Current Role" : kind === "education" ? "Education" : "Experience");
    const tagClass = item.tagTone === "gold" ? "timeline__tag timeline__tag--gold"
      : item.tagTone === "accent" ? "timeline__tag timeline__tag--accent" : "timeline__tag";
    const orgIcon = kind === "education" ? "graduation-cap" : "building-2";
    const highlights = Array.isArray(item.highlights) ? item.highlights.filter(Boolean) : [];

    const li = el("li", {
      class: "timeline__item is-revealed" + (item.isCurrent ? " timeline__item--current" : "") + (i === 0 ? " is-active is-reached" : ""),
      "data-kind": kind,
      "data-yr": yr,
      "data-period": period,
      "data-sub": sub,
      "data-chapter": ch
    }, [
      el("span", { class: "timeline__node", "aria-hidden": "true" }),
      el("article", { class: "card timeline__card", "data-spotlight": true }, [
        el("span", { class: "timeline__ghost timeline__ghost--num", "aria-hidden": "true", text: ch }),
        el("span", { class: "timeline__ghost timeline__ghost--yr", "aria-hidden": "true", text: yr }),
        el("div", { class: "timeline__top" }, [
          el("span", { class: `timeline__icon timeline__icon--${iconTone}`, "aria-hidden": "true" }, [icon(iconName)]),
          el("div", { class: "timeline__meta" }, [
            el("time", { class: "timeline__date", text: period }),
            el("span", { class: "timeline__dot", "aria-hidden": "true", text: "·" }),
            el("span", { class: typeClass, text: typeLabel }),
            item.tag ? el("span", { class: "timeline__dot", "aria-hidden": "true", text: "·" }) : null,
            item.tag ? el("span", { class: tagClass, text: item.tag }) : null
          ])
        ]),
        el("h3", { class: "timeline__role", text: item.role || "" }),
        el("p", { class: "timeline__org" }, [icon(orgIcon), item.org || ""]),
        el("p", { class: "timeline__desc", text: item.description || "" }),
        highlights.length ? el("ul", { class: "timeline__ledger", role: "list" },
          highlights.map((h) => el("li", { text: String(h) }))
        ) : null
      ])
    ]);
    list.appendChild(li);

    if (idxList) {
      idxList.appendChild(el("li", { "data-idx-kind": kind }, [
        el("button", {
          class: "chronicle-index__btn" + (i === 0 ? " is-active" : ""),
          type: "button",
          "data-chronicle-jump": String(i),
          "aria-current": i === 0 ? "true" : false
        }, [
          el("span", { class: "chronicle-index__num", text: ch }),
          el("span", { class: "chronicle-index__copy" }, [
            el("span", { class: "chronicle-index__title", text: item.shortTitle || item.role || "" }),
            el("span", { class: "chronicle-index__org", text: item.shortOrg || item.org || "" })
          ]),
          el("span", { class: "chronicle-index__trail" }, [
            el("span", { class: "chronicle-index__yr", text: yr }),
            icon("arrow-right", "chronicle-index__arrow")
          ])
        ])
      ]));
    }
  });

  // Update tab counts
  const tabsWrap = $("[data-chronicle-tabs]");
  if (tabsWrap) {
    const counts = { all: d.items.length, experience: expCount, education: eduCount };
    $$(".chronicle-tab", tabsWrap).forEach((btn) => {
      const f = btn.getAttribute("data-chronicle-filter");
      const badge = $(".chronicle-tab__count", btn);
      if (badge && f in counts) badge.textContent = pad2(counts[f]);
    });
  }

  if (window.__portfolio && window.__portfolio.rebindChronicle) {
    window.__portfolio.rebindChronicle();
  }
}

/* ---------- 7. Work / Projects Showcase ---------- */
function applyProjects(d) {
  if (!d || !Array.isArray(d.items) || !d.items.length) return;
  const grid = $("#projects-grid");
  if (!grid) return;
  grid.textContent = "";

  d.items.forEach((p, idx) => {
    const num = pad2(idx + 1);
    const cat = p.category === "ai" ? "ai" : "web";
    const rawImg = safeMediaUrl(p.imageUrl);
    // Auto-upgrade legacy local static project thumbnails to new unique looping animated WebP reels (v4)
    const imgUrl = rawImg && /^image\/optimized\/projects\/([a-z0-9-]+)-(?:480|800|1280)\.(?:jpg|webp)(?:\?v=[123])?$/i.test(rawImg)
      ? rawImg.replace(/-(?:480|800|1280)\.(?:jpg|webp)(?:\?v=[123])?$/i, "-anim.webp?v=4")
      : rawImg;
    const live = safeHref(p.liveUrl);
    const gh = safeHref(p.githubUrl);
    const features = Array.isArray(p.features) ? p.features.filter(Boolean) : [];
    const tags = Array.isArray(p.tags) ? p.tags.filter(Boolean) : [];
    const links = [];
    if (live) {
      links.push(el("a", {
        class: "text-link", href: live, target: "_blank", rel: "noopener noreferrer", "data-work-ext": true
      }, ["Live Site", icon("arrow-up-right"), el("span", { class: "sr-only", text: ` of ${p.title} (opens in a new tab)` })]));
    }
    if (gh) {
      links.push(el("a", {
        class: "text-link", href: gh, target: "_blank", rel: "noopener noreferrer", "data-work-ext": true
      }, ["GitHub", icon("arrow-up-right"), el("span", { class: "sr-only", text: `: ${p.title} (opens in a new tab)` })]));
    }

    const li = el("li", {
      class: "project work-slide",
      "data-category": cat,
      "data-index": num
    }, [
      el("article", {
        class: "card card--sheen project__card work-card",
        "data-project-card": true,
        tabindex: "0",
        role: "button",
        "aria-label": `Inspect ${p.title || "project"} details`
      }, [
        imgUrl ? el("div", { class: "project__media" }, [
          el("div", { class: "project__viewport" }, [
            el("img", {
              src: imgUrl,
              alt: `${p.title || "Project"} preview`,
              width: "480",
              height: "300",
              loading: "lazy",
              decoding: "async",
              draggable: "false"
            }),
            el("span", { class: "project__glint", "aria-hidden": "true" })
          ]),
          el("span", { class: "work-card__inspect", "aria-hidden": "true" }, [icon("eye"), " View Details"])
        ]) : null,
        el("div", { class: "card__body work-card__body" }, [
          el("div", { class: "project__head" }, [
            el("p", { class: "project__meta" }, [
              el("strong", { text: p.categoryLabel || (cat === "ai" ? "AI & ML" : "Web App") }),
              p.subtitle ? " · " + p.subtitle : ""
            ]),
            el("span", { class: "work-card__num", "aria-hidden": "true", text: num })
          ]),
          el("h3", { class: "card__title", text: p.title || "" }),
          el("p", { class: "card__text", text: p.description || "" }),
          features.length ? el("ul", { class: "project__features work-card__features" },
            features.map((f) => el("li", { text: String(f) }))
          ) : null,
          tags.length ? el("ul", { class: "project__tags work-card__stack", role: "list" },
            tags.map((t) => el("li", { class: "chip", text: String(t) }))
          ) : null,
          el("div", { class: "project__footer" }, [
            el("span", { class: "work-card__cta" }, ["Inspect Project", icon("arrow-right")]),
            el("div", { class: "project__links" }, links)
          ])
        ])
      ])
    ]);
    if (p.tint) li.style.setProperty("--proj-tint", p.tint);
    grid.appendChild(li);
  });

  if (window.__portfolio && window.__portfolio.refreshFilter) {
    window.__portfolio.refreshFilter("projects-grid");
  }
}

/* ---------- 8. Technical Skills + Marquee Sync ---------- */
function applySkills(d) {
  if (!d || !Array.isArray(d.items) || !d.items.length) return;
  const grid = $("#skills-grid");
  if (!grid) return;
  grid.textContent = "";

  const row1 = [];
  const row2 = [];

  d.items.forEach((s) => {
    const cat = ["frontend", "backend", "ai", "cloud"].includes(s.category) ? s.category : "frontend";
    const li = el("li", {
      class: "skill card--sheen",
      "data-category": cat,
      "data-core": s.core ? "true" : false,
      "data-note": s.note || s.tagline || ""
    }, [
      el("span", { class: "skill__icon-box", "aria-hidden": "true" }, [makeSkillGlyph(s, 24, "skill__svg")]),
      el("span", { class: "skill__info" }, [
        el("span", { class: "skill__name", text: s.name || "" }),
        el("span", { class: "skill__cat", text: s.tagline || "" })
      ])
    ]);
    grid.appendChild(li);

    // Feed items with visual icons/URLs into the dual marquee rails
    if (s.iconUrl && !String(s.iconUrl).startsWith("icon:")) {
      if (s.marqueeRow === 1 || (!s.marqueeRow && (cat === "frontend" || cat === "ai"))) row1.push(s);
      else if (s.marqueeRow === 2 || (!s.marqueeRow && (cat === "backend" || cat === "cloud"))) row2.push(s);
    }
  });

  // Update dual counter-gliding logo marquee if we have rich items
  const rails = $$(".logo-stage .logo-rail__track");
  if (rails.length >= 2 && row1.length >= 4 && row2.length >= 4) {
    const fillRail = (track, items) => {
      track.textContent = "";
      for (let copy = 0; copy < 2; copy++) {
        track.appendChild(el("div", { class: "logo-rail__group" }, items.map((item) =>
          el("div", { class: "logo-unit" }, [
            el("span", { class: "logo-unit__tile" }, [makeSkillGlyph(item, 28, "logo-unit__svg")]),
            el("span", { class: "logo-unit__meta" }, [
              el("b", { text: item.name || "" }),
              el("small", { text: item.tagline || "" })
            ])
          ])
        )));
      }
    };
    fillRail(rails[0], row1);
    fillRail(rails[1], row2);
  }

  if (window.__portfolio && window.__portfolio.refreshFilter) {
    window.__portfolio.refreshFilter("skills-grid");
  }
}

/* ---------- 9. Certifications (Strict Front/Back Exhibition Priority) ---------- */
function applyCertifications(d) {
  if (!d || !Array.isArray(d.items) || !d.items.length) return;
  const grid = $("#featured-certs-grid");
  if (!grid) return;
  grid.textContent = "";

  d.items.forEach((c, idx) => {
    const fullImg = safeMediaUrl(c.imageUrl || c.thumbUrl);
    const thumbImg = safeMediaUrl(c.thumbUrl || c.imageUrl);
    if (!c.title || !fullImg) return;

    const num = pad2(idx + 1);
    const id = c.id || ("cert-item-" + (idx + 1));
    const cat = ["honor", "oracle", "hackathon"].includes(c.category) ? c.category : "hackathon";
    const isFlagship = idx === 0;
    const isPair = idx === 1 || idx === 2;
    const cardCls = [
      "card", "card--interactive", "card--sheen", "cert", "is-revealed",
      isFlagship ? "cert--winner cert--flagship" : "",
      isPair ? "cert--pair" : ""
    ].filter(Boolean).join(" ");

    const kickerCls = c.kickerTone === "gold" ? "cert__kicker cert__kicker--gold"
      : c.kickerTone === "accent" ? "cert__kicker cert__kicker--accent" : "cert__kicker";

    const kickerKids = [];
    if (cat === "oracle") kickerKids.push(icon("shield-check", "cert__shield"));
    kickerKids.push(c.kicker || (cat === "oracle" ? "Oracle Certified" : cat === "honor" ? "Honor" : "Hackathon"));

    const infoChildren = [
      el("div", { class: "cert__head" }, [
        el("span", { class: kickerCls }, kickerKids),
        el("span", { class: "cert__num", "aria-hidden": "true", text: num })
      ]),
      el("h3", { class: "cert__title", text: c.title })
    ];

    if (isFlagship) {
      if (c.summary) infoChildren.push(el("p", { class: "cert__summary", text: c.summary }));
      infoChildren.push(el("div", { class: "cert__foot" }, [
        el("p", { class: "cert__meta" }, [el("span", { text: c.issuer || "" }), el("time", { text: c.date || "" })]),
        el("button", { class: "cert__inspect-link", type: "button", "data-lightbox-open": id }, [
          "Inspect Certificate", icon("arrow-up-right")
        ])
      ]));
    } else {
      infoChildren.push(el("p", { class: "cert__meta" }, [
        el("span", { text: c.issuer || "" }),
        el("time", { text: c.date || "" })
      ]));
    }

    grid.appendChild(el("li", {
      class: cardCls,
      id,
      "data-category": cat,
      "data-cert": true,
      "data-title": c.title,
      "data-issuer": c.issuer || "",
      "data-date": c.date || "",
      "data-full": fullImg
    }, [
      el("button", { class: "cert__thumb", type: "button", "aria-label": `View certificate: ${c.title}` }, [
        el("span", { class: "cert__mat" }, [
          el("img", { src: thumbImg, alt: "", width: "480", height: "350", decoding: "async" })
        ]),
        el("span", { class: "cert__overlay", "aria-hidden": "true" }, [icon("zoom-in"), " Inspect Full Size"])
      ]),
      el("div", { class: isFlagship ? "cert__info cert__info--flagship" : "cert__info" }, infoChildren)
    ]));
  });

  if (window.__portfolio && window.__portfolio.refreshFilter) {
    window.__portfolio.refreshFilter("featured-certs-grid");
  }
}

/* ---------- Public API ---------- */
const APPLIERS = {
  brand: applyBrand,
  hero: applyHero,
  about: applyAbout,
  contact: applyContact,
  achievements: applyAchievements,
  experience: applyExperience,
  projects: applyProjects,
  skills: applySkills,
  certifications: applyCertifications
};

const PUBLIC_SITE_DOCS = [
  "brand", "hero", "about", "contact",
  "achievements", "experience", "projects", "skills", "certifications"
];

let started = false;
export function initCMS() {
  if (started || !db) {
    if (!db) throw new Error("Firestore unavailable");
    return;
  }
  started = true;

  // Subscribe to each public `site_v2/{docId}` directly (never querying private `settings`),
  // so Firestore security rule `docId != "settings" || isAdmin()` ALWAYS allows public real-time reads!
  PUBLIC_SITE_DOCS.forEach((docId) => {
    const fn = APPLIERS[docId];
    if (!fn) return;
    onSnapshot(doc(db, "site_v2", docId), (snap) => {
      if (!snap.exists()) return;
      try { fn(snap.data()); } catch (e) { console.debug("[portfolio] cms apply:", docId, e && e.message); }
    }, (err) => {
      console.debug("[portfolio] site_v2/" + docId + ":", err && err.message);
    });
  });
}

/** Stores a contact message in Firestore `messages` & links sender identity to Analytics v2. */
export function sendMessage({ name, email, message }) {
  if (!db) return Promise.reject(new Error("Firestore unavailable"));
  const cleanName = String(name || "").trim().slice(0, 80);
  const cleanEmail = String(email || "").trim().slice(0, 120);
  const cleanMsg = String(message || "").trim().slice(0, 3000);

  if (window.__portfolio && typeof window.__portfolio.linkVisitorIdentity === "function") {
    try { window.__portfolio.linkVisitorIdentity(cleanName, cleanEmail); } catch (e) { }
  }

  return addDoc(collection(db, "messages"), {
    name: cleanName,
    email: cleanEmail,
    message: cleanMsg,
    read: false,
    source: "portfolio",
    timestamp: serverTimestamp(),
    createdAtMs: Date.now()
  });
}
