/* ==========================================================================
   Lokesh M — Portfolio v4.0 · MIDNIGHT × SAPPHIRE · main.js
   Readable source. Pages load js/main.min.js (minified). Vanilla JS, deferred.
   Includes:
     - Hero: pointer-following sapphire light + portrait tilt (pointer:fine,
       rAF-throttled, paused offscreen) and a GPU-only vertical role flipper
     - Sliding active-section nav indicator (transform-based)
     - Scroll-linked timeline progress rail (only while the section is near)
     - Directional card light, animated counters, staggered reveals
     - Theme toggle with View Transitions circular reveal (dark by default)
     - Projects: adaptive editorial layout after filtering + details dialog
     - Accessible focus-trapped mobile menu, certificate lightbox, resilient
       GitHub loader (timeout, TTL cache, retry), click-to-copy, validated
       contact form, and lazy ad-blocker-safe Firebase CMS + tracking.
   ========================================================================== */
(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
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

  /* ---------- 1. Hero light + portrait tilt (pointer:fine only) ----------
     One pointermove listener writes CSS variables inside a single rAF; the
     work is skipped entirely while the hero is offscreen. Transform-only. */
  function initHeroLight() {
    var hero = $('.hero');
    if (!hero || !finePointer.matches || reduceMotion.matches) return;
    var portrait = $('[data-tilt]', hero);
    var frame = portrait && $('.portrait__frame', portrait);
    var inView = true;
    var queued = false;
    var px = 0, py = 0;

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        inView = entries[0].isIntersecting;
        if (!inView) hero.classList.remove('is-lit');
      }).observe(hero);
    }

    function paint() {
      queued = false;
      var r = hero.getBoundingClientRect();
      hero.style.setProperty('--hx', (px - r.left).toFixed(0) + 'px');
      hero.style.setProperty('--hy', (py - r.top).toFixed(0) + 'px');
      if (frame) {
        var f = portrait.getBoundingClientRect();
        var nx = (px - (f.left + f.width / 2)) / (r.width / 2);
        var ny = (py - (f.top + f.height / 2)) / (r.height / 2);
        nx = Math.max(-1, Math.min(1, nx));
        ny = Math.max(-1, Math.min(1, ny));
        frame.style.setProperty('--ry', (nx * 4.2).toFixed(2) + 'deg');
        frame.style.setProperty('--rx', (-ny * 3.5).toFixed(2) + 'deg');
      }
    }

    hero.addEventListener('pointermove', function (e) {
      if (!inView) return;
      px = e.clientX; py = e.clientY;
      hero.classList.add('is-lit');
      if (!queued) { queued = true; requestAnimationFrame(paint); }
    }, { passive: true });

    hero.addEventListener('pointerleave', function () {
      hero.classList.remove('is-lit');
      if (frame) {
        frame.style.setProperty('--rx', '0deg');
        frame.style.setProperty('--ry', '0deg');
      }
    });
  }

  /* ---------- 1b. Sliding active-section nav indicator ---------- */
  function initNavIndicator() {
    var nav = $('.nav');
    var bar = nav && $('.nav__indicator', nav);
    if (!bar) return;
    var desktop = window.matchMedia('(min-width: 68em)');
    function place() {
      if (!desktop.matches) { bar.classList.remove('is-visible'); return; }
      var active = $('.nav__link[aria-current="true"]', nav);
      if (!active) { bar.classList.remove('is-visible'); return; }
      var n = nav.getBoundingClientRect();
      var a = active.getBoundingClientRect();
      bar.style.setProperty('--x', (a.left - n.left).toFixed(1) + 'px');
      bar.style.setProperty('--w', a.width.toFixed(1) + 'px');
      bar.classList.add('is-visible');
    }
    if ('MutationObserver' in window) {
      new MutationObserver(place).observe(nav, { attributes: true, subtree: true, attributeFilter: ['aria-current'] });
    }
    var t;
    window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(place, 120); }, { passive: true });
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(place);
    else requestAnimationFrame(place);
  }

  /* ---------- 1c. Scroll-linked timeline progress ---------- */
  function initTimelineProgress() {
    var wrap = $('.timeline');
    var rail = wrap && $('.timeline__progress', wrap);
    if (!rail || reduceMotion.matches || !('IntersectionObserver' in window)) {
      if (rail) rail.style.setProperty('--tp', '1');
      return;
    }
    var active = false, queued = false;
    function update() {
      queued = false;
      var r = wrap.getBoundingClientRect();
      var vh = window.innerHeight;
      var p = (vh * 0.62 - r.top) / Math.max(1, r.height);
      rail.style.setProperty('--tp', Math.max(0, Math.min(1, p)).toFixed(3));
    }
    function onScroll() {
      if (active && !queued) { queued = true; requestAnimationFrame(update); }
    }
    new IntersectionObserver(function (entries) {
      active = entries[0].isIntersecting;
      if (active) onScroll();
    }, { rootMargin: '20% 0px 20% 0px' }).observe(wrap);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
  }

  /* ---------- 1d. Project details dialog ---------- */
  function initProjectDialog() {
    var dialog = $('#project-dialog');
    if (!dialog) return;
    var opener = null;
    var title = $('#pdialog-title'), meta = $('#pdialog-meta'), text = $('#pdialog-text');
    var media = $('#pdialog-media'), features = $('#pdialog-features'), tags = $('#pdialog-tags');
    var links = $('#pdialog-links');

    function fill(card) {
      var t = $('.card__title', card);
      title.textContent = t ? t.textContent.trim() : 'Project';
      var m = $('.project__meta', card);
      meta.textContent = m ? m.textContent.trim() : '';
      var d = $('.card__text', card);
      text.textContent = d ? d.textContent.trim() : '';

      media.textContent = '';
      var img = $('.project__media img', card);
      if (img) {
        var big = el('img', { alt: img.alt, width: '800', height: '500', decoding: 'async' });
        var source = $('.project__media source', card);
        var src = img.currentSrc || img.src;
        if (source && source.srcset) {
          var last = source.srcset.split(',').pop().trim().split(' ')[0];
          if (last) src = last;
        }
        big.src = src;
        media.appendChild(big);
      }
      media.hidden = !img;

      features.textContent = '';
      $$('.project__features li', card).forEach(function (li) { features.appendChild(el('li', { text: li.textContent.trim() })); });
      $('#pdialog-features-wrap').hidden = !features.children.length;

      tags.textContent = '';
      $$('.project__tags li', card).forEach(function (li) { tags.appendChild(el('li', { class: 'chip', text: li.textContent.trim() })); });
      $('#pdialog-tags-wrap').hidden = !tags.children.length;

      links.textContent = '';
      $$('.project__links a', card).forEach(function (a) {
        var clone = a.cloneNode(true);
        clone.removeAttribute('id');
        links.appendChild(clone);
      });
    }

    doc.addEventListener('click', function (e) {
      var trigger = e.target.closest('[data-project-details]');
      if (!trigger) return;
      var card = trigger.closest('.project__card');
      if (!card) return;
      opener = trigger;
      fill(card);
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    });
    function close() {
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
    }
    $('[data-pdialog-close]', dialog).addEventListener('click', close);
    dialog.addEventListener('click', function (e) { if (e.target === dialog) close(); });
    dialog.addEventListener('close', function () { if (opener && opener.focus) opener.focus(); });
  }

  /* ---------- 1e. Adaptive editorial project layout ----------
     First visible project becomes the feature card; the rest alternate
     wide/narrow pairs, and an odd final project closes as a reversed feature. */
  function layoutProjects(grid) {
    if (!grid || grid.id !== 'projects-grid') return;
    var items = $$(':scope > li.project', grid).filter(function (li) { return !li.hidden; });
    items.forEach(function (li) { li.removeAttribute('data-layout'); });
    if (!items.length) return;
    items[0].setAttribute('data-layout', 'feature');
    var rest = items.slice(1);
    if (rest.length % 2 === 1) rest.pop().setAttribute('data-layout', 'feature-alt');
    for (var i = 0; i < rest.length; i += 2) {
      var flip = (i / 2) % 2 === 1;
      rest[i].setAttribute('data-layout', flip ? 'narrow' : 'wide');
      rest[i + 1].setAttribute('data-layout', flip ? 'wide' : 'narrow');
    }
  }

  /* ---------- 1f. Interactive About Craft Tabs ---------- */
  function initCraftTabs() {
    var list = $('[data-craft-tabs]');
    if (!list) return;
    var tabs = $$('[role="tab"]', list);
    function activate(tab, moveFocus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.setAttribute('tabindex', on ? '0' : '-1');
        var panel = doc.getElementById(t.getAttribute('aria-controls'));
        if (panel) panel.hidden = !on;
      });
      if (moveFocus) tab.focus();
    }
    list.addEventListener('click', function (e) {
      var tab = e.target.closest('[role="tab"]');
      if (tab) activate(tab, false);
    });
    list.addEventListener('keydown', function (e) {
      var idx = tabs.indexOf(doc.activeElement);
      if (idx < 0) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); activate(tabs[(idx + 1) % tabs.length], true); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); activate(tabs[(idx - 1 + tabs.length) % tabs.length], true); }
      else if (e.key === 'Home') { e.preventDefault(); activate(tabs[0], true); }
      else if (e.key === 'End') { e.preventDefault(); activate(tabs[tabs.length - 1], true); }
    });
  }

  /* ---------- 1g. Subtle Magnetic CTA Nudge (pointer:fine) ---------- */
  function initMagneticButtons() {
    if (!finePointer.matches || reduceMotion.matches) return;
    $$('.btn--magnetic').forEach(function (btn) {
      btn.addEventListener('pointermove', function (e) {
        var r = btn.getBoundingClientRect();
        var dx = ((e.clientX - (r.left + r.width / 2)) / (r.width / 2)) * 4;
        var dy = ((e.clientY - (r.top + r.height / 2)) / (r.height / 2)) * 3;
        btn.style.transform = 'translate3d(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px,0)';
      }, { passive: true });
      btn.addEventListener('pointerleave', function () {
        btn.style.transform = '';
      });
    });
  }

  /* ---------- 1h. Living Midnight × Sapphire Starfield & Shooting Stars ----------
     Offscreen-baked sky + 30fps twinkling foreground stars + graceful diagonal
     shooting stars + pointer/scroll parallax. Mounts ONLY on fx-live (0ms TBT). */
  function initSky() {
    var ambient = $('.ambient');
    if (!ambient) return;
    var canvas = $('#sky-canvas', ambient);
    if (!canvas) {
      canvas = el('canvas', { class: 'ambient__canvas', id: 'sky-canvas' });
      ambient.appendChild(canvas);
    }
    if (!canvas.getContext) return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var bgCanvas = doc.createElement('canvas');
    var bctx = bgCanvas.getContext('2d');
    var w = 0, h = 0, dpr = 1;
    var stars = [];
    var streaks = [];
    var rafId = null;
    var running = false;
    var lastDraw = 0;
    var lastTs = 0;
    var streakTimer = 2.4;
    var mx = 0, my = 0, tmx = 0, tmy = 0;
    var FRAME_MS = 32;

    function prng(seed) {
      return function () {
        seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
        var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    function makeDot(rgb) {
      var c = doc.createElement('canvas');
      c.width = 18; c.height = 18;
      var gctx = c.getContext('2d');
      var g = gctx.createRadialGradient(9, 9, 0.4, 9, 9, 9);
      g.addColorStop(0, 'rgba(' + rgb + ',1)');
      g.addColorStop(0.35, 'rgba(' + rgb + ',0.5)');
      g.addColorStop(1, 'rgba(' + rgb + ',0)');
      gctx.fillStyle = g;
      gctx.fillRect(0, 0, 18, 18);
      return c;
    }

    var darkDots = [makeDot('248,250,252'), makeDot('147,197,253'), makeDot('96,165,250'), makeDot('224,231,255')];
    var lightDots = [makeDot('37,99,235'), makeDot('59,130,246'), makeDot('96,165,250')];

    function bake() {
      var isLight = root.getAttribute('data-theme') === 'light';
      var rand = prng(20261216);
      bgCanvas.width = canvas.width;
      bgCanvas.height = canvas.height;
      bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      bctx.clearRect(0, 0, w, h);

      var count = w < 768 ? 85 : Math.min(180, Math.round((w * h) / 7800));
      var palette = isLight ? ['37,99,235', '59,130,246', '100,116,139'] : ['248,250,252', '191,219,254', '147,197,253', '224,231,255'];
      for (var i = 0; i < count; i++) {
        var x = rand() * w;
        var y = rand() * h;
        var sz = 0.8 + Math.pow(rand(), 2.4) * 1.45;
        var a = isLight ? (0.08 + rand() * 0.14) : (0.18 + rand() * 0.52);
        bctx.fillStyle = 'rgba(' + palette[Math.floor(rand() * palette.length)] + ',' + a.toFixed(2) + ')';
        bctx.fillRect(x, y, sz, sz);
      }
    }

    function seed() {
      var count = w < 768 ? 20 : 34;
      stars = [];
      for (var i = 0; i < count; i++) {
        var depth = 0.3 + Math.random() * 0.7;
        stars.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: 0.9 + depth * 1.15,
          depth: depth,
          sprite: Math.floor(Math.random() * 4),
          phase: Math.random() * Math.PI * 2,
          speed: 0.7 + Math.random() * 1.4,
          driftX: (Math.random() - 0.5) * (2.2 + depth * 3.8),
          driftY: -1.4 - depth * 3.2
        });
      }
    }

    function spawnStreak() {
      var fromRight = Math.random() > 0.35;
      var angle = fromRight ? (Math.PI * 0.76 + Math.random() * 0.1) : (Math.PI * 0.15 + Math.random() * 0.1);
      var speed = 600 + Math.random() * 340;
      streaks.push({
        x: fromRight ? w * (0.52 + Math.random() * 0.45) : w * (Math.random() * 0.42),
        y: Math.random() * h * 0.36,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        len: 80 + Math.random() * 70,
        life: 0,
        maxLife: 0.7 + Math.random() * 0.35
      });
    }

    function render(now, animate) {
      var dt = animate && lastTs ? Math.min((now - lastTs) / 1000, 0.08) : 0;
      lastTs = now;
      var t = now / 1000;
      var isLight = root.getAttribute('data-theme') === 'light';
      var dots = isLight ? lightDots : darkDots;
      var scrollY = window.scrollY || 0;

      if (animate) {
        mx += (tmx - mx) * 0.05;
        my += (tmy - my) * 0.05;
      }

      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(bgCanvas, mx * 7, my * 5 - ((scrollY * 0.024) % 44), w, h);

      for (var i = 0; i < stars.length; i++) {
        var s = stars[i];
        if (animate && !reduceMotion.matches) {
          s.x += s.driftX * dt;
          s.y += s.driftY * dt;
          if (s.x < -10) s.x = w + 10;
          if (s.x > w + 10) s.x = -10;
          if (s.y < -10) s.y = h + 10;
          if (s.y > h + 10) s.y = -10;
        }
        var px = s.x + mx * (9 + s.depth * 16);
        var py = (s.y - scrollY * (0.045 + s.depth * 0.085) + my * (7 + s.depth * 12)) % (h + 20);
        if (py < -10) py += h + 20;
        var tw = (!animate || reduceMotion.matches) ? 0.78 : 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
        ctx.globalAlpha = isLight ? tw * (0.14 + s.depth * 0.16) : tw * (0.38 + s.depth * 0.5);
        var size = s.r * 4.8;
        ctx.drawImage(dots[s.sprite % dots.length], px - size * 0.5, py - size * 0.5, size, size);
      }

      if (animate && !reduceMotion.matches) {
        streakTimer -= dt;
        if (streakTimer <= 0) {
          spawnStreak();
          streakTimer = 3.8 + Math.random() * 4.2;
        }
        for (var j = streaks.length - 1; j >= 0; j--) {
          var st = streaks[j];
          st.life += dt;
          if (st.life >= st.maxLife) { streaks.splice(j, 1); continue; }
          st.x += st.vx * dt;
          st.y += st.vy * dt;
          var p = st.life / st.maxLife;
          var sa = Math.sin(p * Math.PI) * (isLight ? 0.25 : 0.82);
          var mag = Math.hypot(st.vx, st.vy) || 1;
          var tx = st.x - (st.vx / mag) * st.len;
          var ty = st.y - (st.vy / mag) * st.len;
          var grad = ctx.createLinearGradient(st.x, st.y, tx, ty);
          grad.addColorStop(0, isLight ? 'rgba(37,99,235,' + sa.toFixed(2) + ')' : 'rgba(248,250,252,' + sa.toFixed(2) + ')');
          grad.addColorStop(0.35, isLight ? 'rgba(96,165,250,' + (sa * 0.45).toFixed(2) + ')' : 'rgba(96,165,250,' + (sa * 0.55).toFixed(2) + ')');
          grad.addColorStop(1, 'rgba(59,130,246,0)');
          ctx.globalAlpha = 1;
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(st.x, st.y);
          ctx.lineTo(tx, ty);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }

    function tick(now) {
      if (!running) return;
      rafId = requestAnimationFrame(tick);
      if (now - lastDraw < FRAME_MS) return;
      lastDraw = now;
      render(now, true);
    }

    function start() {
      if (running || reduceMotion.matches) return;
      running = true;
      lastTs = 0;
      rafId = requestAnimationFrame(tick);
    }

    function stop() {
      running = false;
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    }

    function resize() {
      w = window.innerWidth;
      h = window.innerHeight;
      dpr = w < 768 ? 1 : Math.min(window.devicePixelRatio || 1, 1.25);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      bake();
      seed();
      render(performance.now(), false);
    }

    resize();
    canvas.classList.add('is-ready');
    if (!reduceMotion.matches) start();

    var rTimer;
    window.addEventListener('resize', function () {
      clearTimeout(rTimer);
      rTimer = setTimeout(resize, 160);
    }, { passive: true });

    if (finePointer.matches) {
      window.addEventListener('pointermove', function (e) {
        tmx = (e.clientX / (w || 1) - 0.5) * 2;
        tmy = (e.clientY / (h || 1) - 0.5) * 2;
      }, { passive: true });
    }

    doc.addEventListener('visibilitychange', function () {
      if (doc.hidden) stop();
      else start();
    });

    window.__portfolio.redrawSky = function () {
      bake();
      render(performance.now(), false);
    };
  }

  /* ---------- 1i. Subtle Scroll Depth Parallax on Hero Portrait (desktop) ---------- */
  function initHeroParallax() {
    var hero = $('.hero');
    var portrait = hero && $('.portrait', hero);
    if (!portrait || !finePointer.matches || reduceMotion.matches) return;
    var active = true, queued = false;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) { active = entries[0].isIntersecting; }).observe(hero);
    }
    function update() {
      queued = false;
      var y = Math.min(window.scrollY || 0, 520);
      portrait.style.setProperty('--py', (-y * 0.035).toFixed(1) + 'px');
    }
    window.addEventListener('scroll', function () {
      if (active && !queued) { queued = true; requestAnimationFrame(update); }
    }, { passive: true });
  }

  /* ---------- 2. Subtle Directional Card Sheen (pointer:fine) ---------- */
  function initCardSheen() {
    if (!finePointer.matches || reduceMotion.matches) return;
    doc.addEventListener('pointermove', function (e) {
      var card = e.target.closest && e.target.closest('.card--sheen');
      if (!card) return;
      var r = card.getBoundingClientRect();
      card.style.setProperty('--mx', (e.clientX - r.left).toFixed(1) + 'px');
      card.style.setProperty('--my', (e.clientY - r.top).toFixed(1) + 'px');
    }, { passive: true });
  }

  /* ---------- 3. Vertical GPU Role Flipper ---------- */
  function initRoleFlip() {
    var wrap = $('[data-role-flip]');
    if (!wrap || reduceMotion.matches) return;
    var items = $$('.role-flip__item', wrap);
    if (items.length < 2) return;
    var idx = 0;
    var timer = null;

    function cycle() {
      var prev = items[idx];
      idx = (idx + 1) % items.length;
      var next = items[idx];
      prev.setAttribute('data-state', 'exit');
      prev.setAttribute('aria-hidden', 'true');
      next.setAttribute('data-state', 'active');
      next.removeAttribute('aria-hidden');
      setTimeout(function () {
        if (prev.getAttribute('data-state') === 'exit') prev.setAttribute('data-state', 'hidden');
      }, 540);
    }

    function startFlip() {
      if (timer) return;
      timer = setInterval(cycle, 3400);
    }

    ['pointermove', 'pointerdown', 'scroll', 'keydown', 'touchstart'].forEach(function (ev) {
      window.addEventListener(ev, startFlip, { once: true, passive: true });
    });
    setTimeout(startFlip, 9200);
  }

  /* ---------- 4. Theme Toggle (always defaults to dark; circular reveal) ---------- */
  function initTheme() {
    var btn = $('.theme-toggle');
    if (!btn) return;
    function sync() {
      var isLight = root.getAttribute('data-theme') === 'light';
      btn.setAttribute('aria-label', isLight ? 'Switch to dark theme' : 'Switch to light theme');
      btn.setAttribute('aria-pressed', String(isLight));
      $$('meta[name="theme-color"]').forEach(function (m) {
        m.setAttribute('content', isLight ? '#ffffff' : '#07090f');
        m.removeAttribute('media');
      });
      if (window.__portfolio.redrawSky) window.__portfolio.redrawSky();
    }
    function apply(next) {
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('theme', next); } catch (e) { }
      sync();
    }
    btn.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      if (reduceMotion.matches) return apply(next);
      if (typeof doc.startViewTransition === 'function') {
        var r = btn.getBoundingClientRect();
        var x = r.left + r.width / 2, y = r.top + r.height / 2;
        var radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
        root.style.setProperty('--vt-x', x + 'px');
        root.style.setProperty('--vt-y', y + 'px');
        root.style.setProperty('--vt-r', radius + 'px');
        doc.startViewTransition(function () { apply(next); });
      } else {
        root.classList.add('theme-fade');
        apply(next);
        setTimeout(function () { root.classList.remove('theme-fade'); }, 460);
      }
    });
    sync();
  }

  /* ---------- 5. Scroll UI (header, progress bar, back-to-top) ---------- */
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

  /* ---------- 6. Accessible Mobile Menu ---------- */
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

  /* ---------- 7. Active Nav Link Highlight ---------- */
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

  /* ---------- 8. Smooth Scroll Reveal & Stat Counters ---------- */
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
    }, { rootMargin: '0px 0px -5% 0px', threshold: 0.05 });
    items.forEach(function (n) { io.observe(n); });
    window.__portfolio.observeReveal = function (n) { io.observe(n); };
  }

  function initCounters() {
    var counters = $$('.counter');
    if (!counters.length || reduceMotion.matches || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        io.unobserve(entry.target);
        var node = entry.target;
        var end = parseInt(node.getAttribute('data-target'), 10) || 0;
        var start = performance.now();
        var dur = 950;
        (function step(now) {
          var p = Math.min((now - start) / dur, 1);
          var eased = 1 - Math.pow(1 - p, 3);
          node.textContent = String(Math.round(end * eased));
          if (p < 1) requestAnimationFrame(step);
        })(start);
      });
    }, { threshold: 0.55 });
    counters.forEach(function (c) { io.observe(c); });
  }

  /* ---------- 9. Category Filters ---------- */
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
    layoutProjects(grid);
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

  /* ---------- 10. Certificate Lightbox ---------- */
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

  /* ---------- 11. GitHub Repositories Drawer ---------- */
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
        el('article', { class: 'card card--interactive card--sheen project__card' }, [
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

      // Session cache with a 30-minute TTL keeps repeat opens instant and spares the rate limit.
      var cached = null;
      try {
        var raw = JSON.parse(sessionStorage.getItem('gh-repos-v2') || 'null');
        if (raw && Date.now() - raw.t < 30 * 60 * 1000 && Array.isArray(raw.d)) cached = raw.d;
      } catch (e) { }

      var controller = 'AbortController' in window ? new AbortController() : null;
      var timer = controller ? setTimeout(function () { controller.abort(); }, 10000) : null;
      var request = cached ? Promise.resolve(cached) :
        fetch('https://api.github.com/users/' + USER + '/repos?sort=updated&per_page=100', {
          headers: { Accept: 'application/vnd.github+json' },
          signal: controller ? controller.signal : undefined
        }).then(function (r) {
          if (!r.ok) throw new Error(r.status === 403 ? 'GitHub rate limit reached' : 'GitHub error ' + r.status);
          return r.json();
        });

      request.then(function (repos) {
        if (timer) clearTimeout(timer);
        if (!Array.isArray(repos)) throw new Error('unexpected response');
        try { sessionStorage.setItem('gh-repos-v2', JSON.stringify({ t: Date.now(), d: repos })); } catch (e) { }
        render(repos);
        btn.closest('.section-cta').hidden = true;
      }).catch(function (err) {
        if (timer) clearTimeout(timer);
        var reason = err && err.name === 'AbortError' ? 'request timed out' : (err && err.message) || 'network error';
        grid.textContent = '';
        status.textContent = 'Couldn\u2019t load repositories (' + reason + '). ';
        status.appendChild(el('a', { href: 'https://github.com/' + USER + '?tab=repositories', target: '_blank', rel: 'noopener noreferrer', text: 'Open GitHub profile' }));
        btn.disabled = false;
        btn.lastChild.textContent = ' Retry loading repositories';
      });
    });
  }

  /* ---------- 12. Click-to-Copy ---------- */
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

  /* ---------- 13. Lazy Firebase CMS + Tracking ---------- */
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

  /* ---------- 14. Validated Contact Form ---------- */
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

  /* ---------- 15. Footer Year & Print Buttons ---------- */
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
    initRoleFlip();
    initCardSheen();
    initHeroLight();
    initNavIndicator();
    initTimelineProgress();
    initProjectDialog();
    initCraftTabs();
    initMagneticButtons();

    // Ambient drift + living starfield canvas + hero counters + parallax wake on
    // first interaction or post-load idle (keeps initial load at 0 ms TBT).
    var fxStarted = false;
    var startFx = function () {
      if (fxStarted || reduceMotion.matches) return;
      fxStarted = true;
      root.classList.add('fx-live');
      initSky();
      initCounters();
      initHeroParallax();
    };
    ['pointermove', 'pointerdown', 'scroll', 'keydown', 'touchstart'].forEach(function (ev) {
      window.addEventListener(ev, startFx, { once: true, passive: true });
    });
    window.addEventListener('load', function () {
      setTimeout(function () { onIdle(startFx, 4000); }, 9000);
    }, { once: true });

    if ($('#contact-form')) initLazyFirebase();
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
