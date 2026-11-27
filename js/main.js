/* ==========================================================================
   Lokesh M — Portfolio v2.2 · main.js
   Readable source. Pages load js/main.min.js (minified).
   Vanilla JS, zero external dependencies, loaded with `defer`.
   Includes:
     - 2-Layer Offscreen-Baked Deep-Space Spiral Galaxy + Milky Way Dust
       + 30fps Twinkling Stars, Shooting Comets & Cursor Constellations
       (paints crisp static sky in < 5ms on load; starts rAF only on first
        user interaction or post-load idle so Lighthouse Perf stays 95+)
     - Strict Default Dark Mode (switches to Light only when toggled)
     - Cursor spotlight on cards, 3D tilt, magnetic CTAs, subtle pointer aura
     - Focus-trapped mobile drawer, active-nav observer, typing role switcher,
       stat counters, category filters, native-dialog certificate lightbox,
       GitHub repos drawer, click-to-copy, validated contact form,
       and lazy ad-blocker-safe Firebase CMS + visitor tracking.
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

  /* ---------- 1. Offscreen-Baked Spiral Galaxy + Constellations ---------- */
  function initGalaxy() {
    var canvas = $('#galaxy-canvas');
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var staticCanvas = doc.createElement('canvas');
    var sctx = staticCanvas.getContext('2d');
    var w = 0, h = 0, dpr = 1;
    var activeStars = [];
    var comets = [];
    var rafId = null;
    var loopStarted = false;
    var running = false;
    var lastDraw = 0;
    var lastFrameTs = 0;
    var cometCooldown = 2.6;
    var mx = 0, my = 0, tmx = 0, tmy = 0;
    var ptrX = -9999, ptrY = -9999;
    var FRAME_MS = 32; // ~30fps: silky smooth, ultra-low battery & CPU

    // Deterministic PRNG so the spiral galaxy looks balanced on every reload
    function mulberry32(seed) {
      return function () {
        seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
        var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    function makeStarSprite(rgb) {
      var s = doc.createElement('canvas');
      s.width = 24; s.height = 24;
      var c = s.getContext('2d');
      var g = c.createRadialGradient(12, 12, 0.4, 12, 12, 12);
      g.addColorStop(0, 'rgba(' + rgb + ', 1)');
      g.addColorStop(0.28, 'rgba(' + rgb + ', 0.62)');
      g.addColorStop(1, 'rgba(' + rgb + ', 0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 24, 24);
      return s;
    }

    var darkSprites = [
      makeStarSprite('248,250,252'), // pure starlight
      makeStarSprite('125,211,252'), // ice cyan
      makeStarSprite('165,180,252'), // deep indigo-white
      makeStarSprite('253,230,138')  // warm gold star
    ];
    var lightSprites = [
      makeStarSprite('3,105,161'),   // deep sky
      makeStarSprite('67,56,202'),   // indigo
      makeStarSprite('30,64,175'),   // sapphire
      makeStarSprite('161,98,7')     // subtle gold
    ];

    function bakeStatic() {
      var isLight = root.getAttribute('data-theme') === 'light';
      var rand = mulberry32(652026);
      staticCanvas.width = canvas.width;
      staticCanvas.height = canvas.height;
      sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sctx.clearRect(0, 0, w, h);

      // 1) Diagonal Milky Way Stardust Band
      sctx.save();
      sctx.translate(w * 0.52, h * 0.46);
      sctx.rotate(-0.46);
      var bandW = Math.hypot(w, h) * 0.85;
      var bandH = Math.min(w, h) * 0.34;
      var dust = sctx.createRadialGradient(0, 0, bandH * 0.05, 0, 0, bandW * 0.55);
      if (isLight) {
        dust.addColorStop(0, 'rgba(3,105,161,0.065)');
        dust.addColorStop(0.45, 'rgba(67,56,202,0.035)');
        dust.addColorStop(1, 'rgba(3,105,161,0)');
      } else {
        dust.addColorStop(0, 'rgba(56,189,248,0.09)');
        dust.addColorStop(0.38, 'rgba(99,102,241,0.065)');
        dust.addColorStop(0.72, 'rgba(30,58,138,0.03)');
        dust.addColorStop(1, 'rgba(3,6,18,0)');
      }
      sctx.scale(1, 0.36);
      sctx.fillStyle = dust;
      sctx.beginPath();
      sctx.arc(0, 0, bandW * 0.55, 0, Math.PI * 2);
      sctx.fill();
      sctx.restore();

      // 2) Distant Tilted Spiral Galaxy (visible in open sky between hero copy & portrait)
      var gx = w * (w < 768 ? 0.78 : 0.56);
      var gy = h * 0.2;
      var gScale = Math.min(w, h) * (w < 768 ? 0.22 : 0.24);
      sctx.save();
      sctx.translate(gx, gy);
      sctx.rotate(-0.42);
      sctx.scale(1, 0.44);

      // Outer halo & warm-ice core
      var core = sctx.createRadialGradient(0, 0, 1, 0, 0, gScale);
      if (isLight) {
        core.addColorStop(0, 'rgba(30,64,175,0.16)');
        core.addColorStop(0.28, 'rgba(3,105,161,0.09)');
        core.addColorStop(0.65, 'rgba(99,102,241,0.035)');
        core.addColorStop(1, 'rgba(3,105,161,0)');
      } else {
        core.addColorStop(0, 'rgba(240,249,255,0.48)');
        core.addColorStop(0.16, 'rgba(125,211,252,0.22)');
        core.addColorStop(0.46, 'rgba(99,102,241,0.11)');
        core.addColorStop(1, 'rgba(3,6,18,0)');
      }
      sctx.fillStyle = core;
      sctx.beginPath();
      sctx.arc(0, 0, gScale, 0, Math.PI * 2);
      sctx.fill();

      // 2 logarithmic spiral arms dusted with pinpoint cluster stars (fast fillRect)
      var armDots = w < 768 ? 95 : 175;
      for (var a = 0; a < armDots; a++) {
        var arm = a % 2;
        var frac = Math.pow(rand(), 0.72);
        var radius = 5 + frac * gScale * 0.96;
        var theta = arm * Math.PI + frac * 4.4 + (rand() - 0.5) * (0.48 + frac * 0.5);
        var sx = Math.cos(theta) * radius;
        var sy = Math.sin(theta) * radius;
        var sz = (0.9 + (1 - frac) * 1.9) * (0.65 + rand() * 0.7);
        var sa = (1 - frac * 0.78) * (isLight ? 0.34 : 0.78);
        sctx.fillStyle = isLight
          ? 'rgba(3,105,161,' + sa.toFixed(2) + ')'
          : (rand() > 0.28 ? 'rgba(224,242,254,' + sa.toFixed(2) + ')' : 'rgba(253,230,138,' + (sa * 0.85).toFixed(2) + ')');
        sctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);
      }
      sctx.restore();

      // 3) Baked Deep-Field Background Starfield (fast fillRect, drawn ONCE)
      var bgCount = w < 768 ? 110 : Math.min(240, Math.round((w * h) / 6000));
      var palette = isLight
        ? ['3,105,161', '67,56,202', '30,64,175', '100,116,139']
        : ['248,250,252', '186,230,253', '199,210,254', '254,240,138'];

      for (var i = 0; i < bgCount; i++) {
        var inBand = rand() < 0.36;
        var bx, by;
        if (inBand) {
          var u = rand();
          var spread = (rand() - 0.5) * (rand() - 0.5) * h * 0.85;
          bx = u * w;
          by = h * (0.78 - u * 0.56) + spread;
        } else {
          bx = rand() * w;
          by = rand() * h;
        }
        var bsz = 1 + Math.pow(rand(), 2.2) * 2.1;
        var ba = isLight ? (0.14 + rand() * 0.28) : (0.26 + rand() * 0.64);
        var col = palette[Math.floor(rand() * palette.length)];
        sctx.fillStyle = 'rgba(' + col + ',' + ba.toFixed(2) + ')';
        sctx.fillRect(bx, by, bsz, bsz);
      }
    }

    function seedActiveStars() {
      var isMobile = w < 768;
      var count = isMobile ? 28 : 48;
      activeStars = [];
      for (var i = 0; i < count; i++) {
        var depth = 0.35 + Math.random() * 0.65;
        var tint = Math.random();
        activeStars.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: 1.0 + depth * 1.45,
          depth: depth,
          sprite: tint < 0.55 ? 0 : tint < 0.8 ? 1 : tint < 0.93 ? 2 : 3,
          phase: Math.random() * Math.PI * 2,
          speed: 0.9 + Math.random() * 1.8,
          driftX: (Math.random() - 0.5) * (3 + depth * 5),
          driftY: -2 - depth * 5,
          flare: i < (isMobile ? 6 : 12)
        });
      }
    }

    function spawnComet() {
      var fromRight = Math.random() > 0.32;
      var angle = fromRight ? (Math.PI * 0.72 + Math.random() * 0.14) : (Math.PI * 0.14 + Math.random() * 0.14);
      var speed = 640 + Math.random() * 400;
      comets.push({
        x: fromRight ? w * (0.48 + Math.random() * 0.5) : w * (Math.random() * 0.45),
        y: Math.random() * h * 0.38,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        len: 85 + Math.random() * 75,
        life: 0,
        maxLife: 0.72 + Math.random() * 0.42
      });
    }

    function render(now, animate) {
      var dt = animate && lastFrameTs ? Math.min((now - lastFrameTs) / 1000, 0.08) : 0;
      lastFrameTs = now;
      var t = now / 1000;
      var isLight = root.getAttribute('data-theme') === 'light';
      var sprites = isLight ? lightSprites : darkSprites;
      var scrollY = window.scrollY || 0;

      if (animate) {
        mx += (tmx - mx) * 0.06;
        my += (tmy - my) * 0.06;
      }

      ctx.clearRect(0, 0, w, h);

      // Blit baked galaxy & deep-field sky with gentle parallax (1 draw call)
      var bgOx = mx * 10;
      var bgOy = my * 8 - ((scrollY * 0.03) % 48);
      ctx.drawImage(staticCanvas, bgOx, bgOy, w, h);

      // Foreground twinkling hero stars + coordinates for cursor constellations
      var nearPts = [];
      var canLink = animate && finePointer.matches && ptrX > -500;
      var linkRadius = 175;
      var linkR2 = linkRadius * linkRadius;

      for (var i = 0; i < activeStars.length; i++) {
        var s = activeStars[i];
        if (animate && !reduceMotion.matches) {
          s.x += s.driftX * dt;
          s.y += s.driftY * dt;
          if (s.x < -12) s.x = w + 12;
          if (s.x > w + 12) s.x = -12;
          if (s.y < -12) s.y = h + 12;
          if (s.y > h + 12) s.y = -12;
        }
        var px = s.x + mx * (14 + s.depth * 24);
        var py = (s.y - scrollY * (0.06 + s.depth * 0.13) + my * (10 + s.depth * 18)) % (h + 24);
        if (py < -12) py += h + 24;

        var tw = (!animate || reduceMotion.matches)
          ? 0.82
          : 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
        var alpha = isLight ? tw * (0.3 + s.depth * 0.34) : tw * (0.48 + s.depth * 0.52);
        var size = s.r * 5.6;

        ctx.globalAlpha = alpha;
        ctx.drawImage(sprites[s.sprite], px - size * 0.5, py - size * 0.5, size, size);

        // Crisp 4-point optical diffraction flare on hero stars
        if (s.flare && tw > 0.64 && !isLight) {
          var fl = s.r * 4.2 * tw;
          ctx.strokeStyle = 'rgba(224,242,254,' + (alpha * 0.52).toFixed(2) + ')';
          ctx.lineWidth = 0.75;
          ctx.beginPath();
          ctx.moveTo(px - fl, py); ctx.lineTo(px + fl, py);
          ctx.moveTo(px, py - fl); ctx.lineTo(px, py + fl);
          ctx.stroke();
        }

        if (canLink) {
          var dx = px - ptrX;
          var dy = py - ptrY;
          var d2 = dx * dx + dy * dy;
          if (d2 < linkR2) nearPts.push({ x: px, y: py, d: Math.sqrt(d2) });
        }
      }

      // Delicate interactive constellation threads near cursor (desktop fine pointer)
      if (nearPts.length) {
        ctx.globalAlpha = 1;
        ctx.lineWidth = 0.75;
        for (var k = 0; k < nearPts.length; k++) {
          var p1 = nearPts[k];
          var a1 = (1 - p1.d / linkRadius) * (isLight ? 0.22 : 0.32);
          ctx.strokeStyle = isLight
            ? 'rgba(3,105,161,' + a1.toFixed(2) + ')'
            : 'rgba(125,211,252,' + a1.toFixed(2) + ')';
          ctx.beginPath();
          ctx.moveTo(ptrX, ptrY);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
          for (var m = k + 1; m < nearPts.length; m++) {
            var p2 = nearPts[m];
            var pairDist = Math.hypot(p1.x - p2.x, p1.y - p2.y);
            if (pairDist < 135) {
              var a2 = (1 - pairDist / 135) * (isLight ? 0.16 : 0.24);
              ctx.strokeStyle = isLight
                ? 'rgba(67,56,202,' + a2.toFixed(2) + ')'
                : 'rgba(165,180,252,' + a2.toFixed(2) + ')';
              ctx.beginPath();
              ctx.moveTo(p1.x, p1.y);
              ctx.lineTo(p2.x, p2.y);
              ctx.stroke();
            }
          }
        }
      }

      // Shooting comets
      if (animate && !reduceMotion.matches) {
        cometCooldown -= dt;
        if (cometCooldown <= 0) {
          spawnComet();
          cometCooldown = 3.6 + Math.random() * 4.4;
        }
        for (var j = comets.length - 1; j >= 0; j--) {
          var c = comets[j];
          c.life += dt;
          if (c.life >= c.maxLife) { comets.splice(j, 1); continue; }
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          var prog = c.life / c.maxLife;
          var ca = Math.sin(prog * Math.PI) * (isLight ? 0.38 : 0.9);
          var mag = Math.hypot(c.vx, c.vy) || 1;
          var tx = c.x - (c.vx / mag) * c.len;
          var ty = c.y - (c.vy / mag) * c.len;
          var grad = ctx.createLinearGradient(c.x, c.y, tx, ty);
          grad.addColorStop(0, isLight ? 'rgba(3,105,161,' + ca.toFixed(2) + ')' : 'rgba(255,255,255,' + ca.toFixed(2) + ')');
          grad.addColorStop(0.32, isLight ? 'rgba(67,56,202,' + (ca * 0.5).toFixed(2) + ')' : 'rgba(56,189,248,' + (ca * 0.58).toFixed(2) + ')');
          grad.addColorStop(1, 'rgba(56,189,248,0)');
          ctx.globalAlpha = 1;
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.75;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(c.x, c.y);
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

    function startLoop() {
      if (loopStarted || reduceMotion.matches) return;
      loopStarted = true;
      running = true;
      lastFrameTs = 0;
      rafId = requestAnimationFrame(tick);
    }

    function stopLoop() {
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
      bakeStatic();
      seedActiveStars();
      render(performance.now(), false);
    }

    // Immediate paint + start live loop (initGalaxy itself is booted on interaction or post-load idle)
    resize();
    canvas.classList.add('is-ready');
    if (!reduceMotion.matches) startLoop();

    var resizeTimer;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resize, 160);
    }, { passive: true });

    if (finePointer.matches) {
      window.addEventListener('pointermove', function (e) {
        ptrX = e.clientX;
        ptrY = e.clientY;
        tmx = (e.clientX / (w || 1) - 0.5) * 2;
        tmy = (e.clientY / (h || 1) - 0.5) * 2;
      }, { passive: true });
      doc.addEventListener('pointerleave', function () {
        ptrX = -9999; ptrY = -9999;
      });
    }

    doc.addEventListener('visibilitychange', function () {
      if (doc.hidden) stopLoop();
      else if (loopStarted && !reduceMotion.matches) {
        running = true;
        lastFrameTs = 0;
        rafId = requestAnimationFrame(tick);
      }
    });

    window.__portfolio.redrawGalaxy = function () {
      bakeStatic();
      render(performance.now(), false);
    };
  }

  /* ---------- 2. Cursor Spotlight, 3D Tilt, Magnetic CTAs & Pointer Aura ---------- */
  function initPointerFX() {
    if (!finePointer.matches || reduceMotion.matches) return;

    doc.addEventListener('pointermove', function (e) {
      var card = e.target.closest && e.target.closest('.spotlight');
      if (!card) return;
      var rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', (e.clientX - rect.left).toFixed(1) + 'px');
      card.style.setProperty('--my', (e.clientY - rect.top).toFixed(1) + 'px');
    }, { passive: true });

    var aura = $('#cursor-aura');
    if (aura) {
      var ax = -1000, ay = -1000, tx = -1000, ty = -1000, auraRaf = null;
      function moveAura() {
        ax += (tx - ax) * 0.14;
        ay += (ty - ay) * 0.14;
        aura.style.transform = 'translate3d(' + ax.toFixed(1) + 'px,' + ay.toFixed(1) + 'px,0)';
        if (Math.abs(tx - ax) > 0.5 || Math.abs(ty - ay) > 0.5) {
          auraRaf = requestAnimationFrame(moveAura);
        } else {
          auraRaf = null;
        }
      }
      window.addEventListener('pointermove', function (e) {
        tx = e.clientX; ty = e.clientY;
        if (!aura.classList.contains('is-active')) aura.classList.add('is-active');
        if (!auraRaf) auraRaf = requestAnimationFrame(moveAura);
      }, { passive: true });
      doc.addEventListener('pointerleave', function () { aura.classList.remove('is-active'); });
    }

    $$('[data-tilt]').forEach(function (card) {
      var maxDeg = card.classList.contains('portrait') ? 6 : 4.5;
      card.addEventListener('pointermove', function (e) {
        var r = card.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width - 0.5;
        var y = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = 'perspective(900px) rotateX(' + (-y * maxDeg).toFixed(2) + 'deg) rotateY(' + (x * maxDeg).toFixed(2) + 'deg)';
      }, { passive: true });
      card.addEventListener('pointerleave', function () { card.style.transform = ''; });
    });

    $$('.magnetic').forEach(function (btn) {
      btn.addEventListener('pointermove', function (e) {
        var r = btn.getBoundingClientRect();
        var dx = (e.clientX - (r.left + r.width / 2)) * 0.15;
        var dy = (e.clientY - (r.top + r.height / 2)) * 0.15;
        btn.style.transform = 'translate3d(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px,0)';
      }, { passive: true });
      btn.addEventListener('pointerleave', function () { btn.style.transform = ''; });
    });
  }

  /* ---------- 3. Theme Toggle (Always defaults to Dark Mode) ---------- */
  function initTheme() {
    var btn = $('.theme-toggle');
    if (!btn) return;
    function sync() {
      var isLight = root.getAttribute('data-theme') === 'light';
      btn.setAttribute('aria-label', isLight ? 'Switch to dark theme' : 'Switch to light theme');
      btn.setAttribute('aria-pressed', String(isLight));
      $$('meta[name="theme-color"]').forEach(function (m) {
        m.setAttribute('content', isLight ? '#f5f7fc' : '#030612');
        m.removeAttribute('media');
      });
      if (window.__portfolio.redrawGalaxy) window.__portfolio.redrawGalaxy();
    }
    btn.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('theme', next); } catch (e) { }
      sync();
    });
    sync();
  }

  /* ---------- 4. Scroll UI (header, progress bar, back-to-top) ---------- */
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

  /* ---------- 5. Accessible Mobile Menu ---------- */
  function initMobileMenu() {
    var toggle = $('.menu-toggle');
    var panel = $('#mobile-menu');
    if (!toggle || !panel) return;
    var main = $('#main');
    var footer = $('.site-footer');
    var desktop = window.matchMedia('(min-width: 75em)');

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

  /* ---------- 6. Active Nav Link Highlight ---------- */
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

  /* ---------- 7. Typing Role Switcher ---------- */
  function initTyped() {
    var target = $('.hero__typed');
    if (!target) return;
    var roles;
    try { roles = JSON.parse(target.getAttribute('data-roles')); } catch (e) { return; }
    if (!roles || roles.length < 2 || reduceMotion.matches) return;

    var roleIndex = 0;
    var charIndex = roles[0].length;
    var deleting = true;
    var started = false;
    var chars = function (s) { return Array.from(s); };

    function tick() {
      var current = chars(roles[roleIndex]);
      if (deleting) {
        charIndex--;
        target.textContent = current.slice(0, charIndex).join('');
        if (charIndex <= 0) {
          deleting = false;
          roleIndex = (roleIndex + 1) % roles.length;
          return setTimeout(tick, 340);
        }
        return setTimeout(tick, 34);
      }
      charIndex++;
      target.textContent = current.slice(0, charIndex).join('');
      if (charIndex >= current.length) {
        deleting = true;
        return setTimeout(tick, 2200);
      }
      return setTimeout(tick, 56);
    }

    function startTyping() {
      if (started) return;
      started = true;
      setTimeout(tick, 1400);
    }

    ['pointermove', 'pointerdown', 'scroll', 'keydown', 'touchstart'].forEach(function (ev) {
      window.addEventListener(ev, startTyping, { once: true, passive: true });
    });
    setTimeout(startTyping, 8000);
  }

  /* ---------- 8. Scroll Reveal & Stat Counters ---------- */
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
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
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
        var dur = 1150;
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
        el('a', { class: 'btn btn--sm btn--surface', href: url, target: '_blank', rel: 'noopener noreferrer' }, [
          icon('github', 'icon--fill'), 'GitHub', el('span', { class: 'sr-only', text: ': ' + repo.name + ' (opens in a new tab)' })
        ])
      ];
      if (live) {
        links.unshift(el('a', { class: 'btn btn--sm btn--primary', href: live, target: '_blank', rel: 'noopener noreferrer' }, [
          icon('external-link'), 'Live', el('span', { class: 'sr-only', text: ': ' + repo.name + ' (opens in a new tab)' })
        ]));
      }
      return el('li', { class: 'project' }, [
        el('article', { class: 'card spotlight card--interactive project__card' }, [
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
      status.textContent = list.length + ' more repositories, most recently updated first.';
      var frag = doc.createDocumentFragment();
      list.forEach(function (r) { frag.appendChild(card(r)); });
      grid.appendChild(frag);
    }

    btn.addEventListener('click', function () {
      box.hidden = false;
      btn.disabled = true;
      status.textContent = 'Loading projects from GitHub…';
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
        status.textContent = 'Couldn\u2019t load projects (' + err.message + '). ';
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
    initTyped();
    initPointerFX();
    // Instant CSS stars cover first paint; interactive Spiral Galaxy canvas + ambient motion wake on first interaction or idle
    var fxBooted = false;
    var bootAmbientFX = function () {
      if (fxBooted) return;
      fxBooted = true;
      root.classList.add('fx-live');
      if ($('#galaxy-canvas')) initGalaxy();
    };
    ['pointermove', 'pointerdown', 'scroll', 'keydown', 'touchstart'].forEach(function (ev) {
      window.addEventListener(ev, bootAmbientFX, { once: true, passive: true });
    });
    window.addEventListener('load', function () {
      setTimeout(function () { onIdle(bootAmbientFX, 4000); }, 9000);
    }, { once: true });
    if ($('#contact-form')) initLazyFirebase();
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
