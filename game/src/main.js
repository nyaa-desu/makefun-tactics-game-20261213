// EMBERWATCH controller: turn flow, animation sequencing, screenshot staging, test hooks.
import { COLS, ROWS, INTRO } from './data.js';
import {
  newGame, heroes, foes, unitAt, log, computeReachable, targetsFrom, healTargets,
  forecast, strike, healAlly, checkEnd, planFoe, startPlayerTurn, startEnemyTurn, key, inRange, threatTiles,
} from './state.js';
import { draw } from './render.js';
import { attachInput } from './input.js';
import { sfx, toggleMute } from './audio.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7) || 7;
const shot = params.get('shot');
let g = newGame(seed);
g.timers = [];
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function after(sec, fn) { g.timers.push({ t: sec, fn }); }
function say(s) { if (statusEl) statusEl.textContent = s; }

function startBattle() {
  const keepHelp = g.help;
  g = newGame(seed);
  g.timers = []; g.help = keepHelp;
  g.screen = 'battle';
  INTRO.forEach((line) => log(g, line, 'info'));
  log(g, 'Objective: defeat all 8 foes. Keep Kael standing!', 'turn');
  startPlayerTurn(g);
  say('Turn 1. Command your five heroes.');
  sfx.turn();
}

function select(u) {
  g.selected = u; g.focus = u; g.cursor = { x: u.x, y: u.y };
  g.preMove = { x: u.x, y: u.y };
  if (u.moved) enterActMode();
  else {
    g.mode = 'move';
    g.reachable = computeReachable(g, u);
    g.targets = []; g.preview = null;
  }
  sfx.select();
}
function deselect() {
  g.selected = null; g.mode = 'idle'; g.targets = []; g.preview = null; g.reachable = new Map();
}
function enterActMode() {
  const u = g.selected;
  g.mode = 'act';
  g.targets = targetsFrom(g, u);
  g.preview = null;
  if (!g.targets.length) log(g, `${u.name} has no foe in range — Wait [W]${u.heal ? ', Heal [H]' : ''} or Undo [U].`, 'info');
  else log(g, `${u.name} may strike: ${g.targets.map((t) => t.name).join(', ')}.`, 'info');
}

function animatePath(u, path, done) {
  if (!path || path.length < 2) { u.px = u.x; u.py = u.y; done && done(); return; }
  g.anim = { u, path, seg: 0, t: 0, done };
}

function finishActivation(u) {
  u.acted = true;
  if (g.selected === u) deselect();
  if (checkEnd(g)) { endScreen(); return; }
  const ready = heroes(g).filter((h) => !h.acted);
  say(ready.length ? `${ready.length} hero${ready.length === 1 ? '' : 'es'} still to command.` : 'All heroes have acted.');
  if (!ready.length && g.phase === 'player') {
    log(g, 'Every hero has acted — the Hollow Company stirs…', 'turn');
    after(0.7, () => { if (g.screen === 'battle' && g.phase === 'player') endTurn(); });
  }
}
function endScreen() {
  deselect();
  if (g.screen === 'victory') { sfx.win(); log(g, 'VICTORY — Lantern Ford stays lit!', 'turn'); }
  if (g.screen === 'defeat') { sfx.lose(); log(g, 'DEFEAT — the lanterns go out.', 'death'); }
  say(g.screen === 'victory' ? 'Victory!' : 'Defeat.');
}

function doMove(u, tile) {
  const rec = g.reachable.get(key(tile.x, tile.y));
  if (!rec) { sfx.error(); return; }
  const from = { x: u.x, y: u.y };
  u.x = tile.x; u.y = tile.y; u.moved = true;
  g.mode = 'anim'; g.reachable = new Map(); g.preview = null;
  log(g, `${u.name} moves ${from.x},${from.y} → ${tile.x},${tile.y} (${rec.cost} movement).`, 'info');
  animatePath(u, rec.path, () => { sfx.move(); if (g.selected === u) enterActMode(); });
}

