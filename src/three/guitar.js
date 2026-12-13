// The Astroman, built from measurements (see astroman.json). 1 unit = 100 mm. +x to the bridge, +y to the thin strings, +z towards you.
import * as THREE from 'three'; import D from './astroman.json';
const U = 0.01, L = D.scale * U;
export const fretX = f => L - L / 2 ** (f / 12);
const NUT_W = 0.35, END_W = 0.52; // string spread at the nut and at the saddles
export const stringY = (s, x) => { const k = x / L, w = NUT_W + (END_W - NUT_W) * k; return (w / 5) * (3.5 - s); };
export const STRING_Z = 0.155, FRET_Z = 0.112, BOARD_Z = 0.1;
export const noteX = f => f === 0 ? -0.09 : fretX(f) - Math.min(0.13, (fretX(f) - fretX(f - 1)) * 0.42);
const v2 = a => a.map(([x, y]) => new THREE.Vector2(x * U, y * U));
const smooth = (pts, n) => new THREE.SplineCurve(v2(pts)).getPoints(n);
function shape(...parts) { const s = new THREE.Shape(); let first = true; for (const p of parts) for (const q of p) { first ? s.moveTo(q.x, q.y) : s.lineTo(q.x, q.y); first = false; } s.closePath(); return s; }
const extrude = (s, depth, bevel, seg = 5) => new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: seg, curveSegments: 12 });
const box = (w, h, d, r = 0.02) => { const s = new THREE.Shape(), a = w / 2, b = h / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); return extrude(s, d, Math.min(r, d / 3), 2); };
const cyl = (r, h, r2 = r, seg = 28) => new THREE.CylinderGeometry(r2, r, h, seg).rotateX(Math.PI / 2).translate(0, 0, h / 2);

