// Twizzler Run: auto-runner. Tap SPACE to jump, hold SPACE to levitate.
import { buildLevel, levelBonus, GROUND_Y, CEIL_Y, PLAYER_H } from './runlogic.js';
import { drawTwizzler } from '../avatar.js';

const W = 960;
const H = 540;
const PX = 200; // where the player sits on screen
const GRAVITY = 2600;
const JUMP_V = -820;
const HALF_W = 10; // forgiving hitbox

export function start(ctx, opts = {}) {
  const level = opts.level || ctx.store.state.runLevel || 1;
  const L = buildLevel(level);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  canvas.className = 'fill';
  ctx.el.append(canvas);
  const g = canvas.getContext('2d');

  const maxLev = ctx.has('perk-run-jet') ? 1.65 : 1.1;
  const magnet = ctx.has('perk-run-magnet') ? 130 : 0;
  const trail = ctx.look.trail;
  const hue = (level * 47 + 330) % 360;

  const p = { x: 0, y: GROUND_Y, vy: 0, ground: true, rot: 0, meter: 1, air: 0 };
  const coins = L.coins.map((c) => ({ ...c, got: false }));
  let got = 0;
  let shield = ctx.has('perk-run-shield');
  let safeUntil = 0;
  let state = 'ready'; // ready | run | dead | won
  let holding = false;
  let pressedAt = -9;
  let time = 0;
  let endTimer = 0;
  let shake = 0;
  const parts = [];
  let raf = 0;
  let lastNow = performance.now();
  let stopped = false;

  function press() {
    if (state === 'ready') state = 'run';
    holding = true;
    pressedAt = time;
  }
  function release() {
    holding = false;
  }
  const isJumpKey = (e) => e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW';
  const onKeyDown = (e) => {
    if (!isJumpKey(e)) return;
    if (document.activeElement?.tagName === 'BUTTON' && state !== 'run' && state !== 'ready') return;
    e.preventDefault();
    if (!e.repeat) press();
  };
  const onKeyUp = (e) => isJumpKey(e) && release();
  const onDown = (e) => {
    e.preventDefault();
    press();
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointerup', release);

  function burst(x, y, color, n = 18, speed = 320) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random() * 0.7);
      parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120, life: 0.5 + Math.random() * 0.4, color, r: 3 + Math.random() * 4 });
    }
  }

  function crash() {
    if (time < safeUntil) return;
    if (shield) {
      shield = false;
      safeUntil = time + 1.2;
      p.vy = JUMP_V * 0.8;
      p.ground = false;
      burst(p.x, p.y - 30, '#9fe8ff', 24);
      ctx.sfx.pop();
      return;
    }
    state = 'dead';
    endTimer = 0.9;
    shake = 0.35;
    burst(p.x, p.y - 30, '#e8172f', 36, 460);
    ctx.sfx.hit();
  }

  function step(dt) {
    time += dt;
    for (const q of parts) {
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.vy += 900 * dt;
      q.life -= dt;
    }
    for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life <= 0) parts.splice(i, 1);
    shake = Math.max(0, shake - dt);

    if (state === 'dead' || state === 'won') {
      endTimer -= dt;
      if (state === 'won') p.x += L.speed * dt;
      if (endTimer <= 0) finish();
      return;
    }
    if (state !== 'run') return;

    const prevFoot = p.y;
    p.x += L.speed * dt;

    // jump (a press just before landing still counts; holding keeps hopping)
    if (p.ground && (holding || time - pressedAt < 0.12)) {
      p.vy = JUMP_V;
      p.ground = false;
      p.air = 0;
      pressedAt = -9;
      ctx.sfx.jump();
    }
    if (!p.ground) {
      p.air += dt;
      p.vy += GRAVITY * dt;
      // levitate: holding in the air floats you upward while the meter lasts
      if (holding && p.meter > 0 && p.vy > -260) {
        p.vy += (-260 - p.vy) * Math.min(1, 14 * dt);
        p.meter = Math.max(0, p.meter - dt / maxLev);
        if (Math.random() < 0.5) parts.push({ x: p.x - 4, y: p.y, vx: -80, vy: 160, life: 0.3, color: '#fff3a8', r: 3 });
      }
      p.y += p.vy * dt;
      p.rot += dt * 7;
    } else {
      p.meter = Math.min(1, p.meter + dt * 2.5);
      p.rot = 0;
    }
    if (p.y - PLAYER_H < CEIL_Y) {
      p.y = CEIL_Y + PLAYER_H;
      p.vy = Math.max(0, p.vy);
    }

    // what are we standing on?
    let floor = GROUND_Y;
    const l = p.x - HALF_W;
    const r = p.x + HALF_W;
    for (const ob of L.obstacles) {
      if (ob.x > r + 60) break;
      if (ob.type === 'saw') {
        const cy = Math.max(p.y - PLAYER_H + 8, Math.min(ob.y, p.y - 4));
        if (Math.hypot(ob.x - p.x, ob.y - cy) < ob.r + HALF_W - 4) crash();
        continue;
      }
      if (ob.x + ob.w < l - 60) continue;
      const overlapX = r > ob.x && l < ob.x + ob.w;
      if (ob.type === 'block') {
        const top = GROUND_Y - ob.h;
        if (!overlapX) continue;
        if (prevFoot <= top + 14 && p.vy >= 0) floor = Math.min(floor, top);
        else if (p.y > top + 14) crash();
      } else if (ob.type === 'spike') {
        if (r > ob.x + ob.w * 0.3 && l < ob.x + ob.w * 0.7 && p.y > GROUND_Y - ob.h * 0.75) crash();
      } else if (ob.type === 'ceil') {
        if (overlapX && p.y - PLAYER_H < CEIL_Y + ob.h - 10) crash();
      }
    }
    if (state !== 'run') return;
    if (p.y >= floor && p.vy >= 0) {
      if (!p.ground && p.air > 0.15) parts.push({ x: p.x, y: floor, vx: -120, vy: -60, life: 0.25, color: '#fff', r: 4 });
      p.y = floor;
      p.vy = 0;
      p.ground = true;
    } else if (p.ground && p.y < floor) {
      p.ground = false; // walked off a block
      p.air = 0;
    }

    for (const c of coins) {
      if (c.got) continue;
      if (c.x > p.x + 200) break;
      const d = Math.hypot(c.x - p.x, c.y - (p.y - PLAYER_H / 2));
      if (magnet && d < magnet) {
        c.x += (p.x - c.x) * Math.min(1, 12 * dt);
        c.y += (p.y - PLAYER_H / 2 - c.y) * Math.min(1, 12 * dt);
      }
      if (d < 38) {
        c.got = true;
        got++;
        ctx.sfx.coin();
        burst(c.x, c.y, '#ffc93c', 6, 160);
      }
    }

    if (trail && Math.random() < 0.7) {
      const color =
        trail === 'trail-fire' ? ['#ff5a1f', '#ffc93c', '#e8172f'][Math.floor(Math.random() * 3)]
        : trail === 'trail-rainbow' ? `hsl(${(time * 400) % 360} 95% 60%)`
        : '#fff';
      parts.push({ x: p.x - 12, y: p.y - 10 - Math.random() * 44, vx: -140, vy: -20 + Math.random() * 40, life: 0.45, color, r: 3 + Math.random() * 3 });
    }

    if (p.x >= L.length - 200) {
      state = 'won';
      endTimer = 1.1;
      ctx.sfx.win();
      for (let i = 0; i < 5; i++) burst(p.x + i * 30, p.y - 60 - Math.random() * 120, ['#ffc93c', '#ff5c8a', '#3ddc97'][i % 3], 14);
    }
  }

  function finish() {
    const pct = Math.min(100, Math.floor((p.x / (L.length - 200)) * 100));
    if (state === 'won') {
      const bonus = levelBonus(level);
      ctx.store.setRunLevel(level + 1);
      ctx.end({
        title: `Level ${level} complete!`,
        lines: [`Coins grabbed: ${got}`, `Level bonus: ${bonus}`],
        coins: got + bonus,
        continueLabel: `Level ${level + 1} →`,
        continueOpts: { level: level + 1 },
      });
    } else {
      ctx.end({
        title: pct > 85 ? 'SO close!' : 'Splat!',
        lines: [`Level ${level}: you made it ${pct}% of the way.`, 'You keep the coins you grabbed.'],
        coins: got,
        continueLabel: 'Try again',
        continueOpts: { level },
      });
    }
  }

  // ------------------------------------------------------------ drawing
  function draw() {
    const cam = p.x - PX;
    g.save();
    if (shake > 0) g.translate((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, `hsl(${hue} 70% 22%)`);
    sky.addColorStop(1, `hsl(${(hue + 40) % 360} 80% 48%)`);
    g.fillStyle = sky;
    g.fillRect(-20, -20, W + 40, H + 40);

    // far candy-cane poles
    for (let layer = 0; layer < 2; layer++) {
      const f = 0.15 + layer * 0.2;
      const gap = 260 - layer * 60;
      g.fillStyle = `hsla(${hue + 20} 80% ${70 - layer * 10}% / ${0.12 + layer * 0.08})`;
      for (let x = -((cam * f) % gap) - gap; x < W + gap; x += gap) {
        const hh = 120 + ((Math.floor((x + cam * f) / gap) * 73) % 140) + layer * 40;
        g.beginPath();
        g.roundRect(x, GROUND_Y - hh, 46 + layer * 20, hh + 30, 23);
        g.fill();
      }
    }
    // ceiling
    g.fillStyle = '#1c0a10';
    g.fillRect(-20, -20, W + 40, CEIL_Y + 20);

    // ground
    g.fillStyle = `hsl(${hue} 60% 14%)`;
    g.fillRect(-20, GROUND_Y, W + 40, H - GROUND_Y + 20);
    g.fillStyle = '#fff';
    g.fillRect(-20, GROUND_Y, W + 40, 5);
    g.fillStyle = 'rgba(255,255,255,0.08)';
    for (let x = -(cam % 80) - 80; x < W + 80; x += 80) {
      g.beginPath();
      g.moveTo(x, GROUND_Y + 5);
      g.lineTo(x + 40, GROUND_Y + 5);
      g.lineTo(x, H + 20);
      g.lineTo(x - 40, H + 20);
      g.fill();
    }

    g.translate(-cam, 0);

    // finish line
    const fx = L.length - 200;
    if (fx - cam < W + 50) {
      for (let y = CEIL_Y; y < GROUND_Y; y += 20) {
        for (let k = 0; k < 2; k++) {
          g.fillStyle = (y / 20 + k) % 2 ? '#fff' : '#1c0a10';
          g.fillRect(fx + k * 20, y, 20, 20);
        }
      }
    }

    for (const ob of L.obstacles) {
      if (ob.type !== 'saw' && ob.x + ob.w < cam - 50) continue;
      if (ob.x > cam + W + 80) break;
      g.lineWidth = 3;
      g.strokeStyle = '#1c0a10';
      if (ob.type === 'spike') {
        g.fillStyle = '#fff';
        g.beginPath();
        g.moveTo(ob.x + 2, GROUND_Y);
        g.lineTo(ob.x + ob.w / 2, GROUND_Y - ob.h);
        g.lineTo(ob.x + ob.w - 2, GROUND_Y);
        g.closePath();
        g.fill();
        g.stroke();
      } else if (ob.type === 'block') {
        g.fillStyle = `hsl(${(hue + 180) % 360} 75% 60%)`;
        g.fillRect(ob.x, GROUND_Y - ob.h, ob.w, ob.h);
        g.strokeRect(ob.x, GROUND_Y - ob.h, ob.w, ob.h);
        g.fillStyle = 'rgba(255,255,255,0.35)';
        g.fillRect(ob.x + 4, GROUND_Y - ob.h + 4, ob.w - 8, 8);
      } else if (ob.type === 'ceil') {
        g.fillStyle = '#1c0a10';
        g.fillRect(ob.x, CEIL_Y, ob.w, ob.h - 34);
        g.fillStyle = '#fff';
        for (let x = ob.x; x < ob.x + ob.w - 1; x += 40) {
          g.beginPath();
          g.moveTo(x + 2, CEIL_Y + ob.h - 34);
          g.lineTo(x + 20, CEIL_Y + ob.h);
          g.lineTo(x + 38, CEIL_Y + ob.h - 34);
          g.closePath();
          g.fill();
          g.stroke();
        }
      } else if (ob.type === 'saw') {
        if (ob.x < cam - 60) continue;
        g.save();
        g.translate(ob.x, ob.y);
        g.rotate(time * 9);
        g.fillStyle = '#dfe6f0';
        g.beginPath();
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          const rr = i % 2 ? ob.r : ob.r * 0.72;
          g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        g.closePath();
        g.fill();
        g.stroke();
        g.fillStyle = '#e8172f';
        g.beginPath();
        g.arc(0, 0, ob.r * 0.3, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.restore();
      }
    }

    for (const c of coins) {
      if (c.got || c.x < cam - 30) continue;
      if (c.x > cam + W + 30) break;
      const sx = Math.abs(Math.cos(time * 4 + c.x * 0.01));
      g.fillStyle = '#ffc93c';
      g.strokeStyle = '#8a5a00';
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(c.x, c.y, 4 + 10 * sx, 14, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }

    for (const q of parts) {
      g.globalAlpha = Math.max(0, Math.min(1, q.life * 3));
      g.fillStyle = q.color;
      g.beginPath();
      g.arc(q.x, q.y, q.r, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;

    if (state !== 'dead') {
      const blinkOn = time >= safeUntil || Math.floor(time * 16) % 2;
      if (blinkOn) {
        g.save();
        g.translate(p.x, p.y - PLAYER_H / 2);
        g.rotate(p.ground ? 0 : Math.sin(p.rot) * 0.25 + (p.vy < 0 ? -0.15 : 0.15));
        drawTwizzler(g, 0, PLAYER_H / 2, PLAYER_H, ctx.look, { t: time, twist: time * 3, mood: state === 'won' ? 'wow' : 'smile', squash: p.ground ? 1 + Math.sin(time * 18) * 0.04 : 1.06 });
        g.restore();
      }
      if (shield) {
        g.strokeStyle = 'rgba(159,232,255,0.9)';
        g.fillStyle = 'rgba(159,232,255,0.2)';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(p.x, p.y - PLAYER_H / 2, 46, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }
    }
    g.restore();

    // ---- HUD ----
    const pct = Math.max(0, Math.min(1, p.x / (L.length - 200)));
    g.fillStyle = 'rgba(255,255,255,0.25)';
    g.fillRect(0, 0, W, 8);
    g.fillStyle = '#ffc93c';
    g.fillRect(0, 0, W * pct, 8);
    g.font = "400 26px 'Lilita One', sans-serif";
    g.textBaseline = 'top';
    g.fillStyle = '#fff';
    g.textAlign = 'left';
    g.fillText(`LEVEL ${level}`, 16, 40);
    g.textAlign = 'right';
    g.fillText(`${got}`, W - 16, 40);
    const tw = g.measureText(`${got}`).width;
    g.fillStyle = '#ffc93c';
    g.strokeStyle = '#8a5a00';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(W - 34 - tw, 54, 12, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = '#fff';
    // levitation meter
    g.textAlign = 'left';
    g.font = "800 13px 'Nunito', sans-serif";
    g.fillText('LEVITATE', 16, 76);
    g.fillStyle = 'rgba(0,0,0,0.4)';
    g.fillRect(16, 94, 140, 12);
    g.fillStyle = p.meter > 0.3 ? '#3ddc97' : '#ff5c8a';
    g.fillRect(16, 94, 140 * p.meter, 12);

    if (state === 'ready') {
      g.fillStyle = 'rgba(28,10,16,0.6)';
      g.fillRect(0, 170, W, 190);
      g.fillStyle = '#fff';
      g.textAlign = 'center';
      g.font = "400 54px 'Lilita One', sans-serif";
      g.fillText(`Level ${level}`, W / 2, 185);
      g.font = "800 24px 'Nunito', sans-serif";
      g.fillText('Tap SPACE to jump  ·  HOLD SPACE to levitate', W / 2, 256);
      g.fillStyle = '#ffc93c';
      g.fillText('Press SPACE (or click) to start', W / 2, 300);
    }
  }

  function frame(now) {
    if (stopped) return;
    let dt = Math.min(0.05, (now - lastNow) / 1000);
    lastNow = now;
    while (dt > 0) {
      const h = Math.min(dt, 1 / 120);
      step(h);
      dt -= h;
      if (stopped) return;
    }
    draw();
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  return {
    stop() {
      stopped = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointerup', release);
    },
  };
}