function doAttack(atk, def) {
  g.mode = 'anim'; g.preview = null; g.targets = [];
  sfx.swing();
  after(0.22, () => {
    const res = strike(g, atk, def);
    if (res.hit) { if (res.crit) sfx.crit(); else sfx.hit(); } else sfx.miss();
    if (def.alive && inRange(def, def.x, def.y, atk)) {
      after(0.55, () => {
        sfx.swing();
        const back = strike(g, def, atk, true);
        if (back.hit) sfx.hit(); else sfx.miss();
        if (!atk.alive) sfx.death();
        after(0.45, () => finishActivation(atk));
      });
    } else {
      if (!def.alive) sfx.death();
      after(0.5, () => finishActivation(atk));
    }
  });
}

function doHeal(healer, target) {
  g.mode = 'anim'; g.preview = null; g.targets = [];
  after(0.2, () => { healAlly(g, healer, target); sfx.heal(); after(0.5, () => finishActivation(healer)); });
}

function doWait() {
  const u = g.selected;
  if (!u || g.phase !== 'player') return;
  log(g, `${u.name} holds position and watches the river.`, 'info');
  sfx.select();
  finishActivation(u);
}
function doUndo() {
  const u = g.selected;
  if (!u || !u.moved || u.acted || !g.preMove) { sfx.error(); return; }
  u.x = g.preMove.x; u.y = g.preMove.y; u.px = u.x; u.py = u.y; u.moved = false;
  log(g, `${u.name} steps back — move undone.`, 'info');
  g.mode = 'move'; g.reachable = computeReachable(g, u); g.targets = []; g.preview = null;
  sfx.select();
}
function enterHealMode() {
  const u = g.selected;
  if (!u || !u.heal) { sfx.error(); return; }
  const targets = healTargets(g, u);
  if (!targets.length) { log(g, 'No wounded ally within 2 tiles to heal.', 'info'); sfx.error(); return; }
  g.mode = 'heal'; g.targets = targets; g.preview = null;
  log(g, `${u.name} may heal: ${targets.map((t) => `${t.name} (${t.hp}/${t.maxHp})`).join(', ')}.`, 'heal');
  sfx.select();
}

function endTurn() {
  if (g.screen !== 'battle' || g.phase !== 'player') return;
  deselect();
  startEnemyTurn(g);
  sfx.enemy();
  say('Hollow Company phase.');
}

// One foe activation: plan, walk the path, strike the softest hero in reach.
function foeStep() {
  const foe = g.aiQueue.shift();
  if (!foe) {
    g.turn++;
    if (!checkEnd(g)) { startPlayerTurn(g); sfx.turn(); say(`Turn ${g.turn}.`); }
    else endScreen();
    return;
  }
  if (!foe.alive) { g.aiTimer = 0.05; return; }
  const plan = planFoe(g, foe);
  if (!plan) { g.aiTimer = 0.1; return; }
  const from = { x: foe.x, y: foe.y };
  foe.x = plan.x; foe.y = plan.y;
  if (plan.x !== from.x || plan.y !== from.y) log(g, `${foe.name} advances to ${plan.x},${plan.y}.`, 'info');
  animatePath(foe, plan.path, () => {
    const inReach = heroes(g).filter((h) => inRange(foe, foe.x, foe.y, h))
      .sort((a, b) => a.hp - b.hp);
    if (!inReach.length) { g.aiTimer = 0.28; return; }
    const target = inReach[0];
    sfx.swing();
    after(0.25, () => {
      const res = strike(g, foe, target);
      if (res.hit) { if (res.crit) sfx.crit(); else sfx.hit(); } else sfx.miss();
      if (!target.alive) sfx.death();
      if (checkEnd(g)) { after(0.6, endScreen); return; }
      if (target.alive && inRange(target, target.x, target.y, foe)) {
        after(0.55, () => {
          const back = strike(g, target, foe, true);
          if (back.hit) sfx.hit(); else sfx.miss();
          if (!foe.alive) sfx.death();
          if (checkEnd(g)) { after(0.6, endScreen); return; }
          g.aiTimer = 0.35;
        });
      } else g.aiTimer = 0.4;
    });
  });
}

