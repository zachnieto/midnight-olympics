// The bar-crawl street: geometry, buildings, props and the city around it. board.js handles camera, pieces and dice.
import { nye } from './midnight.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { CATS } from './challenges.js';
import { STEP, GAP, FORK, layout } from './logic.js';
const RISE = 2.4, BASE = -1.5, V = (x, y, z) => new THREE.Vector3(x, y, z), smooth = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, rnd = (a, b) => a + Math.random() * (b - a);
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export const FONT = '"Avenir Next Condensed","Arial Narrow",Arial,sans-serif';
export const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .6, ...o });
export const glow = (color, o = {}) => new THREE.MeshBasicMaterial({ color, ...o });
const neon = (color, k = .9) => mat(color, { emissive: color, emissiveIntensity: k, roughness: .4 });

// Point on main street, u measured in spaces.
export function mainAt(L, u) {
  let s = u * STEP; const z0 = (L.rows - 1) * GAP / 2, seg = L.width + L.turn; const r = Math.min(L.rows - 1, Math.max(0, Math.floor(s / seg))); s -= r * seg;
  const dir = r % 2 ? -1 : 1, x0 = -dir * L.width / 2, z = z0 - r * GAP, y = r * RISE;
  if (s <= L.width || r === L.rows - 1) return V(x0 + dir * s, y, z);
  const a = (s - L.width) / (GAP / 2); return V(dir * (L.width / 2 + Math.sin(a) * GAP / 2), y + RISE * smooth(a / Math.PI), z - GAP / 2 + Math.cos(a) * GAP / 2);
}
// Point in a back alley, k from 0 (fork) to 1 (rejoin).
export function alleyAt(L, f, k) {
  const p = mainAt(L, f).lerp(mainAt(L, f + FORK), k), i = L.forks.indexOf(f);
  p.y = i * RISE + RISE * smooth(k / .72); p.x += Math.sin(k * Math.PI * 2) * .7; return p;
}
const alleyOf = (L, pos) => L.forks.find(f => pos > f && pos < f + FORK);
export function cellPos(L, c) {
  if (c.alley) { const f = alleyOf(L, c.pos); if (f != null) return alleyAt(L, f, (c.pos - f) / FORK); }
  return mainAt(L, c.pos);
}

function ribbon(pts, w, base) { // solid road: top surface plus skirts down to base
  const pos = [], idx = [], n = pts.length;
  pts.forEach((p, i) => { const t = pts[Math.min(n - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]); t.y = 0; t.normalize(); const nx = -t.z * w / 2, nz = t.x * w / 2;
    pos.push(p.x - nx, p.y, p.z - nz, p.x + nx, p.y, p.z + nz, p.x - nx, base, p.z - nz, p.x + nx, base, p.z + nz);
    if (i < n - 1) { const a = i * 4, b = a + 4; idx.push(a, a + 1, b, a + 1, b + 1, b, a, b, a + 2, b, b + 2, a + 2, a + 1, a + 3, b + 1, b + 1, a + 3, b + 3); } });
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g = g.toNonIndexed(); g.computeVertexNormals(); return g;
}
const offset = (pts, off, y) => pts.map((p, i) => { const t = pts[Math.min(pts.length - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]); t.y = 0; t.normalize(); return V(p.x - t.z * off, p.y + y, p.z + t.x * off); });
const tube = (pts, r, seg) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, 6);

// Box with windows that keep a constant real-world size (UVs scaled by dimensions).
function towerGeo(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [0, 0], [0, 0], [w, h], [w, h]], ox = Math.floor(Math.random() * 8) / 8, oy = Math.floor(Math.random() * 8) / 8;
  for (let i = 0; i < 24; i++) { const [a, b] = dims[i >> 2]; uv.setXY(i, ox + uv.getX(i) * Math.round(a / 1.1) / 8, oy + uv.getY(i) * Math.round(b / 1.3) / 8); }
  return g;
}

