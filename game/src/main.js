// Bootstrap: wires the canvas, the input and the game together. With ?shot=title,
// ?shot=flight, ?shot=discovery or ?shot=end the game stages that scene and draws
// one frame (the screenshots the entry ships); without it, it runs the live loop.
import { STEP } from './config.js';
import { Game } from './game.js';
import { createInput } from './input.js';
import { render } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const game = new Game();
const input = createInput(canvas);

if (shot) {
  const screen = stageShot(shot, game);
  game.screen = screen;
  render(ctx, game, 600);
} else {
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= STEP) {
      game.update(STEP, input, null);
      acc -= STEP;
    }
    render(ctx, game, now);
    window.requestAnimationFrame(frame);
  }
  window.requestAnimationFrame(frame);
}
