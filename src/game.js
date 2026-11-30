// Game state machine, loop, spawning, collisions, HUD and screens.
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

const G = {
  state: 'MENU',      // MENU | PLAYING | PAUSED | LEVEL_CLEAR | GAME_OVER | VICTORY
  t: 0,               // global time
  stateT: 0,          // time in current state
  level: 0, score: 0, best: 0,
  player: null, enemies: [], bullets: [], particles: [],
  spawned: 0, spawnT: 0, introT: 0, shake: 0, bonus: 0,
  decals: null, menuActors: [],
};

try { G.best = +localStorage.getItem('pixelBlasterBest') || 0; } catch (e) { /* ignore */ }

function setState(s) { G.state = s; G.stateT = 0; }

// ---------- helpers ----------
function text(g, str, x, y, size, color, align = 'center', shadow = '#000') {
  g.font = `bold ${size}px "Courier New", monospace`;
  g.textAlign = align; g.textBaseline = 'top';
  if (shadow) { g.fillStyle = shadow; g.fillText(str, x + Math.max(1, size / 12 | 0), y + Math.max(1, size / 12 | 0)); }
  g.fillStyle = color; g.fillText(str, x, y);
}

function pickType(mix) {
  const total = Object.values(mix).reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (const k in mix) { r -= mix[k]; if (r <= 0) return k; }
  return Object.keys(mix)[0];
}

function spawnPoint(angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const hw = W / 2 + 14, hh = H / 2 + 14;
  const t = Math.min(hw / (Math.abs(c) || 1e-6), hh / (Math.abs(s) || 1e-6));
  return [W / 2 + c * t, H / 2 + s * t];
}

function addDecal(x, y, color) {
  const g = G.decals.getContext('2d');
  g.globalAlpha = 0.55;
  for (let i = 0; i < 5; i++) R(g, color, Math.round(x + (Math.random() - 0.5) * 12), Math.round(y + 4 + (Math.random() - 0.5) * 8), 2 + (Math.random() * 3 | 0), 1 + (Math.random() * 2 | 0));
  g.globalAlpha = 1;
}

function burst(x, y, color, n, speed, size = 2, life = 0.5) {
  for (let i = 0; i < n; i++) G.particles.push(new Particle(x, y, color, speed, life, size));
}

// ---------- flow ----------
function startGame() {
  Sfx.init(); Sfx.start();
  G.score = 0; G.level = 0;
  G.player = new Player(W / 2, H / 2 + 10);
  G.decals = mk(W, H, () => {});
  startLevel();
}

function startLevel() {
  const L = LEVELS[G.level];
  G.enemies = []; G.bullets = []; G.particles = [];
  G.spawned = 0; G.spawnT = 2; G.introT = 2;
  G.player.invuln = 1;
  setState('PLAYING');
}

function endRun(win) {
  if (G.score > G.best) {
    G.best = G.score;
    try { localStorage.setItem('pixelBlasterBest', String(G.best)); } catch (e) { /* ignore */ }
  }
  setState(win ? 'VICTORY' : 'GAME_OVER');
}

function spawnEnemies(L) {
  const pack = Math.random() < 0.15 && L.count - G.spawned >= 3;
  const n = pack ? 3 : 1;
  const base = Math.random() * Math.PI * 2;
  const type = pickType(L.mix);
  for (let i = 0; i < n; i++) {
    const [x, y] = spawnPoint(base + (i - (n - 1) / 2) * 0.12);
    G.enemies.push(new Enemy(pack ? type : pickType(L.mix), x, y, L.speed));
    G.spawned++;
  }
  G.spawnT = L.rate * (0.6 + Math.random() * 0.8) * (pack ? 1.8 : 1);
}

function hurtPlayer(e) {
  const p = G.player;
  p.hp -= e.def.dmg; p.invuln = 1.1; G.shake = 7;
  const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
  p.x += dx / d * 10; p.y += dy / d * 10;
  burst(p.x, p.y, '#ff3b4e', 8, 90, 2, 0.5);
  Sfx.hurt();
}

function killEnemy(e) {
  e.dead = true;
  G.score += e.def.score;
  burst(e.x, e.y, e.def.blood, 12, 110, 2, 0.6);
  burst(e.x, e.y, '#ffffff', 3, 60, 1, 0.25);
  addDecal(e.x, e.y, e.def.blood);
  Sfx.die();
}

