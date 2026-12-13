// EMBERWATCH rules engine: state, movement (Dijkstra over terrain), combat maths, enemy AI.
// Pure logic — no canvas, no DOM — so the same code drives play, staging and tests.
import { COLS, ROWS, MAP, TERRAIN, HEROES, FOES, inBounds, terrainAt } from './data.js';

// Deterministic RNG (mulberry32) so ?seed= replays a battle exactly.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const spawn = (def, side) => ({
  ...def, side, maxHp: def.hp, alive: true, acted: false, moved: false,
  px: def.x, py: def.y, flash: 0, dealt: 0, kills: 0,
});

export function newGame(seed = 1) {
  return {
    seed, rng: makeRng(seed),
    screen: 'title',            // title | battle | victory | defeat
    phase: 'player',            // player | enemy | anim
    turn: 1,
    units: [...HEROES.map((d) => spawn(d, 'hero')), ...FOES.map((d) => spawn(d, 'foe'))],
    selected: null,             // unit being commanded
    mode: 'idle',               // idle | move | act | heal
    reachable: new Map(),       // "x,y" -> {cost, path:[{x,y}]}
    targets: [],                // units the selected hero may strike/heal now
    hover: null,                // {x,y} tile under mouse / keyboard cursor
    cursor: { x: 1, y: 4 },
    log: [], floaters: [], particles: [], banner: null, shake: 0,
    help: false, startedAt: Date.now(), stats: { lost: 0, slain: 0 },
    aiQueue: [], aiTimer: 0, anim: null, preview: null,
  };
}

export const heroes = (g) => g.units.filter((u) => u.side === 'hero' && u.alive);
export const foes = (g) => g.units.filter((u) => u.side === 'foe' && u.alive);
export const unitAt = (g, x, y) => g.units.find((u) => u.alive && u.x === x && u.y === y) || null;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const key = (x, y) => x + ',' + y;

export function log(g, text, kind = '') {
  g.log.push({ text, kind });
  if (g.log.length > 60) g.log.splice(0, g.log.length - 60);
}

// ---- movement -------------------------------------------------------------
// Dijkstra from the unit: terrain costs, walls/river block (wraiths drift over water),
// allies may be passed through but not stopped on, enemies block entirely.
export function computeReachable(g, u) {
  const best = new Map([[key(u.x, u.y), { cost: 0, path: [{ x: u.x, y: u.y }] }]]);
  const open = [{ x: u.x, y: u.y, cost: 0 }];
  while (open.length) {
    open.sort((a, b) => a.cost - b.cost);
    const cur = open.shift();
    const curRec = best.get(key(cur.x, cur.y));
    if (!curRec || cur.cost > curRec.cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBounds(x, y)) continue;
      const ch = MAP[y][x];
      let step = TERRAIN[ch].cost;
      if (u.flying && ch === '~') step = 1;
      if (step >= 99) continue;
      const occ = unitAt(g, x, y);
      if (occ && occ.side !== u.side) continue;
      const cost = cur.cost + step;
      if (cost > u.move) continue;
      const prev = best.get(key(x, y));
      if (!prev || cost < prev.cost) {
        best.set(key(x, y), { cost, path: [...curRec.path, { x, y }] });
        open.push({ x, y, cost });
      }
    }
  }
  // Cannot end on an occupied tile (own start tile is fine: staying put).
  for (const [k] of [...best]) {
    const [x, y] = k.split(',').map(Number);
    const occ = unitAt(g, x, y);
    if (occ && occ !== u) best.delete(k);
  }
  return best;
}

// Attack reach from a tile: hills stretch ranged weapons by one.
export function rangeFrom(u, x, y) {
  const [lo, hi] = u.range;
  const bonus = MAP[y][x] === '^' && hi >= 2 ? 1 : 0;
  return [lo, hi + bonus];
}
export function inRange(u, fromX, fromY, target) {
  const [lo, hi] = rangeFrom(u, fromX, fromY);
  const d = Math.abs(fromX - target.x) + Math.abs(fromY - target.y);
  return d >= lo && d <= hi;
}
export function targetsFrom(g, u, x = u.x, y = u.y) {
  return foes(g).filter((f) => inRange(u, x, y, f));
}
export function healTargets(g, u) {
  if (!u.heal) return [];
  return heroes(g).filter((h) => h.hp < h.maxHp && dist(u, h) >= 1 && dist(u, h) <= 2);
}
// Every tile the selected unit could strike from where it stands (for the red overlay).
export function attackTiles(g, u) {
  const [lo, hi] = rangeFrom(u, u.x, u.y);
  const out = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - u.x) + Math.abs(y - u.y);
    if (d >= lo && d <= hi) out.push({ x, y });
  }
  return out;
}

