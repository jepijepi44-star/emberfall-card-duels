// Emberfall Duels — entry point: canvas setup, input (mouse + keyboard),
// animation/fx bookkeeping, and turn sequencing. Rules live in world.js,
// drawing in render.js, sound in audio.js.
import { createGame, playCard, attack, endTurn, aiPlayPhase, aiAttackPhase, canPlay } from './world.js';
import { drawTable, drawTitle, drawEnd, computeLayout, W, H } from './render.js';
import { ensureAudio, toggleMute, isMuted, sfx } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || (Math.floor(Math.random() * 1e9) + 1);

const app = {
  state: createGame(seed),
  screen: 'title',
  ui: {
    time: 0, selectedUid: null, hoverHand: -1, hoverEnd: false, hoverPlay: false,
    busy: false, hint: '', banner: null, floaters: [], particles: [],
    anim: new Map(), handAnim: {}, muted: false, dummyState: null,
  },
};
app.ui.dummyState = app.state;
if (params.get('shot')) applyShot(params.get('shot'), app);

function say(msg) { if (statusEl) statusEl.textContent = msg; }

function resize() {
  const scale = Math.min(innerWidth / W, innerHeight / H);
  canvas.width = W; canvas.height = H;
  canvas.style.width = Math.floor(W * scale) + 'px';
  canvas.style.height = Math.floor(H * scale) + 'px';
}
addEventListener('resize', resize);
resize();

function toGame(ev) {
  const r = canvas.getBoundingClientRect();
  return { x: (ev.clientX - r.left) * W / r.width, y: (ev.clientY - r.top) * H / r.height };
}
const inRect = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

// --- fx helpers ---------------------------------------------------------------
function centersBefore() {
  const L = computeLayout(app.state);
  const map = new Map();
  app.state.rival.board.forEach((m, i) => map.set(m.uid, { x: L.oppBoard[i].x + 59, y: L.oppBoard[i].y + 74 }));
  app.state.player.board.forEach((m, i) => map.set(m.uid, { x: L.playerBoard[i].x + 59, y: L.playerBoard[i].y + 74 }));
  map.set('keeper-rival', { x: 160, y: 63 });
  map.set('keeper-player', { x: 138, y: 608 });
  return map;
}

function burst(x, y, colors, n = 16, speed = 130) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    app.ui.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
      color: colors[i % colors.length], size: 2.5 + Math.random() * 3.5,
      t: 0, life: 0.7 + Math.random() * 0.5, shape: Math.random() < 0.4 ? 'diamond' : 'dot',
    });
  }
}

function floater(x, y, text, color, size = 30) {
  app.ui.floaters.push({ x, y, text, color, t: 0, size });
}

function showEvents(events, before) {
  if (!events) return;
  const L = computeLayout(app.state);
  const posOf = uid => {
    const b = before.get(uid);
    if (b) return b;
    const ri = app.state.rival.board.findIndex(m => m.uid === uid);
    if (ri >= 0) return { x: L.oppBoard[ri].x + 59, y: L.oppBoard[ri].y + 74 };
    const pi = app.state.player.board.findIndex(m => m.uid === uid);
    if (pi >= 0) return { x: L.playerBoard[pi].x + 59, y: L.playerBoard[pi].y + 74 };
    return { x: 640, y: 300 };
  };
  for (const e of events) {
    if (e.type === 'play') {
      const p = posOf(e.uid);
      burst(p.x, p.y, ['#ffd94d', '#fff3cf', '#ffb02e'], 14, 90);
      app.ui.anim.set(e.uid, { dy: e.side === 'player' ? 60 : -60, flip: 0.15, t: 0, kind: 'play' });
      sfx.play();
    } else if (e.type === 'kindled') {
      const p = posOf(e.uid);
      floater(p.x, p.y - 60, 'KINDLED +2', '#ffd94d', 24);
      sfx.kindled();
    } else if (e.type === 'attack') {
      const from = posOf(e.uid);
      const to = e.target.type === 'keeper' ? before.get('keeper-' + (e.side === 'player' ? 'rival' : 'player')) : posOf(e.target.uid);
      app.ui.anim.set(e.uid, { dx: (to.x - from.x) * 0.55, dy: (to.y - from.y) * 0.55, t: 0, kind: 'lunge' });
      sfx.attack();
    } else if (e.type === 'minionHit' && e.amount > 0) {
      const p = posOf(e.uid);
      floater(p.x, p.y - 40, '-' + e.amount, '#ff8a5c', 32);
      burst(p.x, p.y, ['#ff5a3c', '#ffd94d'], 10, 110);
      const cur = app.ui.anim.get(e.uid);
      if (!cur || cur.kind !== 'lunge') app.ui.anim.set(e.uid, { dx: (Math.random() < 0.5 ? -1 : 1) * 9, dy: 0, t: 0, kind: 'shake' });
      sfx.hit();
    } else if (e.type === 'keeperHit' || e.type === 'pierce' || e.type === 'spark') {
      const p = before.get('keeper-' + e.side) || { x: 640, y: 300 };
      floater(p.x + 60, p.y - 10, '-' + e.amount + (e.type === 'pierce' ? ' PIERCE' : ''), '#ff5a7a', 34);
      burst(p.x + 40, p.y, ['#ff3b57', '#ffd94d'], 16, 130);
      sfx.hit();
    } else if (e.type === 'mend' && e.amount > 0) {
      const p = before.get('keeper-' + e.side) || { x: 640, y: 300 };
      floater(p.x + 60, p.y - 10, '+' + e.amount + ' ♥', '#5cf28a', 30);
      sfx.mend();
    } else if (e.type === 'death') {
      const p = posOf(e.uid);
      burst(p.x, p.y, ['#cfc6ff', '#8b84a8', '#ffd94d'], 24, 160);
      sfx.death();
    } else if (e.type === 'fatigue' || e.type === 'gutter') {
      const p = before.get('keeper-' + e.side) || { x: 640, y: 300 };
      floater(p.x + 60, p.y - 10, '-' + e.amount + (e.type === 'fatigue' ? ' FATIGUE' : ' LAMPS GUTTER'), '#b8aef5', 24);
    } else if (e.type === 'draw' && e.side === 'player') {
      sfx.deal();
    }
  }
}

