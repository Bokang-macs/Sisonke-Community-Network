/* ============================================================================
   Sisonke Live Motion
   - Numbers always count up from 0 (and tween smoothly when a live value changes)
   - Graphs draw themselves in (lines sweep left to right, dots pop, bars grow)
   - Graphs follow the cursor / finger: crosshair, highlighted points and a
     tooltip whose numbers animate from 0, then glide between values as you move
   One shared requestAnimationFrame loop drives everything, so it stays fast.
   ========================================================================== */
(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var reducedQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function reduced() { return !!(reducedQuery && reducedQuery.matches); }

  var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };
  var easeInOut = function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

  /* ---------- shared tween loop ---------- */
  var tweens = new Set();
  var raf = 0;
  function tick(now) {
    raf = 0;
    tweens.forEach(function (t) {
      if (t.dead) { tweens.delete(t); return; }
      var p = (now - t.t0) / t.dur;
      if (p < 0) return;
      var c = p > 1 ? 1 : p;
      t.update(t.from + (t.to - t.from) * t.ease(c), c);
      if (c >= 1) { tweens.delete(t); if (t.done) t.done(); }
    });
    if (tweens.size) raf = requestAnimationFrame(tick);
  }
  function tween(o) {
    var t = {
      from: o.from || 0, to: o.to == null ? 1 : o.to, dur: o.dur || 800,
      ease: o.ease || easeOut, update: o.update, done: o.done,
      t0: performance.now() + (o.delay || 0), dead: false
    };
    if (reduced()) { t.update(t.to, 1); if (t.done) t.done(); return t; }
    if (o.delay) t.update(t.from, 0);
    tweens.add(t);
    if (!raf) raf = requestAnimationFrame(tick);
    return t;
  }

  /* ---------- number formatting ---------- */
  function decimalsOf(n) { var s = String(n); var i = s.indexOf('.'); return i < 0 ? 0 : Math.min(2, s.length - i - 1); }
  function fmt(v, dec) {
    return Number(v).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  }

  /* ---------- count-up for DOM numbers ---------- */
  var SELECTOR = '.kpi-value, .stat-val, .tabular, [data-count]';
  var NUM_RE = /^(\s*(?:R|\$|€|£)\s?)?(-?\d[\d,]*(?:\.\d+)?)(\s*(?:%|h|k|m|km|units?|days?|hrs?))?\s*$/i;
  var MAX_PER_SCAN = 60;
  var io = null;
  var pending = new WeakMap();

  function startCount(node, st, from, dur, delay) {
    var textNode = node.firstChild && node.firstChild.nodeType === 3 ? node.firstChild : null;
    if (!textNode) { node.textContent = ''; textNode = node.appendChild(document.createTextNode('')); }
    if (st.job) st.job.dead = true;
    st.job = tween({
      from: from, to: st.target, dur: dur, delay: delay,
      update: function (v, p) {
        var out = p >= 1 ? st.final : st.pre + fmt(v, st.dec) + st.suf;
        st.written = out;
        st.shown = v;
        if (textNode.nodeValue !== out) textNode.nodeValue = out;
      }
    });
  }

  function arm(node, st, from, dur, delay) {
    // Show the starting value now; run the animation once the number is on screen.
    var zero = st.pre + fmt(from, st.dec) + st.suf;
    node.textContent = zero;
    st.written = zero;
    st.shown = from;
    if (!io || reduced()) { startCount(node, st, from, dur, delay); return; }
    pending.set(node, { st: st, from: from, dur: dur, delay: delay });
    io.observe(node);
  }

  function scan(root) {
    if (!root || root.nodeType !== 1) return;
    var nodes = [];
    if (root.matches && root.matches(SELECTOR)) nodes.push(root);
    if (root.querySelectorAll) {
      var found = root.querySelectorAll(SELECTOR);
      for (var i = 0; i < found.length; i++) nodes.push(found[i]);
    }
    var stagger = 0;
    for (var n = 0; n < nodes.length && n <= MAX_PER_SCAN; n++) {
      var node = nodes[n];
      if (node.childElementCount) continue;
      if (node.closest('table, [data-no-count]')) continue;
      var src = (node.textContent || '').trim();
      var st = node.__lmCount;
      if (st && (src === st.written || src === st.final)) continue;
      var m = src.length < 24 ? NUM_RE.exec(src) : null;
      if (!m) continue;
      var target = Number(m[2].replace(/,/g, ''));
      if (!isFinite(target) || target < 0) continue;
      var isUpdate = !!st;
      var next = {
        target: target, final: src, dec: decimalsOf(m[2].replace(/,/g, '')),
        pre: m[1] || '', suf: m[3] || '', shown: 0, written: '', job: st ? st.job : null
      };
      node.__lmCount = next;
      var from = isUpdate ? (st.shown || 0) : 0;
      arm(node, next, from, isUpdate ? 750 : 1400, isUpdate ? 0 : Math.min(stagger * 70, 560));
      if (isUpdate) {
        node.classList.remove('kpi-bump');
        void node.offsetWidth;
        node.classList.add('kpi-bump');
      }
      stagger++;
    }
  }

  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        var job = pending.get(e.target);
        if (!job) return;
        pending.delete(e.target);
        startCount(e.target, job.st, job.from, job.dur, job.delay);
      });
    }, { threshold: 0.2 });
  }

  /* Animate any single number (used by charts and tooltips). */
  function animateNumber(setText, from, to, opts) {
    opts = opts || {};
    var dec = opts.decimals == null ? decimalsOf(to) : opts.decimals;
    return tween({
      from: from, to: to, dur: opts.dur || 700, delay: opts.delay || 0, ease: opts.ease || easeOut,
      update: function (v) { setText((opts.prefix || '') + fmt(v, dec) + (opts.suffix || '')); }
    });
  }

  window.SisonkeAnimations = window.SisonkeAnimations || {};
  window.SisonkeAnimations.countUp = scan;
  window.SisonkeAnimations.tween = tween;
  window.SisonkeAnimations.animateNumber = animateNumber;

  /* ---------- chart reveal ---------- */
  var uid = 0;
  function mat(g) {
    try {
      var l = g.transform.baseVal;
      if (l && l.numberOfItems) { var m = l.getItem(0).matrix; return { x: m.e, y: m.f }; }
    } catch (e) { /* ignore */ }
    return { x: 0, y: 0 };
  }

  function whenVisible(el, fn) {
    if (!('IntersectionObserver' in window)) { fn(); return; }
    var o = new IntersectionObserver(function (entries) {
      if (entries.some(function (e) { return e.isIntersecting; })) { o.disconnect(); fn(); }
    }, { threshold: 0.2 });
    o.observe(el);
  }

  function revealLines(svg, g, lines, circles, W, tx, ty, H, onDone) {
    var id = 'lm-clip-' + (++uid);
    var defs = document.createElementNS(NS, 'defs');
    var cp = document.createElementNS(NS, 'clipPath');
    cp.setAttribute('id', id);
    var rect = document.createElementNS(NS, 'rect');
    rect.setAttribute('x', String(-tx - 6));
    rect.setAttribute('y', String(-ty - 6));
    rect.setAttribute('width', '0');
    rect.setAttribute('height', String(H + 12));
    cp.appendChild(rect); defs.appendChild(cp);
    svg.insertBefore(defs, svg.firstChild);

    var wrap = document.createElementNS(NS, 'g');
    wrap.setAttribute('clip-path', 'url(#' + id + ')');
    g.insertBefore(wrap, lines[0]);
    lines.forEach(function (p) { wrap.appendChild(p); });

    var dur = 1500;
    circles.forEach(function (c) { c.style.opacity = '0'; });
    whenVisible(svg, function () {
      tween({
        from: 0, to: W + 12, dur: dur, ease: easeInOut,
        update: function (v) { rect.setAttribute('width', String(v)); },
        done: function () { wrap.removeAttribute('clip-path'); if (onDone) onDone(); }
      });
      circles.forEach(function (c) {
        var cx = Number(c.getAttribute('cx')) || 0;
        var delay = Math.max(0, ((cx + tx) / W) * dur * 0.88);
        c.style.transformBox = 'fill-box';
        c.style.transformOrigin = 'center';
        if (c.animate) {
          c.animate(
            [{ opacity: 0, transform: 'scale(0.2)' }, { opacity: 1, transform: 'scale(1.5)', offset: 0.6 }, { opacity: 1, transform: 'scale(1)' }],
            { duration: 460, delay: delay, easing: 'ease-out', fill: 'backwards' }
          );
        }
        setTimeout(function () { c.style.opacity = ''; }, delay);
      });
    });
  }

  function animateAxisNumbers(g) {
    g.querySelectorAll('g.d3-axis').forEach(function (axis) {
      var t = (axis.getAttribute('transform') || '').match(/translate\(\s*[-\d.]+[ ,]+([-\d.]+)/);
      if (t && Math.abs(Number(t[1])) > 0.5) return; // bottom axis: labels are months / names
      axis.querySelectorAll('.tick text').forEach(function (txt, i) {
        var s = (txt.textContent || '').trim();
        var m = /^(-?\d[\d,]*(?:\.\d+)?)(%?)$/.exec(s);
        if (!m) return;
        var to = Number(m[1].replace(/,/g, ''));
        if (!isFinite(to) || to === 0) return;
        animateNumber(function (v) { txt.textContent = v; }, 0, to, { dur: 1100, delay: i * 40, suffix: m[2], decimals: decimalsOf(to) });
      });
    });
  }

  function animateBarLabels(g) {
    var labels = [];
    g.querySelectorAll(':scope > text').forEach(function (t) {
      if (/^\d[\d,]*(\.\d+)?$/.test((t.textContent || '').trim())) labels.push(t);
    });
    labels.forEach(function (t, i) {
      var to = Number((t.textContent || '').replace(/,/g, ''));
      t.style.opacity = '0';
      animateNumber(function (v) { t.textContent = v; t.style.opacity = '1'; }, 0, to, { dur: 900, delay: 120 + i * 70, decimals: decimalsOf(to) });
    });
  }

  /* ---------- cursor scrubbing ---------- */
  var tipEl = null;
  function getTip() {
    if (tipEl && document.body.contains(tipEl)) return tipEl;
    tipEl = document.createElement('div');
    tipEl.className = 'd3-tooltip lm-tooltip';
    document.body.appendChild(tipEl);
    return tipEl;
  }
  function placeTip(tip, e) {
    var w = tip.offsetWidth || 200, h = tip.offsetHeight || 80;
    var x = e.clientX + 16, y = e.clientY - h - 10;
    if (x + w > window.innerWidth - 8) x = e.clientX - w - 16;
    if (y < 8) y = e.clientY + 18;
    tip.style.left = Math.max(8, x) + 'px';
    tip.style.top = Math.max(8, y) + 'px';
  }
  function hideTip() { if (tipEl) tipEl.style.opacity = '0'; }

  function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function showRich(e, title, note, rows, prevVals) {
    var tip = getTip();
    tip.innerHTML = '<div class="lm-tip-title">' + escHtml(title) + '</div>' +
      rows.map(function (r) {
        return '<div class="lm-tip-row"><i style="background:' + escHtml(r.color) + '"></i><span>' + escHtml(r.label) +
          '</span><b></b></div>';
      }).join('') + (note ? '<div class="lm-tip-note">' + escHtml(note) + '</div>' : '');
    var bs = tip.querySelectorAll('.lm-tip-row b');
    var next = {};
    rows.forEach(function (r, i) {
      var from = prevVals && prevVals[r.label] != null ? prevVals[r.label] : 0;
      next[r.label] = r.value;
      var b = bs[i];
      animateNumber(function (t) { b.textContent = t; }, from, r.value, {
        dur: 650, suffix: r.unit || '', decimals: decimalsOf(r.value)
      });
    });
    tip.style.opacity = '1';
    placeTip(tip, e);
    return next;
  }

  function attachScrub(svg, model) {
    var tip = getTip();
    var state = { col: -1, prev: null, crossX: null, targetX: null, raf: 0, last: null };
    svg.style.touchAction = 'pan-y';

    var cross = null;
    if (model.mode === 'line') {
      cross = document.createElementNS(NS, 'line');
      cross.setAttribute('class', 'lm-cross');
      cross.setAttribute('y1', String(model.top));
      cross.setAttribute('y2', String(model.bottom));
      cross.style.opacity = '0';
      svg.appendChild(cross);
    }

    function pt(e) {
      var m = svg.getScreenCTM();
      if (!m) return null;
      var p = svg.createSVGPoint();
      p.x = e.clientX; p.y = e.clientY;
      return p.matrixTransform(m.inverse());
    }

    function glide() {
      state.raf = 0;
      if (!cross || state.targetX == null) return;
      if (state.crossX == null) state.crossX = state.targetX;
      var d = state.targetX - state.crossX;
      state.crossX += d * 0.3;
      cross.setAttribute('x1', state.crossX);
      cross.setAttribute('x2', state.crossX);
      if (Math.abs(d) > 0.2) state.raf = requestAnimationFrame(glide);
    }

    function clearActive() {
      svg.classList.remove('lm-scrubbing');
      svg.querySelectorAll('.lm-active').forEach(function (n) { n.classList.remove('lm-active'); });
      if (cross) cross.style.opacity = '0';
      state.col = -1; state.prev = null; state.crossX = null;
      if (state.last) {
        state.last.dispatchEvent(new MouseEvent('mouseleave', { bubbles: false }));
        state.last = null;
      }
      hideTip();
    }

    function nativeTip(target, e) {
      if (state.last && state.last !== target) state.last.dispatchEvent(new MouseEvent('mouseleave', { bubbles: false }));
      state.last = target;
      target.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: e.clientX, clientY: e.clientY }));
    }

    function onMove(e) {
      var p = pt(e);
      if (!p) return;
      var colIndex = -1;
      var best = Infinity;
      var i, d;

      if (model.mode === 'line') {
        for (i = 0; i < model.cols.length; i++) {
          d = Math.abs(model.cols[i].x - p.x);
          if (d < best) { best = d; colIndex = i; }
        }
      } else if (model.mode === 'bars') {
        for (i = 0; i < model.items.length; i++) {
          var r = model.items[i].el.getBoundingClientRect();
          var dx = Math.max(r.left - e.clientX, 0, e.clientX - r.right);
          var dy = Math.max(r.top - e.clientY, 0, e.clientY - r.bottom);
          d = Math.sqrt(dx * dx + dy * dy);
          if (d < best) { best = d; colIndex = i; }
        }
        if (best > 46) { clearActive(); return; }
      } else {
        for (i = 0; i < model.items.length; i++) {
          var cr = model.items[i].el.getBoundingClientRect();
          var cdx = (cr.left + cr.right) / 2 - e.clientX, cdy = (cr.top + cr.bottom) / 2 - e.clientY;
          d = Math.sqrt(cdx * cdx + cdy * cdy);
          if (d < best) { best = d; colIndex = i; }
        }
        if (best > 60) { clearActive(); return; }
      }
      if (colIndex < 0) return;

      svg.classList.add('lm-scrubbing');
      var changed = colIndex !== state.col;

      if (model.mode === 'line') {
        var col = model.cols[colIndex];
        state.targetX = col.x; // svg coordinates (the crosshair lives outside the translated group)
        if (cross) { cross.style.opacity = '1'; if (!state.raf) state.raf = requestAnimationFrame(glide); }
        if (changed) {
          svg.querySelectorAll('.lm-active').forEach(function (n) { n.classList.remove('lm-active'); });
          col.els.forEach(function (c) { c.classList.add('lm-active'); });
        }
        if (model.rich) {
          var rows = col.els.map(function (c) {
            return {
              label: c.getAttribute('data-series') || '', value: Number(c.getAttribute('data-val')),
              color: c.getAttribute('fill') || '#14968c', unit: c.getAttribute('data-unit') || ''
            };
          });
          var title = col.els[0].getAttribute('data-x') || '';
          var note = col.els[0].getAttribute('data-note') || '';
          if (changed || !state.prev) state.prev = showRich(e, title, note, rows, state.prev);
          else placeTip(tip, e);
        } else {
          var near = col.els[0], bd = Infinity;
          col.els.forEach(function (c) {
            var rr = c.getBoundingClientRect();
            var dd = Math.abs((rr.top + rr.bottom) / 2 - e.clientY);
            if (dd < bd) { bd = dd; near = c; }
          });
          nativeTip(near, e);
        }
      } else {
        var item = model.items[colIndex];
        if (changed) {
          svg.querySelectorAll('.lm-active').forEach(function (n) { n.classList.remove('lm-active'); });
          item.el.classList.add('lm-active');
        }
        if (model.rich && item.el.hasAttribute('data-val')) {
          var row = [{
            label: item.el.getAttribute('data-series') || 'Total', value: Number(item.el.getAttribute('data-val')),
            color: item.el.getAttribute('fill') || '#14968c', unit: item.el.getAttribute('data-unit') || ''
          }];
          if (changed) state.prev = showRich(e, item.el.getAttribute('data-x') || '', item.el.getAttribute('data-note') || '', row, null);
          else placeTip(tip, e);
        } else {
          nativeTip(item.el, e);
        }
      }
      state.col = colIndex;
    }

    svg.addEventListener('pointermove', onMove);
    svg.addEventListener('pointerdown', onMove);
    svg.addEventListener('pointerleave', clearActive);
    svg.addEventListener('pointercancel', clearActive);
  }

  /* ---------- chart discovery ---------- */
  function enhanceChart(svg) {
    if (svg.__lm) return;
    svg.__lm = true;
    var g = null;
    for (var k = 0; k < svg.children.length; k++) {
      if (svg.children[k].tagName.toLowerCase() === 'g') { g = svg.children[k]; break; }
    }
    if (!g) return;
    var vb = svg.viewBox && svg.viewBox.baseVal;
    var W = (vb && vb.width) || 600, H = (vb && vb.height) || 250;
    var off = mat(g);
    var kids = Array.prototype.slice.call(g.children);
    var circles = kids.filter(function (n) { return n.tagName.toLowerCase() === 'circle'; });
    var lines = kids.filter(function (n) { return n.tagName.toLowerCase() === 'path'; });
    var rects = kids.filter(function (n) { return n.tagName.toLowerCase() === 'rect'; });
    var motion = !reduced();

    // bottom of the plot (for the crosshair): the x-axis group sits at translate(0, innerH)
    var innerH = H - off.y - 30;
    g.querySelectorAll('g.d3-axis').forEach(function (a) {
      var t = (a.getAttribute('transform') || '').match(/translate\(\s*[-\d.]+[ ,]+([-\d.]+)/);
      if (t && Number(t[1]) > 20) innerH = Number(t[1]);
    });

    if (motion) animateAxisNumbers(g);

    var ownAnimation = lines.some(function (p) { return p.hasAttribute('stroke-dashoffset'); }) ||
      circles.some(function (c) { return c.getAttribute('r') === '0'; });

    var model = null;
    var liveDone = function () {
      // gentle "live" ring on the newest point of every series
      var maxX = -Infinity;
      circles.forEach(function (c) { maxX = Math.max(maxX, Number(c.getAttribute('cx')) || 0); });
      circles.forEach(function (c) {
        if (Math.abs((Number(c.getAttribute('cx')) || 0) - maxX) > 0.5) return;
        var ring = document.createElementNS(NS, 'circle');
        ring.setAttribute('class', 'lm-pulse');
        ring.setAttribute('cx', c.getAttribute('cx'));
        ring.setAttribute('cy', c.getAttribute('cy'));
        ring.setAttribute('r', '5');
        ring.setAttribute('stroke', c.getAttribute('fill') || '#14968c');
        g.appendChild(ring);
      });
    };

    if (lines.length && circles.length) {
      var colsMap = {};
      circles.forEach(function (c) {
        var key = (Number(c.getAttribute('cx')) || 0).toFixed(1);
        (colsMap[key] = colsMap[key] || { x: (Number(key)) + off.x, els: [] }).els.push(c);
      });
      var cols = Object.keys(colsMap).map(function (kx) { return colsMap[kx]; }).sort(function (a, b) { return a.x - b.x; });
      var rich = circles.every(function (c) { return c.hasAttribute('data-val'); });
      model = { mode: 'line', cols: cols, rich: rich, tx: off.x, top: off.y - 4, bottom: off.y + innerH };
      if (rich) svg.classList.add('lm-rich');
      if (motion && !ownAnimation) revealLines(svg, g, lines, circles, W, off.x, off.y, H, liveDone);
      else if (motion) setTimeout(liveDone, 1800);
    } else if (rects.length) {
      var bars = rects.filter(function (r) { return !r.closest('.d3-axis, .d3-grid') && r.getAttribute('fill') !== 'none'; });
      var richBars = bars.length && bars.every(function (r) { return r.hasAttribute('data-val'); });
      model = { mode: 'bars', items: bars.map(function (r) { return { el: r }; }), rich: !!richBars };
      if (motion) animateBarLabels(g);
    } else if (circles.length) {
      model = { mode: 'points', items: circles.map(function (c) { return { el: c }; }), rich: false };
    }

    if (model && (model.cols || model.items) && (model.cols ? model.cols.length : model.items.length)) {
      attachScrub(svg, model);
    }
  }

  function scanCharts(root) {
    if (!root || root.nodeType !== 1) return;
    if (root.tagName && root.tagName.toLowerCase() === 'svg' && root.closest && root.closest('.d3-chart-wrap')) enhanceChart(root);
    if (root.querySelectorAll) {
      var svgs = root.querySelectorAll('.d3-chart-wrap svg');
      for (var i = 0; i < svgs.length; i++) enhanceChart(svgs[i]);
    }
  }

  /* ---------- observers ---------- */
  var queue = new Set();
  var scheduled = false;
  function flush() {
    scheduled = false;
    var list = Array.from(queue);
    queue.clear();
    list.forEach(function (n) {
      if (!n.isConnected) return;
      scanCharts(n);
      scan(n);
    });
  }
  function onMutations(records) {
    for (var i = 0; i < records.length; i++) {
      var r = records[i];
      for (var j = 0; j < r.addedNodes.length; j++) {
        var n = r.addedNodes[j];
        if (n.nodeType === 3) n = n.parentElement;
        if (n && n.nodeType === 1) queue.add(n);
      }
    }
    if (queue.size && !scheduled) { scheduled = true; requestAnimationFrame(flush); }
  }

  function boot() {
    if (!window.MutationObserver) return;
    var mo = new MutationObserver(onMutations);
    ['workspace', 'action-modal'].forEach(function (id) {
      var node = document.getElementById(id);
      if (node) mo.observe(node, { childList: true, subtree: true });
    });
    var ws = document.getElementById('workspace');
    if (ws) { scanCharts(ws); scan(ws); }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
