// 3D view built from the same document. Lazy-loaded the first time the user flips to 3D.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { BY_TYPE, seatsOf, footprintOBB } from './catalog.js';
import { store, begin, end, emit, select, byId } from './state.js';
import { rad, snap, clamp } from './units.js';

const ACCENT = 0xe8553d;

export class View3D {
  constructor(host, hooks = {}) {
    this.host = host;
    this.hooks = hooks;
    this.active = false;
    this.mode = 'orbit';
    this.labelsOn = true;
    this.mats = new Map();
    this.chairOwners = [];

    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }));
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    host.appendChild(r.domElement);
    r.domElement.className = 'gl';

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#e9e5de');
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.05, 500);
    this.controls = new OrbitControls(this.camera, r.domElement);
    this.controls.enableDamping = true;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.04;
    this.controls.minDistance = 1.5;
    this.controls.screenSpacePanning = false;

    const hemi = new THREE.HemisphereLight('#fffaf2', '#b9ae9e', 1.6);
    this.scene.add(hemi);
    const sun = (this.sun = new THREE.DirectionalLight('#fff6e8', 2.2));
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    this.scene.add(sun, sun.target);

    this.venueG = new THREE.Group();
    this.itemsG = new THREE.Group();
    this.selG = new THREE.Group();
    this.labelG = new THREE.Group();
    this.scene.add(this.venueG, this.itemsG, this.selG, this.labelG);

    this.walk = { yaw: 0, pitch: 0, pos: new THREE.Vector3(), eye: 1.6, keys: new Set(), target: null };
    this.ray = new THREE.Raycaster();
    this._t = performance.now();
    this.bind();
    new ResizeObserver(() => this.resize()).observe(host);
  }

  // ---------- lifecycle ----------
  setActive(on) {
    this.active = on;
    if (on) {
      this.resize();
      this.rebuild();
      if (!this._framed) { this.preset('iso', false); this._framed = true; }
      this.loop();
    } else cancelAnimationFrame(this._raf);
  }
  resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  loop() {
    cancelAnimationFrame(this._raf);
    const tick = () => {
      if (!this.active) return;
      this._raf = requestAnimationFrame(tick);
      const now = performance.now(), dt = Math.min((now - this._t) / 1000, 0.05); this._t = now;
      this.updateTween();
      if (this.mode === 'walk') this.updateWalk(dt); else this.controls.update();
      this.cutaway();
      if (this.labelG.children.length) { // fade labels that are too close in walk mode
        const p = this.camera.position;
        for (const sp of this.labelG.children) { const d = Math.hypot(sp.position.x - p.x, sp.position.z - p.z); sp.visible = (this.roots?.get(sp.userData.id)?.visible ?? true) && (this.mode !== 'walk' || (d > 2.2 && d < 16)); }
      }
      this.renderer.render(this.scene, this.camera);
    };
    tick();
  }

  // ---------- materials & textures ----------
  mat(color, o = {}) {
    const key = color + JSON.stringify(o);
    if (!this.mats.has(key)) this.mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0, ...o }));
    return this.mats.get(key);
  }
  floorTexture(kind) {
    this._tex ||= {};
    if (this._tex[kind]) return this._tex[kind];
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const g = c.getContext('2d');
    const rnd = mulberry(7);
    const fills = { wood: '#d9b98f', carpet: '#8c8aa3', concrete: '#c9c6bf', marble: '#f1efea', grass: '#86a965', tile: '#e4e7e8' };
    g.fillStyle = fills[kind] || fills.wood; g.fillRect(0, 0, 512, 512);
    if (kind === 'wood') {
      for (let y = 0; y < 512; y += 32) {
        let x = -rnd() * 200;
        while (x < 512) { const len = 120 + rnd() * 200; g.fillStyle = `hsl(32, ${35 + rnd() * 15}%, ${58 + rnd() * 12}%)`; g.fillRect(x, y, len - 2, 30); x += len; }
        g.fillStyle = 'rgba(80,50,20,.25)'; g.fillRect(0, y + 30, 512, 2);
      }
    } else if (kind === 'carpet') {
      for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${rnd() > 0.5 ? 255 : 0},${rnd() > 0.5 ? 255 : 0},255,.05)`; g.fillRect(rnd() * 512, rnd() * 512, 2, 2); }
    } else if (kind === 'marble') {
      g.strokeStyle = 'rgba(120,115,105,.18)';
      for (let i = 0; i < 14; i++) { g.lineWidth = 0.5 + rnd() * 2; g.beginPath(); let x = rnd() * 512, y = rnd() * 512; g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (rnd() - 0.5) * 140; y += (rnd() - 0.3) * 90; g.lineTo(x, y); } g.stroke(); }
      g.strokeStyle = 'rgba(0,0,0,.08)'; g.lineWidth = 2; for (let k = 0; k <= 512; k += 256) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 512); g.moveTo(0, k); g.lineTo(512, k); g.stroke(); }
    } else if (kind === 'grass') {
      for (let i = 0; i < 16000; i++) { g.fillStyle = `hsl(${85 + rnd() * 30}, 40%, ${30 + rnd() * 25}%)`; g.fillRect(rnd() * 512, rnd() * 512, 1.5, 4); }
    } else if (kind === 'concrete') {
      for (let i = 0; i < 12000; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * 0.06})`; g.fillRect(rnd() * 512, rnd() * 512, 3, 3); }
    } else {
      g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 3; for (let k = 0; k <= 512; k += 128) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 512); g.moveTo(0, k); g.lineTo(512, k); g.stroke(); }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return (this._tex[kind] = t);
  }
  checkerTexture(style) {
    this._ck ||= {};
    if (this._ck[style]) return this._ck[style];
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const a = style === 'wood' ? '#c99a6b' : style === 'led' ? '#ffffff' : '#f4f1ea';
    const b = style === 'wood' ? '#a87444' : style === 'led' ? '#dfe3ff' : '#1d1b18';
    g.fillStyle = a; g.fillRect(0, 0, 128, 128); g.fillStyle = b; g.fillRect(0, 0, 64, 64); g.fillRect(64, 64, 64, 64);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter;
    return (this._ck[style] = t);
  }

  // ---------- scene build ----------
  rebuild() {
    if (!this.active) { this.dirty = true; return; }
    this.dirty = false;
    const doc = store.doc, v = doc.venue;
    disposeGroup(this.venueG); disposeGroup(this.itemsG); disposeGroup(this.labelG);

    // floor
    const tex = this.floorTexture(v.floor).clone(); tex.needsUpdate = true;
    const tile = v.floor === 'wood' ? 4 : v.floor === 'marble' ? 2 : 3;
    tex.repeat.set(v.w / tile, v.d / tile);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(v.w, v.d), new THREE.MeshStandardMaterial({ map: tex, roughness: v.floor === 'marble' ? 0.35 : 0.85 }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(v.w / 2, 0, v.d / 2); floor.receiveShadow = true; floor.userData.floor = true;
    this.venueG.add(floor);
    this.floorMesh = floor;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(v.w * 6 + 80, v.d * 6 + 80), this.mat('#d9d3c9', { roughness: 1 }));
    ground.rotation.x = -Math.PI / 2; ground.position.set(v.w / 2, -0.02, v.d / 2); ground.receiveShadow = true;
    this.venueG.add(ground);
    // walls (cutaway-able)
    const t = 0.25, wm = new THREE.MeshStandardMaterial({ color: v.wall, roughness: 0.9, side: THREE.DoubleSide });
    this.walls = [];
    const mk = (w, d, x, z, side) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, v.h, d), wm);
      m.position.set(x, v.h / 2, z); m.castShadow = true; m.receiveShadow = true; m.userData.side = side;
      this.venueG.add(m); this.walls.push(m);
    };
    mk(v.w + 2 * t, t, v.w / 2, -t / 2, 'n');
    mk(v.w + 2 * t, t, v.w / 2, v.d + t / 2, 's');
    mk(t, v.d, -t / 2, v.d / 2, 'w');
    mk(t, v.d, v.w + t / 2, v.d / 2, 'e');
    // skirting line
    const base = new THREE.Mesh(new THREE.BoxGeometry(v.w, 0.002, v.d), this.mat('#000', { transparent: true, opacity: 0 }));
    base.visible = false; this.venueG.add(base);

    // light rig sized to venue
    const span = Math.max(v.w, v.d);
    this.sun.position.set(v.w * 0.2, span * 1.2, v.d * 0.1);
    this.sun.target.position.set(v.w / 2, 0, v.d / 2);
    const sc = this.sun.shadow.camera;
    sc.left = -span * 0.9; sc.right = span * 0.9; sc.top = span * 0.9; sc.bottom = -span * 0.9; sc.near = 0.5; sc.far = span * 4;
    sc.updateProjectionMatrix();

    // items
    this.chairs = []; this.chairOwners = [];
    this.roots = new Map();
    for (const it of doc.items) {
      const def = BY_TYPE[it.type];
      const g = new THREE.Group();
      g.userData.id = it.id;
      g.position.set(it.x, 0, it.y);
      g.rotation.y = -rad(it.rot);
      this.itemsG.add(g);
      this.roots.set(it.id, g);
      def.build(this.kit(g, it), it);
      g.traverse((o) => { if (o.isMesh) { o.castShadow = !o.userData.noShadow; o.receiveShadow = true; } });
      if (this.labelsOn && it.label && it.type !== 'text') this.addLabel(it);
      if (it.type === 'text' && it.label) this.addLabel(it, true);
    }
    this.buildChairs();
    this.syncSelection();
  }

  kit(g, it) {
    const V = this;
    const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
    const box = (w, h, d, mat, x = 0, y = h / 2, z = 0) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
    const cyl = (rt, rb, h, mat, x = 0, y = h / 2, z = 0, seg = 32) => add(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z);
    const cloth = (c = '#fffdf8') => V.mat(c, { roughness: 0.95 });
    const vh = store.doc.venue.h;
    return {
      table(it, shape, h, color = '#fffdf8', clothed = true) {
        if (shape === 'round') {
          cyl(it.w / 2, it.w / 2 + 0.03, h, cloth(color), 0, h / 2, 0, 48);
          V.centerpiece(g, 0, 0, h, it);
        } else if (clothed) {
          box(it.w, 0.04, it.d, cloth(color), 0, h - 0.02);
          box(it.w + 0.04, h - 0.04, it.d + 0.04, cloth(color), 0, (h - 0.04) / 2);
          if (it.type !== 'gift' && it.w > 1.5) for (let x = -it.w / 2 + 1.2; x < it.w / 2 - 0.6; x += 2.2) V.centerpiece(g, x, 0, h, it, 0.6);
        } else {
          box(it.w, 0.04, it.d, V.mat(color, { roughness: 0.6 }), 0, h - 0.02);
          for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) box(0.04, h - 0.04, 0.04, V.mat('#6d665c'), sx * (it.w / 2 - 0.05), (h - 0.04) / 2, sz * (it.d / 2 - 0.05));
        }
      },
      chairs(it) { for (const s of seatsOf(it)) { V.chairs.push({ it, s }); V.chairOwners.push(it.id); } },
      flowers(it, x, z, h) { V.centerpiece(g, x, z, h, it, 1.2); },
      highboy(it) {
        const r = it.w / 2;
        cyl(r, r, 0.03, cloth(), 0, 1.08);
        add(new THREE.LatheGeometry([new THREE.Vector2(0.18, 0), new THREE.Vector2(0.3, 0.02), new THREE.Vector2(0.12, 0.55), new THREE.Vector2(r * 0.98, 1.065), new THREE.Vector2(0, 1.07)], 32), cloth());
      },
      sofa(it) {
        const m = V.mat(it.color, { roughness: 0.95 });
        box(it.w, 0.42, it.d, m, 0, 0.21);
        box(it.w, 0.45, 0.2, m, 0, 0.62, it.d / 2 - 0.1);
        box(0.18, 0.25, it.d, m, -it.w / 2 + 0.09, 0.55); box(0.18, 0.25, it.d, m, it.w / 2 - 0.09, 0.55);
        box(it.w - 0.4, 0.1, it.d - 0.3, V.mat(shadeHex(it.color, 1.15), { roughness: 1 }), 0, 0.47, -0.05);
      },
      stage(it) {
        const h = it.h || 0.6;
        box(it.w, h - 0.04, it.d, V.mat('#2b2823'), 0, (h - 0.04) / 2);
        box(it.w, 0.04, it.d, V.mat('#4a443d', { roughness: 0.5 }), 0, h - 0.02);
        // steps on the right front corner
        const steps = Math.max(1, Math.round(h / 0.18));
        for (let i = 0; i < steps; i++) box(1.0, (h * (i + 1)) / steps, 0.3, V.mat('#3a3632'), it.w / 2 + 0.5, (h * (i + 1)) / steps / 2, it.d / 2 - 0.15 - (steps - 1 - i) * 0.3);
      },
      danceFloor(it) {
        const t = V.checkerTexture(it.style || 'checker').clone(); t.needsUpdate = true; t.repeat.set(it.w, it.d);
        const m = box(it.w, 0.02, it.d, new THREE.MeshStandardMaterial({ map: t, roughness: 0.25, metalness: 0.05, emissive: it.style === 'led' ? new THREE.Color('#8a90ff') : new THREE.Color('#000'), emissiveIntensity: it.style === 'led' ? 0.25 : 0 }), 0, 0.01);
        m.userData.noShadow = true;
      },
      screen(it) {
        const sh = Math.min(it.w * 0.5625, vh - 2.1);
        box(it.w, sh, 0.06, V.mat('#f7f8ff', { emissive: new THREE.Color('#9fb3ff'), emissiveIntensity: 0.35 }), 0, 1.9 + sh / 2, 0.02);
        box(it.w + 0.1, sh + 0.1, 0.05, V.mat('#1d1b18'), 0, 1.9 + sh / 2, -0.04);
        for (const sx of [-1, 1]) box(0.06, 1.9 + sh, 0.06, V.mat('#1d1b18'), sx * (it.w / 2 + 0.05), (1.9 + sh) / 2, -0.04);
      },
      dj(it) {
        box(it.w, 1.05, it.d, V.mat('#1d1b18'), 0, 0.525);
        box(it.w * 0.98, 0.5, 0.02, V.mat('#e8553d', { emissive: new THREE.Color('#e8553d'), emissiveIntensity: 0.5 }), 0, 0.55, it.d / 2 + 0.005);
        for (const sx of [-1, 1]) cyl(0.16, 0.16, 0.04, V.mat('#5c564d'), sx * it.w / 4, 1.07, 0);
      },
      podium(it) {
        add(new THREE.CylinderGeometry(0.3, 0.26, 1.1, 4, 1), V.mat('#7a5a3a', { roughness: 0.55 }), 0, 0.55, 0).rotation.y = Math.PI / 4;
        box(0.62, 0.04, 0.5, V.mat('#5e4129'), 0, 1.14).rotation.x = -0.25;
      },
      speaker(it) {
        cyl(0.02, 0.02, 1.3, V.mat('#2b2823'), 0, 0.65);
        box(it.w, 0.75, it.d, V.mat('#1d1b18', { roughness: 0.4 }), 0, 1.3 + 0.375);
      },
      bar(it) {
        const wood = V.mat('#8a5a33', { roughness: 0.5 });
        box(it.w, 1.05, it.d, wood, 0, 0.525);
        box(it.w + 0.1, 0.05, it.d + 0.15, V.mat('#2b2823', { roughness: 0.2, metalness: 0.2 }), 0, 1.075, 0.05);
        // back bar shelf with bottles
        box(it.w, 0.9, 0.45, wood, 0, 0.45, -it.d / 2 - 0.95);
        const glass = V.mat('#3d7a5a', { roughness: 0.1, metalness: 0.1 });
        for (let x = -it.w / 2 + 0.15; x < it.w / 2 - 0.1; x += 0.22) cyl(0.04, 0.04, 0.3, glass, x, 1.05, -it.d / 2 - 0.95, 8);
      },
      buffet(it) {
        box(it.w, 0.04, it.d, cloth(), 0, 0.74); box(it.w + 0.04, 0.72, it.d + 0.04, cloth(), 0, 0.36);
        const steel = V.mat('#c9c9cf', { roughness: 0.25, metalness: 0.8 });
        const n = Math.max(1, Math.floor(it.w / 0.6));
        for (let i = 0; i < n; i++) {
          const x = -it.w / 2 + ((i + 0.5) * it.w) / n;
          const m = add(new THREE.CylinderGeometry(0.2, 0.2, 0.45, 16, 1, false, 0, Math.PI), steel, x, 0.78, 0);
          m.rotation.z = Math.PI / 2; m.rotation.y = Math.PI / 2;
        }
      },
      cake(it) {
        cyl(it.w / 2, it.w / 2 + 0.02, 0.76, cloth('#fff7e6'), 0, 0.38, 0, 40);
        let y = 0.76, r = it.w * 0.2;
        for (let i = 0; i < 3; i++) { cyl(r, r, 0.16, V.mat('#fffaf3', { roughness: 0.6 }), 0, y + 0.08, 0, 32); y += 0.16; r *= 0.72; }
        V.centerpiece(g, 0, 0, y, it, 0.35);
      },
      gifts() {
        const cols = ['#e8553d', '#3a86ff', '#f2a541', '#8338ec'];
        for (let i = 0; i < 4; i++) { const s = 0.18 + (i % 2) * 0.1; box(s, s, s, V.mat(cols[i]), -0.5 + i * 0.32, 0.76 + s / 2, (i % 2) * 0.1 - 0.05); }
      },
      desk(it) {
        box(it.w, 1.0, it.d, V.mat('#f3efe6', { roughness: 0.6 }), 0, 0.5);
        box(it.w, 0.3, 0.02, V.mat('#2f6f5e'), 0, 0.75, it.d / 2 + 0.01);
      },
      photo(it) {
        box(it.w, 2.4, 0.08, V.mat('#ff9ec4', { roughness: 0.9 }), 0, 1.2, -it.d / 2 + 0.04);
        cyl(0.02, 0.06, 1.4, V.mat('#2b2823'), 0, 0.7, it.d / 2 - 0.35, 8);
        box(0.25, 0.18, 0.15, V.mat('#1d1b18'), 0, 1.45, it.d / 2 - 0.35);
      },
      arch(it) {
        const r = it.w / 2 - 0.1, flowers = V.mat(it.color, { roughness: 1 }), post = V.mat('#f3efe6', { roughness: 0.6 });
        for (const sx of [-1, 1]) cyl(0.05, 0.05, 2.0, post, sx * r, 1.0, 0, 12);
        const arc = add(new THREE.TorusGeometry(r, 0.05, 8, 40, Math.PI), post, 0, 2.0, 0);
        arc.rotation.z = 0;
        const rnd = mulberry(3);
        for (let i = 0; i < 26; i++) {
          const a = Math.PI * (0.05 + rnd() * 0.5), side = rnd() > 0.5 ? 1 : -1;
          const m = add(new THREE.IcosahedronGeometry(0.12 + rnd() * 0.1, 0), i % 3 ? flowers : V.mat('#7fa36b', { roughness: 1 }), Math.cos(a) * r * side, 2.0 + Math.sin(a) * r, (rnd() - 0.5) * 0.2);
          m.castShadow = false;
        }
      },
      flat(it, color, h) { const m = box(it.w, h, it.d, V.mat(color, { roughness: 1 }), 0, h / 2); m.userData.noShadow = true; },
      plant(it) {
        const r = it.w / 2;
        cyl(r * 0.55, r * 0.42, r * 0.9, V.mat('#cfc4b3', { roughness: 0.7 }), 0, r * 0.45, 0, 16);
        const leaf = V.mat('#5f8a4a', { roughness: 1, flatShading: true });
        const rnd = mulberry(it.id.length * 7 + it.w * 10);
        for (let i = 0; i < 6; i++) add(new THREE.IcosahedronGeometry(r * (0.45 + rnd() * 0.25), 0), leaf, (rnd() - 0.5) * r, r * 1.1 + rnd() * r * 1.3, (rnd() - 0.5) * r);
      },
      booth(it) {
        const wall = V.mat('#f4f2ee', { roughness: 0.9 }), brand = V.mat(it.color, { roughness: 0.6 });
        box(it.w, 2.5, 0.06, wall, 0, 1.25, -it.d / 2 + 0.03);
        box(0.06, 2.5, it.d, wall, -it.w / 2 + 0.03, 1.25, 0);
        box(0.06, 2.5, it.d, wall, it.w / 2 - 0.03, 1.25, 0);
        box(it.w, 0.3, 0.08, brand, 0, 2.45, -it.d / 2 + 0.08);
        box(it.w * 0.6, 1.0, 0.5, brand, 0, 0.5, it.d / 2 - 0.45);
        box(it.w * 0.6 + 0.04, 0.03, 0.54, V.mat('#ffffff'), 0, 1.015, it.d / 2 - 0.45);
      },
      wall(it) { box(it.w, vh, it.d, V.mat(store.doc.venue.wall, { roughness: 0.9 }), 0, vh / 2); },
      door(it) {
        const frame = V.mat('#3a3632');
        box(it.w, 2.3, 0.06, V.mat(it.exit ? '#2f9e5b' : '#7a5a3a', { roughness: 0.6 }), 0, 1.15, -it.d / 2 + 0.03);
        box(0.02, 2.2, 0.08, frame, 0, 1.1, -it.d / 2 + 0.05);
        if (it.exit) box(0.5, 0.2, 0.04, V.mat('#2f9e5b', { emissive: new THREE.Color('#2f9e5b'), emissiveIntensity: 1 }), 0, 2.55, -it.d / 2 + 0.06);
      },
      pillar(it) {
        if (it.shape === 'round') cyl(it.w / 2, it.w / 2, vh, V.mat('#d8d2c7'), 0, vh / 2, 0, 24);
        else box(it.w, vh, it.d, V.mat('#d8d2c7'), 0, vh / 2);
      },
      zone(it) {
        const m = box(it.w, 0.004, it.d, new THREE.MeshBasicMaterial({ color: it.color, transparent: true, opacity: 0.22, depthWrite: false }), 0, 0.004);
        m.userData.noShadow = true; m.userData.noPick = true;
      },
    };
  }

  centerpiece(g, x, z, h, it, scale = 1) {
    const rnd = mulberry((it.x * 13 + it.y * 7 + x) | 0);
    const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * scale, 0.06 * scale, 0.22 * scale, 10), this.mat('#e6eef0', { roughness: 0.1, transparent: true, opacity: 0.8 }));
    vase.position.set(x, h + 0.11 * scale, z); g.add(vase);
    const pal = ['#f6d6de', '#ffffff', '#f2a541', '#e8553d'];
    for (let i = 0; i < 5; i++) {
      const f = new THREE.Mesh(new THREE.IcosahedronGeometry((0.06 + rnd() * 0.05) * scale, 0), this.mat(pal[i % pal.length], { roughness: 1, flatShading: true }));
      f.position.set(x + (rnd() - 0.5) * 0.18 * scale, h + (0.26 + rnd() * 0.08) * scale, z + (rnd() - 0.5) * 0.18 * scale); g.add(f);
    }
  }

  buildChairs() {
    if (this.chairMesh) this.itemsG.remove(this.chairMesh);
    const n = this.chairs.length;
    if (!n) { this.chairMesh = null; return; }
    if (!this.chairGeo) this.chairGeo = chairGeometry();
    const m = new THREE.InstancedMesh(this.chairGeo, this.mat('#efe7da', { roughness: 0.55 }), n);
    m.castShadow = true; m.receiveShadow = true;
    this.chairMesh = m;
    this.updateChairMatrices();
    this.itemsG.add(m);
  }
  updateChairMatrices() {
    const m = this.chairMesh; if (!m) return;
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0);
    const lift = (it) => (it.type === 'chairs' || it.type === 'chair') ? 0 : 0;
    this.chairs.forEach(({ it, s: st }, i) => {
      const a = rad(it.rot), c = Math.cos(a), sn = Math.sin(a);
      p.set(it.x + st.x * c - st.y * sn, lift(it), it.y + st.x * sn + st.y * c);
      q.setFromAxisAngle(Y, -(a + st.r));
      M.compose(p, q, s); m.setMatrixAt(i, M);
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }

  addLabel(it, big = false) {
    const def = BY_TYPE[it.type];
    const c = document.createElement('canvas');
    const g = c.getContext('2d');
    const fs = 64;
    g.font = `700 ${fs}px Inter, system-ui, sans-serif`;
    const w = Math.ceil(g.measureText(it.label).width) + 48;
    c.width = w; c.height = fs + 36;
    g.font = `700 ${fs}px Inter, system-ui, sans-serif`;
    g.fillStyle = big ? 'rgba(0,0,0,0)' : 'rgba(255,253,248,.92)';
    g.beginPath(); g.roundRect ? g.roundRect(0, 0, c.width, c.height, c.height / 2) : g.rect(0, 0, c.width, c.height); g.fill();
    g.fillStyle = '#2b2823'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(it.label, c.width / 2, c.height / 2 + 3);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    // constant on-screen size so labels stay readable from far away and don't swamp the view up close
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, sizeAttenuation: false }));
    const h = (big ? 0.05 : 0.034) * (this.camera.aspect < 1 ? 0.65 : 1);
    sp.scale.set((h * c.width) / c.height, h, 1);
    const tall = { stage: (it.h || 0.6) + 0.5, screen: 4.2, arch: 3.0, booth: 3.0, photo: 2.8, wall: store.doc.venue.h + 0.3, pillar: store.doc.venue.h + 0.3, zone: 0.3, dance: 0.3, runner: 0.3 }[it.type] ?? 1.6;
    sp.position.set(it.x, big ? 0.3 : tall, it.y);
    sp.renderOrder = 10;
    sp.userData.id = it.id;
    this.labelG.add(sp);
    void def;
  }

  syncSelection() {
    disposeGroup(this.selG);
    if (!this.active) return;
    for (const id of store.sel) {
      const it = byId(id); if (!it) continue;
      const o = footprintOBB(it);
      const shape = new THREE.Shape();
      if (o.round) shape.absellipse(0, 0, o.hw + 0.06, o.hd + 0.06, 0, Math.PI * 2);
      else { const w = o.hw + 0.06, d = o.hd + 0.06; shape.moveTo(-w, -d); shape.lineTo(w, -d); shape.lineTo(w, d); shape.lineTo(-w, d); shape.lineTo(-w, -d); }
      const hole = new THREE.Path();
      if (o.round) hole.absellipse(0, 0, o.hw - 0.0, o.hd - 0.0, 0, Math.PI * 2, true);
      else { const w = o.hw, d = o.hd; hole.moveTo(-w, -d); hole.lineTo(-w, d); hole.lineTo(w, d); hole.lineTo(w, -d); hole.lineTo(-w, -d); }
      shape.holes.push(hole);
      const m = new THREE.Mesh(new THREE.ShapeGeometry(shape, 48), new THREE.MeshBasicMaterial({ color: ACCENT, depthWrite: false, transparent: true, opacity: 0.95 }));
      m.rotation.x = -Math.PI / 2; m.rotation.z = -o.a; m.position.set(o.x, 0.03, o.y);
      this.selG.add(m);
    }
  }

  // live position updates (dragging) without full rebuild
  liveUpdate() {
    if (!this.active || !this.roots) return;
    for (const it of store.doc.items) {
      const g = this.roots.get(it.id); if (!g) continue;
      g.position.set(it.x, 0, it.y); g.rotation.y = -rad(it.rot);
    }
    for (const sp of this.labelG.children) { const it = byId(sp.userData.id); if (it) { sp.position.x = it.x; sp.position.z = it.y; } }
    this.updateChairMatrices();
    this.syncSelection();
  }

  cutaway() {
    if (!this.walls) return;
    const v = store.doc.venue, p = this.camera.position;
    for (const w of this.walls) {
      const s = w.userData.side;
      const outside = (s === 'n' && p.z < 0) || (s === 's' && p.z > v.d) || (s === 'w' && p.x < 0) || (s === 'e' && p.x > v.w);
      w.visible = this.mode === 'walk' || !outside;
    }
    // doors sit in the walls: hide them with their wall
    if (this.roots) for (const it of store.doc.items) {
      if (it.type !== 'door') continue;
      const g = this.roots.get(it.id); if (!g) continue;
      const side = it.y > v.d - 0.6 ? 's' : it.y < 0.6 ? 'n' : it.x < 0.6 ? 'w' : it.x > v.w - 0.6 ? 'e' : null;
      const wall = side && this.walls.find((w) => w.userData.side === side);
      g.visible = !wall || wall.visible;
    }
  }

  // ---------- cameras ----------
  preset(name, animate = true) {
    const v = store.doc.venue, span = Math.max(v.w, v.d);
    const c = new THREE.Vector3(v.w / 2, 0, v.d / 2);
    if (name === 'walk' || name === 'front') { // start just inside the main entrance, looking into the room
      const doors = store.doc.items.filter((i) => i.type === 'door');
      const door = doors.find((d) => !d.exit) || doors[0];
      let p = new THREE.Vector3(v.w / 2, 0, v.d - 1.2);
      if (door) { const a = rad(door.rot); p = new THREE.Vector3(door.x - Math.sin(a) * 1.6, 0, door.y + Math.cos(a) * 1.6); }
      const focus = store.doc.items.find((i) => ['stage', 'arch', 'screen', 'sweetheart', 'head'].includes(i.type)) || { x: v.w / 2, y: v.d / 2 };
      this.enterWalk(p, Math.atan2(focus.x - p.x, focus.y - p.z), -0.08);
      return;
    }
    this.exitWalk();
    let pos;
    if (name === 'top') pos = new THREE.Vector3(v.w / 2, span * 1.35 * Math.max(1, 1 / Math.max(this.camera.aspect, 0.3)), v.d / 2 + 0.01);
    else {
      const k = Math.max(1, 1.25 / Math.max(this.camera.aspect, 0.3)); // portrait screens need to back off
      pos = new THREE.Vector3(v.w / 2 + span * 0.35 * k, span * 0.75 * k, v.d / 2 + (v.d / 2 + span * 0.55) * k);
    }
    this.tweenTo(pos, c, animate);
  }
  tweenTo(pos, target, animate = true) {
    if (!animate) { this.camera.position.copy(pos); this.controls.target.copy(target); this.controls.update(); return; }
    this.tween = { t0: performance.now(), dur: 650, p0: this.camera.position.clone(), p1: pos, c0: this.controls.target.clone(), c1: target };
  }
  updateTween() {
    const tw = this.tween; if (!tw) return;
    const k = clamp((performance.now() - tw.t0) / tw.dur, 0, 1), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    this.camera.position.lerpVectors(tw.p0, tw.p1, e);
    this.controls.target.lerpVectors(tw.c0, tw.c1, e);
    if (k >= 1) this.tween = null;
  }
  // first-person
  enterWalk(pos, yaw, pitch, eye = 1.6) {
    this.mode = 'walk';
    this.controls.enabled = false;
    this.tween = null;
    this.walk.pos.copy(pos); this.walk.yaw = yaw; this.walk.pitch = pitch; this.walk.eye = eye;
    this.applyWalk();
    this.hooks.mode?.('walk');
  }
  exitWalk() {
    if (this.mode !== 'walk') return;
    this.mode = 'orbit';
    this.controls.enabled = true;
    const dir = new THREE.Vector3(); this.camera.getWorldDirection(dir);
    this.controls.target.copy(this.camera.position).addScaledVector(dir, 6).setY(0);
    this.hooks.mode?.('orbit');
  }
  applyWalk() {
    const w = this.walk;
    this.camera.position.set(w.pos.x, w.eye, w.pos.z);
    const dir = new THREE.Vector3(Math.sin(w.yaw) * Math.cos(w.pitch), Math.sin(w.pitch), Math.cos(w.yaw) * Math.cos(w.pitch));
    this.camera.lookAt(this.camera.position.clone().add(dir));
  }
  updateWalk(dt) {
    const w = this.walk, k = w.keys, v = store.doc.venue;
    let f = 0, s = 0;
    if (k.has('KeyW') || k.has('ArrowUp') || k.has('fwd')) f += 1;
    if (k.has('KeyS') || k.has('ArrowDown') || k.has('back')) f -= 1;
    if (k.has('KeyA')) s -= 1;
    if (k.has('KeyD')) s += 1;
    if (k.has('ArrowLeft') || k.has('left')) w.yaw += dt * 1.8;
    if (k.has('ArrowRight') || k.has('right')) w.yaw -= dt * 1.8;
    const sp = (k.has('ShiftLeft') ? 5 : 2.4) * dt;
    if (f || s) {
      w.target = null;
      w.pos.x += (Math.sin(w.yaw) * f - Math.cos(w.yaw) * s) * sp;
      w.pos.z += (Math.cos(w.yaw) * f + Math.sin(w.yaw) * s) * sp;
    }
    if (w.target) {
      const d = w.target.clone().sub(w.pos); d.y = 0;
      const L = d.length();
      if (L < 0.05) w.target = null; else w.pos.addScaledVector(d, Math.min(1, (dt * 4)));
    }
    w.pos.x = clamp(w.pos.x, 0.3, v.w - 0.3); w.pos.z = clamp(w.pos.z, 0.3, v.d - 0.3);
    this.applyWalk();
  }
  viewFrom(it) {
    if (!it) return;
    const v = store.doc.venue;
    const focusTypes = ['stage', 'arch', 'screen', 'sweetheart', 'head', 'podium', 'dj'];
    const foci = store.doc.items.filter((o) => focusTypes.includes(o.type) && o.id !== it.id);
    let seat = { x: it.x, y: it.y };
    const seats = seatsOf(it);
    if (seats.length) { // pick the seat furthest from the focus to stress-test sight lines
      const a = rad(it.rot), c = Math.cos(a), sn = Math.sin(a);
      const ws = seats.map((s) => ({ x: it.x + s.x * c - s.y * sn, y: it.y + s.x * sn + s.y * c }));
      const f = foci[0] || { x: v.w / 2, y: 0 };
      ws.sort((p, q) => Math.hypot(q.x - f.x, q.y - f.y) - Math.hypot(p.x - f.x, p.y - f.y));
      seat = ws[0];
    }
    let target = { x: v.w / 2, y: 0 };
    if (foci.length) { foci.sort((p, q) => Math.hypot(p.x - seat.x, p.y - seat.y) - Math.hypot(q.x - seat.x, q.y - seat.y)); target = foci[0]; }
    const yaw = Math.atan2(target.x - seat.x, target.y - seat.y);
    this.enterWalk(new THREE.Vector3(seat.x, 0, seat.y), yaw, -0.03, seats.length ? 1.2 : 1.6);
  }

  // ---------- input ----------
  bind() {
    const el = this.renderer.domElement;
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const ndc = (e) => { const r = el.getBoundingClientRect(); return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); };
    const pick = (e) => {
      this.ray.setFromCamera(ndc(e), this.camera);
      const hits = this.ray.intersectObjects([...this.itemsG.children], true);
      for (const h of hits) {
        if (h.object.userData.noPick) continue;
        if (h.object === this.chairMesh) return byId(this.chairOwners[h.instanceId]);
        let o = h.object; while (o && !o.userData.id) o = o.parent;
        if (o) return byId(o.userData.id);
      }
      return null;
    };
    const floorPt = (e) => { this.ray.setFromCamera(ndc(e), this.camera); const p = new THREE.Vector3(); return this.ray.ray.intersectPlane(plane, p) ? p : null; };

    el.addEventListener('pointerdown', (e) => {
      this._down = { x: e.clientX, y: e.clientY, t: performance.now() };
      if (this.mode === 'walk') { this.look = { x: e.clientX, y: e.clientY, yaw: this.walk.yaw, pitch: this.walk.pitch }; el.setPointerCapture(e.pointerId); return; }
      if (e.button !== 0) return;
      const it = pick(e);
      if (it && store.sel.has(it.id) && !it.locked) {
        const p = floorPt(e); if (!p) return;
        this.controls.enabled = false;
        el.setPointerCapture(e.pointerId);
        const items = [...store.sel].map(byId).filter((i) => i && !i.locked);
        this.drag3 = { p0: p, items: items.map((i) => ({ i, x: i.x, y: i.y })), moved: false };
      }
    });
    el.addEventListener('pointermove', (e) => {
      if (this.look) {
        this.walk.yaw = this.look.yaw - (e.clientX - this.look.x) * 0.005;
        this.walk.pitch = clamp(this.look.pitch - (e.clientY - this.look.y) * 0.004, -1.2, 1.2);
        return;
      }
      if (!this.drag3) return;
      const p = floorPt(e); if (!p) return;
      const d = this.drag3;
      if (!d.moved) { d.moved = true; begin(); }
      const st = store.doc.venue.unit === 'ft' ? 0.1524 : 0.25;
      let dx = p.x - d.p0.x, dz = p.z - d.p0.z;
      if (!e.altKey) { const a = d.items[0]; dx = snap(a.x + dx, st) - a.x; dz = snap(a.y + dz, st) - a.y; }
      for (const o of d.items) { o.i.x = +(o.x + dx).toFixed(3); o.i.y = +(o.y + dz).toFixed(3); }
      emit('live');
    });
    const up = (e) => {
      const click = this._down && Math.hypot(e.clientX - this._down.x, e.clientY - this._down.y) < 5;
      if (this.look) { this.look = null; return; }
      if (this.drag3) {
        const moved = this.drag3.moved; this.drag3 = null; this.controls.enabled = true;
        if (moved) { end(); emit('doc'); return; }
      }
      if (click && e.button === 0 && this.mode === 'orbit') {
        const it = pick(e);
        if (it) { if (e.shiftKey) { store.sel.has(it.id) ? store.sel.delete(it.id) : store.sel.add(it.id); emit('sel'); } else select([it.id]); }
        else if (store.sel.size) { store.sel.clear(); emit('sel'); }
      }
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', () => { this.look = null; if (this.drag3) { this.drag3 = null; this.controls.enabled = true; end(); } });
    el.addEventListener('dblclick', (e) => {
      const p = floorPt(e); if (!p) return;
      const v = store.doc.venue;
      if (p.x < 0 || p.z < 0 || p.x > v.w || p.z > v.d) return;
      if (this.mode === 'walk') { this.walk.target = new THREE.Vector3(p.x, 0, p.z); return; }
      const it = pick(e);
      if (it) { this.hooks.dblItem?.(it); return; }
      this.enterWalk(new THREE.Vector3(p.x, 0, p.z), Math.atan2(v.w / 2 - p.x, 0 - p.z), 0);
    });
    el.addEventListener('wheel', (e) => {
      if (this.mode !== 'walk') return;
      e.preventDefault();
      const w = this.walk, step = -e.deltaY * 0.01;
      w.pos.x += Math.sin(w.yaw) * step; w.pos.z += Math.cos(w.yaw) * step;
    }, { passive: false });
    window.addEventListener('keydown', (e) => { if (this.active && this.mode === 'walk' && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) { this.walk.keys.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault(); } });
    window.addEventListener('keyup', (e) => this.walk.keys.delete(e.code));
    window.addEventListener('blur', () => this.walk.keys.clear());
  }

  floorAt(cx, cy) {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), this.camera);
    const p = new THREE.Vector3();
    return this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p) ? p : null;
  }

  snapshot() { this.renderer.render(this.scene, this.camera); return this.renderer.domElement.toDataURL('image/png'); }

  async exportGLB() {
    const { GLTFExporter } = await import('three/addons/GLTFExporter.js');
    const ex = new GLTFExporter();
    const root = new THREE.Group();
    root.add(this.venueG.clone(), this.itemsG.clone());
    return new Promise((res, rej) => ex.parse(root, (r) => res(new Blob([r], { type: 'model/gltf-binary' })), rej, { binary: true }));
  }
}

