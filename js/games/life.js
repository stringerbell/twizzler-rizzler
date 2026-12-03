// Life of a Twizzler: 3D open world. WASD/arrows move, E picks up, Q throws, 1-9 picks a slot.
import * as THREE from '../../vendor/three.module.min.js';
import { ITEMS, MAX_HEAT, emptyInventory, addItem, takeItem, pushOut, heatAfterHit, lifePayout } from './lifelogic.js';
import { flavorColors } from '../avatar.js';

const PITCH = 40; // distance between block centers
const BLOCK = 30; // block size (the rest is road)
const HALF = 100; // world goes from -100 to 100
const ROADS = [-60, -20, 20, 60];
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// ---------------------------------------------------------------- textures
function canvasTex(w, h, paint, repeat) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
  }
  return t;
}

function noisy(base, spread, n = 5000) {
  return (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) {
      const v = Math.floor(rnd(-spread, spread));
      g.fillStyle = v > 0 ? `rgba(255,255,255,${v / 255})` : `rgba(0,0,0,${-v / 255})`;
      g.fillRect(Math.random() * w, Math.random() * h, rnd(1, 3), rnd(1, 3));
    }
  };
}

function windowsTex(wall, glassA, glassB, frame) {
  // one tile = one window bay, 4m wide x 3.5m tall
  const t = canvasTex(128, 112, (g, w, h) => {
    noisy(wall, 16, 900)(g, w, h);
    g.fillStyle = frame;
    g.fillRect(26, 22, 76, 66);
    const grad = g.createLinearGradient(0, 26, 0, 84);
    grad.addColorStop(0, glassA);
    grad.addColorStop(1, glassB);
    g.fillStyle = grad;
    g.fillRect(30, 26, 68, 58);
    g.fillStyle = frame;
    g.fillRect(62, 26, 4, 58);
    g.fillStyle = 'rgba(255,255,255,0.25)';
    g.beginPath();
    g.moveTo(34, 80);
    g.lineTo(54, 30);
    g.lineTo(60, 30);
    g.lineTo(40, 80);
    g.fill();
    g.fillStyle = 'rgba(0,0,0,0.18)';
    g.fillRect(0, 104, w, 8);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function signTex(text, bg, fg) {
  return canvasTex(512, 128, (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = fg;
    g.lineWidth = 8;
    g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = fg;
    g.font = "400 72px 'Lilita One', 'Arial Black', sans-serif";
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 4);
  });
}

const emojiCache = new Map();
function emojiTex(emoji) {
  if (!emojiCache.has(emoji)) {
    emojiCache.set(
      emoji,
      canvasTex(128, 128, (g) => {
        g.fillStyle = '#fff';
        g.strokeStyle = '#1c0a10';
        g.lineWidth = 6;
        g.beginPath();
        g.arc(64, 60, 54, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.font = '64px serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(emoji, 64, 66);
      }),
    );
  }
  return emojiCache.get(emoji);
}

// ---------------------------------------------------------------- models
class Helix extends THREE.Curve {
  constructor(r, h, turns, phase) {
    super();
    Object.assign(this, { r, h, turns, phase });
  }
  getPoint(t, target = new THREE.Vector3()) {
    const a = this.phase + t * this.turns * Math.PI * 2;
    return target.set(Math.cos(a) * this.r, t * this.h, Math.sin(a) * this.r);
  }
}

function shadowed(mesh, receive = false) {
  mesh.castShadow = true;
  mesh.receiveShadow = receive;
  return mesh;
}

function buildTwizzler(look) {
  const [ca, cb] = flavorColors(look.color).map((c) => new THREE.Color(c));
  const gold = look.color === 'flavor-gold';
  const group = new THREE.Group();
  const rope = new THREE.Group();
  const strands = 3;
  for (let i = 0; i < strands; i++) {
    const mat = new THREE.MeshStandardMaterial({
      color: look.color === 'flavor-rainbow' ? new THREE.Color().setHSL(i / strands, 0.9, 0.55) : i % 2 ? cb.clone().lerp(ca, 0.35) : ca,
      roughness: gold ? 0.25 : 0.38,
      metalness: gold ? 0.8 : 0.05,
    });
    const curve = new Helix(0.13, 1.5, 2.2, (i / strands) * Math.PI * 2);
    rope.add(shadowed(new THREE.Mesh(new THREE.TubeGeometry(curve, 56, 0.17, 10, false), mat)));
    for (const t of [0, 1]) {
      const cap = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), mat));
      cap.position.copy(curve.getPoint(t));
      rope.add(cap);
    }
  }
  rope.position.y = 0.28;
  group.add(rope);

  const black = new THREE.MeshStandardMaterial({ color: 0x1c0a10, roughness: 0.6 });
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
  const face = new THREE.Group();
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 12), white);
    eye.position.set(s * 0.12, 1.5, 0.27);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), black);
    pupil.position.set(s * 0.12, 1.5, 0.35);
    face.add(eye, pupil);
    const foot = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), black));
    foot.scale.set(1, 0.55, 1.5);
    foot.position.set(s * 0.17, 0.1, 0.06);
    group.add(foot);
    foot.userData.side = s;
    (group.userData.feet ||= []).push(foot);
  }
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.02, 6, 12, Math.PI), black);
  mouth.position.set(0, 1.3, 0.3);
  mouth.rotation.z = Math.PI;
  face.add(mouth);

  // accessories from the shop
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd84a, roughness: 0.25, metalness: 0.8 });
  const m = (geo, color, x, y, z) => {
    const mesh = shadowed(new THREE.Mesh(geo, typeof color === 'number' ? new THREE.MeshStandardMaterial({ color, roughness: 0.6 }) : color));
    mesh.position.set(x, y, z);
    face.add(mesh);
    return mesh;
  };
  const topY = 1.92;
  switch (look.hat) {
    case 'hat-cap':
      m(new THREE.SphereGeometry(0.3, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0x2f6bff, 0, topY - 0.08, 0);
      m(new THREE.BoxGeometry(0.4, 0.04, 0.3), 0x2f6bff, 0, topY - 0.06, -0.38);
      break;
    case 'hat-propeller': {
      m(new THREE.SphereGeometry(0.3, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0xffc93c, 0, topY - 0.08, 0);
      const prop = m(new THREE.BoxGeometry(0.7, 0.03, 0.1), 0xe8172f, 0, topY + 0.3, 0);
      group.userData.prop = prop;
      break;
    }
    case 'hat-cowboy':
      m(new THREE.CylinderGeometry(0.6, 0.6, 0.04, 20), 0x9b6a3a, 0, topY - 0.03, 0);
      m(new THREE.CylinderGeometry(0.24, 0.3, 0.32, 16), 0x9b6a3a, 0, topY + 0.14, 0);
      break;
    case 'hat-tophat':
      m(new THREE.CylinderGeometry(0.45, 0.45, 0.04, 20), 0x16101a, 0, topY - 0.03, 0);
      m(new THREE.CylinderGeometry(0.27, 0.27, 0.5, 16), 0x16101a, 0, topY + 0.23, 0);
      m(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 16), 0xe8172f, 0, topY + 0.05, 0);
      break;
    case 'hat-wizard':
      m(new THREE.CylinderGeometry(0.5, 0.5, 0.04, 20), 0x6a2fd6, 0, topY - 0.03, 0);
      m(new THREE.ConeGeometry(0.32, 0.8, 16), 0x6a2fd6, 0, topY + 0.38, 0);
      break;
    case 'hat-crown':
      m(new THREE.CylinderGeometry(0.3, 0.26, 0.22, 8, 1, true), goldMat, 0, topY + 0.05, 0).material.side = THREE.DoubleSide;
      break;
    default:
  }
  if (look.eyes === 'eyes-shades' || look.eyes === 'eyes-3d' || look.eyes === 'eyes-star') {
    const cols = look.eyes === 'eyes-3d' ? [0xff3b4e, 0x27d3ff] : look.eyes === 'eyes-star' ? [0xffc93c, 0xffc93c] : [0x16101a, 0x16101a];
    m(new THREE.BoxGeometry(0.2, 0.14, 0.04), cols[0], -0.12, 1.5, 0.38);
    m(new THREE.BoxGeometry(0.2, 0.14, 0.04), cols[1], 0.12, 1.5, 0.38);
    m(new THREE.BoxGeometry(0.62, 0.03, 0.03), 0x16101a, 0, 1.53, 0.36);
  } else if (look.eyes === 'eyes-monocle') {
    m(new THREE.TorusGeometry(0.12, 0.02, 8, 20), goldMat, 0.12, 1.5, 0.37);
  }
  if (look.neck === 'neck-chain') {
    const chain = m(new THREE.TorusGeometry(0.33, 0.035, 8, 24), goldMat, 0, 1.08, 0.05);
    chain.rotation.x = Math.PI / 2.4;
  } else if (look.neck === 'neck-scarf') {
    m(new THREE.TorusGeometry(0.32, 0.08, 8, 20), 0x3ddc97, 0, 1.12, 0).rotation.x = Math.PI / 2;
  } else if (look.neck === 'neck-bowtie') {
    m(new THREE.ConeGeometry(0.1, 0.2, 4), 0x2f6bff, -0.1, 1.12, 0.33).rotation.z = -Math.PI / 2;
    m(new THREE.ConeGeometry(0.1, 0.2, 4), 0x2f6bff, 0.1, 1.12, 0.33).rotation.z = Math.PI / 2;
  }
  group.add(face);
  group.userData.rope = rope;
  return group;
}