// ---- pointer / keyboard commands -------------------------------------------
function updatePreview() {
  g.preview = null;
  if (!g.selected || !g.hover) return;
  const u = unitAt(g, g.hover.x, g.hover.y);
  if (!u || !g.targets.includes(u)) return;
  if (g.mode === 'act') g.preview = { atk: g.selected, def: u, forecast: forecast(g, g.selected, u) };
  if (g.mode === 'heal') g.preview = { atk: g.selected, def: u, heal: true };
}

function clickTile(tile) {
  if (g.help) { g.help = false; return; }
  if (g.screen === 'title' || g.screen === 'victory' || g.screen === 'defeat') { startBattle(); return; }
  if (g.phase !== 'player' || g.mode === 'anim' || !tile) return;
  g.cursor = { ...tile }; g.hover = { ...tile };
  const u = unitAt(g, tile.x, tile.y);
  if (u) g.focus = u;

  if (g.mode === 'act' || g.mode === 'heal') {
    if (u && g.targets.includes(u)) {
      if (g.mode === 'act') doAttack(g.selected, u); else doHeal(g.selected, u);
      return;
    }
    if (u === g.selected) { sfx.error(); log(g, 'Choose a target, Wait [W], or Undo [U].', 'info'); return; }
    updatePreview(); return;
  }
  if (g.mode === 'move' && g.selected) {
    if (u && u.side === 'hero' && !u.acted && u !== g.selected) { select(u); return; }
    if (g.reachable.has(key(tile.x, tile.y))) { doMove(g.selected, tile); return; }
    sfx.error(); return;
  }
  // idle
  if (u && u.side === 'hero') {
    if (u.acted) { log(g, `${u.name} has already acted this turn.`, 'info'); sfx.error(); return; }
    select(u);
  } else if (u) {
    log(g, `${u.name} ${u.title} — HP ${u.hp}/${u.maxHp}, ATK ${u.atk}, range ${u.range[0]}–${u.range[1]}.`, 'info');
    sfx.select();
  }
}

function pressButton(name) {
  if (name === 'help') { g.help = !g.help; sfx.select(); return; }
  if (g.screen !== 'battle' || g.phase !== 'player' || g.mode === 'anim') return;
  if (name === 'endTurn') endTurn();
  else if (name === 'wait') doWait();
  else if (name === 'heal') enterHealMode();
  else if (name === 'undo') doUndo();
}