export function buildGuitar() {
  const g = new THREE.Group(), parts = {}, M = {
    body: new THREE.MeshPhysicalMaterial({ color: 0x050506, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05, metalness: 0 }),
    guard: new THREE.MeshPhysicalMaterial({ color: 0x101218, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.3 }),
    edge: new THREE.MeshStandardMaterial({ color: 0x3a3d46, roughness: 0.5 }),
    maple: new THREE.MeshStandardMaterial({ color: 0xe9cf9c, roughness: 0.45 }), rose: new THREE.MeshStandardMaterial({ color: 0x2a1c18, roughness: 0.8, map: grain() }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xe8ebf0, roughness: 0.16, metalness: 1 }), nickel: new THREE.MeshStandardMaterial({ color: 0xd8d6cf, roughness: 0.28, metalness: 0.9 }),
    black: new THREE.MeshStandardMaterial({ color: 0x141519, roughness: 0.55 }), cover: new THREE.MeshStandardMaterial({ color: 0x23252c, roughness: 0.5 }), nut: new THREE.MeshStandardMaterial({ color: 0xf4efe0, roughness: 0.5 }),
    dot: new THREE.MeshStandardMaterial({ color: 0xf3f0e8, roughness: 0.4 }), dark: new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: 0.9 }), steel: new THREE.MeshStandardMaterial({ color: 0x7d828c, roughness: 0.28, metalness: 1 }),
  };
  const add = (name, mesh, x = 0, y = 0, z = 0) => { mesh.position.set(x, y, z); mesh.userData.part = name; (parts[name] ||= []).push(mesh); g.add(mesh); return mesh; };
  const mk = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; return m; };
  // body
  const bs = shape(smooth([...D.bassCut, ...D.bass, ...D.tail, ...D.treble, ...D.trebleCut], 260), v2(D.pocket)); const bodyGeo = extrude(bs, 0.2, 0.12, 8); bodyGeo.translate(0, 0, -0.39);
  add('body', mk(bodyGeo, M.body)); const TOP = -0.07;
  // pickguard with a lighter bevelled rim, as on the photo
  const gs = shape(smooth(D.guard, 150)); add('pickguard', mk(extrude(gs, 0.012, 0.012, 1), M.edge), 0, 0, TOP); const gi = mk(extrude(gs, 0.004, 0.012, 1), M.guard); gi.scale.set(0.985, 0.985, 1); add('pickguard', gi, 5.6 * 0.015, 0.2 * 0.015, TOP + 0.03);
  const GZ = TOP + 0.046;
  for (const [x, y] of [[431, -46], [497, -46], [560, -70], [625, -66], [417, 106], [500, 96], [560, 94], [640, 127], [679, 128], [648, 52], [463, 106]]) { const s = mk(new THREE.SphereGeometry(0.028, 12, 8), M.chrome); s.scale.z = 0.45; add('pickguard', s, x * U, y * U, GZ); }
  // neck, fretboard, frets
  const nx = 4.7, half = x => (0.215 + 0.075 * (x / 4.66)); const ns = new THREE.Shape([new THREE.Vector2(0, -half(0)), new THREE.Vector2(nx, -half(nx)), new THREE.Vector2(nx, half(nx)), new THREE.Vector2(0, half(0))]);
  const nb = new THREE.Group(); const prof = []; for (let i = 0; i <= 14; i++) { const a = Math.PI * i / 14; prof.push([Math.cos(a), -Math.sin(a)]); }
  const P = [], I = []; const NS = 24; for (let i = 0; i <= NS; i++) { const x = nx * i / NS, w = half(x), dep = 0.15 + 0.03 * i / NS; for (const [c, s] of prof) P.push(x, c * w, 0.045 + s * dep); } const R = prof.length; for (let i = 0; i < NS; i++) for (let j = 0; j < R - 1; j++) { const a = i * R + j, b = a + R; I.push(a, b, a + 1, b, b + 1, a + 1); }
  const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); ng.setIndex(I); ng.computeVertexNormals(); const nm = M.maple.clone(); nm.side = THREE.DoubleSide; add('neck', mk(ng, nm));
  const fb = extrude(ns, 0.04, 0.015, 2); add('fretboard', mk(fb, M.rose), 0, 0, 0.045); // top at 0.1 with bevel
  for (let f = 1; f <= D.frets; f++) { const x = fretX(f), m = mk(new THREE.CapsuleGeometry(0.011, half(x) * 2 - 0.02, 4, 8), M.nickel); m.scale.z = 1; add('frets', m, x, 0, BOARD_Z + 0.002); }
  const dots = [3, 5, 7, 9, 12, 15, 17, 19, 21]; for (const f of dots) { const x = (fretX(f) + fretX(f - 1)) / 2; for (const y of f === 12 ? [-0.125, 0.125] : [0]) add('dots', mk(cyl(0.03, 0.004), M.dot), x, y, BOARD_Z - 0.001); }
  add('nut', mk(box(0.05, 0.43, 0.1, 0.015), M.nut), -0.025, 0, 0.055);
  // headstock
  const hs = shape(smooth(D.head, 90)), hg = extrude(hs, 0.09, 0.025, 3); hg.translate(0, 0, -0.07); const head = mk(hg, [M.body, M.maple]); add('headstock', head); const logo = mk(new THREE.PlaneGeometry(0.56, 0.13), new THREE.MeshBasicMaterial({ map: label('KADENCE'), transparent: true })); logo.castShadow = false; logo.rotation.z = Math.PI; add('headstock', logo, -0.84, 0.235, 0.05);
  const posts = D.tuners.map(([x, y]) => [x * U, y * U]); // string 6 sits nearest the nut
  posts.forEach(([x, y], i) => {
    const s = 6 - i, t = new THREE.Group(), w = mk(cyl(0.058, 0.02), M.chrome), p = mk(cyl(0.026, 0.12), M.chrome); w.position.z = 0.045; p.position.z = 0.05; const ax = mk(new THREE.CylinderGeometry(0.014, 0.014, 0.16, 10), M.chrome), key = mk(new THREE.SphereGeometry(0.062, 18, 14), M.chrome); ax.position.set(-0.02, -0.12, -0.03); key.scale.set(1, 1.15, 0.62); key.position.set(-0.035, -0.23, -0.03); ax.rotation.z = -0.12; t.add(w, p, ax, key); t.children.forEach(c => { c.userData.part = 'tuners'; c.userData.string = s; }); add('tuners', t, x, y, 0); t.userData.key = key; t.userData.string = s;
  });
  add('headstock', mk(box(0.04, 0.03, 0.03, 0.005), M.chrome), -0.42, 0.06, 0.05);
  // pickups: neck single, middle single, bridge humbucker
  const pole = (grp, x, w, n = 6) => { for (let i = 0; i < n; i++) { const s = mk(cyl(0.027, 0.018), M.nickel); s.position.set(x, (w / 5) * (i - 2.5), 0.085); grp.add(s); } };
  const single = (name, x) => { const p = new THREE.Group(), c = mk(capsule(0.17, 0.84, 0.085), M.cover); p.add(c); pole(p, 0, 0.52); for (const y of [-0.5, 0.5]) { const s = mk(new THREE.SphereGeometry(0.026, 10, 8), M.chrome); s.scale.z = 0.5; s.position.set(0, y, 0); p.add(s); } p.children.forEach(c => c.userData.part = name); add(name, p, x * U, 0, GZ - 0.004); };
  single('neckPickup', 491); single('middlePickup', 548);
  const hb = new THREE.Group(); for (const x of [-0.095, 0.095]) { const c = mk(box(0.175, 0.72, 0.07, 0.03), M.cover); c.position.x = x; hb.add(c); pole(hb, x, 0.5); } for (const y of [-0.43, 0.43]) { const e = mk(box(0.1, 0.12, 0.02, 0.02), M.black); e.position.y = y; const s = mk(new THREE.SphereGeometry(0.026, 10, 8), M.chrome); s.position.set(0, y, 0.03); s.scale.z = 0.5; hb.add(e, s); } hb.children.forEach(c => c.userData.part = 'bridgePickup'); add('bridgePickup', hb, 6.03, 0, GZ - 0.004);
  // synchronized tremolo: plate, six saddles, screws, arm
  const plate = mk(box(0.42, 0.8, 0.03, 0.015), M.steel); add('bridge', plate, 6.55, 0, TOP + 0.005); const lip = mk(box(0.03, 0.8, 0.14, 0.01), M.chrome); add('bridge', lip, 6.75, 0, TOP + 0.005);
  for (let s = 1; s <= 6; s++) { const y = stringY(s, L), sd = mk(box(0.24, 0.085, 0.1, 0.012), M.chrome); add('bridge', sd, L + 0.08, y, TOP + 0.045); const roll = mk(new THREE.CylinderGeometry(0.02, 0.02, 0.07, 12), M.nickel); add('bridge', roll, L - 0.005, y, STRING_Z - 0.03); const sc = mk(cyl(0.022, 0.02), M.nickel); add('bridge', sc, 6.39, (s - 3.5) * 0.13, TOP + 0.035); }
  const armPts = [[6.62, 0.36, TOP + 0.05], [6.62, 0.37, 0.3], [6.5, 0.4, 0.42], [6.1, 0.52, 0.44], [5.3, 0.78, 0.4]].map(p => new THREE.Vector3(...p)), arm = new THREE.Group(), tube = mk(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(armPts), 50, 0.026, 10), M.chrome), tip = mk(new THREE.CapsuleGeometry(0.05, 0.16, 6, 14), M.black); tip.position.copy(armPts.at(-1)); tip.rotation.z = Math.PI / 2 - 0.3; arm.add(tube, tip); arm.children.forEach(c => c.userData.part = 'arm'); add('arm', arm); arm.visible = false;
  // knobs, 5-way switch, jack
  const knob = (name, x, y) => { const k = new THREE.Group(), b = mk(new THREE.CylinderGeometry(0.085, 0.095, 0.15, 36).rotateX(Math.PI / 2), M.chrome), t = mk(cyl(0.083, 0.012), M.nickel), mark = mk(new THREE.BoxGeometry(0.012, 0.07, 0.006), M.dark); b.position.z = 0.085; t.position.z = 0.158; mark.position.set(0, 0.045, 0.174); for (let i = 0; i < 24; i++) { const r = mk(new THREE.BoxGeometry(0.008, 0.008, 0.13), M.nickel), a = i / 24 * 6.2832; r.position.set(Math.cos(a) * 0.092, Math.sin(a) * 0.092, 0.085); k.add(r); } k.add(b, t, mark); k.children.forEach(c => c.userData.part = name); add(name, k, x * U, y * U, GZ - 0.01); return k; };
  const knobs = { volume: knob('volume', 608, 56), tone1: knob('tone1', 630, 93), tone2: knob('tone2', 658, 122) };
  const sw = new THREE.Group(), slot = mk(box(0.36, 0.05, 0.006, 0.02), M.dark), lever = new THREE.Group(), stem = mk(new THREE.CylinderGeometry(0.012, 0.014, 0.16, 10).rotateX(Math.PI / 2).translate(0, 0, 0.08), M.chrome), cap = mk(new THREE.CapsuleGeometry(0.034, 0.05, 6, 12).rotateX(Math.PI / 2).translate(0, 0, 0.18), M.black); lever.add(stem, cap); sw.add(slot, lever); sw.rotation.z = 0.62; slot.userData.part = stem.userData.part = cap.userData.part = 'switch'; for (const x of [-0.24, 0.24]) { const s = mk(new THREE.SphereGeometry(0.024, 10, 8), M.chrome); s.position.x = x; s.scale.z = 0.5; s.userData.part = 'switch'; sw.add(s); } add('switch', sw, 5.78, 1.03, GZ);
  const jack = new THREE.Group(), js = new THREE.Shape(); js.absellipse(0, 0, 0.37, 0.16, 0, 6.2832); const jp = mk(extrude(js, 0.015, 0.012, 2), M.chrome), cup = mk(new THREE.SphereGeometry(0.2, 24, 12), M.chrome), hole = mk(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 18), M.dark); cup.scale.set(1.05, 0.42, 0.2); cup.position.z = 0.02; hole.rotation.z = Math.PI / 2 - 0.5; hole.position.set(0.12, 0, 0.05); jack.add(jp, cup, hole); jack.rotation.z = 0.6; jack.children.forEach(c => c.userData.part = 'jack'); add('jack', jack, 7.0, 1.06, TOP);
  // strap buttons and the back: neck plate, tremolo cover
  const btn = (x, y, rz) => { const b = new THREE.Group(), a = mk(new THREE.CylinderGeometry(0.035, 0.06, 0.1, 16), M.chrome), c = mk(new THREE.CylinderGeometry(0.075, 0.06, 0.03, 16), M.chrome); c.position.y = 0.06; b.add(a, c); b.rotation.z = rz; b.children.forEach(c => c.userData.part = 'strap'); add('strap', b, x, y, -0.22); }; btn(3.27, -1.1, Math.PI / 2); btn(7.99, 0.05, -Math.PI / 2);
  add('neckPlate', mk(box(0.64, 0.5, 0.02, 0.03), M.chrome), 4.35, 0, -0.425); add('tremCover', mk(box(1.4, 0.7, 0.02, 0.05), M.guard), 6.0, 0, -0.425); for (const x of [4.12, 4.58]) for (const y of [-0.17, 0.17]) { const s = mk(new THREE.SphereGeometry(0.03, 10, 8), M.nickel); s.scale.z = 0.5; add('neckPlate', s, x, y, -0.43); }
  // strings
  const strings = []; for (let s = 1; s <= 6; s++) strings.push(new GString(s, posts[6 - s], g));
  return { group: g, parts, M, strings, knobs, lever, arm, posts, setSwitch: p => { lever.position.x = [0, 0.13, 0.065, 0, -0.065, -0.13][p]; }, setKnob: (k, v) => { knobs[k].rotation.z = (5 - v) * 0.5; } };
}
function capsule(w, h, d) { const s = new THREE.Shape(), r = w / 2, a = h / 2 - r; s.absarc(0, a, r, 0, Math.PI); s.absarc(0, -a, r, Math.PI, 0); return extrude(s, d - 0.03, 0.015, 3); }
function label(t) { const c = document.createElement('canvas'); c.width = 512; c.height = 88; const x = c.getContext('2d'); x.fillStyle = '#f3b229'; x.font = '900 78px "Bowlby One", Arial Black, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 256, 48, 500); const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; return T; }
function grain() { const c = document.createElement('canvas'); c.width = 1024; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 1024, 64); for (let i = 0; i < 260; i++) { const y = Math.random() * 64; x.strokeStyle = `rgba(20,8,0,${Math.random() * 0.22})`; x.lineWidth = Math.random() * 1.6; x.beginPath(); x.moveTo(Math.random() * 900, y); x.bezierCurveTo(300, y + Math.random() * 3, 700, y - Math.random() * 3, 1024, y + Math.random() * 2); x.stroke(); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.22, 1.6); t.colorSpace = THREE.SRGBColorSpace; return t; }

