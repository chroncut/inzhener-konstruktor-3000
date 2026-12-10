import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
import { UPG, newState, derive, cost, maxed } from './econ.js?v=20261210b';
import { SB_URL, SB_KEY, SITE_URL } from './config.js?v=20261210b';
import { setupMini, MINI_GAMES } from './mini.js?v=20261210b';

// Ссылка для кнопки «Скинуть другу». Пусто — берётся адрес страницы.
const SHARE_URL = SITE_URL;
const SHARE_LINK = SITE_URL;

const $ = id => document.getElementById(id);
const fmtSuf = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
function fmt(n) {
  if (!isFinite(n)) return '∞';
  if (n < 1000) return Math.floor(n).toString();
  let e = Math.floor(Math.log10(n) / 3);
  const v = n / Math.pow(1000, e);
  let s = e < fmtSuf.length ? fmtSuf[e] : String.fromCharCode(97 + Math.floor((e - 12) / 26)) + String.fromCharCode(97 + (e - 12) % 26);
  return (v < 10 ? v.toFixed(2) : v < 100 ? v.toFixed(1) : v.toFixed(0)) + s;
}
const money = n => '$' + fmt(n);

// ---------- Наборы ----------
const C = [0xe3000b, 0xffcf00, 0x0055bf, 0x00852b, 0xf4f4f4, 0x222222, 0xff7e14, 0x7a4a28, 0xa0a5a9, 0xf2c14e];
function box(out, x0, x1, y0, y1, z0, z1, c, hollow) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
    if (hollow && x > x0 && x < x1 && z > z0 && z < z1) continue;
    out.push([x, y, z, c]);
  }
  return out;
}
const SHAPES = [
  { n: 'Табуретка', s: 'Сложность: эпическая', f: () => {
    const o = []; for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(o, x, x, 0, 1, z, z, 7);
    return box(o, -1, 1, 2, 2, -1, 1, 7); } },
  { n: 'Пирамида', s: 'Древние египтяне собирали дольше', f: () => {
    const o = []; box(o, -2, 2, 0, 0, -2, 2, 1); box(o, -1, 1, 1, 1, -1, 1, 6); return box(o, 0, 0, 2, 2, 0, 0, 0); } },
  { n: 'Уточка', s: 'Для ванной инженера', f: () => {
    const o = []; box(o, -2, 1, 0, 1, -1, 1, 1); box(o, 0, 1, 2, 3, -1, 0, 1);
    box(o, 0, 1, 2, 2, 1, 1, 6); box(o, -3, -3, 1, 2, 0, 0, 1); return o; } },
  { n: 'Машинка', s: 'Не ездит. Как и настоящая', f: () => {
    const o = []; for (const [x, z] of [[-2, -1], [2, -1], [-2, 1], [2, 1]]) box(o, x, x, 0, 0, z, z, 5);
    box(o, -3, 3, 1, 1, -1, 1, 0); return box(o, -1, 1, 2, 2, -1, 1, 2); } },
  { n: 'Ёлочка', s: 'Сезонный контент', f: () => {
    const o = []; box(o, 0, 0, 0, 0, 0, 0, 7);
    for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) if (Math.abs(x) + Math.abs(z) < 4) o.push([x, 1, z, 3]);
    box(o, -1, 1, 2, 2, -1, 1, 3);
    for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) if (Math.abs(x) + Math.abs(z) < 2) o.push([x, 3, z, 3]);
    box(o, 0, 0, 4, 4, 0, 0, 3); return box(o, 0, 0, 5, 5, 0, 0, 1); } },
  { n: 'Робот', s: 'Заменит вас через 5 минут', f: () => {
    const o = []; box(o, -1, -1, 0, 1, 0, 0, 8); box(o, 1, 1, 0, 1, 0, 0, 8);
    box(o, -1, 1, 2, 4, -1, 0, 2); box(o, -2, -2, 3, 4, 0, 0, 8); box(o, 2, 2, 3, 4, 0, 0, 8);
    box(o, -1, 1, 5, 6, -1, 0, 8); o.push([0, 6, 1, 0]); return o; } },
  { n: 'Домик', s: 'Ипотека не включена', f: () => {
    const o = [];
    for (let y = 0; y <= 2; y++) for (let x = -2; x <= 2; x++) for (let z = -2; z <= 1; z++) {
      if (x > -2 && x < 2 && z > -2 && z < 1) continue;
      if (z === 1 && x === 0 && y < 2) continue;
      o.push([x, y, z, (z === 1 && Math.abs(x) === 1 && y === 1) ? 2 : 4]);
    }
    box(o, -2, 2, 3, 3, -2, 1, 0); box(o, -1, 1, 4, 4, -2, 1, 0); return box(o, 0, 0, 5, 5, -2, 1, 0); } },
  { n: 'Ракета', s: 'Илон, перезвоните', f: () => {
    const o = []; box(o, -1, 0, 0, 6, -1, 0, 4);
    for (const [x, z] of [[-2, -1], [1, 0], [0, -2], [-1, 1]]) box(o, x, x, 0, 1, z, z, 0);
    o.push([0, 4, 1, 2]); box(o, -1, 0, 7, 7, -1, 0, 0); return o; } },
];
const SUFFIX = ['', ' 2', ' Remastered', ' Pro Max', ' (снова)', ' Ultimate Edition', ' Deluxe', ' Возвращение', ' Directors Cut', ' Season Pass'];
const SUBS2 = ['Абсолютно новый набор', 'Совсем не как предыдущий', 'Покупатели просили именно это', 'Тот же, но дороже', 'Новый цвет — новый продукт'];

function makeOrder(i) {
  const sh = SHAPES[i % SHAPES.length];
  const loop = Math.floor(i / SHAPES.length);
  let cells = sh.f().sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0]);
  if (loop > 0) { const k = loop * 3; cells = cells.map(c => [c[0], c[1], c[2], (c[3] + k) % C.length]); }
  let mx = 0, Mx = 0, mz = 0, Mz = 0;
  for (const c of cells) { mx = Math.min(mx, c[0]); Mx = Math.max(Mx, c[0]); mz = Math.min(mz, c[2]); Mz = Math.max(Mz, c[2]); }
  const ox = (mx + Mx) / 2, oz = (mz + Mz) / 2;
  return { name: sh.n + SUFFIX[loop % SUFFIX.length], sub: loop ? SUBS2[(i + loop) % SUBS2.length] : sh.s, cells: cells.map(c => [c[0] - ox, c[1], c[2] - oz, c[3]]) };
}

// ---------- Сцена ----------
const stage = $('stage');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
stage.prepend(renderer.domElement);
const scene = new THREE.Scene();
// ---- мастерская ----
scene.background = new THREE.Color(0xf3e7cf);
scene.fog = new THREE.Fog(0xf3e7cf, 7, 14);
const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 50);
const hemi = new THREE.HemisphereLight(0xfff6e6, 0x8a7a66, 1.25); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe2b8, 2.6);
sun.position.set(-1.8, 3.6, 2.6); sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -2.2, right: 2.2, top: 2.6, bottom: -0.6, near: 0.5, far: 9 });
sun.shadow.bias = -0.0005; scene.add(sun);
const lamp = new THREE.PointLight(0xffb85c, 6, 4, 1.6); lamp.position.set(0.3, 2.3, 0.9); scene.add(lamp);

function tex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  return t;
}
const mat = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.8 }, o));
const add = (geo, m, x, y, z, parent = scene) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
const FONT = (w, s) => `${w} ${s}px Rubik, system-ui, sans-serif`;

// пол — плитка
const floorTex = tex(256, 256, (g, w, h) => { g.fillStyle = '#d9cdb6'; g.fillRect(0, 0, w, h); g.fillStyle = '#c9bb9f';
  g.fillRect(0, 0, w / 2, h / 2); g.fillRect(w / 2, h / 2, w / 2, h / 2); g.strokeStyle = 'rgba(0,0,0,.08)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); }, [8, 8]);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), mat({ map: floorTex, roughness: 0.9 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
// стена: светлая сверху, синяя панель снизу
const wallTex = tex(512, 512, (g, w, h) => { g.fillStyle = '#efe3c8'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a6be0'; g.fillRect(0, h * 0.72, w, h * 0.28);
  g.fillStyle = '#ffd21f'; g.fillRect(0, h * 0.715, w, 8); g.fillStyle = 'rgba(0,0,0,.05)'; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 2, h * 0.71); });
const wall = new THREE.Mesh(new THREE.PlaneGeometry(10, 5.2), mat({ map: wallTex }));
wall.position.set(0, 2.6 - 0.0, -1.6); wall.receiveShadow = true; scene.add(wall);
// окно с городом
const winTex = tex(512, 384, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#7fc4ff'); gr.addColorStop(1, '#ffe1a8');
  g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(380, 90, 36, 0, 7); g.fill();
  for (let i = 0; i < 14; i++) { const bw = 30 + (i * 37) % 40, bh = 90 + (i * 53) % 170, x = i * 38 - 10; g.fillStyle = i % 2 ? '#5a6f9a' : '#46598a'; g.fillRect(x, h - bh, bw, bh);
    g.fillStyle = '#ffe27a'; for (let yy = h - bh + 10; yy < h - 10; yy += 18) for (let xx = x + 6; xx < x + bw - 6; xx += 12) if ((xx * yy) % 7 < 3) g.fillRect(xx, yy, 5, 8); }
  g.fillStyle = '#f4f1ea'; g.fillRect(w / 2 - 6, 0, 12, h); g.fillRect(0, h / 2 - 6, w, 12); g.lineWidth = 20; g.strokeStyle = '#f4f1ea'; g.strokeRect(0, 0, w, h); });
