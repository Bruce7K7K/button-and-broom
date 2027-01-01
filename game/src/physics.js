// Stone physics: ice friction, curl from the turn, sweeping, collisions.
import { SHEET, PHYSICS, ZONE_FRICTION } from './config.js';

// The ice a stone slides on: overall drag/curl scales (the end's ice
// condition) plus Crazy Ice furniture — friction zones and bumpers.
export const CLASSIC_ENV = { frictionScale: 1, curlScale: 1, zones: [], bumpers: [] };

export function zoneAt(env, x, y) {
  if (!env || !env.zones) return null;
  for (const zone of env.zones) {
    if (x >= zone.x && x <= zone.x + zone.w && y >= zone.y && y <= zone.y + zone.h) return zone;
  }
  return null;
}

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
// `env` carries the ice condition and Crazy Ice furniture (see above).
export function stepStones(stones, thrown, sweep, dt, onHit, env = CLASSIC_ENV) {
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
    const curl = PHYSICS.curlAccel * (env.curlScale || 1) * stone.turn
      * (1.6 - Math.min(speed, 2.4) / 2.4)
      * (1 - PHYSICS.sweepCurlCut * sweeping);
    const px = stone.vy / speed; // right of travel: turn +1 curls right
    const py = -stone.vx / speed;
    stone.vx += px * curl * dt;
    stone.vy += py * curl * dt;
    // Ice drag: the end's condition, the zone under the stone (Crazy
    // Ice speed strip / frost), cut by sweeping.
    const zone = zoneAt(env, stone.x, stone.y);
    stone.zone = zone ? zone.type : null;
    const drag = PHYSICS.friction * (env.frictionScale || 1)
      * (zone ? ZONE_FRICTION[zone.type] : 1)
      * (1 - PHYSICS.sweepFrictionCut * sweeping);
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
  collideBumpers(stones, env, onHit);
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

// Crazy Ice bumpers: fixed springy posts. A stone banks off with most
// of its pace kept — bank shots around guards are very much on.
function collideBumpers(stones, env, onHit) {
  if (!env || !env.bumpers || env.bumpers.length === 0) return;
  for (const stone of stones) {
    if (stone.out) continue;
    for (const bumper of env.bumpers) {
      const dx = stone.x - bumper.x;
      const dy = stone.y - bumper.y;
      const minDist = bumper.r + SHEET.stoneRadius;
      const dist = Math.hypot(dx, dy);
      if (dist === 0 || dist >= minDist) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      stone.x = bumper.x + nx * minDist;
      stone.y = bumper.y + ny * minDist;
      const vn = stone.vx * nx + stone.vy * ny;
      if (vn < 0) {
        const bounce = 0.92; // springy post, livelier than granite
        stone.vx -= (1 + bounce) * vn * nx;
        stone.vy -= (1 + bounce) * vn * ny;
        stone.moving = speedOf(stone) >= PHYSICS.stopSpeed;
        stone.touched = true; // a banked stone has "touched" for hog rule
        stone.bumperHits = (stone.bumperHits || 0) + 1;
        if (onHit) onHit(Math.min(1, Math.abs(vn) / 2.2), stone, { ...bumper, isBumper: true });
      }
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
export function previewPath(angle, power, turn, env = CLASSIC_ENV) {
  const ghost = makeStone('red', 0, SHEET.hackY);
  ghost.vx = Math.sin(angle) * power;
  ghost.vy = Math.cos(angle) * power;
  ghost.turn = turn;
  ghost.moving = true;
  const points = [{ x: ghost.x, y: ghost.y }];
  const dt = 1 / 60;
  for (let step = 0; step < 60 * 30 && ghost.moving; step++) {
    stepStones([ghost], ghost, 0, dt, null, env);
    if (step % 9 === 0) points.push({ x: ghost.x, y: ghost.y });
    if (ghost.y > SHEET.backY + 0.5) break;
  }
  points.push({ x: ghost.x, y: ghost.y });
  return { points, rest: { x: ghost.x, y: ghost.y } };
}

// The speed that carries a stone from the hack to rest at `targetY`
// on a straight line — the weight scale behind the power meter.
export function weightForDistance(targetY, frictionScale = 1) {
  return Math.sqrt(2 * PHYSICS.friction * frictionScale * Math.max(0, targetY - SHEET.hackY));
}
