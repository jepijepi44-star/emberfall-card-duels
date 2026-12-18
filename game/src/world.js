// Emberfall Duels — pure rules + opponent AI. No DOM here, so the headless
// simulation imports this exact logic and plays thousands of full duels.
import { CARD_BY_ID, buildDeck } from './cards-data.js';

export const KEEPER_LIFE = 30;
export const BOARD_MAX = 5;
export const HAND_MAX = 7;
export const ENERGY_CAP = 8;

// Small deterministic RNG (mulberry32) so ?seed= reproduces a duel exactly.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let nextUid = 1;
function makeMinion(cardId) {
  const c = CARD_BY_ID[cardId];
  return {
    uid: nextUid++, cardId, name: c.name, suit: c.suit, art: c.art,
    cost: c.cost, atk: c.atk, hp: c.hp, maxHp: c.hp,
    kw: [...c.kw], ready: c.kw.includes('swift'), justPlayed: true,
  };
}

function makeSide(rng, name, title) {
  return {
    name, title, life: KEEPER_LIFE, maxLife: KEEPER_LIFE,
    deck: buildDeck(rng), hand: [], board: [],
    energy: 0, energyMax: 1, fatigue: 0,
    stats: { played: 0, damageDealt: 0, minionsLost: 0 },
  };
}

export function createGame(seed = 1) {
  nextUid = 1;
  const rng = makeRng(seed);
  const player = makeSide(rng, 'You', 'Lantern-Keeper of the East Stall');
  const rival = makeSide(rng, 'Mara Vane', 'Lantern-Keeper of the West Stall');
  // Opening hands; the rival (second player) draws one extra card as compensation.
  for (let i = 0; i < 4; i++) player.hand.push(player.deck.pop());
  for (let i = 0; i < 5; i++) rival.hand.push(rival.deck.pop());
  const state = {
    seed, rng, turn: 1, active: 'player', phase: 'play', // play | over
    winner: null, player, rival, log: [], lastEvents: [],
  };
  startTurn(state, 'player', true);
  return state;
}

export const other = side => (side === 'player' ? 'rival' : 'player');

function draw(state, side, events) {
  const s = state[side];
  if (s.deck.length === 0) {
    s.fatigue += 2;
    s.life -= s.fatigue;
    events.push({ type: 'fatigue', side, amount: s.fatigue });
    return;
  }
  const id = s.deck.pop();
  if (s.hand.length >= HAND_MAX) events.push({ type: 'burn', side, cardId: id });
  else { s.hand.push(id); events.push({ type: 'draw', side, cardId: id }); }
}

export function startTurn(state, side, first = false) {
  const s = state[side];
  const events = [];
  s.energyMax = Math.min(ENERGY_CAP, s.energyMax + (first ? 1 : 1));
  if (first) s.energyMax = 2;
  s.energy = s.energyMax;
  for (const m of s.board) { m.ready = true; m.justPlayed = false; }
  if (!first) draw(state, side, events);
  // Escalating night pressure: from round 16 the market lamps gutter and both
  // keepers lose 1 life at the start of their turn, so duels always resolve.
  if (state.turn >= 16) {
    s.life -= 1;
    events.push({ type: 'gutter', side, amount: 1 });
  }
  checkEnd(state);
  return events;
}

export function endTurn(state) {
  if (state.phase !== 'play') return [];
  const next = other(state.active);
  if (next === 'player') state.turn += 1;
  state.active = next;
  // The rival's opening turn mirrors the player's: no draw (her extra opening
  // card is the compensation), same 2 starting energy.
  const rivalOpening = next === 'rival' && !state.rivalStarted;
  if (next === 'rival') state.rivalStarted = true;
  return startTurn(state, next, rivalOpening);
}

export function canPlay(state, side, handIndex) {
  const s = state[side];
  const id = s.hand[handIndex];
  if (!id || state.phase !== 'play' || state.active !== side) return false;
  return CARD_BY_ID[id].cost <= s.energy && s.board.length < BOARD_MAX;
}

