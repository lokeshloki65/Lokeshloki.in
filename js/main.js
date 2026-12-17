/* ==========================================================================
   Lokesh M — Portfolio v5.0 · OBSIDIAN × VERDIGRIS & PORCELAIN · main.js
   Readable source. Pages load js/main.min.js (minified). Vanilla JS, deferred.
   Includes:
     - Hero: pointer-following verdigris spotlight, circular portrait 3D tilt,
       differential parallax on orbiting artifact chips, GPU vertical role flip
     - Live Vellore IST local clock indicator
     - Sliding active-section nav indicator (transform-based)
     - Scroll-linked vertical timeline progress spine
     - Directional card sheen spotlight, animated stat counters, scroll reveals
     - Theme toggle with View Transitions circular reveal (dark default)
     - Projects: adaptive Z-pattern editorial layout after filtering + live
       filter count sync + case-study details modal
     - Interactive quick-topic inquiry selector + validated Formspree/Firebase form
     - Accessible focus-trapped mobile drawer, certificate lightbox, resilient
       GitHub repo loader, click-to-copy toast, and lazy Firebase CMS + tracking.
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

  /* ---------- 1. Hero Spotlight + Editorial Cutout Portrait 3D Depth ---------- */
  function initHeroLight() {
    var hero = $('.hero');
    if (!hero || !finePointer.matches || reduceMotion.matches) return;
    var portrait = $('[data-tilt]', hero);
    var frame = portrait && $('.portrait__frame', portrait);
    var halo = $('.portrait-cutout__halo', hero);
    var roleStage = $('[data-portrait-roles]', hero);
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
        frame.style.setProperty('--ry', (nx * 3.1).toFixed(2) + 'deg');
        frame.style.setProperty('--rx', (-ny * 2.4).toFixed(2) + 'deg');
        frame.style.setProperty('--tx', (nx * 5.5).toFixed(1) + 'px');
        frame.style.setProperty('--ty', (ny * 3.5).toFixed(1) + 'px');
        if (halo) {
          halo.style.transform = 'translate3d(' + (-nx * 10).toFixed(1) + 'px,' + (-ny * 7).toFixed(1) + 'px,0) scale(1.03)';
        }
        if (roleStage) {
          roleStage.style.setProperty('--prx', (nx * 7.5).toFixed(1) + 'px');
          roleStage.style.setProperty('--pry', (ny * 2.5).toFixed(1) + 'px');
        }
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
        frame.style.setProperty('--tx', '0px');
        frame.style.setProperty('--ty', '0px');
      }
      if (halo) {
        halo.style.transform = '';
      }
      if (roleStage) {
        roleStage.style.setProperty('--prx', '0px');
        roleStage.style.setProperty('--pry', '0px');
      }
    });
  }

  /* ---------- 1a-1. About Multi-Plane 3D Pop-Out Cutout Parallax ---------- */
  function initAboutPortraitTilt() {
    var fig = $('[data-about-tilt]');
    if (!fig || !finePointer.matches || reduceMotion.matches) return;
    var stage = $('.about__stage', fig);
    if (!stage) return;
    var queued = false;
    var px = 0, py = 0;

    function paint() {
      queued = false;
      var r = stage.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var nx = Math.max(-1, Math.min(1, ((px - r.left) / r.width) * 2 - 1));
      var ny = Math.max(-1, Math.min(1, ((py - r.top) / r.height) * 2 - 1));
      fig.style.setProperty('--ary', (nx * 3.2).toFixed(2) + 'deg');
      fig.style.setProperty('--arx', (-ny * 2.4).toFixed(2) + 'deg');
      fig.style.setProperty('--afx', (nx * 5).toFixed(1) + 'px');
      fig.style.setProperty('--afy', (ny * 3.5).toFixed(1) + 'px');
      fig.style.setProperty('--abx', (-nx * 8).toFixed(1) + 'px');
      fig.style.setProperty('--aby', (-ny * 6).toFixed(1) + 'px');
      fig.style.setProperty('--agx', (-nx * 14).toFixed(1) + 'px');
      fig.style.setProperty('--agy', (-ny * 9).toFixed(1) + 'px');
    }

    stage.addEventListener('pointermove', function (e) {
      px = e.clientX;
      py = e.clientY;
      if (!queued) { queued = true; requestAnimationFrame(paint); }
    }, { passive: true });

    stage.addEventListener('pointerleave', function () {
      ['--arx', '--ary', '--afx', '--afy', '--abx', '--aby', '--agx', '--agy'].forEach(function (k) {
        fig.style.setProperty(k, k.indexOf('r') !== -1 ? '0deg' : '0px');
      });
    });
  }

  /* ---------- 1a-0. Interactive Kinetic Letter-Ring Spinner (photo stays upright) ----------
     Drives continuous smooth spinner rotation on the circular typography ring
     with realistic inertia/momentum boosts from tangential pointer flicks,
     taps, and scroll velocity. Automatically pauses offscreen and respects
     prefers-reduced-motion. */
  function initPortraitSpinner() {
    var ring = $('[data-portrait-spinner]');
    var stage = ring && ring.closest('.portrait-orbital');
    if (!ring || !stage || reduceMotion.matches) return;

    ring.classList.add('is-js-spin');

    var BASE_SPEED = 24; // deg/s smooth readable continuous spinner speed
    var angle = 0;
    var velocity = BASE_SPEED;
    var inView = true;
    var running = false;
    var rafId = null;
    var lastTs = 0;
    var lastScrollY = window.scrollY || 0;
    var lastPx = null, lastPy = null;

    function tick(now) {
      if (!running) return;
      rafId = requestAnimationFrame(tick);
      var dt = lastTs ? Math.min((now - lastTs) / 1000, 0.06) : 0.016;
      lastTs = now;

      // Exponential inertia decay smoothly returning to steady readable cruise speed
      velocity += (BASE_SPEED - velocity) * Math.min(1, dt * 2.1);
      angle = (angle + velocity * dt) % 360;
      ring.style.transform = 'rotate(' + angle.toFixed(2) + 'deg)';
    }

    function start() {
      if (running || !inView || doc.hidden || reduceMotion.matches) return;
      running = true;
      lastTs = 0;
      rafId = requestAnimationFrame(tick);
    }

    function stop() {
      running = false;
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        inView = entries[0].isIntersecting;
        if (inView) start();
        else stop();
      }).observe(stage);
    }

    // Scroll impulse: scrolling adds a calm, subtle directional whisper to the spinner
    window.addEventListener('scroll', function () {
      if (!inView) return;
      var y = window.scrollY || 0;
      var dy = y - lastScrollY;
      lastScrollY = y;
      velocity = Math.max(-75, Math.min(105, velocity + dy * 0.08));
    }, { passive: true });

    // Tangential pointer flick around the circle spins the letter ring like a real spinner
    if (finePointer.matches) {
      stage.addEventListener('pointermove', function (e) {
        if (!inView) return;
        if (lastPx !== null && lastPy !== null) {
          var r = stage.getBoundingClientRect();
          var cx = r.left + r.width / 2;
          var cy = r.top + r.height / 2;
          var rx = e.clientX - cx;
          var ry = e.clientY - cy;
          var dx = e.clientX - lastPx;
          var dy = e.clientY - lastPy;
          // 2D cross product gives clockwise (+) vs counter-clockwise (-) torque
          var torque = (rx * dy - ry * dx) / Math.max(120, r.width * 0.5);
          velocity = Math.max(-280, Math.min(320, velocity + torque * 0.85));
        }
        lastPx = e.clientX;
        lastPy = e.clientY;
      }, { passive: true });

      stage.addEventListener('pointerleave', function () {
        lastPx = null;
        lastPy = null;
      });
    }

    // Tap / click on the dial or portrait gives a satisfying fidget-spinner kick (photo stays still!)
    stage.addEventListener('click', function (e) {
      if (e.target.closest('a') || e.target.closest('.mail-pop')) return;
      velocity = Math.min(340, Math.max(velocity, BASE_SPEED) + 195);
    });

    window.__portfolio.boostSpinner = function () {
      if (reduceMotion.matches) return;
      velocity = Math.min(340, Math.max(velocity, BASE_SPEED) + 230);
      start();
    };

    doc.addEventListener('visibilitychange', function () {
      if (doc.hidden) stop();
      else start();
    });

    if (reduceMotion.addEventListener) {
      reduceMotion.addEventListener('change', function (e) {
        if (e.matches) {
          stop();
          ring.classList.remove('is-js-spin');
          ring.style.transform = '';
        } else {
          ring.classList.add('is-js-spin');
          start();
        }
      });
    }

    start();
  }

  /* ---------- 1a. Live Vellore IST Clock ---------- */
  function initIstClock() {
    var nodes = $$('[data-ist-time]');
    if (!nodes.length) return;
    function render() {
      var str = '';
      try {
        str = new Intl.DateTimeFormat('en-IN', {
          timeZone: 'Asia/Kolkata',
          hour: 'numeric',
          minute: '2-digit',
          hour12: true
        }).format(new Date()) + ' IST';
      } catch (e) {
        var d = new Date();
        var utc = d.getTime() + d.getTimezoneOffset() * 60000;
        var ist = new Date(utc + 19800000);
        var h = ist.getHours();
        var m = String(ist.getMinutes()).padStart(2, '0');
        str = ((h % 12) || 12) + ':' + m + (h >= 12 ? ' PM IST' : ' AM IST');
      }
      nodes.forEach(function (n) { n.textContent = str; });
    }
    render();
    setInterval(render, 30000);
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
      var p = (vh * 0.65 - r.top) / Math.max(1, r.height);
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

  /* ---------- 1c-2. Sticky Card Stack (scroll-driven rAF scale & dim) ----------
     Each sticky card scales down to ~94% and dims to ~55% brightness as the next
     card overlaps it. Works scrolling both down and up, adapts to mobile/tablet/
     desktop sticky offsets, pauses offscreen, and disables cleanly below 560px
     viewport height or when prefers-reduced-motion is enabled. */
  function initStickyCardStack() {
    var stacks = $$('[data-sticky-stack]');
    if (!stacks.length) return;
    var shortViewport = window.matchMedia('(max-height: 559.98px)');

    stacks.forEach(function (stack) {
      var items = $$('[data-stack-item]', stack);
      if (items.length < 2) return;
      var scalers = items.map(function (it) { return $('[data-stack-scaler]', it) || it; });
      var stickyTops = items.map(function (_, idx) { return 96 + idx * 14; });
      var active = true;
      var queued = false;

      function measure() {
        items.forEach(function (it, idx) {
          var val = parseFloat(getComputedStyle(it).top);
          stickyTops[idx] = isFinite(val) ? val : (96 + idx * 14);
        });
      }

      function reset() {
        scalers.forEach(function (sc) {
          sc.style.setProperty('--stack-scale', '1');
          sc.style.setProperty('--stack-dim', '0');
        });
      }

      function compute() {
        queued = false;
        if (reduceMotion.matches || shortViewport.matches) {
          reset();
          return;
        }

        var vh = window.innerHeight || 800;
        var rects = items.map(function (it) { return it.getBoundingClientRect(); });

        for (var i = 0; i < items.length; i++) {
          var sc = scalers[i];
          if (i === items.length - 1) {
            sc.style.setProperty('--stack-scale', '1');
            sc.style.setProperty('--stack-dim', '0');
            continue;
          }

          var curr = rects[i];
          var next = rects[i + 1];
          var step = Math.max(0, stickyTops[i + 1] - stickyTops[i]);
          var span = Math.min(curr.height, vh * 0.88);
          var gap = next.top - curr.top;
          var p1 = Math.max(0, Math.min(1, (span - gap) / Math.max(1, span - step)));

          var p2 = 0;
          if (i + 2 < items.length) {
            var next2 = rects[i + 2];
            var step2 = Math.max(0, stickyTops[i + 2] - stickyTops[i + 1]);
            var span2 = Math.min(next.height, vh * 0.88);
            var gap2 = next2.top - next.top;
            p2 = Math.max(0, Math.min(1, (span2 - gap2) / Math.max(1, span2 - step2)));
          }

          var scale = 1 - (p1 * 0.06) - (p2 * 0.02);
          var dim = Math.min(0.55, (p1 * 0.45) + (p2 * 0.08));
          sc.style.setProperty('--stack-scale', scale.toFixed(4));
          sc.style.setProperty('--stack-dim', dim.toFixed(4));
        }
      }

      function schedule() {
        if (!active || queued) return;
        queued = true;
        requestAnimationFrame(compute);
      }

      function onViewportChange() {
        measure();
        if (reduceMotion.matches || shortViewport.matches) {
          reset();
        } else if (!queued) {
          queued = true;
          requestAnimationFrame(compute);
        }
      }

      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (entries) {
          active = entries[0].isIntersecting;
          if (active) schedule();
        }, { rootMargin: '25% 0px 25% 0px' }).observe(stack);
      }

      measure();
      compute();

      window.addEventListener('scroll', schedule, { passive: true });
      window.addEventListener('resize', onViewportChange, { passive: true });
      if (shortViewport.addEventListener) shortViewport.addEventListener('change', onViewportChange);
      if (reduceMotion.addEventListener) reduceMotion.addEventListener('change', onViewportChange);
    });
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

  /* ---------- 1e. Adaptive editorial Z-pattern project layout ---------- */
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

  function updateFilterCounts(bar, grid) {
    var allItems = $$(':scope > li', grid);
    $$('[data-filter-count]', bar).forEach(function (badge) {
      var cat = badge.getAttribute('data-filter-count');
      var count = cat === 'all'
        ? allItems.length
        : allItems.filter(function (li) { return li.getAttribute('data-category') === cat; }).length;
      badge.textContent = String(count);
    });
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
        var dx = ((e.clientX - (r.left + r.width / 2)) / (r.width / 2)) * 4.5;
        var dy = ((e.clientY - (r.top + r.height / 2)) / (r.height / 2)) * 3.5;
        btn.style.transform = 'translate3d(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px,0)';
      }, { passive: true });
      btn.addEventListener('pointerleave', function () {
        btn.style.transform = '';
      });
    });
  }

  /* ---------- 1h. Living Obsidian × Verdigris Starfield & Champagne Streaks ---------- */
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
    var streakTimer = 2.6;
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

    var darkDots = [makeDot('243,246,250'), makeDot('94,234,212'), makeDot('56,189,248'), makeDot('252,211,77')];
    var lightDots = [makeDot('13,122,114'), makeDot('2,132,199'), makeDot('180,83,9')];

    function bake() {
      var isLight = root.getAttribute('data-theme') === 'light';
      var rand = prng(20261216);
      bgCanvas.width = canvas.width;
      bgCanvas.height = canvas.height;
      bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      bctx.clearRect(0, 0, w, h);

      var count = w < 768 ? 75 : Math.min(165, Math.round((w * h) / 8400));
      var palette = isLight ? ['13,122,114', '2,132,199', '100,116,139'] : ['243,246,250', '94,234,212', '56,189,248', '252,211,77'];
      for (var i = 0; i < count; i++) {
        var x = rand() * w;
        var y = rand() * h;
        var sz = 0.8 + Math.pow(rand(), 2.4) * 1.4;
        var a = isLight ? (0.06 + rand() * 0.1) : (0.16 + rand() * 0.48);
        bctx.fillStyle = 'rgba(' + palette[Math.floor(rand() * palette.length)] + ',' + a.toFixed(2) + ')';
        bctx.fillRect(x, y, sz, sz);
      }
    }

    function seed() {
      var count = w < 768 ? 18 : 30;
      stars = [];
      for (var i = 0; i < count; i++) {
        var depth = 0.3 + Math.random() * 0.7;
        stars.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: 0.9 + depth * 1.1,
          depth: depth,
          sprite: Math.floor(Math.random() * 4),
          phase: Math.random() * Math.PI * 2,
          speed: 0.7 + Math.random() * 1.3,
          driftX: (Math.random() - 0.5) * (2 + depth * 3.4),
          driftY: -1.2 - depth * 2.8
        });
      }
    }

    function spawnStreak() {
      var fromRight = Math.random() > 0.35;
      var angle = fromRight ? (Math.PI * 0.76 + Math.random() * 0.1) : (Math.PI * 0.15 + Math.random() * 0.1);
      var speed = 580 + Math.random() * 320;
      streaks.push({
        x: fromRight ? w * (0.52 + Math.random() * 0.45) : w * (Math.random() * 0.42),
        y: Math.random() * h * 0.36,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        len: 80 + Math.random() * 68,
        life: 0,
        maxLife: 0.72 + Math.random() * 0.32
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
      ctx.drawImage(bgCanvas, mx * 7, my * 5 - ((scrollY * 0.008) % 44), w, h);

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
        var px = s.x + mx * (8 + s.depth * 14);
        var py = (s.y - scrollY * (0.012 + s.depth * 0.025) + my * (6 + s.depth * 11)) % (h + 20);
        if (py < -10) py += h + 20;
        var tw = (!animate || reduceMotion.matches) ? 0.76 : 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
        ctx.globalAlpha = isLight ? tw * (0.1 + s.depth * 0.12) : tw * (0.34 + s.depth * 0.46);
        var size = s.r * 4.6;
        ctx.drawImage(dots[s.sprite % dots.length], px - size * 0.5, py - size * 0.5, size, size);
      }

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
          var sa = Math.sin(p * Math.PI) * (isLight ? 0.2 : 0.78);
          var mag = Math.hypot(st.vx, st.vy) || 1;
          var tx = st.x - (st.vx / mag) * st.len;
          var ty = st.y - (st.vy / mag) * st.len;
          var grad = ctx.createLinearGradient(st.x, st.y, tx, ty);
          grad.addColorStop(0, isLight ? 'rgba(13,122,114,' + sa.toFixed(2) + ')' : 'rgba(243,246,250,' + sa.toFixed(2) + ')');
          grad.addColorStop(0.35, isLight ? 'rgba(2,132,199,' + (sa * 0.45).toFixed(2) + ')' : 'rgba(94,234,212,' + (sa * 0.58).toFixed(2) + ')');
          grad.addColorStop(1, 'rgba(20,184,166,0)');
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

  /* ---------- 3. Vertical GPU Role Flipper + Desktop Emerald Mist-Rise Portrait Wordmark ---------- */
  function initRoleFlip() {
    var wrap = $('[data-role-flip]');
    var pWrap = $('[data-portrait-roles]');
    var items = wrap ? $$('.role-flip__item', wrap) : [];
    var pItems = pWrap ? $$('.portrait-roles__item', pWrap) : [];

    // Split each desktop mist-rise wordmark into per-character wave spans (zero innerHTML)
    if (pItems.length && !reduceMotion.matches) {
      pItems.forEach(function (item) {
        var ci = 0;
        $$('.portrait-roles__main, .portrait-roles__accent', item).forEach(function (part) {
          var text = (part.textContent || '').trim();
          if (!text) return;
          part.textContent = '';
          for (var i = 0; i < text.length; i++) {
            var ch = el('span', { class: 'portrait-roles__ch' }, [text.charAt(i)]);
            ch.style.setProperty('--ci', String(ci++));
            part.appendChild(ch);
          }
        });
      });
      pWrap.classList.add('is-split');
    }

    if (reduceMotion.matches || (items.length < 2 && pItems.length < 2)) return;

    var count = Math.max(items.length, pItems.length);
    var idx = 0;
    var timer = null;
    var mistTimer = null;

    function triggerMistSurge() {
      if (!pWrap) return;
      pWrap.classList.remove('is-rising');
      void pWrap.offsetWidth;
      pWrap.classList.add('is-rising');
      clearTimeout(mistTimer);
      mistTimer = setTimeout(function () {
        pWrap.classList.remove('is-rising');
      }, 940);
    }

    // Play a graceful initial emerald mist-rise reveal on Slide 0 right after first paint
    if (pItems.length) {
      pItems[0].setAttribute('data-state', 'hidden');
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          pItems[0].setAttribute('data-state', 'active');
          triggerMistSurge();
        });
      });
    }

    function showIndex(nextIdx) {
      var prevIdx = idx;
      idx = ((nextIdx % count) + count) % count;

      if (items.length >= 2) {
        var prev = items[prevIdx % items.length];
        var next = items[idx % items.length];
        prev.setAttribute('data-state', 'exit');
        prev.setAttribute('aria-hidden', 'true');
        next.setAttribute('data-state', 'active');
        next.removeAttribute('aria-hidden');
        setTimeout(function () {
          if (prev.getAttribute('data-state') === 'exit') prev.setAttribute('data-state', 'hidden');
        }, 560);
      }

      if (pItems.length >= 2) {
        var pPrev = pItems[prevIdx % pItems.length];
        var pNext = pItems[idx % pItems.length];
        pPrev.setAttribute('data-state', 'exit');
        pNext.setAttribute('data-state', 'hidden');
        void pNext.offsetWidth;
        triggerMistSurge();
        requestAnimationFrame(function () {
          pNext.setAttribute('data-state', 'active');
        });
        setTimeout(function () {
          if (pPrev.getAttribute('data-state') === 'exit') pPrev.setAttribute('data-state', 'hidden');
        }, 820);
      }
    }

    function cycle() {
      showIndex(idx + 1);
    }

    function startFlip() {
      if (timer) return;
      timer = setInterval(cycle, 3600);
    }

    // Tactile desktop click on the mist-rise role display cycles smoothly on demand
    if (pWrap && pItems.length >= 2) {
      pWrap.addEventListener('click', function () {
        clearInterval(timer);
        timer = null;
        cycle();
        startFlip();
      });
    }

    ['pointermove', 'pointerdown', 'scroll', 'keydown', 'touchstart'].forEach(function (ev) {
      window.addEventListener(ev, startFlip, { once: true, passive: true });
    });
    setTimeout(startFlip, 2600);
  }

  /* ---------- 4. Theme Toggle (dark default; View Transitions circular reveal) ---------- */
  function initTheme() {
    var btn = $('.theme-toggle');
    if (!btn) return;
    function sync() {
      var isLight = root.getAttribute('data-theme') === 'light';
      btn.setAttribute('aria-label', isLight ? 'Switch to dark theme' : 'Switch to light theme');
      btn.setAttribute('aria-pressed', String(isLight));
      $$('meta[name="theme-color"]').forEach(function (m) {
        m.setAttribute('content', isLight ? '#f8f7f4' : '#080b10');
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
    window.addEventListener('storage', function (e) {
      if (e.key === 'theme' && (e.newValue === 'light' || e.newValue === 'dark')) {
        root.setAttribute('data-theme', e.newValue);
        sync();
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
      var progress = max > 0 ? Math.max(0, Math.min(y / max, 1)) : 0;
      if (header) header.classList.toggle('is-scrolled', y > 8);
      if (bar) bar.style.setProperty('--progress', progress.toFixed(4));
      if (toTop) toTop.classList.toggle('is-visible', y > 600);
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    window.addEventListener('resize', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();

    // Controlled, user-cancellable smooth glide ONLY for explicit anchor / back-to-top clicks.
    // Native mouse-wheel, trackpad, touch, and keyboard scrolling remain 100% OS-native & steady.
    var glideRaf = null;
    function cancelGlide() {
      if (!glideRaf) return;
      cancelAnimationFrame(glideRaf);
      glideRaf = null;
      window.removeEventListener('wheel', cancelGlide);
      window.removeEventListener('touchstart', cancelGlide);
      window.removeEventListener('pointerdown', cancelGlide);
      window.removeEventListener('keydown', cancelGlideKey);
    }
    function cancelGlideKey(e) {
      if (/^(ArrowUp|ArrowDown|PageUp|PageDown|Home|End| )$/.test(e.key)) cancelGlide();
    }
    function smoothScrollTo(targetY) {
      cancelGlide();
      var maxScroll = Math.max(0, root.scrollHeight - window.innerHeight);
      var dest = Math.max(0, Math.min(maxScroll, targetY));
      var startY = window.scrollY || root.scrollTop || 0;
      var delta = dest - startY;
      if (reduceMotion.matches || Math.abs(delta) < 2) {
        window.scrollTo(0, dest);
        return;
      }
      var duration = Math.min(760, Math.max(420, Math.abs(delta) * 0.3));
      var startTs = performance.now();
      window.addEventListener('wheel', cancelGlide, { passive: true });
      window.addEventListener('touchstart', cancelGlide, { passive: true });
      window.addEventListener('pointerdown', cancelGlide, { passive: true });
      window.addEventListener('keydown', cancelGlideKey, { passive: true });
      function step(now) {
        var t = Math.min(1, (now - startTs) / duration);
        var eased = 1 - Math.pow(1 - t, 3);
        window.scrollTo(0, startY + delta * eased);
        if (t < 1) glideRaf = requestAnimationFrame(step);
        else cancelGlide();
      }
      glideRaf = requestAnimationFrame(step);
    }

    window.__portfolio.cancelScrollGlide = cancelGlide;
    window.__portfolio.smoothScrollTo = smoothScrollTo;

    doc.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var link = e.target.closest('a[href^="#"]');
      if (!link || link.classList.contains('skip-link')) return;
      var hash = link.getAttribute('href');
      if (!hash || hash.length < 2) return;
      var target = null;
      try { target = doc.getElementById(decodeURIComponent(hash.slice(1))); } catch (err) { target = null; }
      if (!target) return;
      e.preventDefault();
      // Clicking Menu Contact, Hero Hire Me, About Hire Me, or Footer Contact flies the paper-plane rocket behind #contact-form!
      if (target.id === 'contact' && $('#contact-form') && window.__portfolio.flyToContactForm) {
        window.__portfolio.flyToContactForm(link, link.hasAttribute('data-hire-cta'));
        return;
      }
      // Clicking any of the other 6 portfolio sections triggers its own bespoke creative flight choreography!
      if (window.__portfolio.flyToSection && window.__portfolio.flyToSection(link, target.id)) {
        return;
      }
      var headerOffset = header ? header.getBoundingClientRect().height + 16 : 84;
      var dest = target.id === 'home'
        ? 0
        : target.getBoundingClientRect().top + (window.scrollY || root.scrollTop || 0) - headerOffset;
      smoothScrollTo(dest);
      try {
        if (location.hash !== hash) history.pushState(null, '', hash);
      } catch (err) { }
    });

    if (toTop) {
      toTop.addEventListener('click', function () {
        smoothScrollTo(0);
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
    var chapterNames = {
      home: 'AI & Full-Stack · UI/UX',
      about: 'About',
      achievements: 'Milestones',
      'timeline-section': 'Experience',
      projects: 'Projects',
      skill: 'Skills',
      certifications: 'Credentials',
      contact: 'Contact'
    };
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        links.forEach(function (a) { a.removeAttribute('aria-current'); });
        (byId[entry.target.id] || []).forEach(function (a) { a.setAttribute('aria-current', 'true'); });
        if (window.__portfolio.setBrandSection) {
          window.__portfolio.setBrandSection(chapterNames[entry.target.id] || '');
        }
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
    }, { rootMargin: '0px 0px 60px 0px', threshold: 0.01 });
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
    updateFilterCounts(bar, grid);
    layoutProjects(grid);
  }

  function initFilters() {
    $$('.filter-bar[data-filter-for]').forEach(function (bar) {
      var grid = doc.getElementById(bar.getAttribute('data-filter-for'));
      if (grid) updateFilterCounts(bar, grid);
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
    ['pointerdown', 'keydown', 'touchstart'].forEach(function (type) {
      window.addEventListener(type, start, { once: true, passive: true });
    });
    window.addEventListener('scroll', function () { onIdle(start, 1800); }, { once: true, passive: true });
    window.addEventListener('load', function () {
      setTimeout(function () { onIdle(start, 4000); }, 9000);
    });
  }

  /* ---------- 14. Quick Topic Selector, Hire Me CTA & Rocket-Delivery Contact Form ---------- */
  function selectHiringTopic(focusName) {
    var form = $('#contact-form');
    if (!form) return;
    var pills = $$('.topic-pill[data-topic]', form);
    var textarea = $('#cf-message', form);
    var alreadyPicked = pills.some(function (p) { return p.classList.contains('is-selected'); });
    if (!alreadyPicked && pills.length && textarea) {
      var first = pills[0];
      first.classList.add('is-selected');
      var topic = first.getAttribute('data-topic');
      var cur = textarea.value;
      if (!/^\[[^\]]+\]\s*/.test(cur)) {
        textarea.value = '[' + topic + '] ' + cur;
      }
    }
    if (focusName) {
      var nameInput = $('#cf-name', form);
      if (nameInput) nameInput.focus({ preventScroll: true });
    }
  }

  function initTopicPills() {
    var pills = $$('.topic-pill[data-topic]');
    var textarea = $('#cf-message');
    if (pills.length && textarea) {
      pills.forEach(function (pill) {
        pill.addEventListener('click', function () {
          var wasSelected = pill.classList.contains('is-selected');
          pills.forEach(function (p) { p.classList.remove('is-selected'); });
          var topic = pill.getAttribute('data-topic');
          var cur = textarea.value;
          var stripped = cur.replace(/^\[[^\]]+\]\s*/, '');
          if (wasSelected) {
            textarea.value = stripped;
          } else {
            pill.classList.add('is-selected');
            textarea.value = '[' + topic + '] ' + stripped;
            textarea.focus();
          }
        });
      });
    }

    // Dedicated Hire Me button in Contact launches a crisp paper-plane arc behind #contact-form & focuses Your Name
    $$('[data-hire-focus]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (window.__portfolio.flyToContactForm) {
          window.__portfolio.flyToContactForm(btn, true);
          return;
        }
        selectHiringTopic(true);
      });
    });
  }

  var activeRocketCleanup = null;

  function createRocketFlightLayer(vw, vh, upward) {
    if (activeRocketCleanup) activeRocketCleanup();
    var ns = 'http://www.w3.org/2000/svg';
    var stage = el('div', { class: 'rocket-stage', 'aria-hidden': 'true' });

    var svg = doc.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'rocket-trail');
    svg.setAttribute('viewBox', '0 0 ' + vw + ' ' + vh);
    var defs = doc.createElementNS(ns, 'defs');
    var grad = doc.createElementNS(ns, 'linearGradient');
    grad.setAttribute('id', 'rocket-trail-grad');
    grad.setAttribute('gradientUnits', 'userSpaceOnUse');
    grad.setAttribute('x1', '0'); grad.setAttribute('y1', upward ? String(vh) : '0');
    grad.setAttribute('x2', String(vw)); grad.setAttribute('y2', upward ? '0' : String(vh));
    [
      ['0%', '#14b8a6', '0.12'],
      ['48%', '#38bdf8', '0.9'],
      ['100%', '#f59e0b', '1']
    ].forEach(function (st) {
      var stop = doc.createElementNS(ns, 'stop');
      stop.setAttribute('offset', st[0]);
      stop.setAttribute('stop-color', st[1]);
      stop.setAttribute('stop-opacity', st[2]);
      grad.appendChild(stop);
    });
    defs.appendChild(grad);
    svg.appendChild(defs);

    var glowPath = doc.createElementNS(ns, 'path');
    glowPath.setAttribute('class', 'rocket-trail__glow');
    var corePath = doc.createElementNS(ns, 'path');
    corePath.setAttribute('class', 'rocket-trail__core');
    svg.appendChild(glowPath);
    svg.appendChild(corePath);
    stage.appendChild(svg);

    var plane = el('div', { class: 'rocket-plane' }, [
      el('span', { class: 'rocket-plane__badge' }, [
        el('span', { class: 'rocket-plane__flame' }),
        el('span', { class: 'rocket-plane__nose' }, [icon('send')])
      ])
    ]);
    stage.appendChild(plane);
    doc.body.appendChild(stage);

    var sparkPalette = ['#5eead4', '#38bdf8', '#fcd34d', '#14b8a6'];
    function emitSparks(x, y, count, spread, parentNode) {
      var host = parentNode || stage;
      for (var i = 0; i < count; i++) {
        var ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
        var dist = spread * (0.45 + Math.random() * 0.75);
        var sp = el('span', { class: 'rocket-spark' });
        sp.style.setProperty('--sx', x.toFixed(1) + 'px');
        sp.style.setProperty('--sy', y.toFixed(1) + 'px');
        sp.style.setProperty('--dx', (Math.cos(ang) * dist).toFixed(1) + 'px');
        sp.style.setProperty('--dy', (Math.sin(ang) * dist).toFixed(1) + 'px');
        sp.style.setProperty('--spark-c', sparkPalette[i % sparkPalette.length]);
        sp.style.setProperty('--spark-d', Math.round(460 + Math.random() * 260) + 'ms');
        host.appendChild(sp);
        setTimeout(function (node) { return function () { node.remove(); }; }(sp), 820);
      }
    }

    return { stage: stage, svg: svg, glowPath: glowPath, corePath: corePath, plane: plane, emitSparks: emitSparks };
  }

  function flyToContactForm(triggerEl, isHire) {
    var contactSec = $('#contact');
    var formEl = $('#contact-form');
    if (!contactSec || !formEl) return;

    if (window.__portfolio.cancelScrollGlide) window.__portfolio.cancelScrollGlide();

    var header = $('.site-header');
    var headerOffset = header ? header.getBoundingClientRect().height + 16 : 84;
    var startScrollY = window.scrollY || root.scrollTop || 0;
    var vw = window.innerWidth || 1200;
    var vh = window.innerHeight || 800;
    var maxScroll = Math.max(0, root.scrollHeight - vh);

    var secDocTop = Math.max(0, contactSec.getBoundingClientRect().top + startScrollY - headerOffset);
    var formRectInit = formEl.getBoundingClientRect();
    var formDocTop = formRectInit.top + startScrollY;
    var formH = formRectInit.height || 480;

    // On desktop/tablet land at Contact section top when form fits comfortably; on smaller phones center #contact-form cleanly!
    var rawDest = ((formDocTop - secDocTop) + Math.min(formH, vh * 0.65) <= vh - 20)
      ? secDocTop
      : Math.max(0, formDocTop - headerOffset - 16);
    var destScrollY = Math.max(0, Math.min(maxScroll, rawDest));

    try {
      if (location.hash !== '#contact') history.pushState(null, '', '#contact');
    } catch (err) { }

    if (reduceMotion.matches) {
      window.scrollTo(0, destScrollY);
      if (isHire) selectHiringTopic(true);
      else {
        var ni = $('#cf-name', formEl);
        if (ni) ni.focus({ preventScroll: true });
      }
      return;
    }

    // Measure launch point from clicked button/link (with crisp fallback if mobile drawer just closed)
    var oRect = triggerEl ? triggerEl.getBoundingClientRect() : null;
    var sx = (oRect && oRect.width > 4 && oRect.left >= 0 && oRect.left <= vw)
      ? oRect.left + oRect.width * 0.5
      : vw * 0.8;
    var sy = (oRect && oRect.height > 4 && oRect.top >= 0 && oRect.top <= vh)
      ? oRect.top + oRect.height * 0.5
      : 40;

    var goingUp = destScrollY < startScrollY - 40;
    var flight = createRocketFlightLayer(vw, vh, goingUp);
    var rafId = null;
    var alive = true;

    activeRocketCleanup = function () {
      alive = false;
      if (rafId) cancelAnimationFrame(rafId);
      flight.stage.remove();
      activeRocketCleanup = null;
    };

    // Ignition sparks right out of the clicked Hire Me / Contact button
    flight.emitSparks(sx, sy, 8, 42);

    var estTx = formRectInit.left + formRectInit.width * 0.5;
    var estTy = (formDocTop - destScrollY) + Math.min(formH * 0.34, 155);
    var sideSign = sx < vw * 0.5 ? 1 : -1;

    var scrollDist = Math.abs(destScrollY - startScrollY);
    var DURATION = scrollDist < 240 ? 920 : 1480;
    var startTs = performance.now();
    var trail = [];
    var prevX = sx, prevY = sy;
    var lastSparkTs = startTs;

    function bezier(a, b, c, d, u) {
      var inv = 1 - u;
      return inv * inv * inv * a + 3 * inv * inv * u * b + 3 * inv * u * u * c + u * u * u * d;
    }

    function step(now) {
      if (!alive) return;
      var rawT = Math.min(1, (now - startTs) / DURATION);

      // Smoothly glide viewport to 07 Contact / #contact-form alongside the flying paper plane
      if (scrollDist > 2) {
        var scrollPhase = Math.max(0, Math.min(1, (rawT - 0.08) / 0.72));
        var scrollEase = scrollPhase < 0.5
          ? 4 * scrollPhase * scrollPhase * scrollPhase
          : 1 - Math.pow(-2 * scrollPhase + 2, 3) / 2;
        window.scrollTo(0, startScrollY + (destScrollY - startScrollY) * scrollEase);
      }

      // Lock onto live #contact-form rect & punch an exact GPU cutout hole so the paper plane visibly
      // flies BEHIND #contact-form and disappears cleanly behind it!
      var tx = estTx;
      var ty = estTy;
      if (rawT > 0.45) {
        var liveRect = formEl.getBoundingClientRect();
        var ltx = liveRect.left + liveRect.width * 0.5;
        var lty = liveRect.top + Math.min(liveRect.height * 0.35, 160);
        var blend = Math.min(1, (rawT - 0.45) / 0.25);
        tx = estTx + (ltx - estTx) * blend;
        ty = estTy + (lty - estTy) * blend;

        if (rawT > 0.56 && liveRect.width > 40 && liveRect.height > 40) {
          var l = liveRect.left + 2;
          var t = liveRect.top + 2;
          var r = liveRect.right - 2;
          var b = liveRect.bottom - 2;
          var clip = 'polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ' +
            l.toFixed(1) + 'px ' + t.toFixed(1) + 'px, ' +
            l.toFixed(1) + 'px ' + b.toFixed(1) + 'px, ' +
            r.toFixed(1) + 'px ' + b.toFixed(1) + 'px, ' +
            r.toFixed(1) + 'px ' + t.toFixed(1) + 'px, ' +
            l.toFixed(1) + 'px ' + t.toFixed(1) + 'px)';
          flight.stage.style.webkitClipPath = clip;
          flight.stage.style.clipPath = clip;
        }
      }

      var c1x = Math.max(44, Math.min(vw - 44, sx + sideSign * Math.min(185, vw * 0.24)));
      var c1y = goingUp
        ? Math.max(64, sy - Math.min(210, vh * 0.3))
        : Math.min(vh - 64, sy + Math.min(210, vh * 0.3));
      var c2x = Math.max(44, Math.min(vw - 44, tx - sideSign * Math.min(165, vw * 0.22)));
      var c2y = Math.max(52, ty - Math.min(190, vh * 0.26));

      var u = rawT < 0.5
        ? 2 * rawT * rawT
        : 1 - Math.pow(-2 * rawT + 2, 2) / 2;

      var x = bezier(sx, c1x, c2x, tx, u);
      var y = bezier(sy, c1y, c2y, ty, u);

      var vx = x - prevX;
      var vy = y - prevY;
      var heading = (Math.abs(vx) + Math.abs(vy) > 0.2)
        ? Math.atan2(vy, vx) * (180 / Math.PI)
        : (goingUp ? -65 : 65);
      prevX = x;
      prevY = y;

      var scale = rawT < 0.5
        ? 0.82 + (rawT * 0.68)
        : 1.16 - ((rawT - 0.5) * 0.52);

      flight.plane.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) rotate(' + heading.toFixed(1) + 'deg) scale(' + scale.toFixed(3) + ')';
      flight.plane.style.opacity = '1';

      trail.push([x, y]);
      if (trail.length > 26) trail.shift();
      if (trail.length > 1) {
        var d = 'M ' + trail[0][0].toFixed(1) + ' ' + trail[0][1].toFixed(1);
        for (var k = 1; k < trail.length; k++) {
          d += ' L ' + trail[k][0].toFixed(1) + ' ' + trail[k][1].toFixed(1);
        }
        flight.glowPath.setAttribute('d', d);
        flight.corePath.setAttribute('d', d);
      }

      if (now - lastSparkTs > 85 && rawT < 0.86) {
        lastSparkTs = now;
        flight.emitSparks(x, y, 2, 18);
      }

      if (rawT < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        // Rocket vanished cleanly behind #contact-form -> spark rim & wake up the form!
        var endR = formEl.getBoundingClientRect();
        flight.emitSparks(endR.left + endR.width * 0.5, Math.max(12, endR.top - 4), 10, 62);

        formEl.classList.remove('is-arrived');
        void formEl.offsetWidth;
        formEl.classList.add('is-arrived');
        setTimeout(function () { formEl.classList.remove('is-arrived'); }, 1800);

        if (isHire) selectHiringTopic(true);
        else {
          var nameField = $('#cf-name', formEl);
          if (nameField) nameField.focus({ preventScroll: true });
        }

        flight.svg.style.transition = 'opacity 320ms ease-out';
        flight.svg.style.opacity = '0';
        flight.plane.style.opacity = '0';
        setTimeout(function () {
          if (alive) {
            flight.stage.remove();
            activeRocketCleanup = null;
          }
        }, 680);
      }
    }

    rafId = requestAnimationFrame(step);
  }

  window.__portfolio.flyToContactForm = flyToContactForm;

  /* ---------- 14b. 6 Unique Section Navigation Flights (About → Certifications) ---------- */
  var NAV_FLIGHTS = {
    about: {
      icon: 'user',
      variant: 'about',
      trail: 'solid',
      pathMode: 'lens',
      orientMode: 'upright',
      colors: ['#14b8a6', '#5eead4', '#38bdf8'],
      arriveColor: '#14b8a6',
      targetSel: '#about .about__photo',
      orbit: true
    },
    achievements: {
      icon: 'trophy',
      variant: 'achievements',
      trail: 'stars',
      pathMode: 'vault',
      orientMode: 'tilt',
      colors: ['#f59e0b', '#fcd34d', '#fb923c'],
      arriveColor: '#f59e0b',
      targetSel: '#achievements .award--feature',
      orbit: true
    },
    'timeline-section': {
      icon: 'briefcase',
      variant: 'experience',
      trail: 'dotted',
      pathMode: 'blueprint',
      orientMode: 'tilt',
      colors: ['#0ea5e9', '#38bdf8', '#6366f1'],
      arriveColor: '#38bdf8',
      targetSel: '#timeline-section .timeline__item',
      orbit: true
    },
    projects: {
      icon: 'rocket',
      variant: 'projects',
      trail: 'plasma',
      pathMode: 'slingshot',
      orientMode: 'heading',
      colors: ['#06b6d4', '#38bdf8', '#8b5cf6'],
      arriveColor: '#8b5cf6',
      targetSel: '#projects-grid .project__card',
      flame: true
    },
    skill: {
      icon: 'code',
      variant: 'skills',
      trail: 'solid',
      pathMode: 'wave',
      orientMode: 'spin',
      colors: ['#10b981', '#14b8a6', '#38bdf8'],
      arriveColor: '#10b981',
      targetSel: '#skill .logo-stage',
      orbit: true
    },
    certifications: {
      icon: 'award',
      variant: 'certifications',
      trail: 'double',
      pathMode: 'ribbon',
      orientMode: 'tilt',
      colors: ['#f59e0b', '#f43f5e', '#14b8a6'],
      arriveColor: '#f59e0b',
      targetSel: '#featured-certs-grid .cert--winner',
      orbit: true
    }
  };

  function flyToSection(triggerEl, sectionId) {
    var cfg = NAV_FLIGHTS[sectionId];
    var sectionEl = cfg && doc.getElementById(sectionId);
    if (!cfg || !sectionEl) return false;

    if (window.__portfolio.cancelScrollGlide) window.__portfolio.cancelScrollGlide();
    if (activeRocketCleanup) activeRocketCleanup();

    var header = $('.site-header');
    var headerOffset = header ? header.getBoundingClientRect().height + 16 : 84;
    var startScrollY = window.scrollY || root.scrollTop || 0;
    var vw = window.innerWidth || 1200;
    var vh = window.innerHeight || 800;
    var maxScroll = Math.max(0, root.scrollHeight - vh);
    var destScrollY = Math.max(0, Math.min(maxScroll, sectionEl.getBoundingClientRect().top + startScrollY - headerOffset));

    try {
      var h = '#' + sectionId;
      if (location.hash !== h) history.pushState(null, '', h);
    } catch (err) { }

    if (reduceMotion.matches) {
      window.scrollTo(0, destScrollY);
      return true;
    }

    var targetCard = $(cfg.targetSel) || sectionEl;
    var oRect = triggerEl ? triggerEl.getBoundingClientRect() : null;
    var sx = (oRect && oRect.width > 4 && oRect.left >= 0 && oRect.left <= vw)
      ? oRect.left + oRect.width * 0.5
      : vw * 0.5;
    var sy = (oRect && oRect.height > 4 && oRect.top >= 0 && oRect.top <= vh)
      ? oRect.top + oRect.height * 0.5
      : 38;

    var goingUp = destScrollY < startScrollY - 40;
    var ns = 'http://www.w3.org/2000/svg';
    var stage = el('div', { class: 'nav-flight nav-flight--' + cfg.trail, 'aria-hidden': 'true' });

    var svg = doc.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'nav-flight__svg');
    svg.setAttribute('viewBox', '0 0 ' + vw + ' ' + vh);
    var defs = doc.createElementNS(ns, 'defs');
    var grad = doc.createElementNS(ns, 'linearGradient');
    grad.setAttribute('id', 'nav-flight-grad');
    grad.setAttribute('gradientUnits', 'userSpaceOnUse');
    grad.setAttribute('x1', '0'); grad.setAttribute('y1', goingUp ? String(vh) : '0');
    grad.setAttribute('x2', String(vw)); grad.setAttribute('y2', goingUp ? '0' : String(vh));
    [
      ['0%', cfg.colors[0], '0.14'],
      ['50%', cfg.colors[1], '0.9'],
      ['100%', cfg.colors[2], '1']
    ].forEach(function (st) {
      var stop = doc.createElementNS(ns, 'stop');
      stop.setAttribute('offset', st[0]);
      stop.setAttribute('stop-color', st[1]);
      stop.setAttribute('stop-opacity', st[2]);
      grad.appendChild(stop);
    });
    defs.appendChild(grad);
    svg.appendChild(defs);

    var glowPath = doc.createElementNS(ns, 'path');
    glowPath.setAttribute('class', 'nav-flight__glow');
    var corePath = doc.createElementNS(ns, 'path');
    corePath.setAttribute('class', 'nav-flight__core');
    svg.appendChild(glowPath);
    svg.appendChild(corePath);
    stage.appendChild(svg);

    var badgeKids = [];
    if (cfg.orbit) badgeKids.push(el('span', { class: 'nav-fly__orbit' }));
    if (cfg.flame) badgeKids.push(el('span', { class: 'nav-fly__flame' }));
    badgeKids.push(el('span', { class: 'nav-fly__glyph' }, [icon(cfg.icon)]));

    var emblem = el('div', { class: 'nav-fly nav-fly--' + cfg.variant }, [
      el('span', { class: 'nav-fly__badge' }, badgeKids)
    ]);
    stage.appendChild(emblem);
    doc.body.appendChild(stage);

    function emitSparks(x, y, count, spread) {
      for (var i = 0; i < count; i++) {
        var ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.55;
        var dist = spread * (0.45 + Math.random() * 0.75);
        var sp = el('span', { class: 'rocket-spark' });
        sp.style.setProperty('--sx', x.toFixed(1) + 'px');
        sp.style.setProperty('--sy', y.toFixed(1) + 'px');
        sp.style.setProperty('--dx', (Math.cos(ang) * dist).toFixed(1) + 'px');
        sp.style.setProperty('--dy', (Math.sin(ang) * dist).toFixed(1) + 'px');
        sp.style.setProperty('--spark-c', cfg.colors[i % cfg.colors.length]);
        sp.style.setProperty('--spark-d', Math.round(440 + Math.random() * 240) + 'ms');
        stage.appendChild(sp);
        setTimeout(function (node) { return function () { node.remove(); }; }(sp), 760);
      }
    }

    var rafId = null;
    var alive = true;
    function stopOnUser() {
      if (!alive) return;
      alive = false;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('wheel', stopOnUser);
      window.removeEventListener('touchstart', stopOnUser);
      stage.style.transition = 'opacity 200ms ease-out';
      stage.style.opacity = '0';
      setTimeout(function () {
        stage.remove();
        if (activeRocketCleanup === cleanup) activeRocketCleanup = null;
      }, 220);
    }
    function cleanup() {
      alive = false;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('wheel', stopOnUser);
      window.removeEventListener('touchstart', stopOnUser);
      stage.remove();
      activeRocketCleanup = null;
    }
    activeRocketCleanup = cleanup;
    window.addEventListener('wheel', stopOnUser, { passive: true });
    window.addEventListener('touchstart', stopOnUser, { passive: true });

    // Launch sparks right from the clicked menu item
    emitSparks(sx, sy, 7, 38);

    var tRectInit = targetCard.getBoundingClientRect();
    var targetDocTop = tRectInit.top + startScrollY;
    var estTx = Math.max(64, Math.min(vw - 64, tRectInit.left + tRectInit.width * 0.5));
    var estTy = Math.max(headerOffset + 40, Math.min(vh - 90, (targetDocTop - destScrollY) + Math.min(tRectInit.height * 0.38, 150)));
    var sideSign = sx < vw * 0.5 ? 1 : -1;

    var scrollDist = Math.abs(destScrollY - startScrollY);
    var DURATION = scrollDist < 220 ? 840 : 1320;
    var startTs = performance.now();
    var trail = [];
    var prevX = sx, prevY = sy;
    var lastSparkTs = startTs;

    function bezier(a, b, c, d, u) {
      var inv = 1 - u;
      return inv * inv * inv * a + 3 * inv * inv * u * b + 3 * inv * u * u * c + u * u * u * d;
    }

    function step(now) {
      if (!alive) return;
      var rawT = Math.min(1, (now - startTs) / DURATION);

      // Smoothly glide viewport to the destination section
      if (scrollDist > 2) {
        var sp = Math.max(0, Math.min(1, (rawT - 0.06) / 0.74));
        var se = sp < 0.5 ? 4 * sp * sp * sp : 1 - Math.pow(-2 * sp + 2, 3) / 2;
        window.scrollTo(0, startScrollY + (destScrollY - startScrollY) * se);
      }

      // Live target lock + GPU behind-the-card cutout so each emblem tucks seamlessly behind its hero card
      var tx = estTx;
      var ty = estTy;
      if (rawT > 0.48) {
        var lr = targetCard.getBoundingClientRect();
        var ltx = Math.max(48, Math.min(vw - 48, lr.left + lr.width * 0.5));
        var lty = Math.max(headerOffset + 24, Math.min(vh - 60, lr.top + Math.min(lr.height * 0.36, 150)));
        var blend = Math.min(1, (rawT - 0.48) / 0.24);
        tx = estTx + (ltx - estTx) * blend;
        ty = estTy + (lty - estTy) * blend;

        if (rawT > 0.6 && lr.width > 40 && lr.height > 40 && lr.bottom > 0 && lr.top < vh) {
          var l = lr.left + 2, t = lr.top + 2, r = lr.right - 2, b = lr.bottom - 2;
          var clip = 'polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ' +
            l.toFixed(1) + 'px ' + t.toFixed(1) + 'px, ' +
            l.toFixed(1) + 'px ' + b.toFixed(1) + 'px, ' +
            r.toFixed(1) + 'px ' + b.toFixed(1) + 'px, ' +
            r.toFixed(1) + 'px ' + t.toFixed(1) + 'px, ' +
            l.toFixed(1) + 'px ' + t.toFixed(1) + 'px)';
          stage.style.webkitClipPath = clip;
          stage.style.clipPath = clip;
        }
      }

      var u = cfg.pathMode === 'slingshot'
        ? (rawT < 0.42 ? 2.4 * rawT * rawT : 1 - Math.pow(1 - rawT, 2.35) * 0.94)
        : (rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2);
      u = Math.max(0, Math.min(1, u));

      var x, y;
      if (cfg.pathMode === 'vault') {
        // Heroic parabolic trophy arc vaulting upward before crowning the 1st Prize card
        x = sx + (tx - sx) * u + Math.sin(u * Math.PI) * sideSign * Math.min(115, vw * 0.14);
        y = sy + (ty - sy) * u - Math.sin(u * Math.PI) * Math.min(165, vh * 0.24);
      } else if (cfg.pathMode === 'blueprint') {
        // Architectural stepped career curve
        x = sx + (tx - sx) * u + Math.sin(u * Math.PI * 2) * sideSign * Math.min(92, vw * 0.13);
        y = sy + (ty - sy) * u + Math.sin(u * Math.PI) * (goingUp ? -75 : 75);
      } else if (cfg.pathMode === 'wave') {
        // Playful sinusoidal circuit-wave glide across the viewport
        x = sx + (tx - sx) * u + Math.sin(u * Math.PI * 3) * sideSign * Math.min(72, vw * 0.11);
        y = sy + (ty - sy) * u + Math.sin(u * Math.PI) * (goingUp ? -48 : 56);
      } else if (cfg.pathMode === 'ribbon') {
        // Wide graceful silk-ribbon sweep
        var rc1x = Math.max(44, Math.min(vw - 44, sx - sideSign * Math.min(200, vw * 0.26)));
        var rc1y = Math.min(vh - 64, sy + Math.min(180, vh * 0.26));
        var rc2x = Math.max(44, Math.min(vw - 44, tx + sideSign * Math.min(190, vw * 0.24)));
        var rc2y = Math.max(54, ty - Math.min(170, vh * 0.22));
        x = bezier(sx, rc1x, rc2x, tx, u);
        y = bezier(sy, rc1y, rc2y, ty, u);
      } else {
        // Expressive smooth lens / slingshot Bézier sweep
        var c1x = Math.max(44, Math.min(vw - 44, sx + sideSign * Math.min(175, vw * 0.22)));
        var c1y = goingUp
          ? Math.max(64, sy - Math.min(190, vh * 0.28))
          : Math.min(vh - 64, sy + Math.min(195, vh * 0.28));
        var c2x = Math.max(44, Math.min(vw - 44, tx - sideSign * Math.min(155, vw * 0.2)));
        var c2y = Math.max(54, ty - Math.min(175, vh * 0.24));
        x = bezier(sx, c1x, c2x, tx, u);
        y = bezier(sy, c1y, c2y, ty, u);
      }

      var vx = x - prevX;
      var vy = y - prevY;
      prevX = x;
      prevY = y;

      var rot = 0;
      if (cfg.orientMode === 'heading') {
        rot = (Math.abs(vx) + Math.abs(vy) > 0.2) ? Math.atan2(vy, vx) * (180 / Math.PI) : 65;
      } else if (cfg.orientMode === 'spin') {
        rot = rawT * 540;
      } else if (cfg.orientMode === 'tilt') {
        rot = Math.max(-20, Math.min(20, vx * 1.15));
      } else {
        rot = Math.sin(rawT * Math.PI) * -10 * sideSign;
      }

      var scale = rawT < 0.5 ? 0.8 + rawT * 0.72 : 1.16 - (rawT - 0.5) * 0.54;
      emblem.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) rotate(' + rot.toFixed(1) + 'deg) scale(' + scale.toFixed(3) + ')';

      trail.push([x, y]);
      if (trail.length > 26) trail.shift();
      if (trail.length > 1) {
        var d = 'M ' + trail[0][0].toFixed(1) + ' ' + trail[0][1].toFixed(1);
        for (var k = 1; k < trail.length; k++) {
          d += ' L ' + trail[k][0].toFixed(1) + ' ' + trail[k][1].toFixed(1);
        }
        glowPath.setAttribute('d', d);
        corePath.setAttribute('d', d);
      }

      if (now - lastSparkTs > 90 && rawT < 0.86) {
        lastSparkTs = now;
        emitSparks(x, y, 2, 18);
      }

      if (rawT < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        window.removeEventListener('wheel', stopOnUser);
        window.removeEventListener('touchstart', stopOnUser);

        var endR = targetCard.getBoundingClientRect();
        emitSparks(endR.left + endR.width * 0.5, Math.max(16, endR.top - 2), 10, 58);

        targetCard.style.setProperty('--arrive-c', cfg.arriveColor);
        targetCard.classList.remove('is-nav-arrived');
        void targetCard.offsetWidth;
        targetCard.classList.add('is-nav-arrived');
        setTimeout(function () {
          targetCard.classList.remove('is-nav-arrived');
        }, 1500);

        svg.style.transition = 'opacity 320ms ease-out';
        svg.style.opacity = '0';
        emblem.style.opacity = '0';
        setTimeout(function () {
          if (alive) {
            stage.remove();
            if (activeRocketCleanup === cleanup) activeRocketCleanup = null;
          }
        }, 620);
      }
    }

    rafId = requestAnimationFrame(step);
    return true;
  }

  window.__portfolio.flyToSection = flyToSection;

  /* ---------- 14c. Creative Resume Actions (Download Top-Right Beacon & 3D View Launch) ---------- */
  function initResumeActions() {
    var largeViewport = window.matchMedia('(min-width: 48em)');
    var activeDockTimer = null;

    function launchResumeDownloadFlight(triggerEl) {
      // Strictly Desktop, Tablet & TV ONLY — zero flight animation on mobile (< 768px) or reduced motion
      if (!largeViewport.matches || (window.innerWidth || 0) < 768 || reduceMotion.matches) return;

      var vw = window.innerWidth || 1280;
      var vh = window.innerHeight || 800;
      var rect = triggerEl.getBoundingClientRect();
      var sx = rect.left + rect.width * 0.5;
      var sy = rect.top + rect.height * 0.5;
      var tx = vw - 52;
      var ty = 22;

      var prevDock = $('.dl-dock');
      if (prevDock) prevDock.remove();
      clearTimeout(activeDockTimer);

      var ns = 'http://www.w3.org/2000/svg';
      var stage = el('div', { class: 'nav-flight nav-flight--stars', 'aria-hidden': 'true' });

      var svg = doc.createElementNS(ns, 'svg');
      svg.setAttribute('class', 'nav-flight__svg');
      svg.setAttribute('viewBox', '0 0 ' + vw + ' ' + vh);
      var defs = doc.createElementNS(ns, 'defs');
      var grad = doc.createElementNS(ns, 'linearGradient');
      grad.setAttribute('id', 'nav-flight-grad');
      grad.setAttribute('gradientUnits', 'userSpaceOnUse');
      grad.setAttribute('x1', String(sx)); grad.setAttribute('y1', String(sy));
      grad.setAttribute('x2', String(tx)); grad.setAttribute('y2', String(ty));
      [
        ['0%', '#14b8a6', '0.16'],
        ['55%', '#38bdf8', '0.92'],
        ['100%', '#fcd34d', '1']
      ].forEach(function (st) {
        var stop = doc.createElementNS(ns, 'stop');
        stop.setAttribute('offset', st[0]);
        stop.setAttribute('stop-color', st[1]);
        stop.setAttribute('stop-opacity', st[2]);
        grad.appendChild(stop);
      });
      defs.appendChild(grad);
      svg.appendChild(defs);

      var glowPath = doc.createElementNS(ns, 'path');
      glowPath.setAttribute('class', 'nav-flight__glow');
      var corePath = doc.createElementNS(ns, 'path');
      corePath.setAttribute('class', 'nav-flight__core');
      svg.appendChild(glowPath);
      svg.appendChild(corePath);
      stage.appendChild(svg);

      var orb = el('div', { class: 'dl-orb' }, [icon('download'), 'PDF']);
      stage.appendChild(orb);
      doc.body.appendChild(stage);

      var colors = ['#5eead4', '#38bdf8', '#fcd34d'];
      function emitSparks(x, y, count, spread) {
        for (var i = 0; i < count; i++) {
          var ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
          var dist = spread * (0.45 + Math.random() * 0.75);
          var sp = el('span', { class: 'rocket-spark' });
          sp.style.setProperty('--sx', x.toFixed(1) + 'px');
          sp.style.setProperty('--sy', y.toFixed(1) + 'px');
          sp.style.setProperty('--dx', (Math.cos(ang) * dist).toFixed(1) + 'px');
          sp.style.setProperty('--dy', (Math.sin(ang) * dist).toFixed(1) + 'px');
          sp.style.setProperty('--spark-c', colors[i % colors.length]);
          sp.style.setProperty('--spark-d', '480ms');
          stage.appendChild(sp);
          setTimeout(function (n) { return function () { n.remove(); }; }(sp), 580);
        }
      }

      emitSparks(sx, sy, 7, 36);

      var c1x = Math.min(vw - 80, sx + (tx - sx) * 0.35 + 40);
      var c1y = Math.max(40, sy - Math.min(180, vh * 0.28));
      var c2x = Math.min(vw - 36, tx - 30);
      var c2y = Math.max(24, ty + Math.min(150, vh * 0.2));
      var DURATION = 820;
      var startTs = performance.now();
      var trail = [];

      function bezier(a, b, c, d, u) {
        var inv = 1 - u;
        return inv * inv * inv * a + 3 * inv * inv * u * b + 3 * inv * u * u * c + u * u * u * d;
      }

      function step(now) {
        var rawT = Math.min(1, (now - startTs) / DURATION);
        var u = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;
        var x = bezier(sx, c1x, c2x, tx, u);
        var y = bezier(sy, c1y, c2y, ty, u);
        var scale = rawT < 0.5 ? 0.86 + rawT * 0.44 : 1.08 - (rawT - 0.5) * 0.52;
        var tilt = Math.sin(rawT * Math.PI) * -10;

        orb.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) translate(-50%,-50%) rotate(' + tilt.toFixed(1) + 'deg) scale(' + scale.toFixed(3) + ')';
        orb.style.opacity = rawT > 0.88 ? Math.max(0, (1 - rawT) * 8).toFixed(2) : '1';

        trail.push([x, y]);
        if (trail.length > 24) trail.shift();
        if (trail.length > 1) {
          var d = 'M ' + trail[0][0].toFixed(1) + ' ' + trail[0][1].toFixed(1);
          for (var k = 1; k < trail.length; k++) d += ' L ' + trail[k][0].toFixed(1) + ' ' + trail[k][1].toFixed(1);
          glowPath.setAttribute('d', d);
          corePath.setAttribute('d', d);
        }

        if (rawT < 1) {
          requestAnimationFrame(step);
        } else {
          emitSparks(tx, ty + 6, 9, 44);
          svg.style.transition = 'opacity 280ms ease-out';
          svg.style.opacity = '0';
          setTimeout(function () { stage.remove(); }, 540);

          // Park a sleek top-right pointer right beneath Chrome's native Downloads icon
          var dock = el('div', { class: 'dl-dock', role: 'status', 'aria-live': 'polite' }, [
            el('span', { class: 'dl-dock__badge', 'aria-hidden': 'true' }, [icon('arrow-up')]),
            el('span', { class: 'dl-dock__text' }, [
              el('strong', { class: 'dl-dock__title', text: 'Downloading Resume' }),
              el('span', { class: 'dl-dock__sub', text: 'Check Downloads top-right' })
            ])
          ]);
          doc.body.appendChild(dock);
          requestAnimationFrame(function () {
            requestAnimationFrame(function () { dock.classList.add('is-visible'); });
          });
          activeDockTimer = setTimeout(function () {
            dock.classList.add('is-leaving');
            setTimeout(function () { dock.remove(); }, 340);
          }, 2700);
        }
      }

      requestAnimationFrame(step);
    }

    function launchResumeViewPortal(triggerEl, href) {
      var vw = window.innerWidth || 1200;
      var vh = window.innerHeight || 800;
      var rect = triggerEl.getBoundingClientRect();
      var sx = rect.left + rect.width * 0.5;
      var sy = rect.top + rect.height * 0.5;
      var tx = Math.min(vw - 44, Math.max(vw * 0.65, sx + 110));
      var ty = 22;

      var stage = el('div', { class: 'nav-flight', 'aria-hidden': 'true' });

      // Expanding launch portal ring right on the View Resume button
      var ring = el('span', { class: 'resume-portal-ring' });
      ring.style.setProperty('--px', sx.toFixed(1) + 'px');
      ring.style.setProperty('--py', sy.toFixed(1) + 'px');
      stage.appendChild(ring);

      // 3D Miniature Resume PDF Sheet that unfolds, gleams, and soars into a new tab
      var sheet = el('div', { class: 'resume-sheet-fly' }, [
        el('span', { class: 'resume-sheet-fly__bar' }),
        el('span', { class: 'resume-sheet-fly__line' }),
        el('span', { class: 'resume-sheet-fly__line resume-sheet-fly__line--short' }),
        el('span', { class: 'resume-sheet-fly__line' }),
        el('span', { class: 'resume-sheet-fly__tag', text: 'PDF' }),
        el('span', { class: 'resume-sheet-fly__shine' })
      ]);
      stage.appendChild(sheet);
      doc.body.appendChild(stage);

      var colors = ['#5eead4', '#38bdf8', '#fcd34d'];
      for (var i = 0; i < 8; i++) {
        var ang = (Math.PI * 2 * i) / 8;
        var dist = 34 + Math.random() * 24;
        var sp = el('span', { class: 'rocket-spark' });
        sp.style.setProperty('--sx', sx.toFixed(1) + 'px');
        sp.style.setProperty('--sy', sy.toFixed(1) + 'px');
        sp.style.setProperty('--dx', (Math.cos(ang) * dist).toFixed(1) + 'px');
        sp.style.setProperty('--dy', (Math.sin(ang) * dist).toFixed(1) + 'px');
        sp.style.setProperty('--spark-c', colors[i % colors.length]);
        sp.style.setProperty('--spark-d', '460ms');
        stage.appendChild(sp);
      }

      var DURATION = 480;
      var startTs = performance.now();
      function step(now) {
        var t = Math.min(1, (now - startTs) / DURATION);
        var ease = 1 - Math.pow(1 - t, 3);
        var x = sx + (tx - sx) * ease;
        var y = sy + (ty - sy) * ease - Math.sin(t * Math.PI) * Math.min(72, vh * 0.12);
        var rotY = (1 - Math.min(1, t * 2.1)) * -32;
        var rotZ = Math.sin(t * Math.PI) * 10;
        var sc = t < 0.48 ? 0.52 + (t / 0.48) * 0.74 : 1.26 - ((t - 0.48) / 0.52) * 0.66;
        var op = t > 0.78 ? Math.max(0, (1 - t) / 0.22) : 1;

        sheet.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) perspective(560px) rotateY(' + rotY.toFixed(1) + 'deg) rotateZ(' + rotZ.toFixed(1) + 'deg) scale(' + sc.toFixed(3) + ')';
        sheet.style.opacity = op.toFixed(3);

        if (t < 1) {
          requestAnimationFrame(step);
        } else {
          stage.remove();
          var win = window.open(href, '_blank');
          if (win) {
            try { win.opener = null; } catch (err) { }
          } else {
            location.href = href;
          }
        }
      }

      requestAnimationFrame(step);
    }

    doc.addEventListener('click', function (e) {
      var dlBtn = e.target.closest('[data-resume-download]');
      if (dlBtn) {
        launchResumeDownloadFlight(dlBtn);
        return;
      }
      var viewBtn = e.target.closest('[data-resume-view]');
      if (viewBtn && !reduceMotion.matches && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
        var href = viewBtn.getAttribute('href') || 'RESUME.pdf';
        e.preventDefault();
        launchResumeViewPortal(viewBtn, href);
      }
    });

    window.__portfolio.launchResumeDownload = launchResumeDownloadFlight;
    window.__portfolio.launchResumeView = launchResumeViewPortal;
  }

  /* ---------- 14d. Original Brand Social Icon Portal Launches (Home, Contact & Footer) ---------- */
  function initSocialLaunches() {
    var SOCIAL_BRANDS = {
      github: {
        icon: 'github',
        fill: true,
        colors: ['#a855f7', '#6e5494', '#f3f6fa'],
        ring: '#a855f7'
      },
      linkedin: {
        icon: 'linkedin',
        fill: true,
        colors: ['#0a66c2', '#38bdf8', '#bae6fd'],
        ring: '#0a66c2'
      },
      email: {
        icon: 'mail',
        fill: false,
        colors: ['#ea4335', '#fbbf24', '#34d399'],
        ring: '#f59e0b'
      },
      whatsapp: {
        icon: 'whatsapp',
        fill: true,
        colors: ['#25d366', '#4ade80', '#128c7e'],
        ring: '#25d366'
      },
      instagram: {
        icon: 'instagram',
        fill: true,
        colors: ['#f58529', '#dd2a7b', '#8134af'],
        ring: '#dd2a7b'
      }
    };

    function detectSocialBrand(link) {
      var href = (link.getAttribute('href') || '').toLowerCase();
      if (href.indexOf('github.com') !== -1) return 'github';
      if (href.indexOf('linkedin.com') !== -1) return 'linkedin';
      if (href.indexOf('mailto:') === 0) return 'email';
      if (href.indexOf('wa.me') !== -1 || href.indexOf('whatsapp.com') !== -1) return 'whatsapp';
      if (href.indexOf('instagram.com') !== -1) return 'instagram';
      return '';
    }

    function launchSocialPortal(link, brandKey) {
      var cfg = SOCIAL_BRANDS[brandKey];
      if (!cfg) return;
      var href = link.getAttribute('href') || '';
      var vw = window.innerWidth || 1200;
      var vh = window.innerHeight || 800;
      var rect = link.getBoundingClientRect();
      var sx = rect.left + rect.width * 0.5;
      var sy = rect.top + rect.height * 0.5;
      var sideSign = sx < vw * 0.5 ? 1 : -1;
      var tx = Math.max(44, Math.min(vw - 44, sx + sideSign * Math.min(130, vw * 0.2)));
      var ty = 20;

      link.classList.add('is-launching');
      setTimeout(function () { link.classList.remove('is-launching'); }, 540);

      var ns = 'http://www.w3.org/2000/svg';
      var stage = el('div', { class: 'nav-flight', 'aria-hidden': 'true' });

      var svg = doc.createElementNS(ns, 'svg');
      svg.setAttribute('class', 'nav-flight__svg');
      svg.setAttribute('viewBox', '0 0 ' + vw + ' ' + vh);
      var defs = doc.createElementNS(ns, 'defs');
      var gradId = 'social-grad-' + brandKey;
      var grad = doc.createElementNS(ns, 'linearGradient');
      grad.setAttribute('id', gradId);
      grad.setAttribute('gradientUnits', 'userSpaceOnUse');
      grad.setAttribute('x1', String(sx)); grad.setAttribute('y1', String(sy));
      grad.setAttribute('x2', String(tx)); grad.setAttribute('y2', String(ty));
      [
        ['0%', cfg.colors[0], '0.16'],
        ['50%', cfg.colors[1], '0.92'],
        ['100%', cfg.colors[2], '1']
      ].forEach(function (st) {
        var stop = doc.createElementNS(ns, 'stop');
        stop.setAttribute('offset', st[0]);
        stop.setAttribute('stop-color', st[1]);
        stop.setAttribute('stop-opacity', st[2]);
        grad.appendChild(stop);
      });
      defs.appendChild(grad);
      svg.appendChild(defs);

      var glowPath = doc.createElementNS(ns, 'path');
      glowPath.setAttribute('class', 'nav-flight__glow');
      glowPath.style.stroke = 'url(#' + gradId + ')';
      var corePath = doc.createElementNS(ns, 'path');
      corePath.setAttribute('class', 'nav-flight__core');
      corePath.style.stroke = 'url(#' + gradId + ')';
      svg.appendChild(glowPath);
      svg.appendChild(corePath);
      stage.appendChild(svg);

      // Brand-colored expanding portal ring right at the clicked icon
      var ring = el('span', { class: 'social-portal-ring' });
      ring.style.setProperty('--px', sx.toFixed(1) + 'px');
      ring.style.setProperty('--py', sy.toFixed(1) + 'px');
      ring.style.setProperty('--soc-c', cfg.ring);
      stage.appendChild(ring);

      // Authentic original brand icon flying smoothly into a new tab
      var fly = el('div', { class: 'social-fly social-fly--' + brandKey }, [
        el('span', { class: 'social-fly__badge' }, [
          icon(cfg.icon, cfg.fill ? 'icon--fill' : '')
        ])
      ]);
      stage.appendChild(fly);
      doc.body.appendChild(stage);

      for (var i = 0; i < 8; i++) {
        var ang = (Math.PI * 2 * i) / 8 + (Math.random() - 0.5) * 0.4;
        var dist = 34 + Math.random() * 26;
        var sp = el('span', { class: 'rocket-spark' });
        sp.style.setProperty('--sx', sx.toFixed(1) + 'px');
        sp.style.setProperty('--sy', sy.toFixed(1) + 'px');
        sp.style.setProperty('--dx', (Math.cos(ang) * dist).toFixed(1) + 'px');
        sp.style.setProperty('--dy', (Math.sin(ang) * dist).toFixed(1) + 'px');
        sp.style.setProperty('--spark-c', cfg.colors[i % cfg.colors.length]);
        sp.style.setProperty('--spark-d', '450ms');
        stage.appendChild(sp);
      }

      var c1x = Math.max(36, Math.min(vw - 36, sx + sideSign * Math.min(105, vw * 0.16)));
      var c1y = Math.max(36, sy - Math.min(155, vh * 0.24));
      var c2x = Math.max(36, Math.min(vw - 36, tx - sideSign * 26));
      var c2y = Math.max(20, ty + Math.min(125, vh * 0.18));
      var DURATION = 460;
      var startTs = performance.now();
      var trail = [];

      function bezier(a, b, c, d, u) {
        var inv = 1 - u;
        return inv * inv * inv * a + 3 * inv * inv * u * b + 3 * inv * u * u * c + u * u * u * d;
      }

      function step(now) {
        var t = Math.min(1, (now - startTs) / DURATION);
        var u = 1 - Math.pow(1 - t, 2.6);
        var x = bezier(sx, c1x, c2x, tx, u);
        var y = bezier(sy, c1y, c2y, ty, u);
        var sc = t < 0.45 ? 0.85 + (t / 0.45) * 0.48 : 1.33 - ((t - 0.45) / 0.55) * 0.65;
        var rot = Math.sin(t * Math.PI) * (sideSign * 14);
        var op = t > 0.78 ? Math.max(0, (1 - t) / 0.22) : 1;

        fly.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) rotate(' + rot.toFixed(1) + 'deg) scale(' + sc.toFixed(3) + ')';
        fly.style.opacity = op.toFixed(3);

        trail.push([x, y]);
        if (trail.length > 20) trail.shift();
        if (trail.length > 1) {
          var d = 'M ' + trail[0][0].toFixed(1) + ' ' + trail[0][1].toFixed(1);
          for (var k = 1; k < trail.length; k++) d += ' L ' + trail[k][0].toFixed(1) + ' ' + trail[k][1].toFixed(1);
          glowPath.setAttribute('d', d);
          corePath.setAttribute('d', d);
        }

        if (t < 1) {
          requestAnimationFrame(step);
        } else {
          stage.remove();
          if (href.toLowerCase().indexOf('mailto:') === 0) {
            location.href = href;
          } else {
            var win = window.open(href, '_blank');
            if (win) {
              try { win.opener = null; } catch (err) { }
            } else {
              location.href = href;
            }
          }
        }
      }

      requestAnimationFrame(step);
    }

    doc.addEventListener('click', function (e) {
      if (e.defaultPrevented || reduceMotion.matches || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var link = e.target.closest('.socials a, .contact__method a, .site-footer a[href^="mailto:"]');
      if (!link) return;
      var brand = detectSocialBrand(link);
      if (!brand) return;
      e.preventDefault();
      launchSocialPortal(link, brand);
    });

    window.__portfolio.launchSocialPortal = launchSocialPortal;
  }

  function showHeroDeliveryConfirmation(data) {
    var stage = $('.hero .portrait-stage');
    var portrait = $('.hero .portrait');
    if (!stage) return;

    // Celebratory concentric ripples + highlight glow expanding from behind Lokesh's hero photo
    if (portrait && !reduceMotion.matches) {
      portrait.classList.add('is-delivered');
      var r1 = el('span', { class: 'portrait-ripple', 'aria-hidden': 'true' });
      var r2 = el('span', { class: 'portrait-ripple portrait-ripple--gold', 'aria-hidden': 'true' });
      portrait.appendChild(r1);
      portrait.appendChild(r2);
      setTimeout(function () {
        r1.remove();
        r2.remove();
      }, 1250);
      setTimeout(function () {
        portrait.classList.remove('is-delivered');
      }, 2800);
      if (window.__portfolio.boostSpinner) window.__portfolio.boostSpinner();
    }

    // Replace any previous emerging envelope cleanly
    var existing = $('.mail-pop', stage);
    if (existing) existing.remove();

    var firstName = (data && data.name ? data.name.trim().split(/\s+/)[0] : '').slice(0, 32);
    var subText = (firstName ? 'Thank you, ' + firstName + ' — ' : 'Thank you! ') +
      (data && data.email ? 'Lokesh M will reply to ' + data.email + ' within 24 hrs.' : 'Lokesh M will reply within 24 hrs.');

    var ns = 'http://www.w3.org/2000/svg';
    function makeSvg(vb, shapes) {
      var s = doc.createElementNS(ns, 'svg');
      s.setAttribute('viewBox', vb);
      s.setAttribute('preserveAspectRatio', 'none');
      s.setAttribute('aria-hidden', 'true');
      shapes.forEach(function (cfg) {
        var p = doc.createElementNS(ns, cfg.tag);
        Object.keys(cfg.attrs).forEach(function (k) { p.setAttribute(k, cfg.attrs[k]); });
        s.appendChild(p);
      });
      return s;
    }

    // Front V-pocket geometric folds (borderless layered tonal shading)
    var frontSvg = makeSvg('0 0 360 112', [
      { tag: 'polygon', attrs: { class: 'mail-fold-left', points: '0,4 180,62 0,112' } },
      { tag: 'polygon', attrs: { class: 'mail-fold-right', points: '360,4 180,62 360,112' } },
      { tag: 'polygon', attrs: { class: 'mail-fold-bottom', points: '0,112 180,50 360,112' } },
      { tag: 'polyline', attrs: { class: 'mail-fold-crease', points: '2,111 180,50 358,111' } }
    ]);

    // 3D hinged top triangular flap
    var flapSvg = makeSvg('0 0 360 74', [
      { tag: 'polygon', attrs: { class: 'mail-flap-fill', points: '0,0 360,0 180,72' } }
    ]);

    var closeBtn = el('button', {
      class: 'mail-letter__close',
      type: 'button',
      'aria-label': 'Close mail confirmation'
    }, [icon('x')]);

    var letter = el('div', { class: 'mail-env__letter' }, [
      el('div', { class: 'mail-letter__top' }, [
        el('span', { class: 'mail-letter__kicker' }, [
          el('span', { class: 'mail-letter__badge', 'aria-hidden': 'true' }, [icon('check')]),
          'Mail Delivered'
        ]),
        closeBtn
      ]),
      el('strong', { class: 'mail-letter__title', text: 'Your form is submitted successfully!' }),
      el('span', { class: 'mail-letter__sub', text: subText }),
      el('span', { class: 'mail-letter__timer', 'aria-hidden': 'true' })
    ]);

    var mailPop = el('div', {
      class: 'mail-pop',
      role: 'status',
      'aria-live': 'polite'
    }, [
      el('div', { class: 'mail-env' }, [
        el('div', { class: 'mail-env__back', 'aria-hidden': 'true' }),
        letter,
        el('div', { class: 'mail-env__front', 'aria-hidden': 'true' }, [frontSvg]),
        el('div', { class: 'mail-env__flap', 'aria-hidden': 'true' }, [
          flapSvg,
          el('span', { class: 'mail-env__seal' }, [icon('send')])
        ])
      ])
    ]);

    stage.appendChild(mailPop);

    var openTimer = null;
    if (reduceMotion.matches) {
      mailPop.classList.add('is-emerged', 'is-open');
    } else {
      // Stage 1: Borderless envelope emerges smoothly out of Lokesh's photo
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          mailPop.classList.add('is-emerged');
          // Stage 2 & 3: Envelope flap opens in 3D & crisp letter card rises out of the mail
          openTimer = setTimeout(function () {
            mailPop.classList.add('is-open');
          }, 340);
        });
      });
    }

    var dismissTimer = null;
    var remaining = 10000;
    var startedAt = Date.now();
    function dismiss() {
      clearTimeout(openTimer);
      clearTimeout(dismissTimer);
      mailPop.classList.add('is-closing');
      setTimeout(function () { mailPop.remove(); }, 360);
    }
    function armTimer() {
      startedAt = Date.now();
      clearTimeout(dismissTimer);
      dismissTimer = setTimeout(dismiss, remaining);
    }
    closeBtn.addEventListener('click', dismiss);
    mailPop.addEventListener('pointerenter', function () {
      clearTimeout(dismissTimer);
      remaining = Math.max(1500, remaining - (Date.now() - startedAt));
    });
    mailPop.addEventListener('pointerleave', armTimer);
    armTimer();
  }

  function launchPaperPlaneRocket(submitBtn, data) {
    var portrait = $('.hero .portrait');
    var planeWrap = submitBtn && $('.contact__submit-plane', submitBtn);
    if (!portrait) {
      toast('Thank you! Your form is submitted.');
      return;
    }

    if (window.__portfolio.cancelScrollGlide) window.__portfolio.cancelScrollGlide();

    var startScrollY = window.scrollY || root.scrollTop || 0;
    var pRectInit = portrait.getBoundingClientRect();
    var portraitDocTop = pRectInit.top + startScrollY;
    var portraitH = pRectInit.height || 260;
    var vh = window.innerHeight || 800;
    var vw = window.innerWidth || 1200;

    // Land at y = 0 on desktop/tablet when portrait fits above fold; center portrait cleanly on smaller phones
    var destScrollY = (portraitDocTop + portraitH <= vh - 24)
      ? 0
      : Math.max(0, portraitDocTop + portraitH * 0.5 - vh * 0.45);

    if (reduceMotion.matches) {
      window.scrollTo(0, destScrollY);
      showHeroDeliveryConfirmation(data);
      return;
    }

    var originRect = (planeWrap || submitBtn).getBoundingClientRect();
    var sx = originRect.left + originRect.width * 0.5;
    var sy = originRect.top + originRect.height * 0.5;

    if (submitBtn) submitBtn.classList.add('is-launched');

    var flight = createRocketFlightLayer(vw, vh, true);
    var stage = flight.stage;
    var svg = flight.svg;
    var glowPath = flight.glowPath;
    var corePath = flight.corePath;
    var plane = flight.plane;
    var emitSparks = flight.emitSparks;
    var rafId = null;
    var alive = true;

    activeRocketCleanup = function () {
      alive = false;
      if (rafId) cancelAnimationFrame(rafId);
      stage.remove();
      if (submitBtn) submitBtn.classList.remove('is-launched');
      activeRocketCleanup = null;
    };

    // Ignition burst right at the submit button!
    emitSparks(sx, sy, 8, 46);

    // Predicted landing center behind Lokesh's cutout portrait in viewport coordinates once scrolled to destScrollY
    var estTx = pRectInit.left + pRectInit.width * 0.5;
    var estTy = (portraitDocTop - destScrollY) + portraitH * 0.44;
    var sideSign = sx < vw * 0.5 ? 1 : -1;

    var DURATION = 1650;
    var startTs = performance.now();
    var trail = [];
    var prevX = sx, prevY = sy;
    var lastSparkTs = startTs;

    function bezier(a, b, c, d, u) {
      var inv = 1 - u;
      return inv * inv * inv * a + 3 * inv * inv * u * b + 3 * inv * u * u * c + u * u * u * d;
    }

    function step(now) {
      if (!alive) return;
      var rawT = Math.min(1, (now - startTs) / DURATION);

      // Smoothly glide viewport up to Home / Lokesh's portrait alongside the climbing rocket
      var scrollPhase = Math.max(0, Math.min(1, (rawT - 0.08) / 0.72));
      var scrollEase = scrollPhase < 0.5
        ? 4 * scrollPhase * scrollPhase * scrollPhase
        : 1 - Math.pow(-2 * scrollPhase + 2, 3) / 2;
      window.scrollTo(0, startScrollY + (destScrollY - startScrollY) * scrollEase);

      // Lock onto live portrait center once approaching Home & mask out Lokesh's cutout silhouette
      // so the flying paper-plane rocket visibly swoops BEHIND Lokesh's photo and vanishes!
      var tx = estTx;
      var ty = estTy;
      if (rawT > 0.52) {
        var liveRect = portrait.getBoundingClientRect();
        var lcx = liveRect.left + liveRect.width * 0.5;
        var lcy = liveRect.top + liveRect.height * 0.44;
        var lrad = Math.min(liveRect.width, liveRect.height) * 0.36;
        var blend = Math.min(1, (rawT - 0.52) / 0.22);
        tx = estTx + (lcx - estTx) * blend;
        ty = estTy + (lcy - estTy) * blend;

        if (rawT > 0.62 && lrad > 20) {
          var maskVal = 'radial-gradient(circle at ' + lcx.toFixed(1) + 'px ' + lcy.toFixed(1) + 'px, transparent ' + Math.max(8, lrad - 2).toFixed(1) + 'px, #000 ' + (lrad + 1).toFixed(1) + 'px)';
          stage.style.webkitMaskImage = maskVal;
          stage.style.maskImage = maskVal;
        }
      }

      // Expressive upward rocket S-curve that stays safely inside viewport on mobile & desktop
      var c1x = Math.max(44, Math.min(vw - 44, sx + sideSign * Math.min(170, vw * 0.24)));
      var c1y = Math.max(72, sy - Math.min(240, vh * 0.36));
      var c2x = Math.max(44, Math.min(vw - 44, tx + sideSign * Math.min(155, vw * 0.22)));
      var c2y = Math.max(54, ty - Math.min(180, vh * 0.26));

      var u = rawT < 0.5
        ? 2 * rawT * rawT
        : 1 - Math.pow(-2 * rawT + 2, 2) / 2;

      var x = bezier(sx, c1x, c2x, tx, u);
      var y = bezier(sy, c1y, c2y, ty, u);

      var vx = x - prevX;
      var vy = y - prevY;
      var heading = (Math.abs(vx) + Math.abs(vy) > 0.2)
        ? Math.atan2(vy, vx) * (180 / Math.PI)
        : -65;
      prevX = x;
      prevY = y;

      var scale = rawT < 0.5
        ? 0.82 + (rawT * 0.72)
        : 1.18 - ((rawT - 0.5) * 0.55);

      plane.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) rotate(' + heading.toFixed(1) + 'deg) scale(' + scale.toFixed(3) + ')';
      plane.style.opacity = '1';

      // Rolling glowing contrail ribbon
      trail.push([x, y]);
      if (trail.length > 26) trail.shift();
      if (trail.length > 1) {
        var d = 'M ' + trail[0][0].toFixed(1) + ' ' + trail[0][1].toFixed(1);
        for (var k = 1; k < trail.length; k++) {
          d += ' L ' + trail[k][0].toFixed(1) + ' ' + trail[k][1].toFixed(1);
        }
        glowPath.setAttribute('d', d);
        corePath.setAttribute('d', d);
      }

      // Periodic micro-ember sparks from the thruster tail
      if (now - lastSparkTs > 85 && rawT < 0.88) {
        lastSparkTs = now;
        emitSparks(x, y, 2, 20);
      }

      if (rawT < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        // Rocket has vanished behind Lokesh's cutout portrait -> burst celebratory rim sparks & open 3D mail envelope!
        var endRect = portrait.getBoundingClientRect();
        var ecx = endRect.left + endRect.width * 0.5;
        var ecy = endRect.top + endRect.height * 0.44;
        var erad = Math.min(endRect.width, endRect.height) * 0.36;
        for (var m = 0; m < 12; m++) {
          var a = (Math.PI * 2 * m) / 12;
          emitSparks(ecx + Math.cos(a) * (erad + 4), ecy + Math.sin(a) * (erad + 4), 1, 44);
        }
        showHeroDeliveryConfirmation(data);

        // Smoothly fade contrail & clean up flight layer
        svg.style.transition = 'opacity 360ms ease-out';
        svg.style.opacity = '0';
        plane.style.opacity = '0';
        setTimeout(function () {
          if (alive) {
            stage.remove();
            if (submitBtn) submitBtn.classList.remove('is-launched');
            activeRocketCleanup = null;
          }
        }, 720);
      }
    }

    rafId = requestAnimationFrame(step);
  }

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
      if ($('#cf-gotcha', form).value) { form.reset(); setStatus('success', 'Thank you! Your form is submitted.'); return; }

      var data = {
        name: form.elements.name.value.trim(),
        email: form.elements.email.value.trim(),
        message: form.elements.message.value.trim()
      };
      submit.disabled = true;
      submit.classList.add('is-sending');
      label.textContent = 'Launching…';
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
        submit.classList.remove('is-sending');
        if (results[0] || results[1]) {
          form.reset();
          $$('.topic-pill.is-selected', form).forEach(function (p) { p.classList.remove('is-selected'); });
          setStatus('success', 'Thank you! Your form is submitted — I\u2019ll reply to ' + data.email + ' within 24 hours.');
          launchPaperPlaneRocket(submit, data);
        } else {
          setStatus('error', 'Sorry, the message couldn\u2019t be sent. Please email me directly at Lokesh@lokeshloki.in.');
        }
      }).finally(function () {
        submit.disabled = false;
        submit.classList.remove('is-sending');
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
    initIstClock();
    initScrollUI();
    initMobileMenu();
    initActiveNav();
    initReveal();
    initFilters();
    initCertificates();
    initGithubProjects();
    initCopy();
    initTopicPills();
    initResumeActions();
    initSocialLaunches();
    initContactForm();
    initYear();
    initRoleFlip();
    initCardSheen();
    initHeroLight();
    initAboutPortraitTilt();
    initPortraitSpinner();
    initNavIndicator();
    initTimelineProgress();
    initStickyCardStack();
    initProjectDialog();
    initCraftTabs();
    initMagneticButtons();

    var fxStarted = false;
    var startFx = function () {
      if (fxStarted || reduceMotion.matches) return;
      fxStarted = true;
      root.classList.add('fx-live');
      initCounters();
      onIdle(initSky, 600);
    };
    ['pointermove', 'pointerdown', 'scroll', 'keydown', 'touchstart'].forEach(function (ev) {
      window.addEventListener(ev, startFx, { once: true, passive: true });
    });
    window.addEventListener('load', function () {
      setTimeout(function () { onIdle(startFx, 1200); }, 800);
    }, { once: true });

    if ($('#contact-form')) initLazyFirebase();
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
