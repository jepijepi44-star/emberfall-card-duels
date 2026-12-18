// Emberfall Duels — canvas renderer. One job: draw the night-market table,
// both keepers, both hands, the board, and the title / victory / defeat
// screens. Layout rectangles are computed here and shared with input handling
// so what you see is exactly what you can click.
import { CARD_BY_ID, SUITS, keywordLabel } from './cards-data.js';
import { rivalIntent, legalTargets, BOARD_MAX } from './world.js';

export const W = 1280;
export const H = 720;

const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

export function computeLayout(state) {
  const oppHand = state.rival.hand.map((_, i) => ({ x: 322 + i * 84, y: 8, w: 78, h: 106, i }));
  const handW = 140, handH = 200;
  const n = state.player.hand.length;
  const step = n > 5 ? Math.min(148, (760 - handW) / Math.max(1, n - 1)) : 150;
  const handStart = 640 - ((n - 1) * step + handW) / 2;
  const playerHand = state.player.hand.map((_, i) => ({ x: handStart + i * step, y: 508, w: handW, h: handH, i }));
  const boardRow = (count, y, centerOn = count) => {
    const w = 118, h = 148, s = 130;
    const start = 640 - ((Math.max(1, centerOn) - 1) * s + w) / 2;
    return Array.from({ length: count }, (_, i) => ({ x: start + i * s, y, w, h, i }));
  };
  return {
    oppHand, playerHand,
    oppBoard: boardRow(state.rival.board.length, 128),
    playerBoard: boardRow(state.player.board.length, 312),
    oppSlots: boardRow(BOARD_MAX, 128, BOARD_MAX),
    playerSlots: boardRow(BOARD_MAX, 312, BOARD_MAX),
    oppKeeper: { x: 18, y: 10, w: 286, h: 106 },
    playerKeeper: { x: 18, y: 508, w: 240, h: 200 },
    endTurn: { x: 1086, y: 548, w: 176, h: 84 },
    playButton: { x: 490, y: 560, w: 300, h: 76 },
    rematchButton: { x: 490, y: 566, w: 300, h: 72 },
  };
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'center', weight = 800) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function wrapText(ctx, str, x, y, maxW, size, color, lineH, align = 'left') {
  ctx.font = `700 ${size}px ${FONT}`;
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = word; }
    else line = test;
  }
  if (line) lines.push(line);
  lines.slice(0, 3).forEach((l, i) => text(ctx, l, x, y + i * lineH, size, color, align, 700));
  return lines.length;
}

// Suit glyphs: shape carries the meaning as much as colour does.
export function drawSuitShape(ctx, shape, cx, cy, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  if (shape === 'triangle') {
    ctx.moveTo(cx, cy - s); ctx.lineTo(cx + s * 0.92, cy + s * 0.78); ctx.lineTo(cx - s * 0.92, cy + s * 0.78);
  } else if (shape === 'diamond') {
    ctx.moveTo(cx, cy - s); ctx.lineTo(cx + s * 0.72, cy); ctx.lineTo(cx, cy + s); ctx.lineTo(cx - s * 0.72, cy);
  } else if (shape === 'drop') {
    ctx.moveTo(cx, cy - s);
    ctx.bezierCurveTo(cx + s * 0.85, cy + s * 0.1, cx + s * 0.62, cy + s * 0.95, cx, cy + s * 0.95);
    ctx.bezierCurveTo(cx - s * 0.62, cy + s * 0.95, cx - s * 0.85, cy + s * 0.1, cx, cy - s);
  } else { // crescent
    ctx.arc(cx, cy, s, Math.PI * 0.32, Math.PI * 1.68);
    ctx.arc(cx + s * 0.45, cy, s * 0.78, Math.PI * 1.55, Math.PI * 0.45, true);
  }
  ctx.closePath();
  ctx.fill();
}

function drawHeart(ctx, cx, cy, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.85);
  ctx.bezierCurveTo(cx - s * 1.25, cy - s * 0.1, cx - s * 0.72, cy - s * 1.05, cx, cy - s * 0.38);
  ctx.bezierCurveTo(cx + s * 0.72, cy - s * 1.05, cx + s * 1.25, cy - s * 0.1, cx, cy + s * 0.85);
  ctx.fill();
}

