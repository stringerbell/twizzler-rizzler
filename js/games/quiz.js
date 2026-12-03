// "How much Rizz do you have?" - 7 questions, score 1 to 30.
import { QUESTIONS, rizzScore, rizzTitle, quizCoins } from './quizlogic.js';

export function start(ctx) {
  const root = document.createElement('div');
  root.className = 'quiz';
  ctx.el.append(root);
  const answers = {};
  let i = 0;
  let timers = [];
  let stopped = false;

  function dots() {
    return `<div class="dots">${QUESTIONS.map((_, k) => `<i class="${k < i ? 'done' : k === i ? 'now' : ''}"></i>`).join('')}</div>`;
  }

  function next() {
    i++;
    if (i < QUESTIONS.length) ask();
    else reveal();
  }

  function ask() {
    const q = QUESTIONS[i];
    root.innerHTML = `<div class="quiz-card card">${dots()}<h3></h3><div class="body"></div></div>`;
    root.querySelector('h3').textContent = `${i + 1}. ${q.text}`;
    const body = root.querySelector('.body');
    if (q.type === 'number') {
      body.innerHTML = `<form class="agebox"><input type="number" inputmode="numeric" min="0" max="999" required aria-label="Your age"><button class="btn">Next →</button></form>`;
      const input = body.querySelector('input');
      body.querySelector('form').addEventListener('submit', (e) => {
        e.preventDefault();
        if (input.value === '') return;
        answers[q.id] = Number(input.value);
        ctx.sfx.pop();
        next();
      });
      input.focus();
    } else {
      body.className = `body opts ${q.options.length === 2 ? 'two' : ''}`;
      q.options.forEach((opt, k) => {
        const b = document.createElement('button');
        b.className = 'opt';
        b.textContent = opt.label;
        b.addEventListener('click', () => {
          answers[q.id] = k;
          ctx.sfx.pop();
          next();
        });
        body.append(b);
      });
    }
  }

  function reveal() {
    const bonus = ctx.has('perk-quiz-cologne') ? 2 : 0;
    const score = rizzScore(answers, bonus);
    root.innerHTML = `
      <div class="quiz-card card">
        <h3>Calculating your rizz…</h3>
        <div class="bignum">1</div>
        <div class="meter"><i></i></div>
        <div class="scale-ends"><span>1: I don't think you even have a jaw</span><span>30: Gigachad level twizzler rizzler</span></div>
      </div>`;
    const num = root.querySelector('.bignum');
    const bar = root.querySelector('.meter i');
    // Drumroll: wobble around, then land on the real score.
    const fake = [];
    for (let k = 0; k < 16; k++) fake.push(1 + Math.floor(Math.random() * 30));
    fake.push(score);
    fake.forEach((n, k) => {
      timers.push(
        setTimeout(() => {
          if (stopped) return;
          num.textContent = n;
          bar.style.width = `${(n / 30) * 100}%`;
          if (k < fake.length - 1) ctx.sfx.tick();
        }, k * 110 + k * k * 4),
      );
    });
    const total = (fake.length - 1) * 110 + (fake.length - 1) ** 2 * 4;
    timers.push(
      setTimeout(() => {
        if (stopped) return;
        root.querySelector('h3').textContent = rizzTitle(score);
        timers.push(
          setTimeout(() => {
            if (stopped) return;
            ctx.end({
              title: `Rizz level: ${score} / 30`,
              lines: [rizzTitle(score), ...(bonus ? ['(Rizz Cologne: +2)'] : [])],
              coins: quizCoins(score),
              best: score,
              continueLabel: 'Take it again',
            });
          }, 1700),
        );
      }, total + 200),
    );
  }

  ask();
  return {
    stop() {
      stopped = true;
      timers.forEach(clearTimeout);
    },
  };
}
