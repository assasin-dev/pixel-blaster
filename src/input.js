// Keyboard + mouse input. Mouse coords are converted to the 480x270 internal canvas space.
const Input = {
  keys: {},          // currently held (by KeyboardEvent.code)
  pressed: {},       // pressed this frame
  mouse: { x: 240, y: 135, down: false },
  clicked: false,    // mouse button went down this frame

  init(canvas) {
    const prevent = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'];
    window.addEventListener('keydown', (e) => {
      if (prevent.includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed[e.code] = true;
      this.keys[e.code] = true;
    });
    window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    window.addEventListener('blur', () => { this.keys = {}; this.mouse.down = false; });

    const setPos = (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * canvas.width / r.width;
      this.mouse.y = (e.clientY - r.top) * canvas.height / r.height;
    };
    window.addEventListener('mousemove', setPos);
    canvas.addEventListener('mousedown', (e) => {
      setPos(e);
      if (e.button === 0) { this.mouse.down = true; this.clicked = true; }
    });
    window.addEventListener('mouseup', (e) => { if (e.button === 0) this.mouse.down = false; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  },

  confirm() { return this.clicked || this.pressed.Enter || this.pressed.Space; },

  endFrame() { this.clicked = false; this.pressed = {}; },
};