const SKIN = [0xf2c9a0, 0xd9a273, 0xa8703f, 0x7a4a26, 0xffdbb8];
const SHIRT = [0xff8a3d, 0x3ddc97, 0xffc93c, 0x9b4dff, 0xff5c8a, 0x4fc3f7, 0xf5f5f5, 0x8bc34a];
const HAIR = [0x2a1a10, 0x5a3a1a, 0xd9b36a, 0x111111, 0xb0452a, 0xbbbbbb];

function buildPerson(cop) {
  const g = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: pick(SKIN), roughness: 0.7 });
  const shirt = new THREE.MeshStandardMaterial({ color: cop ? 0x1f3a8a : pick(SHIRT), roughness: 0.8 });
  const pants = new THREE.MeshStandardMaterial({ color: cop ? 0x14213d : pick([0x2c3e50, 0x4a4a4a, 0x3b2f2f, 0x1e3a5f]), roughness: 0.9 });
  const legs = [];
  for (const s of [-1, 1]) {
    const leg = shadowed(new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.6, 4, 8), pants));
    leg.geometry.translate(0, -0.4, 0);
    leg.position.set(s * 0.14, 0.82, 0);
    g.add(leg);
    legs.push(leg);
    const arm = shadowed(new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.5, 4, 8), shirt));
    arm.geometry.translate(0, -0.3, 0);
    arm.position.set(s * 0.36, 1.45, 0);
    g.add(arm);
    legs.push(arm);
  }
  const torso = shadowed(new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.45, 6, 12), shirt));
  torso.position.y = 1.15;
  const head = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), skin));
  head.position.y = 1.78;
  g.add(torso, head);
  if (cop) {
    const hatMat = new THREE.MeshStandardMaterial({ color: 0x14213d, roughness: 0.6 });
    const hat = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.14, 14), hatMat));
    hat.position.y = 1.99;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 14, 1, false, -Math.PI / 2, Math.PI), hatMat);
    brim.position.set(0, 1.93, 0.12);
    const badge = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffd84a, metalness: 0.8, roughness: 0.3 }));
    badge.position.set(0.12, 1.32, 0.25);
    g.add(hat, brim, badge);
  } else {
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), new THREE.MeshStandardMaterial({ color: pick(HAIR), roughness: 0.9 }));
    hair.position.y = 1.8;
    hair.rotation.x = -0.25;
    g.add(hair);
  }
  g.userData.limbs = legs; // [legL, armL, legR, armR]
  return g;
}