function banner(text) { app.ui.banner = { text, t: 0 }; }

function checkGameOver() {
  if (app.state.phase === 'over' && app.screen === 'play') {
    app.screen = 'end';
    app.ui.busy = false;
    if (app.state.winner === 'player') {
      sfx.win();
      for (let i = 0; i < 5; i++) burst(220 + i * 210, 180, ['#ffd94d', '#ff5a3c', '#2ee6c8', '#ff7ab0'], 26, 210);
      say('Victory! You win the duel.');
    } else {
      sfx.lose();
      say('Defeat. Mara wins the duel.');
    }
    return true;
  }
  return false;
}

// --- actions -------------------------------------------------------------------
function startDuel(newSeed) {
  app.state = createGame(newSeed ?? (Math.floor(Math.random() * 1e9) + 1));
  app.ui.dummyState = app.state;
  app.screen = 'play';
  app.ui.selectedUid = null;
  app.ui.busy = false;
  app.ui.floaters = []; app.ui.particles = []; app.ui.anim.clear();
  app.ui.hint = 'Click a card to play it · click a glowing minion, then a target · Enter = end turn';
  banner('⭐ YOUR TURN');
  sfx.deal(); setTimeout(() => sfx.deal(), 140); setTimeout(() => sfx.deal(), 280);
  say('Duel started. Your turn, 30 life each.');
}

function tryPlayHand(i) {
  if (app.screen !== 'play' || app.ui.busy || app.state.active !== 'player') return;
  if (!canPlay(app.state, 'player', i)) {
    const card = app.state.player.hand[i];
    app.ui.hint = card ? 'Not enough energy, or your board is full (5).' : app.ui.hint;
    sfx.error();
    return;
  }
  const before = centersBefore();
  const events = playCard(app.state, 'player', i);
  app.ui.selectedUid = null;
  showEvents(events, before);
  const played = events.find(e => e.type === 'play');
  if (played) say('Played a card. Energy left ' + app.state.player.energy + '.');
  checkGameOver();
}

function tryAttack(target) {
  if (!app.ui.selectedUid || app.ui.busy) return;
  const before = centersBefore();
  const events = attack(app.state, 'player', app.ui.selectedUid, target);
  if (!events) {
    app.ui.hint = 'A GUARD minion must be attacked first!';
    sfx.error();
    return;
  }
  app.ui.selectedUid = null;
  showEvents(events, before);
  say('Attack resolved. Mara at ' + Math.max(0, app.state.rival.life) + ' life.');
  checkGameOver();
}

function endPlayerTurn() {
  if (app.screen !== 'play' || app.ui.busy || app.state.active !== 'player') return;
  app.ui.selectedUid = null;
  app.ui.busy = true;
  endTurn(app.state); // -> rival, draws + refills
  banner('🌙 MARA\'S TURN');
  sfx.turn();
  say('Mara\'s turn.');
  setTimeout(() => {
    if (checkGameOver()) return;
    let before = centersBefore();
    showEvents(aiPlayPhase(app.state, 'rival'), before);
    if (checkGameOver()) return;
    setTimeout(() => {
      before = centersBefore();
      showEvents(aiAttackPhase(app.state, 'rival'), before);
      if (checkGameOver()) return;
      setTimeout(() => {
        const events = endTurn(app.state); // -> player
        app.ui.busy = false;
        banner('⭐ YOUR TURN');
        sfx.turn();
        showEvents(events, centersBefore());
        app.ui.hint = 'Your move — check Mara\'s intent above, then counter it.';
        say('Your turn. You at ' + Math.max(0, app.state.player.life) + ' life, Mara at ' + Math.max(0, app.state.rival.life) + '.');
        checkGameOver();
      }, 650);
    }, 850);
  }, 700);
}

