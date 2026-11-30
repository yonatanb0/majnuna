// MAJNUNA — 3D rings in the maker's own style:
// sterling silver bands that are melted, folded, crumpled or brushed, blackened in the recesses,
// and raw natural stones in hand-made bezels. Stone surfaces are the real stones, cropped from her photos.
//
// Coordinates: the finger hole looks along Z, the top of the ring (where stones sit) is +Y.
// Inner radius = 1 (about 8.5 mm), so 1 unit ≈ 8.5 mm.
import * as THREE from 'three';

/* ---------------- noise (seeded Perlin) ---------------- */
function perlin(seed = 1) {
  const p = new Uint8Array(512), r = mulberry(seed);
  const base = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [base[i], base[j]] = [base[j], base[i]]; }
  for (let i = 0; i < 512; i++) p[i] = base[i & 255];
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10), lerp = (a, b, t) => a + t * (b - a);
  const grad = (h, x, y, z) => { const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); };
  return (x, y, z) => {
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255;
    x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z);
    const u = fade(x), v = fade(y), w = fade(z);
    const A = p[X] + Y, AA = p[A] + Z, AB = p[A + 1] + Z, B = p[X + 1] + Y, BA = p[B] + Z, BB = p[B + 1] + Z;
    return lerp(lerp(lerp(grad(p[AA] & 15, x, y, z), grad(p[BA] & 15, x - 1, y, z), u), lerp(grad(p[AB] & 15, x, y - 1, z), grad(p[BB] & 15, x - 1, y - 1, z), u), v),
      lerp(lerp(grad(p[AA + 1] & 15, x, y, z - 1), grad(p[BA + 1] & 15, x - 1, y, z - 1), u), lerp(grad(p[AB + 1] & 15, x, y - 1, z - 1), grad(p[BB + 1] & 15, x - 1, y - 1, z - 1), u), v), w);
  };
}
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------------- surface textures of her silver ---------------- */
// Each returns displacement (outward, in units) for a point on the band: a = angle, z = across width, n = noise fn
const SURFACES = {
  smooth: (a, z, n) => .008 * n(a * 2, z * 2, 0),
  brushed: (a, z, n) => .004 * Math.sin(a * 260 + n(a * 4, z * 3, 1) * 6) + .006 * n(a * 2, z * 2, 2),            // fine lines across the band (Layla)
  hammered: (a, z, n) => -.03 * Math.max(0, n(a * 6, z * 6, 3)) ** .7 + .006 * n(a * 2, z, 4),
  reticulated: (a, z, n) => { const r = 1 - Math.abs(n(a * 7, z * 7, 5)); return .05 * (r * r - .45) + .02 * n(a * 18, z * 18, 6); }, // melted, rippled skin (Jamaa, Luna)
  crumpled: (a, z, n) => { const f = n(a * 2.2, z * 2.2, 7), g = 1 - Math.abs(n(a * 4.5, z * 4.5, 8)); return .09 * f + .045 * (g * g * g - .3) + .012 * n(a * 16, z * 16, 9); }, // folded, crushed (Yasmina)
  satin: (a, z, n) => .006 * n(a * 2, z * 2, 0) + .0012 * n(a * 70, z * 5, 17),                                     // flat, softly brushed sheet (Alegria, Noor)
  dented: (a, z, n) => -.016 * Math.max(0, n(a * 5, z * 5, 3)) ** .8 + .004 * n(a * 2, z, 4),                     // flat plate, lightly hammered (Tigra)
  barked: (a, z, n) => -.014 * Math.abs(Math.sin(a * 150 + 3 * n(a * 2, z * 1.4, 18))) ** 4 - .006 * Math.abs(Math.sin(a * 61 + 2 * n(a * 3, z, 19))) ** 6 + .004 * n(a * 2, z * 2, 20), // deep scratched lines like bark (Layla)
  fissured: (a, z, n) => { const r = 1 - Math.abs(n(a * 4, z * 4, 14)), c = Math.max(0, (r - .84) / .16); return -.035 * c * c + .012 * n(a * 2.5, z * 2.5, 15) + .004 * n(a * 25, z * 25, 16); }, // flat face, fused cracks (Tamra)
  folded: (a, z, n) => {                                                                                            // sharp creases in a flat sheet (Sarai)
    let d = .006 * n(a * 3, z * 3, 21);
    for (const [phi, off, amp] of [[.35, .05, .06], [1.95, -.25, -.045], [-.95, .3, .04], [1.2, .5, -.03]]) { const s = a * Math.cos(phi) + z * Math.sin(phi) - off; d += amp * Math.max(0, 1 - Math.abs(s) / .28); }
    return d;
  },
};

