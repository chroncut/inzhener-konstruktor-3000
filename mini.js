// «Корпоративный досуг»: пять мини-игр на 2D canvas поверх основной игры.
// Подключается из game.js: setupMini(ctx). Спрайты: assets/mini/*.png, без них — заглушки.
const Y = '#ffd21f', RD = '#e3000b', BL = '#1f5fd1', INK = '#16130c', PAPER = '#fff8dc';
const W = 420, H = 760;
const BEST_KEY = 'engineer3000.mini.best.v1';
const CAPS = { fly: 3000, match: 60000, run: 200000, tower: 3000, catch: 5000 };
const UNITS = { fly: n => `${n} стоп.`, match: n => `${n} очк.`, run: n => `${n} м`, tower: n => `${n} эт.`, catch: n => `${n} дет.` };
const BRAG = {
  fly: n => `Я пролетел ${n} стопок наборов в «Инженер-конструктор 3000». Обгони.`,
  match: n => `Я набрал ${n} очков синергии в «Инженер-конструктор 3000». Обгони.`,
  run: n => `Я пробежал ${n} м бесконечной планёрки в «Инженер-конструктор 3000». Обгони.`,
  tower: n => `Я построил башню из ${n} наборов в «Инженер-конструктор 3000». Обгони.`,
  catch: n => `Я поймал ${n} деталей до дедлайна в «Инженер-конструктор 3000». Обгони.`,
};
export const MINI_GAMES = [
  { id: 'fly', title: 'Летучий инженер', short: 'Летучий', desc: 'Тап — взмах пропеллером. Пролетайте между стопками наборов.' },
  { id: 'match', title: 'Три одинаковых', short: 'Три в ряд', desc: 'Меняйте детали местами, собирайте по три. 60 секунд синергии.' },
  { id: 'run', title: 'Бесконечная планёрка', short: 'Планёрка', desc: 'Тап слева или справа — сменить дорожку, свайп вверх — прыжок. Не попадитесь начальнику.' },
  { id: 'tower', title: 'Башня из наборов', short: 'Башня', desc: 'Тап ставит коробку. Всё, что свисает, отрезается.' },
  { id: 'catch', title: 'Поймай дедлайн', short: 'Дедлайн', desc: 'Водите пальцем, ловите детали. «Срочно!» и «Вчера!» не ловить.' },
];
const PAL = ['#e3000b', '#ffd21f', '#1f5fd1', '#00852b', '#ff7e14', '#f4f4f4'];

