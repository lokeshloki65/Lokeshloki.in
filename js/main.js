/* ==========================================================================
   Lokesh M — Portfolio v3.5 · main.js
   Readable source. Pages load js/main.min.js (minified).
   Vanilla JS, zero external dependencies, loaded with `defer`.
   Includes:
     - Cinema-grade Living Twilight Sky Canvas (calm horizon aurora drift,
       offscreen-baked fine starfield, organic twinkle, graceful shooting stars,
       scroll parallax; mounts cleanly on interaction or idle for 100 Lighthouse)
     - Smooth GPU-only vertical Role Flipper (replaces cliché typing cursor)
     - Subtle directional hairline sheen on interactive cards (pointer:fine)
     - Animated stat counters & smooth staggered reveals
     - Strict Default Dark Mode + localStorage theme toggle
     - Accessible focus-trapped mobile drawer, active nav, category filters,
       native <dialog> lightbox, GitHub repos loader, click-to-copy,
       validated contact form, and lazy ad-blocker-safe Firebase CMS + tracking.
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

  /* ---------- 1. Living Twilight Night Sky Canvas ---------- */
  function initSky() {
    var canvas = $('#sky-canvas');
    if (!canvas || !canvas.getContext) return;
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
    var streakTimer = 3.2;
    var mx = 0, my = 0, tmx = 0, tmy = 0;
    var FRAME_MS = 32; // smooth 30fps, ultra-light GPU/battery usage

    function prng(seed) {
      return function () {
        seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
        var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    function makeGlowDot(rgb) {
      var c = doc.createElement('canvas');
      c.width = 20; c.height = 20;
      var gctx = c.getContext('2d');
      var g = gctx.createRadialGradient(10, 10, 0.4, 10, 10, 10);
      g.addColorStop(0, 'rgba(' + rgb + ', 1)');
      g.addColorStop(0.32, 'rgba(' + rgb + ', 0.5)');
      g.addColorStop(1, 'rgba(' + rgb + ', 0)');
      gctx.fillStyle = g;
      gctx.fillRect(0, 0, 20, 20);
      return c;
    }

    var darkDots = [
      makeGlowDot('244,247,253'), // pure starlight
      makeGlowDot('147,197,253'), // sky ice-blue
      makeGlowDot('199,210,254'), // soft twilight indigo
      makeGlowDot('254,243,199')  // faint warm star
    ];
    var lightDots = [
      makeGlowDot('29,78,216'),   // sapphire mist
      makeGlowDot('3,105,161'),   // horizon sky
      makeGlowDot('79,70,229')    // soft zenith
    ];

    function bakeSky() {
      var isLight = root.getAttribute('data-theme') === 'light';
      var rand = prng(20261210);
      bgCanvas.width = canvas.width;
      bgCanvas.height = canvas.height;
      bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      bctx.clearRect(0, 0, w, h);

      // Soft upper twilight horizon wash (calm, open-sky feel)
      var skyGrad = bctx.createLinearGradient(0, 0, 0, h);
      if (isLight) {
        skyGrad.addColorStop(0, 'rgba(186,230,253,0.22)');
        skyGrad.addColorStop(0.45, 'rgba(224,231,255,0.08)');
        skyGrad.addColorStop(1, 'rgba(246,248,252,0)');
      } else {
        skyGrad.addColorStop(0, 'rgba(30,58,138,0.22)');
        skyGrad.addColorStop(0.38, 'rgba(15,23,42,0.08)');
        skyGrad.addColorStop(0.75, 'rgba(6,9,19,0)');
        skyGrad.addColorStop(1, 'rgba(14,116,144,0.07)');
      }
      bctx.fillStyle = skyGrad;
      bctx.fillRect(0, 0, w, h);

      // Subtle diagonal atmospheric starlight band (very restrained, cinema-grade)
      bctx.save();
      bctx.translate(w * 0.56, h * 0.34);
      bctx.rotate(-0.34);
      bctx.scale(1, 0.32);
      var rad = Math.hypot(w, h) * 0.48;
      var haze = bctx.createRadialGradient(0, 0, rad * 0.05, 0, 0, rad);
      if (isLight) {
        haze.addColorStop(0, 'rgba(59,130,246,0.07)');
        haze.addColorStop(0.55, 'rgba(99,102,241,0.03)');
        haze.addColorStop(1, 'rgba(59,130,246,0)');
      } else {
        haze.addColorStop(0, 'rgba(96,165,250,0.095)');
        haze.addColorStop(0.42, 'rgba(129,140,248,0.055)');
        haze.addColorStop(1, 'rgba(6,9,19,0)');
      }
      bctx.fillStyle = haze;
      bctx.beginPath();
      bctx.arc(0, 0, rad, 0, Math.PI * 2);
      bctx.fill();
      bctx.restore();

      // Fine pinpoint sky starfield baked ONCE (fast fillRect)
      var count = w < 768 ? 95 : Math.min(200, Math.round((w * h) / 7200));
      var colors = isLight
        ? ['29,78,216', '3,105,161', '71,85,105']
        : ['244,247,253', '191,219,254', '199,210,254', '254,243,199'];

      for (var i = 0; i < count; i++) {
        var x = rand() * w;
        var y = rand() * h;
        var sz = 0.85 + Math.pow(rand(), 2.5) * 1.45;
        var a = isLight ? (0.1 + rand() * 0.16) : (0.18 + rand() * 0.54);
        bctx.fillStyle = 'rgba(' + colors[Math.floor(rand() * colors.length)] + ',' + a.toFixed(2) + ')';
        bctx.fillRect(x, y, sz, sz);
      }
    }

    function seedLiveStars() {
      var count = w < 768 ? 22 : 38;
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
          speed: 0.65 + Math.random() * 1.35,
          driftX: (Math.random() - 0.5) * (2.5 + depth * 4),
          driftY: -1.5 - depth * 3.5
        });
      }
    }

    function spawnStreak() {
      var fromRight = Math.random() > 0.35;
      var angle = fromRight ? (Math.PI * 0.75 + Math.random() * 0.12) : (Math.PI * 0.14 + Math.random() * 0.12);
      var speed = 580 + Math.random() * 340;
      streaks.push({
        x: fromRight ? w * (0.52 + Math.random() * 0.45) : w * (Math.random() * 0.42),
        y: Math.random() * h * 0.34,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        len: 75 + Math.random() * 70,
        life: 0,
        maxLife: 0.72 + Math.random() * 0.38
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
        mx += (tmx - mx) * 0.045;
        my += (tmy - my) * 0.045;
      }

      ctx.clearRect(0, 0, w, h);

      // Blit baked twilight sky with calm parallax
      var ox = mx * 8;
      var oy = my * 6 - ((scrollY * 0.025) % 44);
      ctx.drawImage(bgCanvas, ox, oy, w, h);

      // Gently drifting upper horizon aurora ribbon (subtle breathing sky light)
      if (!isLight) {
        var waveX = w * (0.5 + Math.sin(t * 0.14) * 0.14);
        var waveY = h * (0.06 + Math.cos(t * 0.11) * 0.03);
        var ag = ctx.createRadialGradient(waveX, waveY, 10, waveX, waveY, Math.max(w, h) * 0.45);
        ag.addColorStop(0, 'rgba(96,165,250,0.085)');
        ag.addColorStop(0.45, 'rgba(129,140,248,0.04)');
        ag.addColorStop(1, 'rgba(6,9,19,0)');
        ctx.fillStyle = ag;
        ctx.fillRect(0, 0, w, h * 0.65);
      }

      // Gently twinkling foreground sky stars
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
        var px = s.x + mx * (10 + s.depth * 18);
        var py = (s.y - scrollY * (0.045 + s.depth * 0.09) + my * (8 + s.depth * 14)) % (h + 20);
        if (py < -10) py += h + 20;

        var tw = (!animate || reduceMotion.matches)
          ? 0.78
          : 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
        var alpha = isLight ? tw * (0.18 + s.depth * 0.2) : tw * (0.38 + s.depth * 0.48);
        var size = s.r * 5;
        ctx.globalAlpha = alpha;
        ctx.drawImage(dots[s.sprite % dots.length], px - size * 0.5, py - size * 0.5, size, size);
      }

      // Rare, graceful shooting stars across upper twilight sky
      if (animate && !reduceMotion.matches) {
        streakTimer -= dt;
        if (streakTimer <= 0) {
          spawnStreak();
          streakTimer = 4.2 + Math.random() * 4.5;
        }
        for (var j = streaks.length - 1; j >= 0; j--) {
          var st = streaks[j];
          st.life += dt;
          if (st.life >= st.maxLife) { streaks.splice(j, 1); continue; }
          st.x += st.vx * dt;
          st.y += st.vy * dt;
          var p = st.life / st.maxLife;
          var sa = Math.sin(p * Math.PI) * (isLight ? 0.28 : 0.78);
          var mag = Math.hypot(st.vx, st.vy) || 1;
          var tx = st.x - (st.vx / mag) * st.len;
          var ty = st.y - (st.vy / mag) * st.len;
          var grad = ctx.createLinearGradient(st.x, st.y, tx, ty);
          grad.addColorStop(0, isLight ? 'rgba(29,78,216,' + sa.toFixed(2) + ')' : 'rgba(244,247,253,' + sa.toFixed(2) + ')');
          grad.addColorStop(0.35, isLight ? 'rgba(99,102,241,' + (sa * 0.45).toFixed(2) + ')' : 'rgba(96,165,250,' + (sa * 0.52).toFixed(2) + ')');
          grad.addColorStop(1, 'rgba(96,165,250,0)');
          ctx.globalAlpha = 1;
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.5;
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
      bakeSky();
      seedLiveStars();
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
      bakeSky();
      render(performance.now(), false);
    };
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
    setTimeout(startFlip, 6500);
  }

  /* ---------- 4. Theme Toggle (Always defaults to Dark Mode) ---------- */
  function initTheme() {
    var btn = $('.theme-toggle');
    if (!btn) return;
    function sync() {
      var isLight = root.getAttribute('data-theme') === 'light';
      btn.setAttribute('aria-label', isLight ? 'Switch to dark theme' : 'Switch to light theme');
      btn.setAttribute('aria-pressed', String(isLight));
      $$('meta[name="theme-color"]').forEach(function (m) {
        m.setAttribute('content', isLight ? '#f6f8fc' : '#060913');
        m.removeAttribute('media');
      });
      if (window.__portfolio.redrawSky) window.__portfolio.redrawSky();
    }
    btn.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('theme', next); } catch (e) { }
      sync();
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
    initCounters();
    initFilters();
    initCertificates();
    initGithubProjects();
    initCopy();
    initContactForm();
    initYear();
    initRoleFlip();
    initCardSheen();

    // Living twilight sky mounts cleanly on first interaction or post-load idle (zero Lighthouse TBT impact)
    var skyBooted = false;
    var bootSky = function () {
      if (skyBooted) return;
      skyBooted = true;
      root.classList.add('sky-live');
      if ($('#sky-canvas')) initSky();
    };
    ['pointermove', 'pointerdown', 'scroll', 'keydown', 'touchstart'].forEach(function (ev) {
      window.addEventListener(ev, bootSky, { once: true, passive: true });
    });
    window.addEventListener('load', function () {
      setTimeout(function () { onIdle(bootSky, 4000); }, 9000);
    }, { once: true });

    if ($('#contact-form')) initLazyFirebase();
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
