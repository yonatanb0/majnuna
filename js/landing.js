// MAJNUNA landing — rings fly in an arch across the hammam; the one in the middle tells its story.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildRing, HER_RINGS } from './rings-her.js?v=13';

/* =====================================================================
   THE RINGS
   Her rings, modeled from her photos in js/rings-her.js. A real .glb (scan or CAD) can
   replace any of them: add `model: 'models/<id>.glb'` to that ring in HER_RINGS.
   ===================================================================== */
const RINGS = HER_RINGS.map((r) => ({
  id: r.id, name: r.name, meaning: r.meaning, metal: r.material, sign: '☽', price: r.price ?? null, desc: r.desc,
  model: r.model, build: () => buildRing(r.spec),
}));

/* =====================================================================
   SCENE
   ===================================================================== */
// the hammam photo: when it loads, the stand-in hammam steps aside; if it's missing, the stand-in stays
{ const ph = document.querySelector('.hm-photo img'), ok = () => document.body.classList.add('has-photo');
  if (ph) { if (ph.complete && ph.naturalWidth) ok(); else { ph.addEventListener('load', ok); ph.addEventListener('error', () => ph.closest('picture').remove()); } } }
const canvas = document.getElementById('rings');
const SCROLL_PAGE = document.body.classList.contains('scroll-page');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, .1, 100);
camera.position.set(0, 0, 13);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), .04).texture;

// warm light falling from a star skylight, and a cool bounce from the tiles
const sun = new THREE.DirectionalLight(0xffe2b0, 2.6); sun.position.set(-4, 7, 6); scene.add(sun);
const bounce = new THREE.DirectionalLight(0x6fc7b0, 1.1); bounce.position.set(3, -5, 4); scene.add(bounce);
scene.add(new THREE.AmbientLight(0xfff1dc, .25));

async function loadModel(url) { // a real ring model (.glb) replaces the drawn one
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const gltf = await new GLTFLoader().loadAsync(url);
  const obj = gltf.scene, box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3());
  obj.position.sub(box.getCenter(new THREE.Vector3())); const holder = new THREE.Group(); holder.add(obj);
  holder.scale.setScalar(2.3 / Math.max(size.x, size.y, size.z)); return holder;
}

/* build all rings; each gets its own materials so it can fade on its own */
const items = RINGS.map((r, k) => {
  const pivot = new THREE.Group(), spin = new THREE.Group(); pivot.add(spin);
  const model = r.build(); spin.add(model); spin.rotation.order = 'YXZ'; scene.add(pivot);
  const it = { r, k, pivot, spin, model, mats: [], userRot: new THREE.Euler(), spinY: k * 1.3 };
  const collect = () => { it.mats = []; model.traverse((o) => { if (o.isMesh) { o.material.transparent = true; it.mats.push(o.material); } }); };
  collect();
  if (r.model) loadModel(r.model).then((m) => { spin.remove(it.model); it.model = m; spin.add(m); m.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); } }); collect(); }).catch(() => {});
  return it;
});
const N = items.length;

/* glints that burst from a ring when it arrives in the middle */
const glintTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,248,225,1)'); g.addColorStop(.25, 'rgba(255,226,160,.6)'); g.addColorStop(1, 'rgba(255,226,160,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); x.fillStyle = 'rgba(255,250,235,.9)'; x.fillRect(31, 4, 2, 56); x.fillRect(4, 31, 56, 2); return new THREE.CanvasTexture(c); })();
const GL = 36, glintGeo = new THREE.BufferGeometry(), glintPos = new Float32Array(GL * 3), glintVel = new Float32Array(GL * 3);
glintGeo.setAttribute('position', new THREE.BufferAttribute(glintPos, 3));
const glintMat = new THREE.PointsMaterial({ map: glintTex, size: .34, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffe9b8 });
const glints = new THREE.Points(glintGeo, glintMat); scene.add(glints);
let glintLife = 0;
function burst(at) {
  for (let i = 0; i < GL; i++) {
    const a = Math.random() * Math.PI * 2, r = 1 + Math.random() * .4;
    glintPos.set([at.x + Math.cos(a) * r, at.y + Math.sin(a) * r, at.z + .3], i * 3);
    glintVel.set([Math.cos(a) * (.4 + Math.random()), Math.sin(a) * (.4 + Math.random()) + .3, 0], i * 3);
  }
  glintGeo.attributes.position.needsUpdate = true; glintLife = 1;
}

