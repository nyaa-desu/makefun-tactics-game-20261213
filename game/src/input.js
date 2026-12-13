// Input translation only: pixels -> tiles/buttons, keys -> named commands.
// All rules decisions stay in main.js so mouse and keyboard can never disagree.
import { W, H, COLS, ROWS, TILE, BX, BY } from './data.js';
import { BUTTONS } from './render.js';

export function attachInput(canvas, handlers) {
  const toGame = (ev) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) * (W / rect.width),
      y: (ev.clientY - rect.top) * (H / rect.height),
    };
  };
  const tileOf = (p) => {
    const x = Math.floor((p.x - BX) / TILE), y = Math.floor((p.y - BY) / TILE);
    return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
  };
  const buttonOf = (p) => {
    for (const [name, b] of Object.entries(BUTTONS)) {
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) return name;
    }
    return null;
  };

  canvas.addEventListener('mousemove', (ev) => {
    const p = toGame(ev);
    handlers.hover(tileOf(p), p);
  });
  canvas.addEventListener('click', (ev) => {
    const p = toGame(ev);
    const btn = buttonOf(p);
    if (btn) { handlers.button(btn); return; }
    handlers.click(tileOf(p), p);
  });
  canvas.addEventListener('touchstart', (ev) => {
    const t = ev.changedTouches[0];
    const p = toGame(t);
    const btn = buttonOf(p);
    if (btn) handlers.button(btn); else handlers.click(tileOf(p), p);
    ev.preventDefault();
  }, { passive: false });

  window.addEventListener('keydown', (ev) => {
    const k = ev.key;
    const cmd =
      k === 'Tab' ? 'tab' :
      k === 'Enter' ? 'confirm' :
      k === ' ' ? 'endTurn' :
      k === 'Escape' ? 'cancel' :
      k === '?' ? 'help' :
      k === 'ArrowUp' ? 'up' :
      k === 'ArrowDown' ? 'down' :
      k === 'ArrowLeft' ? 'left' :
      k === 'ArrowRight' ? 'right' :
      k === 'd' || k === 'D' ? 'danger' :
      k === 'w' || k === 'W' ? 'wait' :
      k === 'h' || k === 'H' ? 'heal' :
      k === 'u' || k === 'U' ? 'undo' :
      k === 'm' || k === 'M' ? 'mute' :
      k === 'r' || k === 'R' ? 'restart' : null;
    if (cmd) { ev.preventDefault(); handlers.key(cmd); }
  });
}
