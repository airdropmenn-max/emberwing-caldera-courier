// Keyboard and mouse flight controls. Keys bank and pitch the plane, the mouse
// steers by position, the wheel works the throttle, click drops the crate.
export class FlightInput {
  constructor(canvas, hooks) {
    this.keys = new Set();
    this.mouseX = 0; // -1..1 across the screen
    this.mouseY = 0;
    this.mouseSteer = false;
    this.hooks = hooks;
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) hooks.onKey(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    canvas.addEventListener('pointermove', (e) => {
      this.mouseX = (e.clientX / window.innerWidth) * 2 - 1;
      this.mouseY = (e.clientY / window.innerHeight) * 2 - 1;
      this.mouseSteer = true;
    });
    canvas.addEventListener('pointerdown', (e) => { hooks.onPointer(e); });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      hooks.onWheel(e.deltaY < 0 ? 0.06 : -0.06);
    }, { passive: false });
  }

  // Returns {bank, pitch, throttleDelta} each frame: bank/pitch in -1..1.
  poll() {
    const k = this.keys;
    let bank = 0, pitch = 0, throttleDelta = 0;
    if (k.has('ArrowLeft') || k.has('KeyA')) bank -= 1;
    if (k.has('ArrowRight') || k.has('KeyD')) bank += 1;
    if (k.has('ArrowUp') || k.has('KeyW')) pitch += 1; // pull up
    if (k.has('ArrowDown') || k.has('KeyS')) pitch -= 1;
    if (k.has('ShiftLeft') || k.has('ShiftRight') || k.has('Equal')) throttleDelta += 0.55;
    if (k.has('ControlLeft') || k.has('ControlRight') || k.has('Minus')) throttleDelta -= 0.55;
    if (bank === 0 && pitch === 0 && this.mouseSteer) {
      bank = Math.max(-1, Math.min(1, this.mouseX * 1.6));
      pitch = Math.max(-1, Math.min(1, -this.mouseY * 1.3));
      if (Math.abs(bank) < 0.08) bank = 0;
      if (Math.abs(pitch) < 0.08) pitch = 0;
    }
    return { bank, pitch, throttleDelta, brake: k.has('KeyB') };
  }
}

export const CONTROL_LINES = [
  'A/D or ←/→ bank · W/S or ↑/↓ pitch · mouse steers',
  'SHIFT/CTRL or wheel throttle · SPACE/click drop crate',
  'B brake · C livery · V camera · P pause · M mute · R restart leg',
];