// ---------- update ----------
function updateWorld(dt, canControl) {
  const p = G.player, L = LEVELS[G.level];
  p.update(dt, G, canControl);

  if (G.introT > 0) G.introT -= dt;
  else if (G.spawned < L.count) {
    G.spawnT -= dt;
    if (G.spawnT <= 0) spawnEnemies(L);
  }

  for (const b of G.bullets) {
    b.update(dt);
    if (b.dead) continue;
    for (const e of G.enemies) {
      if (e.dead) continue;
      const dx = e.x - b.x, dy = e.y - b.y, rr = e.r + 2;
      if (dx * dx + dy * dy < rr * rr) {
        b.dead = true; e.hp--; e.flash = 0.09;
        const d = Math.hypot(b.vx, b.vy);
        e.kx += b.vx / d * 70; e.ky += b.vy / d * 70;
        burst(b.x, b.y, e.def.blood, 3, 60, 1, 0.3);
        if (e.hp <= 0) killEnemy(e); else Sfx.hit();
        break;
      }
    }
  }

  for (const e of G.enemies) e.update(dt, p);
  // soft separation so enemies don't stack
  for (let i = 0; i < G.enemies.length; i++) for (let j = i + 1; j < G.enemies.length; j++) {
    const a = G.enemies[i], b = G.enemies[j];
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), m = a.r + b.r - 2;
    if (d < m && d > 0.001) { const push = (m - d) / 2 / d; a.x -= dx * push; a.y -= dy * push; b.x += dx * push; b.y += dy * push; }
  }
  if (p.invuln <= 0) {
    for (const e of G.enemies) {
      if (e.dead) continue;
      const dx = e.x - p.x, dy = e.y - p.y, rr = e.r + p.r - 1;
      if (dx * dx + dy * dy < rr * rr) { hurtPlayer(e); break; }
    }
  }

  G.bullets = G.bullets.filter((b) => !b.dead);
  G.enemies = G.enemies.filter((e) => !e.dead);
  for (const pt of G.particles) pt.update(dt);
  G.particles = G.particles.filter((pt) => pt.life > 0);
  G.shake *= Math.max(0, 1 - dt * 9);
}

function update(dt) {
  G.t += dt; G.stateT += dt;

  switch (G.state) {
    case 'MENU':
      if (Input.confirm()) startGame();
      break;

    case 'PLAYING': {
      if (Input.pressed.KeyP || Input.pressed.Escape) { setState('PAUSED'); break; }
      updateWorld(dt, true);
      const L = LEVELS[G.level];
      if (G.player.hp <= 0) {
        burst(G.player.x, G.player.y, '#f2c595', 18, 130, 2, 0.8);
        Sfx.gameOver(); G.shake = 10;
        endRun(false);
      } else if (G.spawned >= L.count && G.enemies.length === 0) {
        G.bonus = 100 * (G.level + 1) + G.player.hp * 50;
        G.score += G.bonus;
        Sfx.levelUp();
        if (G.level >= LEVELS.length - 1) endRun(true); else setState('LEVEL_CLEAR');
      }
      break;
    }

    case 'PAUSED':
      if (Input.pressed.KeyP || Input.pressed.Escape || Input.clicked) { setState('PLAYING'); }
      if (Input.pressed.KeyM) { setState('MENU'); }
      break;

    case 'LEVEL_CLEAR':
      for (const pt of G.particles) pt.update(dt);
      G.particles = G.particles.filter((pt) => pt.life > 0);
      G.player.moving = false; G.player.updateAim();
      if (G.stateT > 0.6 && Input.confirm()) {
        G.level++;
        G.player.hp = Math.min(G.player.maxHp, G.player.hp + 1);
        startLevel();
      }
      break;

    case 'GAME_OVER':
      for (const pt of G.particles) pt.update(dt);
      G.particles = G.particles.filter((pt) => pt.life > 0);
      G.shake *= Math.max(0, 1 - dt * 9);
      if (G.stateT > 0.8) {
        if (Input.pressed.Escape) setState('MENU');
        else if (Input.confirm()) startGame();
      }
      break;

    case 'VICTORY':
      if (G.stateT > 1 && Input.confirm()) setState('MENU');
      break;
  }
}

