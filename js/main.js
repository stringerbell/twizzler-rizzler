import { createStore, MAX_CODENAME } from './store.js';
import { CATALOG, itemById, SLOTS, SLOT_NAMES } from './catalog.js';
import { drawTwizzler } from './avatar.js';
import { sfx } from './audio.js';
import { memberId, certificateName } from './member.js';
import { encodeSave, decodeSave } from './savecode.js';

const store = createStore(window.localStorage);
sfx.setMuted(store.state.muted);

const GAMES = [
  { id: 'run', name: 'Twizzler Run', emoji: '🏃', tint: '#ffd9df', blurb: 'Jump the spikes. Hold SPACE to levitate. Beat every level.', best: 'Level', load: () => import('./games/run.js') },
  { id: 'quiz', name: 'How much Rizz do you have?', emoji: '😎', tint: '#ffe9b0', blurb: '7 questions. A score from 1 to 30. No lying.', best: 'Best rizz', load: () => import('./games/quiz.js') },
  { id: 'clicker', name: 'Twizzler Clicker', emoji: '👆', tint: '#ffd0f0', blurb: 'One minute. One twizzler. Click like your coins depend on it.', best: 'Best', load: () => import('./games/clicker.js') },
  { id: 'maker', name: "Let's Make Twizzlers", emoji: '🏭', tint: '#cfeaff', blurb: 'Follow the recipe, nail the twist, fill the orders fast.', best: 'Best', load: () => import('./games/maker.js') },
  { id: 'life', name: 'Life of a Twizzler', emoji: '🌆', tint: '#d3f7df', blurb: '3D open world. Grab stuff, throw stuff, do NOT get arrested.', best: 'Best loot', load: () => import('./games/life.js') },
];

const app = document.getElementById('app');
const coinsEl = document.getElementById('coins');
const muteBtn = document.getElementById('mute');
let cleanup = []; // things to stop when leaving a screen
let lastCoins = store.state.coins;

function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

function animate(fn) {
  let id;
  const t0 = performance.now();
  const loop = (now) => {
    fn((now - t0) / 1000);
    id = requestAnimationFrame(loop);
  };
  id = requestAnimationFrame(loop);
  cleanup.push(() => cancelAnimationFrame(id));
}

function avatarCanvas(w, h, look, opts = {}) {
  const c = document.createElement('canvas');
  c.width = w * 2;
  c.height = h * 2;
  const g = c.getContext('2d');
  const paint = (t = 0) => {
    g.clearRect(0, 0, c.width, c.height);
    const bob = opts.still ? 1 : 1 + Math.sin(t * 3) * 0.02;
    drawTwizzler(g, c.width / 2, c.height * 0.95, c.height * 0.7, look(), { t, squash: bob });
  };
  paint();
  return { canvas: c, paint };
}

function syncTopbar() {
  const { coins, muted } = store.state;
  coinsEl.textContent = coins.toLocaleString();
  if (coins !== lastCoins) {
    const pill = coinsEl.parentElement;
    pill.classList.remove('bump');
    void pill.offsetWidth;
    pill.classList.add('bump');
    lastCoins = coins;
  }
  muteBtn.textContent = muted ? '🔇' : '🔊';
}
store.subscribe(syncTopbar);
syncTopbar();

muteBtn.addEventListener('click', () => {
  store.setMuted(!store.state.muted);
  sfx.setMuted(store.state.muted);
  sfx.pop();
});
document.getElementById('secret-i').addEventListener('click', () => go('secret'));

// ---------------------------------------------------------------- routing
function go(route) {
  if (location.hash === `#/${route}`) render();
  else location.hash = `#/${route}`;
}

function render() {
  cleanup.forEach((fn) => fn());
  cleanup = [];
  app.innerHTML = '';
  window.scrollTo(0, 0);
  const [, page = 'home', arg] = location.hash.split('/');
  document.body.classList.toggle('secret-mode', page === 'secret');
  document.querySelectorAll('.navlink').forEach((a) => a.classList.toggle('on', a.getAttribute('href') === `#/${page}`));
  if (page === 'shop') return shopScreen();
  if (page === 'secret') return secretScreen();
  if (page === 'vault') return vaultScreen();
  if (page === 'play' && GAMES.some((g) => g.id === arg)) return playScreen(arg);
  return homeScreen();
}
window.addEventListener('hashchange', render);

// ---------------------------------------------------------------- home
function bestText(g) {
  if (g.id === 'run') return store.state.runLevel > 1 ? `Level ${store.state.runLevel} unlocked` : '';
  const b = store.state.best[g.id];
  return b != null ? `${g.best}: ${b}` : '';
}