function buildItemMesh(type) {
  const it = ITEMS[type];
  const mat = new THREE.MeshStandardMaterial({ color: it.color, roughness: 0.45 });
  let mesh;
  if (type === 'donut') mesh = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.1, 10, 20), mat);
  else if (type === 'pie') mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.14, 18), mat);
  else if (type === 'banana') mesh = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.07, 8, 14, Math.PI * 0.9), mat);
  else if (type === 'chicken') mesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.35, 4, 10), mat);
  else if (type === 'fish') {
    mesh = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), mat);
    mesh.scale.set(1.8, 0.8, 0.5);
  } else mesh = new THREE.Mesh(new THREE.SphereGeometry(type === 'balloon' ? 0.24 : 0.2, 14, 12), mat);
  return shadowed(mesh);
}

// ================================================================= the game
export function start(ctx) {
  const root = document.createElement('div');
  root.className = 'life';
  root.innerHTML = `
    <div class="hud tl">
      <div class="stars"></div>
      <div class="loot"><span class="coin"></span><span class="lootn">0</span></div>
      <div class="stam"><i></i></div>
    </div>
    <div class="hud tr">
      <b>WASD / arrows</b> move · <b>Shift</b> sprint · <b>Space</b> jump<br>
      <b>E</b> pick up · <b>Q</b> throw · <b>1-9</b> switch item<br>
      Throw 🍩 near cops to distract them<br>
      <b>Quit</b> = cash out your loot · Arrested = lose half
    </div>
    <div class="hud toast" style="opacity:0"></div>
    <div class="hud prompt" hidden></div>
    <div class="hotbar"></div>
    <div class="clickstart"><div class="result card"><h2>Life of a Twizzler</h2>
      <p>Grab coins. Pick up stuff. Throw it at people (it's hilarious).</p>
      <p>Every hit earns loot but makes the cops want you more. Don't get arrested!</p>
      <button class="btn">Let's go</button></div></div>`;
  ctx.el.append(root);
  const $ = (s) => root.querySelector(s);
  const starsEl = $('.stars');
  const lootEl = $('.lootn');
  const stamEl = $('.stam i');
  const toastEl = $('.toast');
  const promptEl = $('.prompt');
  const hotbarEl = $('.hotbar');

  // ---------- renderer / scene ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  root.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = canvasTex(4, 256, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#3f8fe0');
    grad.addColorStop(0.55, '#a9d6f7');
    grad.addColorStop(1, '#e9f3f7');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });
  scene.fog = new THREE.Fog(0xcfe6f5, 60, 210);
  const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 400);

  scene.add(new THREE.HemisphereLight(0xcfe8ff, 0x6b5a48, 1.1));
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 160 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  // ---------- world ----------
  const boxes = []; // things you can't walk through
  const addBox = (x, z, w, d) => boxes.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(HALF * 2 + 200, HALF * 2 + 200),
    new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, noisy('#3c3f46', 22), 60), roughness: 0.95 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // lane dashes
  const dashGeo = new THREE.PlaneGeometry(0.25, 2.2);
  const dashes = new THREE.InstancedMesh(dashGeo, new THREE.MeshBasicMaterial({ color: 0xf2e9c0 }), ROADS.length * 2 * 40);
  const dummy = new THREE.Object3D();
  let di = 0;
  for (const r of ROADS) {
    for (let k = 0; k < 40; k++) {
      const along = -HALF + 2.5 + k * 5;
      if (ROADS.some((q) => Math.abs(q - along) < 5)) {
        dummy.position.set(0, -5, 0);
      } else dummy.position.set(r, 0.02, along);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.updateMatrix();
      dashes.setMatrixAt(di++, dummy.matrix);
      if (ROADS.some((q) => Math.abs(q - along) < 5)) dummy.position.set(0, -5, 0);
      else dummy.position.set(along, 0.02, r);
      dummy.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
      dummy.updateMatrix();
      dashes.setMatrixAt(di++, dummy.matrix);
    }
  }
  scene.add(dashes);

  const sidewalkMat = new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, noisy('#b9b4aa', 14), 6), roughness: 0.9 });
  const grassMat = new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, noisy('#4f9a45', 26), 8), roughness: 1 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x55504c, roughness: 0.9 });
  const wallMats = [
    windowsTex('#a5533a', '#27384d', '#6f8fb0', '#e9e1d2'),
    windowsTex('#d8cdb8', '#2d4257', '#8fb3cf', '#6b5d4f'),
    windowsTex('#8c9199', '#1f3147', '#7fa9cf', '#2a2d33'),
    windowsTex('#c98b5e', '#33485c', '#9cc0d9', '#f3ead9'),
    windowsTex('#5d7a8c', '#1b2b3d', '#86b5d6', '#dfe7ec'),
    windowsTex('#e0d4a8', '#2d4257', '#8fb3cf', '#7a6a45'),
  ].map((map) => new THREE.MeshStandardMaterial({ map, roughness: 0.85 }));

  function building(x, z, w, d, h, mat) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const face = Math.floor(i / 4);
      if (face === 2 || face === 3) continue;
      const width = face < 2 ? d : w;
      uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(width / 4)), uv.getY(i) * Math.max(1, Math.round(h / 3.5)));
    }
    const mesh = shadowed(new THREE.Mesh(geo, [mat, mat, roofMat, roofMat, mat, mat]), true);
    mesh.position.set(x, h / 2, z);
    scene.add(mesh);
    addBox(x, z, w, d);
    return mesh;
  }

  function sign(text, bg, fg, x, y, z, rotY, w = 9) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshStandardMaterial({ map: signTex(text, bg, fg), roughness: 0.5, emissive: 0x222222 }));
    s.position.set(x, y, z);
    s.rotation.y = rotY;
    scene.add(s);
  }

  const leafMats = [0x3f8f3a, 0x4fa644, 0x357a34].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1, flatShading: true }));
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 1 });
  function tree(x, z, s = 1) {
    const t = new THREE.Group();
    const trunk = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.22 * s, 0.32 * s, 2.6 * s, 8), trunkMat));
    trunk.position.y = 1.3 * s;
    t.add(trunk);
    for (let i = 0; i < 3; i++) {
      const leaf = shadowed(new THREE.Mesh(new THREE.IcosahedronGeometry(rnd(1.2, 1.7) * s, 1), pick(leafMats)));
      leaf.position.set(rnd(-0.7, 0.7) * s, (3 + i * 0.7) * s, rnd(-0.7, 0.7) * s);
      t.add(leaf);
    }
    t.position.set(x, 0, z);
    scene.add(t);
    addBox(x, z, 0.8 * s, 0.8 * s);
  }

  const SIGNS = [
    ['DONUTS', '#ff8fc0', '#fff'], ['RIZZ MART', '#e8172f', '#ffd84a'], ['ARCADE', '#2f1a5a', '#3ddc97'], ['PIZZA', '#ffc93c', '#a90b20'],
    ['CANDY', '#ff5c8a', '#fff'], ['POLICE', '#14213d', '#fff'], ['TOYS', '#2f8dff', '#fff'], ['BARBER', '#fff', '#e8172f'],
  ];
  let signI = 0;
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 5; j++) {
      const cx = (i - 2) * PITCH;
      const cz = (j - 2) * PITCH;
      const plate = new THREE.Mesh(new THREE.BoxGeometry(BLOCK, 0.24, BLOCK), sidewalkMat);
      plate.position.set(cx, 0.12, cz);
      plate.receiveShadow = true;
      scene.add(plate);
      const park = (i === 2 && j === 2) || (i === 0 && j === 4) || (i === 4 && j === 1);
      if (park) {
        const lawn = new THREE.Mesh(new THREE.BoxGeometry(BLOCK - 5, 0.26, BLOCK - 5), grassMat);
        lawn.position.set(cx, 0.13, cz);
        lawn.receiveShadow = true;
        scene.add(lawn);
        for (let k = 0; k < 9; k++) {
          const a = (k / 9) * Math.PI * 2 + rnd(-0.2, 0.2);
          const rr = rnd(7, 11);
          tree(cx + Math.cos(a) * rr, cz + Math.sin(a) * rr, rnd(0.8, 1.3));
        }
        if (i === 2 && j === 2) {
          const stone = new THREE.MeshStandardMaterial({ color: 0xc9c4bb, roughness: 0.8 });
          const basin = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 0.8, 28), stone), true);
          basin.position.set(cx, 0.6, cz);
          const water = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 2.9, 0.1, 28), new THREE.MeshStandardMaterial({ color: 0x4fb3e8, roughness: 0.08, metalness: 0.4 }));
          water.position.set(cx, 1.0, cz);
          const pillar = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.45, 2.4, 12), stone));
          pillar.position.set(cx, 1.8, cz);
          const top = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.6, 16, 12), new THREE.MeshStandardMaterial({ color: 0xe8172f, roughness: 0.35 })));
          top.position.set(cx, 3.3, cz);
          scene.add(basin, water, pillar, top);
          addBox(cx, cz, 6, 6);
        }
        continue;
      }
      const inner = BLOCK - 7; // 23
      const layout = pick([1, 2, 2, 4, 4]);
      const mk = (x, z, w, d) => {
        const h = pick([7, 10.5, 10.5, 14, 17.5, 24.5]);
        building(x, z, w, d, h, pick(wallMats));
        if (Math.random() < 0.55) {
          const [text, bg, fg] = SIGNS[signI++ % SIGNS.length];
          const side = pick([0, 1, 2, 3]);
          const off = 0.06;
          if (side === 0) sign(text, bg, fg, x, 4.2, z + d / 2 + off, 0, Math.min(9, w - 1));
          if (side === 1) sign(text, bg, fg, x, 4.2, z - d / 2 - off, Math.PI, Math.min(9, w - 1));
          if (side === 2) sign(text, bg, fg, x + w / 2 + off, 4.2, z, Math.PI / 2, Math.min(9, d - 1));
          if (side === 3) sign(text, bg, fg, x - w / 2 - off, 4.2, z, -Math.PI / 2, Math.min(9, d - 1));
        }
      };
      if (layout === 1) mk(cx, cz, inner - 2, inner - 2);
      else if (layout === 2) {
        const horiz = Math.random() < 0.5;
        for (const s of [-1, 1]) horiz ? mk(cx, cz + s * 6.4, inner, 10.2) : mk(cx + s * 6.4, cz, 10.2, inner);
      } else for (const sx of [-1, 1]) for (const sz of [-1, 1]) mk(cx + sx * 6.4, cz + sz * 6.4, 10.2, 10.2);
    }
  }
  // street trees on some corners
  for (const rx of ROADS) for (const rz of ROADS) if (Math.random() < 0.6) tree(rx + pick([-6.2, 6.2]), rz + pick([-6.2, 6.2]), 0.75);

  // clouds
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.92 });
  const clouds = [];
  for (let i = 0; i < 14; i++) {
    const c = new THREE.Group();
    for (let k = 0; k < 5; k++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(rnd(4, 8), 10, 8), cloudMat);
      puff.position.set(k * 6 - 12 + rnd(-2, 2), rnd(-1, 1), rnd(-3, 3));
      puff.scale.y = 0.55;
      c.add(puff);
    }
    c.position.set(rnd(-220, 220), rnd(60, 95), rnd(-220, 220));
    scene.add(c);
    clouds.push(c);
  }

  function openSpot(margin = 1) {
    for (let tries = 0; tries < 60; tries++) {
      const x = rnd(-HALF + 4, HALF - 4);
      const z = rnd(-HALF + 4, HALF - 4);
      const q = pushOut(x, z, margin, boxes);
      if (q.x === x && q.z === z) return { x, z };
    }
    return { x: ROADS[0], z: ROADS[0] };
  }

  // ---------- player ----------
  const player = buildTwizzler(ctx.look);
  scene.add(player);
  const P = { x: 0, z: 26, y: 0, vy: 0, heading: Math.PI, speed: 0, stamina: 1 };
  const sprintSpeed = ctx.has('perk-life-sneakers') ? 13 : 9.6;
  const coolTime = ctx.has('perk-life-disguise') ? 5 : 10;

  // ---------- things in the world ----------
  const pickups = [];
  const ring = new THREE.RingGeometry(0.45, 0.6, 24);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, side: THREE.DoubleSide });
  function spawnPickup(type) {
    const { x, z } = openSpot(1.2);
    const g = new THREE.Group();
    const mesh = buildItemMesh(type);
    mesh.position.y = 0.9;
    const halo = new THREE.Mesh(ring, ringMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.3;
    g.add(mesh, halo);
    g.position.set(x, 0, z);
    scene.add(g);
    pickups.push({ type, g, mesh, x, z, phase: rnd(0, 6) });
  }
  const TYPES = Object.keys(ITEMS);
  for (let i = 0; i < 56; i++) spawnPickup(TYPES[i % TYPES.length]);

  const coinGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.09, 20);
  const coinMat = new THREE.MeshStandardMaterial({ color: 0xffc93c, metalness: 0.3, roughness: 0.35, emissive: 0x8a5a00 });
  const coins = [];
  function spawnCoin() {
    const { x, z } = openSpot(1);
    const mesh = shadowed(new THREE.Mesh(coinGeo, coinMat));
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set(x, 1.1, z);
    scene.add(mesh);
    coins.push({ mesh, x, z });
  }
  for (let i = 0; i < 70; i++) spawnCoin();

  const people = [];
  function spawnPerson(cop) {
    const g = buildPerson(cop);
    const node = { x: pick(ROADS), z: pick(ROADS) };
    const off = { x: pick([-6.6, 6.6]), z: pick([-6.6, 6.6]) };
    const n = {
      cop, g, node, off,
      x: node.x + off.x, z: node.z + off.z,
      tx: node.x + off.x, tz: node.z + off.z,
      speed: cop ? 2.4 : rnd(1.6, 2.6), phase: rnd(0, 6), face: 0,
      scared: 0, stun: 0, eat: 0, detour: 0, detourDir: 1, bubble: null, bubbleT: 0, hop: 0,
    };
    g.position.set(n.x, 0.24, n.z);
    scene.add(g);
    people.push(n);
    return n;
  }
  for (let i = 0; i < 26; i++) spawnPerson(false);
  for (let i = 0; i < 5; i++) spawnPerson(true);

  function say(n, emoji, secs = 2) {
    if (!n.bubble) {
      n.bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTex(emoji), depthTest: false }));
      n.bubble.scale.set(1.1, 1.1, 1);
      n.bubble.position.y = 2.75;
      n.bubble.renderOrder = 5;
      n.g.add(n.bubble);
    }
    n.bubble.material.map = emojiTex(emoji);
    n.bubble.visible = true;
    n.bubbleT = secs;
  }

  const shots = [];
  const splats = [];
  const lures = []; // donuts on the ground
  const splatGeo = new THREE.CircleGeometry(1, 14);

  // ---------- state ----------
  const inv = emptyInventory();
  if (ctx.has('perk-life-lunchbox')) {
    for (let i = 0; i < 3; i++) addItem(inv, 'pie');
    addItem(inv, 'donut');
  }
  let sel = 0;
  let loot = 0;
  let heat = 0;
  let calm = 0; // seconds since the last crime
  let hits = 0;
  let over = false;
  let started = false;
  let stopped = false;
  let nearest = null;
  let toastT = 0;
  let sirenT = 0;
  const keys = new Set();

  function toast(text, secs = 1.8) {
    toastEl.textContent = text;
    toastEl.style.opacity = 1;
    toastT = secs;
  }
  function drawHud() {
    starsEl.textContent = heat ? '⭐'.repeat(heat) + '☆'.repeat(MAX_HEAT - heat) : '😇 Innocent';
    starsEl.classList.toggle('hot', heat > 0);
    lootEl.textContent = loot;
    hotbarEl.innerHTML = inv
      .map((s, i) => `<div class="slot ${i === sel ? 'sel' : ''}"><span class="k">${i + 1}</span>${s ? `${ITEMS[s.type].emoji}<span class="n">${s.count}</span>` : ''}</div>`)
      .join('');
  }
  drawHud();

  function crime(hitCop) {
    heat = heatAfterHit(heat, hitCop);
    calm = 0;
    hits++;
    loot += hitCop ? 10 : 5;
    drawHud();
  }

  function pickUp() {
    if (!nearest) return;
    const slot = addItem(inv, nearest.type);
    if (slot < 0) return toast('Your pockets are full!');
    if (!inv[sel]) sel = slot;
    scene.remove(nearest.g);
    pickups.splice(pickups.indexOf(nearest), 1);
    const type = nearest.type;
    nearest = null;
    ctx.sfx.pop();
    setTimeout(() => !stopped && spawnPickup(type), 15000);
    drawHud();
  }

  function throwItem() {
    const type = takeItem(inv, sel);
    if (!type) return toast('Nothing to throw. Press E near stuff to grab it.');
    let dx = Math.sin(P.heading);
    let dz = Math.cos(P.heading);
    let dist = 14;
    // a little aim help: lock onto someone roughly in front of you
    let best = null;
    for (const n of people) {
      const ex = n.x - P.x;
      const ez = n.z - P.z;
      const d = Math.hypot(ex, ez);
      if (d > 24 || d < 0.5) continue;
      const dot = (ex * dx + ez * dz) / d;
      if (dot > 0.86 && (!best || d < best.d)) best = { n, d };
    }
    if (best && type !== 'donut') {
      const t = best.d / 18;
      const ax = best.n.x + Math.sin(best.n.face) * best.n.speed * t * (best.n.moving ? 1 : 0) - P.x;
      const az = best.n.z + Math.cos(best.n.face) * best.n.speed * t * (best.n.moving ? 1 : 0) - P.z;
      dist = Math.hypot(ax, az);
      dx = ax / dist;
      dz = az / dist;
    }
    const speed = 18;
    const t = Math.max(0.25, dist / speed);
    const mesh = buildItemMesh(type);
    mesh.position.set(P.x + dx * 0.6, P.y + 1.4, P.z + dz * 0.6);
    scene.add(mesh);
    // solve for the upward speed that lands at chest height after time t
    shots.push({ type, mesh, vx: dx * speed, vz: dz * speed, vy: (1.2 - 1.4 + 0.5 * 22 * t * t) / t, life: 4 });
    ctx.sfx.throw();
    drawHud();
  }

  function splat(x, z, color) {
    const m = new THREE.Mesh(splatGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.27, z);
    m.scale.setScalar(rnd(0.5, 0.9));
    scene.add(m);
    splats.push({ m, life: 8 });
  }

  // ---------- input ----------
  const MOVE_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight'];
  const onKeyDown = (e) => {
    if (!started || over) return;
    if (MOVE_KEYS.includes(e.code)) {
      keys.add(e.code);
      e.preventDefault();
    } else if (e.code === 'KeyE' && !e.repeat) pickUp();
    else if (e.code === 'KeyQ' && !e.repeat) throwItem();
    else if (/^Digit[1-9]$/.test(e.code)) {
      sel = Number(e.code.slice(5)) - 1;
      drawHud();
    }
  };
  const onKeyUp = (e) => keys.delete(e.code);
  const onBlur = () => keys.clear();
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  $('.clickstart button').addEventListener('click', () => {
    $('.clickstart').remove();
    started = true;
    toast('Find stuff. Press E to grab it!', 3);
  });

  function resize() {
    const w = root.clientWidth;
    const h = root.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(root);
  resize();

  // ---------- people brains ----------
  function nextNode(n) {
    const xi = ROADS.indexOf(n.node.x);
    const zi = ROADS.indexOf(n.node.z);
    const opts = [];
    if (xi > 0) opts.push({ x: ROADS[xi - 1], z: n.node.z });
    if (xi < 3) opts.push({ x: ROADS[xi + 1], z: n.node.z });
    if (zi > 0) opts.push({ x: n.node.x, z: ROADS[zi - 1] });
    if (zi < 3) opts.push({ x: n.node.x, z: ROADS[zi + 1] });
    n.node = pick(opts);
    n.tx = n.node.x + n.off.x;
    n.tz = n.node.z + n.off.z;
  }

  function moveToward(n, tx, tz, speed, dt) {
    const dx = tx - n.x;
    const dz = tz - n.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.05) return d;
    let ux = dx / d;
    let uz = dz / d;
    if (n.detour > 0) {
      n.detour -= dt;
      [ux, uz] = [-uz * n.detourDir, ux * n.detourDir];
    }
    const stepLen = Math.min(d, speed * dt);
    const q = pushOut(n.x + ux * stepLen, n.z + uz * stepLen, 0.45, boxes);
    const moved = Math.hypot(q.x - n.x, q.z - n.z);
    if (moved < stepLen * 0.35 && n.detour <= 0) {
      n.detour = 1.1; // stuck on a wall: slide sideways for a moment
      n.detourDir = Math.random() < 0.5 ? 1 : -1;
    }
    if (moved > 1e-4) n.face = Math.atan2(q.x - n.x, q.z - n.z);
    n.x = Math.max(-HALF + 1, Math.min(HALF - 1, q.x));
    n.z = Math.max(-HALF + 1, Math.min(HALF - 1, q.z));
    n.moving = moved > stepLen * 0.2;
    return d;
  }

  function updatePerson(n, dt, time) {
    n.moving = false;
    const pd = Math.hypot(P.x - n.x, P.z - n.z);
    if (n.stun > 0) {
      n.stun -= dt;
    } else if (n.cop && n.eat > 0) {
      n.eat -= dt;
      if (n.eat <= 0) say(n, '😋', 1.5);
    } else if (n.cop) {
      const lure = lures.find((l) => Math.hypot(l.x - n.x, l.z - n.z) < 12);
      if (lure) {
        if (moveToward(n, lure.x, lure.z, 5, dt) < 1) {
          n.eat = 7;
          lure.life = Math.min(lure.life, 7);
          say(n, '🍩', 7);
          toast('Officer distracted by a donut! 🍩');
        }
      } else if (heat > 0 && pd < 34 + heat * 14) {
        moveToward(n, P.x, P.z, 5.2 + heat * 0.75, dt);
        if (!n.bubbleT) say(n, '🚨', 1);
        if (pd < 1.15 && P.y < 1.2) arrested();
      } else patrol(n, dt);
    } else if (n.scared > 0) {
      n.scared -= dt;
      const ax = n.x - P.x;
      const az = n.z - P.z;
      const d = Math.hypot(ax, az) || 1;
      moveToward(n, n.x + (ax / d) * 5, n.z + (az / d) * 5, 6.5, dt);
      if (n.scared <= 0) {
        // walk back to the closest corner and carry on
        n.node = { x: ROADS.reduce((a, b) => (Math.abs(b - n.x) < Math.abs(a - n.x) ? b : a)), z: ROADS.reduce((a, b) => (Math.abs(b - n.z) < Math.abs(a - n.z) ? b : a)) };
        n.tx = n.node.x + n.off.x;
        n.tz = n.node.z + n.off.z;
      }
    } else patrol(n, dt);

    if (n.bubbleT > 0) {
      n.bubbleT -= dt;
      if (n.bubbleT <= 0) {
        n.bubbleT = 0;
        n.bubble.visible = false;
      }
    }
    n.hop = Math.max(0, n.hop - dt * 2.5);
    n.g.position.set(n.x, 0.24 + Math.sin(n.hop * Math.PI) * 0.7, n.z);
    let dr = n.face - n.g.rotation.y;
    dr = Math.atan2(Math.sin(dr), Math.cos(dr));
    n.g.rotation.y += dr * Math.min(1, dt * 10);
    n.g.rotation.x = n.stun > 0 ? -0.5 : 0;
    const swing = n.moving ? Math.sin(time * (n.scared > 0 || (n.cop && heat) ? 14 : 8) + n.phase) * 0.7 : 0;
    const [legL, armL, legR, armR] = n.g.userData.limbs;
    legL.rotation.x = swing;
    legR.rotation.x = -swing;
    armL.rotation.x = n.scared > 0 ? Math.PI : -swing;
    armR.rotation.x = n.scared > 0 ? Math.PI : swing;
  }

  function patrol(n, dt) {
    if (moveToward(n, n.tx, n.tz, n.speed, dt) < 0.6) nextNode(n);
  }

  function hitPerson(n, shot) {
    splat(n.x, n.z, ITEMS[shot.type].color);
    ctx.sfx.splat();
    n.hop = 1;
    if (n.cop) {
      n.stun = 2.5;
      n.eat = 0;
      say(n, '😡', 2.5);
      toast(`${ITEMS[shot.type].emoji} You hit a COP! +10`, 1.6);
    } else {
      n.scared = 5;
      n.detour = 0;
      say(n, pick(['😱', '😡', '😭', '🤬', '😵']), 3);
      toast(`${ITEMS[shot.type].emoji} SPLAT! +5`, 1.2);
    }
    crime(n.cop);
  }

  function arrested() {
    if (over) return;
    over = true;
    ctx.sfx.hit();
    const pay = lifePayout(loot, true);
    setTimeout(() => {
      if (stopped) return;
      ctx.end({
        title: 'BUSTED! 🚔',
        lines: [`You splatted ${hits} ${hits === 1 ? 'person' : 'people'} and grabbed ${loot} loot.`, 'The cops took half. Rude.'],
        coins: pay,
        best: pay,
        continueLabel: 'Break out & play again',
      });
    }, 900);
  }

  // ---------- main loop ----------
  const clock = new THREE.Clock();
  let time = 0;
  const camPos = new THREE.Vector3(P.x, 5, P.z + 9);
  camera.position.copy(camPos);

  function update(dt) {
    time += dt;
    for (const c of clouds) {
      c.position.x += dt * 1.2;
      if (c.position.x > 240) c.position.x = -240;
    }
    if (started && !over) {
      const fwd = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
      const turn = (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) - (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0);
      const wantSprint = (keys.has('ShiftLeft') || keys.has('ShiftRight')) && fwd > 0 && P.stamina > 0.02;
      P.stamina = Math.max(0, Math.min(1, P.stamina + (wantSprint ? -dt / 4.5 : dt / 5)));
      P.heading += turn * 2.7 * dt;
      const target = fwd > 0 ? (wantSprint ? sprintSpeed : 6.2) : fwd < 0 ? -3.2 : 0;
      P.speed += (target - P.speed) * Math.min(1, dt * 9);
      const q = pushOut(P.x + Math.sin(P.heading) * P.speed * dt, P.z + Math.cos(P.heading) * P.speed * dt, 0.5, boxes);
      P.x = Math.max(-HALF + 1, Math.min(HALF - 1, q.x));
      P.z = Math.max(-HALF + 1, Math.min(HALF - 1, q.z));
      if (keys.has('Space') && P.y <= 0.001) {
        P.vy = 8.5;
        ctx.sfx.jump();
      }
      P.vy -= 24 * dt;
      P.y = Math.max(0, P.y + P.vy * dt);
      if (P.y === 0) P.vy = 0;

      // coins
      for (let i = coins.length - 1; i >= 0; i--) {
        const c = coins[i];
        c.mesh.rotation.z += dt * 3;
        if (Math.hypot(c.x - P.x, c.z - P.z) < 1.3) {
          scene.remove(c.mesh);
          coins.splice(i, 1);
          loot += 3;
          ctx.sfx.coin();
          drawHud();
          setTimeout(() => !stopped && spawnCoin(), 12000);
        }
      }
      // closest thing to grab
      nearest = null;
      let nd = 2.4;
      for (const p of pickups) {
        const d = Math.hypot(p.x - P.x, p.z - P.z);
        if (d < nd) {
          nd = d;
          nearest = p;
        }
      }
      promptEl.hidden = !nearest;
      if (nearest) promptEl.textContent = `Press E to grab the ${ITEMS[nearest.type].name} ${ITEMS[nearest.type].emoji}`;

      // cooling off
      if (heat > 0) {
        calm += dt;
        const copNear = people.some((n) => n.cop && n.stun <= 0 && n.eat <= 0 && Math.hypot(n.x - P.x, n.z - P.z) < 15);
        if (copNear) calm = Math.min(calm, coolTime * 0.5);
        if (calm > coolTime) {
          heat--;
          calm = 0;
          toast(heat ? 'The cops are losing interest…' : "You're in the clear! 😇");
          drawHud();
        }
        sirenT -= dt;
        if (sirenT <= 0) {
          ctx.sfx.siren();
          sirenT = 2.2;
        }
      }
    }

    for (const p of pickups) {
      p.mesh.position.y = 0.95 + Math.sin(time * 2.5 + p.phase) * 0.15;
      p.mesh.rotation.y += dt * 1.6;
    }
    if (!over) for (const n of people) updatePerson(n, dt, time);

    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i];
      s.vy -= 22 * dt;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y += s.vy * dt;
      s.mesh.position.z += s.vz * dt;
      s.mesh.rotation.x += dt * 9;
      s.life -= dt;
      const { x, y, z } = s.mesh.position;
      let done = s.life <= 0;
      if (!done && s.type !== 'donut') {
        for (const n of people) {
          if (y < 2.4 && Math.hypot(n.x - x, n.z - z) < 0.75) {
            hitPerson(n, s);
            done = true;
            break;
          }
        }
      }
      const wall = pushOut(x, z, 0.1, boxes);
      if (!done && (wall.x !== x || wall.z !== z) && y < 7) {
        done = true;
        ctx.sfx.splat();
      }
      if (!done && y <= 0.35) {
        done = true;
        if (s.type === 'donut') {
          const mesh = buildItemMesh('donut');
          mesh.rotation.x = Math.PI / 2;
          mesh.position.set(x, 0.36, z);
          scene.add(mesh);
          lures.push({ x, z, mesh, life: 14 });
        } else {
          splat(x, z, ITEMS[s.type].color);
          ctx.sfx.splat();
        }
      }
      if (done) {
        scene.remove(s.mesh);
        shots.splice(i, 1);
      }
    }
    for (let i = lures.length - 1; i >= 0; i--) {
      lures[i].life -= dt;
      if (lures[i].life <= 0) {
        scene.remove(lures[i].mesh);
        lures.splice(i, 1);
      }
    }
    for (let i = splats.length - 1; i >= 0; i--) {
      const s = splats[i];
      s.life -= dt;
      s.m.material.opacity = Math.min(0.85, s.life * 0.4);
      if (s.life <= 0) {
        scene.remove(s.m);
        s.m.material.dispose();
        splats.splice(i, 1);
      }
    }

    // twizzler pose
    const moving = Math.abs(P.speed) > 0.3;
    const bounce = moving && P.y === 0 ? Math.abs(Math.sin(time * (4 + Math.abs(P.speed)))) * 0.14 : 0;
    player.position.set(P.x, 0.24 + P.y + bounce, P.z);
    player.rotation.y = P.heading;
    player.rotation.x = P.speed * 0.022;
    player.userData.rope.rotation.y += dt * (1.5 + Math.abs(P.speed) * 1.2);
    if (player.userData.prop) player.userData.prop.rotation.y += dt * 20;
    for (const foot of player.userData.feet) foot.position.z = 0.06 + (moving ? Math.sin(time * 14) * 0.18 * foot.userData.side : 0);
    if (over) player.rotation.z = Math.min(1.4, player.rotation.z + dt * 4);

    stamEl.style.width = `${P.stamina * 100}%`;
    if (toastT > 0) {
      toastT -= dt;
      if (toastT <= 0) toastEl.style.opacity = 0;
    }

    // chase camera
    const back = 7.4;
    const want = new THREE.Vector3(P.x - Math.sin(P.heading) * back, 4.3 + P.y * 0.5, P.z - Math.cos(P.heading) * back);
    camPos.lerp(want, Math.min(1, dt * 5));
    camera.position.copy(camPos);
    camera.lookAt(P.x, 1.7 + P.y * 0.6, P.z);
    sun.position.set(P.x + 40, 70, P.z + 25);
    sun.target.position.set(P.x, 0, P.z);
  }

  // open the page with ?debug to poke at the world from the browser console
  if (new URLSearchParams(location.search).has('debug')) window.__life = { P, inv, people, pickups, coins, lures, drawHud, heat: () => heat, loot: () => loot };

  function frame() {
    if (stopped) return;
    update(Math.min(0.05, clock.getDelta()));
    renderer.render(scene, camera);
  }
  renderer.setAnimationLoop(frame);

  function stop() {
    if (stopped) return;
    stopped = true;
    renderer.setAnimationLoop(null);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    ro.disconnect();
    scene.traverse((o) => {
      o.geometry?.dispose?.();
      for (const mat of [].concat(o.material || [])) {
        mat.map?.dispose?.();
        mat.dispose?.();
      }
    });
    emojiCache.clear();
    renderer.dispose();
  }

  return {
    stop,
    // Quit button = walk away with everything you grabbed.
    quit() {
      if (over) return;
      if (!started || loot === 0) return (location.hash = '#/home');
      over = true;
      ctx.end({
        title: 'Clean getaway! 😎',
        lines: [`You splatted ${hits} ${hits === 1 ? 'person' : 'people'} and never got caught.`, 'You keep ALL the loot.'],
        coins: lifePayout(loot, false),
        best: loot,
        continueLabel: 'Back to town',
      });
    },
  };
}
