import { readFileSync, writeFileSync, mkdirSync, copyFileSync, rmSync } from "node:fs";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { deflateSync, crc32 } from "node:zlib";

const site = JSON.parse(readFileSync("content/site.json"));
const read = (f) => JSON.parse(readFileSync(`content/${f}.json`));
const work = read("work"), logos = read("logos"), jobs = read("jobs");
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const url = (s) => { if (s && !/^(https:\/\/|\/)/.test(s)) throw new Error(`Bad link in content: ${s}`); return esc(s); };
const B = esc(site.brand), base = url(site.url);
const call = `<a class="btn hot" ${site.bookingUrl ? `href="${url(site.bookingUrl)}"` : `href="#clip" data-call`}>Book a call</a>`;

// Official platform icons, from the Logos and Simple Icons packages
const need = createRequire(import.meta.url), set = need("@iconify-json/logos/icons.json"), si = need("simple-icons");
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
const pick = (k) => { const i = set.icons[k]; return svg(i.width ?? set.width ?? 256, i.height ?? set.height ?? 256, i.body); };
const icons = { youtube: pick("youtube-icon"), instagram: svg(256, 256, need("@iconify-json/skill-icons/icons.json").icons.instagram.body), linkedin: pick("linkedin-icon"), x: pick("x"), "x-white": pick("x").replace(/<path/g, '<path fill="#fff"'), substack: svg(24, 24, `<path fill="#${si.siSubstack.hex}" d="${si.siSubstack.path}"/>`) };
const iconOf = (platform, dark) => { const k = platform.split(" ")[0].toLowerCase(); return `/icons/${k === "x" && dark ? "x-white" : k}.svg`; };

// The logo lives in one file, src/logo.svg. Replace it and the menu and tab icon both follow.
// Anything drawn in currentColor turns white in the menu, and black or white in the tab
const logo = readFileSync("src/logo.svg", "utf8").replace(/<\?xml[^]*?\?>|<!DOCTYPE[^>]*>|<!--[^]*?-->/gi, "").trim();
const tint = (css) => logo.replace(/<svg\b[^>]*>/i, (tag) => `${tag}<style>${css}</style>`);

const ratio = { "YouTube film": 16 / 9, "YouTube Short": 9 / 16, "Instagram Reel": 9 / 16, LinkedIn: 4 / 5, X: 1, "Substack": 3 / 2 };
const play = `<span class="play" aria-hidden="true"><svg viewBox="0 0 16 18"><path d="M0 0L16 9L0 18Z" fill="#050507"/></svg></span>`;
const item = (w, cls = "", style = "", lazy = true) => {
  const r = ratio[w.platform] ?? 16 / 9;
  const yt = w.link.match(/(?:youtu\.be\/|v=|shorts\/)([\w-]{11})/)?.[1];
  const cover = w.cover
    ? `<span class="cover sq"><img src="${url(w.cover)}" alt="" ${lazy ? 'loading="lazy" ' : ""}referrerpolicy="no-referrer">${play}</span>`
    : `<span class="cover words sq"><b>${esc(w.title)}</b>${play}</span>`;
  return `<a class="item ${cls}" href="${url(w.link)}" target="_blank" rel="noopener" aria-label="Play: ${esc(w.title)} (${esc(w.platform)})" data-title="${esc(w.title)}" style="--r:${r.toFixed(4)};--n:${r.toFixed(4)};${style}"${yt ? ` data-yt="${yt}"` : ""}${w.video ? ` data-video="${url(w.video)}"` : ""}>${cover}<span class="cap"><strong><img class="ico" src="${iconOf(w.platform, true)}" alt="">${esc(w.platform)}</strong>${w.result ? `<em>${esc(w.result)}</em>` : ""}</span></a>`;
};
const story = work.filter((w) => w.group === "story"), films = work.filter((w) => w.group === "films"), shorts = work.filter((w) => w.group === "shorts");
const [main, ...cuts] = story;