function pressKey(cmd) {
  if (cmd === 'mute') { log(g, toggleMute() ? 'Sound off.' : 'Sound on.', 'info'); return; }
  if (cmd === 'help') { g.help = !g.help; return; }
  if (g.help) { if (cmd === 'cancel') g.help = false; return; }
  if (g.screen === 'title') { if (cmd === 'confirm' || cmd === 'endTurn') startBattle(); return; }
  if (g.screen === 'victory' || g.screen === 'defeat') { if (cmd === 'restart' || cmd === 'confirm') startBattle(); return; }
  if (g.phase !== 'player' || g.mode === 'anim') return;
  const cur = g.cursor;
  if (cmd === 'up') cur.y = Math.max(0, cur.y - 1);
  else if (cmd === 'down') cur.y = Math.min(ROWS - 1, cur.y + 1);
  else if (cmd === 'left') cur.x = Math.max(0, cur.x - 1);
  else if (cmd === 'right') cur.x = Math.min(COLS - 1, cur.x + 1);
  else if (cmd === 'confirm') { clickTile({ ...cur }); return; }
  else if (cmd === 'endTurn') { endTurn(); return; }
  else if (cmd === 'wait') { doWait(); return; }
  else if (cmd === 'heal') { enterHealMode(); return; }
  else if (cmd === 'undo') { doUndo(); return; }
  else if (cmd === 'danger') {
    g.showDanger = !g.showDanger;
    g.dangerTiles = g.showDanger ? threatTiles(g) : null;
    log(g, g.showDanger
      ? `Danger zone shown: ${g.dangerTiles.size} tiles the Hollow Company can strike next phase.`
      : 'Danger zone hidden.', 'info');
    sfx.select();
    return;
  }
  else if (cmd === 'tab') {
    const ready = heroes(g).filter((h) => !h.acted && h !== g.selected);
    if (ready.length && !(g.selected && g.selected.moved)) select(ready[0]);
    else sfx.error();
    return;
  } else if (cmd === 'cancel') {
    if (g.mode === 'heal') enterActMode();
    else if (g.selected && !g.selected.moved) deselect();
    else if (g.selected) log(g, 'Already moved — Wait [W] or Undo [U].', 'info');
    return;
  } else return;
  g.hover = { ...cur };
  const u = unitAt(g, cur.x, cur.y);
  if (u) g.focus = u;
  updatePreview();
}

attachInput(canvas, {
  hover(tile) { g.hover = tile; if (tile) { g.cursor = { ...tile }; const u = unitAt(g, tile.x, tile.y); if (u) g.focus = u; } updatePreview(); },
  click(tile) { clickTile(tile); },
  button(name) { pressButton(name); },
  key(cmd) { pressKey(cmd); },
});

