// EMBERWATCH renderer: one art direction — dusk amber lanterns against teal river-dark.
// Everything is canvas shapes and gradients; no image assets, no network.
import { W, H, COLS, ROWS, TILE, BX, BY, PANEL_X, MAP, TERRAIN, OBJECTIVE, INTRO, tileCX, tileCY } from './data.js';
import { heroes, foes, unitAt, attackTiles, mvp } from './state.js';
import { muted } from './audio.js';

export const BUTTONS = {
  endTurn: { x: PANEL_X + 372, y: 58, w: 164, h: 44, label: 'END TURN ▸' },
  wait:    { x: PANEL_X + 16, y: 452, w: 118, h: 38, label: 'Wait  [W]' },
  heal:    { x: PANEL_X + 146, y: 452, w: 118, h: 38, label: 'Heal  [H]' },
  undo:    { x: PANEL_X + 276, y: 452, w: 118, h: 38, label: 'Undo  [U]' },
  help:    { x: PANEL_X + 406, y: 452, w: 130, h: 38, label: 'Help  [?]' },
};
const hash = (x, y) => { let n = (x * 374761393 + y * 668265263) ^ 0x5bf03635; n = (n ^ (n >> 13)) * 1274126177; return ((n ^ (n >> 16)) >>> 0) / 4294967295; };

function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function text(c, s, x, y, size, color, align = 'left', weight = '600', font = 'Georgia, serif') {
  c.fillStyle = color; c.font = `${weight} ${size}px ${font}`;
  c.textAlign = align; c.textBaseline = 'middle'; c.fillText(s, x, y);
}
function glow(c, x, y, r, color, alpha) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.save(); c.globalAlpha = alpha; c.fillStyle = g;
  c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.restore();
}

export function draw(c, g, time) {
  c.save();
  if (g.shake > 0.2) c.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
  if (g.screen === 'title') drawTitle(c, g, time);
  else if (g.screen === 'victory' || g.screen === 'defeat') { drawBattle(c, g, time); drawEnd(c, g, time); }
  else drawBattle(c, g, time);
  if (g.help) drawHelp(c);
  c.restore();
}

function backdrop(c, time) {
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#16283d'); sky.addColorStop(0.55, '#10303a'); sky.addColorStop(1, '#0a1a22');
  c.fillStyle = sky; c.fillRect(0, 0, W, H);
  // Drifting ember motes.
  for (let i = 0; i < 46; i++) {
    const x = (hash(i, 7) * W + time * (6 + hash(i, 3) * 14)) % W;
    const y = (hash(i, 11) * H + Math.sin(time * 0.7 + i) * 12 + H) % H;
    c.save(); c.globalAlpha = 0.12 + hash(i, 5) * 0.3; c.fillStyle = '#ffb45e';
    c.beginPath(); c.arc(x, y, 1 + hash(i, 9) * 1.8, 0, 7); c.fill(); c.restore();
  }
}