const winMesh = add(new THREE.PlaneGeometry(1.1, 0.82), mat({ map: winTex, emissive: 0xffffff, emissiveMap: winTex, emissiveIntensity: 0.35 }), -1.05, 1.95, -1.59);
// плакат «план продаж»
const planTex = tex(384, 512, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#e3000b'; g.fillRect(0, 0, w, 96);
  g.fillStyle = '#fff'; g.font = FONT(900, 42); g.fillText('ПЛАН', 24, 64); g.fillStyle = '#16130c'; g.font = FONT(700, 26); g.fillText('наборов на квартал', 24, 140);
  const bars = [40, 60, 90, 130, 190, 270]; bars.forEach((b, i) => { g.fillStyle = i === 5 ? '#e3000b' : '#2a6be0'; g.fillRect(30 + i * 56, h - 40 - b, 40, b); });
  g.strokeStyle = '#e3000b'; g.lineWidth = 8; g.beginPath(); g.moveTo(40, h - 90); g.lineTo(330, 170); g.stroke(); g.fillStyle = '#e3000b'; g.beginPath(); g.moveTo(350, 150); g.lineTo(312, 158); g.lineTo(338, 190); g.fill();
  g.fillStyle = '#16130c'; g.font = FONT(900, 34); g.fillText('ВСЕ.', 250, 250); });
add(new THREE.BoxGeometry(0.66, 0.88, 0.02), mat({ map: planTex }), 1.05, 1.95, -1.58);
// полки с коробками-наборами
const BOXC = ['#e3000b', '#ffd21f', '#2a6be0', '#00852b', '#ff7e14'];
const boxTexs = BOXC.map((c, i) => tex(128, 96, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(8, 8, w - 16, 26);
  g.fillStyle = '#16130c'; g.font = FONT(900, 18); g.fillText('НАБОР', 14, 28); g.fillStyle = 'rgba(255,255,255,.8)'; g.font = FONT(900, 40); g.fillText('№' + (i + 1), 14, 82); }));
const boxMats = boxTexs.map(t => mat({ map: t, roughness: 0.7 }));
for (const sx of [-1, 1]) {
  for (let r = 0; r < 2; r++) {
    add(new THREE.BoxGeometry(0.9, 0.035, 0.3), mat({ color: 0x8a5a34 }), sx * 1.75, 1.25 + r * 0.55, -1.42);
    for (let k = 0; k < 3; k++) add(new THREE.BoxGeometry(0.22, 0.28 - (k % 2) * 0.05, 0.2), boxMats[(k + r * 2 + (sx > 0 ? 1 : 0)) % 5], sx * 1.75 - 0.28 + k * 0.28, 1.27 + r * 0.55 + 0.14 - (k % 2) * 0.025, -1.42);
  }
}
// стол
const TABLE_Y = 0.84, FORM_Z = 0.5;
const woodTex = tex(256, 64, (g, w, h) => { g.fillStyle = '#c98f55'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(90,50,20,.25)'; g.lineWidth = 2;
  for (let y = 4; y < h; y += 7) { g.beginPath(); g.moveTo(0, y); for (let x = 0; x < w; x += 16) g.lineTo(x, y + Math.sin(x * 0.05 + y) * 2); g.stroke(); } });
add(new THREE.BoxGeometry(1.5, 0.05, 0.6), mat({ map: woodTex, roughness: 0.6 }), 0, TABLE_Y - 0.025, FORM_Z);
for (const [x, z] of [[-0.68, 0.25], [0.68, 0.25], [-0.68, 0.75], [0.68, 0.75]]) add(new THREE.BoxGeometry(0.06, TABLE_Y - 0.05, 0.06), mat({ color: 0xe3000b, roughness: 0.4 }), x, (TABLE_Y - 0.05) / 2, z);
// коробка с деталями
const crateTex = tex(128, 96, (g, w, h) => { g.fillStyle = '#c9a46a'; g.fillRect(0, 0, w, h); g.fillStyle = '#16130c'; g.font = FONT(900, 20); g.fillText('ДЕТАЛИ', 18, 40); g.font = FONT(700, 14); g.fillText('не кантовать', 18, 64); });
const crate = add(new THREE.BoxGeometry(0.26, 0.16, 0.22), mat({ map: crateTex }), 0.55, TABLE_Y + 0.08, FORM_Z);
const BOX_FROM = new THREE.Vector3(0.55, TABLE_Y + 0.2, FORM_Z);
// конвейер влево
const beltTex = tex(64, 64, (g, w, h) => { g.fillStyle = '#2b2b2b'; g.fillRect(0, 0, w, h); g.fillStyle = '#3d3d3d'; g.fillRect(0, 0, 8, h); }, [12, 1]);
const belt = add(new THREE.BoxGeometry(2.6, 0.04, 0.42), mat({ map: beltTex, roughness: 0.5 }), -2.05, TABLE_Y - 0.02, FORM_Z);
const hazTex = tex(128, 16, (g, w, h) => { g.fillStyle = '#ffd21f'; g.fillRect(0, 0, w, h); g.fillStyle = '#16130c'; for (let x = -16; x < w; x += 24) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 12, 0); g.lineTo(x + 24, 0); g.lineTo(x + 12, h); g.fill(); } }, [10, 1]);
for (const dz of [-0.23, 0.23]) add(new THREE.BoxGeometry(2.6, 0.08, 0.03), mat({ map: hazTex }), -2.05, TABLE_Y - 0.03, FORM_Z + dz);
for (const x of [-1.0, -2.0, -3.0]) add(new THREE.BoxGeometry(0.05, TABLE_Y - 0.06, 0.38), mat({ color: 0x6b6f78, roughness: 0.4, metalness: 0.5 }), x, (TABLE_Y - 0.06) / 2, FORM_Z);
// склад готовых наборов (растёт)
const pileMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.15, 0.16), mat({ roughness: 0.7 }), 48);
pileMesh.count = 0; pileMesh.castShadow = true; scene.add(pileMesh);
const PILE_C = [0xe3000b, 0xffd21f, 0x2a6be0, 0x00852b, 0xff7e14];

// ---- предметы от прокачки ----
const props = {};
props.cups = [];
for (let i = 0; i < 8; i++) { const g = new THREE.Group(); add(new THREE.CylinderGeometry(0.028, 0.024, 0.07, 14), mat({ color: [0xffffff, 0xe3000b, 0x2a6be0][i % 3], roughness: 0.3 }), 0, 0.035, 0, g);
  add(new THREE.CylinderGeometry(0.024, 0.024, 0.004, 14), mat({ color: 0x3b2314 }), 0, 0.066, 0, g);
  g.position.set(-0.62 + (i % 4) * 0.07, TABLE_Y, 0.3 + Math.floor(i / 4) * 0.07); g.visible = false; scene.add(g); props.cups.push(g); }