/* =====================================================================
   THE ARCH: where every ring sits for a given distance d from the middle
   ===================================================================== */
let W = 1, H = 1, view = { hw: 1, hh: 1, mobile: false };
const apex = new THREE.Vector3();
function layout() {
  W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; renderer.setSize(W, H, false);
  camera.aspect = W / H; camera.updateProjectionMatrix();
  const hh = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z, hw = hh * camera.aspect;
  view = { hw, hh, mobile: W < 760 };
}
// The doorway in bg/hammam-desktop.jpg, in image pixels: the middle ring hangs inside it.
const DOOR = { x: 1000, y: 595, w: 250, iw: 2000, ih: 1115 };
function doorway() {
  if (!document.body.classList.contains('has-photo')) return null;
  const sc = Math.max(W / DOOR.iw, H / DOOR.ih), ox = (W - DOOR.iw * sc) / 2, oy = (H - DOOR.ih * sc) / 2;
  const sy = oy + DOOR.y * sc * 1.04 - (H * .02), wpx = DOOR.w * sc * 1.04;            // the photo is shown at scale 1.04
  const toWorld = (px) => px / H * 2 * view.hh;
  return { y: view.hh * .1 + (.5 - sy / H) * 2 * view.hh, w: toWorld(wpx) };
}
function place(d) {
  const { hw, hh, mobile } = view, door = doorway();
  const span = mobile ? 1.7 : 2.6;                       // how many rings fit along the arch
  const R = hw * (mobile ? 1.05 : .9) / Math.sin(1.25);
  const th = d / span * 1.25;                            // angle along the arch
  const apexY = door ? door.y + (mobile ? hh * .1 : 0) : (mobile ? hh * .34 : hh * .3);   // on phones, lift the ring into the upper doorway, above the label
  const p = new THREE.Vector3(R * Math.sin(th), apexY - R * (1 - Math.cos(th)) * (door ? .55 : .9), -Math.abs(d) * .9);
  const near = 1 - THREE.MathUtils.smoothstep(Math.abs(d), 0, 1.4);
  const center = door ? Math.min(mobile ? .42 : .56, door.w * .7 / 2.3) : (mobile ? .5 : .6);   // fit the ring inside the doorway
  const s = center * (.62 + .38 * near);
  const fade = 1 - THREE.MathUtils.smoothstep(Math.abs(d), span - .45, span + .1);
  return { p, s, near, fade };
}

/* =====================================================================
   MOTION + STATE
   ===================================================================== */
let focus = 0, target = 0, arrived = -1, lastUser = -1e9, hoverLabel = false, t0 = performance.now();
const AUTO = 5200, wrap = (x) => ((x % N) + N) % N;
const centerIndex = () => wrap(Math.round(-target)); // rings arrive from the left: the ring at d=0 is k = -focus (mod N)
const delta = (k) => { let d = wrap(k + focus); if (d > N / 2) d -= N; return d; };

function go(step, user = true) { target += step; if (user) lastUser = performance.now(); showLabel(false); } // +1: everything travels right, the next ring arrives from the left
function goTo(k) { let d = wrap(k + target); if (d > N / 2) d -= N; if (!d) return; target -= d; lastUser = performance.now(); showLabel(false); }

/* ---------- label ---------- */
const label = document.getElementById('ring-label'), L = (s) => label.querySelector(s);
const fmt = (n) => n == null ? 'Price soon' : '$' + n;
function fillLabel(r) {
  L('.mj-metal-sign').textContent = r.sign; L('.rl-metal-name').textContent = r.metal;
  L('.rl-name').textContent = r.name; L('.rl-meaning').textContent = '“' + r.meaning + '”';
  L('.rl-desc').textContent = r.desc; L('.rl-price').textContent = fmt(r.price);
  const seal = L('.rl-seal');
  if (r.seal) { seal.hidden = false; seal.className = 'mj-seal rl-seal mj-seal-' + r.seal[0]; seal.textContent = r.seal[1]; } else seal.hidden = true;
  const add = L('.rl-add'); const sold = !!(r.seal && r.seal[0] === 'sold');
  add.disabled = sold; add.textContent = sold ? 'Sold out' : 'Add to bag'; add.dataset.name = r.name;
}
function showLabel(on) { label.classList.toggle('out', !on); }
label.addEventListener('pointerenter', () => hoverLabel = true);
label.addEventListener('pointerleave', () => hoverLabel = false);

