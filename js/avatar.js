// Draws your twizzler (and whatever it's wearing) on a 2D canvas.
import { itemById } from './catalog.js';

const INK = '#1c0a10';

export function flavorColors(id) {
  return itemById(id)?.colors || ['#e8172f', '#a90b20'];
}

function star(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
}

/**
 * look: { color, hat, eyes, neck } item ids
 * o: { t, squash, lean, mood: 'smile'|'ouch'|'wow', twist, noLimbs }
 * (cx, footY) is where the feet touch the ground; h is the height.
 */
export function drawTwizzler(ctx, cx, footY, h, look = {}, o = {}) {
  const t = o.t || 0;
  const squash = o.squash ?? 1;
  const mood = o.mood || 'smile';
  const w = h * 0.36;
  const [ca, cb] = flavorColors(look.color);
  const rainbow = look.color === 'flavor-rainbow';
  const lw = Math.max(1.5, h * 0.035);

  ctx.save();
  ctx.translate(cx, footY);
  if (o.lean) ctx.rotate(o.lean);
  ctx.scale(1 + (1 - squash) * 0.7, squash);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (!o.noLimbs) {
    ctx.fillStyle = INK;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(s * w * 0.3, -h * 0.012, w * 0.3, h * 0.04, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = lw * 1.4;
    const wave = Math.sin(t * 5) * h * 0.035;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * w * 0.45, -h * 0.44);
      ctx.quadraticCurveTo(s * w * 1.0, -h * 0.4, s * w * 0.95, -h * 0.55 + wave * s);
      ctx.stroke();
    }
  }

  // --- body: a twisted rope ---
  const top = -h;
  const bot = -h * 0.03;
  const body = () => {
    ctx.beginPath();
    ctx.roundRect(-w / 2, top, w, bot - top, w * 0.45);
  };
  ctx.save();
  body();
  ctx.clip();
  ctx.fillStyle = ca;
  ctx.fillRect(-w, top, w * 2, h);
  const step = h * 0.17;
  const tw = (o.twist || 0) * step;
  const k = Math.floor(tw / step);
  const off = tw - k * step;
  let i = 0;
  for (let y = top - w - step + off; y < bot + w; y += step, i++) {
    ctx.fillStyle = rainbow ? `hsl(${(((i - k) * 47) % 360 + 360) % 360} 90% 56%)` : cb;
    ctx.beginPath();
    ctx.moveTo(-w / 2, y + w * 0.75);
    ctx.lineTo(w / 2, y);
    ctx.lineTo(w / 2, y + step * 0.5);
    ctx.lineTo(-w / 2, y + w * 0.75 + step * 0.5);
    ctx.fill();
  }
  // waxy shine
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.roundRect(-w * 0.34, top + h * 0.06, w * 0.16, h * 0.8, w * 0.08);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.fillRect(w * 0.22, top, w * 0.3, h);
  ctx.restore();
  body();
  ctx.strokeStyle = INK;
  ctx.lineWidth = lw;
  ctx.stroke();

  // --- face ---
  const ey = -h * 0.73;
  const ex = w * 0.2;
  const er = w * 0.17;
  const blink = (t % 3.2) > 3.08 && mood === 'smile';
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = INK;
    ctx.lineWidth = lw * 0.6;
    ctx.beginPath();
    ctx.ellipse(s * ex, ey, er, blink ? er * 0.12 : er * (mood === 'wow' ? 1.25 : 1), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (!blink) {
      ctx.fillStyle = INK;
      ctx.beginPath();
      if (mood === 'ouch') {
        ctx.lineWidth = lw * 0.7;
        ctx.moveTo(s * ex - er * 0.5, ey - er * 0.5);
        ctx.lineTo(s * ex + er * 0.5, ey + er * 0.5);
        ctx.moveTo(s * ex + er * 0.5, ey - er * 0.5);
        ctx.lineTo(s * ex - er * 0.5, ey + er * 0.5);
        ctx.stroke();
      } else {
        ctx.arc(s * ex + er * 0.2, ey + er * 0.1, er * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const my = -h * 0.585;
  ctx.strokeStyle = INK;
  ctx.lineWidth = lw * 0.8;
  ctx.beginPath();
  if (mood === 'smile') {
    ctx.arc(0, my - w * 0.08, w * 0.2, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else {
    ctx.fillStyle = INK;
    ctx.ellipse(0, my, w * 0.1, w * (mood === 'wow' ? 0.15 : 0.1), 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawNeck(ctx, look.neck, w, h, lw);
  drawEyewear(ctx, look.eyes, ex, ey, er, w, lw);
  drawHat(ctx, look.hat, w, h, lw, t);
  ctx.restore();
}

function drawEyewear(ctx, id, ex, ey, er, w, lw) {
  if (!id) return;
  ctx.strokeStyle = INK;
  ctx.lineWidth = lw * 0.7;
  if (id === 'eyes-shades' || id === 'eyes-3d') {
    const lensW = er * 2.3;
    const lensH = er * 1.7;
    [-1, 1].forEach((s) => {
      ctx.fillStyle = id === 'eyes-3d' ? (s < 0 ? '#ff3b4e' : '#27d3ff') : '#16101a';
      ctx.beginPath();
      ctx.roundRect(s * ex - lensW / 2, ey - lensH / 2, lensW, lensH, er * 0.4);
      ctx.fill();
      ctx.stroke();
    });
    if (id === 'eyes-shades') {
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath();
      ctx.moveTo(-ex - er * 0.6, ey - er * 0.3);
      ctx.lineTo(-ex, ey - er * 0.5);
      ctx.stroke();
    }
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.moveTo(-w / 2, ey);
    ctx.lineTo(w / 2, ey);
    ctx.stroke();
  } else if (id === 'eyes-monocle') {
    ctx.strokeStyle = '#d99400';
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(ex, ey, er * 1.3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = lw * 0.5;
    ctx.beginPath();
    ctx.moveTo(ex + er * 1.1, ey + er * 0.8);
    ctx.quadraticCurveTo(w * 0.7, ey + er * 4, w * 0.4, ey + er * 6);
    ctx.stroke();
  } else if (id === 'eyes-star') {
    [-1, 1].forEach((s) => {
      ctx.fillStyle = '#ffc93c';
      star(ctx, s * ex, ey, er * 1.7);
      ctx.fill();
      ctx.stroke();
    });
  }
}

function drawNeck(ctx, id, w, h, lw) {
  if (!id) return;
  const ny = -h * 0.47;
  ctx.strokeStyle = INK;
  ctx.lineWidth = lw * 0.7;
  if (id === 'neck-bowtie') {
    ctx.fillStyle = '#2f6bff';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, ny);
      ctx.lineTo(s * w * 0.42, ny - h * 0.05);
      ctx.lineTo(s * w * 0.42, ny + h * 0.05);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, ny, w * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (id === 'neck-scarf') {
    ctx.fillStyle = '#3ddc97';
    ctx.beginPath();
    ctx.roundRect(-w * 0.58, ny - h * 0.035, w * 1.16, h * 0.07, h * 0.03);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(w * 0.18, ny, w * 0.3, h * 0.17, h * 0.02);
    ctx.fill();
    ctx.stroke();
  } else if (id === 'neck-chain') {
    ctx.strokeStyle = '#d99400';
    ctx.lineWidth = lw * 1.3;
    ctx.beginPath();
    ctx.moveTo(-w / 2, ny - h * 0.03);
    ctx.quadraticCurveTo(0, ny + h * 0.13, w / 2, ny - h * 0.03);
    ctx.stroke();
    ctx.fillStyle = '#ffd84a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = lw * 0.6;
    ctx.beginPath();
    ctx.arc(0, ny + h * 0.075, w * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = `900 ${w * 0.26}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('R', 0, ny + h * 0.08);
  }
}

function drawHat(ctx, id, w, h, lw, t) {
  if (!id) return;
  const y = -h; // top of head
  ctx.strokeStyle = INK;
  ctx.lineWidth = lw * 0.8;
  if (id === 'hat-cap') {
    ctx.fillStyle = '#2f6bff';
    ctx.beginPath();
    ctx.arc(0, y + h * 0.06, w * 0.56, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-w * 1.0, y + h * 0.03, w * 0.55, h * 0.04, h * 0.02);
    ctx.fill();
    ctx.stroke();
  } else if (id === 'hat-propeller') {
    ctx.fillStyle = '#ffc93c';
    ctx.beginPath();
    ctx.arc(0, y + h * 0.06, w * 0.54, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, y - h * 0.1);
    ctx.lineTo(0, y - h * 0.17);
    ctx.stroke();
    const sw = Math.cos(t * 14) * w * 0.6;
    ctx.fillStyle = '#e8172f';
    ctx.beginPath();
    ctx.ellipse(0, y - h * 0.17, Math.abs(sw) + w * 0.08, h * 0.02, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (id === 'hat-cowboy') {
    ctx.fillStyle = '#9b6a3a';
    ctx.beginPath();
    ctx.ellipse(0, y + h * 0.04, w * 1.05, h * 0.045, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-w * 0.5, y + h * 0.03);
    ctx.quadraticCurveTo(-w * 0.45, y - h * 0.17, 0, y - h * 0.11);
    ctx.quadraticCurveTo(w * 0.45, y - h * 0.17, w * 0.5, y + h * 0.03);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (id === 'hat-tophat') {
    ctx.fillStyle = '#16101a';
    ctx.beginPath();
    ctx.rect(-w * 0.42, y - h * 0.2, w * 0.84, h * 0.24);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-w * 0.8, y + h * 0.02, w * 1.6, h * 0.04, h * 0.02);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e8172f';
    ctx.fillRect(-w * 0.42, y - h * 0.03, w * 0.84, h * 0.04);
  } else if (id === 'hat-wizard') {
    ctx.fillStyle = '#6a2fd6';
    ctx.beginPath();
    ctx.moveTo(-w * 0.6, y + h * 0.05);
    ctx.lineTo(w * 0.15, y - h * 0.34);
    ctx.lineTo(w * 0.6, y + h * 0.05);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, y + h * 0.05, w * 0.85, h * 0.03, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffc93c';
    star(ctx, w * 0.05, y - h * 0.1, w * 0.14);
    ctx.fill();
  } else if (id === 'hat-crown') {
    ctx.fillStyle = '#ffd84a';
    ctx.beginPath();
    ctx.moveTo(-w * 0.5, y + h * 0.05);
    ctx.lineTo(-w * 0.55, y - h * 0.12);
    ctx.lineTo(-w * 0.25, y - h * 0.04);
    ctx.lineTo(0, y - h * 0.16);
    ctx.lineTo(w * 0.25, y - h * 0.04);
    ctx.lineTo(w * 0.55, y - h * 0.12);
    ctx.lineTo(w * 0.5, y + h * 0.05);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e8172f';
    ctx.beginPath();
    ctx.arc(0, y - h * 0.02, w * 0.08, 0, Math.PI * 2);
    ctx.fill();
  }
}