function homeScreen() {
  const hero = el(`
    <section class="hero card">
      <div class="hero-avatar"></div>
      <div>
        <h1>What's up, <em></em>!</h1>
        <p>Play games to earn <b>Rizzler Coins</b>, then spend them in the Rizzler Shop on drip for your twizzler and power-ups for every game.</p>
        <label class="field">Your codename
          <input id="codename" maxlength="${MAX_CODENAME}" placeholder="Type a codename…" autocomplete="off" spellcheck="false">
        </label>
        <p style="margin:14px 0 0;font-size:15px">💾 Switching computers or sharing this one? <button class="linkbtn" data-act="vault">Get your Vault Code</button></p>
      </div>
    </section>`);
  hero.querySelector('[data-act=vault]').addEventListener('click', () => go('vault'));
  const nameEl = hero.querySelector('em');
  const input = hero.querySelector('input');
  const showName = () => (nameEl.textContent = store.state.codename.trim() || 'mystery twizzler');
  input.value = store.state.codename;
  showName();
  input.addEventListener('input', () => {
    store.setCodename(input.value);
    showName();
  });
  const av = avatarCanvas(220, 280, () => store.state.equipped);
  hero.querySelector('.hero-avatar').append(av.canvas);
  animate(av.paint);

  const grid = el('<section><h2 class="section-title">Pick a game</h2><div class="games"></div></section>');
  GAMES.forEach((g, i) => {
    const b = el(`
      <button class="game" style="--tint:${g.tint}">
        <span class="num">${i + 1}</span>
        <span class="big">${g.emoji}</span>
        <h3>${g.name}</h3>
        <p>${g.blurb}</p>
      </button>`);
    const best = bestText(g);
    if (best) b.append(el(`<span class="best">${best}</span>`));
    b.addEventListener('click', () => {
      sfx.pop();
      go(`play/${g.id}`);
    });
    grid.querySelector('.games').append(b);
  });
  const shopCard = el(`
    <button class="game" style="--tint:#fff0b8">
      <span class="big">🛍️</span><h3>Rizzler Shop</h3>
      <p>Hats, shades, flavors, trails and power-ups for all the games.</p>
    </button>`);
  shopCard.addEventListener('click', () => go('shop'));
  grid.querySelector('.games').append(shopCard);
  app.append(hero, grid);
}

// ---------------------------------------------------------------- shop
let shopTab = 'drip';

function priceHtml(it) {
  return `<span class="price"><span class="coin"></span>${it.price.toLocaleString()}</span>`;
}

function shopScreen() {
  const root = el(`
    <section class="shop">
      <aside class="mirror card"><h3></h3><div class="mirror-cv"></div><small>This is you. Looking good.</small></aside>
      <div>
        <h2 class="section-title">Rizzler Shop</h2>
        <div class="tabs">
          <button class="btn small" data-tab="drip">👒 Twizzler Drip</button>
          <button class="btn small" data-tab="perk">⚡ Game Power-ups</button>
        </div>
        <div class="shelves"></div>
      </div>
    </section>`);
  root.querySelector('.mirror h3').textContent = store.state.codename.trim() || 'Your twizzler';
  const av = avatarCanvas(200, 260, () => store.state.equipped);
  root.querySelector('.mirror-cv').append(av.canvas);
  animate(av.paint);
  const shelves = root.querySelector('.shelves');

  function itemCard(it) {
    const owned = store.owns(it.id);
    const worn = it.kind === 'drip' && store.state.equipped[it.slot] === it.id;
    const card = el(`<div class="item card ${worn ? 'worn' : ''}"></div>`);
    if (it.kind === 'drip') {
      const look = { ...store.state.equipped, [it.slot]: it.id };
      if (it.slot === 'trail') card.append(el(`<div class="emoji">${{ 'trail-sparkle': '✨', 'trail-fire': '🔥', 'trail-rainbow': '🌈' }[it.id]}</div>`));
      else card.append(avatarCanvas(90, 110, () => look, { still: true }).canvas);
    } else {
      card.append(el(`<div class="emoji">${it.emoji}</div>`), el(`<span class="tag">${it.game}</span>`));
    }
    card.append(el(`<b>${it.name}</b>`), el(`<small>${it.desc}</small>`));
    let btn;
    if (!owned) {
      btn = el(`<button class="btn small gold">${priceHtml(it)}</button>`);
      btn.addEventListener('click', () => {
        const r = store.buy(it.id);
        if (r.ok) {
          sfx.buy();
          paint();
        } else {
          sfx.bad();
          btn.classList.remove('shake');
          void btn.offsetWidth;
          btn.classList.add('shake');
          btn.innerHTML = `Need ${r.need.toLocaleString()} more`;
          setTimeout(() => btn.isConnected && (btn.innerHTML = priceHtml(it)), 1200);
        }
      });
    } else if (it.kind === 'perk') {
      btn = el('<button class="btn small mint" disabled>✔ Owned</button>');
    } else if (worn) {
      const stuck = it.id === 'flavor-strawberry';
      btn = el(`<button class="btn small alt" ${stuck ? 'disabled' : ''}>${stuck ? '✔ Wearing' : 'Take off'}</button>`);
      btn.addEventListener('click', () => {
        store.unequip(it.slot);
        sfx.pop();
        paint();
      });
    } else {
      btn = el('<button class="btn small">Wear</button>');
      btn.addEventListener('click', () => {
        store.equip(it.id);
        sfx.pop();
        paint();
      });
    }
    card.append(btn);
    return card;
  }

  function paint() {
    root.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('alt', b.dataset.tab !== shopTab));
    shelves.innerHTML = '';
    const groups =
      shopTab === 'drip'
        ? SLOTS.map((s) => [SLOT_NAMES[s], CATALOG.filter((it) => it.slot === s)])
        : [...new Set(CATALOG.filter((it) => it.kind === 'perk').map((it) => it.game))].map((g) => [g, CATALOG.filter((it) => it.game === g)]);
    for (const [title, items] of groups) {
      const h = el('<h3 class="group"></h3>');
      h.textContent = title;
      const row = el('<div class="items"></div>');
      items.forEach((it) => row.append(itemCard(it)));
      shelves.append(h, row);
    }
  }
  root.querySelectorAll('[data-tab]').forEach((b) =>
    b.addEventListener('click', () => {
      shopTab = b.dataset.tab;
      paint();
    }),
  );
  paint();
  app.append(root);
}

