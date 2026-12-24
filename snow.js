/* Snowfall: flakes boxes par jamti hain, cursor/finger lagane se hat jati hain */
(function () {
  var COL = 4, MAX = 18, BRUSH = 38;           // column width, max snow height, cursor radius
  var cv = document.createElement('canvas'), g = cv.getContext('2d');
  var btn = document.createElement('button');
  var W, H, flakes = [], boxes = [], piles = new WeakMap(), mouse = null, last = 0, scan = 0;
  var on = !matchMedia('(prefers-reduced-motion: reduce)').matches;

  cv.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:2147483000';
  btn.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:2147483001;padding:8px 14px;border-radius:999px;border:1px solid #9bbbe0;background:#eef6ff;color:#14385f;font:600 13px Inter,sans-serif;cursor:pointer';
  function label() { btn.textContent = on ? '❄ Snow off' : '❄ Snow on'; }
  btn.onclick = function () { on = !on; label(); if (!on) { g.clearRect(0, 0, W, H); piles = new WeakMap(); } };

  function resize() {
    var d = window.devicePixelRatio || 1;
    W = document.documentElement.clientWidth; H = window.innerHeight;
    cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
    var n = Math.min(170, Math.round(W / 9));
    flakes = [];
    for (var i = 0; i < n; i++) flakes.push(make(Math.random() * H));
  }
  function make(y) {
    var r = 1.2 + Math.random() * 2.4;
    return { x: Math.random() * W, y: y, r: r, v: 18 + r * 12, p: Math.random() * 6.28 };
  }
  // Boxes = bade rounded cards
  function findBoxes() {
    boxes = [].filter.call(document.body.querySelectorAll('div,article,details,figure'), function (el) {
      if (el.offsetWidth < 120 || el.offsetHeight < 50) return false;
      var s = getComputedStyle(el);
      var visible = s.backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(s.borderTopWidth) > 0;
      return visible && parseFloat(s.borderTopLeftRadius) >= 14;
    });
  }
  function pileFor(el, width) {
    var n = Math.ceil(width / COL), p = piles.get(el);
    if (!p || p.h.length !== n) {
      p = { h: new Float32Array(n), r: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0 };
      piles.set(el, p);
    }
    return p;
  }
  // Gol kono par snow neeche jhukti hai
  function corner(p, x, width) {
    var r = Math.min(p.r, width / 2), d = Math.min(x, width - x);
    return d < r ? r - Math.sqrt(r * r - (r - d) * (r - d)) : 0;
  }
  function add(p, i) {
    [[0, 1.5], [-1, 1], [1, 1], [-2, .5], [2, .5]].forEach(function (k) {
      var j = i + k[0];
      if (j >= 0 && j < p.h.length) p.h[j] = Math.min(MAX, p.h[j] + k[1]);
    });
  }

  function frame(t) {
    requestAnimationFrame(frame);
    var dt = Math.min((t - last) / 1000, .05); last = t;
    if (!on) return;
    if (t > scan) { findBoxes(); scan = t + 1500; }
    g.clearRect(0, 0, W, H);
    var dark = !!document.querySelector('[data-t=dark]');
    g.fillStyle = dark ? '#fff' : '#d6e8fb';
    g.strokeStyle = dark ? '#cfe2ff' : '#8fb4dd';
    g.lineWidth = .8;

    var vis = [];
    boxes.forEach(function (el) {
      var b = el.getBoundingClientRect();
      if (b.width && b.top > -10 && b.top < H + 10) vis.push({ b: b, p: pileFor(el, b.width) });
    });

    flakes.forEach(function (f, i) {
      var py = f.y;
      f.p += dt; f.y += f.v * dt; f.x += Math.sin(f.p) * 14 * dt;
      for (var k = 0; k < vis.length; k++) {
        var b = vis[k].b, p = vis[k].p, x = f.x - b.left;
        if (x < 0 || x >= b.width) continue;
        var c = Math.floor(x / COL), top = b.top + corner(p, x, b.width) - p.h[c];
        // kuch flakes guzar jati hain takay andar/neeche walay boxes par bhi jamay
        if (py < top && f.y >= top && Math.random() < .6) { add(p, c); flakes[i] = make(-5); return; }
      }
      if (f.y > H + 5) flakes[i] = make(-5);
      g.beginPath(); g.arc(f.x, f.y, f.r, 0, 6.29); g.fill(); g.stroke();
    });

    vis.forEach(function (v) {
      var b = v.b, p = v.p, h = p.h, i, x, run = false;
      if (mouse) {
        for (i = 0; i < h.length; i++) {
          if (!h[i]) continue;
          x = b.left + i * COL;
          var dy = mouse.y - (b.top - h[i] / 2), dist = Math.hypot(mouse.x - x, dy);
          if (dist < BRUSH) {
            h[i] = Math.max(0, h[i] - 60 * dt * (1 - dist / BRUSH));
            if (Math.random() < .03) flakes.push({ x: x, y: b.top + 3, r: 1.5, v: 90, p: Math.random() * 6, temp: true });
          }
        }
      }
      // har bharay hue hisay ki alag narm shape
      for (i = 0; i <= h.length; i++) {
        x = Math.min(i * COL, b.width);
        var y = b.top + corner(p, x, b.width);
        if (i < h.length && h[i] > .3) {
          if (!run) { g.beginPath(); g.moveTo(b.left + x, y + 2); run = true; v.start = i; }
          g.lineTo(b.left + x, y - h[i]);
        } else if (run) {
          for (var j = i - 1; j >= v.start; j--) g.lineTo(b.left + j * COL, b.top + corner(p, j * COL, b.width) + 2);
          g.closePath(); g.fill(); g.stroke(); run = false;
        }
      }
    });
    // cursor se girne wali extra flakes ek dafa gir kar khatam
    flakes = flakes.filter(function (f) { return !f.temp || (f.age = (f.age || 0) + dt) < .7; });
  }

  function point(e) { mouse = { x: e.clientX, y: e.clientY }; }
  function start() {
    document.documentElement.append(cv, btn);
    label(); resize();
    addEventListener('resize', resize);
    addEventListener('pointermove', point, { passive: true });
    addEventListener('pointerdown', point, { passive: true });
    addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') mouse = null; });
    addEventListener('pointercancel', function () { mouse = null; });
    document.documentElement.addEventListener('mouseleave', function () { mouse = null; });
    addEventListener('touchmove', function (e) { point(e.touches[0]); }, { passive: true });
    addEventListener('touchend', function () { mouse = null; });
    requestAnimationFrame(frame);
  }
  if (document.readyState === 'complete') start(); else addEventListener('load', start);
})();