export function setupMini(ctx) {
  const $ = id => document.getElementById(id);
  const root = $('mini'), cv = $('mCv'), g = cv.getContext('2d');
  const SPR = {};
  let best = {}; try { best = JSON.parse(localStorage.getItem(BEST_KEY) || '{}') || {}; } catch (_) {}
  const saveBest = () => { try { localStorage.setItem(BEST_KEY, JSON.stringify(best)); } catch (_) {} };

  // ---------- спрайты ----------
  function trim(c) { // обрезать прозрачные поля
    const x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height).data;
    let a = c.width, b = c.height, e = 0, f = 0;
    for (let yy = 0; yy < c.height; yy++) for (let xx = 0; xx < c.width; xx++) if (d[(yy * c.width + xx) * 4 + 3] > 12) { if (xx < a) a = xx; if (xx > e) e = xx; if (yy < b) b = yy; if (yy > f) f = yy; }
    if (e <= a || f <= b) return c;
    const o = document.createElement('canvas'); o.width = e - a + 1; o.height = f - b + 1; o.getContext('2d').drawImage(c, -a, -b); return o;
  }
  function keyGreen(img) {
    const c = document.createElement('canvas'); const s = Math.min(1, 700 / Math.max(img.width, img.height));
    c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
    const x = c.getContext('2d'); x.drawImage(img, 0, 0, c.width, c.height);
    const im = x.getImageData(0, 0, c.width, c.height), d = im.data;
    for (let i = 0; i < d.length; i += 4) { const r = d[i], gg = d[i + 1], b = d[i + 2];
      if (gg > 120 && gg > r * 1.4 && gg > b * 1.4) d[i + 3] = 0;
      else if (gg > r && gg > b) d[i + 1] = Math.max(r, b); } // убрать зелёную кайму
    x.putImageData(im, 0, 0); return c;
  }
  // какие PNG реально лежат в assets/mini (чтобы не было 404 на отсутствующие)
  const HAVE = ['fly', 'run', 'catch', 'tower', 'cheer', 'fail', 'boss', 'coffee', 'papers'];
  const HAVE_BG = [];
  // фоны: отрендерены в Blender (assets/mini/bg), анимируются здесь
  const BGI = {}, RUNF = [];
  for (const n of ['office', 'city', 'sky', 'ware']) { const im = new Image(); im.onload = () => { BGI[n] = im; }; im.src = `assets/mini/bg/${n}.webp`; }
  for (let i = 0; i < 12; i++) { const im = new Image(); im.onload = () => { RUNF[i] = im; }; im.src = `assets/mini/bg/run${String(i).padStart(2, '0')}.webp`; }
  const runReady = () => RUNF.filter(Boolean).length === 12;
  for (const n of HAVE) {
    const im = new Image(); im.onload = () => { SPR[n] = trim(keyGreen(im)); SPR[n].real = true; }; im.src = `assets/mini/${n}.png`;
  }
  for (const n of HAVE_BG) { const im = new Image(); im.onload = () => { SPR[n] = im; }; im.src = `assets/mini/${n}.png`; }
  function setHero(map) { for (const k in map) if (!SPR[k] || !SPR[k].real) SPR[k] = trim(map[k]); }
  function spr(name, cx, bottom, h, flip) {
    const s = SPR[name]; if (!s) return false;
    const w = h * s.width / s.height; g.save(); g.translate(cx, bottom); if (flip) g.scale(-1, 1); g.drawImage(s, -w / 2, -h, w, h); g.restore(); return true;
  }
  // спрайт с «живой» деформацией: масштаб и поворот вокруг точки у ног
  function sprA(name, cx, bottom, h, o = {}) {
    const s = SPR[name]; if (!s) return false;
    const w = h * s.width / s.height, sx = o.sx || 1, sy = o.sy || 1;
    g.save(); g.translate(cx, bottom); if (o.rot) g.rotate(o.rot); g.scale(o.flip ? -sx : sx, sy);
    if (o.alpha != null) g.globalAlpha = o.alpha; g.drawImage(s, -w / 2, -h, w, h); g.restore(); return true;
  }
  function shadow(x, y, w, a = 0.28) { g.fillStyle = `rgba(0,0,0,${a})`; g.beginPath(); g.ellipse(x, y, w, w * 0.22, 0, 0, 7); g.fill(); }
  // частицы: пыль, искры, листы бумаги, полосы скорости
  const parts = [];
  function emit(type, x, y, n = 1, o = {}) {
    for (let i = 0; i < n; i++) {
      const a = o.ang != null ? o.ang + rnd(-(o.spread || 0.6), o.spread || 0.6) : rnd(0, 6.28), sp = rnd(o.smin ?? 40, o.smax ?? 160);
      parts.push({ type, x: x + rnd(-(o.jx || 0), o.jx || 0), y: y + rnd(-(o.jy || 0), o.jy || 0), vx: Math.cos(a) * sp + (o.vx || 0), vy: Math.sin(a) * sp + (o.vy || 0),
        life: o.life || rnd(0.4, 0.8), max: 0, r: o.r || rnd(3, 7), col: o.col || '#fff', rot: rnd(0, 6.28), vr: rnd(-8, 8), g: o.g ?? 0 });
      parts[parts.length - 1].max = parts[parts.length - 1].life;
    }
  }
  function partsStep(dt) {
    for (const p of parts) { p.life -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      if (p.type === 'dust') { p.vx *= 1 - 3 * dt; p.vy *= 1 - 3 * dt; } if (p.type === 'sheet') { p.vx += Math.sin(p.rot) * 60 * dt; } }
    for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life <= 0) parts.splice(i, 1);
  }
  function partsDraw() {
    for (const p of parts) { const k = p.life / p.max; g.save(); g.globalAlpha = Math.min(1, k * 1.5); g.translate(p.x, p.y);
      if (p.type === 'dust') { g.fillStyle = p.col; g.beginPath(); g.arc(0, 0, p.r * (1.8 - k), 0, 7); g.fill(); }
      else if (p.type === 'spark') { g.rotate(p.rot); g.fillStyle = p.col; const r = p.r * (0.4 + k); g.beginPath();
        for (let j = 0; j < 8; j++) { const rr = j % 2 ? r * 0.4 : r; g.lineTo(Math.cos(j * Math.PI / 4) * rr, Math.sin(j * Math.PI / 4) * rr); } g.fill(); }
      else if (p.type === 'sheet') { g.rotate(p.rot); g.scale(1, Math.cos(p.rot * 1.7)); g.fillStyle = '#fbfbf6'; g.fillRect(-p.r, -p.r * 1.3, p.r * 2, p.r * 2.6); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1; g.strokeRect(-p.r, -p.r * 1.3, p.r * 2, p.r * 2.6); }
      else if (p.type === 'ring') { g.strokeStyle = p.col; g.lineWidth = 5 * k; g.beginPath(); g.arc(0, 0, p.r * (1 - k * k), 0, 7); g.stroke(); }
      else if (p.type === 'streak') { g.strokeStyle = p.col; g.lineWidth = p.r; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-p.vx * 0.06, -p.vy * 0.06); g.stroke(); }
      g.restore(); }
  }
  function ring(x, y, col, max = 60) { parts.push({ type: 'ring', x, y, vx: 0, vy: 0, life: 0.4, max: 0.4, r: max, col, rot: 0, vr: 0, g: 0 }); }
  function bg(name) { const s = SPR[name]; if (!s) return false; const k = Math.max(W / s.width, H / s.height); g.drawImage(s, (W - s.width * k) / 2, (H - s.height * k) / 2, s.width * k, s.height * k); return true; }

  // ---------- живые фоны ----------
  let T = 0;
  const motes = Array.from({ length: 46 }, () => ({ x: Math.random() * 420, y: Math.random() * 760, r: 0.6 + Math.random() * 1.8, s: 4 + Math.random() * 12, p: Math.random() * 6.28 }));
  const stars = Array.from({ length: 90 }, () => ({ x: Math.random() * 420, y: Math.random() * 760, r: 0.5 + Math.random() * 1.3, p: Math.random() * 6.28 }));
  function dust(alpha = 0.35, y0 = 0, y1 = 760) {
    g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = '#fff3d6';
    for (const m of motes) { const x = ((m.x + Math.sin(T * 0.3 + m.p) * 22) % W + W) % W, y = ((m.y - T * m.s) % H + H) % H;
      if (y < y0 || y > y1) continue; g.globalAlpha = alpha * (0.45 + 0.55 * Math.sin(T * 1.3 + m.p)); g.beginPath(); g.arc(x, y, m.r, 0, 7); g.fill(); }
    g.restore();
  }
  function tileX(img, off, y, h) { const w = img.width * h / img.height; let x = -(((off % w) + w) % w); for (; x < W; x += w) g.drawImage(img, x, y, w, h); }
  function glow(x, y, r, col, a) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); }
  function office(scroll) { // офис с окнами: небо → город → стена, у каждого слоя своя скорость
    if (!BGI.office) return false;
    g.fillStyle = '#8fb8e8'; g.fillRect(0, 0, W, 540);
    if (BGI.sky) tileX(BGI.sky, scroll * 0.04 + T * 6, 30, 460);
    if (BGI.city) tileX(BGI.city, scroll * 0.18, 150, 380);
    tileX(BGI.office, scroll * 0.6, 0, H);
    const sx = ((-(scroll * 0.6) % 840) + 840) % 840; // солнечные пятна из окон
    for (let x = sx - 840; x < W + 840; x += 840) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.07 + 0.02 * Math.sin(T * 0.7);
      g.fillStyle = '#fff1c4'; g.beginPath(); g.moveTo(x + 180, 90); g.lineTo(x + 740, 90); g.lineTo(x + 840, 700); g.lineTo(x + 300, 700); g.fill(); g.restore(); }
    dust(0.45);
    return true;
  }
  const mixc = (a, b, k) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',')})`;

  // ---------- рисовалки ----------
  const font = (s, w = 900) => `${w} ${s}px Rubik, system-ui, sans-serif`;
  function rr(x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
  function text(t, x, y, s, color = INK, align = 'center', stroke) {
    g.font = font(s); g.textAlign = align; g.textBaseline = 'middle';
    if (stroke) { g.lineWidth = s / 5; g.strokeStyle = stroke; g.lineJoin = 'round'; g.strokeText(t, x, y); }
    g.fillStyle = color; g.fillText(t, x, y);
  }
  function box(x, y, w, h, color = '#c9a46a', label = 'НАБОР') {
    g.fillStyle = INK; rr(x, y + 4, w, h, 6); g.fill();
    g.fillStyle = color; rr(x, y, w, h, 6); g.fill(); g.lineWidth = 3; g.strokeStyle = INK; g.stroke();
    if (label && w > 40 && h > 22) { g.fillStyle = 'rgba(255,255,255,.85)'; rr(x + 6, y + h / 2 - 9, Math.min(w - 12, 70), 18, 4); g.fill(); text(label, x + 6 + Math.min(w - 12, 70) / 2, y + h / 2 + 1, 11); }
  }
  function brick(x, y, s, color) {
    g.fillStyle = INK; rr(x, y + 3, s, s, 8); g.fill();
    g.fillStyle = color; rr(x, y, s, s, 8); g.fill(); g.lineWidth = 3; g.strokeStyle = INK; g.stroke();
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(x + s / 2, y + s / 2, s * 0.22, 0, 7); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2; g.stroke();
  }
  function stub(kind, cx, bottom, h) { // запасные картинки, пока нет PNG
    if (spr(kind, cx, bottom, h)) return;
    const s = h / 100;
    g.save(); g.translate(cx, bottom); g.scale(s, s); g.lineWidth = 4 / s * s; g.strokeStyle = INK;
    if (kind === 'boss') {
      g.fillStyle = '#1d2a55'; rr(-26, -70, 52, 50, 10); g.fill(); g.stroke();
      g.fillStyle = RD; g.beginPath(); g.moveTo(-4, -68); g.lineTo(4, -68); g.lineTo(6, -35); g.lineTo(0, -28); g.lineTo(-6, -35); g.fill();
      g.fillStyle = '#1d2a55'; g.fillRect(-22, -22, 18, 22); g.fillRect(4, -22, 18, 22);
      g.fillStyle = '#e8b892'; g.beginPath(); g.arc(0, -84, 15, 0, 7); g.fill(); g.stroke();
      g.fillStyle = '#4a3a2a'; g.beginPath(); g.arc(0, -90, 13, Math.PI, 0); g.fill();
      g.fillStyle = '#e8b892'; rr(24, -98, 7, 26, 3); g.fill(); g.stroke();
    } else if (kind === 'coffee') {
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-18, -60); g.lineTo(18, -60); g.lineTo(13, 0); g.lineTo(-13, 0); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#8a5a34'; g.fillRect(-16, -42, 32, 18); g.fillStyle = '#ddd'; rr(-21, -68, 42, 9, 4); g.fill(); g.stroke();
    } else if (kind === 'papers') {
      for (let i = 0; i < 7; i++) { g.fillStyle = i % 3 ? '#fff' : '#f4f1ea'; g.save(); g.rotate((i % 2 ? 1 : -1) * 0.05); rr(-34 + (i % 3) * 3, -10 - i * 10, 68, 10, 2); g.fill(); g.stroke(); g.restore(); }
      g.fillStyle = Y; g.fillRect(12, -64, 14, 14);
    } else {
      g.fillStyle = '#7d7f86'; rr(-18, -100, 36, 44, 8); g.fill(); g.stroke();
      g.fillStyle = INK; g.fillRect(-16, -56, 14, 56); g.fillRect(2, -56, 14, 56);
      g.fillStyle = '#e8b892'; g.beginPath(); g.arc(0, -112, 13, 0, 7); g.fill(); g.stroke();
    }
    g.restore();
  }

  // ---------- ввод ----------
  let G = null, running = false, overT = -1, last = 0, raf = 0, shake = 0;
  const msgs = []; // всплывающие надписи
  function say(t, x = W / 2, y = 330, color = Y, s = 38, life = 1.4) { msgs.push({ t, x, y, color, s, life, max: life }); }
  function toLogical(e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; }
  let down = null;
  cv.addEventListener('pointerdown', e => { e.preventDefault(); if (!G || !running) return; const p = toLogical(e); down = { ...p, t: performance.now() }; G.down && G.down(p.x, p.y); });
  cv.addEventListener('pointermove', e => { if (!G || !running) return; const p = toLogical(e); G.move && G.move(p.x, p.y, !!down); });
  window.addEventListener('pointerup', e => { if (!G || !running || !down) return; const p = toLogical(e); const dx = p.x - down.x, dy = p.y - down.y, dt = performance.now() - down.t;
    if (Math.hypot(dx, dy) > 30 && dt < 500) G.swipe && G.swipe(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
    else G.tap && G.tap(down.x, down.y);
    G.up && G.up(p.x, p.y); down = null; });
  window.addEventListener('keydown', e => { if (root.hidden || !G || !running) return;
    const k = e.key; if ([' ', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'ArrowDown'].includes(k)) e.preventDefault();
    G.key && G.key(k); });
  window.addEventListener('keyup', e => { if (root.hidden || !G) return; G.keyup && G.keyup(e.key); });

  // ---------- игры ----------
  const rnd = (a, b) => a + Math.random() * (b - a);

  const FLY = {
    init() { this.y = 380; this.vy = 0; this.px = 120; this.st = []; this.sp = 0; this.score = 0; this.on = false; this.t = 0; this.seen = false; this.sc = 0; this.flapT = 0; this.dead = false; this.spin = 0; },
    flap() { if (!this.on) this.on = true; this.vy = -430; ctx.sfx('flap'); this.flapT = 0.22; emit('dust', this.px - 18, this.y + 22, 5, { ang: 2.4, spread: 0.6, smin: 60, smax: 140, r: 6, col: 'rgba(255,255,255,.8)', life: 0.5 }); },
    down() { this.flap(); }, key(k) { if (k === ' ' || k === 'ArrowUp') this.flap(); },
    crash() { this.dead = true; this.vy = -380; emit('spark', this.px, this.y, 14, { smin: 120, smax: 320, r: 9, col: Y, life: 0.6 }); emit('sheet', this.px, this.y, 8, { smin: 80, smax: 260, r: 6, g: 300, life: 1.4 }); ring(this.px, this.y, '#fff', 80); },
    after(dt) { if (!this.dead) return; this.vy += 1500 * dt; this.y = Math.min(690, this.y + this.vy * dt); this.spin += dt * 9; },
    update(dt) {
      this.t += dt; this.sc += (this.on ? 185 : 50) * dt; if (this.flapT > 0) this.flapT -= dt;
      if (this.on && Math.random() < dt * 22) emit('streak', this.px - 30 + rnd(-6, 6), this.y + rnd(-26, 20), 1, { ang: Math.PI, spread: 0.02, smin: 420, smax: 620, r: 2, col: 'rgba(255,255,255,.55)', life: 0.25 });
      if (!this.on) { this.y = 380 + Math.sin(this.t * 3) * 10; return; }
      this.vy += 1350 * dt; this.y += this.vy * dt;
      if ((this.sp -= dt) <= 0) { this.sp = 1.35; this.st.push({ x: W + 20, gy: rnd(230, 560), gap: Math.max(170, 215 - this.score * 0.6), pass: false, c: Math.floor(rnd(0, 5)) }); }
      for (const s of this.st) { s.x -= 185 * dt;
        if (!s.pass && s.x + 78 < this.px - 20) { s.pass = true; this.score++; ctx.sfx('coin'); if (this.score === 50) say('Вы видели всё', W / 2, 300, '#fff', 40, 3); } }
      this.st = this.st.filter(s => s.x > -100);
      const top = this.y - 30, bot = this.y + 26, l = this.px - 22, r = this.px + 22;
      if (bot > 700 || top < -40) { this.crash(); return over(this.score, 'Инженер врезался в план продаж'); }
      for (const s of this.st) if (r > s.x + 4 && l < s.x + 74 && (top < s.gy - s.gap / 2 || bot > s.gy + s.gap / 2)) { this.crash(); return over(this.score, 'Стопка наборов победила'); }
    },
    draw() {
      if (!office(this.sc)) { g.fillStyle = '#efe3c8'; g.fillRect(0, 0, W, H); g.fillStyle = BL; g.fillRect(0, 470, W, 290); g.fillStyle = Y; g.fillRect(0, 464, W, 8);
        g.fillStyle = '#fff'; rr(250, 90, 120, 150, 6); g.fill(); g.lineWidth = 3; g.strokeStyle = INK; g.stroke(); g.fillStyle = RD; g.fillRect(250, 90, 120, 30); text('ПЛАН', 310, 106, 18, '#fff');
        [20, 34, 52, 74].forEach((b, i) => { g.fillStyle = i === 3 ? RD : BL; g.fillRect(268 + i * 24, 225 - b, 16, b); });
        g.fillStyle = '#9fd0ff'; rr(40, 110, 140, 110, 6); g.fill(); g.stroke(); }
      for (const s of this.st) {
        const cols = ['#c9a46a', '#e3000b', '#1f5fd1', '#00852b', '#ff7e14'];
        for (let yy = s.gy - s.gap / 2 - 46; yy > -50; yy -= 46) box(s.x, yy, 78, 42, cols[(s.c + Math.round(yy / 46)) % 5 + 0 >= 0 ? (s.c + Math.abs(Math.round(yy / 46))) % 5 : 0]);
        for (let yy = s.gy + s.gap / 2 + 4; yy < 700; yy += 46) box(s.x, yy, 78, 42, cols[(s.c + Math.round(yy / 46)) % 5]);
      }
      if (!BGI.office) { g.fillStyle = '#7a6a58'; g.fillRect(0, 700, W, 60); g.fillStyle = INK; g.fillRect(0, 700, W, 4); }
      // инженер с пропеллером
      g.save(); g.translate(this.px, this.y + (this.on ? 0 : Math.sin(this.t * 3) * 4));
      g.rotate(this.dead ? this.spin : Math.max(-0.5, Math.min(0.9, this.vy / 900)) + Math.sin(this.t * 11) * 0.04);
      const fk = Math.max(0, this.flapT) / 0.22;
      if (!sprA('fly', 4, 34, 76, { sx: 1 - 0.12 * fk + 0.04 * Math.sin(this.t * 22), sy: 1 + 0.18 * fk })) { stub('fly', 0, 40, 86);
        const pw = 34 * Math.abs(Math.sin(this.t * 40)) + 6;
        g.fillStyle = RD; g.fillRect(-2, -58, 4, 12); g.fillStyle = Y; g.beginPath(); g.ellipse(0, -58, pw, 5, 0, 0, 7); g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke(); }
      g.restore();
      if (!this.on) text('Тапни, чтобы взлететь', W / 2, 560, 26, '#fff', 'center', INK);
      text(String(this.score), W / 2, 90, 64, '#fff', 'center', INK);
    },
  };

  const MATCH = {
    C: 7, R: 8, S: 56, ox: 14, oy: 168,
    init() { this.b = []; this.time = 60; this.score = 0; this.sel = null; this.combo = 0; this.busy = 0; this.drag = null;
      for (let r = 0; r < this.R; r++) { this.b[r] = []; for (let c = 0; c < this.C; c++) { let k; do k = Math.floor(rnd(0, 6)); while ((c > 1 && this.b[r][c - 1].k === k && this.b[r][c - 2].k === k) || (r > 1 && this.b[r - 1][c].k === k && this.b[r - 2][c].k === k)); this.b[r][c] = { k, oy: 0, pop: 0 }; } } },
    cell(x, y) { const c = Math.floor((x - this.ox) / this.S), r = Math.floor((y - this.oy) / this.S); return c >= 0 && c < this.C && r >= 0 && r < this.R ? { r, c } : null; },
    down(x, y) { if (this.busy > 0) return; const p = this.cell(x, y); if (!p) return; this.drag = p;
      if (this.sel && Math.abs(this.sel.r - p.r) + Math.abs(this.sel.c - p.c) === 1) { this.trySwap(this.sel, p); this.sel = null; this.drag = null; return; }
      this.sel = p; },
    move(x, y, pressed) { if (!pressed || !this.drag || this.busy > 0) return; const sx = this.ox + this.drag.c * this.S + this.S / 2, sy = this.oy + this.drag.r * this.S + this.S / 2;
      const dx = x - sx, dy = y - sy; if (Math.hypot(dx, dy) < 30) return;
      const to = Math.abs(dx) > Math.abs(dy) ? { r: this.drag.r, c: this.drag.c + Math.sign(dx) } : { r: this.drag.r + Math.sign(dy), c: this.drag.c };
      if (to.r >= 0 && to.r < this.R && to.c >= 0 && to.c < this.C) this.trySwap(this.drag, to); this.drag = null; this.sel = null; },
    up() { this.drag = null; },
    swap(a, b) { const t = this.b[a.r][a.c]; this.b[a.r][a.c] = this.b[b.r][b.c]; this.b[b.r][b.c] = t; },
    trySwap(a, b) { this.swap(a, b); if (!this.find().length) { this.swap(a, b); this.shakeT = 0.25; ctx.sfx('nope'); return; } this.combo = 0; this.resolve(); },
    find() { const m = new Set(), B = this.b;
      for (let r = 0; r < this.R; r++) for (let c = 0; c < this.C - 2; c++) { const k = B[r][c].k; if (k >= 0 && B[r][c + 1].k === k && B[r][c + 2].k === k) { m.add(r * 9 + c); m.add(r * 9 + c + 1); m.add(r * 9 + c + 2); } }
      for (let c = 0; c < this.C; c++) for (let r = 0; r < this.R - 2; r++) { const k = B[r][c].k; if (k >= 0 && B[r + 1][c].k === k && B[r + 2][c].k === k) { m.add(r * 9 + c); m.add((r + 1) * 9 + c); m.add((r + 2) * 9 + c); } }
      return [...m]; },
    resolve() {
      const m = this.find(); if (!m.length) { this.combo = 0; if (!this.hasMove()) this.shuffle(); return; }
      this.combo++; const add = m.length * 10 * this.combo; this.score += add; ctx.sfx(this.combo > 1 ? 'perfect' : 'match');
      const words = ['Синергия!', 'Оптимизация!', 'KPI!', 'Масштабирование!', 'Дисрапт!'];
      if (this.combo >= 2 || m.length >= 5) say(words[Math.min(words.length - 1, this.combo - 1 + (m.length >= 5 ? 1 : 0))], W / 2, 140, Y, 36);
      for (const i of m) this.b[Math.floor(i / 9)][i % 9].k = -1;
      for (let c = 0; c < this.C; c++) { let w = this.R - 1;
        for (let r = this.R - 1; r >= 0; r--) if (this.b[r][c].k >= 0) { const t = this.b[r][c]; if (w !== r) { t.oy += (w - r) * this.S; this.b[w][c] = t; } w--; }
        for (let r = w; r >= 0; r--) this.b[r][c] = { k: Math.floor(rnd(0, 6)), oy: (w + 1) * this.S + 30, pop: 0 }; }
      this.busy = 1;
    },
    hasMove() { for (let r = 0; r < this.R; r++) for (let c = 0; c < this.C; c++) for (const [dr, dc] of [[0, 1], [1, 0]]) { const b = { r: r + dr, c: c + dc }; if (b.r >= this.R || b.c >= this.C) continue; this.swap({ r, c }, b); const ok = this.find().length > 0; this.swap({ r, c }, b); if (ok) return true; } return false; },
    shuffle() { const ks = this.b.flat().map(t => t.k).sort(() => Math.random() - 0.5); let i = 0; for (const row of this.b) for (const t of row) t.k = ks[i++]; say('Реорганизация!', W / 2, 140, '#fff', 34); if (this.find().length) this.resolve(); },
    update(dt) {
      this.time -= dt; if (this.shakeT > 0) this.shakeT -= dt;
      let moving = false; for (const row of this.b) for (const t of row) if (t.oy > 0) { t.oy = Math.max(0, t.oy - 1100 * dt); moving = true; }
      if (this.busy > 0 && !moving) { this.busy = 0; this.resolve(); }
      if (this.time <= 0 && this.busy <= 0) return over(this.score, 'Рабочий день закончился');
    },
    draw() {
      if (office(T * 10 + 600)) { g.fillStyle = 'rgba(20,18,12,.35)'; g.fillRect(0, 0, W, H); } else { g.fillStyle = '#efe3c8'; g.fillRect(0, 0, W, H); }
      text(String(this.score), W / 2, 70, 50, '#fff', 'center', INK);
      g.fillStyle = INK; rr(40, 112, W - 80, 16, 8); g.fill(); g.fillStyle = this.time < 10 ? RD : BL; rr(42, 114, (W - 84) * Math.max(0, this.time / 60), 12, 6); g.fill();
      g.fillStyle = INK; rr(this.ox - 6, this.oy - 6, this.C * this.S + 12, this.R * this.S + 12, 14); g.fill();
      g.fillStyle = '#2b2b2b'; rr(this.ox - 2, this.oy - 2, this.C * this.S + 4, this.R * this.S + 4, 12); g.fill();
      const jx = this.shakeT > 0 ? Math.sin(this.shakeT * 80) * 5 : 0;
      g.save(); g.beginPath(); g.rect(this.ox, this.oy, this.C * this.S, this.R * this.S); g.clip();
      for (let r = 0; r < this.R; r++) for (let c = 0; c < this.C; c++) { const t = this.b[r][c]; if (t.k < 0) continue;
        const x = this.ox + c * this.S + 3 + jx, y = this.oy + r * this.S + 3 - t.oy;
        brick(x, y, this.S - 6, PAL[t.k]);
        if (this.sel && this.sel.r === r && this.sel.c === c) { g.lineWidth = 4; g.strokeStyle = '#fff'; rr(x - 2, y - 2, this.S - 2, this.S - 2, 10); g.stroke(); } }
      g.restore();
      text('Тяните деталь к соседней', W / 2, this.oy + this.R * this.S + 40, 18, INK, 'center');
    },
  };

  const RUN = {
    init() { this.lane = 0; this.lx = 0; this.jt = 0; this.v = 11; this.d = 0; this.o = []; this.sp = 1; this.t = 0; this.bonus = 0; this.ph = 0; this.step = 0; this.landT = 0; this.fallT = 0; this.why = ''; this.hintT = 5; },
    left() { if (this.lane > -1) ctx.sfx('swap', 0.6); this.lane = Math.max(-1, this.lane - 1); }, right() { if (this.lane < 1) ctx.sfx('swap', 0.6); this.lane = Math.min(1, this.lane + 1); },
    jump() { if (this.jt <= 0) { this.jt = 0.7; ctx.sfx('jump'); emit('dust', this.sx(this.lx, 0), 742, 6, { ang: -Math.PI / 2, spread: 1.4, smin: 40, smax: 120, r: 7, col: 'rgba(200,200,205,.7)' }); } },
    swipe(d) { if (d === 'left') this.left(); else if (d === 'right') this.right(); else if (d === 'up') this.jump(); },
    tap(x) { this.hintT = 0; if (x < W / 2) this.left(); else this.right(); },
    key(k) { if (k === 'ArrowLeft') this.left(); else if (k === 'ArrowRight') this.right(); else if (k === ' ' || k === 'ArrowUp') this.jump(); },
    f(z) { return 1 / (1 + z * 0.2); }, sy(z) { return 430 + 315 * this.f(z); }, sx(l, z) { return W / 2 + l * 150 * this.f(z); },
    update(dt) {
      this.t += dt; this.v = Math.min(30, 11 + this.t * 0.22); this.d += this.v * dt; this.lx += (this.lane - this.lx) * Math.min(1, dt * 14);
      if (this.jt > 0) { this.jt -= dt; if (this.jt <= 0) { this.landT = 0.2; ctx.sfx('land'); emit('dust', this.sx(this.lx, 0), 744, 10, { ang: -Math.PI / 2, spread: 1.6, smin: 60, smax: 170, r: 7, col: 'rgba(200,200,205,.75)' }); } }
      if (this.landT > 0) this.landT -= dt;
      this.ph += dt * (7 + this.v * 0.28); const stp = Math.floor(this.ph / Math.PI);
      if (stp !== this.step) { this.step = stp; if (this.jt <= 0) ctx.sfx('step'); if (this.jt <= 0) emit('dust', this.sx(this.lx, 0) + (stp % 2 ? 14 : -14), 744, 2, { ang: -Math.PI / 2, spread: 1.2, smin: 20, smax: 60, r: 5, col: 'rgba(210,210,215,.6)', life: 0.45 }); }
      for (const o of this.o) if (o.type === 'papers' && o.z < 8 && o.z > 0 && Math.random() < dt * 4) { const f = this.f(o.z); emit('sheet', this.sx(o.lane, o.z), this.sy(o.z) - 100 * f, 1, { ang: -Math.PI / 2, spread: 1, smin: 60, smax: 160, r: 6 * f + 2, g: 220, life: 1.1 }); }
      if ((this.sp -= dt) <= 0) { this.sp = Math.max(0.45, 1.05 - this.t * 0.012);
        const free = Math.floor(rnd(-1, 2)); const ls = [-1, 0, 1].filter(l => l !== free); const l = ls[Math.floor(rnd(0, 2))];
        const r = Math.random(); this.o.push({ type: r < 0.45 ? 'boss' : r < 0.85 ? 'papers' : 'coffee', lane: r >= 0.85 ? free : l, z: 40, id: Math.random() * 6 });
        if (Math.random() < 0.3 && this.t > 8) { const l2 = ls.find(x => x !== l); this.o.push({ type: 'papers', lane: l2, z: 40 }); } }
      const jh = this.jt > 0 ? Math.sin((0.7 - this.jt) / 0.7 * Math.PI) : 0;
      for (const o of this.o) { o.z -= this.v * dt;
        if (!o.hit && o.z < 0.7 && o.z > -0.6 && o.lane === Math.round(this.lx)) {
          if (o.type === 'boss') { ring(this.sx(this.lx, 0), 600, RD, 90); emit('spark', this.sx(this.lx, 0), 600, 12, { smin: 100, smax: 280, r: 9, col: RD }); return over(Math.floor(this.d), 'Вас позвали на созвон. «На минутку»'); }
          if (o.type === 'papers' && jh < 0.35) { ctx.sfx('paper'); emit('sheet', this.sx(this.lx, 0), 640, 26, { ang: -Math.PI / 2, spread: 1.3, smin: 120, smax: 420, r: 9, g: 380, life: 1.8 }); return over(Math.floor(this.d), 'Утонули в бумагах'); }
          if (o.type === 'coffee') { o.hit = true; this.d += 40; say('Кофе! +40 м', W / 2, 300, Y, 32); ctx.sfx('coin'); emit('spark', this.sx(this.lx, 0), 640, 14, { smin: 90, smax: 260, r: 9, col: Y }); ring(this.sx(this.lx, 0), 640, Y, 80); } } }
      this.o = this.o.filter(o => o.z > -2 && !o.hit);
    },
    draw() {
      const rr2 = runReady();
      if (rr2) g.drawImage(RUNF[Math.floor(((this.d % 6) / 6) * 12) % 12], 0, 0, W, H);
      else {
        g.fillStyle = '#dcd6cc'; g.fillRect(0, 0, W, H);
        g.fillStyle = '#eae5dc'; g.beginPath(); g.moveTo(0, 0); g.lineTo(W / 2 - 60, 410); g.lineTo(W / 2 + 60, 410); g.lineTo(W, 0); g.fill();
        g.fillStyle = '#8a8f98'; g.beginPath(); g.moveTo(0, H); g.lineTo(W / 2 - 60, 430); g.lineTo(W / 2 + 60, 430); g.lineTo(W, H); g.fill();
        g.fillStyle = '#c8c2b6'; g.beginPath(); g.moveTo(0, 0); g.lineTo(W / 2 - 60, 410); g.lineTo(W / 2 - 60, 430); g.lineTo(0, H); g.fill();
        g.beginPath(); g.moveTo(W, 0); g.lineTo(W / 2 + 60, 410); g.lineTo(W / 2 + 60, 430); g.lineTo(W, H); g.fill();
        g.fillStyle = '#2a3150'; g.fillRect(W / 2 - 60, 410, 120, 20);
      }
      // движущиеся полосы и лампы
      const off = (this.d % 4);
      if (!rr2) for (let z = 40 - off; z > -1; z -= 4) { const y = this.sy(z), f = this.f(z);
        g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(W / 2 - 230 * f, y, 460 * f, 3 * f + 1);
        g.fillStyle = 'rgba(255,255,240,.85)'; g.fillRect(W / 2 - 40 * f, 410 - 380 * f, 80 * f, 8 * f); }
      if (!rr2) for (const l of [-0.5, 0.5]) { g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(this.sx(l, 40), this.sy(40)); g.lineTo(this.sx(l, 0), this.sy(0)); g.stroke(); }
      const list = this.o.slice().sort((a, b) => b.z - a.z);
      for (const o of list) { if (o.z < -0.6) continue; const f = this.f(o.z), x = this.sx(o.lane, o.z), y = this.sy(o.z);
        const ph = T * 7 + o.lane * 2 + (o.id || 0);
        if (o.type === 'boss') {
          shadow(x, y, 46 * f, 0.25);
          if (!sprA('boss', x, y - Math.abs(Math.sin(ph)) * 7 * f, 230 * f, { rot: Math.sin(ph) * 0.05, sy: 1 + Math.abs(Math.cos(ph)) * 0.02 })) stub('boss', x, y, 230 * f);
          if (o.z < 14) { const k = Math.min(1, (14 - o.z) / 1.5), pop = k < 1 ? k * (1.25 - 0.25 * k) : 1 + Math.sin(T * 6) * 0.04;
            g.save(); g.translate(x, y - 263 * f); g.scale(pop, pop); g.fillStyle = '#fff'; rr(-70 * f, -17 * f, 140 * f, 34 * f, 10 * f); g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
            g.beginPath(); g.moveTo(-8 * f, 17 * f); g.lineTo(0, 28 * f); g.lineTo(8 * f, 17 * f); g.fill(); text('на минутку', 0, 0, 17 * f); g.restore(); } }
        else if (o.type === 'papers') { shadow(x, y, 40 * f, 0.22); if (!sprA('papers', x, y, 110 * f, { rot: Math.sin(T * 13 + o.lane) * 0.02, sx: 1 + Math.sin(T * 9) * 0.01 })) stub('papers', x, y, 110 * f); }
        else { glow(x, y - 60 * f, 70 * f, 'rgba(255,215,80,1)', 0.45 + 0.15 * Math.sin(T * 6)); shadow(x, y, 26 * f, 0.2);
          if (!sprA('coffee', x, y - (24 + Math.sin(T * 4) * 10) * f, 80 * f, { rot: Math.sin(T * 3) * 0.15 })) stub('coffee', x, y - 20 * f, 80 * f); } }
      if (rr2) { dust(0.3, 420, 760); glow(W / 2, 425, 90, 'rgba(255,250,235,1)', 0.25 + 0.05 * Math.sin(T * 9)); }
      const jh = this.jt > 0 ? Math.sin((0.7 - this.jt) / 0.7 * Math.PI) : 0;
      g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(this.sx(this.lx, 0), 748, 44 * (1 - jh * 0.4), 10, 0, 0, 7); g.fill();
      { const px = this.sx(this.lx, 0), air = this.jt > 0, lk = Math.max(0, this.landT) / 0.2, tk = air && this.jt > 0.58 ? 1 : 0;
        const bob = air ? 0 : Math.abs(Math.sin(this.ph)) * 9, lean = (this.lane - this.lx) * 0.35;
        const o = { flip: !air && this.step % 2 === 1, rot: lean + (air ? 0 : Math.sin(this.ph) * 0.04), sx: 1 + 0.1 * lk - 0.06 * tk, sy: 1 - 0.14 * lk + 0.1 * tk + (air ? 0 : Math.abs(Math.cos(this.ph)) * 0.03) };
        if (!sprA('run', px, 745 - jh * 130 - bob, 220, o)) stub('run', px, 745 - jh * 130, 190); }
      text(`${Math.floor(this.d)} м`, W / 2, 70, 50, '#fff', 'center', INK);
      if (this.hintT > 0) { this.hintT -= 1 / 60; const a = Math.min(1, this.hintT); g.save(); g.globalAlpha = a * 0.9;
        g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, 430, W / 2 - 2, 330); g.fillRect(W / 2 + 2, 430, W / 2 - 2, 330);
        text('◀', W / 4, 560, 56, '#fff', 'center', INK); text('▶', W * 3 / 4, 560, 56, '#fff', 'center', INK);
        text('тап слева', W / 4, 620, 18, '#fff', 'center', INK); text('тап справа', W * 3 / 4, 620, 18, '#fff', 'center', INK);
        text('свайп вверх — прыжок', W / 2, 380, 22, Y, 'center', INK); g.restore(); }
    },
  };

  const TOWER = {
    BH: 38,
    init() { this.st = [{ x: 100, w: 220 }]; this.cur = { x: -40, w: 220, dir: 1 }; this.sp = 190; this.cam = 0; this.fall = []; this.score = 0; this.lost = false; this.hop = 0; this.hopMax = 0.35; this.sad = 0; },
    place() {
      if (this.lost) return; const top = this.st[this.st.length - 1], c = this.cur;
      let x = c.x, w = c.w; const d = x - top.x; this.perfect = false; ctx.sfx('box');
      if (Math.abs(d) < 5) { x = top.x; say('Идеально!', W / 2, 260, Y, 40); ctx.sfx('perfect'); this.hop = this.hopMax = 0.5; this.perfect = true; }
      else { const l = Math.max(x, top.x), r = Math.min(x + w, top.x + top.w);
        if (r - l <= 0) { this.lost = true; this.sad = 1; this.fall.push({ x, w, y: this.st.length, vy: 0, rot: 0 }); setTimeout(() => over(this.score, 'Башня кончилась раньше карьеры'), 700); return; }
        this.fall.push({ x: d > 0 ? r : x, w: d > 0 ? x + w - r : l - x, y: this.st.length, vy: 0, rot: 0 }); x = l; w = r - l; }
      this.st.push({ x, w, t0: T }); this.score++; if (!this.perfect) { this.hop = this.hopMax = 0.3; }
      { const yy = this.yOf(this.st.length - 1) + this.BH; emit('dust', x + 4, yy, 5, { ang: Math.PI, spread: 0.7, smin: 40, smax: 120, r: 7, col: 'rgba(230,220,200,.8)' }); emit('dust', x + w - 4, yy, 5, { ang: 0, spread: 0.7, smin: 40, smax: 120, r: 7, col: 'rgba(230,220,200,.8)' });
        if (this.perfect) { emit('spark', x + w / 2, yy - 20, 16, { smin: 120, smax: 300, r: 9, col: Y }); ring(x + w / 2, yy - 20, Y, 120); } shake = Math.max(shake, 0.12); }
      if (this.score % 10 === 0) say('Начальник склада: «Ниже, чем у конкурентов»', W / 2, 200, '#fff', 20, 2.4);
      this.sp = Math.min(420, 190 + this.score * 7);
      const dir = this.score % 2 ? -1 : 1; this.cur = { x: dir > 0 ? -w : W, w, dir };
    },
    down() { this.place(); }, key(k) { if (k === ' ' || k === 'ArrowDown' || k === 'ArrowUp') this.place(); },
    after(dt) { if (this.hop > 0) this.hop -= dt; for (const f of this.fall) { f.vy += 1400 * dt; f.y -= f.vy * dt / this.BH; f.rot += dt * 2; } },
    yOf(i) { return 690 - (i + 1) * this.BH + this.cam; },
    update(dt) {
      if (!this.lost) { const c = this.cur; c.x += c.dir * this.sp * dt; if (c.x > W - c.w * 0.2) c.dir = -1; if (c.x < -c.w * 0.8) c.dir = 1; }
      if (this.hop > 0) this.hop -= dt;
      const want = Math.max(0, (this.st.length - 9) * this.BH); this.cam += (want - this.cam) * Math.min(1, dt * 5);
      for (const f of this.fall) { f.vy += 1400 * dt; f.y -= f.vy * dt / this.BH; f.rot += dt * 2; }
      this.fall = this.fall.filter(f => this.yOf(f.y) < H + 100);
    },
    draw() {
      if (BGI.ware) {
        const floorY = 690 + this.cam * 0.5, top = floorY - 1830, sp = Math.min(1, Math.max(0, (this.cam - 700) / 2200));
        const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, mixc([118, 168, 232], [4, 6, 26], sp)); gr.addColorStop(1, mixc([190, 214, 242], [22, 28, 74], sp));
        g.fillStyle = gr; g.fillRect(0, 0, W, H);
        if (sp > 0.05) { g.fillStyle = '#fff'; for (const st of stars) { g.globalAlpha = sp * (0.5 + 0.5 * Math.sin(T * 2 + st.p)); g.beginPath(); g.arc(st.x, st.y, st.r, 0, 7); g.fill(); } g.globalAlpha = 1; }
        if (BGI.sky && top + 1100 > 0) { g.globalAlpha = 1 - sp; tileX(BGI.sky, T * 5, top + 200, 900); g.globalAlpha = 1; }
        if (top + 1900 > 0) g.drawImage(BGI.ware, 0, top, W, 1900);
        for (const x of [69, 351]) glow(x, top + 905, 150, 'rgba(255,214,150,1)', 0.35 + 0.08 * Math.sin(T * 7 + x));
        if (top + 1830 > 0) dust(0.35, Math.max(0, top + 900), top + 1830);
        g.fillStyle = '#3d3a36'; g.fillRect(0, 690 + this.cam, W, 200); g.fillStyle = Y; g.fillRect(0, 690 + this.cam, W, 6);
      } else { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#3a4258'); gr.addColorStop(1, '#a89a84'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
        g.fillStyle = 'rgba(255,255,255,.06)'; for (let i = 0; i < 8; i++) g.fillRect(i * 60 - 10, 0, 6, H);
        g.fillStyle = '#5b4e3f'; g.fillRect(0, 690 + this.cam, W, 200); }
      { const hk = Math.max(0, this.hop) / this.hopMax, jump = Math.sin(hk * Math.PI) * (this.hopMax > 0.4 ? 40 : 16);
        shadow(50, 690 + this.cam, 28 * (1 - jump / 80));
        if (!sprA('tower', 50, 690 + this.cam - jump, 150, { sy: 1 + Math.sin(T * 2.6) * 0.012 + (hk > 0.85 ? -0.08 : 0), sx: 1 - Math.sin(T * 2.6) * 0.006, rot: this.sad ? Math.sin(T * 1.5) * 0.06 - 0.06 : Math.sin(T * 1.3) * 0.015 })) stub('tower', 50, 690 + this.cam, 150); }
      const cols = ['#c9a46a', '#d9b37a'];
      this.st.forEach((s, i) => { if (i === 0) { g.fillStyle = '#8a8f98'; g.fillRect(s.x, this.yOf(0), s.w, this.BH); return; } const lk = s.t0 != null ? Math.max(0, 1 - (T - s.t0) / 0.25) : 0, sq = Math.sin(lk * Math.PI) * 0.22;
        box(s.x - s.w * sq / 2, this.yOf(i) + (this.BH - 2) * sq, s.w * (1 + sq), (this.BH - 2) * (1 - sq), cols[i % 2], 'НАБОР'); });
      if (!this.lost) box(this.cur.x, this.yOf(this.st.length), this.cur.w, this.BH - 2, '#ffd21f', 'НАБОР');
      for (const f of this.fall) { g.save(); g.translate(f.x + f.w / 2, this.yOf(f.y) + this.BH / 2); g.rotate(f.rot * (f.x > W / 2 ? 1 : -1)); box(-f.w / 2, -this.BH / 2, f.w, this.BH - 2, '#c9a46a', ''); g.restore(); }
      text(String(this.score), W / 2, 80, 64, '#fff', 'center', INK);
      if (this.score === 0) text('Тап — поставить коробку', W / 2, 160, 22, '#fff', 'center', INK);
    },
  };

  const CATCH = {
    init() { this.x = W / 2; this.tx = W / 2; this.it = []; this.sp = 0.6; this.t = 0; this.miss = 0; this.score = 0; this.keys = {}; this.vx = 0; this.gotT = 0; this.hurtT = 0; },
    down(x) { this.tx = x; }, move(x) { this.tx = x; },
    key(k) { this.keys[k] = true; }, keyup(k) { this.keys[k] = false; },
    update(dt) {
      this.t += dt;
      if (this.keys.ArrowLeft) this.tx = this.x - 400 * dt * 3; if (this.keys.ArrowRight) this.tx = this.x + 400 * dt * 3;
      this.tx = Math.max(50, Math.min(W - 50, this.tx)); const ox = this.x; this.x += (this.tx - this.x) * Math.min(1, dt * 16); this.vx += ((this.x - ox) / Math.max(dt, 1e-3) - this.vx) * Math.min(1, dt * 10);
      if (this.gotT > 0) this.gotT -= dt; if (this.hurtT > 0) this.hurtT -= dt;
      if ((this.sp -= dt) <= 0) { this.sp = Math.max(0.32, 0.85 - this.t * 0.01);
        const dl = Math.random() < Math.min(0.35, 0.12 + this.t * 0.004);
        this.it.push({ x: rnd(40, W - 40), y: -30, vy: rnd(190, 260) + this.t * 4, dl, label: Math.random() < 0.5 ? 'Срочно!' : 'Вчера!', c: PAL[Math.floor(rnd(0, 5))], r: rnd(-0.4, 0.4) }); }
      for (const o of this.it) { o.y += o.vy * dt; o.r += dt;
        if (!o.done && o.y > 552 && o.y < 612 && Math.abs(o.x - this.x) < 50) { o.done = true;
          if (o.dl) { this.miss++; say(`${o.label} Это был ваш дедлайн`, W / 2, 300, RD, 24); ctx.sfx('deadline'); shake = 0.4; this.hurtT = 0.5; emit('spark', this.x, 575, 14, { smin: 100, smax: 300, r: 9, col: RD }); ring(this.x, 575, RD, 90); }
          else { this.score++; ctx.sfx('catch'); this.gotT = 0.18; emit('spark', this.x, 572, 8, { ang: -Math.PI / 2, spread: 1, smin: 80, smax: 220, r: 7, col: o.c }); if (this.score % 10 === 0) { say(`${this.score}!`, this.x, 480, Y, 40); ring(this.x, 575, Y, 100); } } }
        if (!o.done && o.y > 735 && !o.dl) { emit('dust', o.x, 740, 6, { ang: -Math.PI / 2, spread: 1.3, smin: 40, smax: 140, r: 6, col: 'rgba(220,210,190,.8)' }); }
        if (!o.done && o.y > H + 20) { o.done = true; if (!o.dl) { this.miss++; say('Промах', o.x, 690, '#fff', 24, 0.8); shake = 0.25; } } }
      this.it = this.it.filter(o => !o.done);
      if (this.miss >= 3) return over(this.score, 'Вы уволены. Но приходите завтра');
    },
    draw() {
      if (!office(T * 14 + 300)) { g.fillStyle = '#efe3c8'; g.fillRect(0, 0, W, H); g.fillStyle = BL; g.fillRect(0, 520, W, 240); g.fillStyle = Y; g.fillRect(0, 514, W, 8); }
      const run = Math.min(1, Math.abs(this.vx) / 300), gk = Math.max(0, this.gotT) / 0.18, hk = Math.max(0, this.hurtT) / 0.5;
      shadow(this.x, 750, 40);
      if (!sprA('catch', this.x + (hk ? Math.sin(T * 60) * 5 * hk : 0), 748 - Math.abs(Math.sin(T * 16)) * 5 * run, 240,
        { rot: Math.max(-0.22, Math.min(0.22, this.vx * 0.0006)) + Math.sin(T * 2) * 0.01, sx: 1 + 0.08 * gk, sy: 1 - 0.1 * gk + Math.sin(T * 2.4) * 0.01 })) { if (!spr('tower', this.x, 750, 210)) stub('catch', this.x, 748, 200); box(this.x - 56, 628, 112, 50, '#c9a46a', 'НАБОР'); }
      for (const o of this.it) { g.save(); g.translate(o.x, o.y); g.rotate(o.dl ? Math.sin(T * 6 + o.x) * 0.25 : o.r * 1.4);
        if (o.dl) g.scale(1 + Math.sin(T * 14) * 0.05, 1 + Math.sin(T * 14) * 0.05);
        if (o.dl) { g.fillStyle = INK; rr(-46, -16, 92, 36, 8); g.fill(); g.fillStyle = RD; rr(-46, -20, 92, 36, 8); g.fill(); g.lineWidth = 3; g.strokeStyle = INK; g.stroke(); text(o.label, 0, -2, 18, '#fff'); }
        else brick(-20, -20, 40, o.c); g.restore(); }
      text(String(this.score), W / 2, 70, 54, '#fff', 'center', INK);
      for (let i = 0; i < 3; i++) { g.fillStyle = i < 3 - this.miss ? RD : 'rgba(0,0,0,.25)'; rr(W - 40 - i * 34, 112, 26, 26, 6); g.fill(); g.lineWidth = 3; g.strokeStyle = INK; g.stroke(); }
      text('жизни', W - 74, 150, 13, INK);
    },
  };
  const IMPL = { fly: FLY, match: MATCH, run: RUN, tower: TOWER, catch: CATCH };
  if (location.hash === '#debug') window.__mini = IMPL;

  // ---------- цикл ----------
  let cur = null, finalScore = 0, finalWhy = '', overTimer = 0, overId = null;
  function fit() {
    const wrap = $('mWrap'), r = wrap.getBoundingClientRect(); const k = Math.min(r.width / W, r.height / H);
    const dpr = Math.min(devicePixelRatio || 1, 2);
    cv.style.width = W * k + 'px'; cv.style.height = H * k + 'px'; cv.width = Math.round(W * k * dpr); cv.height = Math.round(H * k * dpr);
    g.setTransform(k * dpr, 0, 0, k * dpr, 0, 0);
  }
  new ResizeObserver(() => { if (!root.hidden) fit(); }).observe($('mWrap'));
  function frame(ts) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts; T += dt;
    if (!G) return;
    if (running) G.update(dt); else if (G.after) G.after(dt);
    partsStep(dt);
    g.save(); if (shake > 0) { shake -= dt; g.translate((Math.random() - 0.5) * 10 * shake, (Math.random() - 0.5) * 10 * shake); }
    G.draw(); partsDraw(); g.restore();
    for (const m of msgs) { m.life -= dt; const a = Math.min(1, m.life / m.max * 2); g.globalAlpha = Math.max(0, a); text(m.t, m.x, m.y - (1 - m.life / m.max) * 40, m.s, m.color, 'center', INK); g.globalAlpha = 1; }
    for (let i = msgs.length - 1; i >= 0; i--) if (msgs[i].life <= 0) msgs.splice(i, 1);
  }
  function start(id) {
    clearTimeout(overTimer); cur = id; G = IMPL[id]; G.init(); running = true; msgs.length = 0; shake = 0; parts.length = 0;
    $('mHub').hidden = true; $('mOver').hidden = true; $('mWrap').hidden = false; $('mTitle').textContent = MINI_GAMES.find(x => x.id === id).title;
    fit();
  }
  function over(score, why) {
    if (!running) return; running = false; finalScore = Math.min(CAPS[cur], Math.floor(score)); finalWhy = why; ctx.sfx('hit'); shake = 0.5;
    overId = cur; overTimer = setTimeout(showOver, 650);
  }
  function showOver() {
    if (overId !== cur || !G) return;
    const id = cur, sc = finalScore, prev = best[id] || 0, rec = sc > prev;
    if (rec) { best[id] = sc; saveBest(); }
    ctx.sfx(rec && sc > 0 ? 'record' : 'lose');
    $('moWhy').textContent = finalWhy;
    $('moScore').textContent = UNITS[id](sc);
    $('moBest').textContent = rec && sc > 0 ? 'Новый личный рекорд!' : `Личный рекорд: ${UNITS[id](best[id] || 0)}`;
    $('moPlace').textContent = '';
    const LB = ctx.getLB(); $('moForm').hidden = !!LB.nick; $('moNick').value = '';
    $('moShare').href = ctx.shareLink(BRAG[id](sc));
    const pic = $('moPic'); const s = SPR[rec ? 'cheer' : 'fail']; pic.textContent = '';
    if (s) { const c = document.createElement('canvas'); c.width = s.width; c.height = s.height; c.getContext('2d').drawImage(s, 0, 0); c.className = rec ? 'cheer' : 'fail'; pic.append(c); }
    $('mOver').hidden = false;
    submit(id, best[id] || sc).then(r => { if (!r) { $('moPlace').textContent = LB.nick ? '' : 'Впишите имя — и рекорд попадёт в таблицу.'; return; }
      if (r.err) { $('moPlace').textContent = 'Таблица сейчас недоступна. Рекорд сохранён на телефоне.'; return; }
      $('moPlace').textContent = `Место в таблице: ${r.place}`; });
  }
  async function submit(id, score) {
    const LB = ctx.getLB(); if (!LB.sb || !LB.id || !LB.nick || !(score > 0)) return null;
    try {
      score = Math.min(CAPS[id], score);
      const { data, error } = await LB.sb.from('mini_scores').select('score,nick').eq('id', LB.id).eq('game', id).maybeSingle();
      if (error) throw error;
      let mine = data ? data.score : -1;
      if (score > mine || (data && data.nick !== LB.nick)) {
        const v = Math.max(score, mine);
        const r = await LB.sb.from('mini_scores').upsert({ id: LB.id, game: id, nick: LB.nick, score: v, updated_at: new Date().toISOString() }, { onConflict: 'id,game' });
        if (r.error) throw r.error; mine = v;
      }
      const { count, error: e2 } = await LB.sb.from('mini_scores').select('id', { count: 'exact', head: true }).eq('game', id).gt('score', mine);
      if (e2) throw e2;
      return { place: (count || 0) + 1, best: mine };
    } catch (e) { console.warn('mini lb', e); return { err: true }; }
  }
  async function fetchTop(id) {
    const LB = ctx.getLB(); if (!LB.sb) return { err: true };
    const { data, error } = await LB.sb.from('mini_scores').select('id,nick,score').eq('game', id).order('score', { ascending: false }).limit(50);
    if (error) return { err: true };
    return { rows: (data || []).map(x => ({ id: x.id, nick: String(x.nick || 'Инженер').slice(0, 20), score: Math.max(0, +x.score || 0) })) };
  }

  function hub() {
    clearTimeout(overTimer); G = null; running = false; $('mOver').hidden = true; $('mWrap').hidden = true; $('mHub').hidden = false; $('mTitle').textContent = 'Корпоративный досуг';
    const list = $('mList'); list.textContent = '';
    for (const m of MINI_GAMES) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'mcard';
      const t = document.createElement('b'); t.textContent = m.title;
      const d = document.createElement('span'); d.textContent = m.desc;
      const r = document.createElement('em'); r.textContent = best[m.id] ? `Рекорд: ${UNITS[m.id](best[m.id])}` : 'Ещё не играли';
      b.append(t, d, r); b.addEventListener('click', () => start(m.id)); list.append(b);
    }
  }
  function open() { root.hidden = false; ctx.pauseMain(); hub(); last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); }
  function close() { root.hidden = true; running = false; G = null; cancelAnimationFrame(raf); ctx.resumeMain(); }
  $('mClose').addEventListener('click', () => { if (!$('mHub').hidden) close(); else hub(); });
  $('moAgain').addEventListener('click', () => start(cur));
  $('moHub').addEventListener('click', hub);
  $('moLb').addEventListener('click', () => ctx.openLB(cur));
  $('moForm').addEventListener('submit', e => { e.preventDefault(); const v = $('moNick').value.replace(/\s+/g, ' ').trim().slice(0, 20); if (!v) return;
    ctx.setNick(v); $('moForm').hidden = true; $('moPlace').textContent = 'Записываем…';
    submit(cur, best[cur] || finalScore).then(r => { $('moPlace').textContent = !r || r.err ? 'Таблица сейчас недоступна. Рекорд сохранён на телефоне.' : `Место в таблице: ${r.place}`; }); });

  return { open, close, setHero, fetchTop, UNITS, isOpen: () => !root.hidden };
}