/* ---------- dots ---------- */
const dots = document.querySelector('.lp-dots');
RINGS.forEach((r, k) => { const b = document.createElement('button'); b.className = 'lp-dot'; b.setAttribute('role', 'tab'); b.setAttribute('aria-label', r.name);
  b.innerHTML = '<svg viewBox="0 0 24 24"><use href="#star"/></svg>'; b.onclick = () => goTo(k); dots.appendChild(b); });
const setDots = (k) => dots.querySelectorAll('.lp-dot').forEach((b, i) => b.setAttribute('aria-selected', i === k));

/* ---------- buttons, keys, wheel ---------- */
document.querySelector('.lp-next').onclick = () => go(1);
document.querySelector('.lp-prev').onclick = () => go(-1);
addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); });
let wheelLock = 0;
if (!SCROLL_PAGE) canvas.addEventListener('wheel', (e) => { const v = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (Math.abs(v) < 12 || performance.now() < wheelLock) return; wheelLock = performance.now() + 700; go(v > 0 ? 1 : -1); e.preventDefault(); }, { passive: false });

/* ---------- pointer: turn the middle ring, swipe, or click a ring to call it ---------- */
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), par = { x: 0, y: 0 };
let drag = null;
function hit(e) {
  const rc = canvas.getBoundingClientRect(); mouse.set((e.clientX - rc.left) / rc.width * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1); ray.setFromCamera(mouse, camera);
  let best = null;
  for (const it of items) { if (it.fade < .2) continue; const h = ray.intersectObject(it.pivot, true)[0]; if (h && (!best || h.distance < best.d)) best = { it, d: h.distance }; }
  return best && best.it;
}
canvas.addEventListener('pointerdown', (e) => {
  const it = hit(e); canvas.setPointerCapture(e.pointerId);
  drag = { x: e.clientX, y: e.clientY, it, turning: it && Math.abs(delta(it.k)) < .3, moved: 0 };
  canvas.classList.add('dragging'); lastUser = performance.now();
});
canvas.addEventListener('pointermove', (e) => {
  par.x = e.clientX / W - .5; par.y = e.clientY / H - .5;
  document.documentElement.style.setProperty('--px', par.x.toFixed(3)); document.documentElement.style.setProperty('--py', par.y.toFixed(3));
  if (!drag) { canvas.style.cursor = hit(e) ? 'pointer' : 'grab'; return; }
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
  if (drag.turning) { drag.it.userRot.y += dx * .012; drag.it.userRot.x = THREE.MathUtils.clamp(drag.it.userRot.x + dy * .008, -1.1, 1.1); drag.x = e.clientX; drag.y = e.clientY; }
});
const endDrag = (e) => {
  if (!drag) return; canvas.classList.remove('dragging');
  const dx = e.clientX - drag.x;
  if (!drag.turning && Math.abs(dx) > 50) go(dx > 0 ? 1 : -1);                 // swipe right: rings travel right
  else if (drag.moved < 6 && drag.it && !drag.turning) goTo(drag.it.k);        // click a side ring: bring it to the middle
  drag = null; lastUser = performance.now();
};
canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);

/* ---------- add to bag ---------- */
const count = document.querySelector('.bag-count'), toast = document.querySelector('.toast');
L('.rl-add').addEventListener('click', (e) => {
  count.textContent = String(+count.textContent + 1); count.classList.add('bump'); setTimeout(() => count.classList.remove('bump'), 300);
  toast.textContent = '✶ ' + e.currentTarget.dataset.name + ' is in your bag'; toast.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => toast.classList.remove('show'), 2600);
});

