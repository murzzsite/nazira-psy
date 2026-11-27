(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function el(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }

  /* клубок: детерминированная «закрутка» вокруг центра */
  function scribble(cx, cy, R, turns) {
    var pts = [], N = 90;
    for (var i = 0; i <= N; i++) {
      var t = i / N;
      var a = t * Math.PI * 2 * turns + 0.6;
      var r = R * (0.3 + 0.7 * Math.sin(Math.PI * t)) * (1 + 0.28 * Math.sin(t * 19));
      pts.push((i ? 'L' : 'M') + (cx + Math.cos(a) * r * 1.25).toFixed(1) + ',' + (cy + Math.sin(a) * r * 0.9).toFixed(1));
    }
    return pts.join('');
  }

  /* ---------- нить в hero ---------- */
  var heroBox = document.getElementById('heroThread');
  var heroSvg = document.getElementById('heroSvg');
  var heroTimers = [];
  function drawHero(first) {
    if (!heroBox || !heroSvg) return;
    heroTimers.forEach(clearTimeout); heroTimers = [];
    var w = heroBox.clientWidth, h = heroBox.clientHeight, pad = 24, cy = h / 2;
    heroSvg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    heroSvg.innerHTML = '';
    var x0 = pad, x1 = w - pad, mx = w / 2;
    var calmD = 'M' + x0 + ',' + (cy + 24) +
      ' C' + (x0 + (mx - x0) * 0.55) + ',' + (cy + 24) + ' ' + (x0 + (mx - x0) * 0.55) + ',' + (cy - 30) + ' ' + mx + ',' + (cy - 30) +
      ' S' + (mx + (x1 - mx) * 0.45) + ',' + (cy + 24) + ' ' + x1 + ',' + (cy + 24);
    var tense = el('g', { 'class': 'ht-grp' }, heroSvg);
    var line = el('path', { 'class': 'ht-tense', d: 'M' + x0 + ',' + (cy + 24) + ' L' + x1 + ',' + (cy + 24) }, tense);
    var sc = el('path', { 'class': 'ht-tense', d: scribble(mx, cy + 24, Math.min(46, w * 0.09), 3.4) }, tense);
    var calm = el('g', { 'class': 'ht-grp' }, heroSvg);
    var cpath = el('path', { 'class': 'ht-calm', d: calmD }, calm);
    [x0, x1].forEach(function (x) {
      el('circle', { 'class': 'ht-ring', cx: x, cy: cy + 24, r: 10 }, heroSvg);
    });
    el('circle', { cx: x0, cy: cy + 24, r: 3.4, fill: '#26584F' }, heroSvg);
    el('circle', { cx: x1, cy: cy + 24, r: 3.4, fill: '#26584F' }, heroSvg);

    if (reduce || !first) { tense.setAttribute('class', 'ht-grp off'); return; }
    function prep(p) {
      var L = p.getTotalLength();
      p.style.strokeDasharray = L; p.style.strokeDashoffset = L; p.style.transition = 'none';
      return L;
    }
    function run(p, ms, delay) {
      heroTimers.push(setTimeout(function () {
        p.style.transition = 'stroke-dashoffset ' + ms + 'ms cubic-bezier(.22,1,.36,1)';
        p.style.strokeDashoffset = 0;
      }, delay));
    }
    prep(line); prep(sc); prep(cpath);
    calm.setAttribute('class', 'ht-grp off');
    run(line, 900, 300);
    run(sc, 1100, 700);
    heroTimers.push(setTimeout(function () { tense.setAttribute('class', 'ht-grp off'); calm.setAttribute('class', 'ht-grp'); }, 2300));
    run(cpath, 1700, 2300);
  }

  /* ---------- карта напряжения ---------- */
  var ol = document.getElementById('knots');
  if (!ol) { drawHero(true); return; }
  var lis = Array.prototype.slice.call(ol.children);
  var btns = lis.map(function (li) { return li.querySelector('.knot'); });
  var dots = lis.map(function (li) { return li.querySelector('.dot'); });
  var panel = document.getElementById('panel');
  var stage = document.getElementById('stage');
  var hint = document.getElementById('panelHint');
  var body = document.getElementById('panelBody');
  var pTitle = document.getElementById('panelTitle');
  var pLook = document.getElementById('panelLook');
  var pStep = document.getElementById('panelStep');
  var pStepText = document.getElementById('panelStepText');
  var untie = document.getElementById('untie');
  var count = document.getElementById('panelCount');
  var mq = matchMedia('(max-width:819px)');

  var N = lis.length;
  var state = lis.map(function () { return 'idle'; });
  var active = -1;

  var svg = el('svg', { 'class': 'thread', 'aria-hidden': 'true', focusable: 'false' });
  ol.insertBefore(svg, ol.firstChild);
  var segs = [];
  for (var i = 0; i <= N; i++) segs.push({ p: el('path', { 'class': 'th-seg' }, svg), s: 1, to: 1 });
  var tangle = el('path', { 'class': 'th-tangle' }, svg);
  var rings = [el('circle', { 'class': 'th-ring', r: 10 }, svg), el('circle', { 'class': 'th-ring', r: 10 }, svg)];
  var pts = [];
  var vertical = false;
  var raf = 0;

  function segPath(a, b, s, k) {
    if (vertical) {
      var dy = b.y - a.y, sw = (k % 2 ? 1 : -1) * 26 * s;
      return 'M' + a.x + ',' + a.y + ' C' + (a.x + sw) + ',' + (a.y + dy * 0.5) + ' ' + (b.x - sw) + ',' + (b.y - dy * 0.5) + ' ' + b.x + ',' + b.y;
    }
    var dx = b.x - a.x, sag = 22 * s;
    return 'M' + a.x + ',' + a.y + ' C' + (a.x + dx * 0.5) + ',' + (a.y + sag) + ' ' + (b.x - dx * 0.5) + ',' + (b.y + sag) + ' ' + b.x + ',' + b.y;
  }
  function render() {
    if (pts.length < N + 2) return;
    for (var k = 0; k <= N; k++) segs[k].p.setAttribute('d', segPath(pts[k], pts[k + 1], segs[k].s, k));
  }
  function measure() {
    vertical = mq.matches;
    var o = ol.getBoundingClientRect(), w = Math.round(o.width), h = Math.round(o.height);
    svg.setAttribute('width', w); svg.setAttribute('height', h);
    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    var c = dots.map(function (d) {
      var r = d.getBoundingClientRect();
      return { x: r.left - o.left + r.width / 2, y: r.top - o.top + r.height / 2 };
    });
    var a, b;
    if (vertical) { a = { x: c[0].x, y: 12 }; b = { x: c[N - 1].x, y: h - 12 }; }
    else { a = { x: 8, y: c[0].y + 20 }; b = { x: w - 8, y: c[N - 1].y - 20 }; }
    pts = [a].concat(c, [b]);
    rings[0].setAttribute('cx', a.x); rings[0].setAttribute('cy', a.y);
    rings[1].setAttribute('cx', b.x); rings[1].setAttribute('cy', b.y);
    render();
    if (active >= 0 && state[active] === 'tense') placeTangle(false);
  }
  function placeTangle(animate) {
    var p = pts[active + 1];
    tangle.setAttribute('d', scribble(p.x, p.y, vertical ? 22 : 40, 3.1));
    var L = tangle.getTotalLength();
    tangle.style.strokeDasharray = L;
    if (animate) {
      tangle.style.transition = 'none'; tangle.style.strokeDashoffset = L;
      void tangle.getBoundingClientRect();
      tangle.style.transition = '';
    }
    tangle.style.strokeDashoffset = 0;
  }
  function hideTangle() {
    tangle.style.strokeDashoffset = parseFloat(tangle.style.strokeDasharray) || 400;
  }
  function loop() {
    var busy = false;
    segs.forEach(function (g) {
      var d = g.to - g.s;
      if (Math.abs(d) > 0.004) { g.s += d * 0.14; busy = true; } else g.s = g.to;
    });
    render();
    raf = busy ? requestAnimationFrame(loop) : 0;
  }
  function targets() {
    segs.forEach(function (g, k) {
      var left = k - 1, right = k;
      var tense = (left >= 0 && state[left] === 'tense') || (right < N && state[right] === 'tense');
      g.to = tense ? 0 : 1;
      var cls = 'th-seg';
      if (tense) cls += ' tense';
      else if ((left >= 0 && state[left] === 'eased') || (right < N && state[right] === 'eased')) cls += ' eased';
      g.p.setAttribute('class', cls);
    });
    if (reduce) { segs.forEach(function (g) { g.s = g.to; }); render(); }
    else if (!raf) raf = requestAnimationFrame(loop);
  }

  function place() {
    if (active < 0) { stage.appendChild(panel); return; }
    if (mq.matches) lis[active].appendChild(panel); else stage.appendChild(panel);
  }
  function updateCount() {
    var n = state.filter(function (s) { return s === 'eased'; }).length;
    if (!n) count.textContent = '';
    else if (n === N) count.textContent = 'Все семь узлов распутаны. Если в жизни они завязаны крепче, давайте разбираться вместе.';
    else count.textContent = 'Распутано узлов: ' + n + ' из ' + N;
  }
  function paint() {
    btns.forEach(function (b, i) {
      b.setAttribute('aria-pressed', i === active ? 'true' : 'false');
      b.classList.toggle('eased', state[i] === 'eased');
    });
  }
  function select(i) {
    if (active === i) return;
    if (active >= 0 && state[active] === 'tense') state[active] = 'idle';
    active = i;
    if (state[i] !== 'eased') state[i] = 'tense';
    var data = lis[i];
    pTitle.textContent = btns[i].querySelector('.knot-label').textContent;
    pLook.textContent = data.querySelector('.trap-look').textContent;
    pStepText.textContent = data.querySelector('.trap-step').textContent;
    var eased = state[i] === 'eased';
    pStep.hidden = !eased;
    untie.disabled = eased;
    untie.textContent = eased ? 'Узел распутан' : 'Распутать узел';
    hint.hidden = true; body.hidden = false;
    place();
    paint(); targets();
    measure();
    if (eased) hideTangle(); else placeTangle(true);
    if (!eased && !reduce) { /* клубок прорисуется */ }
  }
  function ease() {
    if (active < 0 || state[active] !== 'tense') return;
    state[active] = 'eased';
    hideTangle();
    pStep.hidden = false;
    untie.disabled = true; untie.textContent = 'Узел распутан';
    paint(); targets(); updateCount();
  }

  btns.forEach(function (b, i) { b.addEventListener('click', function () { select(i); }); });
  untie.addEventListener('click', ease);

  function relayout() { place(); measure(); }
  if (mq.addEventListener) mq.addEventListener('change', relayout); else mq.addListener(relayout);
  if ('ResizeObserver' in window) new ResizeObserver(function () { measure(); }).observe(ol);
  var lastW = window.innerWidth;
  window.addEventListener('resize', function () { if (window.innerWidth !== lastW) { lastW = window.innerWidth; drawHero(false); } });
  window.addEventListener('load', function () { measure(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);

  targets(); measure();
  drawHero(true);
})();
