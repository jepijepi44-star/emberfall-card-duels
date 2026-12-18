// Emberfall Duels — staged scenes for screenshots (?shot=cover|title|victory|defeat).
// Each scene is a real game state built through the same structures the rules
// use, frozen at a readable moment: a mid-duel table with both hands and both
// life totals, the title, and the win / loss screens.
import { createGame } from './world.js';
import { CARD_BY_ID } from './cards-data.js';

let uid = 9000;
function minion(cardId, { atk, hp, ready = true } = {}) {
  const c = CARD_BY_ID[cardId];
  return {
    uid: uid++, cardId, name: c.name, suit: c.suit, art: c.art, cost: c.cost,
    atk: atk ?? c.atk, hp: hp ?? c.hp, maxHp: c.hp, kw: [...c.kw],
    ready, justPlayed: false,
  };
}

function midDuel() {
  const s = createGame(7);
  s.turn = 6;
  s.active = 'player';
  s.player.life = 22;
  s.rival.life = 17;
  s.player.energy = 4; s.player.energyMax = 6;
  s.rival.energy = 0; s.rival.energyMax = 6;
  s.player.hand = ['emberfall-roc', 'fern-warden', 'brine-eel', 'pebble-imp'];
  s.rival.hand = ['deep-leviathan', 'ash-lancer', 'puddle-frog', 'granite-rhino'];
  s.player.board = [
    minion('hearth-bear', { hp: 3 }),
    minion('coal-sprite', { atk: 5 }), // kindled by the bear's ember suit-mate
    minion('willow-dancer', { atk: 7 }),
  ];
  s.rival.board = [
    minion('tide-turtle', { hp: 4 }),
    minion('briar-boar', { hp: 2 }),
    minion('moss-owl', {}),
  ];
  s.player.deck = s.player.deck.slice(0, 16);
  s.rival.deck = s.rival.deck.slice(0, 15);
  return s;
}

export function applyShot(name, app) {
  uid = 9000;
  if (name === 'title') {
    app.state = midDuel();
    app.screen = 'title';
    return;
  }
  if (name === 'victory' || name === 'defeat') {
    const s = midDuel();
    s.phase = 'over';
    s.turn = 11;
    if (name === 'victory') {
      s.winner = 'player'; s.player.life = 14; s.rival.life = 0;
      s.player.stats = { played: 13, damageDealt: 34, minionsLost: 5 };
      s.rival.stats = { played: 12, damageDealt: 19, minionsLost: 9 };
    } else {
      s.winner = 'rival'; s.player.life = 0; s.rival.life = 11;
      s.player.stats = { played: 11, damageDealt: 21, minionsLost: 9 };
      s.rival.stats = { played: 13, damageDealt: 33, minionsLost: 4 };
    }
    app.state = s;
    app.screen = 'end';
    // celebratory / sombre particles frozen mid-air for the still
    const colors = name === 'victory'
      ? ['#ffd94d', '#ff5a3c', '#2ee6c8', '#ff7ab0', '#2e9bff']
      : ['#5a5470', '#8b84a8', '#3c3752'];
    for (let i = 0; i < 90; i++) {
      app.ui.particles.push({
        x: (i * 137) % 1280, y: (i * 89) % 560, vx: 0, vy: 30,
        color: colors[i % colors.length], size: 4 + (i % 4),
        t: 0.2, life: 2.4, shape: i % 3 ? 'dot' : 'diamond',
      });
    }
    return;
  }
  // cover: mid-duel, an attacker selected so legal targets glow
  const s = midDuel();
  app.state = s;
  app.screen = 'play';
  app.ui.selectedUid = s.player.board[2].uid; // Willow Dancer ready to strike
  app.ui.hint = 'Willow Dancer selected — Mara\'s GUARD Turtle must be attacked first!';
  app.ui.floaters.push(
    { x: 510, y: 196, text: '-2', color: '#ff8a5c', t: 0.1, size: 36 },
    { x: 640, y: 392, text: 'KINDLED +2', color: '#ffd94d', t: 0.1, size: 24 },
  );
  for (let i = 0; i < 26; i++) {
    app.ui.particles.push({
      x: 560 + ((i * 53) % 180), y: 180 + ((i * 37) % 90), vx: 0, vy: -14,
      color: ['#ffd94d', '#ff5a3c', '#fff3cf'][i % 3], size: 3 + (i % 3),
      t: 0.15, life: 1.6, shape: i % 2 ? 'dot' : 'diamond',
    });
  }
}