// ---- board ----------------------------------------------------------------
function drawTile(c, g, x, y, time) {
  const px = BX + x * TILE, py = BY + y * TILE, ch = MAP[y][x], h1 = hash(x, y);
  const bases = { '.': ['#2e4a3a', '#27402f'], 'F': ['#1e3d2c', '#183324'], '^': ['#4a4632', '#3e3a2a'],
    '~': ['#14505e', '#0e3f4e'], '#': ['#3a3f4a', '#2f333d'], 'B': ['#5c4630', '#4e3a27'], 'S': ['#3d4a34', '#33402c'] };
  const [a, b] = bases[ch];
  const grad = c.createLinearGradient(px, py, px + TILE, py + TILE);
  grad.addColorStop(0, a); grad.addColorStop(1, b);
  c.fillStyle = grad; c.fillRect(px, py, TILE, TILE);
  c.save(); c.globalAlpha = 0.1 + h1 * 0.1; c.fillStyle = h1 > 0.5 ? '#ffe9b0' : '#000';
  c.fillRect(px, py, TILE, TILE); c.restore();

  if (ch === 'F') { // pine silhouettes
    for (const [ox, oy, s] of [[16, 34, 1], [38, 28, 0.8], [27, 44, 0.65]]) {
      c.fillStyle = '#2c6e4a';
      c.beginPath(); c.moveTo(px + ox, py + oy - 24 * s); c.lineTo(px + ox - 11 * s, py + oy);
      c.lineTo(px + ox + 11 * s, py + oy); c.closePath(); c.fill();
      c.fillStyle = 'rgba(120,220,170,0.25)';
      c.beginPath(); c.moveTo(px + ox, py + oy - 24 * s); c.lineTo(px + ox - 5 * s, py + oy - 8 * s);
      c.lineTo(px + ox + 2 * s, py + oy - 8 * s); c.closePath(); c.fill();
    }
  } else if (ch === '^') { // hill contour arcs
    c.strokeStyle = 'rgba(242,193,78,0.4)'; c.lineWidth = 2;
    for (const r of [10, 18, 26]) { c.beginPath(); c.arc(px + 28, py + 40, r, Math.PI, 2 * Math.PI); c.stroke(); }
    c.fillStyle = '#f2c14e'; c.beginPath(); c.arc(px + 28, py + 16, 2.5, 0, 7); c.fill();
  } else if (ch === '~') { // animated river
    c.strokeStyle = 'rgba(140,225,235,0.5)'; c.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const yy = py + 14 + i * 15, off = Math.sin(time * 2 + y + i * 1.7) * 5;
      c.beginPath(); c.moveTo(px + 6 + off, yy);
      c.quadraticCurveTo(px + 28 + off, yy - 6, px + 50 + off, yy); c.stroke();
    }
    glow(c, px + 28, py + 28, 30, 'rgba(80,200,220,0.5)', 0.16);
  } else if (ch === '#') { // broken wall blocks
    c.fillStyle = '#7c8698';
    c.fillRect(px + 6, py + 18, 20, 14); c.fillRect(px + 29, py + 12, 21, 14); c.fillRect(px + 15, py + 34, 24, 13);
    c.fillStyle = 'rgba(255,255,255,0.28)';
    c.fillRect(px + 6, py + 18, 20, 4); c.fillRect(px + 29, py + 12, 21, 4); c.fillRect(px + 15, py + 34, 24, 4);
  } else if (ch === 'B') { // bridge planks + lantern posts
    c.fillStyle = '#7a5a38';
    for (let i = 0; i < 4; i++) c.fillRect(px + 3, py + 6 + i * 13, TILE - 6, 9);
    c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 1;
    for (let i = 0; i < 4; i++) c.strokeRect(px + 3, py + 6 + i * 13, TILE - 6, 9);
    for (const ox of [8, TILE - 8]) {
      glow(c, px + ox, py + 8, 26, 'rgba(255,180,80,0.9)', 0.55 + Math.sin(time * 5 + ox) * 0.12);
      c.fillStyle = '#ffd98a'; c.beginPath(); c.arc(px + ox, py + 8, 4, 0, 7); c.fill();
    }
  } else if (ch === 'S') { // wayshrine gate
    glow(c, px + 28, py + 26, 34, 'rgba(255,200,100,0.9)', 0.4);
    c.fillStyle = '#8a3b2e';
    c.fillRect(px + 12, py + 14, 5, 30); c.fillRect(px + 39, py + 14, 5, 30);
    c.fillRect(px + 7, py + 9, 42, 6); c.fillRect(px + 12, py + 21, 32, 4);
    c.fillStyle = '#ffe2a0'; c.beginPath(); c.arc(px + 28, py + 32, 5, 0, 7); c.fill();
  } else { // embergrass tufts
    c.strokeStyle = 'rgba(160,220,160,0.35)'; c.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      const gx = px + 8 + hash(x * 9 + i, y) * 40, gy = py + 14 + hash(x, y * 7 + i) * 34;
      c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx - 3, gy - 7); c.moveTo(gx + 3, gy); c.lineTo(gx + 5, gy - 8); c.stroke();
    }
  }
  c.strokeStyle = 'rgba(10,20,24,0.55)'; c.lineWidth = 1;
  c.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

function drawOverlays(c, g, time) {
  const pulse = 0.5 + Math.sin(time * 4) * 0.14;
  if (g.showDanger && g.dangerTiles) { // purple hatch: tiles foes can strike next phase
    for (const k of g.dangerTiles) {
      const [x, y] = k.split(',').map(Number);
      c.fillStyle = 'rgba(150,70,220,0.30)';
      c.fillRect(BX + x * TILE + 1, BY + y * TILE + 1, TILE - 2, TILE - 2);
      c.strokeStyle = 'rgba(190,130,255,0.55)'; c.lineWidth = 1;
      c.beginPath();
      c.moveTo(BX + x * TILE + 4, BY + (y + 1) * TILE - 4);
      c.lineTo(BX + (x + 1) * TILE - 4, BY + y * TILE + 4);
      c.stroke();
    }
  }
  if (g.mode === 'move' && g.selected) {
    for (const [k] of g.reachable) {
      const [x, y] = k.split(',').map(Number);
      c.fillStyle = `rgba(80,170,255,${pulse * 0.5})`;
      c.fillRect(BX + x * TILE + 2, BY + y * TILE + 2, TILE - 4, TILE - 4);
      c.strokeStyle = 'rgba(160,215,255,0.8)'; c.lineWidth = 1.5;
      c.strokeRect(BX + x * TILE + 2.5, BY + y * TILE + 2.5, TILE - 5, TILE - 5);
    }
  }
  if ((g.mode === 'act' || g.mode === 'heal') && g.selected) {
    const tiles = g.mode === 'act' ? attackTiles(g, g.selected)
      : g.targets.map((t) => ({ x: t.x, y: t.y }));
    for (const t of tiles) {
      c.fillStyle = g.mode === 'act' ? `rgba(255,80,60,${pulse * 0.42})` : `rgba(90,230,150,${pulse * 0.45})`;
      c.fillRect(BX + t.x * TILE + 2, BY + t.y * TILE + 2, TILE - 4, TILE - 4);
    }
    for (const t of g.targets) { // crosshair rings on legal targets
      const cx = tileCX(t.x), cy = tileCY(t.y);
      c.strokeStyle = g.mode === 'act' ? '#ff5a3c' : '#5ae696'; c.lineWidth = 3;
      c.beginPath(); c.arc(cx, cy, 24 + Math.sin(time * 5) * 2.5, 0, 7); c.stroke();
    }
  }
  // Hover / keyboard cursor
  const cur = g.hover || g.cursor;
  if (cur && g.screen === 'battle') {
    c.strokeStyle = '#ffe9a8'; c.lineWidth = 2.5;
    c.strokeRect(BX + cur.x * TILE + 1.5, BY + cur.y * TILE + 1.5, TILE - 3, TILE - 3);
  }
  if (g.selected && g.selected.alive) {
    const cx = BX + (g.selected.px + 0.5) * TILE, cy = BY + (g.selected.py + 0.5) * TILE;
    c.strokeStyle = '#ffd34d'; c.lineWidth = 3;
    c.beginPath(); c.arc(cx, cy + 4, 25, 0, 7); c.stroke();
  }
}