// ---------- helpers ----------
function disposeGroup(g) {
  for (const c of [...g.children]) {
    c.traverse((o) => { if (o.geometry && !o.geometry.userData?.shared) o.geometry.dispose(); if (o.isSprite) { o.material.map?.dispose(); o.material.dispose(); } });
    g.remove(c);
  }
}
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function shadeHex(hex, f) { const c = new THREE.Color(hex); c.multiplyScalar(f); return '#' + c.getHexString(); }

// A chair as one merged geometry (seat, back, 4 legs). Faces -z in plan (= -y in 2D) when unrotated.
function chairGeometry() {
  const parts = [];
  const B = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); parts.push(g); };
  B(0.44, 0.06, 0.42, 0, 0.46, -0.01);       // seat
  B(0.44, 0.48, 0.05, 0, 0.73, 0.19);         // back (towards +z)
  for (const [x, z] of [[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]]) B(0.035, 0.44, 0.035, x, 0.22, z);
  const merged = mergeBoxes(parts);
  merged.userData.shared = true;
  return merged;
}
function mergeBoxes(geos) {
  let vCount = 0, iCount = 0;
  for (const g of geos) { vCount += g.attributes.position.count; iCount += g.index.count; }
  const pos = new Float32Array(vCount * 3), nor = new Float32Array(vCount * 3), idx = new Uint32Array(iCount);
  let vo = 0, io = 0;
  for (const g of geos) {
    pos.set(g.attributes.position.array, vo * 3); nor.set(g.attributes.normal.array, vo * 3);
    const gi = g.index.array; for (let i = 0; i < gi.length; i++) idx[io + i] = gi[i] + vo;
    vo += g.attributes.position.count; io += gi.length; g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}