// The ring: every film, with Shorts and one cut from each other platform between them
const extra = cuts.filter((w) => w.platform !== "YouTube Short");
const ring = [main, ...films].flatMap((f, i) => [f, shorts[2 * i], extra[i - 1], shorts[2 * i + 1]]).filter(Boolean);
const flying = [main, ...films, ...shorts].filter((w) => w.cover).map((w) => [w.cover, ratio[w.platform]]);
const intro = "Developers ignore ads. <em>They try tools when there's something worth building.</em> We give them that, then turn the results into your launch content.";

const names = ["YouTube", "Instagram", "LinkedIn", "X", "Substack"];
const kw = (b, t) => `<p class="kw"><b>${b}</b>${t ? `<span>${t}</span>` : ""}</p>`;
const circled = (t) => `<i class="mark">${t}<svg class="pen" viewBox="0 0 400 200" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M138 15C236 4 392 36 393 104C394 168 292 194 190 193C88 192 7 162 7 106C7 48 112 21 212 22C262 23 294 31 299 50"/></svg></i>`;
const loop = `<svg class="pen loop" viewBox="0 0 180 160" aria-hidden="true"><path pathLength="1" d="M8 8C18 42 52 64 94 60C130 56 130 20 110 22C88 24 90 56 106 78C124 102 142 116 168 138"/><path pathLength="1" d="M132 138L171 142L164 104"/></svg>`;
const arrow = (d) => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const qa = [
  ["What do you need from us?", "Free access to your product for the builders, one person to answer technical questions during build week, and quick approval of the content."],
  ["How long does it take?", "Three weeks from the agreed start date."],
  ["Do you guarantee 20 developers?", "No. 20 is our target, and we report the real number."],
  ["Do we get the builders’ contact details?", "Only from builders who opt in."],
  ["What does it cost?", "It's a one-off price, agreed on a call."],
];
const links = (at) => `<a href="${at}#work">Work</a><a href="${at}#how">How it works</a><a href="${at}#questions">Questions</a><a href="/hiring">Hiring</a>`;
const desc = "Verified Hackyard builders use your new feature. We turn what they make into your launch video, clips and posts.";

const assets = ["styles.css", "theme.css", "story.css", "light.css", "type.css", "orbit.css", "serif.css", "clean.css", "brand.css", "launch.css", "app.js", "orbit.js", "motion.js", "story.js"];
const ver = createHash("sha1").update(assets.map((f) => readFileSync(`src/${f}`)).join("") + logo).digest("hex").slice(0, 8);
const tags = (end, make) => assets.filter((f) => f.endsWith(end)).map((f) => make(`/${f}?v=${ver}`)).join("");

const keywords = "HackGrowth, Hackyard, developer marketing, developer adoption, devtools launch, product launch video, developer community, builder challenge, product feedback, launch content, short-form clips, founder posts";
const card = `${B}: get real developers building with your product`;