function drawUnit(c, g, u, time) {
  if (!u.alive) return;
  const cx = BX + (u.px + 0.5) * TILE;
  const bob = Math.sin(time * 2.4 + u.x * 1.3 + u.y) * 1.6;
  const cy = BY + (u.py + 0.5) * TILE + bob;
  const R = u.boss ? 21 : 17;
  c.save();
  if (u.acted && u.side === 'hero' && g.phase === 'player') c.globalAlpha = 0.55;
  // shadow + side ring
  c.fillStyle = 'rgba(0,0,0,0.4)';
  c.beginPath(); c.ellipse(cx, cy + R + 4, R * 0.95, 6, 0, 0, 7); c.fill();
  c.strokeStyle = u.side === 'hero' ? '#39d0c4' : '#e04a3a'; c.lineWidth = 3;
  c.beginPath(); c.ellipse(cx, cy + R + 3, R, 7, 0, 0, 7); c.stroke();
  if (u.side === 'hero') glow(c, cx, cy, 44, 'rgba(255,190,90,0.8)', 0.22);
  if (u.boss) glow(c, cx, cy, 58, 'rgba(150,90,230,0.9)', 0.4);
  // cloak body
  const body = c.createLinearGradient(cx, cy - R, cx, cy + R);
  body.addColorStop(0, u.color); body.addColorStop(1, u.cloak);
  c.fillStyle = u.flash > 0.4 ? '#ffffff' : body;
  c.beginPath();
  c.moveTo(cx, cy - R - 4);
  c.quadraticCurveTo(cx + R, cy - R * 0.3, cx + R * 0.82, cy + R);
  c.quadraticCurveTo(cx, cy + R * 0.72, cx - R * 0.82, cy + R);
  c.quadraticCurveTo(cx - R, cy - R * 0.3, cx, cy - R - 4);
  c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = 1.5; c.stroke();
  // hood + face
  c.fillStyle = u.cloak;
  c.beginPath(); c.arc(cx, cy - R * 0.52, R * 0.52, 0, 7); c.fill();
  c.fillStyle = u.side === 'hero' ? '#f4cfa4' : '#cfd8e2';
  c.beginPath(); c.arc(cx, cy - R * 0.46, R * 0.36, 0, 7); c.fill();
  c.fillStyle = u.side === 'hero' ? '#26303a' : '#7a1f2b';
  c.beginPath(); c.arc(cx - 4, cy - R * 0.48, 1.8, 0, 7); c.arc(cx + 4, cy - R * 0.48, 1.8, 0, 7); c.fill();
  if (u.boss) { // horned crown
    c.strokeStyle = '#e8d8ff'; c.lineWidth = 3;
    for (const s of [-1, 1]) {
      c.beginPath(); c.moveTo(cx + s * 8, cy - R - 2);
      c.quadraticCurveTo(cx + s * 20, cy - R - 12, cx + s * 16, cy - R - 22); c.stroke();
    }
  }
  // class glyph medallion + weapon stroke
  c.fillStyle = 'rgba(10,18,24,0.85)';
  c.beginPath(); c.arc(cx, cy + R * 0.34, 9.5, 0, 7); c.fill();
  c.strokeStyle = u.color; c.lineWidth = 1.6; c.stroke();
  text(c, u.glyph, cx, cy + R * 0.36, 12, '#ffe9b0', 'center', '700', 'Georgia, serif');
  c.strokeStyle = '#e8eef4'; c.lineWidth = 2.6;
  c.beginPath(); c.moveTo(cx + R * 0.62, cy + R * 0.55); c.lineTo(cx + R * 1.12, cy - R * 0.5); c.stroke();
  c.restore();
  // name + HP bar (never dimmed); dark pill keeps stacked labels readable
  c.fillStyle = 'rgba(8,16,22,0.72)';
  rr(c, cx - 26, cy - R - 22, 52, 17, 8); c.fill();
  text(c, u.name, cx, cy - R - 13, 12.5, u.side === 'hero' ? '#ffe9b0' : '#ffb0a0', 'center', '700');
  const bw = 40, frac = Math.max(0, u.hp / u.maxHp);
  c.fillStyle = 'rgba(0,0,0,0.65)'; c.fillRect(cx - bw / 2, cy + R + 8, bw, 6);
  c.fillStyle = frac > 0.5 ? '#5ad66e' : frac > 0.25 ? '#f2c14e' : '#e04a3a';
  c.fillRect(cx - bw / 2 + 1, cy + R + 9, (bw - 2) * frac, 4);
}

