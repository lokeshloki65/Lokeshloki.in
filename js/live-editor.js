// Visual Click-to-Edit Live Website Bridge (loaded ONLY inside /admin Visual Live Editor iframe)
// Hover & click ANY element on the live portfolio — Header "Lokesh M", Hero roles below photo
// ("Full Stack Developer"), Hero Bio, Metrics, About, Footer giant "LOKESH M" wordmark, Copyright,
// Achievements, Experience, Projects, Skills, Certifications & Contact — edit directly and Save Live!

export function initLiveEditor() {
  if (!(location.search || "").includes("admin_edit=1")) return;
  if (window.__liveEditorReady) return;
  window.__liveEditorReady = true;

  const style = document.createElement("style");
  style.textContent = `
    .le-hover-box {
      position: fixed;
      z-index: 99990;
      pointer-events: none;
      border: 2px solid #0d9488;
      border-radius: 10px;
      background: rgba(13, 148, 136, 0.08);
      box-shadow: 0 0 0 3px rgba(13, 148, 136, 0.14);
      transition: transform 110ms cubic-bezier(0.22,1,0.36,1), width 110ms ease, height 110ms ease, opacity 110ms ease;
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
      white-space: nowrap;
      box-shadow: 0 6px 16px rgba(0, 0, 0, 0.22);
    }
    .le-inline-dock {
      position: fixed;
      left: 50%;
      bottom: 18px;
      transform: translateX(-50%);
      z-index: 99999;
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 8px 10px 8px 14px;
      border-radius: 999px;
      background: #0b1220;
      color: #f8fafc;
      border: 1px solid rgba(255, 255, 255, 0.16);
      box-shadow: 0 18px 44px rgba(0, 0, 0, 0.42);
      font: 600 12.5px/1 Inter, system-ui, sans-serif;
      max-width: calc(100vw - 24px);
    }
    .le-inline-dock button {
      border: 0;
      border-radius: 999px;
      padding: 8px 14px;
      font: 700 12px/1 Inter, system-ui, sans-serif;
      cursor: pointer;
      transition: transform 150ms ease, opacity 150ms ease;
    }
    .le-inline-dock button:active { transform: scale(0.96); }
    .le-inline-dock .le-save { background: #0d9488; color: #fff; }
    .le-inline-dock .le-cancel { background: rgba(255, 255, 255, 0.12); color: #e2e8f0; }
    [data-le-editing="true"] {
      outline: 2px solid #0d9488 !important;
      outline-offset: 6px;
      border-radius: 8px;
      background: rgba(13, 148, 136, 0.1) !important;
      cursor: text !important;
      user-select: text !important;
      -webkit-user-select: text !important;
      caret-color: #0d9488;
    }
    .site-footer__wordmark[data-le-editing="true"],
    .about__wordmark[data-le-editing="true"] {
      color: var(--ink, #0d9488) !important;
      -webkit-text-fill-color: currentColor !important;
    }
    .portrait-roles,
    .site-footer__wordmark,
    .about__wordmark {
      pointer-events: auto !important;
      cursor: pointer !important;
    }
  `;
  document.head.appendChild(style);

  const hoverBox = document.createElement("div");
  hoverBox.className = "le-hover-box";
  const hoverPill = document.createElement("span");
  hoverPill.className = "le-hover-pill";
  hoverBox.appendChild(hoverPill);
  document.body.appendChild(hoverBox);

  const TARGETS = [
    { sel: ".site-footer__wordmark", label: "Click to edit Footer Wordmark (LOKESH M)", action: "inline", doc: "brand", field: "footerWordmark", inline: true },
    { sel: ".about__wordmark", label: "Click to edit About Wordmark (LOKESH M)", action: "inline", doc: "brand", field: "aboutWordmark", inline: true },
    { sel: ".site-footer__bottom p", label: "Click to edit Copyright", action: "inline", doc: "brand", field: "copyright", inline: true },
    { sel: ".site-footer__brand > p", label: "Click to edit Footer Bio", action: "inline", doc: "brand", field: "footerBio", inline: true },
    { sel: ".site-header .brand, .site-footer .brand", label: "Click to edit Brand Name & Tagline", action: "brand", inline: false },
    { sel: "[data-portrait-roles], [data-role-flip]", label: "Click to edit Roles Below Photo (Full Stack Developer)", action: "hero-roles", inline: false },
    { sel: '[data-cms="home-title"]', label: "Click to edit Hero Name", action: "brand", inline: false },
    { sel: ".hero__role-tail", label: "Click to edit Role Tagline", action: "inline", doc: "hero", field: "roleTail", inline: true },
    { sel: '[data-cms="home-desc"]', label: "Click to edit Hero Bio", action: "inline", doc: "hero", field: "lede", inline: true },
    { sel: "#tech-stats", label: "Click to edit 4 Hero Metrics", action: "hero", inline: false },
    { sel: ".about__quote", label: "Click to edit About Quote", action: "inline", doc: "about", field: "quote", inline: true },
    { sel: "#about-title, #about .section-lede, #about-text, .about__photo", label: "Click to edit About Section & Photo", action: "about", inline: false },
    { sel: ".award-stack__item", label: "Click to edit Achievement Card", action: "achievement-item", inline: false },
    { sel: ".timeline__item", label: "Click to edit Experience / Education", action: "experience-item", inline: false },
    { sel: ".work-slide", label: "Click to edit Project Card & Image", action: "project-item", inline: false },
    { sel: "#skills-grid .skill", label: "Click to edit Skill", action: "skill-item", inline: false },
    { sel: "#featured-certs-grid .cert", label: "Click to edit Certification & Order", action: "cert-item", inline: false },
    { sel: "#contact-title", label: "Click to edit Contact Headline", action: "contact", inline: false },
    { sel: ".contact__lede", label: "Click to edit Contact Intro", action: "inline", doc: "contact", field: "lede", inline: true },
    { sel: ".contact__dock, .contact__hire-bar, .socials, .site-footer__links--contact", label: "Click to edit Email, Phone & Socials", action: "contact", inline: false }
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
    const { el, origHtml, bar, onKey, hadAriaHidden } = activeInline;
    if (onKey) el.removeEventListener("keydown", onKey);
    el.removeAttribute("contenteditable");
    el.removeAttribute("data-le-editing");
    if (hadAriaHidden !== null) el.setAttribute("aria-hidden", hadAriaHidden);
    if (restore) el.innerHTML = origHtml;
    bar.remove();
    activeInline = null;
  }

  function startInline(el, cfg) {
    closeInline(true);
    const origHtml = el.innerHTML;
    const hadAriaHidden = el.getAttribute("aria-hidden");
    if (hadAriaHidden !== null) el.removeAttribute("aria-hidden");
    const plain = el.textContent.replace(/\s+/g, " ").trim().replace(/^©\s*\d{4}\s*/, "");
    el.setAttribute("contenteditable", "true");
    el.setAttribute("data-le-editing", "true");
    if (cfg.field === "footerWordmark" || cfg.field === "aboutWordmark" || cfg.field === "copyright") {
      el.textContent = plain;
    }
    el.focus();

    // Place a clean bottom-center floating dock so it NEVER covers the text you are typing!
    const bar = document.createElement("div");
    bar.className = "le-inline-dock";
    const info = document.createElement("span");
    info.textContent = "Editing live — type directly on page";
    const saveBtn = document.createElement("button");
    saveBtn.type = "button";
    saveBtn.className = "le-save";
    saveBtn.textContent = "Save Live";
    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.className = "le-cancel";
    cancelBtn.textContent = "Cancel";
    bar.append(info, saveBtn, cancelBtn);
    document.body.appendChild(bar);

    const commit = () => {
      const val = el.textContent.replace(/\s+/g, " ").trim();
      window.parent.postMessage({
        type: "portfolio-live-inline-save",
        doc: cfg.doc,
        field: cfg.field,
        value: val
      }, location.origin);
      closeInline(false);
    };

    const singleLine = ["footerWordmark", "aboutWordmark", "copyright", "roleTail"].includes(cfg.field);
    const onKey = (ev) => {
      if (ev.key === "Escape") {
        ev.preventDefault();
        closeInline(true);
      } else if (ev.key === "Enter" && singleLine) {
        ev.preventDefault();
        commit();
      }
    };
    el.addEventListener("keydown", onKey);

    saveBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      commit();
    });
    cancelBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      closeInline(true);
    });

    activeInline = { el, origHtml, bar, cfg, onKey, hadAriaHidden };
  }

  function indexInParent(el, selector) {
    const parent = el.parentElement;
    if (!parent) return 0;
    return Array.from(parent.querySelectorAll(":scope > " + selector)).indexOf(el);
  }

  document.addEventListener("pointermove", (e) => {
    if (activeInline) { hoverBox.style.opacity = "0"; return; }
    const found = resolveTarget(e.target);
    if (!found) { hoverBox.style.opacity = "0"; return; }
    const r = found.el.getBoundingClientRect();
    hoverBox.style.opacity = "1";
    hoverBox.style.transform = `translate3d(${Math.round(r.left - 4)}px, ${Math.round(r.top - 4)}px, 0)`;
    hoverBox.style.width = Math.round(r.width + 8) + "px";
    hoverBox.style.height = Math.round(r.height + 8) + "px";
    hoverPill.textContent = found.cfg.label;
    hoverPill.style.top = r.top < 36 ? (Math.round(r.height + 10) + "px") : "-28px";
  }, { passive: true });

  document.addEventListener("scroll", () => { hoverBox.style.opacity = "0"; }, { passive: true });

  document.addEventListener("click", (e) => {
    if (e.target.closest && e.target.closest(".le-inline-dock")) return;
    if (activeInline && activeInline.el.contains(e.target)) return;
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

  window.addEventListener("message", (e) => {
    if (e.origin !== location.origin || !e.data) return;
    if (e.data.type === "portfolio-set-theme" && (e.data.theme === "light" || e.data.theme === "dark")) {
      document.documentElement.setAttribute("data-theme", e.data.theme);
    }
    if (e.data.type === "portfolio-scroll-section" && e.data.sectionId) {
      const target = e.data.sectionId === "footer"
        ? document.querySelector(".site-footer")
        : document.getElementById(e.data.sectionId);
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });

  window.parent.postMessage({ type: "portfolio-live-editor-ready" }, location.origin);
}