const page = ({ title, about, path = "/", at = "", cls = "", js = assets.filter((f) => f.endsWith(".js")) }, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><meta name="description" content="${about}"><meta name="keywords" content="${keywords}"><link rel="canonical" href="${base}${path}">
<meta property="og:title" content="${title}"><meta property="og:description" content="${about}"><meta property="og:type" content="website"><meta property="og:url" content="${base}${path}"><meta property="og:site_name" content="${B}">
<meta property="og:image" content="${base}/og.jpg"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${card}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:site" content="@joinHackyard"><meta name="twitter:title" content="${title}"><meta name="twitter:description" content="${about}"><meta name="twitter:image" content="${base}/og.jpg"><meta name="twitter:image:alt" content="${card}">
<meta name="theme-color" content="#050507">
<link rel="icon" href="/favicon.ico" sizes="32x32"><link rel="icon" type="image/svg+xml" href="/favicon.svg?v=${ver}">
<link rel="preload" href="/fonts/inter.woff2" as="font" type="font/woff2" crossorigin><link rel="preconnect" href="https://i.ytimg.com"><link rel="preload" href="/fonts/serif.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/serif-italic.woff2" as="font" type="font/woff2" crossorigin>${tags(".css", (f) => `<link rel="stylesheet" href="${f}">`)}
<script>document.documentElement.classList.add("js")</script></head><body${cls}>
<a class="skip" href="#main">Skip to content</a>
<nav aria-label="Main"><a class="brand" href="${at || "#top"}"><img src="/logo.svg?v=${ver}" alt=""><span>${B.replace("Growth", "<em>Growth</em>")}</span></a><div class="links">${links(at)}</div><details class="menu"><summary>Menu</summary><div>${links(at)}</div></details></nav>
${body}<footer><p>Part of Hackyard</p><a href="/hiring">Hiring</a><a href="https://hackyard.org">hackyard.org</a><a href="https://x.com/joinHackyard">x.com/joinHackyard</a><a href="https://linkedin.com/company/joinhackyard">linkedin.com/company/joinhackyard</a><a href="https://instagram.com/the.hackyard">instagram.com/the.hackyard</a></footer>
${js.map((f) => `/${f}?v=${ver}`).map((f) => `<script src="${f}" defer></script>`).join("")}</body></html>`;

const home = page({ title: card, about: desc }, `<main id="main">
<section class="hero first" id="top"><canvas id="burst" aria-hidden="true" data-covers="${esc(JSON.stringify(flying))}"></canvas><div class="core"><h1><span><b>Get ${circled("real developers")}</b></span> <span><b>building with your product</b></span> <span><b><em>in three weeks.</em></b></span></h1>
<div class="hero-row"><p class="lead">${desc}</p><ul class="feet">${names.map((n) => `<li><img src="${iconOf(n)}" alt="${n}"></li>`).join("")}</ul>
<div class="btns">${call}<a class="btn line" href="#work">See our work</a></div></div></div></section>
<section class="trust"><p>Hackyard partners</p><ul>${logos.map((l) => `<li class="${l.text ? "" : "word"}"><img${l.invert ? ' class="inv"' : ""} src="${l.local ?? url(l.src)}" alt="${l.text ? "" : esc(l.name)}">${l.text ? esc(l.name) : ""}</li>`).join("")}</ul></section>
<section class="sec intro"><p class="fade">${intro}</p></section>
<section class="story"><div class="stage" aria-hidden="true"><canvas data-covers="${esc(JSON.stringify([...films, main, ...shorts].map((w) => w.cover).filter(Boolean).map((c) => c.replace("https://i.ytimg.com/vi/", "/cover/"))))}" data-icons="${esc(JSON.stringify(names.map((n) => iconOf(n))))}"></canvas><div class="segs"><i></i><i></i><i></i><i></i></div>
<div class="tags">${names.map((n) => `<span>${n}</span>`).join("")}</div>
<div class="lines"><p>Developers <em>build.</em></p><p>We make <em>the clips.</em></p><p>You <em>launch.</em></p><p class="mid">Three <em>weeks.</em></p></div></div></section>
<section class="sec"><div class="fade"><h2>So <em>far</em></h2><div class="stats">
${[["390+", "new ByteAsk users", "One Hackyard builder challenge"], ["240+", "projects built", "On partner products, Hackyard Build 2026"], ["8", "original videos", "Made and published in five days"]].map(([n, b, t], i) => `<div class="step" style="--o:${i}"><p class="big" data-n="${parseInt(n)}" data-s="${n.replace(/\d/g, "")}">${n}</p>${kw(b, t)}</div>`).join("")}</div></div></section>
<section class="sec"><div class="fade"><h2>You <em>get</em></h2><ul class="gets">
${[["A target of 20 developers", "building with your feature for a week"], ["Honest product feedback"], ["One launch video", "plus short clips of the best builds"], ["Ready-to-publish founder posts", "for X or LinkedIn"], ["A results report", "signups, projects built and feedback"]].map(([h, t]) => `<li><b>${h}</b>${t ? ` <span>${t}</span>` : ""}</li>`).join("")}</ul></div></section>
<section class="sec" id="how"><div class="fade"><h2>How it <em>works</em></h2><ol class="steps">
${[["Plan", "We agree on the feature and set the challenge."], ["Build", "Developers use your product for a week and share what they make."], ["Deliver", "You get the video, clips, posts and report."]].map(([h, t], i) => `<li><p class="n big" aria-hidden="true">${i + 1}</p><h3>${h}</h3><p>${t}</p></li>`).join("")}</ol></div></section>
<section class="sec" id="work"><div class="watch fade"><h2>Now <em>watch</em></h2><div class="orbit"><div class="ring">${ring.map((w) => item(w, "", "", false)).join("")}</div></div>
<div class="under"><div class="spin"><button type="button" aria-label="Previous video">${arrow("M12.5 4L6.5 10L12.5 16")}</button><p class="now" aria-hidden="true"><img src="/icons/youtube.svg" alt=""><b></b></p><button type="button" aria-label="Next video">${arrow("M7.5 4L13.5 10L7.5 16")}</button></div></div></div></section>
<section class="sec" id="monthly"><div class="fade"><h2>Want this <em>every month?</em></h2><p class="addon">30 videos in 30 days. You talk for two hours, we turn it into 30 finished videos and publish them. Available after your launch.</p></div>
<div class="fade"><div class="promise sq"><p class="big">30 videos in 30 days. <em>Or we work free until you have them.</em></p></div>${kw("Paid clips labelled?", "Yes, every one.")}</div></section>
<div class="screen"><section class="sec light" id="questions"><div class="fade"><h2><em>Questions</em></h2><div class="list sq">${qa.map(([q, a]) => `<details class="qa"><summary>${q}</summary><p>${a}</p></details>`).join("")}</div></div></section></div>
<section class="sec" id="clip"><div class="fade close"><h2>Tell us <em>what you're launching.</em>${loop}</h2><p class="sign">Jishnu, ${B} at Hackyard</p>
<form id="form" class="sq" action="/api/clip" method="post"><label>Name<input name="name" autocomplete="name" required maxlength="120"></label><label>Email<input name="email" type="email" autocomplete="email" required maxlength="200"></label><label><span data-opt>Product link</span><input name="product" type="url" inputmode="url" placeholder="https://" required maxlength="600"></label><label><span data-opt>What are you launching, and when?</span><textarea name="launch" rows="3" required maxlength="2000"></textarea></label>
<input type="hidden" name="call"><div class="hp" aria-hidden="true"><input name="company" tabindex="-1" autocomplete="off" aria-label="Leave empty"></div>
<div class="btns"><button class="btn hot" type="submit">Send it</button></div><p id="form-note" role="status"></p></form></div></section></main>
<dialog id="player" aria-label="Video player"><div id="stage" class="sq"></div><form method="dialog" class="bar" style="padding:14px 0 0;border:0;background:none"><a id="yt-link" href="#" target="_blank" rel="noopener">Open on YouTube</a><button class="btn line">Close</button></form></dialog>
`);

const hiring = page({ title: `Hiring: ${B}`, about: "HackGrowth is hiring clippers, copywriters and a content manager.", path: "/hiring", at: "/", cls: ' class="jobpage"', js: ["app.js", "motion.js"] }, `<main id="main">
<section class="hero jobs"><h1><span><b>We're ${circled("hiring")}</b></span> <span><b><em>Make video with us.</em></b></span></h1></section>
<section class="sec"><ul class="open fade">${jobs.map((j, i) => `<li class="glow sq step" style="--o:${i}"><h2>${esc(j.role)}</h2><ul class="keys">${j.does.map((d) => `<li>${esc(d)}</li>`).join("")}</ul><p>${esc(j.send)}</p><a class="btn hot" href="#clip" data-role="${esc(j.role)}">Apply</a></li>`).join("")}</ul></section>
<section class="sec" id="clip"><div class="fade close"><h2>Pick a job. <em>Show us your work.</em>${loop}</h2>
<form id="form" class="sq" action="/api/clip" method="post"><label>Name<input name="name" autocomplete="name" required maxlength="120"></label><label>Email<input name="email" type="email" autocomplete="email" required maxlength="200"></label><label>Job<select name="role" required>${jobs.map((j) => `<option>${esc(j.role)}</option>`).join("")}</select></label><label>Link to your work<input name="video" type="url" inputmode="url" placeholder="https://" required maxlength="600"></label>
<div class="hp" aria-hidden="true"><input name="company" tabindex="-1" autocomplete="off" aria-label="Leave empty"></div><div class="btns"><button class="btn hot" type="submit">Send it</button></div><p id="form-note" role="status"></p></form></div></section></main>
`);
const curly = (h) => h.replace(/([a-z])'([a-z])/gi, "$1\u2019$2");

rmSync("dist", { recursive: true, force: true });
mkdirSync("dist/fonts", { recursive: true });
writeFileSync("dist/index.html", curly(home));
writeFileSync("dist/hiring.html", curly(hiring));
writeFileSync("dist/logo.svg", tint(":root{color:#fff}"));
writeFileSync("dist/favicon.svg", tint(":root{color:#050507}@media(prefers-color-scheme:dark){:root{color:#fff}}"));
for (const f of ["og.jpg", "favicon.ico"]) copyFileSync(`src/${f}`, `dist/${f}`);

// For search engines and AI assistants. The web address comes from content/site.json
writeFileSync("dist/robots.txt", `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${base}/sitemap.xml\n`);
writeFileSync("dist/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${["/", "/hiring"].map((p) => `  <url><loc>${base}${p}</loc></url>`).join("\n")}\n</urlset>\n`);
const llms = `# ${site.brand}

> ${desc} Part of Hackyard.

## Pages

- [Home](${base}/): what you get, how it works, past work and the contact form
- [Hiring](${base}/hiring): open roles (${jobs.map((j) => j.role).join(", ")})

## Questions

${qa.map(([q, a]) => `### ${q}\n\n${a}`).join("\n\n")}