// ---- combat ---------------------------------------------------------------
export function forecast(g, atk, def) {
  const terr = terrainAt(def.x, def.y);
  const hill = MAP[atk.y][atk.x] === '^' && atk.range[1] >= 2 ? 5 : 0;
  const hit = Math.max(35, Math.min(98, 82 + atk.skl * 2 - def.skl - terr.avo + hill));
  const dmg = Math.max(1, atk.atk - def.def - terr.def);
  const crit = Math.max(0, Math.min(30, 5 + atk.skl - def.skl));
  const counter = def.alive && inRange(def, def.x, def.y, atk)
    ? (() => { const f = forecastRaw(g, def, atk); return f; })() : null;
  return { hit, dmg, crit, counter, terrName: terr.name, terrDef: terr.def, terrAvo: terr.avo };
}
function forecastRaw(g, atk, def) {
  const terr = terrainAt(def.x, def.y);
  return {
    hit: Math.max(35, Math.min(98, 82 + atk.skl * 2 - def.skl - terr.avo)),
    dmg: Math.max(1, atk.atk - def.def - terr.def),
  };
}

function floater(g, u, text, color, big = false) {
  g.floaters.push({ x: u.x, y: u.y, text, color, big, t: 0 });
}
export function burst(g, u, color, n = 14) {
  for (let i = 0; i < n; i++) {
    const a = g.rng() * Math.PI * 2, sp = 0.6 + g.rng() * 2.2;
    g.particles.push({ x: u.x + 0.5, y: u.y + 0.5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.2,
      t: 0, life: 0.45 + g.rng() * 0.4, color, r: 2 + g.rng() * 3 });
  }
}

// Resolve one strike. Returns a result record the UI narrates; mutates HP/alive.
export function strike(g, atk, def, isCounter = false) {
  const f = forecast(g, atk, def);
  const roll = Math.floor(g.rng() * 100);
  const verb = isCounter ? 'counters' : 'strikes';
  if (roll >= f.hit) {
    floater(g, def, 'MISS', '#cfe3ee');
    log(g, `${atk.name} ${verb} ${def.name} — miss! (${f.hit}% to hit, rolled ${roll}${f.terrAvo ? `; ${f.terrName} +${f.terrAvo} avoid` : ''})`, 'miss');
    return { hit: false, dmg: 0, killed: false };
  }
  const crit = g.rng() * 100 < f.crit;
  const dmg = crit ? Math.round(f.dmg * 1.6) : f.dmg;
  def.hp -= dmg; def.flash = 1; atk.dealt += dmg;
  floater(g, def, (crit ? 'CRIT ' : '') + '-' + dmg, crit ? '#ffd34d' : '#ff7a5c', crit);
  burst(g, def, crit ? '#ffd34d' : '#ff9a5c', crit ? 22 : 13);
  if (crit) g.shake = Math.max(g.shake, 6);
  log(g, `${atk.name} ${verb} ${def.name} for ${dmg}${crit ? ' — CRITICAL!' : ''} (${def.name} ${Math.max(0, def.hp)}/${def.maxHp} HP)`, crit ? 'crit' : 'hit');
  // Soren's fire splashes: neighbours of the target take a third, rounded up.
  if (atk.splash && !isCounter) {
    for (const other of g.units.filter((u) => u.alive && u.side === def.side && u !== def && dist(u, def) === 1)) {
      const sd = Math.max(1, Math.ceil(dmg / 3));
      other.hp -= sd; other.flash = 1; atk.dealt += sd;
      floater(g, other, '-' + sd, '#ffb27a');
      log(g, `  …the fireball splashes ${other.name} for ${sd}.`, 'hit');
      if (other.hp <= 0) kill(g, atk, other);
    }
  }
  const killed = def.hp <= 0;
  if (killed) kill(g, atk, def);
  return { hit: true, dmg, crit, killed };
}

export function kill(g, atk, def) {
  if (!def.alive) return;
  def.alive = false; def.hp = 0;
  if (atk) atk.kills++;
  burst(g, def, def.side === 'hero' ? '#f2d492' : '#b48ce8', 26);
  floater(g, def, def.side === 'hero' ? 'FALLEN' : 'SLAIN', '#ffffff', true);
  log(g, def.side === 'hero'
    ? `${def.name} has fallen. The lantern line dims…`
    : `${def.name} ${def.title} is slain! ${foes(g).length} foe${foes(g).length === 1 ? '' : 's'} remain.`, 'death');
  if (def.side === 'hero') g.stats.lost++; else g.stats.slain++;
}