const POSTERS = ['МЕЧТАЙ.\nСОБИРАЙ.\nПОВТОРЯЙ.', 'ДЕТАЛЬ\nК ДЕТАЛИ', 'ТЫ —\nКОМАНДА', 'НЕТ\nПРЕДЕЛА\n(ЕСТЬ)', 'УСПЕХ =\nТАП × ТАП', 'ВЕРЬ\nВ СЕБЯ\nИ В KPI'];
props.posters = POSTERS.map((t, i) => { const tx = tex(192, 256, (g, w, h) => { g.fillStyle = ['#16130c', '#e3000b', '#2a6be0', '#00852b', '#ff7e14', '#7a4a28'][i]; g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffd21f'; g.font = FONT(900, 30); t.split('\n').forEach((s, k) => g.fillText(s, 16, 60 + k * 40)); g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(0, 0, w, h); });
  const m = add(new THREE.BoxGeometry(0.3, 0.4, 0.015), mat({ map: tx }), [-0.42, 0.42, -0.25, 0.25, -1.4, 1.55][i], [2.35, 2.35, 1.55, 1.55, 2.55, 2.6][i], -1.585); m.visible = false; return m; });
const certTex = tex(256, 180, (g, w, h) => { g.fillStyle = '#fffaf0'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c9a23a'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
  g.fillStyle = '#16130c'; g.font = FONT(900, 22); g.fillText('СЕРТИФИКАТ', 54, 52); g.font = FONT(500, 15); g.fillText('Инженер за 3 дня', 66, 86); g.fillText('(ускоренный курс, 40 мин)', 40, 112);
  g.fillStyle = '#e3000b'; g.beginPath(); g.arc(200, 140, 20, 0, 7); g.fill(); });
props.cert = add(new THREE.BoxGeometry(0.4, 0.28, 0.015), mat({ map: certTex }), 0, 2.55, -1.585); props.cert.visible = false;
// робо-рука
props.robot = new THREE.Group(); props.robot.position.set(0.66, TABLE_Y, 0.78); scene.add(props.robot); props.robot.visible = false;
{ const steel = mat({ color: 0xff7e14, roughness: 0.35, metalness: 0.3 }), dark = mat({ color: 0x2b2b2b, roughness: 0.4 });
  add(new THREE.CylinderGeometry(0.07, 0.09, 0.06, 18), dark, 0, 0.03, 0, props.robot);
  const s1 = new THREE.Group(); s1.position.y = 0.06; props.robot.add(s1); add(new THREE.BoxGeometry(0.05, 0.32, 0.05), steel, 0, 0.16, 0, s1);
  const s2 = new THREE.Group(); s2.position.y = 0.32; s1.add(s2); add(new THREE.SphereGeometry(0.04, 12, 10), dark, 0, 0, 0, s2); add(new THREE.BoxGeometry(0.04, 0.26, 0.04), steel, 0, 0.13, 0, s2);
  add(new THREE.BoxGeometry(0.08, 0.03, 0.03), dark, 0, 0.27, 0, s2); props.s1 = s1; props.s2 = s2; }
// сервер ИИ
props.ai = new THREE.Group(); props.ai.position.set(1.45, 0, -1.3); scene.add(props.ai); props.ai.visible = false;
add(new THREE.BoxGeometry(0.5, 1.6, 0.45), mat({ color: 0x1b1d24, roughness: 0.3, metalness: 0.4 }), 0, 0.8, 0, props.ai);
props.leds = [];
for (let r = 0; r < 10; r++) for (let c = 0; c < 4; c++) { const l = add(new THREE.BoxGeometry(0.05, 0.025, 0.01), new THREE.MeshBasicMaterial({ color: 0x29ff8a }), -0.15 + c * 0.1, 0.25 + r * 0.12, 0.23, props.ai); props.leds.push(l); }
const aiSignTex = tex(256, 96, (g, w, h) => { g.fillStyle = '#29ff8a'; g.fillRect(0, 0, w, h); g.fillStyle = '#16130c'; g.font = FONT(900, 52); g.fillText('ИИ', 20, 68); g.font = FONT(700, 18); g.fillText('думает…', 110, 60); });
add(new THREE.PlaneGeometry(0.46, 0.17), new THREE.MeshBasicMaterial({ map: aiSignTex }), 0, 1.7, 0.226, props.ai);
props.aiLight = new THREE.PointLight(0x29ff8a, 0, 2.5); props.aiLight.position.set(1.2, 1.2, -0.8); scene.add(props.aiLight);
// монета блокчейна
props.coin = add(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 32), mat({ color: 0xf2c14e, metalness: 0.9, roughness: 0.25, emissive: 0x5a3c00 }), -0.75, 2.05, -0.6);
props.coin.rotation.x = Math.PI / 2; props.coin.visible = false;
props.interns = [];

function decor(dt, t) {
  const L = S.lv;
  props.cups.forEach((c, i) => c.visible = i < L.coffee);
  props.posters.forEach((p, i) => p.visible = i < L.poster);
  props.cert.visible = L.course > 0;
  props.robot.visible = L.robot > 0;
  if (L.robot) { const sp = 6 + Math.min(L.robot, 10); props.s1.rotation.z = 0.5 + Math.sin(t * sp) * 0.35; props.s2.rotation.z = 0.9 + Math.sin(t * sp + 1) * 0.5; props.robot.rotation.y = Math.sin(t * sp * 0.5) * 0.4; }
  props.ai.visible = L.ai > 0; props.aiLight.intensity = L.ai ? 2 + Math.sin(t * 9) : 0;
  if (L.ai) props.leds.forEach((l, i) => l.visible = Math.sin(t * 13 + i * 7.3) > -0.2);
  props.coin.visible = L.chain > 0; if (L.chain) props.coin.rotation.z += dt * (3 + L.chain * 2);
  props.interns.forEach((v, i) => v.visible = i < L.intern);
  const n = Math.min(48, Math.floor(Math.sqrt(S.sets) * 3));
  if (n !== pileMesh.count) { for (let i = pileMesh.count; i < n; i++) { const lay = Math.floor(i / 6), k = i % 6;
      dummy.position.set(0.95 + (k % 3) * 0.21 + (lay % 2) * 0.05, 0.075 + lay * 0.15, -0.55 + Math.floor(k / 3) * 0.17); dummy.rotation.set(0, (i * 0.37) % 0.3 - 0.15, 0); dummy.scale.setScalar(1); dummy.updateMatrix();
      pileMesh.setMatrixAt(i, dummy.matrix); pileMesh.setColorAt(i, col.setHex(PILE_C[i % 5])); }
    pileMesh.count = n; pileMesh.instanceMatrix.needsUpdate = true; if (pileMesh.instanceColor) pileMesh.instanceColor.needsUpdate = true; }
}

// ---- спецэффекты ----
// искры: Points с пулом
const SPN = 600;
const spGeo = new THREE.BufferGeometry();
const spPos = new Float32Array(SPN * 3), spCol = new Float32Array(SPN * 3), spVel = new Float32Array(SPN * 3), spLife = new Float32Array(SPN);
spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3)); spGeo.setAttribute('color', new THREE.BufferAttribute(spCol, 3));
const dotTex = tex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
const sparks = new THREE.Points(spGeo, new THREE.PointsMaterial({ size: 0.05, map: dotTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
sparks.frustumCulled = false; scene.add(sparks);
let spI = 0;
function burst(p, n, color, speed = 1.2, up = 1) {
  const c = new THREE.Color(color);
  for (let k = 0; k < n; k++) { const i = spI++ % SPN; spLife[i] = 0.4 + Math.random() * 0.5;
    spPos[i * 3] = p.x; spPos[i * 3 + 1] = p.y; spPos[i * 3 + 2] = p.z;
    const a = Math.random() * 6.283, s = speed * (0.3 + Math.random());
    spVel[i * 3] = Math.cos(a) * s; spVel[i * 3 + 1] = (0.5 + Math.random()) * s * up; spVel[i * 3 + 2] = Math.sin(a) * s;
    spCol[i * 3] = c.r; spCol[i * 3 + 1] = c.g; spCol[i * 3 + 2] = c.b; }
}
// конфетти и монеты: инстансы
const CFN = 260;
const conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.035, 0.022), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), CFN);
conf.frustumCulled = false; conf.count = CFN; conf.setColorAt(0, new THREE.Color()); scene.add(conf);
const cf = Array.from({ length: CFN }, () => ({ l: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Vector3(), w: new THREE.Vector3() }));
let cfI = 0;
const CONF_C = [0xe3000b, 0xffd21f, 0x2a6be0, 0x00852b, 0xff7e14, 0xffffff];
function confetti(p, n) {
  for (let k = 0; k < n; k++) { const q = cf[cfI++ % CFN]; q.l = 1.6 + Math.random(); q.p.copy(p);
    q.v.set((Math.random() - 0.5) * 2.4, 1.8 + Math.random() * 2, (Math.random() - 0.3) * 1.6);
    q.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); q.w.set(Math.random() * 12, Math.random() * 12, Math.random() * 12);
    conf.setColorAt((cfI - 1) % CFN, col.setHex(CONF_C[k % CONF_C.length])); }
  conf.instanceColor.needsUpdate = true;
}
const COINN = 60;
const coins = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.035, 0.008, 16), new THREE.MeshStandardMaterial({ color: 0xf2c14e, metalness: 0.9, roughness: 0.25, emissive: 0x6a4800 }), COINN);
coins.frustumCulled = false; coins.count = COINN; scene.add(coins);
const cn = Array.from({ length: COINN }, () => ({ l: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), s: 0 }));
let cnI = 0;
function coinBurst(p, n) { for (let k = 0; k < n; k++) { const q = cn[cnI++ % COINN]; q.l = 1.2; q.p.copy(p); q.v.set((Math.random() - 0.5) * 1.5, 2.5 + Math.random() * 1.5, 0.5 + Math.random()); q.s = Math.random() * 6; } }
// кольцо-ударная волна на столе
const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.26, 48), new THREE.MeshBasicMaterial({ color: 0xffd21f, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
ring.rotation.x = -Math.PI / 2; ring.position.set(0, TABLE_Y + 0.01, FORM_Z); scene.add(ring);
let ringT = 1, shake = 0, flash = 0;
const zero = new THREE.Vector3();
function fxUpdate(dt) {
  for (let i = 0; i < SPN; i++) { if (spLife[i] <= 0) { spPos[i * 3 + 1] = -99; continue; } spLife[i] -= dt;
    spVel[i * 3 + 1] -= 4.5 * dt; spPos[i * 3] += spVel[i * 3] * dt; spPos[i * 3 + 1] += spVel[i * 3 + 1] * dt; spPos[i * 3 + 2] += spVel[i * 3 + 2] * dt;
    const f = Math.max(0, Math.min(1, spLife[i] * 2)); spCol[i * 3] *= 0.985 + 0.015 * f; }
  spGeo.attributes.position.needsUpdate = true; spGeo.attributes.color.needsUpdate = true;
  cf.forEach((q, i) => { if (q.l > 0) { q.l -= dt; q.v.y -= 3.2 * dt; q.v.multiplyScalar(1 - 1.2 * dt); q.p.addScaledVector(q.v, dt); q.r.addScaledVector(q.w, dt);
      if (q.p.y < 0.01) { q.p.y = 0.01; q.v.set(0, 0, 0); q.w.set(0, 0, 0); } }
    dummy.position.copy(q.l > 0 ? q.p : zero); dummy.position.y = q.l > 0 ? q.p.y : -50; dummy.rotation.set(q.r.x, q.r.y, q.r.z); dummy.scale.setScalar(q.l > 0 ? Math.min(1, q.l * 2) : 0); dummy.updateMatrix(); conf.setMatrixAt(i, dummy.matrix); });
  conf.instanceMatrix.needsUpdate = true;
  cn.forEach((q, i) => { if (q.l > 0) { q.l -= dt; q.v.y -= 6 * dt; q.p.addScaledVector(q.v, dt); q.s += dt * 14; }
    dummy.position.copy(q.p); if (q.l <= 0) dummy.position.y = -50; dummy.rotation.set(Math.PI / 2, q.s, 0); dummy.scale.setScalar(q.l > 0 ? 1 : 0); dummy.updateMatrix(); coins.setMatrixAt(i, dummy.matrix); });
  coins.instanceMatrix.needsUpdate = true;
  if (ringT < 1) { ringT += dt * 1.8; ring.scale.setScalar(1 + ringT * 5); ring.material.opacity = (1 - ringT) * 0.9; } else ring.material.opacity = 0;
  shake = Math.max(0, shake - dt * 3); flash = Math.max(0, flash - dt * 3);
  brickMat.emissive.setRGB(flash, flash * 0.9, flash * 0.5);
}
function celebrate(big) {
  const p = new THREE.Vector3(0, TABLE_Y + 0.25, FORM_Z);
  confetti(p, big ? 70 : 24); coinBurst(p, big ? 10 : 4); burst(p, big ? 50 : 16, 0xffd21f, 1.6);
  ringT = 0; shake = Math.max(shake, big ? 0.6 : 0.25); flash = big ? 0.9 : 0.4;
}


// кубик с шипом
const BW = 0.075, BH = 0.056;
const g1 = new THREE.BoxGeometry(BW * 0.97, BH * 0.96, BW * 0.97);
const g2 = new THREE.CylinderGeometry(0.019, 0.019, 0.016, 10); g2.translate(0, BH / 2 + 0.008, 0);
const brickGeo = mergeGeometries([g1, g2]);
const brickMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.32 });
const MAXB = 256;
function instanced() {
  const m = new THREE.InstancedMesh(brickGeo, brickMat, MAXB);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.count = 0; m.castShadow = true; m.frustumCulled = false;
  m.setColorAt(0, new THREE.Color()); scene.add(m); return m;
}
const formMesh = instanced();
const flyMesh = instanced();
const pool = [instanced(), instanced(), instanced(), instanced()].map(m => ({ m, t: -1 }));
const dummy = new THREE.Object3D(), col = new THREE.Color();
const cellPos = (c, v) => v.set(c[0] * BW, TABLE_Y + BH / 2 + c[1] * BH, FORM_Z + c[2] * BW);

