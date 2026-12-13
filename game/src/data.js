// EMBERWATCH — static design data: the Lantern Ford map, terrain rules, and both rosters.
// Everything the rules and the renderer agree on lives here so they can never drift apart.

export const W = 1280, H = 720;
export const COLS = 12, ROWS = 9, TILE = 56;
export const BX = 28, BY = 62;               // board origin (top-left pixel)
export const PANEL_X = 724;                  // right-hand command panel
export const tileCX = (x) => BX + x * TILE + TILE / 2;
export const tileCY = (y) => BY + y * TILE + TILE / 2;

// One character per tile. The river splits the ford; only the bridge (and wraiths) cross it.
export const MAP = [
  '..FF...~.^^.',
  '.F.....~.F..',
  '....##.~....',
  '.^^..F.~.FF.',
  '..S.F..B....',
  '.^^..F.~.FF.',
  '....##.~....',
  '.F.....~.F..',
  '..FF...~.^^.',
];

export const TERRAIN = {
  '.': { name: 'Embergrass', cost: 1, def: 0, avo: 0,  note: 'Open ground.' },
  'F': { name: 'Pinewood',   cost: 2, def: 2, avo: 15, note: '+2 DEF, +15 avoid. Slow going.' },
  '^': { name: 'Watch Hill', cost: 2, def: 1, avo: 5,  note: '+1 DEF. Ranged units gain +1 range.' },
  '~': { name: 'Lantern River', cost: 99, def: 0, avo: 0, note: 'Impassable — except to wraiths.' },
  '#': { name: 'Broken Wall', cost: 99, def: 0, avo: 0, note: 'Rubble. No one crosses.' },
  'B': { name: 'Lantern Bridge', cost: 1, def: 0, avo: 0, note: 'The only dry crossing.' },
  'S': { name: 'Wayshrine',  cost: 1, def: 2, avo: 10, note: '+2 DEF. Heals 6 HP at turn start.' },
};
export const terrainAt = (x, y) => TERRAIN[MAP[y][x]];
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;

// The five Lantern Watch heroes. range is [min, max] in Manhattan tiles.
export const HEROES = [
  { id: 'kael', name: 'Kael', title: 'Captain of the Watch', cls: 'Captain', glyph: 'K',
    x: 1, y: 4, hp: 30, atk: 11, def: 5, skl: 8, move: 5, range: [1, 1],
    color: '#e8a33d', cloak: '#8a4b1d', weapon: 'Emberbrand, a notched longsword',
    blurb: 'Holds the bridge or dies on it. If Kael falls, the lanterns go out.' },
  { id: 'mira', name: 'Mira', title: 'Ford Archer', cls: 'Archer', glyph: 'M',
    x: 0, y: 2, hp: 22, atk: 10, def: 3, skl: 12, move: 5, range: [2, 3],
    color: '#4fc3a1', cloak: '#1d5c4a', weapon: 'Yew longbow, goose-fletched',
    blurb: 'Counts heartbeats between shots. Deadly from the Watch Hills.' },
  { id: 'soren', name: 'Soren', title: 'Ash Mage', cls: 'Mage', glyph: 'S',
    x: 0, y: 6, hp: 20, atk: 13, def: 2, skl: 7, move: 4, range: [1, 2], splash: true,
    color: '#e0643a', cloak: '#6e2413', weapon: 'Cinder staff; fire splashes neighbours',
    blurb: 'His fireball bursts over the target and singes everyone beside it.' },
  { id: 'wren', name: 'Wren', title: 'Lantern Cleric', cls: 'Cleric', glyph: 'W',
    x: 0, y: 4, hp: 24, atk: 7, def: 4, skl: 9, move: 5, range: [1, 2], heal: 13,
    color: '#f2d492', cloak: '#7a6428', weapon: 'Pilgrim lantern; press H to heal 13',
    blurb: 'Carries the last lit lantern. Her light mends what the dark breaks.' },
  { id: 'talia', name: 'Talia', title: 'River Lancer', cls: 'Lancer', glyph: 'T',
    x: 2, y: 3, hp: 27, atk: 10, def: 4, skl: 10, move: 6, range: [1, 2],
    color: '#5aa7e8', cloak: '#234d73', weapon: 'Ash-hafted spear, reach 1–2',
    blurb: 'Fastest feet in the Watch. Strikes over the front line, then is gone.' },
];

