/* Realistic snow: unlimited pahar, kinaron se girna, snowballs */
(function () {
  var C = 4, SLOPE = 3.6, GRAV = 900;   // column width, max farq (dhalwan), gravity
  var cv = document.createElement('canvas'), g = cv.getContext('2d'), bar = document.createElement('div');
  var W, H, sky = [], bits = [], balls = [], boxes = [], piles = new WeakMap(), ground, surf = [];
  var m = null, last = 0, scan = 0, sy = 0, wind = 0;
  var on = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  cv.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:2147483000';
  bar.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:2147483001;display:flex;gap:8px';
  function button(text, fn) {
    var b = document.createElement('button'); b.textContent = text;
    b.style.cssText = 'padding:8px 14px;border-radius:999px;border:1px solid #9bbbe0;background:#eef6ff;color:#14385f;font:600 13px Inter,sans-serif;cursor:pointer';
    b.onclick = function () { fn(b); }; bar.append(b); return b;
  }
  function clear() { piles = new WeakMap(); ground = null; balls = []; bits = []; g.clearRect(0, 0, W, H); }
  button('Saaf karo', clear);
  button(on ? '❄ Snow off' : '❄ Snow on', function (b) { on = !on; b.textContent = on ? '❄ Snow off' : '❄ Snow on'; if (!on) clear(); });

  function flake(y) {
    var z = Math.random();   // door wali choti aur ahista
    return { x: Math.random() * W, y: y, r: .8 + z * 2.6, v: 25 + z * 55, p: Math.random() * 6.28, a: .5 + z * .5 };
  }
  function resize() {
    var d = window.devicePixelRatio || 1;
    W = document.documentElement.clientWidth; H = innerHeight;
    cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
    sky = []; ground = null;
    for (var i = 0, n = Math.min(400, W / 4); i < n; i++) sky.push(flake(Math.random() * H));
  }
  function findBoxes() {
    boxes = [].filter.call(document.body.querySelectorAll('div,article,details,figure'), function (el) {
      if (el.offsetWidth < 120 || el.offsetHeight < 50) return false;
      var s = getComputedStyle(el);
      return parseFloat(s.borderTopLeftRadius) >= 14 && (s.backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(s.borderTopWidth) > 0);
    });
  }
  function pile(w) { return new Float32Array(Math.ceil(w / C)); }
  function surfaces() {
    if (!ground) ground = pile(W);
    surf = [];
    boxes.forEach(function (el) {
      var b = el.getBoundingClientRect();
      if (!b.width || b.bottom < 0 || b.top > H) return;
      var h = piles.get(el);
      if (!h || h.length !== Math.ceil(b.width / C)) piles.set(el, h = pile(b.width));
      surf.push({ x: b.left, y: b.top, w: b.width, h: h });
    });
    surf.push({ x: 0, y: H, w: W, h: ground, floor: true });
  }
  function col(s, x) { var i = Math.floor((x - s.x) / C); return i >= 0 && i < s.h.length ? i : -1; }
  function add(s, i, v) {
    for (var k = -2; k <= 2; k++) if (s.h[i + k] !== undefined) s.h[i + k] += v * (3 - Math.abs(k)) / 9;
  }
  function chunk(x, y, vx, vol) { bits.push({ x: x, y: y, vx: vx, vy: 0, r: 1.5 + Math.random() * 2.5, vol: vol }); }
  // zyada dhalwan ho to snow phisalti hai, kinaray se neeche girti hai
  function slump(s) {
    var h = s.h, n = h.length, i, d;
    for (var pass = 0; pass < 2; pass++) for (var k = 0; k < n - 1; k++) {
      i = pass ? n - 2 - k : k; d = h[i] - h[i + 1];
      if (Math.abs(d) > SLOPE) { var move = (d - Math.sign(d) * SLOPE) * .4; h[i] -= move; h[i + 1] += move; }
    }
    if (s.floor) return;
    [[0, -1], [n - 1, 1]].forEach(function (e) {
      if (h[e[0]] > SLOPE * 2) {
        var v = (h[e[0]] - SLOPE * 2) * .15; h[e[0]] -= v;
        chunk(s.x + (e[1] < 0 ? 0 : s.w), s.y - h[e[0]], e[1] * 25, v);
      }
    });
  }
  // cursor snow ko khurach kar gola banata hai
  function scrape() {
    var got = 0;
    surf.forEach(function (s) {
      if (m.y > s.y + 14) return;
      for (var x = m.x - 18; x <= m.x + 18; x += C) {
        var i = col(s, x); if (i < 0 || !s.h[i]) continue;
        var keep = Math.max(0, s.y - m.y - 8);
        if (s.h[i] > keep) { var cut = (s.h[i] - keep) * .6; s.h[i] -= cut; got += cut * C; }
      }
    });
    if (!got) return;
    var near = balls.find(function (b) { return Math.hypot(b.x - m.x, b.y - m.y) < b.r + 45; });
    if (near) near.r = Math.sqrt(near.r * near.r + got / 3.14);
    else balls.push({ x: m.x + (m.vx < 0 ? -20 : 20), y: m.y - 12, vx: m.vx * .5, vy: -60, r: Math.max(4, Math.sqrt(got / 3.14)), a: 0 });
  }
  function moveBalls(dt) {
    balls.forEach(function (b) {
      var py = b.y;
      if (m) {
        var dx = b.x - m.x, dy = b.y - m.y, d = Math.hypot(dx, dy) || 1;
        if (d < b.r + 10) {   // dhakka: bara gola bhaari hota hai
          var heavy = 1 + b.r / 30;
          b.vx += (dx / d * 250 + m.vx * .8) / heavy * dt * 10;
          b.vy += Math.min(0, dy / d * 200 + m.vy * .4) / heavy * dt * 6;
        }
      }
      b.vy += GRAV * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.vx * dt / b.r;
      surf.some(function (s) {
        var i = col(s, b.x); if (i < 0) return false;
        var top = s.y - s.h[i];
        if (b.vy < 0 || b.y + b.r < top || (!s.floor && py > s.y)) return false;
        if (b.vy > 600 && b.r < 30) { b.dead = true; for (var k = 0; k < 12; k++) chunk(b.x, top - 3, (Math.random() - .5) * 260, b.r * b.r / 30); return true; }
        b.y = top - b.r; b.vy = 0;
        var l = s.h[i - 2] || 0, r = s.h[i + 2] || 0;
        b.vx += (l - r) * 25 * dt; b.vx *= 1 - .8 * dt;
        if (Math.abs(b.vx) > 20 && s.h[i] > .5) {   // lurhakte hue bara hota hai
          var take = s.h[i] * .15; s.h[i] -= take; b.r = Math.sqrt(b.r * b.r + take * C / 3.14);
        }
        return true;
      });
      if (b.x < -b.r || b.x > W + b.r) b.dead = true;
    });
    balls.forEach(function (a, i) {   // golay aapas mein takra kar jurte hain
      balls.slice(i + 1).forEach(function (b) {
        if (!a.dead && !b.dead && Math.hypot(a.x - b.x, a.y - b.y) < (a.r + b.r) * .75) { a.r = Math.hypot(a.r, b.r); b.dead = true; }
      });
    });
    balls = balls.filter(function (b) { return !b.dead; });
  }
  function dot(x, y, r) { g.beginPath(); g.arc(x, y, r, 0, 6.29); g.fill(); g.stroke(); }

  function frame(t) {
    requestAnimationFrame(frame);
    var dt = Math.min((t - last) / 1000, .033) || 0; last = t;
    var shift = scrollY - sy; sy = scrollY;
    if (!on) return;
    balls.concat(bits).forEach(function (o) { o.y -= shift; });
    if (t > scan) { findBoxes(); scan = t + 1500; }
    surfaces(); wind = Math.sin(t / 4000) * 18 + Math.sin(t / 1700) * 8;
    if (m) { scrape(); }
    moveBalls(dt); surf.forEach(slump);
    g.clearRect(0, 0, W, H);
    var dark = !!document.querySelector('[data-t=dark]');
    g.fillStyle = dark ? '#f4f8ff' : '#dcebfa'; g.strokeStyle = dark ? '#c4d8f5' : '#93b5dc'; g.lineWidth = .7;

    sky.forEach(function (f, i) {
      var py = f.y; f.p += dt * 1.5; f.y += f.v * dt; f.x += (Math.sin(f.p) * 16 + wind * f.a) * dt;
      f.x = (f.x + W) % W;
      var hit = surf.some(function (s) {
        var c = col(s, f.x); if (c < 0) return false;
        var top = s.y - s.h[c];
        if (py < top && f.y >= top && (s.floor || Math.random() < .65)) { add(s, c, f.r * f.r * 2.2); return true; }
        return false;
      });
      if (hit || f.y > H + 5) sky[i] = flake(-5); else { g.globalAlpha = f.a; dot(f.x, f.y, f.r); }
    });
    g.globalAlpha = 1;
    bits = bits.filter(function (p) {
      var py = p.y; p.vy += GRAV * .6 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      var landed = surf.some(function (s) {
        var c = col(s, p.x); if (c < 0) return false;
        var top = s.y - s.h[c];
        if (p.vy > 0 && py <= top && p.y >= top) { add(s, c, p.vol); return true; }
        return false;
      });
      if (landed || p.y > H + 5) return false;
      dot(p.x, p.y, p.r); return true;
    });
    surf.forEach(function (s) {
      var h = s.h;
      for (var i = 0; i < h.length; i++) {
        if (h[i] <= .3) continue;
        var start = i; g.beginPath(); g.moveTo(s.x + i * C, s.y + 1);
        for (; i < h.length && h[i] > .3; i++) g.lineTo(s.x + i * C + C / 2, s.y - h[i]);
        g.lineTo(s.x + Math.min(i * C, s.w), s.y + 1); g.lineTo(s.x + start * C, s.y + 1);
        g.fill(); g.stroke();
      }
    });
    balls.forEach(function (b) {
      var sh = g.createRadialGradient(b.x - b.r * .35, b.y - b.r * .4, b.r * .1, b.x, b.y, b.r);
      sh.addColorStop(0, '#fff'); sh.addColorStop(1, dark ? '#b9cdea' : '#a9c5e6');
      var f = g.fillStyle; g.fillStyle = sh; dot(b.x, b.y, b.r);
      g.fillStyle = '#9bb8dc';
      for (var k = 0; k < 4; k++) { var an = b.a + k * 1.7, d = b.r * (.3 + k * .12); g.fillRect(b.x + Math.cos(an) * d, b.y + Math.sin(an) * d, 1.6, 1.6); }
      g.fillStyle = f;
    });
    if (m) { m.vx *= .8; m.vy *= .8; }
  }
  function point(e) {
    var t = performance.now(), dt = m ? Math.max(t - m.t, 8) / 1000 : 1;
    m = { x: e.clientX, y: e.clientY, t: t, vx: m ? (e.clientX - m.x) / dt : 0, vy: m ? (e.clientY - m.y) / dt : 0 };
  }
  function start() {
    document.documentElement.append(cv, bar); sy = scrollY; resize();
    addEventListener('resize', resize);
    addEventListener('pointermove', point, { passive: true });
    addEventListener('touchmove', function (e) { point(e.touches[0]); }, { passive: true });
    addEventListener('touchend', function () { m = null; });
    document.documentElement.addEventListener('mouseleave', function () { m = null; });
    requestAnimationFrame(frame);
  }
  if (document.readyState === 'complete') start(); else addEventListener('load', start);
})();
