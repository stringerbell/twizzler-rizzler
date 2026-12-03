// Twizzler Clicker: click the twizzler as many times as you can before the timer runs out.
import { drawTwizzler } from '../avatar.js';

export const CLICKER_SECONDS = 60;

export function start(ctx) {
  const total = CLICKER_SECONDS + (ctx.has('perk-click-time') ? 10 : 0);
  const perClick = ctx.has('perk-click-double') ? 2 : 1;
  const root = document.createElement('div');
  root.className = 'clicker';
  root.innerHTML = `
    <div class="timer">${total}</div>
    <div class="score">0</div>
    <button class="target" aria-label="Click the twizzler"><canvas width="480" height="680"></canvas></button>
    <p class="hint">Click the twizzler to start the clock!</p>`;
  ctx.el.append(root);
  const scoreEl = root.querySelector('.score');
  const timerEl = root.querySelector('.timer');
  const target = root.querySelector('.target');
  const hint = root.querySelector('.hint');
  const g = root.querySelector('canvas').getContext('2d');

  let score = 0;
  let startAt = 0;
  let squash = 1;
  let stopped = false;
  let raf = 0;
  let nextGold = 6;
  let lastShown = total;

  function floaty(x, y, text) {
    const f = document.createElement('span');
    f.className = 'floaty';
    f.textContent = text;
    f.style.left = `${x - 14}px`;
    f.style.top = `${y - 20}px`;
    root.append(f);
    setTimeout(() => f.remove(), 700);
  }

  function add(n, e) {
    score += n;
    scoreEl.textContent = score;
    const r = root.getBoundingClientRect();
    floaty(e.clientX - r.left + (Math.random() - 0.5) * 30, e.clientY - r.top, `+${n}`);
  }

  target.addEventListener('pointerdown', (e) => {
    if (stopped) return;
    if (!startAt) {
      startAt = performance.now();
      hint.textContent = perClick > 1 ? 'Double Twist is ON: every click is +2!' : 'GO GO GO!';
    }
    add(perClick, e);
    squash = 0.86;
    ctx.sfx.click();
  });
  // Keyboard mashing doesn't count. This is a mouse-spamming game.
  target.addEventListener('keydown', (e) => e.preventDefault());

  function spawnGold() {
    const b = document.createElement('button');
    b.className = 'golden';
    b.textContent = '🌟';
    b.setAttribute('aria-label', 'Bonus star');
    b.style.top = `${15 + Math.random() * 60}%`;
    b.style.animationDuration = `${2.6 + Math.random()}s`;
    b.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      add(10, e);
      ctx.sfx.coin();
      b.remove();
    });
    b.addEventListener('animationend', () => b.remove());
    root.append(b);
  }

  function frame(now) {
    if (stopped) return;
    const elapsed = startAt ? (now - startAt) / 1000 : 0;
    const left = Math.max(0, total - elapsed);
    const shown = Math.ceil(left);
    if (shown !== lastShown) {
      lastShown = shown;
      timerEl.textContent = shown;
      timerEl.classList.toggle('low', shown <= 10);
      if (shown <= 5 && shown > 0) ctx.sfx.tick();
    }
    if (startAt && elapsed > nextGold && left > 3) {
      nextGold = elapsed + 5 + Math.random() * 5;
      spawnGold();
    }
    squash += (1 - squash) * 0.25;
    g.clearRect(0, 0, 480, 680);
    drawTwizzler(g, 240, 650, 520, ctx.look, { t: now / 1000, squash, mood: squash < 0.95 ? 'wow' : 'smile', twist: score * 0.15 });

    if (startAt && left <= 0) {
      ctx.end({
        title: "Time's up!",
        lines: [`You clicked your way to ${score} twizzlers.`, '1 twizzler = 1 Rizzler Coin'],
        coins: score,
        best: score,
        continueLabel: 'Continue',
      });
      return;
    }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  return {
    stop() {
      stopped = true;
      cancelAnimationFrame(raf);
    },
  };
}