export function buildCity(b) {
  const L = layout(b.len), G = new THREE.Group(), tiles = {}, tick = [], lifeTick = [], signsUp = [], venues = {}, life = new THREE.Group(); G.add(life);
  const add = (g, m, x = 0, y = 0, z = 0, p = G) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = !m.isMeshBasicMaterial; o.receiveShadow = true; p.add(o); return o; };
  const bx = (w, h, d) => new THREE.BoxGeometry(w, h, d), rb = (w, h, d, r = .15) => new RoundedBoxGeometry(w, h, d, 3, r), cy = (a, c, h, n = 24) => new THREE.CylinderGeometry(a, c, h, n);
  const z0 = (L.rows - 1) * GAP / 2, hx = L.width / 2;

  // ---- terraces, plazas, roads
  const pave = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = `rgba(60,30,110,${.08 + Math.random() * .16})`; g.fillRect(x * 32 + (y % 2) * 16 + 1, y * 32 + 1, 30, 30); } }); pave.wrapS = pave.wrapT = THREE.RepeatWrapping; pave.repeat.set(.16, .16);
  const topMat = c => mat(c, { map: pave, roughness: .85 });
  const worldUV = g => { const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) Math.abs(n.getY(i)) > .5 ? u.setXY(i, p.getX(i), p.getZ(i)) : u.setXY(i, p.getX(i) + p.getZ(i), p.getY(i)); return g; };
  const TER = ['#4b3f9e', '#5a43a6', '#6a47ae', '#7a4bb6'];
  for (let r = 0; r < L.rows; r++) {
    const front = z0 - r * GAP + 3, last = r === L.rows - 1, back = last ? front - 14 : front - GAP, y = r * RISE - .06;
    add(worldUV(bx(L.width + 6, y - BASE, front - back)), topMat(TER[r]), 0, (y + BASE) / 2, (front + back) / 2);
    add(bx(L.width + 6.1, .14, .14), glow('#ff6fc1'), 0, y - .02, front + .04); // neon lip
    if (!last) { const d = r % 2 ? -1 : 1, g = worldUV(cy(11.6, 11.8, y - BASE, 48)); add(g, topMat(TER[r]), d * hx, (y + BASE) / 2 - .02, z0 - r * GAP - GAP / 2); }
  }
  const main = Array.from({ length: b.len * 8 + 1 }, (_, i) => mainAt(L, i / 8).add(V(0, .04, 0)));
  add(ribbon(main, 3.9, BASE), mat('#3a345c', { side: THREE.DoubleSide, roughness: .55, metalness: .15 }));
  [-1.98, 1.98].forEach(o => add(tube(offset(main, o, .05), .08, main.length), glow('#ffcf6e')));
  const dash = []; for (let u = .5; u < b.len; u++) [-.17, .17].forEach(k => { const p = mainAt(L, u + k), q = mainAt(L, u + k + .02), g = bx(.42, .03, .14); g.rotateY(-Math.atan2(q.z - p.z, q.x - p.x)); g.translate(p.x, p.y + .08, p.z); dash.push(g); }); add(mergeGeometries(dash), glow('#d9ccff'));
  const alleyGlow = {}; b.forks.forEach(f => {
    const pts = Array.from({ length: 41 }, (_, i) => alleyAt(L, f, i / 40).add(V(0, .09, 0))), m = glow('#ff3d71'); alleyGlow[f] = m;
    add(ribbon(pts.slice(3, 38), 2.8, BASE), mat('#6b1d49', { side: THREE.DoubleSide }));
    [-1.42, 1.42].forEach(o => add(tube(offset(pts.slice(4, 37), o, .07), .08, 60), m));
    const a = alleyAt(L, f, .16), arch = new THREE.Group(); arch.position.copy(a); G.add(arch); // arch over the alley entrance
    [-1.6, 1.6].forEach(x => add(cy(.12, .14, 3, 10), mat('#2a1636'), x, 1.5, 0, arch)); add(new THREE.PlaneGeometry(3.7, .95), glow('#fff', { map: textSign('BACK ALLEY', '#ff5c8a', 512, 132) }), 0, 3, .05, arch); add(bx(3.8, 1.05, .1), mat('#1a0c22'), 0, 3, -.03, arch);
  });

  // ---- spaces
  const iconTex = (t, col) => canvasTex(256, 256, g => { const R = g.createRadialGradient(128, 110, 20, 128, 128, 140); R.addColorStop(0, '#fff'); R.addColorStop(.6, col); R.addColorStop(1, col); g.fillStyle = R; g.fillRect(0, 0, 256, 256); g.lineWidth = 12; g.strokeStyle = '#fff'; g.beginPath(); g.arc(128, 128, 114, 0, 7); g.stroke(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#150d2c'; g.font = `900 ${t.length > 2 ? 64 : 140}px ${FONT}`; g.fillText(t, 128, 138); });
  const icons = {};
  const pad = (c, type) => {
    const col = CATS[type]?.color ?? '#ffe7b0', tx = icons[type] ??= iconTex(CATS[type]?.icon ?? (type === 'start' ? 'START' : 'END'), col), p = cellPos(L, c), r = c.alley ? 1.15 : 1.55;
    const side = mat(col, { emissive: col, emissiveIntensity: .35 }), top = new THREE.MeshStandardMaterial({ map: tx, roughness: .45, emissive: '#fff', emissiveMap: tx, emissiveIntensity: .3 });
    const h = new THREE.Group(), m = add(cy(r, r + .1, .26, 40), [side, top, side], 0, .13, 0, h); m.rotation.y = Math.PI / 2; h.position.copy(p); h.position.y += .06; G.add(h); tiles[c.pos + (c.alley ? 'a' : '')] = m;
    if (c.alley) { const f = alleyOf(L, c.pos), k = (c.pos - f) / FORK, q = alleyAt(L, f, k + .03).sub(alleyAt(L, f, k - .03)); h.rotation.x = Math.atan2(q.y, -q.z); h.position.y += .08; }
  };
  b.types.forEach((t, i) => pad({ pos: i, alley: false }, t)); Object.entries(b.alleys).forEach(([p, t]) => pad({ pos: +p, alley: true }, t));

  // ---- venue buildings
  const winTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { if (Math.random() < .45) continue; g.fillStyle = ['#ffd890', '#ffd890', '#ffb8dc', '#a8dcff', '#fff3cf'][Math.random() * 5 | 0]; g.globalAlpha = rnd(.45, 1); g.fillRect(x * 32 + 8, y * 32 + 7, 17, 19); g.globalAlpha = 1; } }); winTex.wrapS = winTex.wrapT = THREE.RepeatWrapping;
  const brick = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#b9b0c9'; g.fillRect(0, 0, w, h); for (let y = 0; y < 16; y++) for (let x = -1; x < 8; x++) { g.fillStyle = `hsl(${rnd(250, 290)},12%,${rnd(80, 100)}%)`; g.fillRect(x * 32 + (y % 2) * 16 + 1, y * 16 + 1, 30, 14); } }); brick.wrapS = brick.wrapT = THREE.RepeatWrapping;
  const signs = {}; const signFor = type => signs[type] ??= textSign((CATS[type]?.venue ?? 'THE STREET').toUpperCase(), CATS[type]?.color ?? '#ffe7b0', 512, 180);
  const win = (g, x, y, z, w = .7, h = .8, c = '#ffdf9e') => { add(bx(w + .14, h + .14, .08), mat('#1c1236'), x, y, z, g); add(bx(w, h, .1), glow(c), x, y, z + .02, g); };
  const door = (g, z, c = '#ffe3a8', w = .9) => { add(bx(w + .2, 1.5, .1), mat('#1c1236'), 0, .75, z, g); add(bx(w, 1.36, .12), glow(c), 0, .7, z + .02, g); };
  const awn = (g, y, z, w, c) => { const n = Math.round(w / .5); for (let i = 0; i < n; i++) { const s = add(bx(w / n, .1, 1), mat(i % 2 ? '#fff6ea' : c), -w / 2 + (i + .5) * w / n, y, z, g); s.rotation.x = .42; } };
  const board = (g, type, y, z, w = 4) => { const h = w * 180 / 512, s = new THREE.Group(); s.position.set(0, y, z); g.add(s); add(rb(w + .2, h + .2, .22, .08), mat('#150b28'), 0, 0, -.13, s); signsUp.push(add(new THREE.PlaneGeometry(w, h), glow('#fff', { map: signFor(type) }), 0, 0, 0, s)); return s; };
  // what each building does when a team lands on it: k runs 0 to 1, s rises and falls
  const act = (g, f) => { g.userData.act = k => f(Math.sin(k * Math.PI), k); };
  const brickMat = c => mat(c, { map: brick });
  const pots = [];
  const VENUE = {
    start(g) { add(rb(4, 9, 3), brickMat('#e8c48a'), 0, -1.6, 0, g); door(g, 1.52); win(g, -1.3, 1.5, 1.5); win(g, 1.3, 1.5, 1.5); awn(g, 2.35, 1.95, 4, '#ff4f9a'); board(g, 'start', 3.7, 1.2); },
    event(g, c) { add(cy(2.1, 2.2, 8.6, 32), mat('#c8791f'), 0, -1.7, -.2, g); for (let i = -2; i <= 2; i++) { const a = i * .5, m = add(bx(.6, 1.5, .2), glow('#fff0b8'), Math.sin(a) * 2.13, 1, Math.cos(a) * 2.13 - .2, g); m.rotation.y = a; } add(cy(2.35, 2.35, .3, 32), neon(c, .6), 0, 2.65, -.2, g); const dome = add(new THREE.SphereGeometry(2.05, 28, 12, 0, 7, 0, Math.PI / 2), mat('#ffd36b', { metalness: .5, roughness: .3 }), 0, 2.8, -.2, g); add(cy(1.9, 1.9, .1, 28), glow('#fff3b0'), 0, 2.86, -.2, g); act(g, s => { dome.position.y = 2.8 + s * 1.5; }); board(g, 'event', 3.35, 2.25, 3.6); for (const x of [-1.9, 1.9]) { add(cy(.04, .04, 2.4, 6), mat('#eee'), x, 4, -.4, g); const f = add(bx(.9, .5, .04), neon(x < 0 ? '#ff3d5a' : '#2fa8ff', .5), x + .46, 4.9, -.4, g); tick.push(T => { f.rotation.y = Math.sin(T * 3 + x) * .35; }); } },
    solo(g, c) { add(rb(3.9, 9, 2.8), mat('#1d2f6b'), 0, -1.6, 0, g); [0, 1, 2].forEach(i => add(bx(4, .1, 2.9), glow(['#31c9ff', '#ff4fd0', '#ffe03d'][i]), 0, 1.9 + i * .28, 0, g)); door(g, 1.42, '#9ff0ff', 1.2); win(g, -1.35, .95, 1.4, .7, 1.1, '#ff4fd0'); win(g, 1.35, .95, 1.4, .7, 1.1, '#ffe03d'); board(g, 'solo', 3.5, 1.35, 3.5); const s = new THREE.Group(); s.position.set(0, 4.1, -.3); g.add(s); add(cy(.13, .13, 1.5, 12), mat('#ddd'), 0, .75, 0, s); add(new THREE.SphereGeometry(.55, 20, 14), neon('#ff3d5a', .5), 0, 1.7, 0, s); tick.push(T => { s.rotation.z = Math.sin(T * 2.2) * .35; }); act(g, k => s.scale.setScalar(1 + k * .8)); void c; },
    dare(g, c) { add(rb(3.3, 10.4, 2.8), brickMat('#5b2346'), 0, -1, 0, g); door(g, 1.42, '#ff5c7d'); win(g, -1.1, 2.3, 1.4, .55, .8, '#ff9db4'); win(g, 1.1, 2.3, 1.4, .55, .8, '#ff9db4'); const sg = board(g, 'dare', 3.6, 1.6, 3.7); act(g, (s, k) => { sg.rotation.z = Math.sin(k * 80) * .09 * s; sg.position.y = 3.6 + Math.sin(k * 97) * .07 * s; }); for (const x of [-1, 1]) { const h = add(new THREE.ConeGeometry(.42, 1.7, 16), neon(c, .55), x, 4.9, 0, g); h.rotation.z = -x * .35; } add(cy(.55, .55, .2, 24), glow('#fff', { map: iconTex('😈', c) }), 0, 1.9, 1.5, g).rotation.set(Math.PI / 2, Math.PI / 2, 0, 'XYZ'); },
    vote(g, c) { add(rb(3.9, 8.4, 2.6), mat('#7750c8'), 0, -1.6, -.2, g); add(bx(3.3, 1.2, .1), glow('#ffe9bd'), 0, 1.1, 1.14, g); awn(g, 2.05, 1.6, 4, c); board(g, 'vote', 3.2, 1.15, 3.8); for (const x of [-1.3, 1.3]) { add(cy(.04, .04, 1.5, 6), mat('#eee'), x, .75, 2.3, g); add(new THREE.ConeGeometry(.75, .42, 8), mat(x < 0 ? '#ff5f9e' : '#ffd15c'), x, 1.55, 2.3, g); add(cy(.36, .36, .06, 16), mat('#fff'), x, .6, 2.3, g); } const t = new THREE.Group(); t.position.set(0, 5, -.2); g.add(t); act(g, s => t.scale.setScalar(1 + s * .7)); add(rb(2, 1.15, .4, .2), mat('#fff', { emissive: '#fff', emissiveIntensity: .25 }), 0, 0, 0, t); const q = add(new THREE.ConeGeometry(.24, .6, 4), mat('#fff'), -.4, -.75, 0, t); q.rotation.z = Math.PI; [-.5, 0, .5].forEach((x, i) => { const d = add(new THREE.SphereGeometry(.15, 12, 8), glow('#7a3dff'), x, 0, .22, t); tick.push(T => { d.position.y = Math.max(0, Math.sin(T * 5 - i)) * .16; }); }); },
    rule(g, c) { add(rb(4, 8.8, 2.6), mat('#dfe6f5'), 0, -1.6, -.2, g); add(bx(4.4, .3, 3.2), mat('#b9c5dd'), 0, 2.35, .1, g); [-1.5, -.7, .7, 1.5].forEach(x => add(cy(.17, .2, 2.2, 14), mat('#fff'), x, 1.1, 1.5, g)); door(g, 1.15, '#a9ffd8'); board(g, 'rule', 3.35, 1.2, 3.8); [['#ff2d4d', -.7], ['#2d7dff', .7]].forEach(([k, x], i) => { const m = add(cy(.36, .36, .6, 16), glow(k), x, 4.4, 0, g), col = new THREE.Color(k); tick.push(T => m.material.color.copy(col).multiplyScalar(Math.sin(T * 7 + i * Math.PI) > 0 ? 1.5 : .25)); }); add(bx(2.4, .2, .9), mat('#223'), 0, 4.05, 0, g); const sg = g.children.at(-2), sh = g.children.at(-3); act(g, s => { sg.scale.y = sh.scale.y = 1 + s * 2; }); void c; },
    tv(g, c) { add(rb(4, 9.6, 2.6, .35), mat('#8c3f86'), 0, -1.2, 0, g); add(rb(3.4, 2, .2, .2), mat('#1b0f2c'), 0, 2.15, 1.25, g); const scr = add(new THREE.PlaneGeometry(3, 1.65), glow('#fff', { map: canvasTex(192, 108, x => ['#fff', '#ffe03d', '#31e0ff', '#35d07f', '#ff4fd0', '#ff3d5a', '#3f6bff'].forEach((k, i) => { x.fillStyle = k; x.fillRect(i * 27.5, 0, 28, 108); })) }), 0, 2.15, 1.37, g); tick.push(T => scr.material.color.setScalar(.62 + Math.sin(T * 9) * .06)); act(g, s => { scr.scale.setScalar(1 + s * .5); scr.position.z = 1.37 + s; }); door(g, 1.27, '#ffc4f2', .8); board(g, 'tv', 4.15, 1.2, 3.3); [-1, 1].forEach(x => { const a = add(cy(.05, .05, 1.8, 6), mat('#ddd'), x * .5, 5.4, -.2, g); a.rotation.z = -x * .5; add(new THREE.SphereGeometry(.15, 10, 8), glow(c), x * .93, 6.2, -.2, g); }); },
    casino(g, c) { add(rb(4, 8.6, 2.8), mat('#8f1f3c'), 0, -1.6, 0, g); add(rb(3, 2, 2.2), mat('#a92648'), 0, 3.5, -.3, g); add(bx(4.2, .18, 3), neon(c, .8), 0, 2.7, 0, g); add(bx(3.2, .18, 2.4), neon(c, .8), 0, 4.5, -.3, g); door(g, 1.42, '#fff0b0', 1.4); [-1.75, 1.75].forEach(x => { for (let i = 0; i < 6; i++) { const m = add(new THREE.SphereGeometry(.13, 8, 6), glow('#ffe48a'), x, .3 + i * .42, 1.5, g); tick.push(T => m.material.color.setScalar((Math.floor(T * 6) + i) % 3 ? .45 : 1.4)); } }); const sg = board(g, 'casino', 3.4, 1.6, 3.6); act(g, (s, k) => { sg.rotation.y = smooth(k) * Math.PI * 4; sg.position.z = 1.6 + Math.min(1, s * 3) * 1.9; }); const faces = [1, 6, 2, 5, 3, 4].map(n => mat('#fff', { map: dieTex(n), roughness: .3 })); const d = add(rb(1.4, 1.4, 1.4, .18), mat('#fff'), 0, 5.9, -.3, g); d.geometry.dispose(); d.geometry = bx(1.35, 1.35, 1.35); d.material = faces; tick.push(T => d.rotation.set(T * .7, T * .9, 0)); },
    quick(g, c) { add(rb(3.9, 8.6, 2.7), brickMat('#a8632f'), 0, -1.6, 0, g); door(g, 1.37, '#ffd37a'); win(g, -1.3, 1.15, 1.36, .85, .9, '#ffb84d'); win(g, 1.3, 1.15, 1.36, .85, .9, '#7dffb0'); awn(g, 2.15, 1.8, 3.9, '#2f9e63'); board(g, 'quick', 3.35, 1.3, 3.7); const m = new THREE.Group(); m.position.set(0, 5.1, -.2); g.add(m); add(cy(.8, .7, 1.5, 24), mat('#ffb21e', { emissive: '#ff9a00', emissiveIntensity: .45, transparent: true, opacity: .95 }), 0, 0, 0, m); [0, 1, 2, 3, 4].forEach(i => add(new THREE.SphereGeometry(.38, 14, 10), mat('#fff'), Math.cos(i * 1.26) * .48, .85, Math.sin(i * 1.26) * .48, m)); add(new THREE.TorusGeometry(.45, .12, 10, 22), mat('#ffb21e'), .9, 0, 0, m); tick.push(T => { m.rotation.z = Math.sin(T * 1.7) * .13; }); act(g, s => m.scale.setScalar(1 + s * .7)); void c; },
    group(g, c) { add(rb(4, 8.4, 2.6), mat('#efe0c2'), 0, -1.8, -.1, g); [-1.95, -.7, .7, 1.95].forEach(x => add(bx(.16, 2.4, .1), mat('#6b3d22'), x, 1.2, 1.23, g)); const s = new THREE.Shape(); s.moveTo(-2.5, 0); s.lineTo(0, 2.6); s.lineTo(2.5, 0); s.closePath(); const r = add(new THREE.ExtrudeGeometry(s, { depth: 3, bevelEnabled: false }), mat('#2f8f8a'), 0, 2.4, -1.6, g); add(bx(3.4, .1, 2.2), glow('#ffdf9e'), 0, 2.42, -.1, g); act(g, s => { r.position.y = 2.4 + s * 1.3; }); door(g, 1.22, '#ffdf9e', 1.1); win(g, -1.3, 1.2, 1.22); win(g, 1.3, 1.2, 1.22); board(g, 'group', 3.15, 1.6, 3.5); [-1.4, 1.4].forEach(x => { const q = add(cy(.4, .4, .8, 16), mat('#8a5428'), x, .42, 2.1, g); q.rotation.z = Math.PI / 2; }); void c; },
    move(g, c) { add(rb(3.2, 7.6, 2), mat('#4368c8'), 0, -1.7, -.5, g); add(rb(4.4, .25, 3.2, .1), neon(c, .5), 0, 2.25, 0, g); door(g, .53, '#e5efff', 1.2); board(g, 'move', 3.15, .9, 3.8); const cabs = [[-1.1, 1.7], [1.35, 1.9]].map(([x, z]) => { const t = new THREE.Group(); g.add(t); taxi(t, x, z); return t; }); act(g, (s, k) => cabs.forEach((t, i) => { t.position.set(s * (i ? 1.3 : .5), Math.abs(Math.sin(k * 15)) * .25 * s, 0); })); },
    vault(g, c) {
      add(rb(4.2, 9, 2.8), mat('#5d6c8c', { metalness: .5, roughness: .4 }), 0, -1.6, 0, g); add(bx(4.5, .3, 3.1), neon(c, .35), 0, 2.95, 0, g);
      add(cy(1.2, 1.2, .1, 40), glow('#ffd24a'), 0, 1.35, 1.42, g).rotation.x = Math.PI / 2; const d = new THREE.Group(); d.position.set(0, 1.35, 1.5); g.add(d); act(g, s => { const a = Math.min(1, s * 1.6) * 1.7; d.rotation.y = -a; d.position.set(-1.25 + Math.cos(a) * 1.25, 1.35, 1.5 + Math.sin(a) * 1.25); }); const face = add(cy(1.25, 1.25, .3, 40), mat('#d8e2f2', { metalness: .85, roughness: .25 }), 0, 0, 0, d); face.rotation.x = Math.PI / 2; add(new THREE.TorusGeometry(1.28, .13, 10, 44), neon('#ffd24a', .6), 0, 0, .1, d);
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; add(new THREE.SphereGeometry(.09, 8, 6), mat('#7d8aa5', { metalness: .8 }), Math.cos(a) * 1.02, Math.sin(a) * 1.02, .18, d); }
      const w = new THREE.Group(); w.position.z = .3; d.add(w); [0, 1, 2].forEach(i => { add(bx(1.15, .12, .12), mat('#ffd24a', { metalness: .7, roughness: .3 }), 0, 0, 0, w).rotation.z = i * Math.PI / 3; }); tick.push(T => { w.rotation.z = Math.sin(T * .8) * 2.2; });
      board(g, 'vault', 3.75, 1.35, 3.7); // one gold bar on the roof per medal in the pot
      pots.push([[-.62, 4.65], [.62, 4.65], [0, 5.2]].map(([x, y]) => add(bx(1.1, .46, .7), neon('#ffc62e', .55), x, y, 0, g)));
    },
    chaos(g, c) { add(rb(4, 9, 2.8), mat('#17102b', { metalness: .4, roughness: .35 }), 0, -1.6, 0, g); door(g, 1.42, '#ff9b5c', 1); for (let i = 0; i < 9; i++) { if (i > 2 && i < 6) continue; const m = add(bx(.27, 1, .1), neon(['#ff7a33', '#ff4fd0', '#7a4bff'][i % 3], 1), -1.6 + i * .4, .6, 1.44, g); tick.push(T => { const h = .4 + Math.abs(Math.sin(T * (3 + i * .37) + i)) * 1.7; m.scale.y = h; m.position.y = .15 + h / 2; }); } board(g, 'chaos', 3.45, 1.35, 3.7); const m = add(new THREE.IcosahedronGeometry(.95, 2), mat('#fff', { metalness: 1, roughness: .12, flatShading: true }), 0, 5.4, -.2, g); tick.push(T => { m.rotation.y = T; }); act(g, s => m.scale.setScalar(1 + s * .9)); add(cy(.04, .04, .8, 6), mat('#ccc'), 0, 4.4, -.2, g); void c; },
  };
  function taxi(g, x, z) { const y = mat('#ffcb2e', { roughness: .3 }); add(rb(1.9, .5, .95, .16), y, x, .45, z, g); add(rb(1, .45, .85, .16), mat('#27334d', { roughness: .2 }), x, .86, z, g); add(bx(.42, .16, .26), glow('#fff6cf'), x, 1.16, z, g); [-.6, .6].forEach(k => add(cy(.2, .2, 1, 14), mat('#111'), x + k, .22, z, g).rotation.x = Math.PI / 2); add(bx(.05, .14, .7), glow('#fff'), x + .96, .48, z, g); }
  const taken = [], alleyPts = b.forks.flatMap(f => Array.from({ length: 21 }, (_, i) => alleyAt(L, f, i / 20))), roadPts = main.filter((_, i) => i % 3 === 0), near = (list, q, dx, dz) => list.some(k => Math.abs(k.x - q.x) < dx && Math.abs(k.z - q.z) < dz);
  for (let i = 0; i < b.len; i++) {
    const p = mainAt(L, i), t = mainAt(L, i + .05).sub(p); t.y = 0; t.normalize(); const n = V(Math.sign(p.x || 1) * Math.abs(t.z), 0, -Math.abs(t.x)).normalize(), q = p.clone().addScaledVector(n, 4.4);
    if (near(alleyPts, q, 3.4, 2.4) || near(roadPts, q, 3, 2.6) || near(taken, q, 3.6, 2.4)) continue;
    const g = new THREE.Group(), type = b.types[i]; VENUE[type](g, CATS[type]?.color); g.position.copy(q); g.rotation.y = -n.x * .4; G.add(g); taken.push(q); venues[i] = g;
  }

  // ---- rooftop finale
  const e = mainAt(L, b.len), F = new THREE.Group(); F.position.set(e.x, e.y, e.z - 5.4); G.add(F);
  add(towerGeo(6, 9, 4), mat('#5a3fb0', { emissive: '#fff', emissiveMap: winTex, emissiveIntensity: .8 }), 0, 3, 0, F); add(bx(6.4, .4, 4.4), neon('#ffd98a', .8), 0, 7.6, 0, F); add(bx(3, 2.6, .3), glow('#ffeec0'), 0, 1.3, 2, F);
  add(new THREE.PlaneGeometry(6.4, 2.3), glow('#fff', { map: textSign('ROOFTOP', '#ffd98a', 512, 180) }), 0, 5.7, 2.2, F);
  const d = new Date(), yr = d.getFullYear() + (d.getMonth() > 5 ? 1 : 0); add(bx(5.8, 2.3, .3), mat('#150b28'), 0, 9.8, .3, F); add(new THREE.PlaneGeometry(5.6, 2.1), glow('#fff', { map: textSign(nye.on ? String(yr) : 'PARTY', '#fff0c2', 512, 190) }), 0, 9.8, .48, F);
  add(cy(.1, .1, 5), mat('#eee'), 0, 12, 0, F); const ball = add(new THREE.IcosahedronGeometry(1.2, 2), mat('#fff', { metalness: .9, roughness: .15, flatShading: true, emissive: '#ffb84d', emissiveIntensity: .55 }), 0, 13.4, 0, F); tick.push(T => { ball.rotation.y = T; ball.position.y = 13.2 + Math.sin(T * .8) * .5; });

  // ---- street dressing
  const inst = (geo, m, list, shadow = true, into = G) => { const o = new THREE.InstancedMesh(geo, m, list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0), s = V(1, 1, 1); list.forEach((p, i) => { o.setMatrixAt(i, M.compose(p.p ?? p, q.setFromAxisAngle(up, p.r ?? 0), s.setScalar(p.s ?? 1))); if (p.c) o.setColorAt(i, new THREE.Color(p.c)); }); o.castShadow = shadow; o.receiveShadow = shadow; o.frustumCulled = false; into.add(o); return o; };
  const lamps = []; for (let i = 0; i < b.len; i++) [-1, 1].forEach(s => { if ((i + (s > 0)) % 2) return; const [p] = offset([mainAt(L, i + .45), mainAt(L, i + .55)], s * 2.45, 0); if (!near(alleyPts, p, 1.8, 1.4) && !near(taken, p, 2, 1.6)) lamps.push(p); });
  const post = cy(.05, .08, 2.4, 8); post.translate(0, 1.2, 0); inst(post, mat('#241a44', { metalness: .5 }), lamps); const bulb = new THREE.SphereGeometry(.2, 12, 8); bulb.translate(0, 2.5, 0); inst(bulb, glow('#ffe9b8'), lamps, false);
  const halo = canvasTex(128, 128, g => { const R = g.createRadialGradient(64, 64, 0, 64, 64, 64); R.addColorStop(0, 'rgba(255,214,140,.75)'); R.addColorStop(1, 'rgba(255,190,110,0)'); g.fillStyle = R; g.fillRect(0, 0, 128, 128); });
  const pool = new THREE.PlaneGeometry(4.4, 4.4); pool.rotateX(-Math.PI / 2); pool.translate(0, .12, 0); inst(pool, glow('#fff', { map: halo, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .3 }), lamps, false);
  // trees and party people fill whatever ground is left
  const trees = [], folk = []; const ground = (x, z) => { for (let r = L.rows - 1; r >= 0; r--) if (z <= z0 - r * GAP + 2.8) return r * RISE - .05; return -.05; };
  for (let i = 0; i < 900; i++) { const x = rnd(-hx - 2.6, hx + 2.6), z = rnd(z0 - (L.rows - 1) * GAP - 9, z0 + 2.6), p = V(x, ground(x, z), z); if (near(alleyPts, p, 2, 1.5) || near(roadPts, p, 2.7, 2.7) || near([F.position], p, 4, 3.6)) continue; const t = trees.length < 34 && i % 2;
    if (t && !near(taken, p, 2.7, 2.6) && !near(trees.map(q => q.p), p, 1.5, 1.5)) trees.push({ p, s: rnd(.75, 1.25), r: rnd(0, 6), c: ['#2fae8f', '#3fc27a', '#c357c9', '#5a7bff'][i % 4] }); else if (!t && folk.length < 90 && !near(taken, p, 2.3, 1.9)) folk.push({ p, s: rnd(.8, 1), r: rnd(0, 6), c: ['#ff5f7e', '#5cc8ff', '#ffd15c', '#8dffb8', '#d39bff', '#fff'][i % 6] }); }
  const trunk = cy(.09, .13, 1, 8); trunk.translate(0, .5, 0); inst(trunk, mat('#5b3a2c'), trees); const leaf = mergeGeometries([[0, 1.5, 0, .75], [.4, 1.2, .2, .5], [-.4, 1.25, -.1, .5]].map(([x, y, z, r]) => { const g = new THREE.IcosahedronGeometry(r, 1); g.translate(x, y, z); return g; })); inst(leaf, mat('#fff', { flatShading: true }), trees);
  const torso = new THREE.CapsuleGeometry(.15, .35, 4, 10); torso.translate(0, .36, 0); const skull = new THREE.SphereGeometry(.15, 12, 10); skull.translate(0, .85, 0);
  const body = inst(torso, mat('#fff'), folk), head = inst(skull, mat('#fff'), folk.map((f, i) => ({ ...f, c: ['#f2c9a5', '#c98d62', '#8a5a3c', '#5e3b28'][i % 4] })));
  { const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0), s = V(1, 1, 1), p = V(0, 0, 0); tick.push(T => { folk.forEach((f, i) => { p.copy(f.p); p.y += Math.abs(Math.sin(T * 4 + i * 1.3)) * .13; M.compose(p, q.setFromAxisAngle(up, f.r + Math.sin(T + i) * .5), s.setScalar(f.s)); body.setMatrixAt(i, M); head.setMatrixAt(i, M); }); body.instanceMatrix.needsUpdate = head.instanceMatrix.needsUpdate = true; }); }
  // festoon lights strung across the street
  const wires = [], bulbs = []; for (let i = 1; i < lamps.length - 1; i += 2) { const a = lamps[i].clone().add(V(0, 2.5, 0)), c = lamps[i + 1].clone().add(V(0, 2.5, 0)); if (a.distanceTo(c) > 12) continue; const pts = Array.from({ length: 11 }, (_, k) => a.clone().lerp(c, k / 10).add(V(0, -Math.sin(k / 10 * Math.PI) * .8, 0))); wires.push(tube(pts, .02, 12)); pts.slice(1, -1).forEach((p, k) => bulbs.push({ p, c: ['#ff6fb5', '#ffe08a', '#6fd6ff', '#8dffb8'][k % 4] })); }
  if (wires.length) { add(mergeGeometries(wires), mat('#222')); inst(new THREE.SphereGeometry(.11, 8, 6), glow('#fff'), bulbs, false); }

  // ---- the city around the street
  const geos = { near: [], far: [] }, fx = hx + 17, bz = z0 - (L.rows - 1) * GAP - 15;
  for (let x = -96; x <= 96; x += 8) for (let z = -96; z <= 40; z += 8) { if (Math.abs(x) < fx && z > bz) continue; if (z > 16 && Math.abs(x) < 60) continue; const far = Math.hypot(x, z - bz), h = z > bz ? rnd(1.5, 5) : rnd(6, 13) + Math.min(24, Math.max(0, bz - z) * .42), w = rnd(4, 5.6), dd = rnd(4, 5.6); const g = towerGeo(w, h, dd); g.translate(x + rnd(-.4, .4), h / 2 - 6, z); geos[far % 2 < 1 ? 'near' : 'far'].push(g); if (Math.random() < .3 && h > 8) { const t = towerGeo(w * .6, 4, dd * .6); t.translate(x, h - 4, z); geos.near.push(t); } }
  [['near', '#2f2370'], ['far', '#223a78']].forEach(([k, c]) => { const m = add(mergeGeometries(geos[k]), mat(c, { emissive: '#fff', emissiveMap: winTex, emissiveIntensity: .75 })); m.castShadow = false; });
  // cars with real bodies, headlights and tail lights, on painted roads
  const inTown = (x, z) => Math.abs(x) < fx - 3 && z > bz + 3, paint = []; for (let l = -11; l < 12; l++) for (let u = -96; u < 96; u += 5) { const a = V((l + .5) * 8, -5.93, u - 28), c = V(u, -5.93, (l + .5) * 8 - 24); if (!inTown(a.x, a.z)) paint.push({ p: a }); if (!inTown(c.x, c.z)) paint.push({ p: c, r: Math.PI / 2 }); }
  inst(bx(.12, .04, 1.7), glow('#7d6bd0'), paint, false, life);
  const cars = Array.from({ length: 90 }, (_, i) => ({ ax: i % 2, lane: (Math.floor(rnd(-11, 12)) + .5) * 8, dir: i % 4 < 2 ? 1 : -1, off: rnd(0, 190), v: rnd(5, 11) })), at = (g, x, y, z, c) => { g.translate(x, y, z); if (c) { const k = new THREE.Color(c), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) k.toArray(a, i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); } return g; };
  const shell = new THREE.InstancedMesh(mergeGeometries([at(bx(2.3, .5, 1), 0, .4, 0), at(bx(1.2, .42, .86), -.1, .82, 0)]), mat('#fff', { roughness: .3 }), 90), lights = new THREE.InstancedMesh(mergeGeometries([[1.17, .3, '#fff2c4'], [1.17, -.3, '#fff2c4'], [-1.17, .3, '#ff2a44'], [-1.17, -.3, '#ff2a44']].map(([x, z, c]) => at(bx(.1, .2, .28), x, .45, z, c)).concat(at(bx(2.2, .02, .9), 2.5, .02, 0, '#6b5a35'))), glow('#fff', { vertexColors: true }), 90);
  cars.forEach((c, i) => shell.setColorAt(i, new THREE.Color(['#ffcb2e', '#e8465f', '#4aa3ff', '#e9e6f5', '#7a5bff'][i % 5]))); [shell, lights].forEach(o => { o.frustumCulled = false; G.add(o); });
  { const M = new THREE.Matrix4(), P = V(0, 0, 0), Q = [0, Math.PI, -Math.PI / 2, Math.PI / 2].map(a => new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), a)), one = V(1, 1, 1), zero = V(0, 0, 0); tick.push(T => { cars.forEach((c, i) => { const u = ((c.off + T * c.v) % 192) * c.dir - 96 * c.dir, x = c.ax ? u : c.lane - c.dir * .75, z = c.ax ? c.lane - 24 + c.dir * .75 : u - 28; M.compose(P.set(x, -5.95, z), Q[(c.ax ? 0 : 2) + (c.dir < 0)], inTown(x, z) ? zero : one); lights.setMatrixAt(i, M); shell.setMatrixAt(i, M); }); lights.instanceMatrix.needsUpdate = shell.instanceMatrix.needsUpdate = true; }); }
  // searchlights
  [[-.7, '#ff7ac8'], [0, '#8fd0ff'], [.7, '#ffe3a0']].forEach(([x, c], i) => { const g = new THREE.ConeGeometry(4.5, 60, 24, 1, true); g.translate(0, 30, 0); g.rotateX(0); const fade = canvasTex(4, 128, (k, w, h) => { const R = k.createLinearGradient(0, 0, 0, h); R.addColorStop(0, '#fff'); R.addColorStop(1, '#000'); k.fillStyle = R; k.fillRect(0, 0, w, h); }); fade.flipY = true; const holder = new THREE.Group(), m = new THREE.Mesh(g, glow(c, { transparent: true, opacity: .2, alphaMap: fade, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.rotation.x = Math.PI; m.position.y = 60; holder.add(m); holder.position.set(x * 44, 2, bz - 6); life.add(holder); tick.push(T => { holder.rotation.z = Math.sin(T * .35 + i * 2) * .5; holder.rotation.x = -.15; }); });

  // ---- people on the move: walkers on every block, and a rooftop crowd that fills up as midnight gets closer
  const party = (n, f) => {
    const geos = [torso, skull, at(new THREE.ConeGeometry(.12, .3, 10), 0, 1.1, 0)], C = [['#ff5f7e', '#5cc8ff', '#ffd15c', '#8dffb8', '#d39bff', '#fff'], ['#f2c9a5', '#c98d62', '#8a5a3c', '#5e3b28'], ['#ffe08a', '#ff7ac8', '#7de3ff', '#9dffb0', '#fff']];
    const ms = geos.map((g, j) => { const o = new THREE.InstancedMesh(g, mat('#fff'), n), k = new THREE.Color(); for (let i = 0; i < n; i++) o.setColorAt(i, k.set(C[j][i * (j + 1) % C[j].length])); o.frustumCulled = false; life.add(o); return o; }), M = new THREE.Matrix4(), q = new THREE.Quaternion(), p = V(0, 0, 0), s = V(1, 1, 1);
    lifeTick.push(T => { for (let i = 0; i < n; i++) { const k = f(T, i, p); M.compose(p, q, s.setScalar(k)); ms.forEach(o => o.setMatrixAt(i, M)); } ms.forEach(o => { o.instanceMatrix.needsUpdate = true; }); });
  };
  const walk = Array.from({ length: L.rows * 11 }, (_, i) => ({ r: i % L.rows, v: rnd(.5, 1.1) * (i % 2 ? 1 : -1), o: rnd(0, 99), z: rnd(2.62, 2.85), s: rnd(.8, 1) }));
  party(walk.length, (T, i, p) => { const w = walk[i], W = L.width + 3, x = (((w.o + T * w.v) % W) + W) % W; p.set(x - W / 2, w.r * RISE - .05 + Math.abs(Math.sin(T * 7 * Math.abs(w.v) + i)) * .07, z0 - w.r * GAP + w.z); return w.s * Math.min(1, x, W - x); });
  const seats = Array.from({ length: 44 }, (_, i) => V(e.x + rnd(-2.95, 2.95), e.y + 7.75, e.z - 5.4 + 2.05 - (i % 4) * .33)), here = () => { if (!nye.on) return 44; const n = new Date(); return n.getMonth() || n.getDate() > 1 ? Math.max(5, Math.round(44 * (1 - (new Date(n.getFullYear() + 1, 0, 1) - n) / 216e5))) : 44; }; // from 6pm to a full roof at midnight
  let there = here(), asked = 0; party(44, (T, i, p) => { if (!i && T - asked > 5) { asked = T; there = here(); } p.copy(seats[i]); p.y += Math.abs(Math.sin(T * 5 + i * 1.7)) * .22; return i < there ? 1.15 : 0; });
  // steam from the street grates
  { const N = 16, src = [.12, .4, .66, .9].map(k => lamps[Math.floor(k * lamps.length)]).filter(Boolean), g = new THREE.BufferGeometry(), P = new THREE.BufferAttribute(new Float32Array(src.length * N * 3), 3), K = new THREE.BufferAttribute(new Float32Array(src.length * N * 3), 3); g.setAttribute('position', P); g.setAttribute('color', K);
    src.forEach(p => add(cy(.42, .42, .05, 16), mat('#15102a', { metalness: .6 }), p.x + .8, p.y + .05, p.z, life)); const puff = canvasTex(64, 64, k => { const R = k.createRadialGradient(32, 32, 0, 32, 32, 32); R.addColorStop(0, '#fff'); R.addColorStop(1, '#000'); k.fillStyle = R; k.fillRect(0, 0, 64, 64); });
    const o = new THREE.Points(g, new THREE.PointsMaterial({ map: puff, size: 1.7, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); o.frustumCulled = false; life.add(o);
    lifeTick.push(T => { src.forEach((p, j) => { for (let i = 0; i < N; i++) { const k = (T * .28 + i / N + j * .3) % 1, a = Math.sin(k * Math.PI) * .13, n = j * N + i; P.setXYZ(n, p.x + .8 + Math.sin(T * .8 + i * 2 + j) * .5 * k, p.y + .1 + k * 2.6, p.z + Math.cos(i * 3) * .25 * k); K.setXYZ(n, a, a * .9, a * 1.2); } }); P.needsUpdate = K.needsUpdate = true; }); }
  // tired neon: now and then a sign stutters
  lifeTick.push(T => signsUp.forEach((m, i) => m.material.color.setScalar(Math.sin(T * .9 + i * 5.3) > .97 && Math.sin(T * 47 + i) > -.2 ? .3 : 1)));

  const box = new THREE.Box3(V(-hx - 9.5, 0, z0 - (L.rows - 1) * GAP - 6), V(hx + 9.5, (L.rows - 1) * RISE + 10, z0 + 2.6));
  return { group: G, pots, L, tiles, alleyGlow, tick, life, lifeTick, venues, box, z0 };
}
export function textSign(text, col, w, h) {
  return canvasTex(w, h, g => { g.fillStyle = '#170c2c'; g.fillRect(0, 0, w, h); g.strokeStyle = col; g.lineWidth = 9; g.beginPath(); g.roundRect(12, 12, w - 24, h - 24, 22); g.stroke(); g.textAlign = 'center'; g.textBaseline = 'middle'; let s = h * .62; do { g.font = `900 ${s -= 3}px ${FONT}`; } while (g.measureText(text).width > w - 64); g.shadowColor = col; g.shadowBlur = 24; g.fillStyle = col; g.fillText(text, w / 2, h / 2 + 5); g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,.4)'; g.fillText(text, w / 2, h / 2 + 5); });
}
const PIPS = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [0, 2], [2, 0], [2, 2]], 5: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]], 6: [[0, 0], [0, 1], [0, 2], [2, 0], [2, 1], [2, 2]] };
export const dieTex = n => canvasTex(256, 256, g => { g.fillStyle = '#fff6e6'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#ffd3a0'; g.lineWidth = 10; g.strokeRect(5, 5, 246, 246); PIPS[n].forEach(([x, y]) => { const X = 58 + x * 70, Y = 58 + y * 70, R = g.createRadialGradient(X, Y - 6, 4, X, Y, 28); R.addColorStop(0, '#ff5fa8'); R.addColorStop(1, '#b8135f'); g.fillStyle = R; g.beginPath(); g.arc(X, Y, 27, 0, 7); g.fill(); }); });