/* ---------------- materials ---------------- */
export function silverMaterial(patina = true) {
  // patina: the band carries per-vertex color (bright on high points, blackened in recesses); bezels and wire are plain polished silver
  const m = new THREE.MeshPhysicalMaterial({ color: patina ? 0xffffff : 0xcfccc6, vertexColors: patina, metalness: 1, roughness: patina ? .3 : .22, clearcoat: patina ? 0 : .2, clearcoatRoughness: .3, envMapIntensity: patina ? .95 : 1.1 });   // no lacquer over the patina: a clear coat would reflect white over the blackened silver
  if (patina) m.onBeforeCompile = (sh) => {
    // patina is a dark, dull oxide skin, not metal: where the vertex color is dark, the surface is less metallic and rougher
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  float pat = 1.0 - smoothstep(0.03, 0.45, vColor.r);
  roughnessFactor = mix(roughnessFactor, 0.78, pat);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
  metalnessFactor = mix(metalnessFactor, 0.15, 1.0 - smoothstep(0.03, 0.45, vColor.r));`);
  };
  return m;
}
const SILVER = new THREE.Color(0xd2cfc9), PATINA = new THREE.Color(0x070706);
const texLoader = new THREE.TextureLoader();
const stoneTex = {};
function stoneMaterial(name, o = {}) {
  if (!stoneTex[name]) { const t = texLoader.load(`models/stones/${name}.jpg`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; stoneTex[name] = t; }
  // no transmission (it costs a second render of the whole scene); translucent stones get a soft inner glow instead
  return new THREE.MeshPhysicalMaterial({ map: stoneTex[name], color: o.tint ?? 0xffffff, roughness: o.matte ?? .38,   // matte = surface finish; rough = bumpiness of the stone's shape clearcoat: o.polish ?? .5, clearcoatRoughness: .2, metalness: 0, envMapIntensity: .9,
    emissiveMap: o.glow ? stoneTex[name] : null, emissive: o.glow ? 0xffffff : 0x000000, emissiveIntensity: (o.glow ?? 0) * .6, sheen: o.sheen ?? 0 });
}

/* ---------------- a sheet of silver: band or plate ----------------
   Built over angle a ∈ [a0, a1] and s ∈ [-1, 1] across the width.
   rIn(a, z): inner radius; thick: metal thickness; zr(a) → [zMin, zMax]; surface: displacement fn. */
function sheet({ a0, a1, zr, rIn, thick, surface, n, oxid = .8, nu = 260, nv = 64, rough = 0, blotch = 0, rim = 0 }) {
  const pos = [], col = [], idx = [];
  const grid = (outer) => {
    const base = pos.length / 3;
    for (let i = 0; i <= nu; i++) {
      const a = a0 + (a1 - a0) * i / nu, [zm, zM] = zr(a);
      for (let j = 0; j <= nv; j++) {
        const s = j / nv, z = zm + (zM - zm) * s;
        const edge = Math.min(s, 1 - s, i / nu * (a1 - a0) * 3, (1 - i / nu) * (a1 - a0) * 3);      // 0 at the edges
        const d = outer ? surface(a, z, n) * Math.min(1, edge * 8 + .25) + rim * Math.max(0, 1 - edge / .07) : rough * n(a * 9, z * 9, 11);
        const r = rIn(a, z) + (outer ? thick + d : d);
        pos.push(Math.sin(a) * r, Math.cos(a) * r, z);
        // patina: dark in the recesses and along the cut edges, bright on the high points
        let k = outer ? THREE.MathUtils.clamp(-d * 14 + .35 + (edge < .04 ? .35 : 0), 0, 1) * oxid : .5 * oxid;
        k *= .55 + .45 * (0.5 + 0.5 * n(a * 3, z * 3, 12));
        if (outer && blotch) {   // fire-scale: dark clouds burned into the silver
          const wa = a + .35 * n(a * 5, z * 5, 27), wz = z + .5 * n(a * 4, z * 4, 28);              // warped: feathery streaks, not spots
          const bl = THREE.MathUtils.smoothstep(n(wa * 3.2 + 7, wz * 1.6, 13) + .45 * n(wa * 14, wz * 7, 23), -.25, .3);
          k = Math.max(k, bl * blotch * (.7 + .3 * n(a * 24, z * 24, 24)));
        }
        const c = SILVER.clone().lerp(PATINA, THREE.MathUtils.smoothstep(k, .1, .62)); col.push(c.r, c.g, c.b);   // decisive: burned areas go black, clean silver stays bright
      }
    }
    return base;
  };
  const O = grid(true), I = grid(false), W = nv + 1;
  const quad = (a, b, c, d, flip) => flip ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c);
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const o = O + i * W + j, q = I + i * W + j;
    quad(o, o + 1, o + W, o + W + 1, false); quad(q, q + 1, q + W, q + W + 1, true);
  }
  for (let i = 0; i < nu; i++) { // the two long edges
    quad(O + i * W, I + i * W, O + (i + 1) * W, I + (i + 1) * W, false);
    quad(O + i * W + nv, I + i * W + nv, O + (i + 1) * W + nv, I + (i + 1) * W + nv, true);
  }
  for (let j = 0; j < nv; j++) { // the two ends
    quad(O + j, O + j + 1, I + j, I + j + 1, false);
    quad(O + nu * W + j, O + nu * W + j + 1, I + nu * W + j, I + nu * W + j + 1, true);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/* ---------------- a stone in its bezel ---------------- */
function outline({ w, h, sq = 2.4, irr = .06, seed = 3 }) {
  const n = perlin(seed);
  return (phi) => {
    const c = Math.cos(phi), s = Math.sin(phi);
    const k = 1 + irr * n(c * 1.6 + 5, s * 1.6 + 5, .5);
    return [Math.sign(c) * Math.abs(c) ** (2 / sq) * w / 2 * k, Math.sign(s) * Math.abs(s) ** (2 / sq) * h / 2 * k];
  };
}
function shapeFrom(fn, grow = 0, seg = 72) {
  const sh = new THREE.Shape();
  for (let i = 0; i <= seg; i++) {
    const phi = i / seg * Math.PI * 2, [x, y] = fn(phi), L = Math.hypot(x, y) || 1;
    const X = x + x / L * grow, Y = y + y / L * grow; i ? sh.lineTo(X, Y) : sh.moveTo(X, Y);
  }
  return sh;
}
function stoneGeometry(fn, { dome = .16, rough = 0, seed = 9, w, h }) {
  const n = perlin(seed), R = 18, S = 72, pos = [], uv = [], idx = [];
  for (let i = 0; i <= R; i++) for (let j = 0; j <= S; j++) {
    const rho = i / R, phi = j / S * Math.PI * 2, [x, y] = fn(phi);
    const X = x * rho * .97, Y = y * rho * .97;
    const zz = dome * Math.pow(Math.max(0, 1 - rho * rho), .55) + rough * n(X * 6, Y * 6, 1) * (1 - rho * .6) + .02;
    pos.push(X, Y, zz); uv.push(X / w + .5, Y / h + .5);
  }
  for (let i = 0; i < R; i++) for (let j = 0; j < S; j++) { const a = i * (S + 1) + j, b = a + S + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
function setting(st, metal) {
  // st: { tex, w, h, sq, irr, dome, rough, bezel, wall, polish, glow, balls, tilt, spin }
  const grp = new THREE.Group(), fn = outline(st), wall = st.wall ?? .045, hgt = st.bezel ?? .12;
  const ring = shapeFrom(fn, wall); ring.holes.push(shapeFrom(fn, 0));
  const bez = new THREE.Mesh(new THREE.ExtrudeGeometry(ring, { depth: hgt, bevelEnabled: true, bevelThickness: .012, bevelSize: .01, bevelSegments: 2, curveSegments: 72 }), metal);
  const floor = new THREE.Mesh(new THREE.ExtrudeGeometry(shapeFrom(fn, wall * .6), { depth: .03, bevelEnabled: false, curveSegments: 72 }), metal);
  const stone = new THREE.Mesh(stoneGeometry(fn, st), stoneMaterial(st.tex, st));
  stone.position.z = hgt * .45;
  grp.add(floor, bez, stone);
  if (st.balls) for (let i = 0; i < st.balls; i++) { // silver balls on short posts around the bezel (Narkisa)
    const phi = i / st.balls * Math.PI * 2 + Math.PI / 4, [x, y] = fn(phi), L = Math.hypot(x, y);
    const b = new THREE.Mesh(new THREE.SphereGeometry(.055, 18, 12), metal); b.position.set(x + x / L * .13, y + y / L * .13, hgt * .7);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, .14, 8), metal); post.position.set(x + x / L * .07, y + y / L * .07, hgt * .55); post.rotation.z = Math.atan2(y, x) + Math.PI / 2; post.rotation.x = Math.PI / 2 * 0;
    post.lookAt(new THREE.Vector3(x * 3, y * 3, hgt * .55)); post.rotateX(Math.PI / 2);
    grp.add(b, post);
  }
  return grp;
}
// place a group on the band surface: angle a, across-width z, lifted along the surface normal
function mountAt(obj, { a = 0, z = 0, r = 1.12, lift = 0, tilt = 0, spin = 0 }) {
  const holder = new THREE.Group(), n = new THREE.Vector3(Math.sin(a), Math.cos(a), 0);
  holder.position.copy(n).multiplyScalar(r + lift).setZ(z);
  holder.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);   // the bezel's +Z faces out of the band
  obj.rotation.z = spin; obj.rotation.x = tilt;
  holder.add(obj); return holder;
}

/* ---------------- the ring builder ---------------- */
export function buildRing(spec) {
  const band = silverMaterial(true), metal = silverMaterial(false), grp = new THREE.Group(), n = perlin(spec.seed ?? 7);
  const b = spec.band, thick = b.thick ?? .09, surface = SURFACES[b.surface ?? 'smooth'];
  const gap = b.gap ?? 0, a0 = Math.PI + gap / 2 - Math.PI * 2, a1 = Math.PI - gap / 2;   // gap sits at the back (a = π)
  const wF = b.front, wB = b.back ?? b.front, irr = b.edge ?? .02;
  const width = (a) => wB + (wF - wB) * Math.pow((1 + Math.cos(a)) / 2, b.taper ?? 1.4);
  const rag = b.ragged ?? 0;   // torn, jagged edges
  const zr = (a) => { const w = width(a) / 2; return [-w * (1 + irr * n(a * 3, 0, 20) * 4) - rag * Math.abs(n(a * 26, 3, 25)) + (b.shift ?? 0) * Math.sin(a), w * (1 + irr * n(a * 3, 9, 21) * 4) + rag * Math.abs(n(a * 26, 12, 26)) + (b.shift ?? 0) * Math.sin(a)]; };
  const rIn = () => 1;

  if (b.wires) { // a band of separate round wires (Narkisa)
    for (let k = 0; k < b.wires; k++) {
      const z0 = (k - (b.wires - 1) / 2) * (b.spacing ?? .16), pts = [];
      for (let i = 0; i <= 120; i++) { const a = i / 120 * Math.PI * 2, r = 1.04 + .01 * n(a * 2, k, 30); pts.push(new THREE.Vector3(Math.sin(a) * r, Math.cos(a) * r, z0 + .02 * n(a * 3, k, 31))); }
      grp.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 200, .045, 10, true), metal));
    }
  } else {
    grp.add(new THREE.Mesh(sheet({ a0, a1, zr, rIn, thick, surface, n, oxid: b.oxid ?? .8, rough: b.innerRough ?? 0, blotch: b.blotch ?? 0 }), band));
  }
  const outerR = (a, z) => 1 + thick + (b.wires ? -thick + .05 : surface(a, z, n));

  // extra plates laid over the band (Tigra, Sarai, Luna's step)
  for (const p of spec.plates ?? []) {
    const pn = perlin(p.seed ?? 40), ps = SURFACES[p.surface ?? b.surface ?? 'smooth'];
    let pzr, pa0 = p.a0, pa1 = p.a1;
    if (p.poly) {   // a cut shape: [[angle, zMin, zMax], ...] joined by straight cuts
      pa0 = p.poly[0][0]; pa1 = p.poly[p.poly.length - 1][0];
      pzr = (a) => { let i = 0; while (i < p.poly.length - 2 && a > p.poly[i + 1][0]) i++; const [A, z0, z1] = p.poly[i], [B, w0, w1] = p.poly[i + 1], t = (a - A) / (B - A);
        return [z0 + (w0 - z0) * t + .015 * pn(a * 9, 1, 1), z1 + (w1 - z1) * t + .015 * pn(a * 9, 2, 2)]; };
    } else pzr = (a) => { const t = (a - p.a0) / (p.a1 - p.a0); return [p.z0 + (p.slant ?? 0) * t + .05 * pn(a * 4, 1, 1), p.z1 + (p.slant ?? 0) * t + .05 * pn(a * 4, 2, 2)]; };
    grp.add(new THREE.Mesh(sheet({ a0: pa0, a1: pa1, zr: pzr, rIn: (a, z) => 1 + thick + (p.lift ?? .02), thick: p.thick ?? .06, surface: ps, n: pn, oxid: p.oxid ?? b.oxid ?? .8, nu: 150, nv: 56, blotch: p.blotch ?? 0, rim: p.rim ?? 0 }), band));
  }

  // stones in bezels
  for (const st of spec.stones ?? []) {
    const r = outerR(st.a ?? 0, st.z ?? 0);
    grp.add(mountAt(setting(st, metal), { a: st.a ?? 0, z: st.z ?? 0, r, lift: st.lift ?? -.01, tilt: st.tilt ?? 0, spin: st.spin ?? 0 }));
  }
  // flat silver tabs standing up past the band's edge (Layla)
  for (const tb of spec.tabs ?? []) {
    const s = new THREE.Shape(), w = tb.w / 2, h = tb.h / 2, c = Math.min(w, h) * .5;
    s.moveTo(-w + c, -h); s.lineTo(w - c, -h); s.quadraticCurveTo(w, -h, w, -h + c); s.lineTo(w * 1.1, h - c); s.quadraticCurveTo(w, h, w - c, h); s.lineTo(-w + c, h * .92); s.quadraticCurveTo(-w, h, -w, h - c); s.lineTo(-w, -h + c); s.quadraticCurveTo(-w, -h, -w + c, -h);
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: tb.thick ?? .05, bevelEnabled: true, bevelThickness: .01, bevelSize: .01, bevelSegments: 2 }), metal);
    grp.add(mountAt(m, { a: tb.a, z: tb.z, r: outerR(tb.a, 0), lift: -.03, spin: tb.spin ?? 0 }));
  }
  // silver granules (Alegria)
  for (const g of spec.granules ?? []) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(g.r ?? .06, 20, 14), metal);
    grp.add(mountAt(m, { a: g.a, z: g.z, r: outerR(g.a, g.z), lift: (g.r ?? .06) * .6 }));
  }
  // melted silver drips running across the band, each ending in a drop (Noor)
  for (const d of spec.drips ?? []) {
    const r = outerR(d.a, d.z0) + .03, pts = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12, z = d.z0 + (d.z1 - d.z0) * t, a = d.a + .03 * Math.sin(t * 5 + d.a * 9); pts.push(new THREE.Vector3(Math.sin(a) * (r + .01 * t), Math.cos(a) * (r + .01 * t), z)); }
    grp.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, d.w ?? .03, 8, false), metal));
    const drop = new THREE.Mesh(new THREE.SphereGeometry((d.w ?? .03) * 2, 16, 12), metal); drop.position.copy(pts[12]); grp.add(drop);
    if (d.both) { const top = new THREE.Mesh(new THREE.SphereGeometry((d.w ?? .03) * 1.7, 16, 12), metal); top.position.copy(pts[0]); grp.add(top); }
  }
  return grp;
}

/* =====================================================================
   HER RINGS — read from the photos in /Rings. Sizes are estimates from the photos.
   ===================================================================== */
export const HER_RINGS = [
  { id: 'jamaa', name: 'Jamaa', meaning: 'together', material: 'Silver · black & gold stone',
    desc: 'A wide band of melted, rippled silver holding a dark stone veined with gold, like night with a few lit windows.',
    spec: { seed: 3, band: { front: 1.25, back: .38, surface: 'reticulated', oxid: .7, edge: .03, blotch: .3 },
      stones: [{ tex: 'jamaa', w: .92, h: .86, sq: 2.6, irr: .05, dome: .1, a: 0, z: 0 }] } },
  { id: 'alegria', name: 'Alegria', meaning: 'joy', material: 'Silver · grey sea stone',
    desc: 'A wide open band of satin silver, a soft grey stone that fills it edge to edge, and two small drops of silver.',
    spec: { seed: 5, band: { front: 1.35, back: 1.1, surface: 'satin', oxid: .3, gap: .45, edge: .008 },
      stones: [{ tex: 'alegria', w: .8, h: 1.12, sq: 2.0, irr: .16, dome: .05, a: -.04, z: 0, spin: .3, polish: .05, matte: .65, tint: 0x8c8884, wall: .06, bezel: .12 }],
      granules: [{ a: .5, z: .13, r: .085 }, { a: .47, z: -.11, r: .075 }] } },
  { id: 'layla', name: 'Layla', meaning: 'night', material: 'Silver · speckled raw stone',
    desc: 'Silver scratched like tree bark, a speckled raw stone rising from one end, and a thin blade of silver from the other.',
    spec: { seed: 11, band: { front: .8, back: .62, surface: 'barked', oxid: .5, gap: .4 },
      stones: [{ tex: 'layla', w: .56, h: .5, sq: 2.2, irr: .12, dome: .14, rough: .03, a: -.24, z: -.58, lift: 0, polish: 0, sheen: .4, bezel: .1 }],
      tabs: [{ a: .24, z: -.5, w: .13, h: .55, thick: .05 }] } },
  { id: 'luna', name: 'Luna', meaning: 'the moon', material: 'Silver · banded red stone',
    desc: 'A broad cuff, blackened and molten at the edges, with a banded stone held in a square window.',
    spec: { seed: 17, band: { front: 1.35, back: .8, surface: 'reticulated', oxid: 1, gap: .45, edge: .04, blotch: .6, ragged: .03 },
      plates: [{ a0: -.75, a1: -.25, z0: -.55, z1: .2, slant: .1, surface: 'reticulated', thick: .05, lift: .015, oxid: 1, blotch: .6 }],
      stones: [{ tex: 'luna', w: .56, h: .86, sq: 6, irr: .04, dome: .05, a: 0, z: .02, bezel: .1 }] } },
  { id: 'narkisa', name: 'Narkisa', meaning: 'the narcissus', material: 'Silver · spotted stone',
    desc: 'Two fine wires carry a wide spotted stone, guarded by four silver drops at its corners.',
    spec: { seed: 23, band: { front: .4, wires: 2, spacing: .2 },
      stones: [{ tex: 'narkisa', w: .92, h: .98, sq: 2.3, irr: .07, dome: .14, a: 0, z: 0, balls: 4, bezel: .14 }] } },
  { id: 'noor', name: 'Noor', meaning: 'light', material: 'Silver · green raw crystal',
    desc: 'A raw green crystal standing among rods of melted silver, each ending in a drop, as if the band had caught the light and run.',
    spec: { seed: 29, band: { front: .75, back: .6, surface: 'satin', oxid: .3 },
      stones: [{ tex: 'noor', w: .34, h: .62, sq: 2, irr: .22, dome: .16, rough: .04, a: 0, z: .02, polish: .6, glow: .25 }],
      drips: [{ a: -.37, z0: .48, z1: -.5, w: .03, both: true }, { a: -.29, z0: .62, z1: -.62, w: .034, both: true }, { a: -.21, z0: .4, z1: -.7, w: .03, both: true },
              { a: .2, z0: .55, z1: -.66, w: .032, both: true }, { a: .28, z0: .44, z1: -.52, w: .03, both: true }, { a: .36, z0: .6, z1: -.42, w: .028, both: true },
              { a: -.07, z0: -.36, z1: -.68, w: .026, both: true }, { a: .07, z0: -.38, z1: -.6, w: .026, both: true }] } },
  { id: 'sarai', name: 'Sarai', meaning: 'my princess', material: 'Silver · yellow-green & black stone',
    desc: 'A shield of silver folded flat with sharp creases and burned dark, and a yellow-green stone set at its shoulder.',
    spec: { seed: 31, band: { front: .8, back: .5, surface: 'satin', oxid: .55, blotch: .3 },
      plates: [{ poly: [[-.78, -.22, .18], [-.5, -.82, .42], [.0, -.92, .52], [.32, -.55, .4], [.46, -.25, .2]], surface: 'folded', thick: .07, lift: .03, oxid: .7, blotch: .85, rim: .01 }],
      stones: [{ tex: 'sarai', w: .62, h: .95, sq: 2, irr: .08, dome: .12, a: .52, z: .22, spin: -.5, lift: .12, polish: .5, bezel: .14 }] } },
  { id: 'tamra', name: 'Tamra', meaning: 'the date palm', material: 'Silver · smoky stone',
    desc: 'A wide face of fused silver, cracked and scorched like palm bark, and a thin smoky stone rising from its torn top edge.',
    spec: { seed: 37, band: { front: 1.55, back: .9, surface: 'fissured', oxid: .85, edge: .03, ragged: .06, blotch: .9, gap: .3 },
      stones: [{ tex: 'tamra', w: .42, h: .8, sq: 2.2, irr: .15, dome: .06, a: .3, z: -.98, lift: 0, polish: .7, glow: .3, bezel: .1 }] } },
  { id: 'tigra', name: 'Tigra', meaning: 'the tigress', material: 'Silver',
    desc: 'Flat plates of silver with folded rims, laid over each other like a buckle and burned bronze and black.',
    spec: { seed: 41, band: { front: 1.25, back: .9, surface: 'satin', oxid: .5, gap: .35, blotch: .35 },
      plates: [{ poly: [[-.78, -.55, .5], [-.05, -.6, .55]], surface: 'dented', thick: .06, lift: .02, rim: .05, oxid: .9, blotch: .85, seed: 3 },
               { poly: [[-.62, -.34, .26], [-.2, -.42, .33]], surface: 'satin', thick: .05, lift: .1, rim: .03, oxid: .7, blotch: .65, seed: 5 },
               { poly: [[.0, -.42, .42], [.56, -.38, .38]], surface: 'satin', thick: .06, lift: .06, rim: .06, oxid: .6, blotch: .5, seed: 8 },
               { poly: [[.12, -.26, .2], [.46, -.2, .18]], surface: 'dented', thick: .05, lift: .14, rim: .03, oxid: .6, blotch: .4, seed: 9 }] } },
  { id: 'yasmina', name: 'Yasmina', meaning: 'jasmine', material: 'Silver · honey stone',
    desc: 'A slim band with crumpled, petal-like edges and one small honey-colored stone at its heart.',
    spec: { seed: 43, band: { front: .62, back: .42, surface: 'crumpled', oxid: .8, edge: .09, ragged: .03 },
      stones: [{ tex: 'yasmina', w: .36, h: .34, sq: 2.6, irr: .1, dome: .1, a: 0, z: 0, polish: .6 }] } },
];
