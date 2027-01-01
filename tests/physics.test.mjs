// Node self-checks for the stone physics and AI. Run: node tests/physics.test.mjs
import assert from 'node:assert';
import { SHEET, DIFFICULTIES } from '../game/src/config.js';
import { makeStone, stepStones, previewPath, weightForDistance, distanceToButton } from '../game/src/physics.js';
import { chooseShot, makeRng } from '../game/src/ai.js';

function slide(stone, sweep = 0) {
  let hits = 0;
  for (let i = 0; i < 60 * 40 && stone.moving; i++) {
    stepStones([stone], stone, sweep, 1 / 60, () => hits++);
  }
  return hits;
}

// 1. Button weight rests near the button.
{
  const s = makeStone('red', 0, SHEET.hackY);
  s.vy = weightForDistance(SHEET.teeY); s.moving = true; s.turn = 1;
  slide(s);
  assert.ok(Math.abs(s.y - SHEET.teeY) < 0.6, `button weight rests at y=${s.y.toFixed(2)}`);
  console.log('ok button weight rests near tee, y =', s.y.toFixed(2));
}
// 2. Curl bends the stone sideways, direction follows the turn.
for (const turn of [1, -1]) {
  const s = makeStone('red', 0, SHEET.hackY);
  s.vy = weightForDistance(SHEET.teeY); s.moving = true; s.turn = turn;
  slide(s);
  assert.ok(Math.sign(s.x) === turn && Math.abs(s.x) > 0.3, `turn ${turn} curls to x=${s.x.toFixed(2)}`);
  console.log(`ok turn ${turn} curls to x =`, s.x.toFixed(2));
}
// 3. Sweeping carries farther and straighter.
{
  const mk = () => { const s = makeStone('red', 0, SHEET.hackY); s.vy = weightForDistance(SHEET.teeY - 1); s.moving = true; s.turn = 1; return s; };
  const plain = mk(); slide(plain, 0);
  const swept = mk(); slide(swept, 1);
  assert.ok(swept.y > plain.y + 0.5, `sweep carries farther ${plain.y.toFixed(2)} -> ${swept.y.toFixed(2)}`);
  assert.ok(Math.abs(swept.x) < Math.abs(plain.x), 'sweep straightens');
  console.log('ok sweeping: farther and straighter');
}
// 4. Take-out: a hitting-weight stone moves the target and stays in play.
{
  const target = makeStone('blue', 0, SHEET.teeY);
  const thrown = makeStone('red', 0, SHEET.hackY);
  thrown.vy = weightForDistance(SHEET.teeY) * 1.25; thrown.moving = true; thrown.turn = 1;
  let hits = 0;
  for (let i = 0; i < 60 * 40 && (thrown.moving || target.moving); i++) {
    stepStones([thrown, target], thrown, 0, 1 / 60, () => hits++);
  }
  assert.ok(hits >= 1 && target.touched, 'collision registered');
  assert.ok(distanceToButton(target) > 0.4, `target moved to ${distanceToButton(target).toFixed(2)} m`);
  console.log('ok take-out moves target, hits =', hits);
}
// 5. Preview matches a real slide (same integrator).
{
  const power = weightForDistance(SHEET.teeY);
  const preview = previewPath(0.01, power, -1);
  const s = makeStone('red', 0, SHEET.hackY);
  s.vx = Math.sin(0.01) * power; s.vy = Math.cos(0.01) * power; s.moving = true; s.turn = -1;
  slide(s);
  assert.ok(Math.hypot(s.x - preview.rest.x, s.y - preview.rest.y) < 0.05, 'preview == slide');
  console.log('ok aim preview matches physics');
}
// 6. AI: champion lands closer to the button than rookie on average.
for (const [name, diff] of Object.entries(DIFFICULTIES)) {
  const rng = makeRng(42);
  let total = 0;
  const N = 60;
  for (let i = 0; i < N; i++) {
    const shot = chooseShot([], 'blue', 4, rng, diff);
    const rest = previewPath(shot.angle, shot.power, shot.turn).rest;
    total += Math.hypot(rest.x, rest.y - SHEET.teeY);
  }
  console.log(`ok AI ${name}: mean miss ${(total / N).toFixed(2)} m over ${N} draws`);
  if (name === 'rookie') assert.ok(total / N > 0.9, 'rookie is beatable');
  if (name === 'champion') assert.ok(total / N < 0.8, 'champion is sharp');
}
console.log('ALL PHYSICS CHECKS PASSED');
