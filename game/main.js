import { createPhysics, SCENE, R, HOOP } from './physics.js';
import { createBallView } from './ball-view.js';
import { gym, hoopBack, hoopFront } from './scene.js';
import { play, unlock, mute } from './sound.js';

const $ = id => document.getElementById(id);
const ROUND = 60, PAINT = ['orange', 'clay', 'red', 'ember', 'orange', 'red', 'clay', 'ember'];
// What a ball feels: the active feeling with the highest rank is shown. ms: how long it lasts.
const FEEL = {
  score: { rank: 9, ms: 1700 }, hard: { rank: 8, ms: 520 }, tap: { rank: 6, ms: 800 },
  miss: { rank: 4, ms: 1500 }, soft: { rank: 3, ms: 300 }, cheer: { rank: 2, ms: 1100, face: 'tap' },
};
const SLEEP_AFTER = 8000;

$('gym').innerHTML = gym(); $('back').innerHTML = hoopBack(); $('front').innerHTML = hoopFront(5);
$('shadows').innerHTML = PAINT.map(() => `<ellipse cy="${SCENE.floor + 2}" ry="5" fill="#5E3411" opacity="0"/>`).join('');
$('trail').innerHTML = Array.from({ length: 10 }, () => '<circle r="3.5" fill="#B8402F" opacity="0"/>').join('');
const shadows = [...$('shadows').children], dots = [...$('trail').children];

let mode = 'begin', startedAt = 0, endedAt = 0, bulge = 5, drawnBulge = 5, shownTime = '', flyer = null, trail = [], finger = null;
const count = { throw: 0, score: 0, tap: 0, soft: 0, hard: 0 };
const minds = PAINT.map(() => ({ feels: {}, tilt: 0, stretch: 0, calm: 0, glanceAt: 0, gx: 0, gy: 0, from: null }));
const feel = (i, name) => { minds[i].feels[name] = game.now + FEEL[name].ms; minds[i].calm = game.now; };

const game = createPhysics(Matter, {
  gravity: 1.2,
  onEvent(e) {
    if (mode !== 'play') return;
    if (e.type in count) count[e.type]++;
    if (!e.ball) return;
    const i = e.ball.i, b = view.balls[i], mind = minds[i];
    mind.calm = game.now;
    if (e.type in FEEL) feel(i, e.type);
    if (e.type === 'soft' || e.type === 'hard') {
      b.set({ hitAngle: Math.atan2(-e.dir.x, e.dir.y) });
      b.fire(e.type === 'hard' ? 'hitHard' : 'hitSoft');
      play(e.against === 'rim' ? 'rim' : 'hit', e.force);
    }
    if (e.type === 'tap') { b.set({ hitAngle: 0 }); b.fire('poke'); play('tap'); }
    if (e.type === 'throw') { flyer = e.ball; trail = []; mind.feels = {}; play('throw'); }
    if (e.type === 'hold') { mind.feels = {}; if (flyer === e.ball) flyer = null; }
    if (e.type === 'score') {
      play('score'); $('score').textContent = e.score;
      $('plus').animate([{ opacity: 0, transform: 'translateY(20px) scale(.6)' }, { opacity: 1, transform: 'none', offset: .25 }, { opacity: 1, offset: .7 }, { opacity: 0, transform: 'translateY(-30px)' }], { duration: 900, easing: 'ease-out' });
      for (const o of game.balls) if (o !== e.ball && o.held === null && !o.entered) feel(o.i, 'cheer');
    }
  },
});

function begin() {
  unlock(); play('start');
  game.reset(); minds.forEach(m => Object.assign(m, { feels: {}, calm: game.now, from: null })); flyer = null; trail = [];
  mode = 'play'; startedAt = game.now; $('score').textContent = '0';
  $('begin').hidden = $('result').hidden = true; $('play').hidden = false;
  game.start();
}

function finish() {
  if (mode !== 'play') return;
  if (finger !== null) game.release(finger, performance.now(), true);
  finger = null; mode = 'result'; endedAt = performance.now(); play('end');
  const n = game.score, ten = n % 100 > 10 && n % 100 < 20, word = !ten && n % 10 === 1 ? 'попадание' : !ten && n % 10 > 1 && n % 10 < 5 ? 'попадания' : 'попаданий';
  let best = 0; try { best = +localStorage.getItem('myachata-best') || 0; if (n > best) localStorage.setItem('myachata-best', n); } catch {}
  $('total').textContent = n; $('word').textContent = word;
  $('best').textContent = n > best ? 'Это ваш новый рекорд' : `Ваш рекорд ${best}`;
  game.balls.forEach(b => { minds[b.i].from = [b.body.position.x, b.body.position.y]; });
  $('play').hidden = true; $('result').hidden = false;
}

