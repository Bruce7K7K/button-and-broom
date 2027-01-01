// Stone physics: ice friction, curl from the turn, sweeping, collisions.
import { SHEET, PHYSICS } from './config.js';

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++,
    team,
    x, y,
    vx: 0, vy: 0,
    angle: 0, // handle rotation, purely visual
    spin: 0,
    turn: 1, // +1 curls right, -1 curls left
    moving: false,
    out: false,
    touched: false, // has hit another stone (hog-line rule)
    trail: [], // recent positions, drawn as the polished brush trail
  };
}

export function speedOf(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

// One physics step for every stone. `sweep` is 0..1 for the thrown stone.
export function stepStones(stones, thrown, sweep, dt, onHit) {
  for (const stone of stones) {
    if (stone.out || !stone.moving) continue;
    const speed = speedOf(stone);
    if (speed < PHYSICS.stopSpeed) {
      stone.moving = false;
      stone.vx = 0; stone.vy = 0;
      continue;
    }
    const sweeping = stone === thrown ? sweep : 0;
    // Curl: sideways acceleration perpendicular to travel, stronger as
    // the stone slows — the late bend every curler plays for.
    const curl = PHYSICS.curlAccel * stone.turn * (1.6 - Math.min(speed, 2.4) / 2.4)
      * (1 - PHYSICS.sweepCurlCut * sweeping);
    const px = stone.vy / speed; // right of travel: turn +1 curls right
    const py = -stone.vx / speed;
    stone.vx += px * curl * dt;
    stone.vy += py * curl * dt;
    // Ice drag, cut by sweeping.
    const drag = PHYSICS.friction * (1 - PHYSICS.sweepFrictionCut * sweeping);
    const slowed = Math.max(0, speed - drag * dt);
    stone.vx *= slowed / speed;
    stone.vy *= slowed / speed;
    stone.x += stone.vx * dt;
    stone.y += stone.vy * dt;
    stone.angle += stone.spin * dt;
    if (stone === thrown && (stone.trail.length === 0 || distance(stone, stone.trail[stone.trail.length - 1]) > 0.12)) {
      stone.trail.push({ x: stone.x, y: stone.y, sweep: sweeping });
      if (stone.trail.length > 220) stone.trail.shift();
    }
  }
  collideStones(stones, onHit);
  for (const stone of stones) {
    if (stone.out) continue;
    if (Math.abs(stone.x) > SHEET.halfWidth + SHEET.stoneRadius || stone.y > SHEET.backY + SHEET.stoneRadius || stone.y < -1.2) {
      stone.out = true;
      stone.moving = false;
    }
  }
}

function collideStones(stones, onHit) {
  const minDist = SHEET.stoneRadius * 2;
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i];
      const b = stones[j];
      if (a.out || b.out) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist === 0 || dist >= minDist) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      // Separate the overlap, then swap the normal velocity components
      // (equal masses), keeping a little energy loss for the granite click.
      const push = (minDist - dist) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel >= 0) continue;
      const impulse = -(1 + PHYSICS.restitution) / 2 * rel;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.moving = speedOf(a) >= PHYSICS.stopSpeed;
      b.moving = speedOf(b) >= PHYSICS.stopSpeed;
      a.touched = true;
      b.touched = true;
      // A struck stone picks up a whisper of the thrower's turn.
      b.spin += a.spin * 0.25;
      if (onHit) onHit(Math.min(1, Math.abs(rel) / 2.2), a, b);
    }
  }
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function distanceToButton(stone) {
  return Math.hypot(stone.x, stone.y - SHEET.teeY);
}

export function inHouse(stone) {
  return !stone.out && distanceToButton(stone) <= SHEET.houseRadius + SHEET.stoneRadius;
}

// Simulate a throw with no collisions: the dotted aim preview and the
// AI's weight judgement both read from this.
export function previewPath(angle, power, turn) {
  const ghost = makeStone('red', 0, SHEET.hackY);
  ghost.vx = Math.sin(angle) * power;
  ghost.vy = Math.cos(angle) * power;
  ghost.turn = turn;
  ghost.moving = true;
  const points = [{ x: ghost.x, y: ghost.y }];
  const dt = 1 / 60;
  for (let step = 0; step < 60 * 30 && ghost.moving; step++) {
    stepStones([ghost], ghost, 0, dt, null);
    if (step % 9 === 0) points.push({ x: ghost.x, y: ghost.y });
    if (ghost.y > SHEET.backY + 0.5) break;
  }
  points.push({ x: ghost.x, y: ghost.y });
  return { points, rest: { x: ghost.x, y: ghost.y } };
}

// The speed that carries a stone from the hack to rest at `targetY`
// on a straight line — the weight scale behind the power meter.
export function weightForDistance(targetY) {
  return Math.sqrt(2 * PHYSICS.friction * Math.max(0, targetY - SHEET.hackY));
}
