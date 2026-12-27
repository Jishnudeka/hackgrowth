// The story, in real 3D: a glass slab holds one recording, breaks into 30 video cards,
// and the cards stack into five decks, one per platform. Scroll moves time.
(() => {
  const $ = (s) => document.querySelector(s), story = $(".story");
  if (!story || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const clamp = (v) => Math.max(0, Math.min(1, v)), span = (p, a, b) => clamp((p - a) / (b - a));
  const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10), out = (t) => 1 - (1 - t) ** 3, mix = (a, b, t) => a + (b - a) * t;
  const { sin, cos, tan, PI, min, max, sqrt } = Math;

  /* ---------- Cuts between sections ---------- */
  const hero = $(".hero"), screen = $(".screen"), promise = $(".promise"), canvas = $(".stage canvas");
  const segs = [...document.querySelectorAll(".segs i")], lines = [...document.querySelectorAll(".lines p")], tags = [...document.querySelectorAll(".tags span")];
  let W = 0, H = 0, aim = 0, pos = 0, live = false, ready = false;
  const cuts = () => {
    const vh = innerHeight, h = hero.getBoundingClientRect(), s = screen.getBoundingClientRect().top, q = promise.parentElement.getBoundingClientRect().top;
    hero.style.setProperty("--out", (span(-h.top, h.height - vh * 0.75, h.height) * 0.95).toFixed(3));
    screen.style.setProperty("--k", ease(span(vh - s, 0, vh * 0.85)).toFixed(4));
    promise.style.setProperty("--k", mix(0.86, 1, ease(span(vh - q, 0, vh * 0.7))).toFixed(4));
    if (ready) { const r = story.getBoundingClientRect(); aim = clamp(-r.top / (r.height - vh)); }
  };
  let due = false;
  addEventListener("scroll", () => { if (!due) { due = true; requestAnimationFrame(() => { due = false; cuts(); }); } }, { passive: true });
  cuts();

  /* ---------- WebGL ---------- */
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: false });
  if (!gl) return;
  const VS = `#version 300 es
in vec2 s;in vec2 u;in vec2 g;in vec2 f;in float cap; // corner, offset on the corner curve, its normal, bevel (inset, z), face flag
uniform mat4 P,M;uniform vec3 size;uniform vec4 rad;uniform float bev;
out vec2 uv;out vec3 n,v;out float face;
void main(){
  float r=s.x>0.?(s.y>0.?rad.x:rad.y):(s.y>0.?rad.w:rad.z);if(s.x==0.)r=0.;
  float z=sign(f.y),k=abs(f.y);
  vec2 p=s*(size.xy*.5-r)+u*r-g*bev*f.x;
  vec3 nn=vec3(g*(1.-k)*step(.001,1.-k),z*k);
  if(cap>.5)nn=vec3(0.,0.,z);else nn=normalize(vec3(g*sqrt(max(1.-k*k,0.)),f.y)+1e-5);
  vec4 w=M*vec4(p,z*(size.z*.5-bev+bev*k),1.);
  uv=p/size.xy+.5;face=cap>.5?z:0.;n=mat3(M)*nn;v=w.xyz;gl_Position=P*w;}`;
  const FS = `#version 300 es
precision highp float;in vec2 uv;in vec3 n,v;in float face;out vec4 o;
uniform sampler2D A,B;uniform vec4 cut;uniform vec3 size;uniform float has,turn,icon,lit;
vec3 mesh(vec2 p){ // blue with a sky corner, a violet floor and a warm edge
  vec3 c=mix(vec3(.02,.05,.42),vec3(.03,.15,1.),smoothstep(0.,.8,p.y*.75+p.x*.25));
  c=mix(c,vec3(.36,.62,1.),smoothstep(.75,0.,distance(p,vec2(.12,1.)))*.85);
  c=mix(c,vec3(.13,.03,.55),smoothstep(.7,0.,distance(p,vec2(0.,0.)))*.7);
  return mix(c,vec3(1.,.46,.12),smoothstep(.55,0.,distance(p,vec2(1.05,-.05)))*.62);}
vec3 room(vec3 d){ // studio: two soft boxes, a top light and a warm kicker
  float a=smoothstep(.17,.02,abs(d.x*.9+d.y*.42-.34))*smoothstep(-.3,.4,d.z+.4);
  float b=smoothstep(.09,.01,abs(d.x*.9+d.y*.42+.30));
  return a*vec3(1.,1.08,1.25)+b*vec3(.45,.62,1.1)+smoothstep(.35,1.,d.y)*vec3(.35,.5,1.05)+smoothstep(.6,1.,-d.x-d.y*.3)*vec3(1.1,.46,.12)*.8;}
void main(){
  vec3 N=normalize(n),E=normalize(-v);if(dot(N,E)<0.)N=-N;
  float F=pow(1.-max(dot(N,E),0.),4.),warm=face==0.?.3:1.;vec3 R=reflect(-E,N),c;
  if(face>.5)c=icon>0.?vec3(1.):texture(A,mix(cut.xy,cut.zw,vec2(uv.x,uv.y))).rgb;
  else if(face<-.5){vec2 q=vec2(1.-uv.x,uv.y);vec3 m=mesh(q);
    c=mix(m,mix(m,texture(B,vec2(q.x,1.-q.y)).rgb,has),1.-turn);
    if(icon>0.){c=texture(B,vec2(q.x,1.-q.y)).rgb;}}
  else c=mix(mix(vec3(.05,.13,.75),vec3(.55,.72,1.),.25+.35*N.y),vec3(.86,.9,1.),icon);
  float d=.80+.26*max(dot(N,normalize(vec3(-.3,.7,.8))),0.);
  c=c*d+room(R)*vec3(mix(.55,1.,warm),mix(.8,1.,warm),1.)*(face==0.?.62:mix(.13,.05,icon)+.6*F);
  c=mix(c,vec3(.012,.02,.075),clamp((-v.z-11.)*.055,0.,.72));
  o=vec4(c*lit,1.);}`;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x)); return x; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  const U = {}; for (const k of ["P", "M", "size", "rad", "bev", "A", "B", "cut", "has", "turn", "icon", "lit"]) U[k] = gl.getUniformLocation(prog, k);

  // One rounded slab. Corners follow |x|^4 + |y|^4 = 1, so they are G2 like the rest of the page
  const verts = [], index = [], C = 9, ring = [];
  for (const [sx, sy, flip] of [[1, 1, 1], [-1, 1, 0], [-1, -1, 1], [1, -1, 0]]) for (let i = 0; i < C; i++) {
    const t = ((flip ? i : C - 1 - i) / (C - 1)) * PI / 2, a = sqrt(max(0, cos(t))), b = sqrt(max(0, sin(t))), m = Math.hypot(a ** 3, b ** 3);
    ring.push([sx, sy, sx * a, sy * b, (sx * a ** 3) / m, (sy * b ** 3) / m]);
  }
  const K = ring.length, levels = [[1, 1], [0.5, 0.87], [0.13, 0.5], [0, 0.001], [0, -0.001], [0.13, -0.5], [0.5, -0.87], [1, -1]];
  const add = (r, f, cap) => verts.push(...r, ...f, cap);
  levels.forEach((f) => ring.forEach((r) => add(r, f, 0)));
  for (let l = 0; l < levels.length - 1; l++) for (let i = 0; i < K; i++) { const j = (i + 1) % K, a = l * K; index.push(a + i, a + K + i, a + j, a + j, a + K + i, a + K + j); }
  for (const z of [1, -1]) { const o = verts.length / 9; add([0, 0, 0, 0, 0, 0], [0, z], 1); ring.forEach((r) => add(r, [1, z], 1)); for (let i = 0; i < K; i++) index.push(o, o + 1 + i, o + 1 + ((i + 1) % K)); }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
  [["s", 2, 0], ["u", 2, 2], ["g", 2, 4], ["f", 2, 6], ["cap", 1, 8]].forEach(([k, n, o]) => { const l = gl.getAttribLocation(prog, k); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 36, o * 4); });
  gl.enable(gl.DEPTH_TEST);

  const upload = (tex, src, mips) => {
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (mips) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  };
  const board = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });
  const image = (src, fn) => { const i = new Image(); i.onload = () => fn(i); i.src = src; };

  /* ---------- Textures ---------- */
  const wave = board(1024, 576), w2 = wave.getContext("2d"), waveTex = gl.createTexture();
  const paint = (time, head) => {
    const g = w2.createLinearGradient(0, 0, 1024, 576);
    [["#6FA6FF", 0], ["#1240FF", 0.38], ["#0A1FC4", 0.72], ["#1B0B66", 1]].forEach(([c, s]) => g.addColorStop(s, c));
    w2.fillStyle = g; w2.fillRect(0, 0, 1024, 576);
    const warm = w2.createRadialGradient(1040, 590, 0, 1040, 590, 420); warm.addColorStop(0, "rgba(255,122,26,.8)"); warm.addColorStop(1, "rgba(255,122,26,0)");
    w2.fillStyle = warm; w2.fillRect(0, 0, 1024, 576);
    for (let i = 0; i < 56; i++) {
      const a = Math.abs(sin(i * 0.55 + time * 0.0021) * sin(i * 0.21 - time * 0.0013) + 0.35 * sin(i * 1.7 + time * 0.004)), h = max(8, a * 270);
      w2.fillStyle = i / 56 <= head ? "#fff" : "rgba(255,255,255,.36)";
      w2.beginPath(); w2.roundRect(86 + i * 15.3, 262 - h / 2, 8, h, 4); w2.fill();
    }
    w2.fillStyle = "#FF7A1A"; w2.fillRect(84 + 856 * head, 96, 5, 332);
    const m = Math.round(head * 120);
    w2.fillStyle = "#fff"; w2.font = "600 38px Inter,sans-serif"; w2.textAlign = "right";
    w2.fillText(`${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}:00`, 940, 512);
    upload(waveTex, wave, false);
  };
  let covers = []; const icons = [], blank = gl.createTexture(); upload(blank, board(1, 1), false);
  const loadAll = () => {
    JSON.parse(canvas.dataset.covers).forEach((src) => image(src, (i) => {
      if (i.naturalWidth <= 120) return;
      const b = board(288, 512), x = b.getContext("2d"), k = max(288 / i.naturalWidth, 512 / i.naturalHeight), w = i.naturalWidth * k, h = i.naturalHeight * k;
      x.drawImage(i, (288 - w) * (w > 400 ? 0.72 : 0.5), (512 - h) / 2, w, h);
      const t = gl.createTexture(); upload(t, b, true); covers = [...covers, t];
    }));
    JSON.parse(canvas.dataset.icons).forEach((src, j) => image(src, (i) => {
      const b = board(256, 256), x = b.getContext("2d"), r = i.naturalWidth / i.naturalHeight, s = 150, w = r > 1 ? s : s * r, h = r > 1 ? s / r : s;
      x.fillStyle = "#fff"; x.fillRect(0, 0, 256, 256); x.drawImage(i, (256 - w) / 2, (256 - h) / 2, w, h);
      icons[j] = gl.createTexture(); upload(icons[j], b, true);
    }));
  };

  /* ---------- Matrices ---------- */
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  const pose = (x, y, z, rx = 0, ry = 0, rz = 0) => { // T * Ry * Rx * Rz
    const a = cos(rx), b = sin(rx), c = cos(ry), d = sin(ry), e = cos(rz), f = sin(rz);
    return new Float32Array([c * e + d * b * f, a * f, -d * e + c * b * f, 0, -c * f + d * b * e, a * e, d * f + c * b * e, 0, d * a, -b, c * a, 0, x, y, z, 1]);
  };
  const FOV = 0.56, D = 11;

  /* ---------- Layout, in world units ---------- */
  const N = 30, SC = 10, SR = 3, FEEDS = [16 / 9, 9 / 16, 4 / 5, 1, 3 / 2];
  let k = 1, proj, slab, cards, decks, slim, vw, vh;
  const layout = () => {
    const d = min(devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight; slim = W < 700;
    canvas.width = W * d; canvas.height = H * d; gl.viewport(0, 0, canvas.width, canvas.height);
    vh = 2 * D * tan(FOV / 2); vw = (vh * W) / H; k = vh / H;
    const f = 1 / tan(FOV / 2), n = 0.5, z = 60; proj = new Float32Array([f / (W / H), 0, 0, 0, 0, f, 0, 0, 0, 0, (z + n) / (n - z), -1, 0, 0, (2 * z * n) / (n - z), 0]);
    const top = 118, base = H - max(slim ? 124 : 150, W * 0.08 + H * 0.1), room = (base - top) * k, cy = (H / 2 - (top + base) / 2) * k, wide = vw * (slim ? 0.88 : 0.8);
    const sw = min(wide * (slim ? 1 : 0.94), (room * 16) / 9 * 0.94);
    slab = { w: sw, h: (sw * 9) / 16, y: cy };
    // Wall of clips, bent around the viewer
    const cols = slim ? 6 : 10, rows = N / cols, g = slim ? 0.09 : 0.16, cw = min((vw * (slim ? 0.84 : 0.78) - g * (cols - 1)) / cols, ((room * 0.95 - g * (rows - 1)) / rows) * 0.5625), ch = cw / 0.5625, arc = (cols * (cw + g)) * (slim ? 1.5 : 0.95);
    cards = Array.from({ length: N }, (_, i) => { const a = ((i % cols) - (cols - 1) / 2) * ((cw + g) / arc); return { x: arc * sin(a), y: cy + ((rows - 1) / 2 - Math.floor(i / cols)) * (ch + g), z: arc * (1 - cos(a)), ry: -a, w: cw, h: ch, far: Math.hypot(a * arc / (cols * cw), 0.4 * ((rows - 1) / 2 - Math.floor(i / cols)) / rows) }; });
    // Five decks, equal area
    const plan = slim ? [[0, 1], [2, 3], [4]] : [[0, 1, 2, 3, 4]], gx = slim ? 0.55 : 0.46, label = (slim ? 64 : 46) * k;
    const need = max(...plan.map((r) => r.reduce((a, j) => a + sqrt(FEEDS[j]), 0))), tall = plan.reduce((a, r) => a + max(...r.map((j) => 1 / sqrt(FEEDS[j]))), 0);
    const s = min((vw * 0.88 - gx * (plan[0].length - 1)) / need, (room - plan.length * label) / tall) * (slim ? 0.96 : 0.97);
    decks = []; let y = cy + (tall * s + plan.length * label) / 2;
    plan.forEach((r) => {
      const mh = max(...r.map((j) => s / sqrt(FEEDS[j]))); let x = -(r.reduce((a, j) => a + s * sqrt(FEEDS[j]), 0) + gx * (r.length - 1)) / 2;
      r.forEach((j) => { const w = s * sqrt(FEEDS[j]), h = s / sqrt(FEEDS[j]); decks[j] = { x: x + w / 2, y: y - mh + h / 2, w, h, s }; x += w + gx; });
      y -= mh + label;
    });
  };

  const slot = { A: null, B: null };
  const bind = (A, B) => { if (slot.A !== A) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, A); slot.A = A; } if (slot.B !== B) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, B); slot.B = B; } };
  const card = (M, w, h, d, r, bev, o = {}) => {
    gl.uniformMatrix4fv(U.M, false, M); gl.uniform3f(U.size, w, h, d); gl.uniform4fv(U.rad, typeof r === "number" ? [r, r, r, r] : r); gl.uniform1f(U.bev, bev);
    gl.uniform4fv(U.cut, o.cut || [0, 1, 1, 0]); gl.uniform1f(U.has, o.tex ? 1 : 0); gl.uniform1f(U.turn, o.turn || 0); gl.uniform1f(U.icon, o.icon ? 1 : 0); gl.uniform1f(U.lit, o.lit ?? 1);
    bind(waveTex, o.tex || blank); gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_SHORT, 0);
  };
  const noise = (i) => { const x = sin(i * 127.1 + 3.7) * 43758.5; return (x - Math.floor(x)) * 2 - 1; };

  const draw = (time) => {
    const p = pos, open = ease(span(p, 0, 0.16)), cutT = span(p, 0.19, 0.43), send = span(p, 0.51, 0.73), end = span(p, 0.84, 0.945), t = time * 0.001;
    gl.activeTexture(gl.TEXTURE0); slot.A = slot.B = null;
    if (cutT < 0.75) paint(time, span(p, 0.02, 0.18));
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1i(U.A, 0); gl.uniform1i(U.B, 1); gl.uniformMatrix4fv(U.P, false, proj);
    // Camera: opens close on the glass, pulls back to face you, then drifts past the wall
    const drift = sin(span(p, 0.3, 0.56) * PI * 2) * (slim ? 0.1 : 0.17) * (1 - ease(send)), yaw = mix(-0.98, 0, open) + drift + sin(t * 0.6) * 0.025, pitch = mix(0.4, 0, open) + cos(t * 0.5) * 0.02;
    const dolly = mix(-2.6, 0, open) - sin(ease(cutT) * PI) * 0.7 - sin(span(p, 0.4, 0.56) * PI) * 0.5 + ease(end) * 1.5, view = mul(pose(0, 0, -D - dolly), pose(0, slab.y * open * 0, 0, pitch, yaw));

    if (!cutT) card(mul(view, pose(0, slab.y, 0)), slab.w, slab.h, 0.42, slab.h * 0.13, 0.05);
    else for (let i = 0; i < N; i++) {
      const c = i % SC, r = Math.floor(i / SC), W0 = slab.w / SC, H0 = slab.h / SR, x0 = (c + 0.5) * W0 - slab.w / 2, y0 = slab.y + slab.h / 2 - (r + 0.5) * H0, q = cards[i], far = q.far;
      const a0 = clamp(cutT * 1.8 - far * 1.25), a = ease(a0), arcUp = sin(a * PI), j = i % 5, layer = Math.floor(i / 5), z0 = clamp(send * 1.55 - (i / N) * 0.55), z = ease(z0), deck = decks[j];
      const n1 = noise(i), n2 = noise(i + 40), n3 = noise(i + 80);
      let x = mix(x0, q.x, a) + arcUp * x0 * 0.34, y = mix(y0, q.y, a) + arcUp * ((y0 - slab.y) * 0.55 + n1 * 0.22), Z = mix(0, q.z, a) + arcUp * (1.7 + n2 * 1.3);
      let rx = arcUp * n1 * 0.42, ry = PI * a + q.ry * a + arcUp * n3 * 0.22, rz = arcUp * n2 * 0.16;
      y += a * (1 - z) * sin(t * 0.9 + i * 0.7) * 0.035;
      let w = mix(W0, q.w, a), h = mix(H0, q.h, a), dep = mix(0.42, 0.11, a);
      if (z > 0) {
        // Cards lean, drift over and settle as a stack with real depth. Covers face you the whole way
        const sweep = sin(z * PI), th = z * PI + i * 0.5, front = 5 - layer;
        x = mix(x, deck.x, z) + sweep * cos(th) * 0.55; y = mix(y, deck.y, z) + sweep * sin(th) * 0.35; Z = mix(Z, -front * 0.17, z) + sweep * (1.5 + n1 * 0.6);
        rx += sweep * n2 * 0.3; ry = mix(ry, PI, z) + sweep * (0.75 + n1 * 0.25); rz += sweep * n3 * 0.2;
        w = mix(w, deck.w, z); h = mix(h, deck.h, z); dep = mix(dep, 0.13, z);
        const sway = z * (1 - end); ry += sway * (0.3 * sin(t * 0.7 + j) + 0.2); rx += sway * (slim ? 0.03 : 0.08); x += sway * front * 0.03; y += sway * front * (slim ? 0.012 : 0.03);
        if (end > 0) { const e = ease(end); x = mix(x, 0, e); y = mix(y, 0, e); Z = mix(Z, layer === 5 ? j * 0.02 : -2, e); w = mix(w, vw * 1.7, e); h = mix(h, vh * 1.7, e); ry += sin(e * PI) * 0.5; if (e > 0.6 && layer < 5) continue; }
      }
      const rr = min(w, h) * mix(0.2, 0.26, z), first = slab.h * 0.13, corner = (cc, rw) => mix(c === cc && r === rw ? first : 0, rr, min(1, a * 3));
      card(mul(view, pose(x, y, Z, rx, ry, rz)), w, h, dep, [corner(9, 0), corner(9, 2), corner(0, 2), corner(0, 0)], mix(0.004, 0.035, min(1, a * 3)), {
        cut: [c / SC, (r + 1) / SR, (c + 1) / SC, r / SR], tex: covers.length ? covers[(i * 5) % covers.length] : null, turn: z, lit: 1 - 0.28 * z * (1 - end) * ((5 - layer) / 5),
      });
    }
    // Platform icons: thick white tiles that land on each deck
    decks.forEach((d, j) => {
      const e = clamp((span(p, 0.63, 0.76) - j * 0.1) / 0.6), gone = ease(span(p, 0.825, 0.86));
      if (!e || gone >= 1 || !icons[j]) return;
      const l = out(e), size = d.s * 0.52 * l * (1 - gone), sway = 0.3 * sin(t * 0.7 + j) + 0.2;
      card(mul(view, pose(d.x + sway * (slim ? 0.12 : 0.4), d.y + sin(t * 1.1 + j) * 0.03, mix(3.6, 0.62, l), 0.08 - (1 - l) * 1.2, PI + sway + (1 - l) * PI)), size, size, 0.2 * l, size * 0.42, 0.06 * l, { tex: icons[j], icon: 1 });
    });
    canvas.style.opacity = 1 - span(p, 0.95, 1);

    const names = span(p, 0.71, 0.76) * (1 - span(p, 0.825, 0.845));
    decks.forEach((d, j) => { const s = tags[j].style, sc = D / (D + dolly + 0.2); s.opacity = names; s.transform = `translate(-50%,0) translate(${W / 2 + (d.x * sc) / k}px,${H / 2 - ((d.y - d.h / 2) * sc) / k + 16}px)`; });
    [[-0.1, 0.2], [0.29, 0.52], [0.56, 0.85], [0.89, 0.995]].forEach(([a, b], i) => {
      const inn = ease(span(p, a, a + 0.06)), off = ease(span(p, b - 0.05, b)), v = inn * (1 - off), st = lines[i].style;
      st.opacity = v.toFixed(3); st.filter = v > 0.99 ? "none" : `blur(${((1 - v) * 16).toFixed(1)}px)`;
      st.transform = `perspective(900px) translateY(${((1 - inn) * 60 - off * 40).toFixed(1)}px) rotateX(${((1 - inn) * -38 + off * 30).toFixed(1)}deg)`;
    });
    [[0, 0.2], [0.2, 0.51], [0.51, 0.82], [0.82, 1]].forEach(([a, b], i) => segs[i].style.setProperty("--f", span(p, a, b).toFixed(3)));
  };

  let was = 0;
  const loop = (t) => {
    if (!live) return;
    const dt = min(50, t - was); was = t;
    const top = dt * 0.0003, step = (aim - pos) * (1 - Math.exp(-dt / 260)); // the scene has weight, and a top speed, so a fast flick still plays like film
    pos += max(-top * 2, min(top, step));
    if (Math.abs(aim - pos) < 0.0002) pos = aim;
    draw(t); requestAnimationFrame(loop);
  };
  story.classList.add("on"); ready = true;
  layout(); cuts(); pos = aim;
  addEventListener("resize", () => { if (canvas.clientWidth !== W || Math.abs(canvas.clientHeight - H) > 1) layout(); });
  canvas.addEventListener("webglcontextlost", () => { live = ready = false; story.classList.remove("on"); });
  new IntersectionObserver(([e]) => { const before = live; live = e.isIntersecting && ready; if (live && !before) { cuts(); if (Math.abs(aim - pos) > 0.3) pos = aim; was = performance.now(); requestAnimationFrame(loop); } }).observe(story);
  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); loadAll(); } }, { rootMargin: "120% 0px" }).observe(story);
})();