// ---- chrome: top bar, panel, log, initiative -------------------------------
function panelBox(c, x, y, w, h) {
  rr(c, x, y, w, h, 10);
  const grad = c.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, 'rgba(24,42,54,0.96)'); grad.addColorStop(1, 'rgba(13,26,34,0.96)');
  c.fillStyle = grad; c.fill();
  c.strokeStyle = 'rgba(242,193,78,0.45)'; c.lineWidth = 1.5; c.stroke();
}

function drawTopBar(c, g) {
  panelBox(c, 16, 10, W - 32, 42);
  text(c, '🏮 EMBERWATCH', 34, 31, 21, '#ffd98a', 'left', '700');
  text(c, 'Lantern Ford · 12×9', 238, 31, 14, '#9fc4c9');
  const phaseTxt = g.phase === 'player' ? 'LANTERN WATCH PHASE' : g.phase === 'enemy' ? 'HOLLOW COMPANY PHASE' : '…';
  text(c, `TURN ${g.turn}`, 470, 31, 19, '#ffffff', 'center', '700');
  text(c, phaseTxt, 640, 31, 15, g.phase === 'player' ? '#7fe8dc' : '#ff9a8a', 'center', '700');
  text(c, `Foes ${foes(g).length}/8 · Heroes ${heroes(g).length}/5`, 850, 31, 15, '#ffe9b0', 'center');
  text(c, muted ? '🔇 [M]' : '🔊 [M]', W - 70, 31, 14, '#9fc4c9', 'center');
}

function button(c, b, enabled, accent = false) {
  rr(c, b.x, b.y, b.w, b.h, 8);
  c.fillStyle = !enabled ? 'rgba(60,70,80,0.5)' : accent ? '#b96a1e' : 'rgba(38,66,82,0.95)';
  c.fill();
  c.strokeStyle = enabled ? 'rgba(255,217,138,0.8)' : 'rgba(255,255,255,0.15)'; c.lineWidth = 1.5; c.stroke();
  text(c, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 15, enabled ? '#fff3d6' : '#8a97a3', 'center', '700');
}

function unitCard(c, g, u, y) {
  if (!u) {
    text(c, 'Select a hero (click, Tab, or arrows + Enter).', PANEL_X + 16, y + 22, 15, '#cfe3ee');
    text(c, 'Blue tiles = move · Red tiles = strike range.', PANEL_X + 16, y + 48, 14, '#9fc4c9');
    text(c, 'Forest & shrine protect; hills extend bows.', PANEL_X + 16, y + 72, 14, '#9fc4c9');
    return;
  }
  // portrait medallion
  glow(c, PANEL_X + 52, y + 46, 52, 'rgba(255,190,90,0.8)', 0.3);
  const grad = c.createLinearGradient(PANEL_X + 20, y + 12, PANEL_X + 84, y + 80);
  grad.addColorStop(0, u.color); grad.addColorStop(1, u.cloak);
  c.fillStyle = grad; c.beginPath(); c.arc(PANEL_X + 52, y + 46, 33, 0, 7); c.fill();
  c.strokeStyle = u.side === 'hero' ? '#39d0c4' : '#e04a3a'; c.lineWidth = 3; c.stroke();
  text(c, u.glyph, PANEL_X + 52, y + 48, 32, '#fff3d6', 'center', '700');
  text(c, `${u.name} — ${u.title}`, PANEL_X + 100, y + 24, 20, '#ffe9b0', 'left', '700');
  text(c, `${u.cls} · ${u.weapon}`, PANEL_X + 100, y + 48, 13.5, '#cfe3ee');
  const terr = TERRAIN[MAP[u.y][u.x]];
  text(c, `On ${terr.name}: ${terr.note}`, PANEL_X + 100, y + 68, 13, '#9fc4c9');
  // HP bar + stat line
  const frac = Math.max(0, u.hp / u.maxHp);
  c.fillStyle = 'rgba(0,0,0,0.6)'; rr(c, PANEL_X + 16, y + 92, 330, 16, 5); c.fill();
  c.fillStyle = frac > 0.5 ? '#5ad66e' : frac > 0.25 ? '#f2c14e' : '#e04a3a';
  if (frac > 0) { rr(c, PANEL_X + 17, y + 93, 328 * frac, 14, 5); c.fill(); }
  text(c, `HP ${Math.max(0, u.hp)}/${u.maxHp}`, PANEL_X + 181, y + 101, 13, '#ffffff', 'center', '700');
  const status = !u.alive ? 'FALLEN' : u.side === 'foe' ? 'ENEMY' : u.acted ? 'ACTED ✓' : u.moved ? 'MOVED — choose action' : 'READY';
  text(c, status, PANEL_X + 520, y + 100, 14, u.acted ? '#8a97a3' : '#7fe8dc', 'right', '700');
  text(c, `ATK ${u.atk}   DEF ${u.def}   SKL ${u.skl}   MOVE ${u.move}   RANGE ${u.range[0]}–${u.range[1]}${u.heal ? `   HEAL ${u.heal}` : ''}${u.splash ? '   SPLASH' : ''}${u.flying ? '   FLIES' : ''}`,
    PANEL_X + 16, y + 128, 15, '#ffffff', 'left', '700', 'ui-monospace, monospace');
  text(c, u.blurb, PANEL_X + 16, y + 150, 13.5, '#b9d2dc');
}