export function playCard(state, side, handIndex) {
  if (!canPlay(state, side, handIndex)) return null;
  const s = state[side];
  const foe = state[other(side)];
  const [id] = s.hand.splice(handIndex, 1);
  const card = CARD_BY_ID[id];
  s.energy -= card.cost;
  const m = makeMinion(id);
  const events = [{ type: 'play', side, uid: m.uid, cardId: id }];
  // Kindled: a suit-mate already standing feeds the newcomer +2 attack.
  if (m.kw.includes('kindled') && s.board.some(b => b.suit === m.suit)) {
    m.atk += 2;
    events.push({ type: 'kindled', side, uid: m.uid, amount: 2 });
  }
  s.board.push(m);
  s.stats.played += 1;
  for (const kw of m.kw) {
    if (kw.startsWith('mend')) {
      const heal = Math.min(Number(kw.slice(4)), s.maxLife - s.life);
      s.life += heal;
      events.push({ type: 'mend', side, uid: m.uid, amount: heal });
    }
    if (kw.startsWith('spark')) {
      const dmg = Number(kw.slice(5));
      foe.life -= dmg;
      s.stats.damageDealt += dmg;
      events.push({ type: 'spark', side, uid: m.uid, amount: dmg });
    }
  }
  checkEnd(state);
  state.lastEvents = events;
  return events;
}

export function legalTargets(state, side) {
  const foe = state[other(side)];
  const guards = foe.board.filter(m => m.kw.includes('guard'));
  if (guards.length) return guards.map(m => ({ type: 'minion', uid: m.uid }));
  return [...foe.board.map(m => ({ type: 'minion', uid: m.uid })), { type: 'keeper' }];
}

export function attack(state, side, attackerUid, target) {
  if (state.phase !== 'play' || state.active !== side) return null;
  const s = state[side];
  const foe = state[other(side)];
  const atk = s.board.find(m => m.uid === attackerUid);
  if (!atk || !atk.ready || atk.atk <= 0) return null;
  const legal = legalTargets(state, side);
  const ok = legal.some(t => t.type === target.type && t.uid === target.uid);
  if (!ok) return null;
  atk.ready = false;
  const events = [{ type: 'attack', side, uid: atk.uid, target }];
  if (target.type === 'keeper') {
    foe.life -= atk.atk;
    s.stats.damageDealt += atk.atk;
    events.push({ type: 'keeperHit', side: other(side), amount: atk.atk, byUid: atk.uid });
  } else {
    const def = foe.board.find(m => m.uid === target.uid);
    const excess = Math.max(0, atk.atk - def.hp);
    def.hp -= atk.atk;
    atk.hp -= def.atk; // defenders strike back
    events.push({ type: 'minionHit', side: other(side), uid: def.uid, amount: atk.atk, byUid: atk.uid });
    events.push({ type: 'minionHit', side, uid: atk.uid, amount: def.atk, byUid: def.uid });
    if (excess > 0 && atk.kw.includes('pierce')) {
      foe.life -= excess;
      s.stats.damageDealt += excess;
      events.push({ type: 'pierce', side: other(side), amount: excess, byUid: atk.uid });
    }
  }
  sweepDead(state, events);
  checkEnd(state);
  state.lastEvents = events;
  return events;
}

function sweepDead(state, events) {
  for (const side of ['player', 'rival']) {
    const s = state[side];
    for (const m of [...s.board]) {
      if (m.hp <= 0) {
        s.board.splice(s.board.indexOf(m), 1);
        s.stats.minionsLost += 1;
        events.push({ type: 'death', side, uid: m.uid, cardId: m.cardId });
      }
    }
  }
}

function checkEnd(state) {
  if (state.phase === 'over') return;
  if (state.rival.life <= 0 && state.player.life > 0) { state.winner = 'player'; state.phase = 'over'; }
  else if (state.player.life <= 0 && state.rival.life > 0) { state.winner = 'rival'; state.phase = 'over'; }
  else if (state.player.life <= 0 && state.rival.life <= 0) {
    state.winner = state.player.life >= state.rival.life ? 'player' : 'rival';
    state.phase = 'over';
  }
}

// --- Rival AI -------------------------------------------------------------
// Greedy but readable: develops its board, takes favourable trades, respects
// Guard, goes for lethal, and its plan is telegraphed to the player each turn.
function cardValue(c) {
  let v = c.atk * 1.15 + c.hp + c.cost * 0.4;
  if (c.kw.includes('guard')) v += 1.6;
  if (c.kw.includes('swift')) v += 1.2;
  if (c.kw.includes('pierce')) v += 0.8;
  if (c.kw.includes('kindled')) v += 0.7;
  for (const kw of c.kw) {
    if (kw.startsWith('mend')) v += Number(kw.slice(4)) * 0.5;
    if (kw.startsWith('spark')) v += Number(kw.slice(5)) * 0.9;
  }
  return v;
}