// ---------- Персонаж ----------
let mixer = null, acts = {}, cur = null, hero = null;
function play(name, fade = 0.18) {
  const a = acts[name]; if (!a || cur === a) return;
  a.reset().play(); if (cur) a.crossFadeFrom(cur, fade, false); cur = a;
}

// ---------- Игра ----------
let S = newState(), D = derive(S);
let orderIdx = 0, order = makeOrder(0), assigned = 0, landed = 0, buf = 0;
let flyers = []; let cheerT = 0, buildT = 0, tapT = 0, yawnT = 0, ended = false, started = false, paused = false, visDone = 0;
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();

function setOrder() {
  order = makeOrder(orderIdx); assigned = landed = 0; formMesh.count = 0;
  order.cells.forEach((c, i) => {
    cellPos(c, tmpA); dummy.position.copy(tmpA); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix();
    formMesh.setMatrixAt(i, dummy.matrix); formMesh.setColorAt(i, col.setHex(C[c[3]]));
  });
  formMesh.instanceMatrix.needsUpdate = true; formMesh.instanceColor.needsUpdate = true;
  $('oname').textContent = `№${orderIdx + 1} · ${order.name}`;
  $('osub').textContent = order.sub;
}

function complete(visual) {
  const n = order.cells.length;
  const pay = n * D.price;
  S.money += pay; S.total += pay; S.sets++;
  if (visual) {
    const p = pool.find(p => p.t < 0);
    if (p) {
      p.m.count = n; p.m.instanceMatrix.array.set(formMesh.instanceMatrix.array.subarray(0, n * 16));
      p.m.instanceColor.array.set(formMesh.instanceColor.array.subarray(0, n * 3));
      p.m.instanceMatrix.needsUpdate = p.m.instanceColor.needsUpdate = true; p.m.position.set(0, 0, 0); p.m.scale.setScalar(1); p.t = 0;
    }
    floatAt(new THREE.Vector3(0, TABLE_Y + 0.3, FORM_Z), '+' + money(pay), 'cash');
    cheerT = D.instant ? 0 : 0.9; sfx('cash'); celebrate(!D.instant);
  }
  orderIdx++; setOrder();
  if (S.sets === 1) toast('Набор собран! Менеджер: «А можно было быстрее?»');
  if (S.sets === 3) toast('Новый набор! Абсолютно не такой, как предыдущий.');
  if (orderIdx === SHAPES.length) toast('Наборы закончились. Начинаем те же, но с цифрой 2 в названии.');
}

function launch(i) {
  if (D.instant || flyers.length >= MAXB - 1) { landed = Math.max(landed, i + 1); return; }
  flyers.push({ i, t: 0 });
}

function tap(e) {
  if (!started || ended || paused) return;
  const z = sleepiness();
  S.taps++; buf += D.tap * (1 - 0.75 * z); buildT = 0.35; tapT = 0.35; sfx('tap');
  if (navigator.vibrate && vibrate) try { navigator.vibrate(6); } catch (_) {}
  const r = stage.getBoundingClientRect();
  fx(e.clientX - r.left, e.clientY - r.top, z > 0.5 ? 'зевок' : '+' + fmt(Math.max(1, D.tap * (1 - 0.75 * z))));
  const rp = document.createElement('i'); rp.className = 'rip'; rp.style.left = (e.clientX - r.left) + 'px'; rp.style.top = (e.clientY - r.top) + 'px'; stage.append(rp); setTimeout(() => rp.remove(), 450);
  if (S.taps === 6) $('hint')?.remove();
}
renderer.domElement.addEventListener('pointerdown', e => { e.preventDefault(); tap(e); });

function step(dt) {
  S.t += dt;
  dayTick(dt);
  if (S.boost > 0) S.boost -= dt;
  buf += D.bps * dt;
  // раздаём детали
  let guard = 0;
  while (buf >= 1 && guard++ < 400) {
    const left = order.cells.length - assigned;
    if (D.instant && buf >= left) { buf -= left; assigned = landed = order.cells.length; S.bricks += left; formMesh.count = landed; complete(visDone < 8); visDone++; continue; }
    if (assigned >= order.cells.length) break;
    launch(assigned++); buf -= 1; S.bricks++;
  }
  if (guard >= 400 && buf > order.cells.length) { // слишком много — досчитываем арифметикой
    const n = Math.floor(buf / order.cells.length); const pay = n * order.cells.length * D.price;
    S.money += pay; S.total += pay; S.sets += n; S.bricks += n * order.cells.length; buf -= n * order.cells.length;
  }
  if (D.bps > 0 && !D.instant) buildT = Math.max(buildT, 0.2);
  // полёт деталей
  for (let k = flyers.length - 1; k >= 0; k--) {
    const f = flyers[k]; f.t += dt / 0.28;
    if (f.t >= 1) { landed = Math.max(landed, f.i + 1); flyers.splice(k, 1); const c = order.cells[f.i]; if (c) { cellPos(c, tmpB); burst(tmpB, 5, C[c[3]], 0.7); } }
  }
  flyMesh.count = flyers.length;
  flyers.forEach((f, k) => {
    const c = order.cells[f.i]; cellPos(c, tmpB);
    const t = f.t, h = Math.sin(t * Math.PI) * 0.25;
    dummy.position.lerpVectors(BOX_FROM, tmpB, t); dummy.position.y += h;
    dummy.rotation.set(t * 6, t * 4, 0); dummy.scale.setScalar(1); dummy.updateMatrix();
    flyMesh.setMatrixAt(k, dummy.matrix); flyMesh.setColorAt(k, col.setHex(C[c[3]]));
  });
  flyMesh.instanceMatrix.needsUpdate = true; if (flyMesh.instanceColor) flyMesh.instanceColor.needsUpdate = true;
  formMesh.count = landed;
  if (landed >= order.cells.length && flyers.length === 0) { complete(!D.instant || visDone < 8); visDone++; }
  // уезжающие наборы
  for (const p of pool) if (p.t >= 0) {
    p.t += dt * (D.instant ? 3 : 1.4);
    p.m.position.x = -p.t * 3.2; p.m.position.y = 0;
    if (p.t > 1) { p.t = -1; p.m.count = 0; }
    beltTex.offset.x += dt * 1.5;
  }
  decor(dt, S.t);
  if (D.instant && Math.random() < dt * 6) { burst(new THREE.Vector3((Math.random() - 0.5) * 0.4, TABLE_Y + 0.2, FORM_Z), 12, 0x29ff8a, 1.4); }
  // анимация героя
  cheerT -= dt; buildT -= dt; tapT -= dt; yawnT -= dt;
  const z = sleepiness();
  if (hero) {
    if (S.lv.delegate) { play('tpose', 0.4); hero.rotation.y += dt * 0.8; hero.position.y = 0.1 + Math.sin(S.t * 2) * 0.05; }
    else if (yawnT > 0) play('yawn', 0.25);
    else if (z > 0.05 && tapT <= 0) play('sleepy', 0.5);
    else if (D.instant && z <= 0.05) play('dance');
    else if (cheerT > 0) play('cheer');
    else if (buildT > 0) play('build', 0.12);
    else play('idle', 0.3);
    if (acts.build) acts.build.timeScale = Math.min(1 + D.bps / 8, 3.5) * (1 - 0.6 * z);
  }
}