/** A string that bends down to the pressed fret, and swings as a standing wave when picked. */
class GString {
  N = 72;
  constructor(s, post, g) {
    this.s = s; this.amp = 0; this.dec = 1; this.fret = 0; this.show = 0; this.bend = 0; this.phase = 0; this.r = D.gauges[s - 1] * 25.4 * U * 0.5 * 1.25; this.side = 6; const wound = s >= 4;
    this.geo = new THREE.BufferGeometry(); this.pos = new Float32Array((this.N + 1) * this.side * 3); const idx = []; for (let i = 0; i < this.N; i++) for (let j = 0; j < this.side; j++) { const a = i * this.side + j, b = i * this.side + (j + 1) % this.side, c = a + this.side, d = b + this.side; idx.push(a, c, b, b, c, d); }
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.nor = new Float32Array(this.pos.length); this.geo.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3)); this.geo.setIndex(idx);
    this.mat = new THREE.MeshStandardMaterial({ color: wound ? 0xd9c7a0 : 0xf2f4f8, metalness: 0.75, roughness: 0.3, emissive: 0x000000 }); this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.userData = { part: 'strings', string: s }; g.add(this.mesh);
    // the swing is faster than a screen can show, so a soft ribbon fills the space the string sweeps
    this.rg = new THREE.BufferGeometry(); this.rp = new Float32Array((this.N + 1) * 6); const ri = []; for (let i = 0; i < this.N; i++) ri.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); this.rg.setAttribute('position', new THREE.BufferAttribute(this.rp, 3)); this.rg.setIndex(ri); this.rm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }); this.rib = new THREE.Mesh(this.rg, this.rm); this.rib.frustumCulled = false; g.add(this.rib);
    this.post = post; const tail = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0)]), this.mat); g.add(tail); const c = new THREE.LineCurve3(new THREE.Vector3(0, stringY(s, 0), STRING_Z - 0.004), new THREE.Vector3(post[0], post[1] + 0.022, 0.12)); tail.geometry = new THREE.TubeGeometry(c, 1, this.r, 5); this.update(0);
  }
  pluck(f, v = 0.8) { this.fret = f; this.amp = 0.022 * v * (0.75 + this.s * 0.09); this.dec = 1.1 + this.s * 0.18; }
  damp() { this.amp *= 0.2; }
  update(dt, t = 0) {
    if (dt) { this.amp *= Math.exp(-dt / this.dec * 1.9); if (this.amp < 0.0004) this.amp = 0; } const { N, side, r, s } = this, f = this.fret, x0 = 0, x1 = L, fx = f ? fretX(f) : 0, push = this.press ?? (f ? 1 : 0), w = 2 * Math.PI * (9 + s * 0.7), sw = Math.cos(t * w) * this.amp;
    for (let i = 0; i <= N; i++) {
      const k = i / N, x = x0 + (x1 - x0) * k; let y = stringY(s, x), z = STRING_Z;
      if (f && push) { const fz = FRET_Z + 0.006, behind = fx - Math.min(0.13, (fx - fretX(f - 1)) * 0.42), low = BOARD_Z + 0.022; z = x < behind ? STRING_Z + (low - STRING_Z) * (x / behind) ** 6 : x < fx ? low + (fz - low) * ((x - behind) / (fx - behind)) : fz + (STRING_Z - fz) * Math.min(1, (x - fx) / (L - fx)); z = STRING_Z + (z - STRING_Z) * push; }
      let m = 0; if (x > fx) m = Math.sin(Math.PI * (x - fx) / (L - fx)); const by = this.bend ? this.bend * (x < noteX(f) ? x / noteX(f) : 1 - (x - noteX(f)) / (L - noteX(f))) : 0; y += by; const off = sw * m;
      for (let j = 0; j < side; j++) { const a = j / side * 6.2832, q = (i * side + j) * 3, cy = Math.cos(a), cz = Math.sin(a); this.pos[q] = x; this.pos[q + 1] = y + off + cy * r; this.pos[q + 2] = z + cz * r; this.nor[q + 1] = cy; this.nor[q + 2] = cz; }
      const e = this.amp * m, o = i * 6; this.rp[o] = this.rp[o + 3] = x; this.rp[o + 1] = y - e - r; this.rp[o + 4] = y + e + r; this.rp[o + 2] = this.rp[o + 5] = z;
    }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = this.rg.attributes.position.needsUpdate = true; this.rm.opacity = Math.min(0.5, this.amp * 28); this.rib.visible = this.amp > 0.001;
  }
}
