// All movement in the game. No drawing and no DOM here, so it also runs in tests.
// Speeds are in px per 1/60 s, the unit Matter.js uses; distances are px of the 390x844 scene.

export const SCENE = { w: 390, h: 844, floor: 752 };
export const R = 33;
export const HOOP = { x: 195, y: 292, net: 84 };

export const DEFAULTS = {
  gravity: 1.5,      // 1.5 = 1500 px/s2
  bounce: 0.62,
  power: 0.62,       // finger speed -> ball speed
  maxThrow: 25,
  rimHalf: 64,       // centre of the hoop to the centre of a rim edge
  assist: 0.4,       // 0 = honest throw, 1 = the side speed is fully corrected
  count: 8,
};

export const RULES = {
  tapMove: 12,       // px: less is a tap, more is a drag
  tapTime: 300,      // ms
  minThrow: 5,       // slower than this the ball is simply let go
  dragTop: 500,      // the ball cannot be carried above this line, only thrown
  softHit: 3,
  hardHit: 11,
  assistRange: 4,    // px per frame: a throw further off than this gets no help
  hitPause: 350,     // ms between two reported hits of one ball
};

const CAT = { wall: 1, rim: 2, ball: 4 };
const STEP = 1000 / 120;
const RIM_R = 5;

export function createPhysics(Matter, options = {}) {
  const { Engine, Bodies, Body, Composite, Events } = Matter;
  const cfg = { ...DEFAULTS, ...options };
  const random = options.random || Math.random;
  const emit = options.onEvent || (() => {});
  const engine = Engine.create({ positionIterations: 10, velocityIterations: 8 });
  engine.gravity.y = cfg.gravity;

  const wall = (x, y, w, h) => Bodies.rectangle(x, y, w, h, {
    isStatic: true, friction: .5, restitution: 0, collisionFilter: { category: CAT.wall }, label: 'wall',
  });
  const T = 300;
  Composite.add(engine.world, [
    wall(SCENE.w / 2, SCENE.floor + T / 2, SCENE.w + T * 2, T),
    wall(-T / 2, -1000, T, 5000),
    wall(SCENE.w + T / 2, -1000, T, 5000),
  ]);

  let rims = [];
  function buildRim() {
    rims.forEach(b => Composite.remove(engine.world, b));
    rims = [-1, 1].map(k => Bodies.circle(HOOP.x + k * cfg.rimHalf, HOOP.y, RIM_R, {
      isStatic: true, friction: 0, restitution: 0, collisionFilter: { category: CAT.rim }, label: 'rim',
    }));
    Composite.add(engine.world, rims);
  }
  buildRim();

  let balls = [], queue = [], now = 0, left = 0, score = 0;
  const pointers = new Map();

  function makeBall(i, x, y) {
    const body = Bodies.circle(x, y, R, {
      restitution: cfg.bounce, friction: .25, frictionStatic: .4, frictionAir: .003, slop: .03, label: 'ball',
      collisionFilter: { category: CAT.ball, mask: CAT.wall | CAT.ball },
    }, 48);
    const ball = {
      i, body,
      // 'front' passes in front of the hoop; 'hoop' is above or inside it and hits the rim edges.
      layer: 'front',
      fresh: true,        // still falling after the start: cannot score
      pinned: false, held: null, thrown: false, top: y, entered: false, scored: false,
      slow: 0, lastHit: -1e9, px: x, py: y, pa: 0,
    };
    body.plugin.ball = ball;
    balls.push(ball);
    Composite.add(engine.world, body);
    return ball;
  }

  function setLayer(ball, layer) {
    ball.layer = layer;
    ball.body.collisionFilter.mask = CAT.wall | CAT.ball | (layer === 'hoop' ? CAT.rim : 0);
    if (layer === 'front') ball.entered = ball.scored = false;
  }

  function reset() {
    balls.forEach(b => Composite.remove(engine.world, b.body));
    balls = []; queue = []; pointers.clear();
    score = 0;
    // The first ball sleeps in the net until the start.
    const b = makeBall(0, HOOP.x, HOOP.y + 24);
    b.layer = 'hoop'; b.pinned = true;
    Body.setStatic(b.body, true);
  }

  function start() {
    const first = balls[0];
    if (!first || !first.pinned) return;
    first.pinned = false;
    Body.setStatic(first.body, false);
    const lanes = [60, 250, 130, 330, 195, 80, 300, 150, 240];
    for (let i = 1; i < cfg.count; i++) {
      queue.push({ i, at: now + 150 + i * 170, x: lanes[(i - 1) % lanes.length] + (random() - .5) * 24 });
    }
    emit({ type: 'start' });
  }

  // ---- fingers ----
  function pointerDown(id, x, y, t) {
    let best = null, d = R + 14;
    for (const b of balls) {
      if (b.pinned || b.held !== null || b.entered) continue;
      const k = Math.hypot(b.body.position.x - x, b.body.position.y - y);
      if (k < d) { d = k; best = b; }
    }
    if (!best || best.body.position.y < RULES.dragTop - R) return null;
    best.held = id;
    pointers.set(id, { ball: best, x0: x, y0: y, t0: t, dx: best.body.position.x - x, dy: best.body.position.y - y, moved: false, pts: [{ x, y, t }] });
    emit({ type: 'hold', ball: best });
    return best;
  }

  function pointerMove(id, x, y, t) {
    const p = pointers.get(id);
    if (!p) return;
    p.pts.push({ x, y, t });
    while (p.pts.length > 2 && t - p.pts[0].t > 90) p.pts.shift();
    if (Math.hypot(x - p.x0, y - p.y0) >= RULES.tapMove) p.moved = true;
    // A finger going up past the line throws by itself, so a ball cannot be carried to the hoop.
    if (y + p.dy < RULES.dragTop && -fingerSpeed(p, t).y * cfg.power > RULES.minThrow) release(id, t);
  }

  function fingerSpeed(p, t) {
    const a = p.pts.find(q => t - q.t <= 90) || p.pts[p.pts.length - 1], b = p.pts[p.pts.length - 1];
    const dt = Math.max(t - a.t, 8);
    return { x: (b.x - a.x) / dt * 1000 / 60, y: (b.y - a.y) / dt * 1000 / 60 };
  }

  function release(id, t, cancelled = false) {
    const p = pointers.get(id);
    if (!p) return null;
    pointers.delete(id);
    const ball = p.ball;
    ball.held = null;
    if (cancelled) { emit({ type: 'drop', ball }); return 'drop'; }
    if (!p.moved) {
      if (t - p.t0 <= RULES.tapTime) {
        Body.setVelocity(ball.body, { x: (ball.body.position.x - p.x0) * .06, y: -7 });
        emit({ type: 'tap', ball });
        return 'tap';
      }
      emit({ type: 'drop', ball });
      return 'drop';
    }
    const f = fingerSpeed(p, t);
    let vx = f.x * cfg.power, vy = f.y * cfg.power;
    const v = Math.hypot(vx, vy);
    if (v < RULES.minThrow) { emit({ type: 'drop', ball }); return 'drop'; }
    if (v > cfg.maxThrow) { vx *= cfg.maxThrow / v; vy *= cfg.maxThrow / v; }
    vx = aim(ball.body.position, vx, vy);
    Body.setVelocity(ball.body, { x: vx, y: vy });
    Body.setAngularVelocity(ball.body, vx * .012);
    ball.thrown = vy < 0;
    ball.top = ball.body.position.y;
    emit({ type: 'throw', ball, speed: Math.min(v, cfg.maxThrow), vx, vy });
    return 'throw';
  }

  // Bends a nearly good throw towards the hoop; a bad one stays bad.
  function aim({ x, y }, vx, vy) {
    const g = cfg.gravity * .001 * (1000 / 60) ** 2, up = y - HOOP.y, d = vy * vy - 2 * g * up;
    if (vy >= 0 || d <= 0) return vx;
    const need = (HOOP.x - x) / ((-vy + Math.sqrt(d)) / g), off = need - vx;
    return Math.abs(off) > RULES.assistRange ? vx : vx + off * cfg.assist;
  }

  // ---- hits ----
  Events.on(engine, 'collisionStart', ({ pairs }) => {
    for (const { bodyA, bodyB, collision } of pairs) {
      const va = Body.getVelocity(bodyA), vb = Body.getVelocity(bodyB), n = collision.normal;
      const force = Math.abs((va.x - vb.x) * n.x + (va.y - vb.y) * n.y);
      for (const [self, other] of [[bodyA, bodyB], [bodyB, bodyA]]) {
        const ball = self.plugin.ball;
        if (!ball) continue;
        if (other.label !== 'rim' && ball.fresh && !ball.pinned) ball.fresh = false;
        const landed = other.label === 'ball' || self.position.y > SCENE.floor - R - 6;
        if (ball.thrown && landed && Body.getVelocity(self).y >= 0) {
          ball.thrown = false;
          if (!ball.scored && ball.top < HOOP.y + 120) emit({ type: 'miss', ball });
        }
        if (force >= RULES.softHit && now - ball.lastHit >= RULES.hitPause) {
          ball.lastHit = now;
          emit({ type: force >= RULES.hardHit ? 'hard' : 'soft', ball, force, against: other.label, normal: { x: n.x, y: n.y }, dir: self === bodyA ? { x: -n.x, y: -n.y } : { x: n.x, y: n.y } });
        }
      }
    }
  });

  const touching = new Set();
  Events.on(engine, 'collisionActive', ({ pairs }) => {
    for (const { bodyA, bodyB } of pairs) {
      if (bodyA.label === 'ball') touching.add(bodyA);
      if (bodyB.label === 'ball') touching.add(bodyB);
    }
  });

  function beforeStep() {
    for (const q of queue) if (q.at <= now) makeBall(q.i, q.x, -R - 10);
    queue = queue.filter(q => q.at > now);

    for (const p of pointers.values()) {
      const b = p.ball.body, last = p.pts[p.pts.length - 1];
      const tx = Math.min(SCENE.w - R, Math.max(R, last.x + p.dx));
      const ty = Math.min(SCENE.floor - R, Math.max(RULES.dragTop, last.y + p.dy));
      // Pulled by speed, not by position: the ball still bumps into its neighbours.
      let vx = (tx - b.position.x) * .4, vy = (ty - b.position.y) * .4;
      const v = Math.hypot(vx, vy);
      if (v > 22) { vx *= 22 / v; vy *= 22 / v; }
      Body.setVelocity(b, { x: vx, y: vy });
    }

    for (const ball of balls) {
      if (ball.pinned) continue;
      const b = ball.body;
      const v = Body.getVelocity(b);
      if (ball.entered) {
        // The net slows the ball down and straightens its way.
        Body.setVelocity(b, { x: v.x * .9 + (HOOP.x - b.position.x) * .006, y: Math.min(v.y, 5) });
      } else if (touching.has(b) && ball.held === null) {
        // Rolling resistance: Matter.js has none for circles.
        Body.setAngularVelocity(b, Body.getAngularVelocity(b) * .992);
        if (Math.abs(v.y) < .6) Body.setVelocity(b, { x: v.x * .994, y: v.y });
      }
      // Two balls can wedge in the hoop; the one that is stuck gets a push.
      if (ball.layer === 'hoop' && Math.hypot(v.x, v.y) < .6) {
        if (++ball.slow > 45) {
          ball.slow = 0;
          const inside = Math.abs(b.position.x - HOOP.x) < cfg.rimHalf;
          Body.setVelocity(b, inside ? { x: (HOOP.x - b.position.x) * .05, y: ball.i % 2 ? 4 : -4 } : { x: Math.sign(b.position.x - HOOP.x) * 3, y: -1 });
        }
      } else ball.slow = 0;
    }
    touching.clear();
  }

  function afterStep(prevY) {
    for (const ball of balls) {
      if (ball.pinned) continue;
      const { x, y } = ball.body.position;
      ball.top = Math.min(ball.top, y);
      if (ball.layer === 'front') {
        if (!ball.fresh && ball.held === null && y < HOOP.y - R - RIM_R) setLayer(ball, 'hoop');
      } else if (y > HOOP.y + HOOP.net + R) setLayer(ball, 'front');
      if (ball.layer !== 'hoop' || ball.fresh) continue;
      const before = prevY.get(ball);
      if (!ball.entered && before < HOOP.y && y >= HOOP.y && Math.abs(x - HOOP.x) < cfg.rimHalf) ball.entered = true;
      else if (ball.entered && !ball.scored && y < HOOP.y - 4) ball.entered = false;
      if (ball.entered && !ball.scored && y > HOOP.y + R * .6) {
        ball.scored = true; ball.thrown = false;
        score++;
        emit({ type: 'score', ball, score });
      }
    }
  }

  function step() {
    const prevY = new Map();
    for (const b of balls) { b.px = b.body.position.x; b.py = b.body.position.y; b.pa = b.body.angle; prevY.set(b, b.py); }
    beforeStep();
    Engine.update(engine, STEP);
    now += STEP;
    afterStep(prevY);
  }

  // Advances by real time in fixed steps. Returns how far we are between two steps, for smooth drawing.
  function advance(ms) {
    left += Math.min(ms, 100);
    while (left >= STEP) { step(); left -= STEP; }
    return left / STEP;
  }

  function tune(key, value) {
    cfg[key] = value;
    if (key === 'gravity') engine.gravity.y = value;
    if (key === 'bounce') balls.forEach(b => { b.body.restitution = value; });
    if (key === 'rimHalf') buildRim();
  }

  reset();
  return {
    cfg, start, reset, advance, step, tune, pointerDown, pointerMove, release,
    get balls() { return balls; }, get score() { return score; }, get now() { return now; },
    get waiting() { return queue.length; },
  };
}
