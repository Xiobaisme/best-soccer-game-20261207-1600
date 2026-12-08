// Garuda Strikers — keyboard and mouse, nothing else.
// One job: turn raw events into a clean per-frame input state the game reads.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set(); // keys pressed since the last frame was consumed
    this.mouse = { x: 0, y: 0, inside: false };
    this.clickQueue = []; // {x, y} in canvas coordinates, consumed by the game
    this._onKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.key.toLowerCase());
      this.keys.add(e.key.toLowerCase());
    };
    this._onKeyUp = (e) => this.keys.delete(e.key.toLowerCase());
    this._onBlur = () => {
      this.keys.clear();
      this.pressed.clear();
    };
    this._onMouseMove = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - rect.left) / rect.width) * this.canvas.width;
      this.mouse.y = ((e.clientY - rect.top) / rect.height) * this.canvas.height;
      this.mouse.inside = true;
    };
    this._onMouseDown = (e) => {
      this._onMouseMove(e);
      this.clickQueue.push({ x: this.mouse.x, y: this.mouse.y, button: e.button });
    };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    this.canvas.addEventListener('mousemove', this._onMouseMove);
    this.canvas.addEventListener('mousedown', this._onMouseDown);
  }

  down(...names) {
    return names.some((n) => this.keys.has(n));
  }

  // True once, the frame after the key went down.
  wasPressed(...names) {
    return names.some((n) => this.pressed.has(n));
  }

  // Movement vector from WASD or the arrow keys, normalised.
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.down('a', 'arrowleft')) x -= 1;
    if (this.down('d', 'arrowright')) x += 1;
    if (this.down('w', 'arrowup')) y -= 1;
    if (this.down('s', 'arrowdown')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.hypot(x, y);
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  sprinting() {
    return this.down('shift');
  }

  // Call at the end of every frame: edge-triggered keys fire exactly once.
  endFrame() {
    this.pressed.clear();
  }

  takeClicks() {
    const clicks = this.clickQueue;
    this.clickQueue = [];
    return clicks;
  }
}
