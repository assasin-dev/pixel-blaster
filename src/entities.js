const ENEMY_TYPES = {
  grunt:  { hp: 2, speed: 30, r: 6, score: 10, dmg: 1, blood: '#6fae48' },
  runner: { hp: 1, speed: 64, r: 5, score: 15, dmg: 1, blood: '#d8503a' },
  brute:  { hp: 7, speed: 20, r: 9, score: 50, dmg: 2, blood: '#9a62cc' },
};

class Player {
  constructor(x, y) {
    this.x = x; this.y = y; this.r = 5;
    this.hp = 5; this.maxHp = 5;
    this.speed = 95; this.fireDelay = 0.16; this.cd = 0;
    this.walkT = 0; this.moving = false;
    this.invuln = 0; this.recoil = 0; this.muzzle = 0;
    this.aim = 0; this.flip = false; this.px = x; this.py = y;
  }

  updateAim() {
    const m = Input.mouse;
    this.flip = m.x < this.x;
    this.px = this.x + (this.flip ? -3 : 3);
    this.py = this.y + 1;
    this.aim = Math.atan2(m.y - this.py, m.x - this.px);
  }

  update(dt, game, canControl = true) {
    const k = Input.keys;
    let dx = 0, dy = 0;
    if (canControl) {
      if (k.ArrowLeft || k.KeyA) dx--;
      if (k.ArrowRight || k.KeyD) dx++;
      if (k.ArrowUp || k.KeyW) dy--;
      if (k.ArrowDown || k.KeyS) dy++;
    }
    this.moving = !!(dx || dy);
    if (this.moving) {
      const l = Math.hypot(dx, dy);
      this.x += (dx / l) * this.speed * dt;
      this.y += (dy / l) * this.speed * dt;
      this.walkT += dt;
    }
    this.x = Math.max(ARENA.minX + 6, Math.min(ARENA.maxX - 6, this.x));
    this.y = Math.max(ARENA.minY + 8, Math.min(ARENA.maxY - 8, this.y));
    this.updateAim();

    this.cd -= dt; this.invuln -= dt; this.muzzle -= dt;
    this.recoil = Math.max(0, this.recoil - dt * 30);
    if (canControl && Input.mouse.down && this.cd <= 0) this.shoot(game);
  }

  shoot(game) {
    const a = this.aim + (Math.random() - 0.5) * 0.05;
    game.bullets.push(new Bullet(this.px + Math.cos(this.aim) * 11, this.py + Math.sin(this.aim) * 11, a));
    this.cd = this.fireDelay; this.recoil = 3; this.muzzle = 0.05;
    Sfx.shoot();
  }

  draw(g) {
    const f = this.moving ? 1 + (Math.floor(this.walkT * 9) % 2) : 0;
    const blink = this.invuln > 0 && Math.floor(this.invuln * 20) % 2 === 0;
    const set = Sprites.player;
    g.fillStyle = 'rgba(0,0,0,0.3)';
    g.fillRect(Math.round(this.x - 6), Math.round(this.y + 8), 12, 3);
    drawSprite(g, blink ? set.flash[f] : set.frames[f], this.x, this.y, this.flip);
    this.drawGun(g);
  }

  drawGun(g) {
    g.save();
    g.translate(Math.round(this.px), Math.round(this.py));
    g.rotate(this.aim);
    if (Math.cos(this.aim) < 0) g.scale(1, -1);
    g.translate(-this.recoil, 0);
    g.drawImage(Sprites.gun, -3, -3);
    if (this.muzzle > 0) {
      R(g, '#fff7a0', 9, -2, 4, 4);
      R(g, '#ffb02e', 12, -1, 4, 2);
      R(g, '#ffffff', 10, -1, 2, 2);
    }
    g.restore();
  }
}

class Bullet {
  constructor(x, y, a) {
    this.x = x; this.y = y;
    this.vx = Math.cos(a) * 330; this.vy = Math.sin(a) * 330;
    this.life = 1.2; this.dead = false;
  }
  update(dt) {
    this.x += this.vx * dt; this.y += this.vy * dt;
    this.life -= dt;
    if (this.life <= 0 || this.x < -10 || this.x > W + 10 || this.y < -10 || this.y > H + 10) this.dead = true;
  }
  draw(g) {
    R(g, 'rgba(255,200,80,0.45)', Math.round(this.x - this.vx * 0.03) - 1, Math.round(this.y - this.vy * 0.03) - 1, 2, 2);
    R(g, '#ffd24a', Math.round(this.x) - 1, Math.round(this.y) - 1, 3, 3);
    R(g, '#ffffff', Math.round(this.x), Math.round(this.y), 1, 1);
  }
}

class Enemy {
  constructor(type, x, y, speedMult) {
    this.type = type; this.def = ENEMY_TYPES[type];
    this.x = x; this.y = y; this.r = this.def.r;
    this.hp = this.def.hp;
    this.speed = this.def.speed * speedMult * (0.9 + Math.random() * 0.25);
    this.walkT = Math.random() * 10;
    this.flash = 0; this.kx = 0; this.ky = 0; this.dead = false; this.flip = false;
  }
  update(dt, player) {
    const dx = player.x - this.x, dy = player.y - this.y, d = Math.hypot(dx, dy) || 1;
    this.x += (dx / d) * this.speed * dt + this.kx * dt;
    this.y += (dy / d) * this.speed * dt + this.ky * dt;
    this.kx *= Math.max(0, 1 - dt * 10); this.ky *= Math.max(0, 1 - dt * 10);
    this.walkT += dt * (3 + this.speed / 9);
    this.flash -= dt;
    this.flip = dx < 0;
  }
  draw(g) {
    const f = 1 + (Math.floor(this.walkT) % 2);
    const set = Sprites.enemy[this.type];
    const spr = this.flash > 0 ? set.flash[f] : set.frames[f];
    g.fillStyle = 'rgba(0,0,0,0.3)';
    const sw = Math.round(spr.width * 0.8);
    g.fillRect(Math.round(this.x - sw / 2), Math.round(this.y + spr.height / 2 - 3), sw, 3);
    drawSprite(g, spr, this.x, this.y, this.flip);
  }
}

class Particle {
  constructor(x, y, color, speed = 70, life = 0.5, size = 2) {
    const a = Math.random() * Math.PI * 2, s = speed * (0.3 + Math.random() * 0.7);
    this.x = x; this.y = y; this.vx = Math.cos(a) * s; this.vy = Math.sin(a) * s;
    this.life = this.max = life * (0.6 + Math.random() * 0.6);
    this.color = color; this.size = size;
  }
  update(dt) {
    this.x += this.vx * dt; this.y += this.vy * dt;
    const f = Math.max(0, 1 - dt * 5); this.vx *= f; this.vy *= f;
    this.life -= dt;
  }
  draw(g) {
    g.globalAlpha = Math.max(0, Math.min(1, this.life / this.max * 1.5));
    R(g, this.color, Math.round(this.x), Math.round(this.y), this.size, this.size);
    g.globalAlpha = 1;
  }
}
