// Visual Click-to-Edit Live Website Bridge (loaded ONLY when ?admin_edit=1 inside /admin Visual Editor)
// Lets Lokesh hover & click directly on ANY element on his live portfolio — including
// "Lokesh M" beside the logo, the "UI/UX / AI & FULL-STACK / WEB / SOFTWARE" roles below his Hero photo,
// Hero bio, metrics, About, Achievements, Experience, Work, Skills, Certifications, Contact & Footer —
// and edit inline or open the instant floating studio editor, saving straight to Firestore site_v2 in real time!

export function initLiveEditor() {
  if (!location.search.includes("admin_edit=1")) return;
  if (window.__liveEditorReady) return;
  window.__liveEditorReady = true;

  const style = document.createElement("style");
  style.textContent = `
    .le-target {
      position: relative;
      cursor: pointer !important;
      transition: outline-color 160ms ease, box-shadow 160ms ease;
    }
    .le-hover-box {
      position: fixed;
      z-index: 99990;
      pointer-events: none;
      border: 2px solid #14b8a6;
      border-radius: 10px;
      background: rgba(20, 184, 166, 0.08);
      box-shadow: 0 0 0 4px rgba(20, 184, 166, 0.16);
      transition: transform 120ms cubic-bezier(0.22,1,0.36,1), width 120ms ease, height 120ms ease, opacity 120ms ease;
      opacity: 0;
    }
    .le-hover-pill {
      position: absolute;
      top: -28px;
      left: 0;
      padding: 4px 10px;
      border-radius: 999px;
      background: #0d9488;
      color: #ffffff;
      font: 700 11px/1 Inter, system-ui, sans-serif;
      letter-spacing: 0.02em;
      white-space: nowrap;
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.28);
    }
    .le-inline-bar {
      position: fixed;
      z-index: 99995;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 8px;
      border-radius: 12px;
      background: #0b1220;
      color: #f8fafc;
      border: 1px solid rgba(52, 211, 153, 0.45);
      box-shadow: 0 14px 36px rgba(0, 0, 0, 0.45);
      font: 600 12px/1 Inter, system-ui, sans-serif;
    }
    .le-inline-bar button {
      border: 0;
      border-radius: 8px;
      padding: 6px 11px;
      font: 700 12px/1 Inter, system-ui, sans-serif;
      cursor: pointer;
    }
    .le-inline-bar .le-save {
      background: linear-gradient(135deg, #0d9488, #14b8a6);
      color: #fff;
    }
    .le-inline-bar .le-cancel {
      background: rgba(255, 255, 255, 0.1);
      color: #cbd5e1;
    }
    [data-le-editing="true"] {
      outline: 2px solid #34d399 !important;
      outline-offset: 4px;
      border-radius: 8px;
      background: rgba(20, 184, 166, 0.12) !important;
      cursor: text !important;
    }
    .portrait-roles {
      pointer-events: auto !important;
      cursor: pointer !important;
    }
  `;
  document.head.appendChild(style);

  // Floating hover box
  const hoverBox = document.createElement("div");
  hoverBox.className = "le-hover-box";
  const hoverPill = document.createElement("span");
  hoverPill.className = "le-hover-pill";
  hoverBox.appendChild(hoverPill);
  document.body.appendChild(hoverBox);

  // Ordered mapping from clicked DOM target -> Admin Studio action (or direct inline text patch)
  const TARGETS = [
    { sel: ".site-header .brand, .site-footer .brand", label: "Edit Brand Name & Tagline", action: "brand", inline: false },
    { sel: "[data-portrait-roles], [data-role-flip]", label: "Edit Photo Roles (UI/UX · Full-Stack · Web · Software)", action: "hero-roles", inline: false },
    { sel: '[data-cms="home-title"]', label: "Edit Hero Name", action: "brand", inline: false },
    { sel: ".hero__role-tail", label: "Edit Role Tagline (Inline)", action: "inline", doc: "hero", field: "roleTail", inline: true },
    { sel: '[data-cms="home-desc"]', label: "Edit Hero Bio (Inline)", action: "inline", doc: "hero", field: "lede", inline: true },
    { sel: "#tech-stats", label: "Edit 4 Hero Metrics", action: "hero", inline: false },
    { sel: "#about-title, #about .section-lede, .about__quote, #about-text, .about__photo", label: "Edit About Section & Portrait", action: "about", inline: false },
    { sel: ".award-stack__item", label: "Edit Achievement Milestone", action: "achievement-item", inline: false },
    { sel: ".timeline__item", label: "Edit Experience / Education", action: "experience-item", inline: false },
    { sel: ".work-slide", label: "Edit Project Card & Image", action: "project-item", inline: false },
    { sel: "#skills-grid .skill", label: "Edit Technical Skill", action: "skill-item", inline: false },
    { sel: "#featured-certs-grid .cert", label: "Edit Certification & Position", action: "cert-item", inline: false },
    { sel: "#contact-title", label: "Edit Contact Headline", action: "contact", inline: false },
    { sel: ".contact__lede", label: "Edit Contact Intro (Inline)", action: "inline", doc: "contact", field: "lede", inline: true },
    { sel: ".contact__dock, .contact__hire-bar, .socials, .site-footer__links--contact", label: "Edit Email, Phone & Social Links", action: "contact", inline: false },
    { sel: ".site-footer__brand > p", label: "Edit Footer Bio (Inline)", action: "inline", doc: "brand", field: "footerBio", inline: true }
  ];

  function resolveTarget(node) {
    if (!node || !node.closest) return null;
    for (const cfg of TARGETS) {
      const hit = node.closest(cfg.sel);
      if (hit) return { el: hit, cfg };
    }
    return null;
  }

  let activeInline = null;

  function closeInline(restore = true) {
    if (!activeInline) return;
    const { el, origText, bar } = activeInline;
    el.removeAttribute("contenteditable");
    el.removeAttribute("data-le-editing");
    if (restore) el.textContent = origText;
    bar.remove();
    activeInline = null;
  }

  function startInline(el, cfg) {
    closeInline(true);
    const origText = el.textContent.trim();
    el.setAttribute("contenteditable", "true");
    el.setAttribute("data-le-editing", "true");
    el.focus();

    const bar = document.createElement("div");
    bar.className = "le-inline-bar";
    const info = document.createElement("span");
    info.textContent = "Editing live";
    const saveBtn = document.createElement("button");
    saveBtn.type = "button";
    saveBtn.className = "le-save";
    saveBtn.textContent = "✓ Save Live";
    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.className = "le-cancel";
    cancelBtn.textContent = "Cancel";
    bar.append(info, saveBtn, cancelBtn);
    document.body.appendChild(bar);

    const place = () => {
      const r = el.getBoundingClientRect();
      bar.style.left = Math.max(12, Math.min(window.innerWidth - 230, r.left)) + "px";
      bar.style.top = Math.max(12, r.top - 44) + "px";
    };
    place();

    saveBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const val = el.textContent.trim();
      window.parent.postMessage({
        type: "portfolio-live-inline-save",
        doc: cfg.doc,
        field: cfg.field,
        value: val
      }, location.origin);
      closeInline(false);
    });
    cancelBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      closeInline(true);
    });

    activeInline = { el, origText, bar, cfg };
  }

  function indexInParent(el, selector) {
    const parent = el.parentElement;
    if (!parent) return 0;
    return Array.from(parent.querySelectorAll(":scope > " + selector)).indexOf(el);
  }

  // Hover highlighter
  document.addEventListener("pointermove", (e) => {
    if (activeInline) {
      hoverBox.style.opacity = "0";
      return;
    }
    const found = resolveTarget(e.target);
    if (!found) {
      hoverBox.style.opacity = "0";
      return;
    }
    const r = found.el.getBoundingClientRect();
    hoverBox.style.opacity = "1";
    hoverBox.style.transform = `translate3d(${Math.round(r.left - 4)}px, ${Math.round(r.top - 4)}px, 0)`;
    hoverBox.style.width = Math.round(r.width + 8) + "px";
    hoverBox.style.height = Math.round(r.height + 8) + "px";
    hoverPill.textContent = "✎ " + found.cfg.label;
    hoverPill.style.top = r.top < 36 ? (Math.round(r.height + 10) + "px") : "-28px";
  }, { passive: true });

  document.addEventListener("scroll", () => {
    hoverBox.style.opacity = "0";
  }, { passive: true });

  // Intercept clicks in Live Edit Mode so clicking ANY element edits it immediately instead of navigating away!
  document.addEventListener("click", (e) => {
    if (e.target.closest && e.target.closest(".le-inline-bar")) return;
    if (activeInline && activeInline.el.contains(e.target)) return;

    // Allow theme toggle & nav section jumps in preview if user clicks top nav links
    if (e.target.closest && (e.target.closest(".theme-toggle") || e.target.closest(".nav__link"))) return;

    const found = resolveTarget(e.target);
    if (!found) return;

    e.preventDefault();
    e.stopPropagation();
    hoverBox.style.opacity = "0";

    if (found.cfg.inline) {
      startInline(found.el, found.cfg);
      return;
    }

    let idx = -1;
    if (found.cfg.action === "achievement-item") idx = indexInParent(found.el, ".award-stack__item");
    else if (found.cfg.action === "experience-item") idx = indexInParent(found.el, ".timeline__item");
    else if (found.cfg.action === "project-item") idx = indexInParent(found.el, ".work-slide");
    else if (found.cfg.action === "skill-item") idx = indexInParent(found.el, ".skill");
    else if (found.cfg.action === "cert-item") idx = indexInParent(found.el, ".cert");

    window.parent.postMessage({
      type: "portfolio-live-edit",
      action: found.cfg.action,
      index: idx
    }, location.origin);
  }, true);

  // Sync theme commands from parent /admin studio
  window.addEventListener("message", (e) => {
    if (e.origin !== location.origin || !e.data) return;
    if (e.data.type === "portfolio-set-theme" && (e.data.theme === "light" || e.data.theme === "dark")) {
      document.documentElement.setAttribute("data-theme", e.data.theme);
    }
    if (e.data.type === "portfolio-scroll-section" && e.data.sectionId) {
      const target = document.getElementById(e.data.sectionId);
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });

  window.parent.postMessage({ type: "portfolio-live-editor-ready" }, location.origin);
}
