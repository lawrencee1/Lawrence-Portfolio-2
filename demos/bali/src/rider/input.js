// Keyboard, mouse, gamepad and touch, all turned into one small set of wishes: `hand` = { steer, gas, brake, sprint, back } plus look = { dx, dy, zoom, held }.
import { clamp } from './physics.js';
const KEYS = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', ShiftLeft: 'sprint', ShiftRight: 'sprint', Space: 'brake' };
const TAPS = { KeyE: 'bell', KeyB: 'bell', KeyC: 'camera', KeyR: 'reset', KeyT: 'auto', KeyO: 'outfit' };
const CSS = `
.rd-touch{position:absolute;inset:0;pointer-events:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;touch-action:none;color:#fff;font:600 11px/1 system-ui,sans-serif;letter-spacing:.02em}
.rd-touch[hidden]{display:none}
.rd-touch>*{pointer-events:auto;touch-action:none}
.rd-zone{position:absolute;left:0;bottom:0;width:min(46vw,260px);height:210px}
.rd-pad{position:absolute;left:calc(22px + env(safe-area-inset-left));bottom:calc(30px + env(safe-area-inset-bottom));width:152px;height:76px;border-radius:38px;background:rgba(18,28,22,.42);border:1.5px solid rgba(255,255,255,.45);box-sizing:border-box;pointer-events:none}
.rd-pad:before,.rd-pad:after{content:"";position:absolute;top:50%;width:9px;height:9px;margin-top:-5px;border:solid rgba(255,255,255,.75);border-width:2px 0 0 2px}
.rd-pad:before{left:13px;transform:rotate(-45deg)}.rd-pad:after{right:13px;transform:rotate(135deg)}
.rd-knob{position:absolute;left:50%;top:50%;width:60px;height:60px;margin:-30px;border-radius:50%;background:rgba(255,248,232,.9);box-shadow:0 2px 8px rgba(0,0,0,.35)}
.rd-touch button{position:absolute;display:grid;place-items:center;align-content:center;gap:4px;padding:0;margin:0;border-radius:50%;border:1.5px solid rgba(255,255,255,.5);background:rgba(18,28,22,.46);color:#fff;font:inherit;-webkit-tap-highlight-color:transparent}
.rd-touch button svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.rd-touch button.on{background:rgba(255,248,232,.92);color:#1c2a20}
.rd-touch button:focus-visible{outline:3px solid #f2c94c;outline-offset:2px}
.rd-go{right:calc(20px + env(safe-area-inset-right));bottom:calc(26px + env(safe-area-inset-bottom));width:92px;height:92px}
.rd-go.fast{box-shadow:0 0 0 7px rgba(242,201,76,.6)}
.rd-stop{right:calc(122px + env(safe-area-inset-right));bottom:calc(22px + env(safe-area-inset-bottom));width:64px;height:64px}
.rd-bell{right:calc(104px + env(safe-area-inset-right));bottom:calc(98px + env(safe-area-inset-bottom));width:54px;height:54px}
.rd-view{right:calc(40px + env(safe-area-inset-right));bottom:calc(130px + env(safe-area-inset-bottom));width:50px;height:50px}
.rd-auto{left:calc(22px + env(safe-area-inset-left));bottom:calc(118px + env(safe-area-inset-bottom));width:auto!important;min-width:84px;height:48px;border-radius:24px!important;padding:0 14px!important;grid-auto-flow:column}
@media (orientation:landscape) and (max-height:380px){.rd-pad{bottom:calc(16px + env(safe-area-inset-bottom))}.rd-auto{bottom:calc(100px + env(safe-area-inset-bottom))}}`;
const svg = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`, ICON = { go: svg('<path d="M12 20V5M6 11l6-6 6 6"/>'), stop: svg('<rect x="6" y="6" width="12" height="12" rx="2"/>'), bell: svg('<path d="M4 17h16a8 8 0 0 0-16 0ZM12 9V6M10 6h4M9 20h6"/>'), view: svg('<path d="M2.5 12C5 7.500 8.500 5.500 12 5.500s7 2 9.500 6.500c-2.500 4.500-6 6.500-9.500 6.500S5 16.500 2.500 12Z"/><circle cx="12" cy="12" r="3"/>'), auto: svg('<path d="M4 18c6 0 3-12 9-12h4M14 3l3 3-3 3"/>') };
/** For the help page: [keys, what they do]. */
export const CONTROLS = [['W ↑', 'Pedal'], ['S ↓', 'Brake, then roll back'], ['A D', 'Steer'], ['Shift', 'Pedal harder'], ['Space', 'Brake'], ['B', 'Ring the bell'], ['C', 'Change the view'], ['T', 'Auto ride on or off'], ['O', 'Change clothes'], ['R', 'Back onto the road']];
export class Input {
  constructor(ctx, act) {
    this.ctx = ctx; this.act = act; this.k = {}; this.t = { steer: 0, gas: 0, brake: 0, sprint: 0 }; this.steer = 0; this.look = { dx: 0, dy: 0, zoom: 0, held: false }; this.padWas = {}; const live = () => ctx.mode === 'ride' && !ctx.shot, typing = e => (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName) && e.target.type !== 'checkbox') || e.target?.isContentEditable;
    addEventListener('keydown', e => { if (!live() || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return; const k = KEYS[e.code], onButton = /^(BUTTON|A|INPUT)$/.test(e.target?.tagName); if (k === 'brake' && onButton) return; if (k) { this.k[k] = 1; if (e.code !== 'ShiftLeft' && e.code !== 'ShiftRight') e.preventDefault(); } else if (TAPS[e.code] && !e.repeat) act(TAPS[e.code]); });
    addEventListener('keyup', e => { const k = KEYS[e.code]; if (k) this.k[k] = 0; }); const off = () => { this.k = {}; Object.assign(this.t, { steer: 0, gas: 0, brake: 0, sprint: 0 }); }; addEventListener('blur', off); ctx.on('mode', () => { off(); if (this.box) this.box.hidden = ctx.mode !== 'ride'; });
    // drag to look around (mouse or finger), wheel to come closer
    const cv = document.querySelector('#view'); let id = null, px = 0, py = 0; if (cv) {
      cv.addEventListener('pointerdown', e => { if (!live() || id !== null) return; id = e.pointerId; px = e.clientX; py = e.clientY; this.look.held = true; try { cv.setPointerCapture(id); } catch {} });
      cv.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const s = 4.2 / Math.max(500, Math.min(innerWidth, 1300)); this.look.dx += (e.clientX - px) * s; this.look.dy += (e.clientY - py) * s * .8; px = e.clientX; py = e.clientY; }); const up = e => { if (e.pointerId === id) { id = null; this.look.held = false; } }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(n, up);
      cv.addEventListener('wheel', e => { if (!live()) return; e.preventDefault(); this.look.zoom += clamp(e.deltaY, -120, 120) * .0012; }, { passive: false });
    }
    if (ctx.phone && !ctx.shot) this._touch();
  }
  _touch() {
    const ui = document.querySelector('#ui'); if (!ui) return; const st = document.createElement('style'); st.textContent = CSS; document.head.append(st); const box = this.box = document.createElement('div'); box.className = 'rd-touch'; box.hidden = this.ctx.mode !== 'ride';
    box.innerHTML = `<div class="rd-zone" role="slider" aria-label="Steer" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="0"></div><div class="rd-pad" aria-hidden="true"><div class="rd-knob"></div></div><button type="button" class="rd-auto" aria-pressed="false">${ICON.auto}<span>Auto ride</span></button><button type="button" class="rd-view" aria-label="Change view">${ICON.view}</button><button type="button" class="rd-bell" aria-label="Ring the bell">${ICON.bell}</button><button type="button" class="rd-stop" aria-label="Brake. When you stand still, press to roll back">${ICON.stop}</button><button type="button" class="rd-go" aria-label="Pedal. Slide up to go faster">${ICON.go}<span>Pedal</span></button>`; ui.append(box);
    const q = s => box.querySelector(s), t = this.t, pad = q('.rd-pad'), knob = q('.rd-knob'), zone = q('.rd-zone'); box.addEventListener('contextmenu', e => e.preventDefault()); box.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
    const drag = (el, on, move, off) => { let id = null; el.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; try { el.setPointerCapture(id); } catch {} e.preventDefault(); on(e); }); el.addEventListener('pointermove', e => { if (e.pointerId === id) move?.(e); }); const up = e => { if (e.pointerId === id) { id = null; off?.(e); } }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, up); };
    let cx = 0; const set = x => { t.steer = clamp((x - cx) / 50, -1, 1); knob.style.transform = `translateX(${t.steer * 38}px)`; zone.setAttribute('aria-valuenow', Math.round(t.steer * 100)); }; drag(zone, e => { const r = pad.getBoundingClientRect(); cx = clamp(e.clientX, r.left + 38, r.right - 38); set(e.clientX); }, e => set(e.clientX), () => { t.steer = 0; knob.style.transform = ''; zone.setAttribute('aria-valuenow', 0); });
    let y0 = 0; const go = q('.rd-go'); drag(go, e => { y0 = e.clientY; t.gas = 1; go.classList.add('on'); }, e => { t.sprint = y0 - e.clientY > 34 ? 1 : 0; go.classList.toggle('fast', !!t.sprint); }, () => { t.gas = t.sprint = 0; go.classList.remove('on', 'fast'); });
    const stop = q('.rd-stop'); drag(stop, () => { t.brake = 1; t.back = Math.abs(this.ctx.player.speed) < .3; /* held: stop and stay. Pressed again when standing: roll back */ stop.classList.add('on'); }, null, () => { t.brake = 0; stop.classList.remove('on'); }); for (const [c, a] of [['.rd-bell', 'bell'], ['.rd-view', 'camera'], ['.rd-auto', 'auto']]) { const b = q(c); drag(b, () => { b.classList.add('on'); this.act(a); }, null, () => b.classList.toggle('on', a === 'auto' && !!this.ctx.autoRide)); b.addEventListener('click', e => { if (e.detail === 0) this.act(a); }); }
    this.autoB = q('.rd-auto');
  }
  /** Buttons that follow the state set elsewhere (for example from the menu). */
  sync() { const a = !!this.ctx.autoRide; if (this.autoB && this.autoWas !== a) { this.autoWas = a; this.autoB.classList.toggle('on', a); this.autoB.setAttribute('aria-pressed', a); } }
  read(dt, hand) {
    const k = this.k, t = this.t; let steer = (k.right ? 1 : 0) - (k.left ? 1 : 0), gas = k.up ? 1 : 0, brake = k.brake ? 1 : 0, sprint = !!k.sprint, down = k.down ? 1 : 0, analog = null;
    if (t.steer) analog = Math.sign(t.steer) * Math.abs(t.steer) ** 1.25; gas = Math.max(gas, t.gas); if (t.brake) { if (t.back) down = 1; else brake = 1; } sprint ||= !!t.sprint;
    const pads = this.ctx.shot ? [] : navigator.getGamepads?.() || []; for (const g of pads) { if (!g?.connected || g.buttons.length < 8) continue; const x = g.axes[0] || 0, b = i => g.buttons[i]?.value || 0; if (Math.abs(x) > .13) analog = Math.sign(x) * ((Math.abs(x) - .13) / .87) ** 1.3; else if (b(14) || b(15)) steer = b(15) - b(14); gas = Math.max(gas, b(7), b(0), b(12)); if (b(6) > .1 || b(13)) down = Math.max(b(6), b(13)); if (b(5) || b(10)) sprint = true; if (b(4)) brake = 1; const rx = g.axes[2] || 0, ry = g.axes[3] || 0; if (Math.abs(rx) > .16 || Math.abs(ry) > .16) { this.look.dx -= rx * dt * 2.4; this.look.dy -= ry * dt * 1.6; }
      if (this.ctx.mode === 'ride') for (const [i, a] of [[1, 'bell'], [3, 'camera'], [8, 'reset'], [2, 'auto']]) { const on = !!b(i); if (on && !this.padWas[i]) this.act(a); this.padWas[i] = on; } break; }
    if (analog !== null) this.steer += (analog - this.steer) * (1 - Math.exp(-dt * 16)); else { const r = steer ? (Math.sign(steer) === Math.sign(this.steer) || !this.steer ? 4.2 : 8) : 6.5; this.steer += clamp(steer - this.steer, -dt * r, dt * r); }
    hand.steer = Math.abs(this.steer) < .002 ? 0 : this.steer; hand.gas = gas; hand.sprint = sprint; hand.back = down > .1; hand.brake = Math.max(brake, down); if (gas && down && !brake) hand.gas = 0; return hand;
  }
}