// ---------- Интерфейс ----------
const list = $('list'); const rows = {};
for (const u of UPG) {
  const r = document.createElement('div'); r.className = 'row lock';
  r.innerHTML = '<div><b></b><p></p></div><button class="buy" type="button"></button>';
  r.querySelector('button').addEventListener('click', () => buy(u));
  list.append(r); rows[u.id] = r;
}
const JOKES = {
  finger: ['Палец установлен. Требуется перезагрузка руки.', 'Пальцев стало больше, чем у нормальных людей.'],
  coffee: ['Руки собирают сами. Мозг пока не подключён.'],
  poster: ['«Мечтай. Собирай. Повторяй.» Мотивация +7%.', 'Мотивация растёт. Зарплата — нет.'],
  course: ['Поздравляем! Теперь вы сертифицированный инженер (3 дня).'],
  intern: ['Валера пришёл. Валера ничего не спрашивает.', 'Ещё один Валера. Откуда они берутся?'],
  senior: ['Поздравляем с повышением! Работа та же.', 'Senior Senior. Звучит солидно.'],
  robot: ['Робо-рука пришла через 47 дней. Почти как заказывали.'],
  ai: ['ИИ-сборщик подключён. Вы можете отдохнуть. Навсегда.', 'Ещё одна подписка. Списание каждый месяц.'],
  chain: ['Наборы теперь NFT. Цена выросла, смысл — нет.'],
  delegate: ['Вы делегировали себя. Поздравляем.'],
};
function buy(u) {
  const l = S.lv[u.id], c = cost(u, l);
  if (maxed(u, l) || S.money < c) return;
  S.money -= c; S.lv[u.id]++; D = derive(S); sfx('buy');
  const j = JOKES[u.id]; toast(j[Math.min(l, j.length - 1)]);
  if (u.id === 'ai' && l === 0) { flyers = []; landed = assigned; toast('Отдел кадров: «Вы больше не нужны». Танцуйте.'); }
  if (u.id === 'delegate') { unlockMini(); setTimeout(showEnd, 3500); }
  ui(true);
}
let uiT = 0;
function ui(force) {
  $('money').textContent = money(S.money);
  const est = (D.bps * D.price) + (S.t > 0 ? 0 : 0);
  $('rate').textContent = '+' + money(est) + '/сек';
  $('ocount').textContent = `${landed}/${order.cells.length}`;
  $('obar').style.width = (landed / order.cells.length * 100) + '%';
  if (!force && (uiT += 1) % 6) return;
  $('mot').textContent = `мотивация ${D.motivation}%`;
  $('sets').textContent = `собрано: ${fmt(S.sets)}`;
  $('boost').textContent = S.boost > 0 ? `x2 от рекламы: ${Math.ceil(S.boost)} с` : '';
  let shownLock = false;
  for (const u of UPG) {
    const r = rows[u.id], l = S.lv[u.id], c = cost(u, l), mx = maxed(u, l);
    const seen = l > 0 || S.total >= c * 0.4 || u.base <= 20;
    if (!seen) { r.hidden = shownLock; shownLock = true; r.className = 'row lock';
      r.querySelector('b').textContent = '???'; r.querySelector('p').textContent = 'Откроется, когда станете богаче. Как всегда.';
      const b = r.querySelector('button'); b.textContent = money(c); b.disabled = true; continue; }
    r.hidden = false; r.className = 'row';
    r.querySelector('b').innerHTML = ''; r.querySelector('b').append(u.name(l));
    if (l) { const em = document.createElement('em'); em.textContent = 'ур. ' + l; r.querySelector('b').append(em); }
    r.querySelector('p').textContent = u.desc;
    const b = r.querySelector('button'); b.textContent = mx ? 'КУПЛЕНО' : money(c); b.disabled = mx || S.money < c;
  }
}

function fx(x, y, text, cls = '') {
  if (stage.querySelectorAll('.fx').length > 14) return;
  const d = document.createElement('div'); d.className = 'fx ' + cls; d.textContent = text;
  d.style.left = (x - 20 + Math.random() * 20) + 'px'; d.style.top = (y - 30) + 'px';
  stage.append(d); setTimeout(() => d.remove(), 900);
}
function floatAt(v, text, cls) {
  const p = v.clone().project(camera); const r = stage.getBoundingClientRect();
  fx((p.x + 1) / 2 * r.width - 20, (1 - p.y) / 2 * r.height, text, cls);
}
function toast(t) {
  const box = $('toast'); const d = document.createElement('div'); d.className = 'toast'; d.textContent = t;
  box.append(d); while (box.children.length > 1) box.firstChild.remove();
  setTimeout(() => d.remove(), 3600);
}
const IDLE_TOASTS = ['Отдел качества: «В наборе №4 была лишняя деталь». Она была нужна.', 'Инструкция на 140 страниц. Вы её не читали.',
  'Достижение получено: «Нажал на экран 100 раз».', 'Рынок требует больше Домиков.', 'Конкурент выпустил такой же кликер. Опять.',
  'Деталь потерялась под столом. Нашлась. Это была другая деталь.', 'Начальник: «Сделай как у конкурентов, но так же».'];
const AI_TOASTS = ['ИИ собрал набор. Ваше участие: 0%.', 'Отдел кадров интересуется, чем вы заняты.', 'ИИ просит поднять лимит подписки.', 'Вы танцуете. Это теперь ваша работа.'];

// ежедневная награда и реклама
let dayN = 1, nextDaily = 35, nextAd = 70, nextJoke = 20;
function pill(text, cls, fn) {
  const b = document.createElement('button'); b.className = 'pill ' + cls; b.type = 'button'; b.textContent = text;
  b.addEventListener('click', () => { b.remove(); fn(); }); $('pills').append(b);
  setTimeout(() => b.remove(), 20000);
}
function timers() {
  if (S.t > nextDaily) { nextDaily = S.t + 40; const n = dayN++;
    pill(`Ежедневная награда · ${n}-я за сегодня`, '', () => { const g = Math.max(40, (D.bps * D.price + D.tap * D.price * 4) * 25); S.money += g; S.total += g; toast(`Ежедневная награда №${n}: +${money(g)}. Прошло 40 секунд, но мы считаем это днём.`); sfx('cash'); }); }
  if (S.t > nextAd) { nextAd = S.t + 75; pill('Смотреть рекламу · x2', 'red', showAd); }
  if (S.t > nextJoke) { nextJoke = S.t + 22; const L = D.instant ? AI_TOASTS : IDLE_TOASTS; toast(L[Math.floor(Math.random() * L.length)]); }
}
function showAd() {
  const m = $('ad'), b = $('adclose'); m.hidden = false; b.disabled = true; let k = 5;
  b.textContent = 'Подождите'; $('adt').textContent = `Награда через ${k}…`;
  const iv = setInterval(() => { k--; $('adt').textContent = k > 0 ? `Награда через ${k}…` : 'Спасибо за просмотр игры, в которую вы играете.';
    if (k <= 0) { clearInterval(iv); b.disabled = false; b.textContent = 'Забрать x2 на 30 секунд'; } }, 1000);
}
$('adclose').addEventListener('click', () => { $('ad').hidden = true; S.boost = 30; D = derive(S); toast('x2 к оплате на 30 секунд!'); });

function showEnd() {
  ended = true;
  const mm = Math.floor(S.t / 60), ss = Math.floor(S.t % 60);
  const st = [['Время смены', `${mm}:${String(ss).padStart(2, '0')}`], ['Рабочих дней', String(S.day)], ['Собрано наборов', fmt(S.sets)], ['Поставлено деталей', fmt(S.bricks)],
    ['Тапов по экрану', fmt(S.taps)], ['Заработано', money(S.total)], ['Уникальных наборов', `${SHAPES.length} из ${fmt(S.sets)}`], ['Мотивация', D.motivation + '%']];
  const e = $('estats'); e.textContent = '';
  for (const [a, b] of st) { const x = document.createElement('span'); x.textContent = a; const y = document.createElement('span'); y.textContent = b; e.append(x, y); }
  $('share').href = shareLink(`Я дошёл до вершины карьеры инженера-конструктора за ${S.day} дн. (${mm}:${String(ss).padStart(2, '0')}) и собрал ${fmt(S.sets)} одинаковых наборов. Попробуй быстрее.`);
  $('end').hidden = false;
  lbSubmit().then(lbRender); lbRender();
}
$('again').addEventListener('click', () => { resetGame(); $('end').hidden = true; });
$('stay').addEventListener('click', () => { $('end').hidden = true; ended = false; });

// ---------- Звук ----------
let ac = null, muted = false;
// Звуки: CC0-паки Kenney (kenney.nl) — Interface, Impact, Casino, Digital Audio, Music Jingles
const SFX_N = { tap: 6, cash: 4, set: 4, buy: 6, alarm: 1, bong: 1, flap: 5, jump: 4, step: 5, land: 3, coin: 5, hit: 5, paper: 4, box: 5, perfect: 4, swap: 4, match: 4, nope: 3, catch: 3, deadline: 3, lose: 3, record: 3, click: 4 };
const SFX_V = { tap: 0.35, cash: 0.5, buy: 0.55, alarm: 0.5, flap: 0.3, jump: 0.35, step: 0.18, land: 0.35, coin: 0.4, hit: 0.7, paper: 0.6, box: 0.6, perfect: 0.45, swap: 0.45, match: 0.5, nope: 0.5, catch: 0.5, deadline: 0.55, lose: 0.55, record: 0.55, click: 0.5, set: 0.5, bong: 0.5 };
const sfxBuf = {}; let sfxLoading = false, sfxOut = null;
function ensureAudio() {
  if (!ac) try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) { return; }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  if (sfxLoading) return; sfxLoading = true;
  sfxOut = ac.createDynamicsCompressor(); sfxOut.connect(ac.destination);
  for (const [k, n] of Object.entries(SFX_N)) for (let i = 0; i < n; i++)
    fetch(`assets/sfx/${k}${i}.mp3`).then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => ac.decodeAudioData(b, ok, no)))
      .then(d => { (sfxBuf[k] || (sfxBuf[k] = [])).push(d); }).catch(() => {});
}
window.addEventListener('pointerdown', ensureAudio, true);
window.addEventListener('keydown', ensureAudio, true);
function sfx(kind, vol = 1) {
  if (muted || !ac) return;
  const list = sfxBuf[kind];
  if (list && list.length) {
    const src = ac.createBufferSource(), gn = ac.createGain();
    src.buffer = list[Math.floor(Math.random() * list.length)];
    if (kind !== 'alarm' && kind !== 'lose' && kind !== 'record') src.playbackRate.value = 0.93 + Math.random() * 0.14;
    gn.gain.value = (SFX_V[kind] || 0.5) * vol; src.connect(gn); gn.connect(sfxOut || ac.destination); src.start(); return;
  }
  if (SFX_N[kind] && !['tap', 'cash', 'alarm', 'buy'].includes(kind)) kind = ['hit', 'nope', 'deadline', 'lose', 'box'].includes(kind) ? 'buy' : 'tap';
  const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
  o.connect(g); g.connect(ac.destination);
  if (kind === 'alarm') { o.type = 'square'; for (let k = 0; k < 6; k++) { o.frequency.setValueAtTime(k % 2 ? 660 : 990, t + k * 0.12); } g.gain.setValueAtTime(0.05, t); g.gain.setValueAtTime(0.0001, t + 0.72); o.start(t); o.stop(t + 0.75); }
  else if (kind === 'tap') { o.type = 'square'; o.frequency.setValueAtTime(520 + Math.random() * 180, t); g.gain.setValueAtTime(0.04, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.06); o.start(t); o.stop(t + 0.07); }
  else if (kind === 'cash') { o.type = 'triangle'; o.frequency.setValueAtTime(880, t); o.frequency.setValueAtTime(1320, t + 0.08); g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3); o.start(t); o.stop(t + 0.32); }
  else { o.type = 'sawtooth'; o.frequency.setValueAtTime(300, t); o.frequency.exponentialRampToValueAtTime(900, t + 0.12); g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15); o.start(t); o.stop(t + 0.16); }
}