// ---------- render ----------
function drawWorld(g) {
  g.save();
  if (G.shake > 0.3) g.translate(Math.round((Math.random() - 0.5) * G.shake), Math.round((Math.random() - 0.5) * G.shake));
  g.drawImage(Sprites.floor, 0, 0);
  if (G.decals) g.drawImage(G.decals, 0, 0);

  const actors = [...G.enemies];
  if (G.player && !(G.state === 'GAME_OVER')) actors.push(G.player);
  actors.sort((a, b) => a.y - b.y);
  for (const a of actors) a.draw(g);
  for (const b of G.bullets) b.draw(g);
  for (const pt of G.particles) pt.draw(g);
  g.restore();
}

function drawHud(g) {
  R(g, '#12101c', 0, 0, W, HUD_H);
  R(g, '#2a2440', 0, HUD_H - 1, W, 1);
  const p = G.player, L = LEVELS[G.level];
  for (let i = 0; i < p.maxHp; i++) g.drawImage(i < p.hp ? Sprites.heart : Sprites.heartEmpty, 6 + i * 10, 5);
  text(g, 'SCORE ' + String(G.score).padStart(6, '0'), W / 2, 4, 9, '#ffe98a', 'center');
  const left = L.count - G.spawned + G.enemies.length;
  text(g, `LVL ${G.level + 1}/${LEVELS.length}   FOES ${left}`, W - 6, 4, 9, '#c9c3ea', 'right');
}

function drawCrosshair(g) {
  const m = Input.mouse, x = Math.round(m.x), y = Math.round(m.y);
  g.fillStyle = '#000';
  [[-5, 0, 4, 1], [2, 0, 4, 1], [0, -5, 1, 4], [0, 2, 1, 4]].forEach(([dx, dy, w, h]) => g.fillRect(x + dx - 1 + (w > 1 ? 0 : 0), y + dy - 1, w + 2, h + 2));
  g.fillStyle = '#ff5a5a';
  [[-5, 0, 4, 1], [2, 0, 4, 1], [0, -5, 1, 4], [0, 2, 1, 4]].forEach(([dx, dy, w, h]) => g.fillRect(x + dx, y + dy, w, h));
  g.fillStyle = '#fff'; g.fillRect(x, y, 1, 1);
}

function dim(g, a) { g.fillStyle = `rgba(8,6,16,${a})`; g.fillRect(0, 0, W, H); }

// Menu background: little demo of the characters.
function initMenuActors() {
  const player = new Player(W / 2, 168);
  const actors = [player];
  const types = ['grunt', 'runner', 'brute', 'grunt', 'runner'];
  types.forEach((t, i) => {
    const e = new Enemy(t, -20 - i * 70, 130 + (i % 3) * 38, 1);
    e.demoSpeed = 22 + (t === 'runner' ? 28 : t === 'brute' ? -6 : 0);
    actors.push(e);
  });
  G.menuActors = actors;
}

function drawMenu(g) {
  g.drawImage(Sprites.floor, 0, 0);
  const [player, ...foes] = G.menuActors;
  for (const e of foes) {
    e.x += e.demoSpeed / 60; if (e.x > W + 30) e.x = -30;
    e.walkT += 0.1; e.flip = false;
  }
  player.moving = true; player.walkT = G.t; player.flip = false;
  player.x = W / 2 - 50; player.y = 190;
  player.aim = Math.sin(G.t * 1.3) * 0.5 - 0.2;
  player.px = player.x + 3; player.py = player.y + 1;
  player.muzzle = (Math.floor(G.t * 6) % 3 === 0) ? 0.05 : 0;
  const all = [player, ...foes].sort((a, b) => a.y - b.y);
  all.forEach((a) => a.draw(g));
  // flying demo bullets
  for (let i = 0; i < 3; i++) {
    const tt = (G.t * 2 + i / 3) % 1;
    R(g, '#ffd24a', Math.round(player.px + 14 + tt * 280), Math.round(player.py - 2 + Math.sin(player.aim) * tt * 120), 3, 2);
  }
  dim(g, 0.35);

  const bob = Math.sin(G.t * 3) * 2;
  text(g, 'PIXEL', W / 2, 26 + bob, 36, '#ffd24a', 'center', '#a02c2c');
  text(g, 'BLASTER', W / 2, 60 + bob, 36, '#ff6a4a', 'center', '#5a1a3a');
  text(g, 'SURVIVE THE HORDE', W / 2, 106, 10, '#c9c3ea');
  if (Math.floor(G.t * 2) % 2 === 0) text(g, 'CLICK OR PRESS ENTER TO START', W / 2, 224, 11, '#ffffff');
  text(g, 'ARROWS / WASD: MOVE   MOUSE: AIM   CLICK: SHOOT', W / 2, 244, 8, '#9a94c0');
  if (G.best > 0) text(g, 'BEST ' + String(G.best).padStart(6, '0'), W / 2, 124, 9, '#ffe98a');
}