const stage = $('stage'), canvases = [$('inside'), $('outside')];
let k = 1, ratio = 1;
const bezel = $('bezel');
function resize() {
  // On a wide window the game sits in a phone frame; on a real phone it fills the screen.
  const framed = innerWidth / innerHeight > .6, pad = framed ? 56 : 0;
  document.documentElement.classList.toggle('framed', framed);
  k = Math.min((innerWidth - pad) / SCENE.w, (innerHeight - pad) / SCENE.h);
  ratio = k * Math.min(devicePixelRatio || 1, 3);
  stage.style.transform = bezel.style.transform = `scale(${k}) translate(-50%,-50%)`;
  for (const c of canvases) { c.width = Math.round(SCENE.w * ratio); c.height = Math.round(SCENE.h * ratio); }
}
addEventListener('resize', resize); resize();

const at = e => { const r = stage.getBoundingClientRect(); return [(e.clientX - r.left) / k, (e.clientY - r.top) / k]; };
stage.addEventListener('pointerdown', e => {
  if (mode !== 'play' || finger !== null || e.target.closest('button')) return;
  if (game.pointerDown(e.pointerId, ...at(e), e.timeStamp)) { finger = e.pointerId; stage.setPointerCapture(e.pointerId); }
});
stage.addEventListener('pointermove', e => {
  if (e.pointerId !== finger) return;
  for (const p of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) game.pointerMove(finger, ...at(p), p.timeStamp);
});
const up = cancelled => e => { if (e.pointerId === finger) { game.release(finger, e.timeStamp, cancelled); finger = null; } };
stage.addEventListener('pointerup', up(false)); stage.addEventListener('pointercancel', up(true));
$('sound').onclick = () => { const off = $('sound').getAttribute('aria-pressed') !== 'true'; $('sound').setAttribute('aria-pressed', off); $('sound').setAttribute('aria-label', off ? 'Включить звук' : 'Выключить звук'); unlock(); mute(off); };
$('start').onclick = $('again').onclick = begin;

function emotionOf(b, mind, speed, vy) {
  if (mode === 'begin') return 'sleep';
  if (mode === 'result') return ['tap', 'sleep', 'tap', 'idle'][b.i % 4];
  let best = null;
  for (const f in mind.feels) if (mind.feels[f] > game.now && (!best || FEEL[f].rank > FEEL[best].rank)) best = f;
  const rank = best ? FEEL[best].rank : 0;
  if (rank < 7 && b.held !== null) return 'hold';
  if (rank < 5 && b.thrown) return vy < 0 ? 'throw' : 'fall';
  if (rank < 5 && (b.fresh || vy > 7)) return 'fall';
  if (best) return FEEL[best].face || best;
  if (speed > 1) mind.calm = game.now;
  return game.now - mind.calm > SLEEP_AFTER + b.i * 900 ? 'sleep' : 'idle';
}

function drawBall(b, a, dt) {
  const o = view.balls[b.i], mind = minds[b.i], p = b.body.position, v = b.body.velocity, speed = Math.hypot(v.x, v.y);
  o.visible = true; o.on = b.layer === 'hoop' ? 0 : 1; o.radius = R;
  o.x = b.px + (p.x - b.px) * a; o.y = b.py + (p.y - b.py) * a;
  const still = mode !== 'play';
  if (mode === 'result' && mind.from) {
    const t = Math.min(1, Math.max(0, (performance.now() - endedAt - b.i * 50) / 600)), e = 1 - (1 - t) ** 3;
    o.x = mind.from[0] + (31 + b.i * 47 - mind.from[0]) * e; o.y = mind.from[1] + (783 - mind.from[1]) * e - Math.sin(t * Math.PI) * 50;
    o.radius = R - 11 * e; if (t > .2) o.on = 1;
  }
  o.emotion = emotionOf(b, mind, speed, v.y);
  // The seams turn with the body; the face is only nudged by the spin and comes back upright.
  const f = dt * 60;
  mind.tilt = Math.max(-.55, Math.min(.55, (mind.tilt + (still ? 0 : b.body.angularVelocity * .35 * f)) * .88 ** f));
  const want = still || b.held !== null || b.entered ? 0 : Math.max(0, Math.min(.16, (speed - 6) * .012));
  mind.stretch += (want - mind.stretch) * Math.min(1, .35 * f);
  let lx, ly;
  const eye = b.thrown ? [HOOP.x, HOOP.y] : flyer && flyer !== b && flyer.thrown ? [flyer.body.position.x, flyer.body.position.y] : b.held !== null ? [HOOP.x, HOOP.y] : null;
  if (eye) { const dx = eye[0] - o.x, dy = eye[1] - o.y, d = Math.hypot(dx, dy) || 1; lx = dx / d; ly = dy / d; } else {
    if (game.now > mind.glanceAt) { mind.glanceAt = game.now + 900 + Math.random() * 2200; mind.gx = Math.random() * 1.6 - .8; mind.gy = Math.random() - .6; }
    lx = mind.gx; ly = mind.gy;
  }
  o.set({ turn: b.pa + (b.body.angle - b.pa) * a, tilt: mind.tilt, stretch: mind.stretch, moveAngle: speed > .5 ? Math.atan2(-v.x, v.y) : 0, lookX: lx, lookY: ly });
  const s = shadows[b.i], floor = mode === 'result' ? 806 : SCENE.floor + 2, high = Math.max(0, floor - o.y - o.radius);
  s.setAttribute('cx', o.x); s.setAttribute('cy', floor); s.setAttribute('rx', o.radius * (.9 + Math.min(.4, high / 900)));
  s.setAttribute('opacity', b.pinned ? 0 : Math.max(0, .45 - high / 500));
}