// ---------- Размер и цикл ----------
const camBase = new THREE.Vector3();
const internMixers = [];
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight; renderer.setSize(w, h, false);
  // кадрируем по свободной зоне под плашками сверху, чтобы HUD не закрывал голову инженера
  const sr = stage.getBoundingClientRect();
  let top = 0; for (const id of ['hud', 'clock', 'menuBtn']) { const el = $(id); if (el && el.offsetParent) top = Math.max(top, el.getBoundingClientRect().bottom - sr.top); }
  top = Math.min(Math.max(0, top + 6), h * 0.45);
  const hf = Math.max(1, h - top), a = w / hf;
  camera.aspect = a; camera.setViewOffset(w, hf, 0, -top, w, h);
  const dist = a < 1 ? 3.6 + (1 - a) * 2.8 : 3.3;
  camera.position.set(0, 1.55 + dist * 0.1, dist);
  camera.lookAt(0, a < 1 ? 1.32 : 1.15, 0.3); camera.updateProjectionMatrix(); camBase.copy(camera.position);
}
{ const ro = new ResizeObserver(resize); ro.observe(stage); ro.observe($('hud')); } resize();
const clock = new THREE.Clock();
function loop() {
  const dt = Math.min(clock.getDelta(), 0.1);
  if (started && !paused) { visDone = Math.max(0, visDone - dt * 8); step(dt); timers(); ui(false); }
  if (mixer) mixer.update(dt);
  for (const m of internMixers) m.update(dt);
  fxUpdate(dt);
  camera.position.copy(camBase); if (shake > 0) camera.position.add(tmpA.set((Math.random() - 0.5) * shake * 0.05, (Math.random() - 0.5) * shake * 0.05, 0));
  renderer.render(scene, camera);
}
renderer.setAnimationLoop(loop);
setOrder(); ui(true);
if (location.hash === '#debug') window.__g = { add: m => { S.money += m; S.total += m; }, get S() { return S; }, get hero() { return hero; }, camera, scene, THREE };

// Стажёры Валеры — копии того же инженера (все одинаковые, как и игры)
function makeInterns(g) {
  const tagTex = tex(256, 72, (c, w, h) => { c.fillStyle = '#ffd21f'; c.fillRect(0, 0, w, h); c.strokeStyle = '#16130c'; c.lineWidth = 8; c.strokeRect(0, 0, w, h); c.fillStyle = '#16130c'; c.font = FONT(900, 40); c.fillText('ВАЛЕРА', 34, 50); });
  const spots = [[-0.8, -1.0, 0.4], [-1.5, -0.9, 0.6], [0.55, -1.2, -0.2]];
  spots.forEach(([x, z, ry], i) => {
    const v = new THREE.Group(); v.position.set(x, 0, z); v.rotation.y = ry; v.visible = false; scene.add(v);
    const m = skClone(g.scene); m.scale.setScalar(0.92); m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } }); v.add(m);
    add(new THREE.BoxGeometry(0.7, 0.05, 0.35), mat({ color: 0x9aa0a8 }), 0, 0.76, 0.38, v);
    add(new THREE.BoxGeometry(0.06, 0.74, 0.3), mat({ color: 0x6b6f78 }), -0.3, 0.37, 0.38, v); add(new THREE.BoxGeometry(0.06, 0.74, 0.3), mat({ color: 0x6b6f78 }), 0.3, 0.37, 0.38, v);
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tagTex })); tag.scale.set(0.32, 0.09, 1); tag.position.set(0, 1.85, 0); v.add(tag);
    const mx = new THREE.AnimationMixer(m); const clip = THREE.AnimationClip.findByName(g.animations, 'build');
    if (clip) { const a = mx.clipAction(clip); a.timeScale = 0.8 + i * 0.25; a.play(); } internMixers.push(mx);
    props.interns.push(v);
  });
}

// ---------- Загрузка ----------
const LTEXT = ['Генерация уникального геймплея…', 'Копирование геймплея у конкурентов…', 'Балансировка прокачки (x1.45 к каждой цене)…', 'Обучение инженера держать детали…'];
let li = 0; const lt = setInterval(() => { $('ltext').textContent = LTEXT[++li % LTEXT.length]; }, 900);
// Модель лежит как glTF JSON со встроенным буфером; собираем из неё GLB в памяти,
// чтобы загрузчику не пришлось ходить по data:-ссылке.
async function loadHero(onLoad, onProg, onErr) {
  try {
    const r = await fetch('assets/engineer.json');
    const total = +r.headers.get('content-length') || 1325050;
    const rd = r.body.getReader(); const parts = []; let got = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; onProg({ loaded: got, total }); }
    const j = JSON.parse(await new Blob(parts).text());
    const b64 = j.buffers[0].uri.split(',')[1]; delete j.buffers[0].uri;
    const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    let js = new TextEncoder().encode(JSON.stringify(j));
    const jp = (4 - js.length % 4) % 4, bp = (4 - bin.length % 4) % 4;
    const jl = js.length + jp, bl = bin.length + bp, len = 12 + 8 + jl + 8 + bl;
    const out = new Uint8Array(len), dv = new DataView(out.buffer);
    dv.setUint32(0, 0x46546C67, true); dv.setUint32(4, 2, true); dv.setUint32(8, len, true);
    dv.setUint32(12, jl, true); dv.setUint32(16, 0x4E4F534A, true); out.set(js, 20); out.fill(0x20, 20 + js.length, 20 + jl);
    dv.setUint32(20 + jl, bl, true); dv.setUint32(24 + jl, 0x004E4942, true); out.set(bin, 28 + jl);
    new GLTFLoader().parse(out.buffer, '', onLoad, onErr);
  } catch (e) { onErr(e); }
}
loadHero(g => {
  hero = g.scene; hero.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  scene.add(hero); mixer = new THREE.AnimationMixer(hero);
  for (const c of g.animations) { const a = mixer.clipAction(c); a.setLoop(THREE.LoopRepeat); acts[c.name] = a; }
  play('idle', 0);
  makeInterns(g);
  clearInterval(lt); $('lbar').style.width = '100%'; $('ltext').textContent = 'Готово. Геймплей сгенерирован (скопирован).';
  const b = $('go'); b.disabled = false; b.textContent = 'Новая смена';
}, x => { if (x.total) $('lbar').style.width = Math.max(3, x.loaded / x.total * 100) + '%'; },
err => { $('ltext').textContent = 'Инженер не загрузился. Обновите страницу.'; console.error(err); });
function begin() {
  $('start').hidden = true; started = true; paused = false;
  ensureAudio();
}
$('go').addEventListener('click', () => { resetGame(); begin(); yawnT = 1.7; sfx('alarm');
  toast('06:00. Будильник. Смена началась — тапайте по экрану, чтобы ставить детали.'); });
$('cont').addEventListener('click', () => { if (loadGame()) { begin(); toast(`С возвращением. День ${S.day}, ${hhmm(S.clock)}. Наборы никуда не делись.`); } });


// ---------- Время суток и сон ----------
// 1 секунда игры = 4 игровые минуты. 06:00 → 23:00 ≈ 4 минуты.
const MIN_PER_SEC = 4, SLEEPY_AT = 23 * 60, FORCE_SLEEP = 26 * 60;
const hhmm = m => { const h = Math.floor(m / 60) % 24, mm = Math.floor(m % 60); return String(h).padStart(2, '0') + ':' + String(mm).padStart(2, '0'); };
function sleepiness() { return Math.max(0, Math.min(1, (S.clock - SLEEPY_AT) / 150)); }
const LIGHT = [ // час, окно, солнце, сила солнца, небо, фон, лампа
  [0, 0x1a2050, 0x5060c0, 0.3, 0.35, 0x232a4a, 10], [5, 0x1a2050, 0x5060c0, 0.3, 0.35, 0x232a4a, 10],
  [7, 0xffb070, 0xffa060, 1.6, 0.9, 0xf0c9a0, 6], [10, 0xffffff, 0xffe2b8, 2.6, 1.25, 0xf3e7cf, 4],
  [17, 0xffffff, 0xffe2b8, 2.6, 1.25, 0xf3e7cf, 4], [20, 0xff8050, 0xff7a40, 1.4, 0.8, 0xe0a080, 7],
  [22.5, 0x1a2050, 0x5060c0, 0.35, 0.4, 0x232a4a, 10], [24, 0x1a2050, 0x5060c0, 0.3, 0.35, 0x232a4a, 10]];