function drawPreview(c, g, y) {
  const p = g.preview;
  panelBox(c, PANEL_X + 12, y, 512, 92);
  if (!p) {
    text(c, '⚔  DAMAGE PREVIEW', PANEL_X + 28, y + 22, 14, '#ffd98a', 'left', '700');
    text(c, g.mode === 'act' ? 'Hover a red-ringed foe to forecast the strike.'
      : g.mode === 'heal' ? 'Hover a green-ringed ally to forecast healing.'
      : 'Move a hero, then hover a foe in range to forecast.', PANEL_X + 28, y + 50, 14, '#cfe3ee');
    text(c, 'Counterattacks happen when the foe can reach you back.', PANEL_X + 28, y + 72, 13, '#9fc4c9');
    return;
  }
  if (p.heal) {
    text(c, `🏮 ${p.atk.name} heals ${p.def.name}`, PANEL_X + 28, y + 24, 17, '#8fe8a8', 'left', '700');
    text(c, `Restores ${Math.min(p.atk.heal, p.def.maxHp - p.def.hp)} HP → ${Math.min(p.def.maxHp, p.def.hp + p.atk.heal)}/${p.def.maxHp}. No counter.`,
      PANEL_X + 28, y + 56, 15, '#ffffff');
    return;
  }
  const f = p.forecast;
  text(c, `⚔  ${p.atk.name} → ${p.def.name}`, PANEL_X + 28, y + 22, 17, '#ffd98a', 'left', '700');
  text(c, `Hit ${f.hit}% · Damage ${f.dmg}${f.crit ? ` · Crit ${f.crit}%` : ''} · ${p.def.name} HP ${p.def.hp} → ${Math.max(0, p.def.hp - f.dmg)}`,
    PANEL_X + 28, y + 50, 15.5, '#ffffff', 'left', '700');
  text(c, f.counter
    ? `⚠ Counter: ${f.counter.hit}% to hit for ${f.counter.dmg} — ${p.atk.name} HP ${p.atk.hp} → ${Math.max(0, p.atk.hp - f.counter.dmg)}`
    : 'No counterattack — out of the foe’s reach.',
    PANEL_X + 28, y + 74, 14, f.counter ? '#ff9a8a' : '#8fe8a8');
}

const LOG_COLORS = { hit: '#ffd9c9', crit: '#ffd34d', miss: '#9fc4c9', heal: '#8fe8a8', death: '#ff9a8a', turn: '#ffd98a', info: '#cfe3ee' };
function drawLog(c, g, y) {
  panelBox(c, PANEL_X + 12, y, 512, 148);
  text(c, '📜 COMBAT LOG', PANEL_X + 28, y + 20, 14, '#ffd98a', 'left', '700');
  const lines = g.log.slice(-6);
  lines.forEach((entry, i) => {
    text(c, entry.text.length > 60 ? entry.text.slice(0, 59) + '…' : entry.text,
      PANEL_X + 28, y + 46 + i * 17, 13, LOG_COLORS[entry.kind] || '#cfe3ee', 'left', '500', 'ui-monospace, monospace');
  });
}

function drawInitiative(c, g) {
  const y = BY + ROWS * TILE + 14;
  panelBox(c, 16, y, 684, 88);
  text(c, 'ACTIVATION ORDER', 32, y + 18, 12.5, '#ffd98a', 'left', '700');
  text(c, 'Click · Tab cycle · Arrows cursor · Enter confirm · Space end turn · W wait · H heal · D danger · ? help',
    32, y + 72, 12, '#9fc4c9');
  const order = [...g.units].sort((a, b) => (a.side === b.side ? 0 : a.side === 'hero' ? -1 : 1));
  order.forEach((u, i) => {
    const x = 44 + i * 50, cy = y + 44;
    c.save();
    if (!u.alive || (u.side === 'hero' && u.acted)) c.globalAlpha = 0.35;
    const grad = c.createLinearGradient(x, cy - 16, x, cy + 16);
    grad.addColorStop(0, u.color); grad.addColorStop(1, u.cloak);
    c.fillStyle = grad; c.beginPath(); c.arc(x, cy, 16, 0, 7); c.fill();
    c.strokeStyle = g.selected === u ? '#ffd34d' : u.side === 'hero' ? '#39d0c4' : '#e04a3a';
    c.lineWidth = g.selected === u ? 3.5 : 2; c.stroke();
    text(c, u.alive ? u.glyph : '✕', x, cy + 1, 14, '#fff3d6', 'center', '700');
    c.restore();
    const frac = Math.max(0, u.hp / u.maxHp);
    c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(x - 16, cy + 19, 32, 4);
    c.fillStyle = frac > 0.5 ? '#5ad66e' : frac > 0.25 ? '#f2c14e' : '#e04a3a';
    c.fillRect(x - 16, cy + 19, 32 * frac, 4);
  });
  text(c, 'heroes ▸ foes', 684, y + 18, 12, '#9fc4c9', 'right');
}