## Links

- [Hackyard](https://hackyard.org)
- [X](https://x.com/joinHackyard)
- [LinkedIn](https://linkedin.com/company/joinhackyard)
`;
for (const f of ["llms.txt", "llm.txt"]) writeFileSync(`dist/${f}`, llms);

mkdirSync("dist/icons");
for (const [k, v] of Object.entries(icons)) writeFileSync(`dist/icons/${k}.svg`, v);

// Film grain for the gradients: a small grey noise tile, the same on every build
const G = 320, raw = Buffer.alloc(G * (G / 2 + 1)); let seed = 7;
const rand = () => ((seed = (seed * 48271) % 2147483647) / 2147483647), grey = () => Math.max(0, Math.min(15, Math.round(7.5 + (rand() + rand() + rand() - 1.5) * 9.5)));
for (let y = 0; y < G; y++) for (let x = 0; x < G / 2; x++) raw[y * (G / 2 + 1) + 1 + x] = (grey() << 4) | grey();
const chunk = (type, data) => { const b = Buffer.concat([Buffer.from(type), data]), o = Buffer.alloc(b.length + 8); o.writeUInt32BE(data.length); b.copy(o, 4); o.writeUInt32BE(crc32(b), b.length + 4); return o; };
const head = Buffer.alloc(13); head.writeUInt32BE(G); head.writeUInt32BE(G, 4); head[8] = 4;
writeFileSync("dist/grain.png", Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), chunk("IHDR", head), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]));
for (const f of assets) copyFileSync(`src/${f}`, `dist/${f}`);
copyFileSync("node_modules/@fontsource-variable/grenze-gotisch/files/grenze-gotisch-latin-wght-normal.woff2", "dist/fonts/gothic.woff2");
copyFileSync("node_modules/@fontsource-variable/inter/files/inter-latin-opsz-normal.woff2", "dist/fonts/inter.woff2");
for (const [a, b] of [["normal", "serif"], ["italic", "serif-italic"]]) copyFileSync(`node_modules/@fontsource-variable/newsreader/files/newsreader-latin-opsz-${a}.woff2`, `dist/fonts/${b}.woff2`);