const cA = new THREE.Color(), cB = new THREE.Color();
function applyLight() {
  const h = (S.clock / 60) % 24;
  let i = 0; while (i < LIGHT.length - 2 && LIGHT[i + 1][0] <= h) i++;
  const a = LIGHT[i], b = LIGHT[i + 1], k = Math.min(1, (h - a[0]) / (b[0] - a[0] || 1));
  const mix = (j, target) => target.copy(cA.setHex(a[j])).lerp(cB.setHex(b[j]), k);
  mix(1, winMesh.material.color); winMesh.material.emissiveIntensity = 0.1 + 0.3 * (a[3] + (b[3] - a[3]) * k) / 2.6;
  mix(2, sun.color); sun.intensity = a[3] + (b[3] - a[3]) * k;
  hemi.intensity = a[4] + (b[4] - a[4]) * k;
  mix(5, scene.background); scene.fog.color.copy(scene.background);
  lamp.intensity = a[6] + (b[6] - a[6]) * k;
  sun.position.set(-3 + (h - 6) / 17 * 5, 3.6, 2.6);
}
let zzT = 0, warned = 0;
function dayTick(dt) {
  if (sleeping) return;
  const before = S.clock; S.clock += dt * MIN_PER_SEC;
  const z = sleepiness();
  if (before < SLEEPY_AT && S.clock >= SLEEPY_AT) { toast('23:00. Инженер начинает хотеть спать. Наборы — нет.'); sfx('buy'); }
  if (before < 24 * 60 && S.clock >= 24 * 60) toast('Полночь. Производительность упала. Мотивация — тоже (нет, она растёт).');
  if (S.clock >= FORCE_SLEEP) { sleep(true); return; }
  $('sleepBtn').hidden = !(S.clock >= 22 * 60);
  $('dark').style.opacity = (z * 0.85).toFixed(2);
  if (z > 0.15 && (zzT -= dt) < 0) { zzT = 1.3 - z * 0.6; floatAt(new THREE.Vector3(0.28, 1.7, 0.1), 'Z', 'zz'); }
}
let sleeping = false;
function sleep(forced) {
  if (sleeping) return; sleeping = true; paused = true; $('sleepBtn').hidden = true;
  const sleptMin = (24 * 60 + 6 * 60) - S.clock; // до 6:00
  const earned = D.bps * D.price * 30;
  $('ntitle').textContent = forced ? 'Инженер уснул прямо на наборе' : 'Инженер спит';
  $('ntext').textContent = 'Ему снятся наборы. Те же самые.';
  $('night').hidden = false; $('nbar').style.width = '0%';
  let k = 0; const iv = setInterval(() => { k++; $('nbar').style.width = (k * 10) + '%';
    if (k === 5) $('ntext').textContent = earned > 0 ? `Пока он спал ${Math.round(sleptMin / 60)} ч, стажёры и роботы собрали на ${money(earned)}.` : `Проспал ${Math.round(sleptMin / 60)} ч. За это время никто ничего не собрал. Наборы ждут.`;
    if (k >= 10) { clearInterval(iv);
      S.money += earned; S.total += earned; S.day++; S.clock = 6 * 60; applyLight();
      $('dark').style.opacity = '0'; $('night').hidden = true; sleeping = false; paused = false;
      yawnT = 1.7; sfx('alarm'); saveGame();
      toast(`06:00. День ${S.day}. Будильник. Те же наборы, тот же стол.`); } }, 300);
}
$('sleepBtn').addEventListener('click', () => { if (S.clock < SLEEPY_AT) toast('Ещё рано. Начальник видит, что вы уходите в 22:00.'); sleep(false); });
setInterval(() => { if (!started) return; $('ctime').textContent = hhmm(S.clock); $('cday').textContent = 'день ' + S.day; $('clock').classList.toggle('late', S.clock >= SLEEPY_AT); applyLight(); }, 250);

// ---------- Сохранение ----------
const KEY = 'engineer3000.save.v1', SKEY = 'engineer3000.settings.v1';
function readSave() { try { const x = JSON.parse(localStorage.getItem(KEY) || 'null'); return x && x.S ? x : null; } catch (_) { return null; } }
function saveGame() { if (!started) return; try { localStorage.setItem(KEY, JSON.stringify({ S, orderIdx })); } catch (_) {} }
function loadGame() {
  const x = readSave(); if (!x) return false;
  const base = newState(); S = Object.assign(base, x.S); S.lv = Object.assign(newState().lv, x.S.lv || {});
  D = derive(S); orderIdx = x.orderIdx || 0; flyers = []; buf = 0; setOrder(); ended = false; applyLight(); ui(true); return true;
}
function resetGame() {
  S = newState(); D = derive(S); orderIdx = 0; flyers = []; buf = 0; setOrder(); ended = false; sleeping = false; paused = false;
  if (hero) { hero.rotation.y = 0; hero.position.y = 0; } $('dark').style.opacity = '0'; applyLight(); ui(true);
}
setInterval(saveGame, 5000);
document.addEventListener('visibilitychange', () => { if (document.hidden && started) { saveGame(); if (!sleeping && !ended) openPause(); } });

// ---------- Меню и настройки ----------
let vibrate = true, lowGfx = false;
try { const st = JSON.parse(localStorage.getItem(SKEY) || '{}'); muted = !!st.muted; vibrate = st.vibrate !== false; lowGfx = !!st.lowGfx; } catch (_) {}
function saveSettings() { try { localStorage.setItem(SKEY, JSON.stringify({ muted, vibrate, lowGfx })); } catch (_) {} }
function applyGfx() { renderer.setPixelRatio(lowGfx ? 1 : Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = !lowGfx; sun.castShadow = !lowGfx; resize(); }
applyGfx();
function openPause() { if (!started || ended) return; paused = true; $('pinfo').textContent = `День ${S.day}, ${hhmm(S.clock)} · ${money(S.money)} · собрано ${fmt(S.sets)}`; $('pause').hidden = false; }
$('menuBtn').addEventListener('click', openPause);
$('resume').addEventListener('click', () => { $('pause').hidden = true; if (!sleeping) paused = false; });
let restartArm = 0;
$('restart').addEventListener('click', e => {
  if (Date.now() - restartArm > 3000) { restartArm = Date.now(); e.currentTarget.textContent = 'Точно? Всё сгорит. Нажми ещё раз'; return; }
  e.currentTarget.textContent = 'Начать заново'; resetGame(); $('pause').hidden = true; yawnT = 1.7; sfx('alarm'); toast('06:00. День 1. Как будто ничего и не было.'); });
$('tomenu').addEventListener('click', () => { saveGame(); $('pause').hidden = true; started = false; paused = false;
  const c = $('cont'); c.hidden = false; c.textContent = `Продолжить · день ${S.day}, ${money(S.money)}`; $('start').hidden = false; });
const PANELS = {
  how: ['Как играть', () => `<div class="txt"><p><b>1.</b> Тапайте по экрану — инженер ставит детали.</p><p><b>2.</b> Собранный набор = деньги.</p><p><b>3.</b> Покупайте прокачку. Она бессмысленна, но цифры растут.</p><p><b>4.</b> Инженер встаёт в 06:00, а после 23:00 хочет спать: тапы слабеют, глаза закрываются. Нажмите «Лечь спать» — или он уснёт сам в 02:00.</p><p><b>5.</b> См. пункт 1.</p></div>`],
  set: ['Настройки', () => `<div class="tg"><span>Звук</span><button data-t="muted" class="${muted ? 'off' : ''}">${muted ? 'Выкл' : 'Вкл'}</button></div>
    <div class="tg"><span>Вибрация</span><button data-t="vibrate" class="${vibrate ? '' : 'off'}">${vibrate ? 'Вкл' : 'Выкл'}</button></div>
    <div class="tg"><span>Графика</span><button data-t="lowGfx" class="${lowGfx ? 'off' : ''}">${lowGfx ? 'Экономная' : 'Красивая'}</button></div>
    <div class="tg"><span>Сложность</span><button class="off" data-t="none">Как у всех</button></div>`],
  cred: ['Титры', () => `<div class="txt"><p><b>Геймдизайн:</b> скопирован у конкурентов</p><p><b>Баланс:</b> ×1.45 к каждой цене</p><p><b>Персонаж:</b> сгенерирован, оживлён, недоволен</p><p><b>Стажёр Валера:</b> он же, но дешевле</p><p><b>Сюжет:</b> не завезли</p><p><b>Спасибо:</b> всем, кто тапал</p></div>`],
};
let panelFrom = null;
function openPanel(id) { const [t, body] = PANELS[id]; $('ptitle').textContent = t; $('pbody').innerHTML = body(); $('panel').hidden = false; }
document.addEventListener('click', e => { const b = e.target.closest('[data-open]'); if (b) openPanel(b.dataset.open); });
$('pback').addEventListener('click', () => { $('panel').hidden = true; });
$('pbody').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; const t = b.dataset.t;
  if (t === 'muted') muted = !muted; else if (t === 'vibrate') vibrate = !vibrate; else if (t === 'lowGfx') { lowGfx = !lowGfx; applyGfx(); }
  else { toast('Сложность у всех одинаковая. Как и игры.'); return; }
  saveSettings(); $('pbody').innerHTML = PANELS.set[1](); });
applyLight();
const hasSave = readSave();
if (hasSave) { const c = $('cont'); c.hidden = false; c.textContent = `Продолжить · день ${hasSave.S.day || 1}, ${money(hasSave.S.money || 0)}`; }