function drawLegend(c) {
  panelBox(c, PANEL_X, 658, 540, 50);
  const items = [['#2e4a3a','Embergrass'],['#1e3d2c','Pinewood +2DEF'],['#4a4632','Hill +1 rng'],['#14505e','River'],['#5c4630','Bridge'],['#8a3b2e','Shrine heals']];
  items.forEach(([col,label],i)=>{
    const x = PANEL_X + 16 + (i%3)*176, y = 672 + Math.floor(i/3)*22;
    c.fillStyle = col; c.fillRect(x, y-7, 16, 14);
    c.strokeStyle='rgba(255,217,138,0.6)'; c.strokeRect(x+0.5,y-6.5,15,13);
    text(c, label, x+22, y, 12.5, '#cfe3ee');
  });
}

function drawBattle(c, g, time) {
  backdrop(c, time);
  drawTopBar(c, g);
  // board frame + tiles + overlays + units (sorted by row for overlap)
  panelBox(c, BX - 12, BY - 12, COLS * TILE + 24, ROWS * TILE + 24);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(c, g, x, y, time);
  drawOverlays(c, g, time);
  for (const u of [...g.units].sort((a, b) => a.py - b.py)) drawUnit(c, g, u, time);
  // particles + floaters
  for (const p of g.particles) {
    c.save(); c.globalAlpha = Math.max(0, 1 - p.t / p.life); c.fillStyle = p.color;
    c.beginPath(); c.arc(BX + p.x * TILE, BY + p.y * TILE, p.r, 0, 7); c.fill(); c.restore();
  }
  for (const f of g.floaters) {
    c.save(); c.globalAlpha = Math.max(0, 1 - f.t / 1.25);
    const fx = tileCX(f.x), fy = tileCY(f.y) - 34 - f.t * 42;
    c.font = `800 ${f.big ? 30 : 22}px Georgia, serif`; c.textAlign = 'center';
    c.lineWidth = 5; c.strokeStyle = 'rgba(0,0,0,0.75)'; c.strokeText(f.text, fx, fy);
    c.fillStyle = f.color; c.fillText(f.text, fx, fy); c.restore();
  }
  drawInitiative(c, g);
  // right panel: objective, end turn, card, preview, buttons, log
  panelBox(c, PANEL_X, BY - 12, 540, 104);
  text(c, '🎯 OBJECTIVE', PANEL_X + 16, BY + 8, 13, '#ffd98a', 'left', '700');
  text(c, 'Defeat all 8 foes of the Hollow Company.', PANEL_X + 16, BY + 32, 15.5, '#ffffff', 'left', '700');
  text(c, 'Keep Captain Kael standing. The ford must stay lit.', PANEL_X + 16, BY + 54, 13.5, '#cfe3ee');
  button(c, BUTTONS.endTurn, g.phase === 'player' && g.screen === 'battle', true);
  panelBox(c, PANEL_X, 166, 540, 176);
  const focus = (g.hover && unitAt(g, g.hover.x, g.hover.y)) || g.selected || g.focus;
  unitCard(c, g, focus, 178);
  drawPreview(c, g, 350);
  const sel = g.selected;
  button(c, BUTTONS.wait, !!(sel && g.phase === 'player'));
  button(c, BUTTONS.heal, !!(sel && sel.heal && g.phase === 'player'));
  button(c, BUTTONS.undo, !!(sel && sel.moved && !sel.acted && g.phase === 'player'));
  button(c, BUTTONS.help, true);
  drawLog(c, g, 502);
  drawLegend(c);
  // phase banner
  if (g.banner && g.banner.t < 1.6) {
    const a = g.banner.t < 0.25 ? g.banner.t / 0.25 : g.banner.t > 1.25 ? (1.6 - g.banner.t) / 0.35 : 1;
    c.save(); c.globalAlpha = Math.max(0, a);
    c.fillStyle = 'rgba(8,16,22,0.72)'; c.fillRect(0, 300, W, 118);
    text(c, g.banner.text, W / 2, 342, 44, g.banner.color, 'center', '800');
    text(c, g.banner.sub, W / 2, 388, 19, '#e8f2f4', 'center', '600');
    c.restore();
  }
}

