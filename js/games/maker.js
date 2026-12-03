// "Let's make twizzlers": add the ingredients in order, then stop the twister in the green zone.
import { INGREDIENTS, makeOrder, twistAccuracy, twistGrade, twizzlerPoints, makerCoins } from './makerlogic.js';

export const MAKER_SECONDS = 75;

export function start(ctx) {
  const total = MAKER_SECONDS + (ctx.has('perk-make-time') ? 15 : 0);
  const zoneHalf = ctx.has('perk-make-turbo') ? 0.13 : 0.07;
  const root = document.createElement('div');
  root.className = 'maker';
  root.innerHTML = `
    <div class="maker-top">
      <span class="chip">⏱ <span class="time">${total}</span></span>
      <span class="chip">Made: <span class="made">0</span></span>
      <span class="chip">Points: <span class="pts">0</span></span>
    </div>
    <div class="maker-main">
      <div class="ticket card"><h3></h3><ol></ol></div>
      <div class="bench"></div>
    </div>`;
  ctx.el.append(root);
  const bench = root.querySelector('.bench');
  const timeEl = root.querySelector('.time');

  let points = 0;
  let made = 0;
  let order = null;
  let stepI = 0;
  let mistakes = 0;
  let orderStart = 0;
  let phase = 'mix'; // mix | twist
  let twist = null;
  let startAt = 0;
  let stopped = false;
  let raf = 0;
  let lastShown = total;

  function newOrder() {
    order = makeOrder(made);
    stepI = 0;
    mistakes = 0;
    phase = 'mix';
    orderStart = performance.now();
    root.querySelector('.ticket h3').textContent = `Order #${made + 1}: ${order.flavor.name}`;
    const ol = root.querySelector('.ticket ol');
    ol.innerHTML = '';
    order.steps.forEach((id) => {
      const li = document.createElement('li');
      li.textContent = `${INGREDIENTS[id].emoji} ${INGREDIENTS[id].name}`;
      ol.append(li);
    });
    bench.innerHTML = '<div class="bowl"></div><div class="shelf"></div>';
    const shelf = bench.querySelector('.shelf');
    order.shelf.forEach((id) => {
      const b = document.createElement('button');
      b.className = 'ing';
      b.innerHTML = `<span>${INGREDIENTS[id].emoji}</span>${INGREDIENTS[id].name}`;
      b.addEventListener('click', () => pick(id, b));
      shelf.append(b);
    });
    markNext();
  }

  function markNext() {
    root.querySelectorAll('.ticket li').forEach((li, k) => {
      li.classList.toggle('done', k < stepI);
      li.classList.toggle('next', k === stepI);
    });
  }

  function pick(id, btn) {
    if (stopped || phase !== 'mix') return;
    startAt ||= performance.now();
    const bowl = bench.querySelector('.bowl');
    if (id === order.steps[stepI]) {
      stepI++;
      btn.disabled = true;
      bowl.append(INGREDIENTS[id].emoji);
      ctx.sfx.pop();
      markNext();
      if (stepI === order.steps.length) startTwist();
    } else {
      mistakes++;
      ctx.sfx.bad();
      bowl.classList.remove('oops');
      void bowl.offsetWidth;
      bowl.classList.add('oops');
    }
  }

  function startTwist() {
    phase = 'twist';
    const center = 0.25 + Math.random() * 0.5;
    twist = { center, t0: performance.now(), speed: 1.3 + Math.min(1.2, made * 0.12), pos: 0 };
    bench.innerHTML = `
      <div class="twister card">
        <h3>Now twist it! Stop in the green.</h3>
        <div class="track"><div class="zone"></div><div class="mark"></div></div>
        <button class="btn">TWIST! (space)</button>
      </div>`;
    const zone = bench.querySelector('.zone');
    zone.style.left = `${(center - zoneHalf) * 100}%`;
    zone.style.width = `${zoneHalf * 2 * 100}%`;
    bench.querySelector('button').addEventListener('click', doTwist);
  }

  function doTwist() {
    if (stopped || phase !== 'twist') return;
    phase = 'done';
    const acc = twistAccuracy(twist.pos, twist.center, zoneHalf);
    const seconds = (performance.now() - orderStart) / 1000;
    const earned = twizzlerPoints({ accuracy: acc, seconds, mistakes });
    points += earned;
    made++;
    root.querySelector('.pts').textContent = points;
    root.querySelector('.made').textContent = made;
    acc >= 0.6 ? ctx.sfx.good() : ctx.sfx.bad();
    const f = document.createElement('div');
    f.className = 'fresh';
    const fl = order.flavor;
    f.innerHTML = `<b></b><span class="rope" style="background:repeating-linear-gradient(-55deg, ${fl.color} 0 14px, ${fl.dark} 14px 24px)"></span>`;
    f.querySelector('b').textContent = `${twistGrade(acc)} +${earned}`;
    root.append(f);
    setTimeout(() => f.remove(), 1000);
    newOrder();
  }

  const onKey = (e) => {
    if (e.code === 'Space' && phase === 'twist') {
      e.preventDefault();
      if (!e.repeat) doTwist();
    }
  };
  window.addEventListener('keydown', onKey);

  function frame(now) {
    if (stopped) return;
    const left = startAt ? Math.max(0, total - (now - startAt) / 1000) : total;
    const shown = Math.ceil(left);
    if (shown !== lastShown) {
      lastShown = shown;
      timeEl.textContent = shown;
      timeEl.parentElement.classList.toggle('low', shown <= 10);
      if (shown <= 5 && shown > 0) ctx.sfx.tick();
    }
    if (phase === 'twist') {
      const u = ((now - twist.t0) / 1000) * twist.speed;
      twist.pos = 0.5 - 0.5 * Math.cos(u * Math.PI); // slides back and forth
      const mark = bench.querySelector('.mark');
      if (mark) mark.style.left = `${twist.pos * 100}%`;
    }
    if (startAt && left <= 0) {
      ctx.end({
        title: 'Shift over!',
        lines: [`Twizzlers made: ${made}`, `Factory points: ${points}`],
        coins: makerCoins(points),
        best: points,
        continueLabel: 'Continue',
      });
      return;
    }
    raf = requestAnimationFrame(frame);
  }

  newOrder();
  raf = requestAnimationFrame(frame);

  return {
    stop() {
      stopped = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
    },
  };
}