// ---------- Таблица лидеров (общая, Supabase) ----------
// таблица scores: одна строка на игрока (анонимный вход Supabase) — его лучший результат.
// Порядок: сначала дошедшие до «Делегировать себя» (быстрее — выше), потом остальные по заработку.
const NKEY = 'engineer3000.nick.v1';
const LB = { db: null, id: null, state: 'loading', rows: [], mine: null };
try { LB.nick = (localStorage.getItem(NKEY) || '').slice(0, 20); } catch (_) { LB.nick = ''; }
const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const better = (a, b) => { // a лучше b?
  if (!b) return true;
  if (a.done !== b.done) return !!a.done;
  return a.done ? a.t < b.t : a.total > b.total;
};
const rank = rows => rows.slice().sort((a, b) => better(a, b) ? -1 : better(b, a) ? 1 : 0);
const resultText = r => r.done ? `делегировал за ${mmss(r.t)}` : `${money(r.total)} · день ${r.day}`;
function lbPlace() { const i = LB.rows.findIndex(r => r.id === LB.id); return i < 0 ? 0 : i + 1; }

async function lbFetch() {
  const { data, error } = await LB.sb.from('scores').select('id,nick,done,t,total,day,sets').order('done', { ascending: false }).order('total', { ascending: false }).limit(300);
  if (error) throw error;
  LB.rows = rank((data || []).map(x => ({ id: x.id, nick: String(x.nick || 'Инженер').slice(0, 20), done: !!x.done, t: +x.t || 0, total: +x.total || 0, day: +x.day || 1, sets: +x.sets || 0 }))
    .filter(r => isFinite(r.total) && r.total >= 0));
  LB.mine = LB.rows.find(r => r.id === LB.id) || null;
  LB.state = 'ok'; lbRender();
}
(async () => {
  const tm = setTimeout(() => { if (LB.state === 'loading') { LB.state = 'off'; lbRender(); } }, 10000);
  try {
    if (!SB_URL || !SB_KEY) throw new Error('нет настроек Supabase');
    const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm');
    LB.sb = createClient(SB_URL, SB_KEY, { auth: { persistSession: true, storageKey: 'engineer3000.auth' } });
    let { data: { session } } = await LB.sb.auth.getSession();
    if (!session) { const r = await LB.sb.auth.signInAnonymously(); if (r.error) throw r.error; session = r.data.session; }
    LB.id = session.user.id;
    await lbFetch(); clearTimeout(tm); lbSubmit();
    setInterval(() => { if (!document.hidden && !$('lb').hidden) lbFetch().catch(() => {}); }, 20000);
  } catch (e) { clearTimeout(tm); console.warn('lb', e); LB.state = 'off'; lbRender(); }
})();

let lbBusy = false;
async function lbSubmit() {
  if (!LB.sb || !LB.id || !LB.nick || lbBusy || LB.state !== 'ok') return;
  if (!started && !ended) return;
  const cur = { nick: LB.nick, done: S.lv.delegate > 0, t: Math.round(S.t), total: Math.floor(S.total), day: S.day, sets: S.sets };
  if (cur.total <= 0) return;
  const old = LB.mine;
  const nickChanged = old && old.nick !== LB.nick;
  if (!better(cur, old) && !nickChanged) return;
  const rec = better(cur, old) ? cur : Object.assign({}, old, { nick: LB.nick });
  lbBusy = true;
  try {
    const { error } = await LB.sb.from('scores').upsert({ id: LB.id, nick: rec.nick, done: rec.done, t: rec.t, total: rec.total, day: rec.day, sets: rec.sets, updated_at: new Date().toISOString() });
    if (error) throw error;
    LB.mine = Object.assign({ id: LB.id }, rec); await lbFetch();
  } catch (e) { console.warn('lb', e); }
  lbBusy = false;
}
setInterval(() => { if (started && !paused) lbSubmit(); }, 15000);

function shareLink(text) { return 'https://t.me/share/url?url=' + encodeURIComponent(SHARE_LINK) + '&text=' + encodeURIComponent(text); }
function brag() {
  const p = lbPlace();
  if (LB.mine && p) return `Я на ${p}-м месте в «Инженер-конструктор 3000»: ${resultText(LB.mine)}. Обгони.`;
  return 'Инженер-конструктор 3000: тапай, собирай, повторяй. Попробуй дойти до вершины карьеры быстрее меня.';
}

function lbRender() {
  const box = document.getElementById('lbList'); if (!box) return;
  const info = $('lbInfo'), form = $('lbForm');
  renderTabs();
  if (LB.tab && LB.tab !== 'main') return miniRender();
  box.textContent = '';
  if (LB.state === 'loading') { info.textContent = 'Загружаем таблицу…'; form.hidden = true; return; }
  if (LB.state === 'off') { info.textContent = 'Таблица сейчас недоступна — проверьте интернет и откройте её ещё раз. Игра работает и без неё.'; form.hidden = true; return; }
  form.hidden = false; $('lbNick').value = $('lbNick').value || LB.nick;
  const p = lbPlace();
  info.textContent = !LB.nick ? 'Впишите имя — и ваш лучший результат попадёт в таблицу.'
    : p ? `Вы на ${p}-м месте из ${LB.rows.length}.` : 'Сыграйте смену — результат запишется сам.';
  if (!LB.rows.length) { const e = document.createElement('p'); e.className = 'lbe'; e.textContent = 'Пока пусто. Станьте первым инженером в списке.'; box.append(e); return; }
  const show = LB.rows.slice(0, 50); if (p > 50) show.push(LB.rows[p - 1]);
  for (const r of show) {
    const i = LB.rows.indexOf(r) + 1;
    const li = document.createElement('li'); if (r.id === LB.id) li.className = 'me';
    const n = document.createElement('b'); n.textContent = i;
    const nm = document.createElement('span'); nm.textContent = r.nick;
    const v = document.createElement('em'); v.textContent = resultText(r); if (r.done) v.className = 'done';
    li.append(n, nm, v); box.append(li);
  }
  $('lbShare').href = shareLink(brag());
  const ep = $('eplace'); if (ep) ep.textContent = p && ended ? `Вы на ${p}-м месте в таблице лидеров.` : '';
}
function openLB(tab) { LB.tab = tab && miniOpen() ? tab : 'main'; $('lb').hidden = false; lbRender(); if (LB.sb) lbFetch().then(lbSubmit).catch(() => {}); }
document.addEventListener('click', e => { if (e.target.closest('[data-lb]')) openLB(); if (e.target.closest('[data-mini]')) MINI.open(); });
$('lbBack').addEventListener('click', () => { $('lb').hidden = true; });
$('lbForm').addEventListener('submit', e => {
  e.preventDefault();
  const v = $('lbNick').value.replace(/\s+/g, ' ').trim().slice(0, 20);
  if (!v) { $('lbNick').focus(); return; }
  LB.nick = v; try { localStorage.setItem(NKEY, v); } catch (_) {}
  lbSubmit().then(lbRender); toast(`Записали: ${v}. Начальник впечатлён (нет).`);
});
$('lbCopy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(SHARE_LINK); toast('Ссылка скопирована. С красивой картинкой.'); }
  catch (_) { toast('Не получилось скопировать. Ссылка: ' + SHARE_LINK); }
});
lbRender();

// ---------- Корпоративный досуг (мини-игры, mini.js) ----------
const MKEY = 'engineer3000.mini.v1';
function miniOpen() { if (location.hash === '#debug') return true; try { return localStorage.getItem(MKEY) === '1'; } catch (_) { return false; } }
function unlockMini() { try { localStorage.setItem(MKEY, '1'); } catch (_) {} showMiniBtns(); }
function showMiniBtns() { const on = miniOpen(); document.querySelectorAll('[data-mini]').forEach(b => { b.hidden = !on; }); }
let wasPaused = false;
const MINI = setupMini({
  sfx: (k, v) => { try { sfx(k, v); } catch (_) {} },
  pauseMain() { wasPaused = paused; paused = true; renderer.setAnimationLoop(null); },
  resumeMain() { renderer.setAnimationLoop(loop); paused = wasPaused; },
  getLB: () => LB,
  setNick(v) { LB.nick = v; try { localStorage.setItem(NKEY, v); } catch (_) {} $('lbNick').value = v; },
  shareLink,
  openLB: id => openLB(id),
});
function renderTabs() {
  const t = $('lbTabs'); if (!miniOpen()) { t.hidden = true; LB.tab = 'main'; return; }
  t.hidden = false; t.textContent = '';
  for (const [id, name] of [['main', 'Карьера'], ...MINI_GAMES.map(m => [m.id, m.short])]) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = name; if ((LB.tab || 'main') === id) b.className = 'on';
    b.addEventListener('click', () => { LB.tab = id; lbRender(); }); t.append(b);
  }
}
let miniReq = 0;
async function miniRender() {
  const id = LB.tab, box = $('lbList'), info = $('lbInfo'); $('lbForm').hidden = true; box.textContent = '';
  if (LB.state !== 'ok') { info.textContent = LB.state === 'loading' ? 'Загружаем таблицу…' : 'Таблица сейчас недоступна.'; return; }
  info.textContent = 'Загружаем рекорды…'; const my = ++miniReq;
  const r = await MINI.fetchTop(id); if (my !== miniReq || LB.tab !== id) return;
  if (r.err) { info.textContent = 'Таблица рекордов мини-игр пока не настроена.'; return; }
  const p = r.rows.findIndex(x => x.id === LB.id) + 1;
  info.textContent = p ? `Вы на ${p}-м месте.` : 'Сыграйте — лучший результат попадёт сюда.';
  if (!r.rows.length) { const e = document.createElement('p'); e.className = 'lbe'; e.textContent = 'Пока пусто. Станьте первым.'; box.append(e); return; }
  r.rows.forEach((x, i) => {
    const li = document.createElement('li'); if (x.id === LB.id) li.className = 'me';
    const n = document.createElement('b'); n.textContent = i + 1;
    const nm = document.createElement('span'); nm.textContent = x.nick;
    const v = document.createElement('em'); v.textContent = MINI.UNITS[id](x.score);
    li.append(n, nm, v); box.append(li);
  });
}
showMiniBtns();
