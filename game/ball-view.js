// Draws living balls on one canvas. Each ball is its own instance of brovka.riv.
// The game owns position and emotion; this file only passes them to Rive and draws.
import Rive from '../vendor/canvas_advanced.mjs';

export const ART = 240;        // artboard side
export const ART_RADIUS = 80;  // ball radius inside the artboard

export const COLORS = {
  orange: { bodyColor: 0xffff6723, shadeColor: 0xffd1541d, seamColor: 0xff943c14 }, // #FF6723
  clay: { bodyColor: 0xffcd622c, shadeColor: 0xffa85024, seamColor: 0xff77391a }, // #CD622C
  red: { bodyColor: 0xffd83f2d, shadeColor: 0xffb13425, seamColor: 0xff7d251a }, // #D83F2D
  ember: { bodyColor: 0xffe4612d, shadeColor: 0xffbb5025, seamColor: 0xff84381a }, // #E4612D
};

export async function createBallView(canvases, base = new URL('..', import.meta.url)) {
  // The runtime asks for its build name; the package ships the same file as rive.wasm.
  const rive = await Rive({ locateFile: (name) => new URL(`vendor/${name.includes('fallback') ? 'rive_fallback' : 'rive'}.wasm`, base).href });
  const reply = await fetch(new URL('assets/brovka.riv', base));
  if (!reply.ok) throw new Error(`brovka.riv: ${reply.status}`);
  const file = await rive.load(new Uint8Array(await reply.arrayBuffer()));
  // Two canvases let the near half of the hoop stand between the balls behind it and in front of it.
  const renderers = [canvases].flat().map(c => rive.makeRenderer(c));
  const balls = [];

  function add(color = 'orange') {
    const artboard = file.artboardByName('Brovka');
    const machine = new rive.StateMachineInstance(artboard.stateMachineByName('State Machine 1'), artboard);
    const data = file.viewModelByName('Ball').instance();
    const numbers = {};
    for (const n of ['turn', 'tilt', 'lookX', 'lookY', 'stretch', 'moveAngle', 'hitAngle']) numbers[n] = data.number(n);
    const triggers = { hitSoft: data.trigger('hitSoft'), hitHard: data.trigger('hitHard'), poke: data.trigger('poke') };
    const emotion = data.enum('emotion');
    machine.bindViewModelInstance(data);
    const ball = {
      x: 0, y: 0, radius: 33, visible: true, on: 0,
      // Own clock speed, so that the balls drift apart and do not blink together.
      speed: .8 + (balls.length * 3 % 8) * .055,
      set(values) { for (const k in values) numbers[k].value = values[k]; },
      fire(name) { triggers[name].trigger(); },
      get emotion() { return emotion.value; },
      set emotion(v) { if (emotion.value !== v) emotion.value = v; },
      paint(name) { for (const [k, v] of Object.entries(COLORS[name])) data.color(k).value = v; },
      advance(sec) { machine.advanceAndApply(sec * this.speed); },
      artboard,
    };
    ball.emotion = 'idle';
    ball.paint(color);
    ball.advance(0);
    balls.push(ball);
    return ball;
  }

  // ratio: canvas pixels per scene unit
  function draw(sec, ratio = 1) {
    renderers.forEach(r => r.clear());
    for (const b of balls) {
      b.advance(sec);
      if (!b.visible) continue;
      const renderer = renderers[b.on];
      const k = (b.radius / ART_RADIUS) * ratio;
      renderer.save();
      // the canvas build takes six numbers here, not a Mat2D as its typings say
      renderer.transform(k, 0, 0, k, b.x * ratio - (ART / 2) * k, b.y * ratio - (ART / 2) * k);
      b.artboard.draw(renderer);
      renderer.restore();
    }
    renderers.forEach(r => r.flush());
    rive.resolveAnimationFrame();
  }

  return { add, draw, balls, file, rive };
}