// ---- frame update ------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const time = now / 1000;
  // scheduled beats (strike → counter → next foe)
  for (const t of g.timers) t.t -= dt;
  const due = g.timers.filter((t) => t.t <= 0);
  g.timers = g.timers.filter((t) => t.t > 0);
  due.forEach((t) => t.fn());
  // path walking
  if (g.anim) {
    const a = g.anim;
    a.t += dt / 0.14;
    while (a.t >= 1 && a.seg < a.path.length - 1) { a.t -= 1; a.seg++; sfx.step(); }
    const from = a.path[a.seg], to = a.path[Math.min(a.seg + 1, a.path.length - 1)];
    a.u.px = from.x + (to.x - from.x) * Math.min(1, a.t);
    a.u.py = from.y + (to.y - from.y) * Math.min(1, a.t);
    if (a.seg >= a.path.length - 1) {
      a.u.px = a.u.x; a.u.py = a.u.y;
      const done = a.done; g.anim = null;
      done && done();
    }
  }
  if (g.phase === 'enemy' && g.screen === 'battle' && !g.anim && !g.timers.length) {
    g.aiTimer -= dt;
    if (g.aiTimer <= 0) foeStep();
  }
  for (const f of g.floaters) f.t += dt;
  g.floaters = g.floaters.filter((f) => f.t < 1.3);
  for (const p of g.particles) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 3.2 * dt; }
  g.particles = g.particles.filter((p) => p.t < p.life);
  for (const u of g.units) u.flash = Math.max(0, u.flash - dt * 2.4);
  g.shake = Math.max(0, g.shake - dt * 22);
  if (g.banner) g.banner.t += dt;
  draw(ctx, g, time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---- screenshot staging (?shot=cover|battle|attack|victory) ------------------
function place(id, x, y, hp) {
  const u = g.units.find((v) => v.id === id);
  u.x = x; u.y = y; u.px = x; u.py = y;
  if (hp !== undefined) u.hp = hp;
  return u;
}
function stageBattle(attackScene) {
  startBattle();
  g.banner = null;
  g.turn = attackScene ? 4 : 3;
  place('kael', 6, 4, 21); place('mira', 6, 3, 18); place('soren', 5, 5, 16);
  place('wren', 5, 4, 24); place('talia', 6, 5, 19);
  place('rook', 8, 4, 14); place('vane', 10, 4, 29); place('garr', 8, 2, 20);
  place('pike', 8, 6, 26); place('sable', 10, 1, 20); place('nettle', 10, 7, 15);
  place('hush', 8, 3, 12); place('moth', 8, 5, 21);
  g.units.find((u) => u.id === 'talia').acted = true;
  g.units.find((u) => u.id === 'soren').dealt = 24;
  g.units.find((u) => u.id === 'kael').dealt = 19;
  g.log = [];
  log(g, '— Turn ' + g.turn + ': Lantern Watch phase. 8 foes remain. —', 'turn');
  log(g, 'Talia strikes Pike for 7 (Pike 19/26 HP).', 'hit');
  log(g, 'Soren strikes Hush for 9 — CRITICAL! (Hush 12/21 HP)', 'crit');
  log(g, '  …the fireball splashes Rook for 3.', 'hit');
  log(g, 'Wren raises the lantern — Kael recovers 9 HP (21/30).', 'heal');
  log(g, 'Rook counters Kael — miss! (71% to hit, rolled 88; Lantern Bridge)', 'miss');
  if (attackScene) {
    const mira = g.units.find((u) => u.id === 'mira');
    mira.moved = true;
    select(mira); // moved heroes open straight in strike mode
    g.hover = { x: 8, y: 4 }; g.cursor = { x: 8, y: 4 };
    g.focus = g.units.find((u) => u.id === 'rook');
    updatePreview();
    // (no staged floaters: they fade on their own clock and ghost the frame)
  } else {
    select(g.units.find((u) => u.id === 'kael'));
    g.hover = { x: 7, y: 4 }; g.cursor = { x: 7, y: 4 };
  }
  g.banner = null;
}
function stageVictory() {
  stageBattle(false);
  g.turn = 7;
  for (const f of foes(g)) { f.alive = false; f.hp = 0; }
  g.stats = { lost: 1, slain: 8 };
  const talia = g.units.find((u) => u.id === 'talia');
  talia.alive = false; talia.hp = 0;
  place('kael', 8, 4, 14); place('mira', 7, 3, 18); place('soren', 7, 5, 9); place('wren', 8, 5, 24);
  g.units.find((u) => u.id === 'soren').dealt = 47;
  g.units.find((u) => u.id === 'soren').kills = 3;
  g.units.find((u) => u.id === 'kael').kills = 2;
  deselect();
  g.screen = 'victory'; g.banner = null;
}
if (shot === 'battle') stageBattle(false);
else if (shot === 'attack') stageBattle(true);
else if (shot === 'victory') stageVictory();
// shot=cover (or none) leaves the title screen up.

// Test hooks: drive the real controller, never bypass it.
window.__game = {
  get state() { return g; },
  start: startBattle,
  select(id) { const u = g.units.find((v) => v.id === id); if (u) select(u); return u; },
  clickTile, pressButton, pressKey,
  endTurn,
  stage: (name) => { if (name === 'battle') stageBattle(false); else if (name === 'attack') stageBattle(true); else if (name === 'victory') stageVictory(); },
  forceVictory() { for (const f of foes(g)) { f.alive = false; f.hp = 0; } g.stats.slain = 8; if (checkEnd(g)) endScreen(); },
  summary() {
    return {
      screen: g.screen, phase: g.phase, turn: g.turn, mode: g.mode,
      heroes: heroes(g).map((u) => `${u.id}:${u.hp}@${u.x},${u.y}${u.acted ? '✓' : ''}`),
      foes: foes(g).map((u) => `${u.id}:${u.hp}@${u.x},${u.y}`),
      selected: g.selected ? g.selected.id : null,
      targets: g.targets.map((t) => t.id),
      logTail: g.log.slice(-3).map((e) => e.text),
    };
  },
};
