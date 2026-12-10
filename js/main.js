/* ==========================================================================
   Lokesh M — Portfolio v3.0 · main.js
   Readable source. Pages load js/main.min.js (minified).
   Vanilla JS, zero external dependencies, loaded with `defer`.
   Clean, fast, purposeful interactions only:
     - Strict Default Dark Mode + localStorage theme toggle
     - Scroll progress bar, scrolled header state, back-to-top
     - Accessible focus-trapped mobile drawer (Escape, inert background)
     - IntersectionObserver active nav & subtle scroll reveal + counters
     - Category filters (Skills & Projects)
     - Native <dialog> certificate lightbox with keyboard arrows
     - GitHub repositories loader with session cache & rate-limit fallback
     - Click-to-copy email toast, validated contact form (Firestore + Formspree)
     - Lazy-loaded, ad-blocker-safe Firebase CMS & visitor analytics
   ========================================================================== */
(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var ICONS = (doc.querySelector('meta[name="icons-path"]') || {}).content || 'image/icons.svg';

  function $(sel, ctx) { return (ctx || doc).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); }

  function icon(name, extraClass) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = doc.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'icon' + (extraClass ? ' ' + extraClass : ''));
    svg.setAttribute('aria-hidden', 'true');
    var use = doc.createElementNS(ns, 'use');
    use.setAttribute('href', ICONS + '#i-' + name);
    svg.appendChild(use);
    return svg;
  }

  function el(tag, props, children) {
    var node = doc.createElement(tag);
    if (props) {
      Object.keys(props).forEach(function (key) {
        var val = props[key];
        if (val == null || val === false) return;
        if (key === 'class') node.className = val;
        else if (key === 'text') node.textContent = val;
        else node.setAttribute(key, val === true ? '' : val);
      });
    }
    (children || []).forEach(function (child) {
      if (child == null) return;
      node.appendChild(typeof child === 'string' ? doc.createTextNode(child) : child);
    });
    return node;
  }

  function safeUrl(url) {
    if (typeof url !== 'string' || !url.trim()) return '';
    try {
      var u = new URL(url, location.href);
      return /^(https?:|mailto:)$/.test(u.protocol) ? u.href : '';
    } catch (e) { return ''; }
  }

  var toastTimer;
  function toast(message) {
    var t = $('#toast');
    if (!t) return;
    t.textContent = message;
    t.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('is-visible'); }, 3200);
  }

  function onIdle(fn, timeout) {
    if ('requestIdleCallback' in window) requestIdleCallback(fn, { timeout: timeout || 2500 });
    else setTimeout(fn, 1);
  }

  window.__portfolio = { el: el, icon: icon, safeUrl: safeUrl, toast: toast };

  /* ---------- 1. Theme Toggle (Always defaults to Dark Mode) ---------- */
  function initTheme() {
    var btn = $('.theme-toggle');
    if (!btn) return;
    function sync() {
      var isLight = root.getAttribute('data-theme') === 'light';
      btn.setAttribute('aria-label', isLight ? 'Switch to dark theme' : 'Switch to light theme');
      btn.setAttribute('aria-pressed', String(isLight));
      $$('meta[name="theme-color"]').forEach(function (m) {
        m.setAttribute('content', isLight ? '#faf9f6' : '#0b0b0d');
        m.removeAttribute('media');
      });
    }
    btn.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('theme', next); } catch (e) { }
      sync();
    });
    sync();
  }

  /* ---------- 2. Scroll UI (header, progress bar, back-to-top) ---------- */
  function initScrollUI() {
    var header = $('.site-header');
    var bar = $('.scroll-progress');
    var toTop = $('.to-top');
    var ticking = false;

    function update() {
      ticking = false;
      var y = window.scrollY || root.scrollTop;
      var max = root.scrollHeight - window.innerHeight;
      if (header) header.classList.toggle('is-scrolled', y > 8);
      if (bar) bar.style.setProperty('--progress', max > 0 ? Math.min(y / max, 1).toFixed(4) : 0);
      if (toTop) toTop.classList.toggle('is-visible', y > 600);
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();

    if (toTop) {
      toTop.addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
        var brand = $('.site-header .brand');
        if (brand) brand.focus({ preventScroll: true });
      });
    }
  }

  /* ---------- 3. Accessible Mobile Menu ---------- */
  function initMobileMenu() {
    var toggle = $('.menu-toggle');
    var panel = $('#mobile-menu');
    if (!toggle || !panel) return;
    var main = $('#main');
    var footer = $('.site-footer');
    var desktop = window.matchMedia('(min-width: 68em)');

    function focusables() {
      return [toggle].concat($$('a[href], button:not([disabled])', panel));
    }

    function setOpen(open, restoreFocus) {
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      panel.classList.toggle('is-open', open);
      doc.body.classList.toggle('menu-open', open);
      [main, footer].forEach(function (region) {
        if (!region) return;
        if (open) region.setAttribute('inert', ''); else region.removeAttribute('inert');
      });
      if (open) {
        var first = $('a', panel);
        if (first) first.focus();
      } else if (restoreFocus) {
        toggle.focus();
      }
    }

    toggle.addEventListener('click', function () {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true', true);
    });
    panel.addEventListener('click', function (e) {
      if (e.target.closest('a')) setOpen(false, false);
    });
    doc.addEventListener('keydown', function (e) {
      if (toggle.getAttribute('aria-expanded') !== 'true') return;
      if (e.key === 'Escape') {
        setOpen(false, true);
      } else if (e.key === 'Tab') {
        var items = focusables();
        var first = items[0];
        var last = items[items.length - 1];
        if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    var onDesktop = function (e) { if (e.matches) setOpen(false, false); };
    if (desktop.addEventListener) desktop.addEventListener('change', onDesktop);
  }

  /* ---------- 4. Active Nav Link Highlight ---------- */
  function initActiveNav() {
    var links = $$('.nav__link, .mobile-menu__link');
    if (!links.length || !('IntersectionObserver' in window)) return;
    var byId = {};
    links.forEach(function (a) {
      var id = (a.getAttribute('href') || '').slice(1);
      if (!id) return;
      (byId[id] = byId[id] || []).push(a);
    });
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        links.forEach(function (a) { a.removeAttribute('aria-current'); });
        (byId[entry.target.id] || []).forEach(function (a) { a.setAttribute('aria-current', 'true'); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main section[id]').forEach(function (s) { observer.observe(s); });
  }

  /* ---------- 5. Subtle Scroll Reveal ---------- */
  function initReveal() {
    var items = $$('[data-reveal]');
    if (!items.length) return;
    if (!('IntersectionObserver' in window) || reduceMotion.matches) {
      items.forEach(function (n) { n.classList.add('is-revealed'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.05 });
    items.forEach(function (n) { io.observe(n); });
    window.__portfolio.observeReveal = function (n) { io.observe(n); };
  }

  /* ---------- 6. Category Filters ---------- */
  function applyFilter(bar, value) {
    var grid = doc.getElementById(bar.getAttribute('data-filter-for'));
    if (!grid) return;
    $$('.filter-bar__btn', bar).forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-filter') === value));
    });
    var shown = 0;
    $$(':scope > li', grid).forEach(function (item) {
      var match = value === 'all' || item.getAttribute('data-category') === value;
      item.hidden = !match;
      if (match) {
        item.classList.add('is-revealed');
        shown++;
      }
    });
    grid.setAttribute('data-count', shown);
  }

  function initFilters() {
    $$('.filter-bar[data-filter-for]').forEach(function (bar) {
      bar.addEventListener('click', function (e) {
        var btn = e.target.closest('.filter-bar__btn');
        if (btn) applyFilter(bar, btn.getAttribute('data-filter'));
      });
    });
    window.__portfolio.refreshFilter = function (gridId) {
      var bar = $('.filter-bar[data-filter-for="' + gridId + '"]');
      if (!bar) return;
      var active = $('.filter-bar__btn[aria-pressed="true"]', bar);
      applyFilter(bar, active ? active.getAttribute('data-filter') : 'all');
    };
  }

  /* ---------- 7. Certificate Lightbox ---------- */
  function initCertificates() {
    var dialog = $('#lightbox');
    if (!dialog) return;
    var img = $('#lightbox-img');
    var title = $('#lightbox-title');
    var meta = $('#lightbox-meta');
    var count = $('#lightbox-count');
    var list = [];
    var index = 0;
    var opener = null;

    function render() {
      var item = list[index];
      if (!item) return;
      var t = item.getAttribute('data-title') || 'Certificate';
      title.textContent = t;
      meta.textContent = [item.getAttribute('data-issuer'), item.getAttribute('data-date')].filter(Boolean).join(' · ');
      img.alt = 'Certificate: ' + t;
      img.removeAttribute('width');
      img.removeAttribute('height');
      img.src = item.getAttribute('data-full');
      count.textContent = 'Certificate ' + (index + 1) + ' of ' + list.length;
    }

    function open(item) {
      list = $$('[data-cert]');
      index = Math.max(0, list.indexOf(item));
      opener = doc.activeElement;
      render();
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    }

    function close() {
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
    }

    function step(delta) {
      if (!list.length) return;
      index = (index + delta + list.length) % list.length;
      render();
    }

    doc.addEventListener('click', function (e) {
      var thumb = e.target.closest('.cert__thumb');
      if (thumb) return open(thumb.closest('[data-cert]'));
      var trigger = e.target.closest('[data-lightbox-open]');
      if (trigger) {
        var target = doc.getElementById(trigger.getAttribute('data-lightbox-open'));
        if (target) open(target);
      }
    });
    $('[data-lightbox-close]', dialog).addEventListener('click', close);
    $('[data-lightbox-prev]', dialog).addEventListener('click', function () { step(-1); });
    $('[data-lightbox-next]', dialog).addEventListener('click', function () { step(1); });
    dialog.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === 'ArrowRight') step(1);
    });
    dialog.addEventListener('click', function (e) { if (e.target === dialog) close(); });
    dialog.addEventListener('close', function () { if (opener && opener.focus) opener.focus(); });
  }

  /* ---------- 8. GitHub Repositories Drawer ---------- */
  function initGithubProjects() {
    var btn = $('#load-more-projects');
    var box = $('#more-projects-container');
    var grid = $('#more-projects-grid');
    var status = $('#more-projects-status');
    if (!btn || !box || !grid) return;
    var USER = 'lokeshloki65';

    function featuredRepos() {
      var names = {};
      $$('#projects-grid a[href*="github.com/"]').forEach(function (a) {
        var m = a.href.match(/github\.com\/[^/]+\/([^/?#]+)/i);
        if (m) names[m[1].toLowerCase()] = true;
      });
      return names;
    }

    function card(repo) {
      var url = safeUrl(repo.html_url);
      var live = safeUrl(repo.homepage);
      var links = [
        el('a', { class: 'text-link', href: url, target: '_blank', rel: 'noopener noreferrer' }, [
          'GitHub', icon('arrow-up-right'), el('span', { class: 'sr-only', text: ': ' + repo.name + ' (opens in a new tab)' })
        ])
      ];
      if (live) {
        links.unshift(el('a', { class: 'text-link', href: live, target: '_blank', rel: 'noopener noreferrer' }, [
          'Live Site', icon('arrow-up-right'), el('span', { class: 'sr-only', text: ': ' + repo.name + ' (opens in a new tab)' })
        ]));
      }
      return el('li', { class: 'project' }, [
        el('article', { class: 'card project__card' }, [
          el('div', { class: 'card__body' }, [
            el('h4', { class: 'card__title', text: repo.name }),
            el('p', { class: 'card__text', text: repo.description || 'No description available.' }),
            el('p', { class: 'project__stats' }, [
              el('span', null, [icon('code'), repo.language || 'Code']),
              el('span', null, [icon('star'), String(repo.stargazers_count || 0)]),
              el('span', null, [icon('git-fork'), String(repo.forks_count || 0)])
            ]),
            el('div', { class: 'project__links' }, links)
          ])
        ])
      ]);
    }

    function render(repos) {
      var skip = featuredRepos();
      var list = repos.filter(function (r) { return !r.fork && !skip[r.name.toLowerCase()]; })
        .sort(function (a, b) { return new Date(b.updated_at) - new Date(a.updated_at); });
      grid.textContent = '';
      if (!list.length) { status.textContent = 'No additional repositories found.'; return; }
      status.textContent = list.length + ' additional repositories, sorted by most recently updated.';
      var frag = doc.createDocumentFragment();
      list.forEach(function (r) { frag.appendChild(card(r)); });
      grid.appendChild(frag);
    }

    btn.addEventListener('click', function () {
      box.hidden = false;
      btn.disabled = true;
      status.textContent = 'Loading repositories from GitHub…';
      grid.textContent = '';
      for (var i = 0; i < 3; i++) grid.appendChild(el('li', { class: 'skeleton', 'aria-hidden': 'true' }));

      var cached = null;
      try { cached = JSON.parse(sessionStorage.getItem('gh-repos') || 'null'); } catch (e) { }
      var request = cached ? Promise.resolve(cached) :
        fetch('https://api.github.com/users/' + USER + '/repos?sort=updated&per_page=100', {
          headers: { Accept: 'application/vnd.github+json' }
        }).then(function (r) {
          if (!r.ok) throw new Error(r.status === 403 ? 'GitHub rate limit reached' : 'GitHub error ' + r.status);
          return r.json();
        });

      request.then(function (repos) {
        try { sessionStorage.setItem('gh-repos', JSON.stringify(repos)); } catch (e) { }
        render(repos);
        btn.closest('.section-cta').hidden = true;
      }).catch(function (err) {
        grid.textContent = '';
        status.textContent = 'Couldn\u2019t load repositories (' + err.message + '). ';
        status.appendChild(el('a', { href: 'https://github.com/' + USER + '?tab=repositories', target: '_blank', rel: 'noopener noreferrer', text: 'Open GitHub profile' }));
        btn.disabled = false;
      });
    });
  }

  /* ---------- 9. Click-to-Copy ---------- */
  function initCopy() {
    doc.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-copy]');
      if (!btn) return;
      var text = btn.getAttribute('data-copy');
      var done = function () { toast('Copied: ' + text); };
      var legacyCopy = function () {
        var ta = el('textarea', { readonly: true, class: 'sr-only' });
        ta.value = text;
        doc.body.appendChild(ta);
        ta.select();
        try { doc.execCommand('copy'); done(); } catch (err) { toast(text); }
        ta.remove();
      };
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(done, legacyCopy);
      } else {
        legacyCopy();
      }
    });
  }

  /* ---------- 10. Lazy Firebase CMS + Tracking ---------- */
  var cmsPromise = null;
  function loadCms() {
    if (!cmsPromise) {
      cmsPromise = import('./cms.js').then(function (mod) {
        mod.initCMS();
        return mod;
      }).catch(function (err) {
        console.debug('[portfolio] CMS unavailable:', err && err.message);
        return null;
      });
    }
    return cmsPromise;
  }

  function initLazyFirebase() {
    var started = false;
    function start() {
      if (started) return;
      started = true;
      loadCms();
      import('./tracking.js').then(function (m) { m.startTracking(); })
        .catch(function (err) { console.debug('[portfolio] tracking unavailable:', err && err.message); });
    }
    ['pointerdown', 'keydown', 'touchstart', 'scroll'].forEach(function (type) {
      window.addEventListener(type, start, { once: true, passive: true });
    });
    window.addEventListener('load', function () {
      setTimeout(function () { onIdle(start, 4000); }, 9000);
    });
  }

  /* ---------- 11. Validated Contact Form ---------- */
  function initContactForm() {
    var form = $('#contact-form');
    if (!form) return;
    var status = $('#contact-status');
    var submit = $('.contact__submit', form);
    var label = $('.contact__submit-label', form);
    var messages = {
      name: { valueMissing: 'Please enter your name.', tooShort: 'Name looks too short.' },
      email: { valueMissing: 'Please enter your email.', typeMismatch: 'Please enter a valid email address.' },
      message: { valueMissing: 'Please write a message.', tooShort: 'Please write at least 10 characters.' }
    };

    function validateField(input) {
      var wrap = input.closest('.field');
      var err = doc.getElementById(input.getAttribute('aria-describedby'));
      var msg = '';
      if (!input.validity.valid) {
        var map = messages[input.name] || {};
        msg = Object.keys(map).filter(function (k) { return input.validity[k]; }).map(function (k) { return map[k]; })[0] ||
          input.validationMessage;
      }
      if (wrap) wrap.classList.toggle('field--invalid', !!msg);
      input.setAttribute('aria-invalid', String(!!msg));
      if (err) err.textContent = msg;
      return !msg;
    }

    function setStatus(type, text) {
      status.className = 'contact__status status status--' + type;
      status.textContent = '';
      status.appendChild(icon(type === 'success' ? 'circle-check' : 'circle-alert'));
      status.appendChild(el('span', { text: text }));
    }

    $$('.field__input', form).forEach(function (input) {
      input.addEventListener('blur', function () { if (input.value) validateField(input); });
      input.addEventListener('input', function () {
        if (input.getAttribute('aria-invalid') === 'true') validateField(input);
      });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var inputs = $$('.field__input', form);
      var valid = inputs.map(validateField).every(Boolean);
      if (!valid) {
        var firstBad = $('[aria-invalid="true"]', form);
        if (firstBad) firstBad.focus();
        return;
      }
      if ($('#cf-gotcha', form).value) { form.reset(); setStatus('success', 'Thanks! Your message has been sent.'); return; }

      var data = {
        name: form.elements.name.value.trim(),
        email: form.elements.email.value.trim(),
        message: form.elements.message.value.trim()
      };
      submit.disabled = true;
      label.textContent = 'Sending…';
      status.className = 'contact__status';
      status.textContent = '';

      var toFirebase = loadCms().then(function (mod) {
        if (!mod) throw new Error('unavailable');
        return mod.sendMessage(data);
      }).then(function () { return true; }, function () { return false; });

      var toFormspree = fetch(form.action, {
        method: 'POST',
        body: new FormData(form),
        headers: { Accept: 'application/json' }
      }).then(function (r) { return r.ok; }, function () { return false; });

      Promise.all([toFirebase, toFormspree]).then(function (results) {
        if (results[0] || results[1]) {
          form.reset();
          setStatus('success', 'Thanks! Your message was sent — I\u2019ll reply to ' + data.email + ' soon.');
        } else {
          setStatus('error', 'Sorry, the message couldn\u2019t be sent. Please email me directly at lokesh152005@gmail.com.');
        }
      }).finally(function () {
        submit.disabled = false;
        label.textContent = 'Send Message';
      });
    });
  }

  /* ---------- 12. Footer Year & Print Buttons ---------- */
  function initYear() {
    $$('[data-year]').forEach(function (n) {
      var y = new Date().getFullYear();
      if (y > parseInt(n.textContent, 10)) n.textContent = String(y);
    });
    $$('[data-print]').forEach(function (btn) {
      btn.addEventListener('click', function () { window.print(); });
    });
  }

  /* ---------- Boot ---------- */
  function boot() {
    initTheme();
    initScrollUI();
    initMobileMenu();
    initActiveNav();
    initReveal();
    initFilters();
    initCertificates();
    initGithubProjects();
    initCopy();
    initContactForm();
    initYear();
    if ($('#contact-form')) initLazyFirebase();
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