// The Hollow Company: eight foes, led by the Wraithlord who wants the ford dark.
export const FOES = [
  { id: 'vane', name: 'Vane', title: 'the Wraithlord', cls: 'Wraithlord', glyph: 'V', boss: true,
    x: 10, y: 4, hp: 36, atk: 12, def: 5, skl: 9, move: 5, range: [1, 2], flying: true,
    color: '#b48ce8', cloak: '#2c1a47', weapon: 'A blade of river-mist',
    blurb: 'Drowned a century ago; still collecting tolls. Defeat him to win.' },
  { id: 'rook', name: 'Rook', title: 'Bridge Bandit', cls: 'Bandit', glyph: 'R',
    x: 8, y: 4, hp: 24, atk: 8, def: 3, skl: 6, move: 5, range: [1, 1],
    color: '#c9554d', cloak: '#571f1c', weapon: 'Chipped hand-axe', blurb: 'First across the bridge, first to bleed.' },
  { id: 'garr', name: 'Garr', title: 'North Raider', cls: 'Bandit', glyph: 'G',
    x: 9, y: 2, hp: 26, atk: 9, def: 4, skl: 5, move: 5, range: [1, 1],
    color: '#c9554d', cloak: '#4a2a18', weapon: 'Iron mace', blurb: 'Slow, broad, and very hard to move.' },
  { id: 'pike', name: 'Pike', title: 'South Raider', cls: 'Bandit', glyph: 'P',
    x: 9, y: 6, hp: 26, atk: 9, def: 4, skl: 5, move: 5, range: [1, 1],
    color: '#c9554d', cloak: '#3d3320', weapon: 'Short spear', blurb: 'Grins through every exchange.' },
  { id: 'sable', name: 'Sable', title: 'North Sniper', cls: 'Sniper', glyph: 'S',
    x: 11, y: 1, hp: 20, atk: 8, def: 2, skl: 11, move: 4, range: [2, 3],
    color: '#d97b8f', cloak: '#4d2130', weapon: 'Black-fletched bow', blurb: 'Shoots lanterns out for sport.' },
  { id: 'nettle', name: 'Nettle', title: 'South Sniper', cls: 'Sniper', glyph: 'N',
    x: 11, y: 7, hp: 20, atk: 8, def: 2, skl: 11, move: 4, range: [2, 3],
    color: '#d97b8f', cloak: '#33244d', weapon: 'Black-fletched bow', blurb: 'Her arrows smell of river mud.' },
  { id: 'hush', name: 'Hush', title: 'Ford Wraith', cls: 'Wraith', glyph: 'H',
    x: 9, y: 3, hp: 21, atk: 10, def: 2, skl: 8, move: 6, range: [1, 2], flying: true,
    color: '#8fb8d8', cloak: '#1c2f42', weapon: 'Cold hands', blurb: 'Drifts over the river like it owns the water.' },
  { id: 'moth', name: 'Moth', title: 'Ford Wraith', cls: 'Wraith', glyph: 'M',
    x: 9, y: 5, hp: 21, atk: 10, def: 2, skl: 8, move: 6, range: [1, 2], flying: true,
    color: '#8fb8d8', cloak: '#26303a', weapon: 'Cold hands', blurb: 'Drawn to Wren’s lantern, fatally.' },
];

export const OBJECTIVE = 'Defeat all 8 foes of the Hollow Company — keep Kael standing.';
export const INTRO = [
  'Dusk at Lantern Ford. The Hollow Company has come to put the bridge-lanterns out,',
  'and five of the Lantern Watch are all that stand between the river and the dark.',
];