let prev = 0, n = 0, slow = 0;
function frame(t) {
  const ms = prev ? t - prev : 16; prev = t; n++; if (ms > 25) slow++;
  const dt = Math.min(.05, ms / 1000), a = mode === 'result' ? 1 : game.advance(ms);
  view.balls.forEach(o => { o.visible = false; }); shadows.forEach(s => s.setAttribute('opacity', 0));
  game.balls.forEach(b => drawBall(b, a, dt));
  view.draw(dt, ratio);

  if (mode === 'play') {
    const left = ROUND - (game.now - startedAt) / 1000, sec = Math.max(0, Math.ceil(left)), text = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    if (text !== shownTime) { shownTime = text; $('time').textContent = text; $('time').classList.toggle('low', sec <= 10); if (sec <= 5 && sec > 0) play('tick'); }
    if (left <= 0) finish();
  }
  if (flyer && (!flyer.thrown || mode !== 'play')) flyer = null;
  if (flyer) { const p = flyer.body.position, q = trail[trail.length - 1]; if (!q || Math.hypot(q[0] - p.x, q[1] - p.y) > 20) trail.push([p.x, p.y]); } else if (n % 2) trail.shift();
  if (trail.length > dots.length) trail.shift();
  dots.forEach((d, i) => { const q = trail[i]; d.setAttribute('opacity', q ? (i + 2) / 14 : 0); if (q) { d.setAttribute('cx', q[0]); d.setAttribute('cy', q[1]); } });
  bulge += ((game.balls.some(b => b.pinned || b.entered) ? 7 : 0) - bulge) * .2;
  if (Math.abs(bulge - drawnBulge) > .2) { drawnBulge = bulge; $('front').innerHTML = hoopFront(bulge); }
  requestAnimationFrame(frame);
}

// The free Rive plan opens every instance of the file with a splash. All eight play it in one place,
// so it is seen once, while the game loads. It is over when the corner of the artboard turns clear.
function splash() {
  const own = view.balls.map(b => b.speed), ctx = canvases[1].getContext('2d'), t0 = performance.now();
  view.balls.forEach(b => Object.assign(b, { x: SCENE.w / 2, y: 316, radius: 60, on: 1, speed: 1 }));
  return new Promise(done => {
    let last = 0, clear = 0;
    requestAnimationFrame(function tick(t) {
      view.draw(last ? Math.min(.05, (t - last) / 1000) : 0, ratio); last = t;
      clear = ctx.getImageData((SCENE.w / 2 - 86) * ratio, (316 + 86) * ratio, 1, 1).data[3] ? 0 : clear + 1;
      if (clear < 20 && t - t0 < 8000) return requestAnimationFrame(tick);
      view.balls.forEach((b, i) => { b.speed = own[i]; });
      window.splashMs = Math.round(t - t0); done();
    });
  });
}

let view;
try {
  view = await createBallView(canvases);
  PAINT.forEach(c => view.add(c));
  await splash();
  $('start').disabled = false; $('start').textContent = 'Старт';
  requestAnimationFrame(frame);
} catch (e) {
  console.error(e);
  $('hint').textContent = 'Мячики не загрузились. Проверьте интернет и обновите страницу'; $('start').textContent = 'Обновить'; $('start').disabled = false; $('start').onclick = () => location.reload();
}
document.addEventListener('visibilitychange', () => { prev = 0; });
window.game = game;
window.proto = { count, finish, view: () => view, get slow() { return [slow, n]; } };