export function aiPlayPhase(state, side) {
  const s = state[side];
  const all = [];
  let guard = 0;
  while (state.phase === 'play' && guard++ < 12) {
    let best = -1, bestScore = 0;
    s.hand.forEach((id, i) => {
      if (!canPlay(state, side, i)) return;
      const c = CARD_BY_ID[id];
      let score = cardValue(c) - c.cost * 0.55;
      if (c.kw.includes('kindled') && s.board.some(b => b.suit === c.suit)) score += 2.2;
      if (c.kw.some(k => k.startsWith('mend')) && s.life > 24) score -= 1.5;
      if (score > bestScore) { bestScore = score; best = i; }
    });
    if (best < 0) break;
    const ev = playCard(state, side, best);
    if (!ev) break;
    all.push(...ev);
  }
  return all;
}

export function aiAttackPhase(state, side) {
  const s = state[side];
  const foe = state[other(side)];
  const all = [];
  let guard = 0;
  while (state.phase === 'play' && guard++ < 12) {
    const ready = s.board.filter(m => m.ready && m.atk > 0)
      .sort((a, b) => b.atk - a.atk);
    if (!ready.length) break;
    const m = ready[0];
    const targets = legalTargets(state, side);
    const minionTargets = targets.filter(t => t.type === 'minion')
      .map(t => foe.board.find(b => b.uid === t.uid)).filter(Boolean);
    const faceLegal = targets.some(t => t.type === 'keeper');
    let target = null;
    const totalReady = ready.reduce((n, x) => n + x.atk, 0);
    if (faceLegal && totalReady >= foe.life) {
      target = { type: 'keeper' }; // lethal: everyone goes face
    } else {
      // Best trade: kill something valuable and survive, or remove a Guard.
      let bestScore = -Infinity;
      for (const def of minionTargets) {
        let score = -1;
        if (m.atk >= def.hp) score = def.atk * 1.4 + def.hp * 0.4 + (def.kw.includes('guard') ? 2.5 : 0);
        if (def.atk >= m.hp) score -= m.atk * 0.9; // dying in the trade costs
        if (m.kw.includes('pierce') && m.atk > def.hp) score += (m.atk - def.hp) * 1.1;
        if (score > bestScore) { bestScore = score; target = { type: 'minion', uid: def.uid }; }
      }
      // Prefer face damage unless a trade is clearly good or Guard forces it.
      // Threshold tuned by 1,000-game AI-vs-AI sims: first player ~56%, ~11 rounds.
      if (faceLegal && bestScore < 2.0) target = { type: 'keeper' };
      if (!target && faceLegal) target = { type: 'keeper' };
      if (!target && minionTargets.length) target = { type: 'minion', uid: minionTargets[0].uid };
    }
    if (!target) { m.ready = false; continue; }
    const ev = attack(state, side, m.uid, target);
    if (!ev) { m.ready = false; continue; }
    all.push(...ev);
  }
  return all;
}

// One full AI turn (used by the rival in-game and by both sides in simulation).
export function aiTakeTurn(state, side) {
  const events = [...aiPlayPhase(state, side), ...aiAttackPhase(state, side)];
  if (state.phase === 'play') events.push(...endTurn(state));
  return events;
}

// The telegraph shown during the player's turn: Mara's readable intention,
// computed from her board + hand so the player can counter it (play a Guard,
// trade first, or race her).
export function rivalIntent(state) {
  const r = state.rival, p = state.player;
  if (state.phase !== 'play') return '';
  const boardAtk = r.board.reduce((n, m) => n + m.atk, 0);
  const hasGuard = p.board.some(m => m.kw.includes('guard'));
  if (!hasGuard && boardAtk >= p.life && boardAtk > 0)
    return '⚠ Mara plans a LETHAL strike — play a GUARD or heal!';
  const bigInHand = r.hand.map(id => CARD_BY_ID[id])
    .filter(c => c.cost <= r.energyMax + 1).sort((a, b) => b.cost - a.cost)[0];
  if (hasGuard && boardAtk > 0)
    return 'Mara will strike your GUARD with ' + boardAtk + ' attack — mend or reinforce it.';
  if (bigInHand && bigInHand.cost >= 5)
    return 'Mara is saving for ' + bigInHand.name + ' (' + bigInHand.atk + '/' + bigInHand.hp + ') — race her or hold a trade.';
  if (boardAtk >= 6)
    return 'Mara will hit your keeper for about ' + boardAtk + ' — a GUARD would blunt it.';
  if (r.board.length === 0)
    return 'Mara\'s board is empty — press your advantage now.';
  return 'Mara will develop her board and trade — keep a suit-mate for KINDLED.';
}
