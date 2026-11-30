// Procedural pixel art. Everything is drawn into tiny offscreen canvases at load time.
const W = 480, H = 270;
const HUD_H = 16;                    // top bar height
const ARENA = { minX: 8, maxX: W - 8, minY: HUD_H + 8, maxY: H - 8 };

function mk(w, h, fn) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  fn(g);
  return c;
}
function R(g, col, x, y, w, h) { g.fillStyle = col; g.fillRect(x, y, w, h); }

// Recolor every opaque pixel of a sprite.
function tint(src, color) {
  return mk(src.width, src.height, (g) => {
    g.drawImage(src, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    R(g, color, 0, 0, src.width, src.height);
  });
}

// Add a 1px dark outline around a sprite (grows it by 2px each way).
function outline(src, color = '#10101a') {
  const sil = tint(src, color);
  return mk(src.width + 2, src.height + 2, (g) => {
    g.drawImage(sil, 0, 1); g.drawImage(sil, 2, 1);
    g.drawImage(sil, 1, 0); g.drawImage(sil, 1, 2);
    g.drawImage(src, 1, 1);
  });
}

// Build sprite from rows of chars and a palette ('.' = transparent).
function fromRows(rows, pal) {
  return mk(rows[0].length, rows.length, (g) => {
    rows.forEach((row, y) => [...row].forEach((ch, x) => { if (pal[ch]) R(g, pal[ch], x, y, 1, 1); }));
  });
}

// One frame of a humanoid. f: 0 idle, 1 walk A, 2 walk B.
function humanoid(o, f) {
  return mk(o.w, o.h, (g) => {
    const w = o.w, legH = o.h - o.hh - o.th, hx = (w - o.hw) >> 1, ty = o.hh;
    const lw = Math.floor((w - 4) / 2);
    const lh = [legH - (f === 1 ? 1 : 0), legH - (f === 2 ? 1 : 0)];
    // legs
    [[2, lh[0]], [w - 2 - lw, lh[1]]].forEach(([lx, h]) => {
      R(g, o.pants, lx, ty + o.th, lw, h);
      R(g, o.shoe, lx, ty + o.th + h - 1, lw, 1);
    });
    // torso, belt, arms
    R(g, o.body, 2, ty, w - 4, o.th);
    R(g, o.belt, 2, ty + o.th - 1, w - 4, 1);
    const armY = ty + 1 + (f === 1 ? 1 : 0), armY2 = ty + 1 + (f === 2 ? 1 : 0);
    R(g, o.arm, 0, armY, 2, o.th - 2); R(g, o.skin, 0, armY + o.th - 2, 2, 2);
    R(g, o.arm, w - 2, armY2, 2, o.th - 2); R(g, o.skin, w - 2, armY2 + o.th - 2, 2, 2);
    // head
    R(g, o.skin, hx, 0, o.hw, o.hh);
    R(g, o.hair, hx, 0, o.hw, 2);
    if (o.band) R(g, o.band, hx, 1, o.hw, 1);
    R(g, o.hair, hx, 0, 1, 3); R(g, o.hair, hx + o.hw - 1, 0, 1, 3);
    const ey = Math.min(o.hh - 2, 3);
    R(g, o.eye, hx + 1, ey, o.big ? 2 : 1, 1);
    R(g, o.eye, hx + o.hw - (o.big ? 3 : 2), ey, o.big ? 2 : 1, 1);
    if (o.mouth) R(g, o.mouth, hx + 2, o.hh - 1, o.hw - 4, 1);
  });
}

function humanoidSet(o) {
  const frames = [0, 1, 2].map((f) => outline(humanoid(o, f)));
  return { frames, flash: frames.map((s) => tint(s, '#ffffff')) };
}

const Sprites = {
  build() {
    this.player = humanoidSet({
      w: 12, h: 16, hw: 8, hh: 6, th: 6,
      skin: '#f2c595', hair: '#e8c33a', band: '#d6403a', eye: '#1a1a2a',
      body: '#3b78d8', arm: '#2f62b4', belt: '#e8c33a', pants: '#2a3358', shoe: '#1a1a22',
    });
    this.enemy = {
      grunt: humanoidSet({
        w: 12, h: 16, hw: 8, hh: 6, th: 6,
        skin: '#7fbf5a', hair: '#2d5a1a', eye: '#ff3030', mouth: '#2a3a1a',
        body: '#9a5a3a', arm: '#7fbf5a', belt: '#4a3020', pants: '#4a4a5a', shoe: '#222',
      }),
      runner: humanoidSet({
        w: 10, h: 16, hw: 6, hh: 5, th: 6,
        skin: '#e8806a', hair: '#7a1a1a', eye: '#ffee30', mouth: '#4a1010',
        body: '#c03030', arm: '#e8806a', belt: '#4a1010', pants: '#3a1a1a', shoe: '#111',
      }),
      brute: humanoidSet({
        w: 18, h: 22, hw: 10, hh: 7, th: 9, big: true,
        skin: '#a070d0', hair: '#3a2060', eye: '#ffe030', mouth: '#2a1040',
        body: '#5a3a7a', arm: '#a070d0', belt: '#2a1a3a', pants: '#2a1a3a', shoe: '#111',
      }),
    };

    this.gun = outline(mk(11, 5, (g) => {
      R(g, '#6b4423', 1, 3, 2, 2);        // grip
      R(g, '#3a3a48', 0, 1, 8, 2);        // body
      R(g, '#5f5f72', 1, 1, 6, 1);        // highlight
      R(g, '#9a9aae', 8, 1, 3, 1);        // barrel
      R(g, '#6a6a80', 8, 2, 3, 1);
    }));

    const heartPal = (c) => ({ X: c, o: '#10101a' });
    const heartRows = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'];
    this.heart = fromRows(heartRows, heartPal('#ff3b4e'));
    this.heartEmpty = fromRows(heartRows, heartPal('#3a2a3a'));

    // Floor
    this.floor = mk(W, H, (g) => {
      R(g, '#12101c', 0, 0, W, H);
      const rnd = (() => { let s = 1337; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
      for (let y = HUD_H; y < H; y += 16) for (let x = 0; x < W; x += 16) {
        R(g, ((x + y) / 16) % 2 ? '#2c4a2a' : '#2f4f2d', x, y, 16, 16);
      }
      for (let i = 0; i < 380; i++) {
        const x = Math.floor(rnd() * W), y = HUD_H + Math.floor(rnd() * (H - HUD_H));
        R(g, rnd() < 0.5 ? '#3d6339' : '#233d22', x, y, 1, rnd() < 0.5 ? 2 : 1);
      }
      for (let i = 0; i < 22; i++) {            // little stones
        const x = 12 + Math.floor(rnd() * (W - 24)), y = HUD_H + 10 + Math.floor(rnd() * (H - HUD_H - 20));
        R(g, '#4a5a4a', x, y, 3, 2); R(g, '#6a7a6a', x, y, 3, 1);
      }
      // Stone wall border with brick lines
      const wall = (x, y, w, h) => {
        R(g, '#4a3f5e', x, y, w, h);
        for (let yy = y; yy < y + h; yy += 4) R(g, '#352c47', x, yy, w, 1);
        for (let yy = y, r = 0; yy < y + h; yy += 4, r++) for (let xx = x + (r % 2) * 4; xx < x + w; xx += 8) R(g, '#352c47', xx, yy, 1, 4);
      };
      wall(0, HUD_H, W, 6); wall(0, H - 6, W, 6); wall(0, HUD_H, 6, H - HUD_H); wall(W - 6, HUD_H, 6, H - HUD_H);
      R(g, '#1a1526', 6, HUD_H + 6, W - 12, 1); R(g, '#1a1526', 6, H - 7, W - 12, 1);
    });

    this.scanlines = mk(W, H, (g) => { for (let y = 0; y < H; y += 2) R(g, 'rgba(0,0,0,0.13)', 0, y, W, 1); });
  },
};

// Draw a sprite centered at (x,y), optionally mirrored horizontally.
function drawSprite(g, spr, x, y, flip) {
  const w = spr.width, h = spr.height, top = Math.round(y - h / 2);
  if (flip) {
    g.save(); g.translate(Math.round(x), 0); g.scale(-1, 1);
    g.drawImage(spr, -Math.round(w / 2), top);
    g.restore();
  } else g.drawImage(spr, Math.round(x - w / 2), top);
}