/* =====================================================================
   STEAM (a soft 2D layer over the hammam)
   ===================================================================== */
const steam = document.querySelector('.hm-steam'), sx = steam.getContext('2d');
const puffs = Array.from({ length: 26 }, () => ({ x: Math.random(), y: Math.random(), r: .08 + Math.random() * .16, v: .006 + Math.random() * .012, a: .04 + Math.random() * .06, w: Math.random() * 6 }));
function drawSteam(t) {
  const w = steam.width = Math.round(innerWidth / 3), h = steam.height = Math.round(innerHeight / 3);
  sx.clearRect(0, 0, w, h);
  for (const p of puffs) {
    if (!reduced) { p.y -= p.v / 60; if (p.y < -.3) { p.y = 1.2; p.x = Math.random(); } }
    const x = (p.x + Math.sin(t * .0002 + p.w) * .04) * w, y = p.y * h, r = p.r * Math.max(w, h);
    const g = sx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,250,240,${p.a})`); g.addColorStop(1, 'rgba(255,250,240,0)');
    sx.fillStyle = g; sx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

/* =====================================================================
   LOOP
   ===================================================================== */
const hint = document.querySelector('.lp-hint');
const midBox = new THREE.Box3(); let labelTop = innerHeight * .6;
let prev = performance.now(), first = true;
function frame(now) {
  // time-based, so slow devices still move at the right speed
  const dt = Math.min(.25, (now - prev) / 1000); prev = now; const t = (now - t0) / 1000;

  // auto-advance: rest in the middle, then fly on (paused while someone is busy with a ring)
  const idle = now - lastUser > 9000 && !hoverLabel && !drag && !document.hidden && !reduced;
  if (idle && Math.abs(target - focus) < .01 && now - (frame.arrivedAt || now) > AUTO) go(1, false);

  focus += (target - focus) * (1 - Math.exp(-dt * (reduced ? 12 : 3.4)));
  if (Math.abs(target - focus) < .0005) focus = target;

  // arrival: fill the label and let it rise
  const ci = centerIndex();
  if (Math.abs(target - focus) < .06) {
    if (arrived !== target) {
      arrived = target; frame.arrivedAt = now; fillLabel(RINGS[ci]); setDots(ci);
      const c = place(0).p; if (!reduced) burst(c);
      if (now - t0 > 20000) hint.classList.add('gone');
    }
    if (label.classList.contains('out')) showLabel(true);   // a ring at rest in the middle always has its label up
  }

  // camera breathes with the pointer
  const pk = document.body.classList.contains('has-photo') ? .25 : 1;   // with the photo, the rings stay inside the doorway
  camera.position.x += (par.x * .9 * pk - camera.position.x) * .05; camera.position.y += (-par.y * .5 * pk - camera.position.y) * .05;
  camera.lookAt(0, view.hh * .1, 0);

  for (const it of items) {
    const d = delta(it.k), { p, s, near, fade } = place(d);
    it.fade = fade;
    const bob = reduced ? 0 : Math.sin(t * 1.3 + it.k * 1.7) * .06 * (1 - near * .6);
    it.pivot.position.set(p.x, p.y + bob, p.z); it.pivot.scale.setScalar(s);
    // in flight the ring tumbles; in the middle it turns to show its face and stone
    it.spinY += dt * (.9 * (1 - near) + .25 * near) * (reduced ? 0 : 1);
    if (!drag || drag.it !== it) { it.userRot.y *= .985; it.userRot.x *= .97; }
    const flightY = it.spinY, showY = Math.sin(t * .55 + it.k) * .45;
    it.spin.rotation.set(THREE.MathUtils.lerp(Math.sin(t * .7 + it.k) * .5 + .5, 1.0, near) + it.userRot.x,
                         THREE.MathUtils.lerp(flightY, showY, near) + it.userRot.y,
                         THREE.MathUtils.lerp(-d * .35, 0, near));
    it.pivot.visible = fade > .01;
    for (const m of it.mats) m.opacity = fade;
    if (near > .98) apex.copy(it.pivot.position);
  }

  // glints
  if (glintLife > 0) {
    glintLife -= dt * .8; glintMat.opacity = Math.max(0, glintLife) ** 1.5;
    for (let i = 0; i < GL * 3; i++) glintPos[i] += glintVel[i] * dt;
    glintGeo.attributes.position.needsUpdate = true;
  }

  // keep the label under the ring in the middle (desktop)
  if (!view.mobile) {
    // measure the ring in the middle and hang the label just below its lowest point
    const mid = items.find((it) => Math.abs(delta(it.k)) < .5);
    let bottomY;
    if (mid) { midBox.setFromObject(mid.pivot); bottomY = (-new THREE.Vector3(mid.pivot.position.x, midBox.min.y, midBox.max.z).project(camera).y * .5 + .5) * H; }
    else { const c = place(0); bottomY = (-new THREE.Vector3(c.p.x, c.p.y - 1.95 * c.s, c.p.z).project(camera).y * .5 + .5) * H; }
    labelTop += (Math.min(bottomY + 46, H - label.offsetHeight - 100) - labelTop) * .2;   // a clear gap below the ring
    label.style.top = labelTop + 'px';
  }

  if (heroVisible) { renderer.render(scene, camera); drawSteam(now); }
  if (first) { first = false; setTimeout(() => document.querySelector('.lp-loading').classList.add('done'), 350); }
  requestAnimationFrame(frame);
}
let heroVisible = true;
if (SCROLL_PAGE) {
  new IntersectionObserver(([e]) => { heroVisible = e.isIntersecting; }).observe(canvas);
  const onScroll = () => document.body.classList.toggle('scrolled', scrollY > innerHeight * .55);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  buildCollection();
}
layout(); addEventListener('resize', layout);
setTimeout(() => document.querySelector('.lp-loading').classList.add('done'), 3000);   // never hold people at the door: the photo shows while 3D warms up
fillLabel(RINGS[0]); setDots(0);
requestAnimationFrame(frame);

/* =====================================================================
   COLLECTION: a card per ring, rendered once by a second small renderer
   ===================================================================== */
function buildCollection() {
  const grid = document.getElementById('ring-grid'); if (!grid) return;
  grid.innerHTML = RINGS.map((r, k) => `
    <button class="rcard" data-k="${k}" aria-label="${r.name}: show it in the hammam">
      <div class="mj-arch"><canvas width="360" height="360"></canvas></div>
      <span class="rcard-name">${r.name}</span>
      <span class="rcard-meaning">${r.meaning}</span>
      <span class="rcard-meta"><span>${r.metal.replace(/^Silver · /, '')}</span><b>${fmt(r.price)}</b></span>
    </button>`).join('');
  grid.addEventListener('click', (e) => {
    const card = e.target.closest('.rcard'); if (!card) return;
    scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    setTimeout(() => goTo(+card.dataset.k), reduced ? 0 : 500);
  });
  const tr = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  tr.setSize(360, 360, false); tr.toneMapping = THREE.ACESFilmicToneMapping; tr.outputColorSpace = THREE.SRGBColorSpace;
  const ts = new THREE.Scene(), tc = new THREE.PerspectiveCamera(30, 1, .1, 50); tc.position.set(0, 0, 9);
  ts.environment = new THREE.PMREMGenerator(tr).fromScene(new RoomEnvironment(tr), .04).texture;
  const key = new THREE.DirectionalLight(0xffe2b0, 2.2); key.position.set(-4, 6, 6); ts.add(key);
  const models = RINGS.map((r) => { const m = r.build(); m.rotation.order = 'YXZ'; m.rotation.set(1.0, -.45, 0);
    const box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const holder = new THREE.Group(); m.position.sub(c); holder.add(m); holder.scale.setScalar(3.4 / Math.max(size.x, size.y)); return holder; });
  const paint = () => models.forEach((m, k) => {
    ts.add(m); tr.render(ts, tc); ts.remove(m);
    const cv = grid.querySelectorAll('.rcard canvas')[k], g = cv.getContext('2d'); g.clearRect(0, 0, 360, 360); g.drawImage(tr.domElement, 0, 0);
  });
  paint(); setTimeout(paint, 2500); setTimeout(paint, 7000);   // repaint once the stone photos have loaded
}
