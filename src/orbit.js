// Two showpieces: covers streaming out from behind the headline, and a ring of videos you can spin
(() => {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches, TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const watch = (el, fn) => new IntersectionObserver(([e]) => fn(e.isIntersecting)).observe(el);

  /* ---------- Burst ---------- */
  const c = document.querySelector("#burst");
  if (c) {
    const g = c.getContext("2d"), hero = c.parentElement, core = hero.querySelector(".core"), sprites = [];
    let W = 0, H = 0, k = 1, box = { x: 0, y: 0 }, mx = 0, my = 0, tx = 0, ty = 0, on = false, born = 0, last = 0, time = 0;
    // Each cover is cut once to a G2 shape, then reused as a sprite
    const cut = (img, r) => {
      const h = Math.round(Math.sqrt(90000 / r)), w = Math.round(h * r), s = Object.assign(document.createElement("canvas"), { width: w, height: h }), x = s.getContext("2d"), q = Math.min(w, h) * 0.34;
      x.beginPath();
      [[w - q, q, 1, -1, 0], [w - q, h - q, 1, 1, 1], [q, h - q, -1, 1, 0], [q, q, -1, -1, 1]].forEach(([cx, cy, sx, sy, f]) => { for (let i = 0; i <= 12; i++) { const t = ((f ? i : 12 - i) / 12) * Math.PI / 2; x.lineTo(cx + sx * q * Math.sqrt(Math.cos(t)), cy + sy * q * Math.sqrt(Math.sin(t))); } });
      x.closePath(); x.clip();
      const z = Math.max(w / img.naturalWidth, h / img.naturalHeight); x.drawImage(img, (w - img.naturalWidth * z) / 2, (h - img.naturalHeight * z) / 2, img.naturalWidth * z, img.naturalHeight * z);
      return s;
    };
    JSON.parse(c.dataset.covers).forEach(([src, r], i) => { const m = new Image(); m.referrerPolicy = "no-referrer"; m.onload = () => { if (m.naturalWidth > 120) { sprites[i] = cut(m, r); if (still) draw(); } }; m.src = src; });

    const COUNT = 15, LIFE = 34, GOLD = 2.39996;
    const size = () => {
      const d = Math.min(devicePixelRatio || 1, 2); W = c.clientWidth; H = c.clientHeight; c.width = W * d; c.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
      const a = core.getBoundingClientRect(), b = hero.getBoundingClientRect(); box = { x: a.width / 2, y: a.height / 2, cy: a.top - b.top + a.height / 2 }; k = Math.min(W * 0.3, H * 0.27, 300);
    };
    const draw = () => {
      const have = sprites.filter(Boolean), slim = W < 700, out = clamp(scrollY / H), open = still ? 1 : smooth(clamp(born / 4.5)), all = [];
      g.clearRect(0, 0, W, H);
      if (!have.length) return;
      const cy = box.cy + (H / 2 - box.cy) * 0.5;
      for (let i = 0; i < COUNT; i++) {
        // One cover at a time leaves the centre, each in its own direction, and drifts off the screen
        const life = time / LIFE + i / COUNT, u = life % 1, turn = Math.floor(life), n = turn * COUNT - i + COUNT * 9, r = 1.42 * u ** 1.55 * open * (1 + out * 0.8);
        let ang = n * GOLD; if (slim) ang += Math.sin(2 * ang) * 0.42; // phones are tall, so covers lean up and down
        all.push({ u, r, ang, n, s: have[n % have.length] });
      }
      all.sort((p, q) => p.r - q.r);
      for (const { u, r, ang, n, s } of all) {
        const x = W / 2 + Math.cos(ang) * r * W * 0.5 + mx * -22 * r, y = cy + Math.sin(ang) * r * H * 0.52 + my * -16 * r;
        const z = (0.08 + 0.8 * Math.min(1, r) ** 1.7) * k / 300, w = s.width * z, h = s.height * z;
        // Nothing sits behind the words
        const clear = clamp((Math.max(Math.abs(x - W / 2) / (box.x + w * 0.5), Math.abs(y - box.cy) / (box.y + h * 0.5)) - 0.94) / 0.14);
        const alpha = clear * clamp((1 - u) / 0.12) * clamp(open * 2) * (1 - out * 0.8);
        if (alpha < 0.012) continue;
        g.save(); g.globalAlpha = alpha; g.translate(x, y); g.rotate((n % 2 ? -1 : 1) * 0.1); g.drawImage(s, -w / 2, -h / 2, w, h); g.restore();
      }
    };
    const loop = (t) => {
      if (!on) return;
      const dt = Math.min(0.05, (t - last) / 1000); last = t; born += dt; time += dt * (1 + 3 * Math.exp(-born / 1.6)); // a little faster at the start, then a slow drift
      mx += (tx - mx) * 0.04; my += (ty - my) * 0.04; draw(); requestAnimationFrame(loop);
    };
    time = LIFE * 3; size(); addEventListener("resize", () => { size(); draw(); }); document.fonts?.ready.then(() => { size(); if (still) draw(); });
    if (!still) {
      addEventListener("pointermove", (e) => { tx = (e.clientX / innerWidth - 0.5) * 2; ty = (e.clientY / innerHeight - 0.5) * 2; }, { passive: true });
      watch(hero, (v) => { const was = on; on = v; if (on && !was) { last = performance.now(); requestAnimationFrame(loop); } });
    }
  }

  /* ---------- Ring ---------- */
  const orbit = document.querySelector(".orbit");
  if (!orbit || still) return;
  const ring = orbit.querySelector(".ring"), items = [...ring.children], now = document.querySelector(".now"), [prev, next] = document.querySelectorAll(".spin button");
  items.forEach((el) => { const back = el.querySelector(".cover").cloneNode(true); back.classList.add("back"); back.querySelector(".play")?.remove(); el.querySelector(".cover").after(back); el.draggable = false; });
  orbit.classList.add("on");
  let at = [], R = 0, pos = 0.25, vel = 0, goal = null, rest = 0, hold = false, live = false, was = 0, front = -1, moved = 0, sx = 0, over = false;
  const wrap = (a) => a - TAU * Math.round(a / TAU);
  const layout = () => {
    const h = items[0].offsetHeight, gap = h * 0.045, w = items.map((e) => e.offsetWidth + gap);
    let lo = h * 0.2, hi = h * 9; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; w.reduce((s, x) => s + 2 * Math.atan(x / 2 / m), 0) > TAU ? (lo = m) : (hi = m); }
    R = lo; let a = 0; at = w.map((x) => { const half = Math.atan(x / 2 / R), mid = a + half; a += half * 2; return mid; });
    items.forEach((e, i) => (e.style.transform = `translate(-50%,-50%) rotateY(${at[i]}rad) translateZ(${R}px)`));
  };
  const frame = () => {
    ring.style.transform = `translateZ(${-R}px) rotateX(-8deg) rotateY(${pos}rad)`;
    let best = 0, near = 9;
    items.forEach((e, i) => { const d = Math.abs(wrap(at[i] + pos)); if (d < near) { near = d; best = i; } e.style.setProperty("--d", (0.66 * smooth(clamp((d - 0.25) / 2.3))).toFixed(3)); });
    if (best !== front) {
      front = best; const el = items[best]; now.classList.add("swap");
      setTimeout(() => { now.querySelector("img").src = el.querySelector(".ico").src; now.querySelector("b").textContent = el.dataset.title; now.classList.remove("swap"); }, now.querySelector("b").textContent ? 260 : 0);
    }
  };
  const turnTo = (i) => { goal = pos + wrap(-at[i] - pos); rest = 5000; };
  const loop = (t) => {
    if (!live) return;
    const dt = Math.min(50, t - was); was = t; rest = Math.max(0, rest - dt);
    if (goal !== null) { pos += (goal - pos) * (1 - Math.exp(-dt / 520)); vel = 0; if (Math.abs(goal - pos) < 0.001 && !rest) goal = null; }
    else if (!hold) { const cruise = over ? 0 : -0.00011; vel += (cruise - vel) * (1 - Math.exp(-dt / 900)); pos += vel * dt; }
    frame(); requestAnimationFrame(loop);
  };
  layout(); frame(); addEventListener("resize", () => { layout(); frame(); });
  prev.addEventListener("click", () => turnTo((front + items.length - 1) % items.length)); next.addEventListener("click", () => turnTo((front + 1) % items.length));
  items.forEach((e, i) => e.addEventListener("focus", () => { if (e.matches(":focus-visible")) turnTo(i); }));
  let lt = 0;
  orbit.addEventListener("pointerdown", (e) => { if (e.button) return; hold = true; goal = null; moved = 0; vel = 0; sx = e.clientX; lt = e.timeStamp; });
  addEventListener("pointermove", (e) => { if (!hold) return; const d = e.clientX - sx, step = d / (R * 0.95); sx = e.clientX; moved += Math.abs(d); pos += step; vel = vel * 0.6 + (step / Math.max(8, e.timeStamp - lt)) * 0.4; lt = e.timeStamp; if (moved > 6) orbit.classList.add("grab"); }, { passive: true });
  ["pointerup", "pointercancel"].forEach((n) => addEventListener(n, () => { hold = false; orbit.classList.remove("grab"); }));
  orbit.addEventListener("click", (e) => { if (moved > 6) { e.preventDefault(); e.stopPropagation(); } }, true);
  orbit.addEventListener("pointerenter", (e) => (over = e.pointerType === "mouse")); orbit.addEventListener("pointerleave", () => (over = false));
  watch(orbit, (v) => { const b = live; live = v; if (live && !b) { was = performance.now(); requestAnimationFrame(loop); } });
})();
