const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const hover = matchMedia("(hover: hover)").matches;
const seen = (els, fn, o) => { const io = new IntersectionObserver((es) => es.forEach((e) => fn(e, io)), o); els.forEach((e) => io.observe(e)); };

// Fan: one frame opens into five, then follows the pointer a little
const fan = $(".fan");
if (fan) setTimeout(() => fan.classList.remove("shut"), still ? 0 : 1900);
if (fan && hover && !still) $(".hero").addEventListener("pointermove", (e) => fan.style.setProperty("--p", (e.clientX / innerWidth - 0.5).toFixed(3)));

// Rotating platform name
const words = $$(".rotate span");
if (!still && words.length) { let i = 0; setInterval(() => { words[i].className = "out"; i = (i + 1) % words.length; words[i].className = "on"; }, 3000); }

// Sections fade up once, numbers count up once
seen($$(".fade"), (e, io) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }, { rootMargin: "0px 0px -8% 0px" });
if (!still) seen($$("[data-n]"), (e, io) => {
  if (!e.isIntersecting) return;
  io.unobserve(e.target);
  const el = e.target, end = +el.dataset.n, suf = el.dataset.s, t0 = performance.now();
  const step = (t) => { const k = Math.min(1, (t - t0) / 2400); el.textContent = Math.round(end * (1 - (1 - k) ** 4)) + suf; if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}, { threshold: 0.6 });

// Scroll: nav background, steps line fills
const nav = $("nav"), line = $(".steps");
const onScroll = () => {
  nav.classList.toggle("solid", scrollY > 40);
  if (still || !line) return;
  const l = line.getBoundingClientRect();
  line.style.setProperty("--k", Math.max(0, Math.min(1, (innerHeight * 0.8 - l.top) / (l.height * 0.9 + innerHeight * 0.15))));
};
addEventListener("scroll", onScroll, { passive: true }); onScroll();

// Light follows the pointer on cards
if (hover) $$(".glow").forEach((c) => c.addEventListener("pointermove", (e) => {
  const r = c.getBoundingClientRect();
  c.style.setProperty("--gx", e.clientX - r.left + "px"); c.style.setProperty("--gy", e.clientY - r.top + "px");
}));

// Videos: muted preview on hover, full player on click
const embed = (id, o) => { const f = document.createElement("iframe"); f.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture"; f.allowFullscreen = true; f.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0${o}`; return f; };
const box = $("#player"), stage = $("#stage");
$$("[data-yt],[data-video]").forEach((card) => {
  const { yt, video } = card.dataset;
  if (hover && !still) {
    let t, pv;
    card.addEventListener("pointerenter", () => { t = setTimeout(() => {
      pv = video ? Object.assign(document.createElement("video"), { src: video, muted: true, loop: true, playsInline: true, autoplay: true }) : embed(yt, `&mute=1&controls=0&loop=1&playlist=${yt}`);
      pv.tabIndex = -1; pv.title = "Muted preview";
      $(".cover", card).append(pv);
    }, 300); });
    card.addEventListener("pointerleave", () => { clearTimeout(t); pv?.remove(); pv = null; });
  }
  if (yt) card.addEventListener("click", (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || !box.showModal) return;
    e.preventDefault();
    const f = embed(yt, ""); f.title = card.dataset.title;
    stage.replaceChildren(f);
    stage.style.setProperty("--r", card.style.getPropertyValue("--r"));
    $("#yt-link").href = card.href;
    const from = $(".cover", card).getBoundingClientRect();
    box.showModal();
    if (still) return;
    // The card itself lifts off the page, turns in space and becomes the player
    const to = stage.getBoundingClientRect(), x = from.x + from.width / 2 - to.x - to.width / 2, y = from.y + from.height / 2 - to.y - to.height / 2, k = from.width / to.width;
    const cover = card.querySelector("img")?.cloneNode();
    if (cover) { cover.className = "lift"; stage.append(cover); cover.animate([{ opacity: 1 }, { opacity: 1, offset: 0.65 }, { opacity: 0 }], { duration: 1500, fill: "forwards" }).onfinish = () => cover.remove(); }
    stage.animate([
      { transform: `perspective(1600px) translate3d(${x}px,${y}px,0) scale(${k})` },
      { transform: `perspective(1600px) translate3d(${x * 0.45}px,${y * 0.45 - 30}px,140px) rotateY(${x < 0 ? 34 : -34}deg) rotateX(8deg) scale(${(k + 1) / 2})`, offset: 0.42 },
      { transform: "perspective(1600px) translate3d(0,0,0)" },
    ], { duration: 1300, easing: "cubic-bezier(.3,.7,.1,1)" });
  });
});
box?.addEventListener("close", () => stage.replaceChildren());
box?.addEventListener("click", (e) => { if (e.target === box) box.close(); });

// Mobile menu closes after a tap
const menu = $(".menu");
$$(".menu a").forEach((a) => a.addEventListener("click", () => (menu.open = false)));

// Form
const form = $("#form"), note = $("#form-note");
const say = (msg, bad) => { note.textContent = msg; note.classList.toggle("bad", !!bad); };
const setCall = (on) => {
  if (!form.call) return;
  form.call.value = on ? "1" : "";
  ["product", "launch"].forEach((k) => (form[k].required = !on));
  $$("[data-opt]").forEach((l) => l.classList.toggle("optional", on));
  say(on ? "Leave your name and email and we'll set up the call." : "");
};
$$("[data-role]").forEach((a) => a.addEventListener("click", () => (form.role.value = a.dataset.role)));
$$("[data-call]").forEach((a) => a.addEventListener("click", (e) => {
  e.preventDefault(); setCall(true);
  $("#clip").scrollIntoView({ behavior: still ? "auto" : "smooth" });
  form.name.focus({ preventScroll: true });
}));
$$('a[href="#clip"]:not([data-call])').forEach((a) => a.addEventListener("click", () => setCall(false)));
const q = new URLSearchParams(location.search);
if (q.has("sent")) say("Sent. We'll reply by email.");
if (q.has("error")) say("Check each field and try again.", true);
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = $("button", form);
  btn.disabled = true; say("Sending");
  try {
    const r = await fetch("/api/clip", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || "Try again, or message @joinHackyard on X.");
    form.reset(); setCall(false); say("Sent. We'll reply by email.");
  } catch (err) { say(err instanceof TypeError ? "You seem to be offline. Try again." : err.message, true); }
  btn.disabled = false;
});