// ---- title / end / help -----------------------------------------------------
function silhouette(c, x, y, s, color, flip = 1, lantern = false) {
  c.save(); c.translate(x, y); c.scale(flip * s, s); c.fillStyle = color;
  c.beginPath(); // flared cloak, pointed hood
  c.moveTo(0, -66); c.quadraticCurveTo(14, -52, 15, -34);
  c.quadraticCurveTo(24, 2, 26, 36); c.quadraticCurveTo(0, 28, -26, 36);
  c.quadraticCurveTo(-24, 2, -15, -34); c.quadraticCurveTo(-14, -52, 0, -66); c.fill();
  c.strokeStyle = color; c.lineWidth = 7; c.lineCap = 'round';
  c.beginPath(); c.moveTo(12, -28); c.lineTo(34, -58); c.stroke(); // raised weapon arm
  c.lineWidth = 3.5; c.strokeStyle = 'rgba(220,228,236,0.55)';
  c.beginPath(); c.moveTo(34, -58); c.lineTo(52, -88); c.stroke(); // blade catching dusk
  if (lantern) { // the Watch carry their light into the dark
    c.strokeStyle = color; c.lineWidth = 6;
    c.beginPath(); c.moveTo(-13, -24); c.lineTo(-30, -2); c.stroke();
    glow(c, -32, 6, 30, 'rgba(255,190,90,0.95)', 0.75);
    c.fillStyle = '#ffd98a'; c.beginPath(); c.arc(-32, 6, 5, 0, 7); c.fill();
  }
  c.restore();
}

function drawTitle(c, g, time) {
  // dusk sky, moon, mountain layers, river
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#1b2f4a'); sky.addColorStop(0.45, '#7a4a3a'); sky.addColorStop(0.72, '#c97b3f'); sky.addColorStop(1, '#0e2c34');
  c.fillStyle = sky; c.fillRect(0, 0, W, H);
  glow(c, 1168, 104, 150, 'rgba(255,220,160,0.95)', 0.5);
  c.fillStyle = '#f7e3b0'; c.beginPath(); c.arc(1168, 104, 36, 0, 7); c.fill();
  c.fillStyle = 'rgba(27,47,74,0.9)'; c.beginPath(); c.arc(1186, 94, 31, 0, 7); c.fill();
  for (let i = 0; i < 70; i++) {
    c.save(); c.globalAlpha = 0.25 + hash(i, 21) * 0.6; c.fillStyle = '#fff3d6';
    c.beginPath(); c.arc(hash(i, 22) * W, hash(i, 23) * 260, 1.4, 0, 7); c.fill(); c.restore();
  }
  const ridge = (base, amp, color, seed) => {
    c.fillStyle = color; c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W; x += 40) c.lineTo(x, base - Math.abs(Math.sin(x * 0.006 + seed)) * amp - hash(x, seed) * 26);
    c.lineTo(W, H); c.closePath(); c.fill();
  };
  ridge(470, 150, '#24384a', 2); ridge(540, 110, '#16283a', 5);
  // river band with lantern reflections
  const river = c.createLinearGradient(0, 520, 0, H);
  river.addColorStop(0, '#175263'); river.addColorStop(1, '#0a2e3a');
  c.fillStyle = river; c.fillRect(0, 540, W, H - 540);
  c.strokeStyle = 'rgba(150,230,240,0.35)'; c.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const y = 562 + i * 14, off = Math.sin(time * 1.6 + i * 2.1) * 16;
    c.beginPath(); c.moveTo(80 + off + i * 46, y); c.lineTo(300 + off + i * 46, y); c.stroke();
  }
  // the lantern line: a glowing arc of bridge lanterns across the ford
  for (let i = 0; i <= 14; i++) {
    const t = i / 14, x = 90 + t * (W - 180), y = 548 - Math.sin(t * Math.PI) * 66;
    c.strokeStyle = 'rgba(20,16,10,0.8)'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(x, y + 44); c.lineTo(x, y); c.stroke();
    glow(c, x, y, 44, 'rgba(255,180,80,0.95)', 0.5 + Math.sin(time * 4 + i * 1.3) * 0.16);
    c.fillStyle = '#ffd98a'; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill();
    c.save(); c.globalAlpha = 0.16; c.fillStyle = '#ffb45e';
    c.fillRect(x - 2, 560 + Math.sin(t * Math.PI) * 10, 4, 42); c.restore();
  }
  // heroes left, the Hollow Company right, facing off over the ford
  const heroesX = [150, 235, 320, 405, 490], heroCols = ['#3a2410', '#12362a', '#3d1608', '#3a3010', '#12283d'];
  heroesX.forEach((x, i) => silhouette(c, x, 486 - (i % 2) * 14, 1.05, heroCols[i], 1, true));
  const foeX = [800, 885, 970, 1055, 1140];
  foeX.forEach((x, i) => silhouette(c, x, 482 - (i % 2) * 16, i === 2 ? 1.35 : 1.05, i === 2 ? '#241239' : '#1a2432', -1));
  glow(c, 970, 420, 90, 'rgba(150,90,230,0.9)', 0.35);
  // title block
  c.save(); c.shadowColor = 'rgba(0,0,0,0.7)'; c.shadowBlur = 18;
  text(c, 'E M B E R W A T C H', W / 2, 118, 68, '#ffe2a0', 'center', '800');
  text(c, '— THE LAST LANTERN LINE —', W / 2, 176, 30, '#ffd98a', 'center', '700');
  c.restore();
  INTRO.forEach((line, i) => text(c, line, W / 2, 222 + i * 26, 18, '#f4e8d4', 'center', '600'));
  text(c, '5 heroes · 8 foes · 12×9 grid · forest, hills, river, bridge & wayshrine · one map that ends',
    W / 2, 292, 16.5, '#bfe0e2', 'center', '700');
  const pulse = 0.72 + Math.sin(time * 3.2) * 0.28;
  c.save(); c.globalAlpha = pulse;
  rr(c, W / 2 - 240, 322, 480, 56, 12); c.fillStyle = 'rgba(120,58,14,0.92)'; c.fill();
  c.strokeStyle = '#ffd98a'; c.lineWidth = 2; c.stroke();
  text(c, '▶  CLICK OR PRESS ENTER TO BEGIN', W / 2, 351, 23, '#fff3d6', 'center', '800');
  c.restore();
  text(c, 'Kael ⚔ · Mira 🏹 · Soren 🔥 · Wren 🏮 · Talia 🔱      vs      Vane the Wraithlord & the Hollow Company',
    W / 2, 680, 16, '#ffe9b0', 'center', '700');
  text(c, 'Mouse + keyboard · ? for help · M mute · deterministic ?seed= supported', W / 2, 704, 13.5, '#9fc4c9', 'center');
}