// ---------------------------------------------------------------- secret member card
function secretScreen() {
  const root = el(`
    <section class="secret">
      <h1 class="no-print">Top secret · Members only</h1>
      <div class="cert">
        <div class="tiny">Official Secret Member</div>
        <h2>Twizzler Rizzler Society</h2>
        <div>This certifies that</div>
        <div class="who"></div>
        <div>is a sworn member with full snack clearance and certified rizz.</div>
        <div class="vaultcode">VAULT CODE: <span class="vc"></span></div>
        <div class="foot">
          <div>MEMBER NO.<br><span class="mid"></span></div>
          <div class="seal">TOP<br>RIZZ</div>
          <div style="text-align:right">ISSUED<br><span class="date"></span></div>
        </div>
      </div>
      <label class="field no-print">Codename
        <input maxlength="${MAX_CODENAME}" placeholder="Type your codename…" autocomplete="off" spellcheck="false">
      </label>
      <div class="row no-print" style="display:flex;gap:14px;flex-wrap:wrap;justify-content:center">
        <button class="btn" data-act="print">🖨️ Print certificate</button>
        <button class="btn" data-act="back">← Sneak back out</button>
      </div>
    </section>`);
  const input = root.querySelector('input');
  const fill = () => {
    root.querySelector('.who').textContent = certificateName(store.state.codename);
    root.querySelector('.mid').textContent = memberId(store.state.codename);
    root.querySelector('.vc').textContent = encodeSave(store.state);
  };
  root.querySelector('.date').textContent = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  const mini = avatarCanvas(30, 40, () => store.state.equipped, { still: true });
  root.querySelector('.cert').append(mini.canvas);
  input.value = store.state.codename;
  input.addEventListener('input', () => {
    store.setCodename(input.value);
    fill();
  });
  fill();
  root.querySelector('[data-act=print]').addEventListener('click', () => window.print());
  root.querySelector('[data-act=back]').addEventListener('click', () => go('home'));
  app.append(root);
}

