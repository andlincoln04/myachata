// All sounds are made here with WebAudio, there are no audio files.
let ctx, out, muted = false, lastHit = 0;
export function unlock() {
  if (!ctx) { ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = muted ? 0 : .5; out.connect(ctx.destination); }
  if (ctx.state === 'suspended') ctx.resume();
}
export function mute(v) { muted = v; if (out) out.gain.value = v ? 0 : .5; }

function tone(from, to, time, gain, type = 'sine', delay = 0) {
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + time);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + time);
  o.connect(g).connect(out); o.start(t); o.stop(t + time + .02);
}
function noise(time, gain, from, to) {
  const t = ctx.currentTime, b = ctx.createBuffer(1, ctx.sampleRate * time, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = b; f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + time);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.0001, t + time);
  s.connect(f).connect(g).connect(out); s.start(t);
}
const SOUNDS = {
  hit(force) { const k = Math.min(1, force / 18); tone(150 + 90 * k, 60, .09 + .07 * k, .12 + .5 * k); },
  rim() { tone(620, 590, .3, .16, 'triangle'); tone(1480, 1450, .18, .07, 'triangle'); },
  tap() { tone(430, 860, .12, .22); },
  throw() { noise(.22, .25, 500, 1900); },
  score() { noise(.28, .3, 3200, 900); [523, 659, 784].forEach((f, i) => tone(f, f, .26, .2, 'triangle', i * .08)); },
  start() { tone(880, 880, .16, .16, 'triangle'); },
  tick() { tone(700, 700, .06, .12, 'triangle'); },
  end() { [784, 659, 523].forEach((f, i) => tone(f, f, .3, .18, 'triangle', i * .14)); },
};
export function play(name, value) {
  if (!ctx || muted) return;
  if (name === 'hit') { if (ctx.currentTime - lastHit < .04) return; lastHit = ctx.currentTime; }
  SOUNDS[name](value);
}