function drawEnd(c, g, time) {
  const win = g.screen === 'victory';
  c.fillStyle = win ? 'rgba(16,18,10,0.9)' : 'rgba(8,6,18,0.92)';
  c.fillRect(0, 0, W, H);
  for (let i = 0; i <= 10; i++) {
    const x = 140 + i * 100, y = 150 - Math.sin((i / 10) * Math.PI) * 40;
    glow(c, x, y, 52, win ? 'rgba(255,190,90,0.95)' : 'rgba(120,130,160,0.7)', win ? 0.65 : 0.25);
    c.fillStyle = win ? '#ffd98a' : '#5a6a7a'; c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill();
  }
  const star = mvp(g);
  text(c, win ? 'VICTORY' : 'THE LANTERNS GO OUT', W / 2, 238, 64, win ? '#ffd34d' : '#b48ce8', 'center', '800');
  text(c, win ? 'Lantern Ford stays lit. The Hollow Company breaks on the bridge and the river takes the rest.'
              : 'Kael has fallen, and the ford goes dark behind him. The river keeps what it is owed.',
    W / 2, 296, 19, '#f4e8d4', 'center', '600');
  panelBox(c, W / 2 - 330, 336, 660, 196);
  const rows = [
    ['Turns taken', String(g.turn)],
    ['Foes slain', `${g.stats.slain} / 8`],
    ['Heroes lost', `${g.stats.lost} / 5`],
    ['Heroes standing', heroes(g).map((h) => `${h.name} (${h.hp} HP)`).join(' · ') || 'none'],
    ['MVP', star ? `${star.name} — ${star.dealt} damage, ${star.kills} kill${star.kills === 1 ? '' : 's'}` : '—'],
  ];
  rows.forEach(([k, v], i) => {
    text(c, k, W / 2 - 290, 372 + i * 34, 17, '#9fc4c9', 'left', '700');
    text(c, v, W / 2 + 290, 372 + i * 34, 17, '#ffffff', 'right', '700');
  });
  const pulse = 0.72 + Math.sin(time * 3.2) * 0.28;
  c.save(); c.globalAlpha = pulse;
  text(c, 'Press R or click to play again', W / 2, 586, 22, '#ffe9b0', 'center', '800');
  c.restore();
}

function drawHelp(c) {
  c.fillStyle = 'rgba(6,12,18,0.88)'; c.fillRect(0, 0, W, H);
  panelBox(c, 240, 70, 800, 580);
  text(c, '🏮 HOW TO COMMAND THE WATCH', W / 2, 116, 30, '#ffd98a', 'center', '800');
  const lines = [
    ['Goal', 'Defeat all 8 foes. If Captain Kael falls, you lose on the spot.'],
    ['Your phase', 'Each hero may move once and act once (strike, heal, or Wait), in any order.'],
    ['Move', 'Click a hero → blue tiles are reachable → click a tile. Forest/hills cost 2.'],
    ['Strike', 'After moving, red tiles are in range; hover a foe for the damage forecast,'],
    ['', 'then click to strike. Foes counterattack if you are inside their range.'],
    ['Classes', 'Mira shoots 2–3 · Soren splashes neighbours · Talia reaches 1–2, moves 6 ·'],
    ['', 'Wren heals 13 (H) · Kael anchors the line. Hills give ranged units +1 range.'],
    ['Terrain', 'Pinewood +2 DEF/+15 avoid · Watch Hill +1 DEF · Wayshrine heals 6/turn ·'],
    ['', 'the river blocks everyone except wraiths — hold the Lantern Bridge.'],
    ['Keys', 'Tab cycle hero · Arrow keys cursor · Enter confirm · Space end turn'],
    ['', 'W wait · H heal · U undo · D danger zone · Esc cancel · M mute · ? help'],
    ['Enemy phase', 'The Hollow Company advances on the nearest hero and strikes.'],
    ['', 'Watch the combat log: every hit, miss and counter is explained.'],
  ];
  lines.forEach(([k, v], i) => {
    if (k) text(c, k, 300, 168 + i * 34, 16.5, '#ffd98a', 'left', '700');
    text(c, v, 452, 168 + i * 34, 16.5, '#e8f2f4');
  });
  text(c, 'Press ? or Esc to return to the ford', W / 2, 618, 17, '#9fc4c9', 'center', '700');
}