// ---------------------------------------------------------------- vault codes (save / restore)
function vaultScreen() {
  const root = el(`
    <section>
      <h2 class="section-title">💾 The Vault</h2>
      <div class="vault">
        <div class="card">
          <h3>Your Vault Code</h3>
          <p>This code <b>is</b> your save: coins, shop stuff, your twizzler, everything. Write it down (or print your secret member card, if you can find it…). It changes every time you earn or spend, so grab a fresh one when you finish playing.</p>
          <label class="field">Codename <input class="mine" maxlength="${MAX_CODENAME}" placeholder="Type a codename…" autocomplete="off" spellcheck="false"></label>
          <div class="code"></div>
          <button class="btn small" data-act="copy">📋 Copy code</button>
          <p class="msg warn"></p>
        </div>
        <div class="card">
          <h3>Open a vault</h3>
          <p>Type the codename and the Vault Code that goes with it. This swaps out the twizzler that's on this computer right now, so save its code first!</p>
          <form>
            <label class="field">Codename <input class="who" maxlength="${MAX_CODENAME}" autocomplete="off" spellcheck="false" required></label>
            <label class="field">Vault Code <input class="codein" autocomplete="off" spellcheck="false" required placeholder="XXXX-XXXX-XXXX-…"></label>
            <button class="btn">🔓 Open vault</button>
          </form>
          <p class="msg result" role="status"></p>
        </div>
      </div>
    </section>`);
  const mine = root.querySelector('.mine');
  const codeEl = root.querySelector('.code');
  const warn = root.querySelector('.warn');
  const show = () => {
    codeEl.textContent = encodeSave(store.state);
    warn.textContent = store.state.codename.trim() ? '' : 'Tip: pick a codename first. You need it to open the vault later.';
  };
  mine.value = store.state.codename;
  mine.addEventListener('input', () => {
    store.setCodename(mine.value);
    show();
  });
  show();
  root.querySelector('[data-act=copy]').addEventListener('click', async (e) => {
    try {
      await navigator.clipboard.writeText(codeEl.textContent);
      e.target.textContent = '✔ Copied!';
    } catch {
      e.target.textContent = 'Select the code and copy it';
    }
    sfx.pop();
  });
  const msg = root.querySelector('.result');
  root.querySelector('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const r = decodeSave(root.querySelector('.codein').value, root.querySelector('.who').value);
    if (!r.ok) {
      sfx.bad();
      msg.className = 'msg result bad';
      msg.textContent = "Hmm, that code and codename don't match. Check for typos and try again.";
      return;
    }
    store.restore(r.save);
    sfx.win();
    mine.value = store.state.codename;
    show();
    msg.className = 'msg result good';
    msg.textContent = `Vault opened! Welcome back, ${store.state.codename || 'mystery twizzler'}. You have ${store.state.coins.toLocaleString()} coins.`;
    e.target.reset();
  });
  app.append(root);
}

// ---------------------------------------------------------------- playing a game
async function playScreen(id) {
  const game = GAMES.find((g) => g.id === id);
  const root = el(`
    <section class="stage">
      <div class="stage-bar"><h2>${game.emoji} ${game.name}</h2><button class="btn small alt">✖ Quit</button></div>
      <div class="stage-body"></div>
    </section>`);
  const body = root.querySelector('.stage-body');
  app.append(root);
  let running = null;
  let left = false;
  cleanup.push(() => {
    left = true;
    running?.stop?.();
  });

  root.querySelector('.stage-bar button').addEventListener('click', () => {
    if (running?.quit) running.quit(); // some games cash you out first
    else go('home');
  });

  let mod;
  try {
    mod = await game.load();
  } catch (err) {
    console.error(err);
    body.append(el('<div class="overlay"><div class="result card"><h2>Uh oh</h2><p>This game could not load. Try refreshing the page.</p></div></div>'));
    return;
  }
  if (left) return;

  function launch(opts = {}) {
    running?.stop?.();
    body.innerHTML = '';
    const ctx = {
      el: body,
      store,
      sfx,
      look: store.state.equipped,
      has: (perk) => store.owns(perk),
      /** Call when the round is over. Shows coins earned + Continue / Quit. */
      end(result) {
        running?.stop?.();
        running = null;
        const earned = store.addCoins(result.coins);
        if (result.best != null) store.setBest(id, result.best);
        if (earned > 0) sfx.win();
        const ov = el(`
          <div class="overlay"><div class="result card">
            <h2></h2><div class="lines"></div>
            <div class="earned"><span class="coin"></span>+<span class="n">0</span></div>
            <div class="row">
              <button class="btn" data-act="go"></button>
              <button class="btn alt" data-act="quit">Quit</button>
            </div>
          </div></div>`);
        ov.querySelector('h2').textContent = result.title;
        for (const line of result.lines || []) {
          const p = document.createElement('p');
          p.textContent = line;
          ov.querySelector('.lines').append(p);
        }
        const go2 = ov.querySelector('[data-act=go]');
        go2.textContent = result.continueLabel || 'Continue';
        const n = ov.querySelector('.n');
        const t0 = performance.now();
        const tick = (now) => {
          const f = Math.min(1, (now - t0) / 700);
          n.textContent = Math.round(earned * f).toLocaleString();
          if (f < 1 && ov.isConnected) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
        go2.addEventListener('click', () => launch(result.continueOpts || {}));
        ov.querySelector('[data-act=quit]').addEventListener('click', () => go('home'));
        body.append(ov);
        // Don't let a mashed space bar / click instantly restart.
        go2.disabled = true;
        setTimeout(() => {
          go2.disabled = false;
          if (ov.isConnected) go2.focus();
        }, 600);
      },
    };
    running = mod.start(ctx, opts);
  }
  launch();
}

render();
