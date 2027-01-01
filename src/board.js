import { nye } from './midnight.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { buildCity, canvasTex, cellPos, mainAt, dieTex, mat, glow, textSign, FONT } from './city.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), sleep = ms => new Promise(r => setTimeout(r, ms));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function createBoard(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  let ratio = Math.min(devicePixelRatio, 1.5); renderer.setPixelRatio(ratio);
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.background = canvasTex(8, 1024, (g, w, h) => { const G = g.createLinearGradient(0, 0, 0, h); [[0, '#0d0b33'], [.3, '#3a1670'], [.52, '#8a2a86'], [.62, '#d8557a'], [.7, '#2a1250'], [1, '#120a2c']].forEach(([k, c]) => G.addColorStop(k, c)); g.fillStyle = G; g.fillRect(0, 0, w, h); });
  scene.fog = new THREE.Fog('#4a1f74', 62, 170);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .2; pm.dispose();
  const cam = new THREE.PerspectiveCamera(42, 1, .1, 400); scene.add(cam);
  scene.add(new THREE.HemisphereLight('#9a8cff', '#5a1f6b', .8));
  const key = new THREE.DirectionalLight('#ffd9b8', 1.25); key.position.set(-16, 34, 26); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -36, right: 36, top: 34, bottom: -34, near: 5, far: 110 }); key.shadow.bias = -.0006; key.shadow.normalBias = .05; scene.add(key);
  const rim = new THREE.DirectionalLight('#ff4fb0', .8); rim.position.set(24, 14, -30); scene.add(rim);
  const flash = new THREE.PointLight('#fff', 0, 16, 1.2); scene.add(flash); renderer.shadowMap.autoUpdate = false;
  const ground = new THREE.Mesh(new THREE.CircleGeometry(220, 48), mat('#1b1238', { roughness: .4, metalness: .3 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -6; scene.add(ground);
  { const N = 500, p = new Float32Array(N * 3); for (let i = 0; i < N; i++) V(0, 0, 0).randomDirection().multiplyScalar(300).toArray(p, i * 3); for (let i = 1; i < N * 3; i += 3) p[i] = Math.abs(p[i]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: '#fff', size: 1.6, fog: false, transparent: true, opacity: .8 }))); }

  let city = null, groups = [], heads = {}, activeId = null, view = null, fork = null, mode = null, teamsNow = [], faces = [], simple = false;
  const free = g => g.traverse(o => { o.geometry?.dispose(); [o.material].flat().forEach(m => { m?.map?.dispose(); m?.emissiveMap?.dispose(); m?.alphaMap?.dispose(); m?.dispose(); }); });
  function setBoard(b) {
    const src = nye.on + JSON.stringify(b); if (city?.src === src) return;
    if (city) { scene.remove(city.group); free(city.group); }
    city = buildCity(b); city.life.visible = !simple; city.src = src; city.len = b.len; scene.add(city.group); fit();
  }

  // ---- dice
  const die = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.4, 2.4), [1, 6, 2, 5, 3, 4].map(n => mat('#fff', { roughness: .3, map: dieTex(n) }))); cam.add(die); die.visible = false;
  const TILT = new THREE.Quaternion().setFromEuler(new THREE.Euler(1.05, 0, 0)), UP = { 1: [0, 0, Math.PI / 2], 6: [0, 0, -Math.PI / 2], 2: [0, 0, 0], 5: [Math.PI, 0, 0], 3: [-Math.PI / 2, 0, 0], 4: [Math.PI / 2, 0, 0] };

  // ---- characters: photo head on a cartoon body with a party hat and a red cup
  const paint = (g, c) => { const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g.index ? g.toNonIndexed() : g; };
  const cap = (r, h, c, x, y, z, rz = 0) => { const g = new THREE.CapsuleGeometry(r, h, 5, 12); g.rotateZ(rz); g.translate(x, y, z); return paint(g, c); };
  const PANTS = ['#20243f', '#3b2a5c', '#5a3a2a', '#2d4a6b', '#402038'];
  function bodyGeo(color, i) {
    const dark = new THREE.Color(color).multiplyScalar(.6), P = PANTS[i % PANTS.length], hat = new THREE.ConeGeometry(.24, .55, 18); hat.translate(0, 2.32, -.02); const pom = new THREE.SphereGeometry(.09, 10, 8); pom.translate(0, 2.61, -.02); const shirt = new THREE.CylinderGeometry(.27, .24, .12, 14); shirt.translate(0, .53, 0);
    return mergeGeometries([cap(.105, .26, P, -.13, .26, 0), cap(.105, .26, P, .13, .26, 0), cap(.12, .08, '#fff', -.13, .1, .06, Math.PI / 2), cap(.12, .08, '#fff', .13, .1, .06, Math.PI / 2), cap(.27, .3, color, 0, .74, 0), paint(shirt, dark), cap(.085, .32, color, -.36, .76, 0, -.35), paint(hat, ['#ffe08a', '#ff7ac8', '#7de3ff', '#9dffb0'][i % 4]), paint(pom, '#fff')]);
  }
  const armGeo = color => { const a = cap(.085, .32, color, .06, .22, 0, -.25), c = new THREE.CylinderGeometry(.13, .095, .27, 14); c.translate(.13, .56, .05); const r = new THREE.CylinderGeometry(.135, .135, .04, 14); r.translate(.13, .7, .05); return mergeGeometries([a, paint(c, '#e3182f'), paint(r, '#fff')]); };
  const headTex = (p, photo, color) => new Promise(res => {
    const go = img => res(canvasTex(256, 256, g => {
      g.fillStyle = '#fff'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill(); g.fillStyle = color; g.beginPath(); g.arc(128, 128, 118, 0, 7); g.fill(); g.save(); g.beginPath(); g.arc(128, 128, 104, 0, 7); g.clip();
      if (img) g.drawImage(img, 24, 24, 208, 208); else { g.fillStyle = '#ffe3c2'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#231540'; [92, 164].forEach(x => { g.beginPath(); g.ellipse(x, 108, 11, 16, 0, 0, 7); g.fill(); }); g.lineWidth = 9; g.strokeStyle = '#231540'; g.beginPath(); g.arc(128, 128, 44, .25, 2.9); g.stroke(); g.font = '900 44px Arial'; g.textAlign = 'center'; g.fillText(p.name.slice(0, 1).toUpperCase(), 128, 72); }
      g.restore();
    }));
    if (!photo) return go(); const im = new Image(); im.onload = () => go(im); im.onerror = () => go(); im.src = photo;
  });
  const vMat = () => mat('#fff', { vertexColors: true, roughness: .5 });
  function setTeams(teams, players, photos) {
    groups.forEach(g => { scene.remove(g); free(g); }); heads = {}; teamsNow = teams; faces = players.map(p => ({ team: p.team, name: p.name, src: photos[p.id] })); groups = teams.map(() => new THREE.Group());
    teams.forEach((t, ti) => {
      const g = groups[ti], ms = players.filter(p => p.team === ti), per = Math.max(2, Math.ceil(ms.length / 2));
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.95, .07, 8, 40), glow(t.color)); ring.rotation.x = -Math.PI / 2; ring.position.y = .1; g.add(ring);
      const arrow = new THREE.Mesh(new THREE.ConeGeometry(.42, .8, 4), mat(t.color, { emissive: t.color, emissiveIntensity: .8 })); arrow.rotation.x = Math.PI; arrow.position.y = 4; arrow.visible = false; g.add(arrow); g.userData = { arrow, ring };
      ms.forEach((p, i) => {
        const row = i < per ? 0 : 1, n = row ? ms.length - per : per, one = new THREE.Group();
        const body = new THREE.Mesh(bodyGeo(t.color, i + ti), vMat()); body.castShadow = true; one.add(body);
        const arm = new THREE.Mesh(armGeo(t.color), body.material); arm.position.set(.33, .8, -.05); arm.castShadow = true; one.add(arm);
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, alphaTest: .4 })); sp.position.set(0, 1.52, .1); sp.scale.setScalar(1.2); sp.visible = false; one.add(sp);
        headTex(p, photos[p.id], t.color).then(tx => { sp.material.map = tx; sp.material.color.setScalar(.95); sp.material.needsUpdate = true; sp.visible = true; });
        one.position.set((i % per - (n - 1) / 2) * .98, row * .42, row ? -.66 : .15); one.userData = { home: one.position.clone(), seed: i * 1.7 + ti, arm, sp, ti }; g.add(one); heads[p.id] = one;
      });
      scene.add(g);
    });
    mode = null; sync(teams);
  }
  // each team keeps its own corner of a space so groups never overlap
  const corner = t => { const n = groups.length, cols = n > 4 ? 3 : 2; return V((t % cols - (cols - 1) / 2) * (n > 4 ? 1.6 : 2.2), 0, (Math.floor(t / cols) - .5) * 1.7); };
  const target = (ti, c) => cellPos(city.L, c).add(corner(ti)).add(V(0, .3, 0));
  const sync = teams => { teamsNow = teams; if (city && mode !== 'podium') teams.forEach((t, i) => groups[i]?.position.copy(target(i, t))); };

  // tiny tween runner; the wall-clock fallback finishes a tween only if frames stopped (hidden tab)
  const anims = new Set();
  const tween = (ms, f) => new Promise(res => { const a = { t0: performance.now(), ms, f, res }; anims.add(a); setTimeout(() => { if (anims.delete(a)) { f(1); res(); } }, ms + 400); });
  async function move(ti, cells, onHop) {
    view = ti; await sleep(calm ? 0 : 500); const g = groups[ti].position;
    for (const c of cells) { const a = g.clone(), b = target(ti, c), up = 1.4 + a.distanceTo(b) * .05; await tween(calm ? 60 : 340, k => { g.lerpVectors(a, b, k); g.y += Math.sin(k * Math.PI) * up; const s = 1 + Math.sin(k * Math.PI) * .12 - (k > .92 ? .12 : 0); groups[ti].scale.set(2 - s, s, 2 - s); }); groups[ti].scale.setScalar(1); onHop?.(); pulse(c); dust(b, teamsNow[ti].color); }
    if (cells.length) react(cells.at(-1)); await sleep(calm ? 100 : 1050); view = null;
  }
  const pulse = c => { const m = city.tiles[c.pos + (c.alley ? 'a' : '')]; if (m) tween(600, k => { m.material[0].emissiveIntensity = .35 + (1 - k) * 2; m.scale.setScalar(1 + Math.sin(k * Math.PI) * .2); }); };
  // the building behind a space lights up and does its trick
  function react(c) {
    const g = !calm && !c.alley && city.venues[c.pos]; if (!g) return; const color = '#' + city.tiles[c.pos].material[0].color.getHexString(), at = g.position; flash.color.set(color); flash.position.set(at.x, at.y + 3, at.z + 4);
    burst(V(at.x, at.y + 4.5, at.z + 1), { n: 90, color: [color, '#ffd98a', '#fff'], speed: [3, 7], up: 3, life: 1.3, size: .3, g: 8 });
    tween(1500, k => { flash.intensity = Math.sin(k * Math.PI) * 16; g.scale.y = 1 + Math.sin(k * Math.PI * 5) * (1 - k) * .1; g.userData.act?.(k); });
  }
  const setFork = (pos, ti) => { fork = pos == null ? null : { pos, ti }; };
  async function rollDie(n) {
    die.visible = true; const q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(...UP[n]));
    await tween(calm ? 100 : 1250, k => { const s = (1 - k) ** 2; die.position.set(-6 * s, -.6 + Math.abs(Math.cos(k * Math.PI * 2.5)) * 4 * (1 - k), -13); die.quaternion.setFromEuler(new THREE.Euler(s * 17, s * 13, s * 9)).multiply(TILT).multiply(q1); });
    await tween(calm ? 50 : 550, k => die.scale.setScalar(1 + Math.sin(k * Math.PI) * .25));
  }

  // ---- particles
  const bursts = [];
  function burst(o, { n = 130, color, speed = [5, 9], life = 1.8, size = .38, g = 4, up = 0, add = true, drag = .9 }) {
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), vel = [], geo = new THREE.BufferGeometry(), C = [color].flat().map(c => new THREE.Color(c));
    for (let j = 0; j < n; j++) { o.toArray(pos, j * 3); C[j % C.length].toArray(col, j * 3); const v = V(0, 0, 0).randomDirection().multiplyScalar(speed[0] + Math.random() * (speed[1] - speed[0])); v.y += up; vel.push(v); }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const p = new THREE.Points(geo, new THREE.PointsMaterial({ vertexColors: true, size, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false })); p.frustumCulled = false; scene.add(p); bursts.push({ p, vel, life, max: life, g, drag });
  }
  const dust = (p, c) => !calm && burst(p, { n: 26, color: [c, '#fff'], speed: [1.5, 3.5], life: .6, size: .2, g: 6, up: 1.5 });
  const FW = ['#ff4f9a', '#ffd98a', '#5cc8ff', '#7dffb0', '#c79bff', '#fff'];
  function fireworks(n = 6) { for (let i = 0; i < n; i++) setTimeout(() => { const near = mode === 'podium', o = V((Math.random() - .5) * 44, 13 + Math.random() * 12, near ? -4 - Math.random() * 14 : -22 - Math.random() * 14), c = FW[Math.random() * 6 | 0]; burst(o, { n: 170, color: [c, c, '#fff'], speed: [7, 12], size: .5, life: 2 }); setTimeout(() => burst(o, { n: 60, color: FW[Math.random() * 6 | 0], speed: [3, 5], size: .4, life: 1.4 }), 160); }, i * 240); }
  const confetti = () => { if (city) for (let i = 0; i < 4; i++) burst(V((i - 1.5) * 9, 20, mode === 'podium' ? city.z0 + 8 : 4), { n: 150, color: FW, speed: [2, 8], life: 4.5, size: .34, g: 3.2, add: false, drag: 1.1 }); };
  const cheer = ti => { if (groups[ti]) { cheerT = performance.now() + 2600; cheerI = ti; burst(groups[ti].position.clone().add(V(0, 2, 0)), { n: 90, color: [teamsNow[ti].color, '#ffd98a', '#fff'], speed: [3, 7], up: 3, life: 1.3, size: .3, g: 9 }); } };
  let cheerT = 0, cheerI = -1;

  // ---- winners' podium on the front plaza
  let stand = null;
  function podium(rank) {
    if (!city) return; clearPodium(); mode = 'podium'; stand = new THREE.Group(); const z = city.z0 + 15; stand.position.set(0, -1.4, z); scene.add(stand);
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(11, 11.4, .8, 64), mat('#6d4ad0', { roughness: .3, metalness: .3 })); floor.position.y = -.4; floor.receiveShadow = true; stand.add(floor); const rg = new THREE.Mesh(new THREE.TorusGeometry(11, .12, 8, 80), glow('#ffd98a')); rg.rotation.x = Math.PI / 2; stand.add(rg);
    const slots = [[0, 3.4, '#ffd24a'], [-3.7, 2.3, '#dfe6f2'], [3.7, 1.5, '#d98a4a'], [-7, .5, '#5b43a8'], [7, .5, '#5b43a8'], [0, .1, '#5b43a8']];
    backdrop(rank);
    rank.forEach((ti, i) => { const [x, h, c] = slots[i], b = new THREE.Mesh(new THREE.BoxGeometry(3.4, h, 2.8), mat(c, { metalness: .5, roughness: .3 })); b.position.set(x, h / 2, i === 5 ? 3.4 : -1); b.castShadow = b.receiveShadow = true; stand.add(b); if (i < 3) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.05), glow('#fff', { map: textSign(String(i + 1), c, 190, 132) })); p.position.set(x, h - .75, .42); stand.add(p); } groups[ti].position.set(x, h - 1.38, z + (i === 5 ? 3.4 : -.9)); });
  }
  // the big screen behind the podium: who won, with their faces, under moving lights
  let beams = [];
  function backdrop(rank) {
    const top = Math.max(...teamsNow.map(t => t.medals)), win = rank.filter(i => teamsNow[i].medals === top), who = faces.filter(p => win.includes(p.team)).slice(0, 6), col = teamsNow[win[0]].color, tx = canvasTex(1600, 800, () => {}), g = tx.image.getContext('2d');
    const G = g.createRadialGradient(800, 300, 60, 800, 400, 950); G.addColorStop(0, '#3a1a86'); G.addColorStop(1, '#0d0628'); g.fillStyle = G; g.fillRect(0, 0, 1600, 800); g.save(); g.translate(800, 420); for (let i = 0; i < 24; i += 2) { g.fillStyle = col + '30'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 1200, i * Math.PI / 12, (i + 1) * Math.PI / 12); g.fill(); } g.restore();
    g.fillStyle = '#ffd98a'; for (let i = 0; i <= 40; i++) [[20 + i * 39, 20], [20 + i * 39, 780], [20, 20 + i * 19], [1580, 20 + i * 19]].forEach(([x, y], j) => { if (j < 2 || !(i % 2)) { g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); } });
    const say = win.length > 1 ? 'IT IS A TIE' : teamsNow[win[0]].name.toUpperCase() + ' WINS'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 170px ${FONT}`; g.lineWidth = 22; g.strokeStyle = '#0d0628'; g.strokeText(say, 800, 135); g.fillStyle = win.length > 1 ? '#ffd98a' : col; g.fillText(say, 800, 135);
    who.forEach((p, i) => { const r = who.length > 4 ? 80 : 108, x = 800 + (i % 2 ? 1 : -1) * (300 + (i >> 1) * (r * 2 + 26)), y = 360, ring = teamsNow[p.team].color, put = im => { g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip(); g.fillStyle = '#ffe3c2'; g.fillRect(x - r, y - r, r * 2, r * 2); if (im) g.drawImage(im, x - r, y - r, r * 2, r * 2); else { g.fillStyle = '#231540'; g.font = `900 ${r}px ${FONT}`; g.fillText(p.name[0].toUpperCase(), x, y + 6); } g.restore(); g.lineWidth = 14; g.strokeStyle = ring; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); tx.needsUpdate = true; }; if (!p.src) return put(); const im = new Image(); im.onload = () => put(im); im.onerror = () => put(); im.src = p.src; });
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(17, 8.5), new THREE.MeshBasicMaterial({ map: tx, fog: false })); wall.position.set(0, 5.6, -4.2); const back = new THREE.Mesh(new THREE.BoxGeometry(17.5, 9, .4), mat('#120a2c')); back.position.set(0, 5.6, -4.5); stand.add(wall, back);
    beams = ['#ff7ac8', '#ffe3a0', '#8fd0ff', '#c79bff'].map((c, i) => { const q = new THREE.ConeGeometry(1.5, 12, 20, 1, true); q.translate(0, -6, 0); const m = new THREE.Mesh(q, glow(c, { transparent: true, opacity: .1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.position.set(-6.6 + i * 4.4, 10, -1.5); stand.add(m); return m; });
  }
  function clearPodium() { if (stand) { scene.remove(stand); free(stand); stand = null; beams = []; } if (mode === 'podium') { mode = null; sync(teamsNow); } }
  // drone flight from the rooftop back to the start
  async function intro() { if (calm || !city) return; mode = 'intro'; const n = city.len; await tween(5200, k => { const e = k * k * (3 - 2 * k), p = mainAt(city.L, n * (1 - e)); look.copy(p).add(V(0, 1, 0)); cam.position.set(p.x * .8, p.y + 6 + Math.sin(e * Math.PI) * 5, p.z + 12); cam.lookAt(look); }); mode = null; }

  // ---- render
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })); composer.addPass(new RenderPass(scene, cam));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .3, .6, 1); composer.addPass(bloom); composer.addPass(new OutputPass());
  const resize = () => { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); composer.setPixelRatio(ratio); composer.setSize(w, h); cam.aspect = w / h; if (w > 900) cam.setViewOffset(w, h, -w * .09, 0, w, h); else cam.clearViewOffset(); cam.updateProjectionMatrix(); fit(); };
  // back the camera off until the whole street fits between the scoreboard and the roll button
  const homeP = V(0, 30, 40), homeL = V(0, 0, 0), DIR = V(0, .74, 1).normalize();
  function fit() {
    if (!city) return; const { min, max } = city.box, probe = cam.clone(false), wide = innerWidth > 900; homeL.set(0, 1, (min.z + max.z) / 2 + .5);
    const pts = [min.x, max.x].flatMap(x => [[min.y, max.z], [max.y, min.z]].map(([y, z]) => V(x, y, z)));
    for (let d = 24; d < 110; d += .5) { probe.position.copy(homeL).addScaledVector(DIR, d); probe.lookAt(homeL); probe.updateMatrixWorld(); if (pts.every(p => { const q = p.clone().project(probe); return q.x > (wide ? -.62 : -.98) && q.x < .98 && q.y < .97 && q.y > -.74; })) break; }
    homeP.copy(probe.position);
  }
  const look = V(0, 0, 0), wantP = V(0, 0, 0), wantL = V(0, 0, 0), idle = { t: 0 }; cam.position.set(0, 24, 44); addEventListener('resize', resize); resize();
  let rain = 0, odd = 0, last = performance.now(), slow = 0, frames = 0, acc = 0;
  renderer.setAnimationLoop(now => {
    const raw = (now - last) / 1000, dt = Math.min(.05, raw), T = calm ? 0 : now / 1000; last = now;
    // drop resolution if the machine cannot keep up
    if (raw < .5) { acc += raw; if (++frames === 90) { if (acc / 90 > 1 / 38 && ratio > .75 && ++slow > 1) { ratio = Math.max(.75, ratio - .25); slow = 0; resize(); } frames = acc = 0; } }
    for (const a of anims) { const k = Math.min(1, Math.max(0, (performance.now() - a.t0) / a.ms)); a.f(k); if (k >= 1) { anims.delete(a); a.res(); } }
    const F = fork && groups[fork.ti], k = 1 - Math.exp(-dt * 3); idle.t += dt;
    if (mode !== 'intro') {
      if (mode === 'podium') { const z = city.z0 + 14; const s = innerWidth > 900 ? -4.4 : 0; wantL.set(s, 3.4, z); wantP.set(s + Math.sin(idle.t * .25) * 1.5, 4.8, z + 25.5); beams.forEach((m, i) => { m.rotation.z = Math.sin(T * .9 + i * 1.6) * .45; }); if (!calm && idle.t > rain) { rain = idle.t + 1.6; burst(V(-5 + Math.random() * 12, 11, city.z0 + 14 + Math.random() * 3), { n: 80, color: FW, speed: [1, 5], life: 5, size: .3, g: 2.4, add: false, drag: 1.1 }); } }
      else if (view != null && groups[view]) { const g = groups[view].position; wantL.set(g.x, g.y + .8, g.z - 1.5); wantP.set(g.x * .93, g.y + 7, g.z + 11.5); }
      else if (F) { wantL.set(F.position.x * .8, F.position.y - 1.6, F.position.z - 3); wantP.set(F.position.x * .7, F.position.y + 13, F.position.z + 16); }
      else if (!city) { wantL.set(0, 2, 0); wantP.set(Math.sin(idle.t * .1) * 10, 16, 40); }
      else { wantL.copy(homeL); wantP.copy(homeP); if (!calm) { wantP.x += Math.sin(idle.t * .15) * 2; } }
      cam.position.lerp(wantP, k); look.lerp(wantL, k); cam.lookAt(look);
    }
    if (city) { city.tick.forEach(f => f(T)); if (!simple) city.lifeTick.forEach(f => f(T)); for (const f in city.alleyGlow) city.alleyGlow[f].color.set('#ff3d71').multiplyScalar(fork && +f === fork.pos ? 1.4 + Math.sin(T * 7) * .8 : 1); }
    groups.forEach((g, i) => { const on = mode !== 'podium' && (view === i || fork?.ti === i || turnI === i); g.userData.arrow.visible = on; g.userData.arrow.position.y = 3.9 + Math.sin(T * 4) * .25; g.userData.arrow.rotation.y = T * 2; g.userData.ring.scale.setScalar(on ? 1.15 + Math.sin(T * 5) * .08 : 1); });
    const big = view != null || F || mode ? 1 : 1.3;
    for (const id in heads) { const h = heads[id], on = id === activeId, u = h.userData, party = mode === 'podium' ? groups[u.ti].position.y > 1.8 : cheerI === u.ti && performance.now() < cheerT; h.position.y = u.home.y + (calm ? 0 : Math.abs(Math.sin(T * (party ? 8 : on ? 5 : 2.2) + u.seed)) * (party ? .6 : on ? .35 : .07)); u.arm.rotation.z = party ? -.15 + Math.sin(T * 12 + u.seed) * .35 : -.5 - Math.max(0, Math.sin(T * .9 + u.seed * 3)) * .5; h.scale.setScalar(THREE.MathUtils.lerp(h.scale.x, (on ? 1.4 : 1) * big, k)); }
    for (let i = bursts.length; i--;) { const b = bursts[i]; b.life -= dt; const a = b.p.geometry.attributes.position; b.vel.forEach((v, j) => { v.y -= b.g * dt; v.multiplyScalar(1 - dt * b.drag); a.setXYZ(j, a.getX(j) + v.x * dt, a.getY(j) + v.y * dt, a.getZ(j) + v.z * dt); }); a.needsUpdate = true; b.p.material.opacity = Math.max(0, Math.min(1, b.life / b.max * 1.6)); if (b.life <= 0) { scene.remove(b.p); b.p.geometry.dispose(); b.p.material.dispose(); bursts.splice(i, 1); } }
    if (!simple && (odd ^= 1)) renderer.shadowMap.needsUpdate = true; // shadows at half rate look the same and cost half
    composer.render();
  });
  let turnI = -1;
  const setPot = n => city?.pots.forEach(p => p.forEach((m, i) => { m.visible = i < n; }));
  function setSimple(v) { simple = v; key.castShadow = !v; bloom.enabled = !v; ratio = Math.min(devicePixelRatio, v ? 1 : 1.5); if (city) city.life.visible = !v; resize(); }
  return { setSimple, setBoard, setPot, setFork, setTeams, sync, move, rollDie, fireworks, confetti, cheer, podium, clearPodium, intro, setTurn: i => { turnI = i; }, hideDie: () => { die.visible = false; }, setActive: id => { activeId = id; }, info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, ratio }) };
}
