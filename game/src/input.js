// Keyboard and mouse input. Keys stay held in a set; presses and clicks are queued
// and consumed once per update, so a tap is never read twice.
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    pressedKeys: [],
    clicks: [],
  };
  const handled = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
  window.addEventListener('keydown', (e) => {
    if (handled.includes(e.code)) e.preventDefault();
    if (!e.repeat) input.pressedKeys.push(e.code);
    input.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.code);
  });
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.clicks.push({
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    });
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });
  return input;
}

export function takePressed(input) {
  const out = input.pressedKeys;
  input.pressedKeys = [];
  return out;
}

export function takeClicks(input) {
  const out = input.clicks;
  input.clicks = [];
  return out;
}