function render() {
  const g = ctx;
  g.imageSmoothingEnabled = false;
  if (G.state === 'MENU') {
    if (!G.menuActors.length) initMenuActors();
    drawMenu(g);
  } else {
    drawWorld(g);
    drawHud(g);
    const L = LEVELS[G.level];

    if (G.state === 'PLAYING' && G.introT > 0) {
      const a = Math.min(1, G.introT);
      g.globalAlpha = a;
      text(g, `LEVEL ${G.level + 1}`, W / 2, 90, 28, '#ffd24a', 'center', '#5a1a3a');
      text(g, L.name, W / 2, 124, 12, '#ffffff');
      g.globalAlpha = 1;
    }
    if (G.state === 'PAUSED') {
      dim(g, 0.6);
      text(g, 'PAUSED', W / 2, 100, 24, '#ffffff');
      text(g, 'P / ESC / CLICK: RESUME     M: MENU', W / 2, 136, 9, '#c9c3ea');
    }
    if (G.state === 'LEVEL_CLEAR') {
      dim(g, 0.5);
      text(g, 'LEVEL CLEAR!', W / 2, 78, 26, '#7dff7d', 'center', '#143a14');
      text(g, `BONUS +${G.bonus}`, W / 2, 112, 11, '#ffe98a');
      text(g, `SCORE ${G.score}`, W / 2, 128, 11, '#ffffff');
      text(g, '+1 HEALTH', W / 2, 146, 9, '#ff6a7a');
      if (Math.floor(G.t * 2) % 2 === 0) text(g, 'CLICK TO CONTINUE', W / 2, 190, 10, '#ffffff');
    }
    if (G.state === 'GAME_OVER') {
      dim(g, Math.min(0.65, G.stateT * 0.8));
      if (G.stateT > 0.4) {
        text(g, 'GAME OVER', W / 2, 74, 28, '#ff4a5a', 'center', '#3a0a14');
        text(g, `SCORE ${G.score}`, W / 2, 112, 12, '#ffffff');
        text(g, `BEST  ${G.best}`, W / 2, 130, 10, '#ffe98a');
        text(g, `REACHED LEVEL ${G.level + 1}`, W / 2, 148, 9, '#c9c3ea');
        if (G.stateT > 0.8 && Math.floor(G.t * 2) % 2 === 0) text(g, 'CLICK: RETRY     ESC: MENU', W / 2, 190, 10, '#ffffff');
      }
    }
    if (G.state === 'VICTORY') {
      dim(g, 0.6);
      text(g, 'YOU SURVIVED!', W / 2, 70, 26, '#ffd24a', 'center', '#5a1a3a');
      text(g, `FINAL SCORE ${G.score}`, W / 2, 112, 12, '#ffffff');
      text(g, `BEST ${G.best}`, W / 2, 130, 10, '#ffe98a');
      text(g, 'ALL 5 LEVELS CLEARED', W / 2, 148, 9, '#7dff7d');
      if (G.stateT > 1 && Math.floor(G.t * 2) % 2 === 0) text(g, 'CLICK TO RETURN TO MENU', W / 2, 190, 10, '#ffffff');
    }
  }
  g.drawImage(Sprites.scanlines, 0, 0);
  drawCrosshair(g);
}

// ---------- boot ----------
function resize() {
  const s = Math.min(window.innerWidth / W, window.innerHeight / H);
  const scale = s >= 1 ? Math.floor(s) : s;
  canvas.style.width = Math.round(W * scale) + 'px';
  canvas.style.height = Math.round(H * scale) + 'px';
}
window.addEventListener('resize', resize);
window.addEventListener('blur', () => { if (G.state === 'PLAYING') setState('PAUSED'); });
// Browsers require a user gesture before audio can start.
window.addEventListener('pointerdown', () => Sfx.init());
window.addEventListener('keydown', () => Sfx.init());

Sprites.build();
Input.init(canvas);
resize();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  Input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
