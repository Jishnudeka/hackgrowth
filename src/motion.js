// Runs after app.js: G2 corners where CSS lacks them, scroll-led motion, Shorts rail
(() => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const all = (s, r = document) => [...r.querySelectorAll(s)];

  // Superellipse outline: |x|^n + |y|^n = r^n has zero curvature where it meets the edge (n > 2)
  const outline = (w, h, r, n, d = 0) => {
    r = Math.min(r, w / 2, h / 2) - d;
    const pts = [], N = 14, c = (t) => r * Math.cos(t) ** (2 / n), s = (t) => r * Math.sin(t) ** (2 / n);
    [[w - d - r, d + r, 1, -1, 0], [w - d - r, h - d - r, 1, 1, 1], [d + r, h - d - r, -1, 1, 0], [d + r, d + r, -1, -1, 1]].forEach(([x, y, sx, sy, flip]) => {
      for (let i = 0; i <= N; i++) {
        const t = ((flip ? i : N - i) / N) * Math.PI / 2;
        pts.push(`${(x + sx * c(t)).toFixed(2)} ${(y + sy * s(t)).toFixed(2)}`);
      }
    });
    return "M" + pts.join("L") + "Z";
  };
  if (!CSS.supports("corner-shape", "squircle") && "ResizeObserver" in window) {
    document.documentElement.classList.add("fix");
    const ro = new ResizeObserver((es) => es.forEach(({ target: el }) => {
      const w = el.offsetWidth, h = el.offsetHeight;
      if (!w || !h) return;
      el.style.borderRadius = "";
      const n = el.classList.contains("btn") ? 2.64 : 4, r = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, p = outline(w, h, r, n);
      el.style.borderRadius = "0"; // the plain radius would cut inside the curve
      el.style.clipPath = `path("${p}")`;
      el.style.setProperty("--ring", `path(evenodd,"${p}${outline(w, h, r, n, 1)}")`);
    }));
    all(".sq,.btn").forEach((e) => ro.observe(e));
  }

  // Missing YouTube covers arrive as a 120px grey image, not an error
  all(".cover img").forEach((i) => {
    const check = () => { if (i.naturalWidth === 120) i.src = i.src.replace(/[^/]+\.jpg$/, "hqdefault.jpg"); };
    i.complete ? check() : i.addEventListener("load", check);
  });

  // Main film grows into place as it scrolls in
  const film = document.querySelector(".lead-film");
  if (film && !calm) {
    let due = false;
    const run = () => {
      due = false;
      const k = Math.max(0, Math.min(1, (innerHeight - film.getBoundingClientRect().top) / (innerHeight * 0.75)));
      film.style.setProperty("--s", (0.8 + 0.2 * (1 - (1 - k) ** 2)).toFixed(4));
    };
    addEventListener("scroll", () => { if (!due) { due = true; requestAnimationFrame(run); } }, { passive: true });
    run();
  }

  // Shorts rail
  const rail = document.querySelector(".rail"), [prev, next] = all(".arrows button");
  if (rail && next) {
    const go = (d) => rail.scrollBy({ left: d * Math.max(260, rail.clientWidth * 0.7), behavior: calm ? "auto" : "smooth" });
    const ends = () => { prev.disabled = rail.scrollLeft < 8; next.disabled = rail.scrollLeft + rail.clientWidth > rail.scrollWidth - 8; };
    prev.addEventListener("click", () => go(-1)); next.addEventListener("click", () => go(1));
    rail.addEventListener("scroll", ends, { passive: true }); addEventListener("resize", ends); ends();
  }
})();
