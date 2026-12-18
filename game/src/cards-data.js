// Emberfall Duels — card catalogue. Four suits, told apart by colour AND shape:
// Ember = triangle/red, Tide = droplet/blue, Leaf = crescent/green, Stone = diamond/amber.
// Keywords: guard (must be attacked first), swift (attacks the turn it is played),
// kindled (+2 attack if a suit-mate is already on your board), mend N (heal your keeper),
// pierce (excess damage past a minion hits the enemy keeper), spark N (deal N to enemy keeper).

export const SUITS = {
  ember: { name: 'Ember', shape: 'triangle', color: '#ff5a3c', dark: '#8f2413', light: '#ffd9c9' },
  tide:  { name: 'Tide',  shape: 'drop',     color: '#2e9bff', dark: '#144a7d', light: '#d3ecff' },
  leaf:  { name: 'Leaf',  shape: 'crescent', color: '#3ecf6e', dark: '#17663a', light: '#d8f7df' },
  stone: { name: 'Stone', shape: 'diamond',  color: '#ffb02e', dark: '#8a5a08', light: '#ffeecb' },
};

export const KEYWORD_TEXT = {
  guard: 'GUARD — attack me first',
  swift: 'SWIFT — strikes at once',
  kindled: 'KINDLED — +2 atk with suit-mate',
  pierce: 'PIERCE — overflow hits keeper',
};

// id, name, suit, cost, attack, health, keywords, art kind, flavour
const C = (id, name, suit, cost, atk, hp, kw, art, flavour) =>
  ({ id, name, suit, cost, atk, hp, kw, art, flavour });

export const CARDS = [
  C('cinder-fox',    'Cinder Fox',    'ember', 1, 2, 1, ['swift'],        'fox',    'It steals warmth, never bread.'),
  C('lantern-moth',  'Lantern Moth',  'ember', 1, 1, 2, ['kindled'],      'moth',   'Drawn to every brave flame.'),
  C('coal-sprite',   'Coal Sprite',   'ember', 2, 3, 2, ['kindled'],      'sprite', 'Small spark, loud opinions.'),
  C('ash-lancer',    'Ash Lancer',    'ember', 3, 4, 2, ['pierce'],       'owl',    'Its lance is a burnt reed.'),
  C('hearth-bear',   'Hearth Bear',   'ember', 4, 4, 5, ['guard'],        'bear',   'Sleeps by the door. Wakes angry.'),
  C('emberfall-roc', 'Emberfall Roc', 'ember', 6, 7, 5, ['swift', 'pierce'], 'roc', 'The sky remembers its name.'),

  C('puddle-frog',   'Puddle Frog',   'tide', 1, 1, 3, ['mend2'],        'frog',   'Croaks lullabies to lanterns.'),
  C('brine-eel',     'Brine Eel',     'tide', 2, 3, 2, ['swift'],        'eel',    'Slippery as a rumour.'),
  C('tide-turtle',   'Tide Turtle',   'tide', 3, 2, 6, ['guard'],        'turtle', 'Carries the whole harbour.'),
  C('mist-heron',    'Mist Heron',    'tide', 3, 3, 3, ['kindled'],      'heron',  'Steps where the fog is thin.'),
  C('rain-keeper',   'Rain Keeper',   'tide', 4, 3, 5, ['mend4'],        'sprite', 'Counts every drop twice.'),
  C('deep-leviathan','Deep Leviathan','tide', 7, 8, 8, ['guard'],        'eel',    'The market bells go quiet.'),

  C('sprout-stag',   'Sprout Stag',   'leaf', 2, 2, 3, ['kindled'],      'stag',   'Antlers budding with spring.'),
  C('moss-owl',      'Moss Owl',      'leaf', 2, 2, 2, ['spark2'],       'owl',    'It hoots in two-part harmony.'),
  C('briar-boar',    'Briar Boar',    'leaf', 3, 4, 3, ['pierce'],       'bear',   'Charges first, apologises never.'),
  C('fern-warden',   'Fern Warden',   'leaf', 4, 3, 6, ['guard', 'mend2'], 'stag', 'The grove gate is never locked.'),
  C('willow-dancer', 'Willow Dancer', 'leaf', 5, 5, 4, ['swift', 'kindled'], 'sprite', 'Dances between the raindrops.'),
  C('elder-treant',  'Elder Treant',  'leaf', 7, 6, 10, ['guard'],       'treant', 'Older than the market itself.'),

  C('pebble-imp',    'Pebble Imp',    'stone', 1, 2, 2, [],              'imp',    'Throws itself. It works.'),
  C('quarry-crab',   'Quarry Crab',   'stone', 2, 1, 5, ['guard'],       'crab',   'Sideways is a valid strategy.'),
  C('bell-golem',    'Bell Golem',    'stone', 4, 4, 6, ['guard'],       'golem',  'Rings when it is happy.'),
  C('flint-archer',  'Flint Archer',  'stone', 4, 5, 3, ['spark2'],      'owl',    'Never misses the lantern.'),
  C('granite-rhino', 'Granite Rhino', 'stone', 5, 6, 5, ['pierce'],      'bear',   'The wall moved. The wall won.'),
  C('mountain-heart','Mountain Heart','stone', 8, 9, 9, ['guard', 'kindled'], 'golem', 'It beats once a year.'),
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map(c => [c.id, c]));

// A 28-card deck: every card once, plus a second copy of each 1-cost opener so early
// turns always have a play. Both keepers use the same pool, shuffled differently, so
// suit combos (Kindled) reward sequencing your plays, not luck of lists.
export function buildDeck(rng) {
  const ids = [];
  for (const c of CARDS) {
    ids.push(c.id);
    if (c.cost <= 1) ids.push(c.id);
  }
  // Fisher–Yates with the seeded rng so a seed fully determines a duel.
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids;
}

export function keywordLabel(kw) {
  if (kw.startsWith('mend')) return 'MEND ' + kw.slice(4) + ' — heal your keeper';
  if (kw.startsWith('spark')) return 'SPARK ' + kw.slice(5) + ' — burn enemy keeper';
  return KEYWORD_TEXT[kw] || kw.toUpperCase();
}