// Stylised flat creature portraits, drawn from primitives in suit colours.
function drawCreature(ctx, kind, cx, cy, s, suit) {
  const { color, dark, light } = suit;
  ctx.save();
  ctx.translate(cx, cy);
  // ears / horns / fins behind the head
  ctx.fillStyle = dark;
  const ear = (x, y, w, h, flip) => {
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x + flip * w, y - h); ctx.lineTo(x + flip * w * 0.2, y + h * 0.25);
    ctx.closePath(); ctx.fill();
  };
  if (kind === 'fox' || kind === 'owl' || kind === 'imp' || kind === 'moth') {
    ear(-s * 0.42, -s * 0.42, s * 0.34, s * 0.55, -1);
    ear(s * 0.42, -s * 0.42, s * 0.34, s * 0.55, 1);
  } else if (kind === 'stag' || kind === 'treant') {
    ctx.strokeStyle = dark; ctx.lineWidth = s * 0.13; ctx.lineCap = 'round';
    for (const f of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(f * s * 0.3, -s * 0.55);
      ctx.lineTo(f * s * 0.62, -s * 1.0);
      ctx.moveTo(f * s * 0.48, -s * 0.8); ctx.lineTo(f * s * 0.85, -s * 0.85);
      ctx.stroke();
    }
  } else if (kind === 'crab') {
    for (const f of [-1, 1]) {
      ctx.beginPath(); ctx.arc(f * s * 0.85, -s * 0.25, s * 0.34, 0, Math.PI * 2); ctx.fill();
    }
  } else if (kind === 'eel' || kind === 'heron' || kind === 'roc') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.2, -s * 0.55); ctx.lineTo(-s * 0.95, -s * 0.95); ctx.lineTo(-s * 0.55, -s * 0.2);
    ctx.moveTo(s * 0.2, -s * 0.55); ctx.lineTo(s * 0.95, -s * 0.95); ctx.lineTo(s * 0.55, -s * 0.2);
    ctx.fill();
  }
  if (kind === 'turtle' || kind === 'golem') {
    ctx.fillStyle = dark;
    rr(ctx, -s * 0.95, -s * 0.15, s * 1.9, s * 0.95, s * 0.4); ctx.fill();
    ctx.fillStyle = color;
    rr(ctx, -s * 0.78, -s * 0.02, s * 1.56, s * 0.66, s * 0.3); ctx.fill();
  }
  // head / body
  const grad = ctx.createLinearGradient(0, -s, 0, s);
  grad.addColorStop(0, light); grad.addColorStop(0.45, color); grad.addColorStop(1, dark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  if (kind === 'sprite' || kind === 'moth') {
    ctx.ellipse(0, 0, s * 0.52, s * 0.78, 0, 0, Math.PI * 2);
  } else if (kind === 'frog') {
    ctx.ellipse(0, s * 0.12, s * 0.85, s * 0.62, 0, 0, Math.PI * 2);
  } else {
    ctx.ellipse(0, 0, s * 0.72, s * 0.66, 0, 0, Math.PI * 2);
  }
  ctx.fill();
  // muzzle / belly
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.ellipse(0, s * 0.34, s * 0.36, s * 0.26, 0, 0, Math.PI * 2); ctx.fill();
  // eyes
  const eyeY = kind === 'frog' ? -s * 0.42 : -s * 0.14;
  for (const f of [-1, 1]) {
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(f * s * 0.3, eyeY, s * 0.17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1b1426';
    ctx.beginPath(); ctx.arc(f * s * 0.3, eyeY, s * 0.085, 0, Math.PI * 2); ctx.fill();
  }
  // beak / nose / mouth
  ctx.fillStyle = dark;
  if (kind === 'owl' || kind === 'heron' || kind === 'roc') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.14, s * 0.08); ctx.lineTo(s * 0.14, s * 0.08); ctx.lineTo(0, s * 0.34);
    ctx.closePath(); ctx.fill();
  } else {
    ctx.beginPath(); ctx.arc(0, s * 0.24, s * 0.09, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = dark; ctx.lineWidth = Math.max(2, s * 0.05); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, s * 0.3, s * 0.2, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
  }
  ctx.restore();
}

const KW_ICON = { guard: '🛡', swift: '⚡', kindled: '🔥', pierce: '➤' };

function keywordShort(kw) {
  if (kw.startsWith('mend')) return '✚ MEND ' + kw.slice(4);
  if (kw.startsWith('spark')) return '✦ SPARK ' + kw.slice(5);
  return (KW_ICON[kw] || '') + ' ' + kw.toUpperCase();
}