export function healAlly(g, healer, target) {
  const amount = Math.min(healer.heal, target.maxHp - target.hp);
  target.hp += amount;
  floater(g, target, '+' + amount, '#8fe8a8', true);
  burst(g, target, '#8fe8a8', 16);
  log(g, `${healer.name} raises the lantern — ${target.name} recovers ${amount} HP (${target.hp}/${target.maxHp}).`, 'heal');
  return amount;
}

export function checkEnd(g) {
  if (g.screen !== 'battle') return false;
  const kael = g.units.find((u) => u.id === 'kael');
  if (!kael.alive || heroes(g).length === 0) { g.screen = 'defeat'; return true; }
  if (foes(g).length === 0) { g.screen = 'victory'; return true; }
  return false;
}
export function mvp(g) {
  return [...g.units].filter((u) => u.side === 'hero')
    .sort((a, b) => (b.dealt + b.kills * 12) - (a.dealt + a.kills * 12))[0];
}

// ---- enemy AI -------------------------------------------------------------
// Each foe: prefer a reachable tile it can strike from (best expected damage, cover as
// tiebreak); otherwise close on the nearest hero. Snipers keep their distance band.
export function planFoe(g, foe) {
  const reach = computeReachable(g, foe);
  const hs = heroes(g);
  if (!hs.length) return null;
  let best = null;
  for (const [k, rec] of reach) {
    const [x, y] = k.split(',').map(Number);
    const terr = terrainAt(x, y);
    const strikes = hs.filter((h) => inRange(foe, x, y, h));
    let score;
    if (strikes.length) {
      const target = strikes.sort((a, b) => a.hp - b.hp)[0];
      const f = forecast(g, { ...foe, x, y }, target);
      score = 1000 + f.dmg * f.hit / 10 - target.hp + terr.def * 6 + terr.avo / 4
        + (target.id === 'kael' ? 25 : 0) - rec.cost;
      if (best === null || score > best.score) best = { x, y, path: rec.path, target, score };
    } else {
      const nearest = Math.min(...hs.map((h) => Math.abs(x - h.x) + Math.abs(y - h.y)));
      score = -nearest * 20 + terr.def * 4 - rec.cost;
      if (best === null || (best.score < 1000 && score > best.score)) {
        if (!best || best.score < 1000) best = { x, y, path: rec.path, target: null, score };
      }
    }
  }
  return best;
}

// Turn upkeep: shrine healing, banner text, fresh activations.
export function startPlayerTurn(g) {
  g.phase = 'player';
  for (const u of g.units) { u.acted = false; u.moved = false; }
  for (const h of heroes(g)) {
    if (MAP[h.y][h.x] === 'S' && h.hp < h.maxHp) {
      const amt = Math.min(6, h.maxHp - h.hp);
      h.hp += amt;
      floater(g, h, '+' + amt, '#8fe8a8');
      log(g, `The wayshrine mends ${h.name} for ${amt} HP.`, 'heal');
    }
  }
  g.banner = { text: `TURN ${g.turn} — LANTERN WATCH`, sub: 'Command your five heroes', t: 0, color: '#f2c14e' };
  log(g, `— Turn ${g.turn}: Lantern Watch phase. ${foes(g).length} foes remain. —`, 'turn');
}
export function startEnemyTurn(g) {
  g.phase = 'enemy';
  g.selected = null; g.mode = 'idle'; g.targets = []; g.preview = null;
  g.aiQueue = foes(g).slice();
  g.aiTimer = 0.55;
  g.banner = { text: 'HOLLOW COMPANY', sub: 'The dark moves…', t: 0, color: '#d97b8f' };
  log(g, `— Turn ${g.turn}: Hollow Company phase. —`, 'turn');
}

// Danger zone: every tile at least one living foe could strike on its next activation
// (its reachable tiles expanded by weapon range). The planning overlay behind [D].
export function threatTiles(g) {
  const out = new Set();
  for (const foe of foes(g)) {
    for (const [k] of computeReachable(g, foe)) {
      const [x, y] = k.split(',').map(Number);
      const [lo, hi] = rangeFrom(foe, x, y);
      for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
        const d = Math.abs(tx - x) + Math.abs(ty - y);
        if (d >= lo && d <= hi) out.add(key(tx, ty));
      }
    }
  }
  return out;
}
