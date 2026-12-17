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

  /* ---------- 1b. Liquid Glass Nav Indicator (Active + Hover Glide + Specular Sheen) ---------- */
  function initNavIndicator() {
    var nav = $('.nav');
    var list = nav && $('.nav__list', nav);
    var bar = nav && $('.nav__indicator', nav);
    if (!bar) return;
    var desktop = window.matchMedia('(min-width: 68em)');
    var hoveredLink = null;

    function placeOn(target) {
      if (!desktop.matches || !target) { bar.classList.remove('is-visible'); return; }
      var n = nav.getBoundingClientRect();
      var a = target.getBoundingClientRect();
      if (!a.width) return;
      bar.style.setProperty('--x', (a.left - n.left - (nav.clientLeft || 0)).toFixed(1) + 'px');
      bar.style.setProperty('--w', a.width.toFixed(1) + 'px');
      bar.classList.add('is-visible');
    }

    function place() {
      var active = hoveredLink || $('.nav__link[aria-current="true"]', nav);
      placeOn(active);
    }

    if (finePointer.matches) {
      nav.addEventListener('pointermove', function (e) {
        if (!desktop.matches) return;
        var r = nav.getBoundingClientRect();
        nav.style.setProperty('--nx', (e.clientX - r.left).toFixed(1) + 'px');
        nav.style.setProperty('--ny', (e.clientY - r.top).toFixed(1) + 'px');
      }, { passive: true });

      $$('.nav__link', nav).forEach(function (link) {
        link.addEventListener('pointerenter', function () {
          hoveredLink = link;
          placeOn(link);
        });
      });

      nav.addEventListener('pointerleave', function () {
        hoveredLink = null;
        place();
      });
    }

    if ('MutationObserver' in window) {
      new MutationObserver(place).observe(nav, { attributes: true, subtree: true, attributeFilter: ['aria-current'] });
    }
    var t;
    window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(place, 120); }, { passive: true });
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(place);
    else requestAnimationFrame(place);
  }

  /* ---------- 1c. Interactive Architectural Chronicle (Scroll Spine + Live Year Telemeter + Filter Tabs) ---------- */
  var chronicleApi = null;
  function initTimelineProgress() {
    var sec = $('#timeline-section');
    var wrap = sec ? $('.timeline', sec) : $('.timeline');
    if (!wrap) return;
    if (chronicleApi && chronicleApi.destroy) chronicleApi.destroy();
    var rail = $('.timeline__progress', wrap);
    var beacon = $('.timeline__beacon', wrap);
    var items = $$('.timeline__item', wrap);
    var tabsWrap = sec && $('[data-chronicle-tabs]', sec);
    var tabs = tabsWrap ? $$('.chronicle-tab', tabsWrap) : [];
    var tabInk = tabsWrap && $('.chronicle-tabs__ink', tabsWrap);

    var aside = sec && $('.chronicle-aside', sec);
    var telemeter = aside && $('.chronicle-telemeter', aside);
    var yearEl = aside && $('[data-chronicle-year]', aside);
    var periodEl = aside && $('[data-chronicle-period]', aside);
    var subEl = aside && $('[data-chronicle-sub]', aside);
    var idxGlide = aside && $('.chronicle-index__glide', aside);
    var idxBtns = aside ? $$('[data-chronicle-jump]', aside) : [];
    var idxLis = aside ? $$('.chronicle-index__list > li', aside) : [];

    var activeIdx = 0;
    var swapTimer = null;
    var scrollIo = null;

    function getVisibleItems() {
      return items.filter(function (it) { return !it.hidden; });
    }

    function placeTabInk() {
      if (!tabsWrap || !tabInk) return;
      var activeTab = tabs.find(function (b) { return b.getAttribute('aria-selected') === 'true'; }) || tabs[0];
      if (!activeTab) return;
      var left = activeTab.offsetLeft || 0;
      var width = activeTab.offsetWidth || 0;
      tabInk.style.setProperty('--ix', left + 'px');
      tabInk.style.setProperty('--iw', String(width));
    }

    function moveIndexRail(idx) {
      if (!idxGlide || !idxBtns[idx]) return;
      var btn = idxBtns[idx];
      var li = btn.closest && btn.closest('li');
      if (li && li.hidden) return;
      var top = li ? (li.offsetTop || 0) : (btn.offsetTop || 0);
      var h = btn.offsetHeight || 64;
      idxGlide.style.setProperty('--ry', top + 'px');
      idxGlide.style.setProperty('--rh', h + 'px');
    }

    function setActiveChapter(idx, force) {
      var item = items[idx];
      if (!item || item.hidden) return;
      if (!force && idx === activeIdx) return;
      activeIdx = idx;

      items.forEach(function (it, i) {
        it.classList.toggle('is-active', i === idx);
      });
      idxBtns.forEach(function (b, i) {
        var on = i === idx;
        b.classList.toggle('is-active', on);
        if (on) b.setAttribute('aria-current', 'true');
        else b.removeAttribute('aria-current');
      });

      var kind = item.getAttribute('data-kind') || 'experience';
      var yr = item.getAttribute('data-yr') || '';
      var period = item.getAttribute('data-period') || '';
      var sub = item.getAttribute('data-sub') || '';

      if (aside) aside.setAttribute('data-active-kind', kind);
      if (telemeter) telemeter.setAttribute('data-chronicle-kind', kind);

      if (yearEl && yr && yearEl.textContent !== yr) {
        if (reduceMotion.matches) {
          yearEl.textContent = yr;
        } else {
          yearEl.classList.add('is-swapping');
          clearTimeout(swapTimer);
          swapTimer = setTimeout(function () {
            yearEl.textContent = yr;
            yearEl.classList.remove('is-swapping');
          }, 85);
        }
      }
      if (periodEl && period) periodEl.textContent = period;
      if (subEl && sub) subEl.textContent = sub;

      moveIndexRail(idx);
    }

    function applyChronicleTab(btn) {
      var filter = btn.getAttribute('data-chronicle-filter') || 'all';
      tabs.forEach(function (t) { t.setAttribute('aria-selected', String(t === btn)); });
      placeTabInk();

      var firstVisible = -1;
      var visCount = 0;
      items.forEach(function (it, i) {
        var match = filter === 'all' || it.getAttribute('data-kind') === filter;
        it.hidden = !match;
        if (idxLis[i]) idxLis[i].hidden = !match;
        if (match) {
          if (firstVisible === -1) firstVisible = i;
          visCount++;
          if (!reduceMotion.matches) {
            it.classList.remove('is-filter-enter');
            void it.offsetWidth;
            it.style.animationDelay = (visCount - 1) * 55 + 'ms';
            it.classList.add('is-filter-enter');
          }
        }
      });

      if (firstVisible !== -1) setActiveChapter(firstVisible, true);
      requestAnimationFrame(updateScroll);
    }

    // Bind filter tabs once via delegation on tabsWrap
    if (tabsWrap && !tabsWrap.dataset.chronicleBound) {
      tabsWrap.dataset.chronicleBound = '1';
      tabsWrap.addEventListener('click', function (e) {
        var btn = e.target.closest && e.target.closest('.chronicle-tab');
        if (btn && chronicleApi && chronicleApi.onTab) chronicleApi.onTab(btn);
      });
      tabsWrap.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        var btn = e.target.closest && e.target.closest('.chronicle-tab');
        if (!btn) return;
        e.preventDefault();
        var curTabs = $$('.chronicle-tab', tabsWrap);
        var cur = curTabs.indexOf(btn);
        var next = (cur + (e.key === 'ArrowRight' ? 1 : -1) + curTabs.length) % curTabs.length;
        curTabs[next].focus();
        if (chronicleApi && chronicleApi.onTab) chronicleApi.onTab(curTabs[next]);
      });
    }

    // Quick-jump stepper buttons (desktop sticky aside)
    idxBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idx = parseInt(btn.getAttribute('data-chronicle-jump'), 10);
        var target = items[idx];
        if (!target || target.hidden) return;
        setActiveChapter(idx, true);
        var headerH = ($('.site-header') && $('.site-header').offsetHeight) || 76;
        var top = Math.max(0, target.getBoundingClientRect().top + (window.scrollY || window.pageYOffset || 0) - headerH - 28);
        if (window.__portfolio && typeof window.__portfolio.smoothScrollTo === 'function') {
          window.__portfolio.smoothScrollTo(top, 720);
        } else {
          window.scrollTo({ top: top, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
        }
      });
    });

    // Subtle pointer-following spotlight & hover sync on chapter cards (desktop fine pointer)
    items.forEach(function (item, idx) {
      var card = $('.timeline__card', item);
      if (!card) return;
      card.addEventListener('click', function () { setActiveChapter(idx, true); });
      if (finePointer.matches && !reduceMotion.matches) {
        card.addEventListener('pointermove', function (e) {
          var r = card.getBoundingClientRect();
          card.style.setProperty('--mx', (e.clientX - r.left).toFixed(1) + 'px');
          card.style.setProperty('--my', (e.clientY - r.top).toFixed(1) + 'px');
        }, { passive: true });
      }
    });

    // Scroll-linked spine progress + traveling beacon + active chapter telemeter sync
    var inView = false;
    var queued = false;

    function updateScroll() {
      queued = false;
      var r = wrap.getBoundingClientRect();
      var vh = window.innerHeight || 900;
      var p = (vh * 0.72 - r.top) / Math.max(1, r.height - 24);
      var clamped = Math.max(0, Math.min(1, p));
      var pStr = clamped.toFixed(3);

      if (rail) rail.style.setProperty('--tp', pStr);
      if (beacon) beacon.style.setProperty('--tp', pStr);

      var focalY = vh * 0.42;
      var bestIdx = -1;
      var bestDist = Infinity;
      var lastVisIdx = -1;
      items.forEach(function (it, i) {
        if (it.hidden) return;
        lastVisIdx = i;
        var ir = it.getBoundingClientRect();
        var reached = ir.top <= vh * 0.68;
        it.classList.toggle('is-reached', reached || i === 0);
        var mid = ir.top + ir.height * 0.36;
        var dist = Math.abs(mid - focalY);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = i;
        }
      });
      if (lastVisIdx !== -1 && r.bottom <= vh * 0.88) bestIdx = lastVisIdx;
      if (bestIdx !== -1) setActiveChapter(bestIdx, false);
    }

    function onScroll() {
      if (inView && !queued) { queued = true; requestAnimationFrame(updateScroll); }
    }

    if (reduceMotion.matches || !('IntersectionObserver' in window)) {
      if (rail) rail.style.setProperty('--tp', '1');
      if (beacon) beacon.style.setProperty('--tp', '1');
      items.forEach(function (it) { it.classList.add('is-reached'); });
    } else {
      scrollIo = new IntersectionObserver(function (entries) {
        inView = entries[0].isIntersecting;
        if (inView) onScroll();
      }, { rootMargin: '25% 0px 25% 0px' });
      scrollIo.observe(wrap);
      window.addEventListener('scroll', onScroll, { passive: true });
    }

    var rTimer = null;
    function onResize() {
      clearTimeout(rTimer);
      rTimer = setTimeout(function () {
        placeTabInk();
        moveIndexRail(activeIdx);
        updateScroll();
      }, 100);
    }
    window.addEventListener('resize', onResize, { passive: true });

    chronicleApi = {
      onTab: applyChronicleTab,
      destroy: function () {
        clearTimeout(swapTimer);
        clearTimeout(rTimer);
        if (scrollIo) scrollIo.disconnect();
        window.removeEventListener('scroll', onScroll);
        window.removeEventListener('resize', onResize);
      }
    };
    window.__portfolio.rebindChronicle = initTimelineProgress;

    if (doc.fonts && doc.fonts.ready) {
      doc.fonts.ready.then(function () {
        placeTabInk();
        moveIndexRail(activeIdx);
      });
    } else {
      requestAnimationFrame(function () {
        placeTabInk();
        moveIndexRail(activeIdx);
      });
    }
    setActiveChapter(0, true);
  }

  /* ---------- 1c-2. Sticky Card Stack (scroll-driven rAF scale & dim) ----------
     Each sticky card scales down to ~94% and dims to ~55% brightness as the next
     card overlaps it. Works scrolling both down and up, adapts to mobile/tablet/
     desktop sticky offsets, pauses offscreen, and disables cleanly below 560px
     viewport height or when prefers-reduced-motion is enabled. */
  var stickyStackCleanups = [];
  function initStickyCardStack() {
    stickyStackCleanups.forEach(function (fn) { fn(); });
    stickyStackCleanups = [];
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
      var stackIo = null;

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
        stackIo = new IntersectionObserver(function (entries) {
          active = entries[0].isIntersecting;
          if (active) schedule();
        }, { rootMargin: '25% 0px 25% 0px' });
        stackIo.observe(stack);
      }

      measure();
      compute();

      window.addEventListener('scroll', schedule, { passive: true });
      window.addEventListener('resize', onViewportChange, { passive: true });
      if (shortViewport.addEventListener) shortViewport.addEventListener('change', onViewportChange);
      if (reduceMotion.addEventListener) reduceMotion.addEventListener('change', onViewportChange);
      stickyStackCleanups.push(function () {
        if (stackIo) stackIo.disconnect();
        window.removeEventListener('scroll', schedule);
        window.removeEventListener('resize', onViewportChange);
      });
    });
    window.__portfolio.rebindStickyStack = initStickyCardStack;
  }

  /* ---------- 1d. 3D Kinetic Work Showcase Modal (< / > 3D Flip + Continuous 3D Reel + Pointer Steering) ---------- */
  function initProjectDialog() {
    var dialog = $('#project-dialog');
    if (!dialog) return;
    var opener = null;
    var title = $('#pdialog-title'), meta = $('#pdialog-meta'), text = $('#pdialog-text');
    var media = $('#pdialog-media'), features = $('#pdialog-features'), tags = $('#pdialog-tags');
    var links = $('#pdialog-links'), dotsWrap = $('#pdialog-dots'), infoWrap = $('#pdialog-info');
    var currentList = [];
    var currentIndex = 0;
    var pendingIndex = 0;
    var switchTimer = 0;
    var isSwitching = false;

    function getCards() {
      var grid = $('#projects-grid');
      if (!grid) return [];
      var visible = $$('.work-slide:not([hidden]) .project__card', grid);
      if (visible.length) return visible;
      return $$('.project__card', grid);
    }

    function resolveHighResSrc(card) {
      var img = $('.project__media img', card);
      if (!img) return { src: '', alt: '' };
      var source = $('.project__media source', card);
      var src = img.currentSrc || img.src || '';
      if (source && source.srcset) {
        var candidates = source.srcset.split(',').map(function (s) { return s.trim().split(/\s+/)[0]; }).filter(Boolean);
        if (candidates.length) src = candidates[candidates.length - 1];
      }
      return { src: src, alt: img.alt || '' };
    }

    function preloadAdjacent(idx) {
      if (currentList.length < 2) return;
      var prevIdx = (idx - 1 + currentList.length) % currentList.length;
      var nextIdx = (idx + 1) % currentList.length;
      [prevIdx, nextIdx].forEach(function (i) {
        var info = resolveHighResSrc(currentList[i]);
        if (info.src) {
          var pre = new Image();
          pre.decoding = 'async';
          pre.src = info.src;
        }
      });
    }

    function syncDots() {
      if (!dotsWrap) return;
      dotsWrap.textContent = '';
      var multi = currentList.length > 1;
      dotsWrap.hidden = !multi;
      $$('[data-pdialog-prev], [data-pdialog-next]', dialog).forEach(function (b) {
        b.hidden = !multi;
      });
      if (!multi) return;
      currentList.forEach(function (card, i) {
        var cTitle = $('.card__title', card);
        var label = cTitle ? cTitle.textContent.trim() : ('Project ' + (i + 1));
        var dot = el('button', {
          class: 'pdialog__dot' + (i === currentIndex ? ' is-active' : ''),
          type: 'button',
          role: 'tab',
          'aria-selected': i === currentIndex ? 'true' : 'false',
          'aria-label': 'View ' + label
        });
        dot.addEventListener('click', function () {
          if (i === currentIndex) return;
          navigateTo(i, i > currentIndex ? 'next' : 'prev');
        });
        dotsWrap.appendChild(dot);
      });
    }

    function buildReelMedia(card, flipInDir) {
      media.textContent = '';
      media.classList.remove('is-steering');
      var imgInfo = resolveHighResSrc(card);
      if (!imgInfo.src) {
        media.hidden = true;
        return;
      }
      media.hidden = false;
      var big = el('img', {
        class: 'pdialog__reel-img',
        src: imgInfo.src,
        alt: imgInfo.alt,
        width: '1280',
        height: '800',
        decoding: 'async',
        draggable: 'false'
      });
      var frame = el('div', { class: 'pdialog__reel-frame' }, [
        big,
        el('span', { class: 'pdialog__reel-sheen', 'aria-hidden': 'true' }),
        el('span', { class: 'pdialog__reel-glare', 'aria-hidden': 'true' }),
        el('span', { class: 'pdialog__reel-bar', 'aria-hidden': 'true' })
      ]);
      var reelCard = el('div', { class: 'pdialog__reel-card' }, [frame]);
      var scene = el('div', {
        class: 'pdialog__reel-scene' + (flipInDir ? (' is-flip-in-' + flipInDir) : '')
      }, [
        el('span', { class: 'pdialog__reel-shadow', 'aria-hidden': 'true' }),
        reelCard
      ]);
      media.appendChild(scene);
    }

    function fill(card, flipInDir) {
      var t = $('.card__title', card);
      title.textContent = t ? t.textContent.trim() : 'Work';
      var m = $('.project__meta', card);
      meta.textContent = m ? m.textContent.trim() : '';
      var d = $('.card__text', card);
      text.textContent = d ? d.textContent.trim() : '';

      buildReelMedia(card, flipInDir);

      features.textContent = '';
      $$('.project__features li', card).forEach(function (li) { features.appendChild(el('li', { text: li.textContent.trim() })); });
      $('#pdialog-features-wrap').hidden = !features.children.length;

      tags.textContent = '';
      $$('.project__tags li', card).forEach(function (li) { tags.appendChild(el('li', { class: 'chip', text: li.textContent.trim() })); });
      $('#pdialog-tags-wrap').hidden = !tags.children.length;

      links.textContent = '';
      $$('.project__links a', card).forEach(function (a, i) {
        var href = safeUrl(a.getAttribute('href'));
        if (!href) return;
        var isGithub = /github\.com/i.test(href);
        var label = isGithub ? 'View on GitHub' : 'Visit Live Site';
        var btn = el('a', {
          class: i === 0 ? 'btn btn--primary btn--sm' : 'btn btn--surface btn--sm',
          href: href,
          target: '_blank',
          rel: 'noopener noreferrer'
        }, [label, icon('arrow-up-right')]);
        links.appendChild(btn);
      });

      syncDots();
      preloadAdjacent(currentIndex);
    }

    function navigateTo(nextIdx, dir) {
      if (!currentList.length) return;
      var target = (nextIdx + currentList.length) % currentList.length;
      if (target === pendingIndex && !isSwitching) return;
      pendingIndex = target;
      if (switchTimer) clearTimeout(switchTimer);
      isSwitching = true;
      var flipDir = dir === 'prev' ? 'prev' : 'next';
      var scene = $('.pdialog__reel-scene', media);
      if (scene && !reduceMotion.matches) {
        scene.classList.remove('is-flip-in-next', 'is-flip-in-prev', 'is-flip-out-next', 'is-flip-out-prev');
        scene.classList.add('is-flip-out-' + flipDir);
      }
      if (infoWrap && !reduceMotion.matches) {
        infoWrap.classList.add('is-switching-' + flipDir);
      }
      var delay = reduceMotion.matches ? 0 : 185;
      switchTimer = setTimeout(function () {
        currentIndex = pendingIndex;
        fill(currentList[currentIndex], reduceMotion.matches ? '' : flipDir);
        if (infoWrap) {
          infoWrap.classList.remove('is-switching-next', 'is-switching-prev');
        }
        isSwitching = false;
      }, delay);
    }

    function step(delta) {
      if (currentList.length < 2) return;
      navigateTo(pendingIndex + delta, delta > 0 ? 'next' : 'prev');
    }

    $$('[data-pdialog-prev]', dialog).forEach(function (btn) {
      btn.addEventListener('click', function () { step(-1); });
    });
    $$('[data-pdialog-next]', dialog).forEach(function (btn) {
      btn.addEventListener('click', function () { step(1); });
    });

    // Live interactive 3D pointer camera steering inside the modal stage (resumes auto 3D video loop on leave)
    if (media && finePointer.matches && !reduceMotion.matches) {
      var steerRaf = 0;
      var targetRx = 0, targetRy = 0, curRx = 0, curRy = 0;
      var targetGx = 50, targetGy = 50;
      var steering = false;

      function tickSteer() {
        curRx += (targetRx - curRx) * 0.16;
        curRy += (targetRy - curRy) * 0.16;
        media.style.setProperty('--rx', curRx.toFixed(2) + 'deg');
        media.style.setProperty('--ry', curRy.toFixed(2) + 'deg');
        media.style.setProperty('--px', (-curRy * 1.45).toFixed(1) + 'px');
        media.style.setProperty('--py', (curRx * 1.35).toFixed(1) + 'px');
        media.style.setProperty('--sx', (-curRy * 2.1).toFixed(1) + 'px');
        media.style.setProperty('--gx', targetGx.toFixed(1) + '%');
        media.style.setProperty('--gy', targetGy.toFixed(1) + '%');
        if (steering || Math.abs(targetRx - curRx) > 0.05 || Math.abs(targetRy - curRy) > 0.05) {
          steerRaf = requestAnimationFrame(tickSteer);
        } else {
          steerRaf = 0;
        }
      }

      media.addEventListener('pointermove', function (e) {
        if (e.pointerType === 'touch') return;
        var rect = media.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        var nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        var ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
        targetRy = Math.max(-1, Math.min(1, nx)) * 11.5;
        targetRx = -Math.max(-1, Math.min(1, ny)) * 8.5;
        targetGx = ((nx + 1) * 50);
        targetGy = ((ny + 1) * 50);
        if (!steering) {
          steering = true;
          media.classList.add('is-steering');
        }
        if (!steerRaf) steerRaf = requestAnimationFrame(tickSteer);
      });

      media.addEventListener('pointerleave', function () {
        steering = false;
        targetRx = 0;
        targetRy = 0;
        media.classList.remove('is-steering');
      });
    }

    // Touch swipe left / right on 3D modal stage for effortless mobile < / > browsing
    var swipeX = 0, swipeY = 0, swiping = false;
    if (media) {
      media.addEventListener('touchstart', function (e) {
        if (!e.touches || e.touches.length !== 1) return;
        swipeX = e.touches[0].clientX;
        swipeY = e.touches[0].clientY;
        swiping = true;
      }, { passive: true });
      media.addEventListener('touchend', function (e) {
        if (!swiping || !e.changedTouches || !e.changedTouches.length) return;
        swiping = false;
        var dx = e.changedTouches[0].clientX - swipeX;
        var dy = e.changedTouches[0].clientY - swipeY;
        if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.25) {
          step(dx < 0 ? 1 : -1);
        }
      }, { passive: true });
    }

    // Subtle interactive 3D pointer tilt on Work carousel cards too
    if (finePointer.matches && !reduceMotion.matches) {
      doc.addEventListener('pointermove', function (e) {
        var card = e.target && e.target.closest && e.target.closest('.work-card');
        if (!card) return;
        var vp = $('.project__viewport', card);
        if (!vp) return;
        var r = vp.getBoundingClientRect();
        if (!r.width || !r.height) return;
        var nx = ((e.clientX - r.left) / r.width) * 2 - 1;
        var ny = ((e.clientY - r.top) / r.height) * 2 - 1;
        vp.style.setProperty('--wy', (Math.max(-1, Math.min(1, nx)) * 6.5).toFixed(2) + 'deg');
        vp.style.setProperty('--wx', (-Math.max(-1, Math.min(1, ny)) * 5.2).toFixed(2) + 'deg');
      }, { passive: true });
      doc.addEventListener('pointerout', function (e) {
        var card = e.target && e.target.closest && e.target.closest('.work-card');
        if (!card || (e.relatedTarget && card.contains(e.relatedTarget))) return;
        var vp = $('.project__viewport', card);
        if (vp) {
          vp.style.setProperty('--wx', '0deg');
          vp.style.setProperty('--wy', '0deg');
        }
      }, { passive: true });
    }

    function openCard(card, triggerEl) {
      if (!card) return;
      opener = triggerEl || card;
      currentList = getCards();
      var idx = currentList.indexOf(card);
      if (idx < 0) {
        currentList = [card];
        idx = 0;
      }
      currentIndex = idx;
      pendingIndex = idx;
      fill(card, '');
      if (window.__portfolio.setWorkDialogOpen) window.__portfolio.setWorkDialogOpen(true);
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    }

    doc.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('[data-work-ext]')) return;
      if (window.__portfolio && window.__portfolio.wasWorkDragged && window.__portfolio.wasWorkDragged()) return;
      var trigger = e.target.closest && (e.target.closest('[data-project-details]') || e.target.closest('[data-project-card]'));
      if (!trigger) return;
      var card = trigger.closest('.project__card') || trigger;
      openCard(card, trigger);
    });

    doc.addEventListener('keydown', function (e) {
      if (dialog.open) {
        if (e.key === 'ArrowRight') { e.preventDefault(); step(1); return; }
        if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); return; }
        return;
      }
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var card = e.target && e.target.closest && e.target.closest('[data-project-card]');
      if (!card || e.target !== card) return;
      e.preventDefault();
      openCard(card, card);
    });

    function close() {
      if (switchTimer) clearTimeout(switchTimer);
      isSwitching = false;
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
      if (window.__portfolio.setWorkDialogOpen) window.__portfolio.setWorkDialogOpen(false);
    }
    $('[data-pdialog-close]', dialog).addEventListener('click', close);
    dialog.addEventListener('click', function (e) { if (e.target === dialog) close(); });
    dialog.addEventListener('close', function () {
      if (window.__portfolio.setWorkDialogOpen) window.__portfolio.setWorkDialogOpen(false);
      if (opener && opener.focus) opener.focus();
    });
  }

  /* ---------- 1e. Auto-Gliding, Pause-on-Hover & Draggable Horizontal Work Showcase ---------- */
  function initWorkShowcase() {
    var stage = $('[data-work-stage]');
    var viewport = stage && $('[data-work-viewport]', stage);
    var track = viewport && $('#projects-grid');
    if (!viewport || !track) return;

    var counterEl = $('[data-work-counter]');
    var progEl = $('[data-work-progress]');
    var prevBtn = $('[data-work-prev]');
    var nextBtn = $('[data-work-next]');
    var toggleBtn = $('[data-work-toggle]');

    var inView = false;
    var hoverPaused = false;
    var focusPaused = false;
    var manualPaused = false;
    var dialogOpen = false;
    var interactionUntil = 0;
    var loopHoldUntil = 0;
    var dragMoved = false;
    var lastDragTs = 0;
    var rafId = 0;
    var lastTs = 0;
    var floatPos = 0;

    window.__portfolio.wasWorkDragged = function () {
      return dragMoved || (performance.now() - lastDragTs < 180);
    };
    window.__portfolio.setWorkDialogOpen = function (open) {
      dialogOpen = !!open;
      lastTs = 0;
    };

    function getVisibleSlides() {
      return $$('.work-slide', track).filter(function (s) { return !s.hidden; });
    }

    function updateTelemetry() {
      var slides = getVisibleSlides();
      var total = slides.length || 1;
      var maxScroll = Math.max(0, viewport.scrollWidth - viewport.clientWidth);
      var ratio = maxScroll > 2 ? Math.max(0, Math.min(1, viewport.scrollLeft / maxScroll)) : 1;
      if (progEl) {
        progEl.style.setProperty('--wp', Math.max(1 / total, ratio).toFixed(3));
      }
      if (counterEl) {
        var step = slides[0] ? (slides[0].offsetWidth + 22) : 360;
        var idx = maxScroll > 2 ? Math.min(total - 1, Math.round(viewport.scrollLeft / Math.max(1, step))) : 0;
        counterEl.textContent = String(idx + 1).padStart(2, '0') + ' / ' + String(total).padStart(2, '0');
      }
    }

    window.__portfolio.resetWorkReel = function () {
      viewport.scrollLeft = 0;
      floatPos = 0;
      interactionUntil = performance.now() + 900;
      requestAnimationFrame(updateTelemetry);
    };

    function stepSlide(dir) {
      var slides = getVisibleSlides();
      if (!slides.length) return;
      var maxScroll = Math.max(0, viewport.scrollWidth - viewport.clientWidth);
      if (maxScroll <= 4) return;
      var gap = 24;
      var stride = (slides[0].offsetWidth || 360) + gap;
      var target = viewport.scrollLeft + dir * stride;
      if (dir > 0 && viewport.scrollLeft >= maxScroll - 8) target = 0;
      else if (dir < 0 && viewport.scrollLeft <= 8) target = maxScroll;
      else target = Math.max(0, Math.min(maxScroll, target));
      interactionUntil = performance.now() + 2600;
      viewport.scrollTo({ left: target, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    }

    if (prevBtn) prevBtn.addEventListener('click', function () { stepSlide(-1); });
    if (nextBtn) nextBtn.addEventListener('click', function () { stepSlide(1); });

    if (toggleBtn) {
      toggleBtn.addEventListener('click', function () {
        manualPaused = !manualPaused;
        toggleBtn.setAttribute('aria-pressed', String(manualPaused));
        toggleBtn.setAttribute('aria-label', manualPaused ? 'Resume auto-slide' : 'Pause auto-slide');
        lastTs = 0;
      });
    }

    // Instant pause on hover, touch, or keyboard focus
    viewport.addEventListener('pointerenter', function (e) {
      if (e.pointerType !== 'touch') hoverPaused = true;
    }, { passive: true });
    viewport.addEventListener('pointerleave', function () {
      hoverPaused = false;
      lastTs = 0;
    }, { passive: true });
    viewport.addEventListener('focusin', function () { focusPaused = true; });
    viewport.addEventListener('focusout', function () { focusPaused = false; lastTs = 0; });
    viewport.addEventListener('touchstart', function () {
      interactionUntil = performance.now() + 60000;
    }, { passive: true });
    viewport.addEventListener('touchend', function () {
      interactionUntil = performance.now() + 2400;
    }, { passive: true });
    viewport.addEventListener('wheel', function (e) {
      if (Math.abs(e.deltaX) > 2 || e.shiftKey) {
        interactionUntil = performance.now() + 2400;
      }
    }, { passive: true });

    // Desktop mouse drag-to-scroll with clean click-vs-drag threshold
    var dragging = false;
    var startX = 0;
    var startScroll = 0;
    viewport.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      if (e.target.closest && e.target.closest('a, button')) return;
      dragging = true;
      dragMoved = false;
      startX = e.clientX;
      startScroll = viewport.scrollLeft;
      viewport.classList.add('is-dragging');
      interactionUntil = performance.now() + 60000;
    });
    window.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var dx = e.clientX - startX;
      if (Math.abs(dx) > 8) dragMoved = true;
      if (dragMoved) viewport.scrollLeft = startScroll - dx;
    }, { passive: true });
    function endDrag() {
      if (!dragging) return;
      dragging = false;
      viewport.classList.remove('is-dragging');
      if (dragMoved) {
        lastDragTs = performance.now();
        dragMoved = false;
      }
      interactionUntil = performance.now() + 1800;
    }
    window.addEventListener('pointerup', endDrag, { passive: true });
    window.addEventListener('pointercancel', endDrag, { passive: true });

    // Keyboard Left/Right inside viewport
    viewport.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); stepSlide(1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); stepSlide(-1); }
    });

    var scrollQueued = false;
    viewport.addEventListener('scroll', function () {
      if (!scrollQueued) {
        scrollQueued = true;
        requestAnimationFrame(function () {
          scrollQueued = false;
          updateTelemetry();
        });
      }
    }, { passive: true });

    // Smooth normalized auto-glide rAF loop (stops automatically offscreen or under reduced-motion)
    function tick(now) {
      rafId = 0;
      if (!inView || reduceMotion.matches) return;
      if (!lastTs) lastTs = now;
      var dt = Math.min(48, now - lastTs);
      lastTs = now;

      if (!hoverPaused && !focusPaused && !manualPaused && !dialogOpen && !dragging && now >= interactionUntil) {
        var maxScroll = Math.max(0, viewport.scrollWidth - viewport.clientWidth);
        if (maxScroll > 8) {
          if (Math.abs(floatPos - viewport.scrollLeft) > 2.5) floatPos = viewport.scrollLeft;
          if (viewport.scrollLeft >= maxScroll - 1.5) {
            if (!loopHoldUntil) {
              loopHoldUntil = now + 1300;
            } else if (now >= loopHoldUntil) {
              loopHoldUntil = 0;
              floatPos = 0;
              interactionUntil = now + 1100;
              viewport.scrollTo({ left: 0, behavior: 'smooth' });
            }
          } else {
            loopHoldUntil = 0;
            var speed = (window.innerWidth < 768 ? 52 : 74) / 1000;
            floatPos = Math.min(maxScroll, floatPos + speed * dt);
            viewport.scrollLeft = floatPos;
          }
        }
      }
      rafId = requestAnimationFrame(tick);
    }

    if ('IntersectionObserver' in window && !reduceMotion.matches) {
      new IntersectionObserver(function (entries) {
        inView = entries[0].isIntersecting;
        if (inView && !rafId) {
          lastTs = 0;
          rafId = requestAnimationFrame(tick);
        }
      }, { threshold: 0.12 }).observe(stage);
    }

    window.addEventListener('resize', updateTelemetry, { passive: true });
    requestAnimationFrame(updateTelemetry);
  }

  function layoutProjects(grid) {
    if (!grid || grid.id !== 'projects-grid') return;
    if (window.__portfolio && window.__portfolio.resetWorkReel) {
      window.__portfolio.resetWorkReel();
    }
  }

  function updateFilterCounts(bar, grid) {
    var allItems = $$(':scope > li', grid);
    var pad = bar.hasAttribute('data-tabs-for');
    $$('[data-filter-count]', bar).forEach(function (badge) {
      var cat = badge.getAttribute('data-filter-count');
      var count = cat === 'all'
        ? allItems.length
        : allItems.filter(function (li) { return li.getAttribute('data-category') === cat; }).length;
      badge.textContent = pad ? String(count).padStart(2, '0') : String(count);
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
  var roleFlipCleanup = null;
  function initRoleFlip() {
    if (roleFlipCleanup) { roleFlipCleanup(); roleFlipCleanup = null; }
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
    var topExitTimer = null;
    var pEnterTimer = null;
    var pExitTimer = null;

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

    function snapClean(activeIndex) {
      clearTimeout(topExitTimer);
      clearTimeout(pEnterTimer);
      clearTimeout(pExitTimer);
      items.forEach(function (elItem, i) {
        var on = i === (activeIndex % items.length);
        elItem.setAttribute('data-state', on ? 'active' : 'hidden');
        if (on) elItem.removeAttribute('aria-hidden');
        else elItem.setAttribute('aria-hidden', 'true');
      });
      pItems.forEach(function (elItem, i) {
        elItem.setAttribute('data-state', i === (activeIndex % pItems.length) ? 'active' : 'hidden');
      });
    }

    // Play a graceful initial emerald mist-rise reveal on Slide 0 right after first paint
    if (pItems.length) {
      pItems.forEach(function (it) { it.setAttribute('data-state', 'hidden'); });
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          pItems[0].setAttribute('data-state', 'active');
          triggerMistSurge();
        });
      });
    }

    function showIndex(nextIdx) {
      var prevIdx = idx;
      var targetIdx = ((nextIdx % count) + count) % count;
      if (targetIdx === prevIdx) return;
      idx = targetIdx;

      clearTimeout(topExitTimer);
      clearTimeout(pEnterTimer);
      clearTimeout(pExitTimer);

      if (items.length >= 2) {
        var prevT = prevIdx % items.length;
        var nextT = idx % items.length;
        items.forEach(function (elItem, i) {
          if (i !== prevT && i !== nextT) {
            elItem.setAttribute('data-state', 'hidden');
            elItem.setAttribute('aria-hidden', 'true');
          }
        });
        var prev = items[prevT];
        var next = items[nextT];
        prev.setAttribute('data-state', 'exit');
        prev.setAttribute('aria-hidden', 'true');
        next.setAttribute('data-state', 'active');
        next.removeAttribute('aria-hidden');
        topExitTimer = setTimeout(function () {
          if (prev.getAttribute('data-state') === 'exit') prev.setAttribute('data-state', 'hidden');
        }, 480);
      }

      if (pItems.length >= 2) {
        var prevP = prevIdx % pItems.length;
        var nextP = idx % pItems.length;
        pItems.forEach(function (elItem, i) {
          if (i !== prevP) elItem.setAttribute('data-state', 'hidden');
        });
        var pPrev = pItems[prevP];
        var pNext = pItems[nextP];
        pPrev.setAttribute('data-state', 'exit');
        pExitTimer = setTimeout(function () {
          pPrev.setAttribute('data-state', 'hidden');
        }, 320);
        pEnterTimer = setTimeout(function () {
          pItems.forEach(function (elItem, i) {
            if (i !== nextP) elItem.setAttribute('data-state', 'hidden');
          });
          void pNext.offsetWidth;
          triggerMistSurge();
          pNext.setAttribute('data-state', 'active');
        }, 340);
      }
    }

    function cycle() {
      if (doc.hidden) return;
      showIndex(idx + 1);
    }

    function stopFlip() {
      if (timer) { clearInterval(timer); timer = null; }
    }

    function startFlip() {
      if (timer || doc.hidden) return;
      timer = setInterval(cycle, 3400);
    }

    function onVis() {
      if (doc.hidden) {
        stopFlip();
      } else {
        snapClean(idx);
        startFlip();
      }
    }
    doc.addEventListener('visibilitychange', onVis);

    function onPortraitClick() {
      stopFlip();
      cycle();
      startFlip();
    }
    if (pWrap && pItems.length >= 2) {
      pWrap.addEventListener('click', onPortraitClick);
    }

    var bootTimer = setTimeout(startFlip, 2600);
    ['pointermove', 'pointerdown', 'scroll', 'keydown', 'touchstart'].forEach(function (ev) {
      window.addEventListener(ev, startFlip, { once: true, passive: true });
    });

    roleFlipCleanup = function () {
      stopFlip();
      clearTimeout(bootTimer);
      clearTimeout(mistTimer);
      clearTimeout(topExitTimer);
      clearTimeout(pEnterTimer);
      clearTimeout(pExitTimer);
      doc.removeEventListener('visibilitychange', onVis);
      if (pWrap) pWrap.removeEventListener('click', onPortraitClick);
    };
    window.__portfolio.rebindRoleFlip = initRoleFlip;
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
      if (window.__portfolio.setRouteForSection) {
        window.__portfolio.setRouteForSection(target.id, true);
      }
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

  /* ---------- 7. Clean Extensionless Section Routing (/home, /about, /work, etc.) ---------- */
  function initCleanRouting() {
    if (!$('#home') || !$('#contact')) return;
    if ((location.search || '').indexOf('admin_edit=1') !== -1) return;
    var SECTION_TO_PATH = {
      home: '/home',
      about: '/about',
      achievements: '/achievements',
      'timeline-section': '/experience',
      projects: '/work',
      skill: '/skills',
      certifications: '/certifications',
      contact: '/contact'
    };
    var PATH_TO_SECTION = {};
    Object.keys(SECTION_TO_PATH).forEach(function (id) {
      PATH_TO_SECTION[SECTION_TO_PATH[id]] = id;
    });
    PATH_TO_SECTION['/projects'] = 'projects';
    PATH_TO_SECTION['/timeline'] = 'timeline-section';
    PATH_TO_SECTION['/timeline-section'] = 'timeline-section';

    // Use real clean paths on production / Vercel / standard HTTP hosts (avoid mutating pathname on VS Code Live Server :5500 or file:)
    var canCleanPath = location.protocol.indexOf('http') === 0 && !/:5500$/.test(location.host || '');

    function setRouteForSection(sectionId, push) {
      var slug = SECTION_TO_PATH[sectionId];
      if (!slug) return;
      try {
        if (canCleanPath) {
          var targetPath = slug + (location.search || '');
          if (location.pathname !== slug || location.hash) {
            if (push) history.pushState({ section: sectionId }, '', targetPath);
            else history.replaceState({ section: sectionId }, '', targetPath);
          }
        } else {
          var h = '#' + sectionId;
          if (location.hash !== h) {
            if (push) history.pushState({ section: sectionId }, '', h);
            else history.replaceState({ section: sectionId }, '', h);
          }
        }
      } catch (err) { }
    }

    function scrollToSectionId(sectionId, instant) {
      var elTarget = doc.getElementById(sectionId);
      if (!elTarget) return;
      var header = $('.site-header');
      var offset = header ? header.getBoundingClientRect().height + 16 : 84;
      var dest = sectionId === 'home'
        ? 0
        : Math.max(0, elTarget.getBoundingClientRect().top + (window.scrollY || root.scrollTop || 0) - offset);
      if (instant || reduceMotion.matches) {
        window.scrollTo(0, dest);
      } else if (window.__portfolio.smoothScrollTo) {
        window.__portfolio.smoothScrollTo(dest);
      } else {
        window.scrollTo({ top: dest, behavior: 'smooth' });
      }
    }

    window.__portfolio.setRouteForSection = setRouteForSection;

    // Resolve initial deep link (/about, /work, /contact, or legacy #hash) & replace / or /index.html with /home
    var cleanPath = (location.pathname || '/').replace(/\/+$/, '') || '/';
    var hashId = (location.hash || '').replace(/^#/, '');
    var initialSection = PATH_TO_SECTION[cleanPath] || (hashId && SECTION_TO_PATH[hashId] ? hashId : '');

    if (initialSection && initialSection !== 'home') {
      setRouteForSection(initialSection, false);
      setTimeout(function () { scrollToSectionId(initialSection, false); }, 90);
    } else if (canCleanPath && (cleanPath === '/' || cleanPath === '/index.html' || cleanPath === '/home')) {
      setRouteForSection('home', false);
    }

    window.addEventListener('popstate', function () {
      var p = (location.pathname || '/').replace(/\/+$/, '') || '/';
      var h = (location.hash || '').replace(/^#/, '');
      var sec = PATH_TO_SECTION[p] || (h && SECTION_TO_PATH[h] ? h : 'home');
      scrollToSectionId(sec, false);
    });
  }

  /* ---------- 7b. Copy-Safe Source Code Deterrent (Text Copy Stays Allowed) ---------- */
  function initContentShield() {
    if ((location.search || '').indexOf('admin_edit=1') !== -1) return;
    // Allow right-click inside form fields so visitors/recruiters can paste naturally
    doc.addEventListener('contextmenu', function (e) {
      var t = e.target;
      if (t && t.closest && t.closest('input, textarea, [contenteditable="true"]')) return;
      e.preventDefault();
    });

    // Block DevTools / View-Source / Save shortcuts while keeping Ctrl+C / Cmd+C text copy working!
    doc.addEventListener('keydown', function (e) {
      var key = String(e.key || '').toUpperCase();
      var ctrl = e.ctrlKey || e.metaKey;
      var block =
        key === 'F12' ||
        (ctrl && e.shiftKey && (key === 'I' || key === 'J' || key === 'C' || key === 'K')) ||
        (e.metaKey && e.altKey && (key === 'I' || key === 'J' || key === 'C' || key === 'U')) ||
        (ctrl && !e.shiftKey && !e.altKey && (key === 'U' || key === 'S'));
      if (block) {
        e.preventDefault();
        e.stopPropagation();
      }
    });

    // Prevent dragging images off the canvas
    doc.addEventListener('dragstart', function (e) {
      if (e.target && e.target.tagName === 'IMG') e.preventDefault();
    });
  }

  /* ---------- 7c. Active Nav Link Highlight + Live Clean Path Sync ---------- */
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
      home: 'B.Tech AI & DS · Web & UI/UX',
      about: 'About',
      achievements: 'Milestones',
      'timeline-section': 'Experience',
      projects: 'Work',
      skill: 'Skills',
      certifications: 'Certifications',
      contact: 'Contact'
    };
    window.__portfolio.setDefaultBrandSub = function (txt) {
      if (txt) chapterNames.home = txt;
    };
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        links.forEach(function (a) { a.removeAttribute('aria-current'); });
        (byId[entry.target.id] || []).forEach(function (a) { a.setAttribute('aria-current', 'true'); });
        if (window.__portfolio.setBrandSection) {
          window.__portfolio.setBrandSection(chapterNames[entry.target.id] || '');
        }
        if (window.__portfolio.setRouteForSection) {
          window.__portfolio.setRouteForSection(entry.target.id, false);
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

  /* ---------- 9. Unified Category Filters (Legacy Filter Bar + Borderless Sliding-Underline Tabs) ---------- */
  function placeTabUnderline(bar) {
    var ink = $('.chronicle-tabs__ink', bar);
    if (!ink) return;
    var active = $('.chronicle-tab[aria-selected="true"]', bar) || $('.chronicle-tab', bar);
    if (!active) return;
    ink.style.setProperty('--ix', (active.offsetLeft || 0) + 'px');
    ink.style.setProperty('--iw', String(active.offsetWidth || 0));
  }

  function applyFilter(bar, value) {
    var targetId = bar.getAttribute('data-tabs-for') || bar.getAttribute('data-filter-for');
    var grid = doc.getElementById(targetId);
    if (!grid) return;
    $$('.filter-bar__btn', bar).forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-filter') === value));
    });
    $$('.chronicle-tab', bar).forEach(function (b) {
      b.setAttribute('aria-selected', String(b.getAttribute('data-filter') === value));
    });
    placeTabUnderline(bar);

    var shown = 0;
    var visItems = [];
    $$(':scope > li', grid).forEach(function (item) {
      var match = value === 'all' || item.getAttribute('data-category') === value;
      item.hidden = !match;
      item.classList.remove('is-pair-wide');
      if (match) {
        item.classList.add('is-revealed');
        if (!reduceMotion.matches) {
          item.classList.remove('is-filter-enter');
          void item.offsetWidth;
          item.style.animationDelay = Math.min(shown, 6) * 40 + 'ms';
          item.classList.add('is-filter-enter');
        }
        visItems.push(item);
        shown++;
      }
    });
    grid.setAttribute('data-count', shown);
    grid.setAttribute('data-filtered', String(value !== 'all'));

    // Keep filtered Certifications (e.g. 5 Hackathons & Cloud) 100% flush: 2 wide top + 3 bottom
    if (grid.id === 'featured-certs-grid' && value !== 'all' && visItems.length === 5) {
      visItems[0].classList.add('is-pair-wide');
      visItems[1].classList.add('is-pair-wide');
    }

    // Sync Skills compact/expand mode when switching tabs
    if (grid.id === 'skills-grid' && window.__portfolio.syncSkillsExpand) {
      window.__portfolio.syncSkillsExpand(value);
    }

    updateFilterCounts(bar, grid);
    layoutProjects(grid);
  }

  function initFilters() {
    var tabBars = $$('[data-tabs-for]');
    tabBars.forEach(function (bar) {
      var grid = doc.getElementById(bar.getAttribute('data-tabs-for'));
      if (grid) updateFilterCounts(bar, grid);
      var btns = $$('.chronicle-tab', bar);
      bar.addEventListener('click', function (e) {
        var btn = e.target.closest('.chronicle-tab');
        if (btn) applyFilter(bar, btn.getAttribute('data-filter'));
      });
      bar.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        var btn = e.target.closest && e.target.closest('.chronicle-tab');
        if (!btn) return;
        e.preventDefault();
        var cur = btns.indexOf(btn);
        var next = (cur + (e.key === 'ArrowRight' ? 1 : -1) + btns.length) % btns.length;
        btns[next].focus();
        applyFilter(bar, btns[next].getAttribute('data-filter'));
      });
    });

    $$('.filter-bar[data-filter-for]').forEach(function (bar) {
      var grid = doc.getElementById(bar.getAttribute('data-filter-for'));
      if (grid) updateFilterCounts(bar, grid);
      bar.addEventListener('click', function (e) {
        var btn = e.target.closest('.filter-bar__btn');
        if (btn) applyFilter(bar, btn.getAttribute('data-filter'));
      });
    });

    function syncAllTabInks() {
      tabBars.forEach(placeTabUnderline);
    }
    var rTimer = null;
    window.addEventListener('resize', function () {
      clearTimeout(rTimer);
      rTimer = setTimeout(syncAllTabInks, 100);
    }, { passive: true });
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(syncAllTabInks);
    else requestAnimationFrame(syncAllTabInks);

    window.__portfolio.refreshFilter = function (gridId) {
      var bar = $('[data-tabs-for="' + gridId + '"]') || $('.filter-bar[data-filter-for="' + gridId + '"]');
      if (!bar) return;
      var active = $('.chronicle-tab[aria-selected="true"]', bar) || $('.filter-bar__btn[aria-pressed="true"]', bar);
      applyFilter(bar, active ? active.getAttribute('data-filter') : 'all');
    };
  }

  /* ---------- 9b. Skills Studio: Live Context Inspector + Creative Stack Expand Dock ---------- */
  function initSkillsStudio() {
    var grid = $('#skills-grid');
    if (!grid) return;
    var inspector = $('[data-skill-inspector]');
    var siTag = inspector && $('[data-si-tag]', inspector);
    var siText = inspector && $('[data-si-text]', inspector);
    var expandWrap = $('[data-skills-expand-wrap]');
    var expandBtn = $('[data-skills-expand]');
    var expandLabel = $('[data-skills-expand-label]');
    var expanded = false;
    var activeCard = null;
    var swTimer = null;

    function inspect(card) {
      if (!card || !inspector || !siTag || !siText) return;
      var nameEl = $('.skill__name', card);
      var catEl = $('.skill__cat', card);
      var note = card.getAttribute('data-note');
      if (!nameEl || !note) return;
      if (activeCard && activeCard !== card) activeCard.classList.remove('is-inspected');
      activeCard = card;
      card.classList.add('is-inspected');
      inspector.classList.add('is-switching');
      clearTimeout(swTimer);
      swTimer = setTimeout(function () {
        siTag.textContent = nameEl.textContent.trim() + (catEl ? ' · ' + catEl.textContent.trim() : '');
        siText.textContent = note;
        inspector.classList.remove('is-switching');
      }, 70);
    }

    grid.addEventListener('pointerover', function (e) {
      if (e.pointerType === 'touch') return;
      var card = e.target.closest && e.target.closest('.skill');
      if (card && card !== activeCard) inspect(card);
    }, { passive: true });
    grid.addEventListener('click', function (e) {
      var card = e.target.closest && e.target.closest('.skill');
      if (card) inspect(card);
    });

    var currentFilter = 'all';
    var skillsTabBar = $('[data-tabs-for="skills-grid"]');

    function renderExpandState(filterVal) {
      currentFilter = filterVal || 'all';
      var isAll = currentFilter === 'all';
      var total = $$(':scope > li.skill', grid).length;
      var coreCount = $$(':scope > li.skill[data-core="true"]', grid).length || 8;
      var extraCount = Math.max(0, total - coreCount);

      if (!isAll) {
        grid.classList.remove('is-compact');
        if (expandWrap) expandWrap.hidden = false;
        if (expandBtn) {
          expandBtn.setAttribute('aria-expanded', 'false');
          expandBtn.classList.add('is-category-jump');
        }
        if (expandLabel) {
          expandLabel.textContent = 'Explore All ' + total + ' Technologies';
        }
        return;
      }

      grid.classList.toggle('is-compact', !expanded);
      if (expandWrap) expandWrap.hidden = extraCount <= 0;
      if (expandBtn) {
        expandBtn.classList.remove('is-category-jump');
        expandBtn.setAttribute('aria-expanded', String(expanded));
      }
      if (expandLabel) {
        expandLabel.textContent = expanded
          ? 'Show Core Stack (' + coreCount + ')'
          : 'Show More Skills (+' + extraCount + ')';
      }
    }

    if (expandBtn) {
      expandBtn.addEventListener('click', function () {
        if (currentFilter !== 'all') {
          expanded = true;
          if (skillsTabBar) {
            applyFilter(skillsTabBar, 'all');
          } else {
            renderExpandState('all');
          }
          return;
        }
        expanded = !expanded;
        renderExpandState('all');
        if (expanded && !reduceMotion.matches) {
          $$(':scope > li.skill:not([data-core="true"])', grid).forEach(function (it, idx) {
            it.classList.remove('is-filter-enter');
            void it.offsetWidth;
            it.style.animationDelay = Math.min(idx, 8) * 32 + 'ms';
            it.classList.add('is-filter-enter');
          });
        }
      });
    }

    window.__portfolio.syncSkillsExpand = renderExpandState;
    renderExpandState('all');
  }

  /* ---------- 9c. Certifications 3D Exhibition Print Hover Tilt ---------- */
  function initCertTilt() {
    if (!finePointer.matches || reduceMotion.matches) return;
    var vault = $('#featured-certs-grid');
    if (!vault) return;
    vault.addEventListener('pointermove', function (e) {
      var thumb = e.target.closest && e.target.closest('.cert__thumb');
      if (!thumb) return;
      var r = thumb.getBoundingClientRect();
      var nx = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
      var ny = ((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1;
      thumb.style.setProperty('--cry', (nx * 4.5).toFixed(2) + 'deg');
      thumb.style.setProperty('--crx', (-ny * 4.5).toFixed(2) + 'deg');
    }, { passive: true });
    vault.addEventListener('pointerout', function (e) {
      var thumb = e.target.closest && e.target.closest('.cert__thumb');
      if (!thumb || (e.relatedTarget && thumb.contains(e.relatedTarget))) return;
      thumb.style.setProperty('--cry', '0deg');
      thumb.style.setProperty('--crx', '0deg');
    }, { passive: true });
  }

  /* ---------- 10. Certificate Lightbox (Instant Pre-Warming & Zero-Lag Image Swap) ---------- */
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
    var renderSeq = 0;
    var preloaded = {};

    function warm(url) {
      if (!url || preloaded[url]) return;
      var im = new Image();
      im.decoding = 'async';
      preloaded[url] = im;
      im.src = url;
    }

    function warmItem(item) {
      if (!item) return;
      warm(item.getAttribute('data-full'));
    }

    function render() {
      var item = list[index];
      if (!item) return;
      var seq = ++renderSeq;
      var t = item.getAttribute('data-title') || 'Certificate';
      var fullUrl = item.getAttribute('data-full');
      title.textContent = t;
      meta.textContent = [item.getAttribute('data-issuer'), item.getAttribute('data-date')].filter(Boolean).join(' · ');
      img.alt = 'Certificate: ' + t;
      img.removeAttribute('width');
      img.removeAttribute('height');
      count.textContent = 'Certificate ' + (index + 1) + ' of ' + list.length;

      // Instant display: if full image is already decoded, show immediately; otherwise show crisp card thumb first with zero blank flash!
      var cached = preloaded[fullUrl];
      if (cached && cached.complete && cached.naturalWidth > 0) {
        img.classList.remove('is-loading');
        img.src = fullUrl;
      } else {
        var thumbImg = $('.cert__thumb img', item);
        var thumbSrc = thumbImg ? (thumbImg.currentSrc || thumbImg.src) : '';
        if (thumbSrc) img.src = thumbSrc;
        img.classList.add('is-loading');
        var loader = cached || new Image();
        loader.decoding = 'async';
        preloaded[fullUrl] = loader;
        var finish = function () {
          if (seq !== renderSeq) return;
          img.src = fullUrl;
          img.classList.remove('is-loading');
        };
        if (loader.complete && loader.naturalWidth > 0) {
          finish();
        } else {
          loader.addEventListener('load', finish, { once: true });
          loader.addEventListener('error', finish, { once: true });
          if (!loader.getAttribute('src')) loader.src = fullUrl;
        }
      }

      // Pre-warm adjacent certificates so arrow stepping is instantaneous
      if (list.length > 1) {
        warmItem(list[(index + 1) % list.length]);
        warmItem(list[(index - 1 + list.length) % list.length]);
      }
    }

    function open(item) {
      var visible = $$('[data-cert]').filter(function (n) { return !n.hidden; });
      list = visible.length ? visible : $$('[data-cert]');
      if (item && list.indexOf(item) === -1) list = $$('[data-cert]');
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

    // Hover/focus pre-warming on every certificate trigger
    function warmFromEvent(e) {
      var thumb = e.target.closest && e.target.closest('.cert__thumb');
      if (thumb) { warmItem(thumb.closest('[data-cert]')); return; }
      var trig = e.target.closest && e.target.closest('[data-lightbox-open]');
      if (trig) warmItem(doc.getElementById(trig.getAttribute('data-lightbox-open')));
    }
    doc.addEventListener('pointerenter', warmFromEvent, true);
    doc.addEventListener('focusin', warmFromEvent);

    // Politely pre-warm top 3 certificates when approaching Certifications section
    var certSec = $('#certifications');
    if (certSec && 'IntersectionObserver' in window) {
      var certIo = new IntersectionObserver(function (entries) {
        if (!entries[0].isIntersecting) return;
        certIo.disconnect();
        onIdle(function () {
          $$('[data-cert]', certSec).slice(0, 3).forEach(warmItem);
        }, 1200);
      }, { rootMargin: '420px 0px' });
      certIo.observe(certSec);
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

  /* ---------- 11. Inline Auto-Gliding Live GitHub Repositories Slideshow ---------- */
  function initGithubProjects() {
    var btn = $('#load-more-projects');
    var btnLabel = btn && $('[data-repos-btn-label]', btn);
    var box = $('#more-projects-container');
    var viewport = box && $('[data-repos-viewport]', box);
    var grid = $('#more-projects-grid');
    var status = $('#more-projects-status');
    var prevBtn = box && $('[data-repos-prev]', box);
    var nextBtn = box && $('[data-repos-next]', box);
    var toggleBtn = box && $('[data-repos-toggle]', box);
    if (!btn || !box || !grid) return;
    var USER = 'lokeshloki65';
    var loaded = false;

    // Auto-gliding horizontal reel controller for inline GitHub repos (medium-slow pace, pause on hover, draggable)
    var hoverPaused = false;
    var focusPaused = false;
    var manualPaused = false;
    var dragging = false;
    var dragMoved = false;
    var lastDragTs = 0;
    var interactionUntil = 0;
    var loopHoldUntil = 0;
    var floatPos = 0;
    var rafId = 0;
    var lastTs = 0;

    function stopReel() {
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
      lastTs = 0;
    }

    function tickReel(now) {
      rafId = 0;
      if (box.hidden || !viewport || reduceMotion.matches) return;
      if (!lastTs) lastTs = now;
      var dt = Math.min(48, now - lastTs);
      lastTs = now;

      if (!hoverPaused && !focusPaused && !manualPaused && !dragging && now >= interactionUntil) {
        var maxScroll = Math.max(0, viewport.scrollWidth - viewport.clientWidth);
        if (maxScroll > 8) {
          if (Math.abs(floatPos - viewport.scrollLeft) > 2.5) floatPos = viewport.scrollLeft;
          if (viewport.scrollLeft >= maxScroll - 1.5) {
            if (!loopHoldUntil) loopHoldUntil = now + 1300;
            else if (now >= loopHoldUntil) {
              loopHoldUntil = 0;
              floatPos = 0;
              interactionUntil = now + 900;
              viewport.scrollTo({ left: 0, behavior: 'smooth' });
            }
          } else {
            loopHoldUntil = 0;
            var speed = (window.innerWidth < 768 ? 28 : 38) / 1000;
            floatPos = Math.min(maxScroll, floatPos + speed * dt);
            viewport.scrollLeft = floatPos;
          }
        }
      }
      rafId = requestAnimationFrame(tickReel);
    }

    function startReel() {
      if (rafId || box.hidden || !viewport || reduceMotion.matches) return;
      lastTs = 0;
      rafId = requestAnimationFrame(tickReel);
    }

    function stepRepos(dir) {
      if (!viewport) return;
      var maxScroll = Math.max(0, viewport.scrollWidth - viewport.clientWidth);
      if (maxScroll <= 4) return;
      var firstSlide = $('.repo-slide', grid);
      var stride = (firstSlide ? firstSlide.offsetWidth : 320) + 20;
      var target = viewport.scrollLeft + dir * stride;
      if (dir > 0 && viewport.scrollLeft >= maxScroll - 8) target = 0;
      else if (dir < 0 && viewport.scrollLeft <= 8) target = maxScroll;
      else target = Math.max(0, Math.min(maxScroll, target));
      interactionUntil = performance.now() + 2400;
      viewport.scrollTo({ left: target, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    }

    if (prevBtn) prevBtn.addEventListener('click', function () { stepRepos(-1); });
    if (nextBtn) nextBtn.addEventListener('click', function () { stepRepos(1); });
    if (toggleBtn) {
      toggleBtn.addEventListener('click', function () {
        manualPaused = !manualPaused;
        toggleBtn.setAttribute('aria-pressed', String(manualPaused));
        toggleBtn.setAttribute('aria-label', manualPaused ? 'Resume repositories auto-slide' : 'Pause repositories auto-slide');
        lastTs = 0;
      });
    }

    if (viewport) {
      viewport.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') hoverPaused = true; }, { passive: true });
      viewport.addEventListener('pointerleave', function () { hoverPaused = false; lastTs = 0; }, { passive: true });
      viewport.addEventListener('focusin', function () { focusPaused = true; });
      viewport.addEventListener('focusout', function () { focusPaused = false; lastTs = 0; });
      viewport.addEventListener('touchstart', function () { interactionUntil = performance.now() + 60000; }, { passive: true });
      viewport.addEventListener('touchend', function () { interactionUntil = performance.now() + 2200; }, { passive: true });
      viewport.addEventListener('wheel', function (e) {
        if (Math.abs(e.deltaX) > 2 || e.shiftKey) interactionUntil = performance.now() + 2200;
      }, { passive: true });
      viewport.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight') { e.preventDefault(); stepRepos(1); }
        if (e.key === 'ArrowLeft') { e.preventDefault(); stepRepos(-1); }
      });

      var startX = 0, startScroll = 0;
      viewport.addEventListener('pointerdown', function (e) {
        if (e.pointerType !== 'mouse' || e.button !== 0) return;
        dragging = true;
        dragMoved = false;
        startX = e.clientX;
        startScroll = viewport.scrollLeft;
        viewport.classList.add('is-dragging');
        interactionUntil = performance.now() + 60000;
      });
      window.addEventListener('pointermove', function (e) {
        if (!dragging) return;
        var dx = e.clientX - startX;
        if (Math.abs(dx) > 8) dragMoved = true;
        if (dragMoved) viewport.scrollLeft = startScroll - dx;
      }, { passive: true });
      function endDrag() {
        if (!dragging) return;
        dragging = false;
        viewport.classList.remove('is-dragging');
        if (dragMoved) { lastDragTs = performance.now(); dragMoved = false; }
        interactionUntil = performance.now() + 1800;
      }
      window.addEventListener('pointerup', endDrag, { passive: true });
      window.addEventListener('pointercancel', endDrag, { passive: true });

      viewport.addEventListener('click', function (e) {
        if (dragMoved || (performance.now() - lastDragTs < 180)) {
          e.preventDefault();
        }
      }, true);
    }

    function card(repo) {
      var url = safeUrl(repo.html_url);
      return el('li', { class: 'repo-slide' }, [
        el('a', {
          class: 'repo-card card--sheen',
          href: url,
          target: '_blank',
          rel: 'noopener noreferrer',
          draggable: 'false'
        }, [
          el('div', { class: 'repo-card__body' }, [
            el('div', { class: 'repo-card__top' }, [
              el('h4', { class: 'repo-card__title', text: repo.name }),
              el('span', { class: 'repo-card__ext', 'aria-hidden': 'true' }, [icon('arrow-up-right')])
            ]),
            el('p', { class: 'repo-card__desc', text: repo.description || 'Full-stack build & source repository on GitHub.' })
          ]),
          el('div', { class: 'repo-card__foot' }, [
            el('p', { class: 'project__stats' }, [
              el('span', null, [icon('code'), repo.language || 'Code']),
              el('span', null, [icon('star'), String(repo.stargazers_count || 0)]),
              el('span', null, [icon('git-fork'), String(repo.forks_count || 0)])
            ]),
            el('span', { class: 'repo-card__open', text: 'Open Repo' })
          ]),
          el('span', { class: 'sr-only', text: ' (opens on GitHub in a new tab)' })
        ])
      ]);
    }

    function render(repos) {
      var list = repos.filter(function (r) { return !r.fork; })
        .sort(function (a, b) { return new Date(b.updated_at) - new Date(a.updated_at); });
      grid.textContent = '';
      if (!list.length) { status.textContent = 'No public repositories found.'; return; }
      status.textContent = list.length + ' public repositories — hover to pause, scroll sideways, or click any card to open on GitHub.';
      var frag = doc.createDocumentFragment();
      list.forEach(function (r) { frag.appendChild(card(r)); });
      grid.appendChild(frag);
      floatPos = 0;
      if (viewport) viewport.scrollLeft = 0;
      interactionUntil = performance.now() + 700;
      startReel();
    }

    function setBtnLabel(txt) {
      if (btnLabel) btnLabel.textContent = txt;
      else btn.lastChild.textContent = ' ' + txt;
    }

    btn.addEventListener('click', function () {
      if (loaded) {
        var opening = box.hidden;
        box.hidden = !opening;
        btn.setAttribute('aria-expanded', String(opening));
        setBtnLabel(opening ? 'Hide Repos' : 'View All Repos');
        if (opening) startReel();
        else stopReel();
        return;
      }

      box.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      btn.disabled = true;
      setBtnLabel('Loading Repos…');
      status.textContent = 'Fetching live repositories from GitHub…';
      grid.textContent = '';
      for (var i = 0; i < 4; i++) grid.appendChild(el('li', { class: 'repo-slide repo-slide--skeleton skeleton', 'aria-hidden': 'true' }));

      var cached = null;
      try {
        var raw = JSON.parse(sessionStorage.getItem('gh-repos-v3') || 'null');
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
        try { sessionStorage.setItem('gh-repos-v3', JSON.stringify({ t: Date.now(), d: repos })); } catch (e) { }
        loaded = true;
        render(repos);
        btn.disabled = false;
        setBtnLabel('Hide Repos');
      }).catch(function (err) {
        if (timer) clearTimeout(timer);
        var reason = err && err.name === 'AbortError' ? 'request timed out' : (err && err.message) || 'network error';
        grid.textContent = '';
        status.textContent = 'Couldn\u2019t load repositories (' + reason + '). ';
        status.appendChild(el('a', { href: 'https://github.com/' + USER + '?tab=repositories', target: '_blank', rel: 'noopener noreferrer', text: 'Open GitHub repositories' }));
        btn.disabled = false;
        setBtnLabel('Retry View All Repos');
      });
    });
  }

  /* ---------- 12. Click-to-Copy (Toast + Instant Checkmark Swap) ---------- */
  function initCopy() {
    doc.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-copy]');
      if (!btn) return;
      var text = btn.getAttribute('data-copy');
      var done = function () {
        toast('Copied: ' + text);
        btn.classList.add('is-copied');
        var useEl = $('use', btn);
        if (useEl) {
          if (!btn._copyOrigHref) btn._copyOrigHref = useEl.getAttribute('href');
          useEl.setAttribute('href', ICONS + '#i-check');
        }
        clearTimeout(btn._copyTimer);
        btn._copyTimer = setTimeout(function () {
          btn.classList.remove('is-copied');
          if (useEl && btn._copyOrigHref) useEl.setAttribute('href', btn._copyOrigHref);
        }, 1600);
      };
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
      cmsPromise = import('./cms.js?v=6').then(function (mod) {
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
    var isAdminEdit = (location.search || '').indexOf('admin_edit=1') !== -1;
    function start() {
      if (started) return;
      started = true;
      loadCms();
      if (isAdminEdit) {
        import('./live-editor.js?v=5').then(function (m) { m.initLiveEditor(); })
          .catch(function (err) { console.debug('[portfolio] live-editor:', err && err.message); });
        return;
      }
      import('./tracking.js?v=5').then(function (m) { m.startTracking(); })
        .catch(function (err) { console.debug('[portfolio] tracking unavailable:', err && err.message); });
    }
    if (isAdminEdit) {
      start();
      return;
    }
    ['pointerdown', 'keydown', 'touchstart'].forEach(function (type) {
      window.addEventListener(type, start, { once: true, passive: true });
    });
    window.addEventListener('scroll', function () { onIdle(start, 400); }, { once: true, passive: true });
    // Start real-time CMS + visitor tracking immediately after first paint so EVERY visitor is tracked reliably!
    setTimeout(function () { onIdle(start, 600); }, 350);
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

    if (window.__portfolio.setRouteForSection) {
      window.__portfolio.setRouteForSection('contact', true);
    }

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

    if (window.__portfolio.setRouteForSection) {
      window.__portfolio.setRouteForSection(sectionId, true);
    }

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
    initContentShield();
    initIstClock();
    initScrollUI();
    initCleanRouting();
    initMobileMenu();
    initActiveNav();
    initReveal();
    initFilters();
    initSkillsStudio();
    initCertTilt();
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
    initWorkShowcase();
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