// Draws one card. `card` is a catalogue entry; `minion` (optional) overrides
// attack/health with live values and adds ready/damaged state.
export function drawCard(ctx, x, y, w, h, card, opts = {}) {
  const suit = SUITS[card.suit];
  const atk = opts.minion ? opts.minion.atk : card.atk;
  const hp = opts.minion ? opts.minion.hp : card.hp;
  const big = w >= 130;
  ctx.save();
  if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
  if (opts.flip) { ctx.translate(x + w / 2, 0); ctx.scale(opts.flip, 1); ctx.translate(-(x + w / 2), 0); }
  // shadow + frame
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  rr(ctx, x + 3, y + 5, w, h, 12); ctx.fill();
  const frame = ctx.createLinearGradient(x, y, x, y + h);
  frame.addColorStop(0, suit.light); frame.addColorStop(0.18, '#fff8ec'); frame.addColorStop(1, '#f3e3c2');
  ctx.fillStyle = frame;
  rr(ctx, x, y, w, h, 12); ctx.fill();
  ctx.lineWidth = opts.selected ? 5 : 3;
  ctx.strokeStyle = opts.selected ? '#ffd94d' : suit.dark;
  rr(ctx, x, y, w, h, 12); ctx.stroke();
  if (opts.readyGlow) {
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(120,255,150,0.9)';
    rr(ctx, x - 3, y - 3, w + 6, h + 6, 14); ctx.stroke();
  }
  if (opts.targetGlow) {
    ctx.lineWidth = 4; ctx.strokeStyle = opts.pulse ? '#ff4040' : '#ff8a5c';
    rr(ctx, x - 4, y - 4, w + 8, h + 8, 15); ctx.stroke();
  }
  // name banner — font shrinks to fit between the cost gem and suit chip;
  // mini cards (Mara's hand) show the first word only.
  const mini = w < 90;
  ctx.fillStyle = suit.dark;
  rr(ctx, x + 4, y + 4, w - 8, big ? 30 : 24, 8); ctx.fill();
  const displayName = mini ? card.name.split(' ')[0] : card.name;
  let nameSize = big ? 17 : 13.5;
  ctx.font = `800 ${nameSize}px ${FONT}`;
  const nameMax = w - (big ? 70 : 66);
  while (ctx.measureText(displayName).width > nameMax && nameSize > 7.5) {
    nameSize -= 0.5;
    ctx.font = `800 ${nameSize}px ${FONT}`;
  }
  if (mini) drawSuitShape(ctx, suit.shape, x + w / 2 + 6, y + 16, 8, '#ffffff');
  else text(ctx, displayName, x + w / 2 + 4, y + (big ? 20 : 17), nameSize, '#ffffff');
  // art window
  const artY = y + (big ? 40 : 32), artH = h * (big ? 0.37 : 0.42);
  const sky = ctx.createLinearGradient(x, artY, x, artY + artH);
  sky.addColorStop(0, '#241a3d'); sky.addColorStop(1, suit.dark);
  ctx.fillStyle = sky;
  rr(ctx, x + 7, artY, w - 14, artH, 8); ctx.fill();
  // moon + suit emblem behind creature
  ctx.fillStyle = 'rgba(255,240,200,0.9)';
  ctx.beginPath(); ctx.arc(x + w - 26, artY + 18, 9, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = (opts.alpha ?? 1) * 0.35;
  drawSuitShape(ctx, suit.shape, x + w / 2, artY + artH / 2, artH * 0.42, suit.color);
  ctx.globalAlpha = opts.alpha ?? 1;
  drawCreature(ctx, card.art, x + w / 2, artY + artH / 2 + 4, artH * 0.34, suit);
  // cost gem (top-left, overlapping banner)
  const gemR = big ? 17 : 14;
  ctx.fillStyle = '#173a6e';
  ctx.beginPath(); ctx.arc(x + gemR + 2, y + gemR + 2, gemR, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#9fd0ff'; ctx.stroke();
  text(ctx, String(card.cost), x + gemR + 2, y + gemR + 3, big ? 22 : 18, '#ffffff');
  // suit shape chip (top-right)
  ctx.fillStyle = '#fff8ec';
  ctx.beginPath(); ctx.arc(x + w - 16, y + (big ? 19 : 16), big ? 13 : 11, 0, Math.PI * 2); ctx.fill();
  drawSuitShape(ctx, suit.shape, x + w - 16, y + (big ? 19 : 16), big ? 8 : 7, suit.color);
  // keyword lines (kept clear of the stat discs below)
  const kwY = artY + artH + (big ? 16 : 11);
  if (!mini) {
    card.kw.slice(0, 2).forEach((kw, i) => {
      text(ctx, keywordShort(kw), x + w / 2, kwY + i * (big ? 19 : 13), big ? 15 : 11, suit.dark);
    });
    if (big && card.kw.length === 0) text(ctx, suit.name.toUpperCase(), x + w / 2, kwY, 13, suit.dark);
  } else if (card.kw.length) {
    text(ctx, keywordShort(card.kw[0]).split(' ')[0], x + w / 2, kwY, 13, suit.dark);
  }
  // attack (bottom-left, sword disc) and health (bottom-right, heart disc)
  const discR = big ? 21 : 16;
  ctx.fillStyle = '#b32318';
  ctx.beginPath(); ctx.arc(x + discR + 3, y + h - discR - 3, discR, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#ffd9c9'; ctx.stroke();
  text(ctx, '⚔' + atk, x + discR + 3, y + h - discR - 2, big ? 21 : 18, '#ffffff');
  const hurt = opts.minion && hp < opts.minion.maxHp;
  ctx.fillStyle = hurt ? '#8f1d5c' : '#1d7a3a';
  ctx.beginPath(); ctx.arc(x + w - discR - 3, y + h - discR - 3, discR, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#d8f7df'; ctx.stroke();
  text(ctx, '♥' + hp, x + w - discR - 3, y + h - discR - 2, big ? 21 : 18, '#ffffff');
  if (opts.dim) { ctx.fillStyle = 'rgba(20,16,40,0.45)'; rr(ctx, x, y, w, h, 12); ctx.fill(); }
  if (opts.sleeping) text(ctx, '💤', x + w / 2, y + h - 14, 20, '#ffffff');
  ctx.restore();
}

function drawCardBack(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(ctx, x + 3, y + 5, w, h, 12); ctx.fill();
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, '#3b2a63'); g.addColorStop(1, '#1d1440');
  ctx.fillStyle = g; rr(ctx, x, y, w, h, 12); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#c9a44d'; rr(ctx, x, y, w, h, 12); ctx.stroke();
  ctx.strokeStyle = 'rgba(201,164,77,0.55)'; ctx.lineWidth = 2;
  rr(ctx, x + 7, y + 7, w - 14, h - 14, 9); ctx.stroke();
  // lantern emblem
  ctx.fillStyle = '#ffb02e';
  ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, w * 0.2, h * 0.24, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff3cf';
  ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, w * 0.1, h * 0.14, 0, 0, Math.PI * 2); ctx.fill();
  text(ctx, 'EMBERFALL', x + w / 2, y + h - 16, 10, '#c9a44d');
}

function drawKeeper(ctx, rect, side, opts = {}) {
  const { x, y, w, h } = rect;
  const isPlayer = opts.isPlayer;
  ctx.save();
  ctx.fillStyle = 'rgba(10,8,28,0.72)';
  rr(ctx, x, y, w, h, 16); ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = opts.targetGlow ? '#ff4040' : (isPlayer ? '#2ee6c8' : '#ff7ab0');
  rr(ctx, x, y, w, h, 16); ctx.stroke();
  // hooded keeper portrait
  const cx = x + 52, cy = h > 140 ? y + 70 : y + h / 2, r = Math.min(46, h / 2 - 8);
  const hood = isPlayer ? '#0f766e' : '#7e1d52';
  ctx.fillStyle = hood;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = isPlayer ? '#14b8a6' : '#c2186b';
  ctx.beginPath(); ctx.arc(cx, cy - r * 0.12, r * 0.82, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#ffd9b3';
  ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.08, r * 0.52, r * 0.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#241a2e';
  for (const f of [-1, 1]) { ctx.beginPath(); ctx.arc(cx + f * r * 0.2, cy, r * 0.07, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = '#8a4b2a'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(cx, cy + r * 0.22, r * 0.2, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
  // lantern in hand
  ctx.fillStyle = '#ffb02e';
  ctx.beginPath(); ctx.ellipse(cx + r * 0.78, cy + r * 0.55, r * 0.22, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff3cf';
  ctx.beginPath(); ctx.ellipse(cx + r * 0.78, cy + r * 0.55, r * 0.11, r * 0.17, 0, 0, Math.PI * 2); ctx.fill();
  // name + huge life total (life block sits in the upper half on tall panels,
  // leaving room for the energy pips the table draws underneath)
  const tx = x + 108;
  const lifeY = h > 140 ? y + 74 : y + h / 2 + 10;
  text(ctx, side.name.toUpperCase(), tx, y + 24, 19, '#ffffff', 'left');
  drawHeart(ctx, tx + 15, lifeY - 2, 16, '#ff3b57');
  text(ctx, String(Math.max(0, side.life)), tx + 40, lifeY, 44, '#ffffff', 'left');
  const lifeW = String(Math.max(0, side.life)).length > 1 ? 58 : 32;
  if (tx + 40 + lifeW + 42 < x + w) text(ctx, 'LIFE', tx + 44 + lifeW, lifeY + 8, 13, '#ffb3c2', 'left');
  text(ctx, '🂠 ' + side.deck.length + ' in deck', tx, h > 140 ? y + 112 : y + h - 16, 14, '#cfc6ff', 'left', 700);
  ctx.restore();
}

// --- Background: night market, lantern strings, wooden table ---------------
function drawBackground(ctx, time, withTable = true) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#171233'); sky.addColorStop(0.55, '#2b1b4d'); sky.addColorStop(1, '#3d1f3a');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  // stars
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 70; i++) {
    const sx = (i * 173) % W, sy = (i * 97) % 300;
    ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(time * 0.7 + i));
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  // moon
  ctx.fillStyle = '#ffeec2';
  ctx.beginPath(); ctx.arc(1210, 52, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1d1540';
  ctx.beginPath(); ctx.arc(1196, 44, 26, 0, Math.PI * 2); ctx.fill();
  // lantern strings
  const lanternColors = ['#ff5a3c', '#ffb02e', '#2ee6c8', '#ff7ab0', '#2e9bff'];
  for (let row = 0; row < 2; row++) {
    const yBase = 26 + row * 44;
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 32) {
      const y = yBase + Math.sin((x / W) * Math.PI * 3 + row) * 10;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
    for (let i = 0; i < 13; i++) {
      const x = 50 + i * 98 + row * 44;
      const y = yBase + Math.sin((x / W) * Math.PI * 3 + row) * 10 + 14;
      const c = lanternColors[(i + row * 2) % lanternColors.length];
      const glow = ctx.createRadialGradient(x, y, 2, x, y, 26);
      glow.addColorStop(0, c); glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.5; ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(x, y, 26, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1; ctx.fillStyle = c;
      ctx.beginPath(); ctx.ellipse(x, y, 10, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath(); ctx.ellipse(x, y, 4.5, 7, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (!withTable) return;
  // table + felt mat
  const wood = ctx.createLinearGradient(0, 118, 0, 500);
  wood.addColorStop(0, '#6b4226'); wood.addColorStop(1, '#4a2c17');
  ctx.fillStyle = wood; rr(ctx, 250, 118, 780, 384, 22); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2;
  for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo(258, 118 + i * 64); ctx.lineTo(1022, 118 + i * 64); ctx.stroke(); }
  const felt = ctx.createLinearGradient(0, 126, 0, 494);
  felt.addColorStop(0, '#1d3a5f'); felt.addColorStop(0.5, '#17304f'); felt.addColorStop(1, '#1a3d33');
  ctx.fillStyle = felt; rr(ctx, 262, 126, 756, 368, 18); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#c9a44d'; rr(ctx, 262, 126, 756, 368, 18); ctx.stroke();
}

function drawSlots(ctx, slots, label) {
  if (!label) return; // minions centre themselves; slots only guide an empty board
  for (const s of slots) {
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    rr(ctx, s.x, s.y, s.w, s.h, 12); ctx.fill();
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 2;
    rr(ctx, s.x, s.y, s.w, s.h, 12); ctx.stroke();
    ctx.setLineDash([]);
  }
  text(ctx, label, 640, slots[0].y + slots[0].h / 2, 15, 'rgba(255,255,255,0.28)');
}

function drawButton(ctx, rect, label, sub, enabled = true, hover = false) {
  const g = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
  if (enabled) { g.addColorStop(0, hover ? '#ffd94d' : '#ffb02e'); g.addColorStop(1, '#e07b1f'); }
  else { g.addColorStop(0, '#5a5470'); g.addColorStop(1, '#3c3752'); }
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(ctx, rect.x + 3, rect.y + 5, rect.w, rect.h, 16); ctx.fill();
  ctx.fillStyle = g; rr(ctx, rect.x, rect.y, rect.w, rect.h, 16); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = enabled ? '#fff3cf' : '#8b84a8';
  rr(ctx, rect.x, rect.y, rect.w, rect.h, 16); ctx.stroke();
  text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 - (sub ? 13 : 0), 27, enabled ? '#3a1c00' : '#cfc6ff');
  if (sub) text(ctx, sub, rect.x + rect.w / 2, rect.y + rect.h / 2 + 20, 15, enabled ? '#6b3a00' : '#a99fd0', 'center', 700);
}

// --- Main duel table ---------------------------------------------------------
export function drawTable(ctx, state, ui) {
  const L = computeLayout(state);
  drawBackground(ctx, ui.time);
  const pulse = Math.sin(ui.time * 6) > 0;
  // deck piles at the table edges + faint suit emblems on the felt
  drawCardBack(ctx, 284, 150, 66, 92);
  text(ctx, 'MARA DECK', 317, 256, 12, 'rgba(255,255,255,0.55)');
  text(ctx, String(state.rival.deck.length) + ' cards', 317, 272, 12, 'rgba(255,255,255,0.55)');
  drawCardBack(ctx, 930, 368, 66, 92);
  text(ctx, 'YOUR DECK', 963, 350, 12, 'rgba(255,255,255,0.55)');
  text(ctx, String(state.player.deck.length) + ' cards', 963, 476, 12, 'rgba(255,255,255,0.55)');
  ctx.globalAlpha = 0.10;
  drawSuitShape(ctx, 'triangle', 330, 410, 34, '#ff5a3c');
  drawSuitShape(ctx, 'drop', 950, 200, 30, '#2e9bff');
  drawSuitShape(ctx, 'crescent', 330, 330, 26, '#3ecf6e');
  drawSuitShape(ctx, 'diamond', 950, 285, 26, '#ffb02e');
  ctx.globalAlpha = 1;

  // opponent keeper + hand (face-up small: you can read her options)
  const targets = ui.selectedUid ? legalTargets(state, 'player') : [];
  const keeperTarget = targets.some(t => t.type === 'keeper');
  drawKeeper(ctx, L.oppKeeper, state.rival, { isPlayer: false, targetGlow: keeperTarget && pulse });
  if (state.rival.hand.length) {
    const labelX = 322 + (state.rival.hand.length * 84 - 6) / 2;
    ctx.fillStyle = 'rgba(46,10,38,0.9)';
    rr(ctx, labelX - 62, 96, 124, 22, 11); ctx.fill();
    text(ctx, 'MARA\'S HAND', labelX, 108, 13, '#ffb3d9');
  }
  state.rival.hand.forEach((id, i) => {
    const r = L.oppHand[i];
    drawCard(ctx, r.x, r.y, r.w, r.h, CARD_BY_ID[id], { alpha: 0.96 });
  });
  // intent banner
  ctx.fillStyle = 'rgba(46,10,38,0.85)';
  rr(ctx, 768, 10, 494, 100, 14); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#ff7ab0'; rr(ctx, 768, 10, 494, 100, 14); ctx.stroke();
  text(ctx, '👁 MARA\'S INTENT', 786, 30, 16, '#ff9ec7', 'left');
  wrapText(ctx, rivalIntent(state), 786, 58, 460, 17.5, '#ffffff', 21);

  // board
  drawSlots(ctx, L.oppSlots, state.rival.board.length ? '' : 'MARA\'S BOARD');
  drawSlots(ctx, L.playerSlots, state.player.board.length ? '' : 'YOUR BOARD — play cards here');
  const drawBoardSide = (board, rects, side) => {
    board.forEach((m, i) => {
      const r = rects[i];
      const a = ui.anim.get(m.uid) || {};
      const isTarget = targets.some(t => t.type === 'minion' && t.uid === m.uid);
      drawCard(ctx, r.x + (a.dx || 0), r.y + (a.dy || 0), r.w, r.h, CARD_BY_ID[m.cardId], {
        minion: m,
        selected: ui.selectedUid === m.uid,
        readyGlow: side === 'player' && m.ready && state.active === 'player' && !ui.busy,
        targetGlow: isTarget,
        pulse,
        sleeping: side === 'player' && !m.ready && state.active === 'player',
        alpha: a.alpha,
        flip: a.flip,
      });
    });
  };
  drawBoardSide(state.rival.board, L.oppBoard, 'rival');
  drawBoardSide(state.player.board, L.playerBoard, 'player');

  // centre divider: turn pill + message
  ctx.fillStyle = 'rgba(10,8,28,0.85)';
  rr(ctx, 440, 280, 400, 30, 15); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#c9a44d'; rr(ctx, 440, 280, 400, 30, 15); ctx.stroke();
  const turnLabel = state.phase === 'over' ? 'DUEL OVER'
    : state.active === 'player' ? `⭐ YOUR TURN — Round ${state.turn}` : `🌙 MARA'S TURN — Round ${state.turn}`;
  text(ctx, turnLabel, 640, 296, 17, '#ffe9a8');

  // player keeper + energy pips inside the panel
  drawKeeper(ctx, L.playerKeeper, state.player, { isPlayer: true });
  const ex = L.playerKeeper.x + 24, ey = L.playerKeeper.y + 152;
  text(ctx, 'ENERGY ' + state.player.energy + '/' + state.player.energyMax, ex, ey - 22, 15, '#9fd0ff', 'left');
  for (let i = 0; i < state.player.energyMax; i++) {
    drawSuitShape(ctx, 'diamond', ex + 10 + i * 24, ey + 6, 9, i < state.player.energy ? '#38b6ff' : 'rgba(255,255,255,0.18)');
  }

  // player hand (big, readable)
  state.player.hand.forEach((id, i) => {
    const r = L.playerHand[i];
    const card = CARD_BY_ID[id];
    const affordable = card.cost <= state.player.energy && state.player.board.length < BOARD_MAX;
    const lift = ui.hoverHand === i ? -16 : 0;
    const a = ui.handAnim && ui.handAnim[i] ? ui.handAnim[i] : {};
    drawCard(ctx, r.x, r.y + lift + (a.dy || 0), r.w, r.h, card, {
      dim: !affordable || state.active !== 'player' || ui.busy,
      selected: ui.hoverHand === i && affordable,
      flip: a.flip,
      alpha: a.alpha,
    });
    // keyboard shortcut badge between the stat discs
    ctx.fillStyle = affordable ? '#3a2a10' : 'rgba(20,16,40,0.7)';
    ctx.beginPath(); ctx.arc(r.x + r.w / 2, r.y + lift + r.h - 24, 11, 0, Math.PI * 2); ctx.fill();
    text(ctx, String(i + 1), r.x + r.w / 2, r.y + lift + r.h - 23, 13, affordable ? '#ffe9a8' : 'rgba(255,255,255,0.5)');
  });
  if (!state.player.hand.length) text(ctx, 'Your hand is empty — end your turn to draw.', 640, 600, 20, '#cfc6ff');

  // hint + end turn
  text(ctx, ui.hint || 'Click a card to play it · click a glowing minion, then a target · Enter = end turn',
    640, 486, 16, '#e8e2ff', 'center', 700);
  drawButton(ctx, L.endTurn, 'END TURN', 'Enter ↵', state.active === 'player' && !ui.busy, ui.hoverEnd);
  text(ctx, 'M = mute' + (ui.muted ? ' (muted)' : ''), 1174, 662, 14, '#a99fd0', 'center', 700);
  text(ctx, 'R = new duel', 1174, 686, 14, '#a99fd0', 'center', 700);

  drawFx(ctx, ui);
}

function drawFx(ctx, ui) {
  for (const p of ui.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = p.color;
    if (p.shape === 'diamond') drawSuitShape(ctx, 'diamond', p.x, p.y, p.size, p.color);
    else { ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
  for (const f of ui.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.15);
    ctx.font = `900 ${f.size || 30}px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(10,8,28,0.85)';
    ctx.strokeText(f.text, f.x, f.y - f.t * 46);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y - f.t * 46);
  }
  ctx.globalAlpha = 1;
  if (ui.banner) {
    const a = Math.min(1, ui.banner.t * 4) * Math.max(0, 1 - Math.max(0, ui.banner.t - 1.1) * 2.2);
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(10,8,28,0.82)';
    rr(ctx, 460, 462, 360, 46, 14); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#ffd94d'; rr(ctx, 460, 462, 360, 46, 14); ctx.stroke();
    text(ctx, ui.banner.text, 640, 486, 24, '#ffe9a8');
    ctx.globalAlpha = 1;
  }
}

// --- Title -------------------------------------------------------------------
export function drawTitle(ctx, ui) {
  drawBackground(ctx, ui.time, false);
  ctx.fillStyle = 'rgba(10,8,28,0.45)'; ctx.fillRect(0, 0, W, H);
  text(ctx, '🏮 EMBERFALL DUELS 🏮', 640, 86, 72, '#ffe9a8');
  text(ctx, 'A lantern-keepers\' card duel at the night market', 640, 140, 24, '#e8e2ff', 'center', 700);
  // four suit showcase cards
  const showcase = ['emberfall-roc', 'tide-turtle', 'willow-dancer', 'bell-golem'];
  showcase.forEach((id, i) => {
    const x = 640 + (i - 1.5) * 168 - 70;
    const bob = Math.sin(ui.time * 1.6 + i * 1.3) * 6;
    drawCard(ctx, x, 176 + bob, 140, 200, CARD_BY_ID[id], {});
  });
  // rules panel
  ctx.fillStyle = 'rgba(10,8,28,0.82)';
  rr(ctx, 240, 402, 800, 138, 16); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#c9a44d'; rr(ctx, 240, 402, 800, 138, 16); ctx.stroke();
  const rules = [
    'Reduce Mara Vane from 30 ♥ to 0. Energy grows each turn — spend it on cards.',
    '🛡 GUARD blocks attacks · ⚡ SWIFT strikes at once · 🔥 KINDLED +2 with a suit-mate',
    '✚ MEND heals you · ✦ SPARK burns her · ➤ PIERCE overflows onto her keeper.',
    'Her intent is always shown — counter it. Click cards & targets, or keys 1–7 + Enter.',
  ];
  rules.forEach((r, i) => text(ctx, r, 640, 432 + i * 29, 19, i === 0 ? '#ffffff' : '#d9d2ff', 'center', 700));
  const L = computeLayout(ui.dummyState);
  drawButton(ctx, L.playButton, '▶  START DUEL', 'or press Enter', true, ui.hoverPlay);
}

// --- Victory / defeat ----------------------------------------------------------
export function drawEnd(ctx, state, ui) {
  drawBackground(ctx, ui.time, false);
  const won = state.winner === 'player';
  ctx.fillStyle = won ? 'rgba(20,40,10,0.45)' : 'rgba(40,8,24,0.55)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, won ? '🏆 VICTORY!' : 'DEFEAT', 640, 110, 84, won ? '#ffd94d' : '#ff8fb3');
  text(ctx, won ? 'Mara\'s lantern gutters out. The East Stall shines brightest tonight.'
                : 'Your lantern fades… Mara keeps the market crown. Shuffle up and try again.',
    640, 172, 23, '#ffffff', 'center', 700);
  // final life totals, huge
  drawKeeper(ctx, { x: 250, y: 216, w: 340, h: 120 }, state.player, { isPlayer: true });
  text(ctx, 'VS', 640, 276, 34, '#ffe9a8');
  drawKeeper(ctx, { x: 690, y: 216, w: 340, h: 120 }, state.rival, { isPlayer: false });
  // stats panel
  ctx.fillStyle = 'rgba(10,8,28,0.85)';
  rr(ctx, 390, 368, 500, 168, 16); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#c9a44d'; rr(ctx, 390, 368, 500, 168, 16); ctx.stroke();
  const p = state.player.stats, r = state.rival.stats;
  const rows = [
    ['Rounds played', state.turn],
    ['Cards you played', p.played],
    ['Damage you dealt', p.damageDealt],
    ['Minions you lost', p.minionsLost + '  (Mara lost ' + r.minionsLost + ')'],
  ];
  rows.forEach(([label, value], i) => {
    text(ctx, label, 430, 402 + i * 34, 20, '#d9d2ff', 'left', 700);
    text(ctx, String(value), 850, 402 + i * 34, 22, '#ffffff', 'right');
  });
  const L = computeLayout(state);
  drawButton(ctx, L.rematchButton, '↻  REMATCH', 'or press Enter', true, ui.hoverPlay);
  drawFx(ctx, ui);
}

export { drawCardBack };