// --- input -----------------------------------------------------------------------
canvas.addEventListener('pointermove', ev => {
  const p = toGame(ev);
  const L = computeLayout(app.state);
  app.ui.hoverHand = L.playerHand.findIndex(r => inRect(p, r));
  app.ui.hoverEnd = inRect(p, L.endTurn);
  app.ui.hoverPlay = inRect(p, app.screen === 'title' ? L.playButton : L.rematchButton);
});

canvas.addEventListener('pointerdown', ev => {
  ensureAudio();
  const p = toGame(ev);
  const L = computeLayout(app.state);
  if (app.screen === 'title') { if (inRect(p, L.playButton)) startDuel(); return; }
  if (app.screen === 'end') { if (inRect(p, L.rematchButton)) startDuel(); return; }
  if (app.ui.busy || app.state.active !== 'player') return;
  // hand card?
  const hi = L.playerHand.findIndex(r => inRect(p, r));
  if (hi >= 0) { tryPlayHand(hi); return; }
  // own minion select?
  const pi = L.playerBoard.findIndex(r => inRect(p, r));
  if (pi >= 0) {
    const m = app.state.player.board[pi];
    if (m.ready && m.atk > 0) {
      app.ui.selectedUid = app.ui.selectedUid === m.uid ? null : m.uid;
      app.ui.hint = app.ui.selectedUid ? m.name + ' selected — click a glowing target.' : '';
      sfx.select();
    } else {
      app.ui.hint = m.name + ' cannot attack yet (summoning sickness — SWIFT cards can).';
      sfx.error();
    }
    return;
  }
  // enemy target?
  if (app.ui.selectedUid) {
    const ri = L.oppBoard.findIndex(r => inRect(p, r));
    if (ri >= 0) { tryAttack({ type: 'minion', uid: app.state.rival.board[ri].uid }); return; }
    if (inRect(p, L.oppKeeper)) { tryAttack({ type: 'keeper' }); return; }
    app.ui.selectedUid = null;
  }
  if (inRect(p, L.endTurn)) endPlayerTurn();
});

addEventListener('keydown', ev => {
  ensureAudio();
  const k = ev.key;
  if (k === 'm' || k === 'M') { app.ui.muted = toggleMute(); return; }
  if (app.screen === 'title' || app.screen === 'end') {
    if (k === 'Enter' || k === ' ') { ev.preventDefault(); startDuel(); }
    return;
  }
  if (k >= '1' && k <= '7') { tryPlayHand(Number(k) - 1); return; }
  if (k === 'Enter') { endPlayerTurn(); return; }
  if (k === 'Escape') { app.ui.selectedUid = null; return; }
  if (k === 'r' || k === 'R') { startDuel(); return; }
  if (k === 'Tab' || k === 'ArrowRight' || k === 'ArrowLeft') {
    ev.preventDefault();
    const ready = app.state.player.board.filter(m => m.ready && m.atk > 0);
    if (!ready.length) return;
    const idx = ready.findIndex(m => m.uid === app.ui.selectedUid);
    const next = ready[(idx + (k === 'ArrowLeft' ? -1 : 1) + ready.length) % ready.length];
    app.ui.selectedUid = next.uid;
    app.ui.hint = next.name + ' selected — click a target, or press F to strike Mara.';
    sfx.select();
    return;
  }
  if ((k === 'f' || k === 'F') && app.ui.selectedUid) tryAttack({ type: 'keeper' });
});

// --- loop ---------------------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  app.ui.time += dt;
  // animations ease back to rest
  for (const [uid, a] of app.ui.anim) {
    a.t += dt;
    const k = Math.max(0, 1 - dt * 7);
    if (a.dx) a.dx *= k;
    if (a.dy) a.dy *= k;
    if (a.flip !== undefined) a.flip = Math.min(1, (a.flip ?? 0) + dt * 3.2);
    if (a.t > 0.55 && Math.abs(a.dx || 0) < 1 && Math.abs(a.dy || 0) < 1) app.ui.anim.delete(uid);
  }
  for (const f of app.ui.floaters) f.t += dt;
  app.ui.floaters = app.ui.floaters.filter(f => f.t < 1.15);
  for (const p of app.ui.particles) {
    p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 190 * dt;
  }
  app.ui.particles = app.ui.particles.filter(p => p.t < p.life);
  if (app.ui.banner) {
    app.ui.banner.t += dt;
    if (app.ui.banner.t > 1.7) app.ui.banner = null;
  }
  if (app.screen === 'end' && app.state.winner === 'player' && Math.random() < 0.08) {
    burst(120 + Math.random() * 1040, 140 + Math.random() * 160,
      ['#ffd94d', '#ff5a3c', '#2ee6c8', '#ff7ab0'], 12, 170);
  }
  ctx.clearRect(0, 0, W, H);
  if (app.screen === 'title') drawTitle(ctx, app.ui);
  else if (app.screen === 'end') drawEnd(ctx, app.state, app.ui);
  else drawTable(ctx, app.state, app.ui);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
say('Emberfall Duels title screen. Press Enter to start.');
