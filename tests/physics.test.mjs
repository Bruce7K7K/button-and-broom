// Node self-checks for the stone physics and AI. Run: node tests/physics.test.mjs
import assert from 'node:assert';
import { SHEET, DIFFICULTIES, ICE_CONDITIONS } from '../game/src/config.js';
import { makeStone, stepStones, previewPath, weightForDistance, distanceToButton } from '../game/src/physics.js';
import { chooseShot, makeRng } from '../game/src/ai.js';
import { PUZZLES, envFor, snapshot, analyseShot, commentaryLine } from '../game/src/features.js';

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
// 7. Ice conditions: slow ice stops a button-weight stone short, fast
// ice runs it long, big curl bends it farther sideways.
{
  const byId = Object.fromEntries(ICE_CONDITIONS.map((c) => [c.id, c]));
  const rest = (ice) => previewPath(0, weightForDistance(SHEET.teeY), 1, envFor('ai', 1, ice)).rest;
  const classic = rest(byId.classic);
  const slow = rest(byId.slow);
  const fast = rest(byId.fast);
  const curl = rest(byId.curl);
  assert.ok(slow.y < classic.y - 1, `slow ice short: ${slow.y.toFixed(2)} vs ${classic.y.toFixed(2)}`);
  assert.ok(fast.y > classic.y + 1, `fast ice long: ${fast.y.toFixed(2)} vs ${classic.y.toFixed(2)}`);
  assert.ok(Math.abs(curl.x) > Math.abs(classic.x) + 0.25, `big curl bends: ${curl.x.toFixed(2)} vs ${classic.x.toFixed(2)}`);
  // Weight scale adapts: slow-ice button weight rests near the tee again.
  const adapted = previewPath(0, weightForDistance(SHEET.teeY, byId.slow.frictionScale), 1, envFor('ai', 1, byId.slow)).rest;
  assert.ok(Math.abs(adapted.y - SHEET.teeY) < 0.8, `adapted weight rests y=${adapted.y.toFixed(2)}`);
  console.log('ok ice conditions: slow short, fast long, big curl bends');
}
// 8. Crazy Ice zones: the speed strip carries a stone farther than
// classic ice, a frost patch kills it short.
{
  const classic = ICE_CONDITIONS[0];
  const crazyEnv = envFor('crazy', 1, classic);
  assert.ok(crazyEnv.bumpers.length >= 3 && crazyEnv.zones.length >= 3, 'crazy layout has furniture');
  const power = weightForDistance(SHEET.teeY - 2);
  const plain = previewPath(0, power, 1, envFor('ai', 1, classic)).rest;
  const boosted = previewPath(0, power, 1, crazyEnv).rest;
  assert.ok(boosted.y > plain.y + 0.3, `speed strip carries: ${plain.y.toFixed(2)} -> ${boosted.y.toFixed(2)}`);
  // Aim into the left frost patch of layout 1 (x -2.1..-0.85, y 14..15.5).
  const frostEnv = { frictionScale: 1, curlScale: 1, bumpers: [], zones: crazyEnv.zones.filter((z) => z.type === 'frost') };
  const frosted = previewPath(Math.atan2(-1.5, 15), weightForDistance(19), -1, frostEnv).rest;
  const unfrosted = previewPath(Math.atan2(-1.5, 15), weightForDistance(19), -1, envFor('ai', 1, classic)).rest;
  assert.ok(frosted.y < unfrosted.y - 0.5, `frost kills: ${unfrosted.y.toFixed(2)} -> ${frosted.y.toFixed(2)}`);
  console.log('ok crazy zones: speed strip glides, frost grabs');
}
// 9. Bumper bank: a stone aimed at a post deflects sideways and keeps pace.
{
  const env = { frictionScale: 1, curlScale: 1, zones: [], bumpers: [{ x: 0.55, y: 13, r: 0.23 }] };
  const s = makeStone('red', 0, SHEET.hackY);
  s.vy = weightForDistance(19); s.moving = true; s.turn = 1;
  for (let i = 0; i < 60 * 40 && s.moving; i++) stepStones([s], s, 0, 1 / 60, null, env);
  assert.ok((s.bumperHits || 0) >= 1, 'bumper contact registered');
  const free = previewPath(0, weightForDistance(19), 1).rest;
  assert.ok(Math.hypot(s.x - free.x, s.y - free.y) > 0.3,
    `banked off line: (${free.x.toFixed(2)},${free.y.toFixed(2)}) -> (${s.x.toFixed(2)},${s.y.toFixed(2)})`);
  assert.ok(s.y > 14 && s.x < -1, `kept pace past the post, y=${s.y.toFixed(2)}`);
  console.log('ok bumper bank deflects and keeps pace');
}
// 10. Puzzles: every judge awards 3 stars to a solved board, 0 to the
// untouched setup (no free stars), and setups are legal positions.
{
  assert.ok(PUZZLES.length >= 6, 'at least six puzzles');
  for (const puzzle of PUZZLES) {
    const setup = puzzle.setup.map((spec) => {
      const s = makeStone(spec.team, spec.x, spec.y);
      s.tag = spec.tag;
      assert.ok(Math.abs(spec.x) < SHEET.halfWidth, `${puzzle.id} setup inside sheet`);
      return s;
    });
    assert.strictEqual(puzzle.judge(setup).stars, 0, `${puzzle.id}: untouched setup scores 0`);
  }
  // Solved boards for a few representative judges.
  const solve = (id, mutate) => {
    const puzzle = PUZZLES.find((p) => p.id === id);
    const stones = puzzle.setup.map((spec) => {
      const s = makeStone(spec.team, spec.x, spec.y);
      s.tag = spec.tag;
      return s;
    });
    mutate(stones);
    return puzzle.judge(stones).stars;
  };
  assert.strictEqual(solve('clean-takeout', (stones) => {
    stones[0].out = true;
    stones.push(makeStone('red', 0.05, SHEET.teeY));
  }), 3, 'take-out solved');
  assert.strictEqual(solve('the-double', (stones) => {
    stones.forEach((s) => { s.out = true; });
    stones.push(makeStone('red', 0, SHEET.teeY + 0.4));
  }), 3, 'double solved');
  assert.strictEqual(solve('freeze', (stones) => {
    stones.push(makeStone('red', 0.05, SHEET.teeY + 0.42 - 0.3));
  }), 3, 'freeze solved');
  assert.strictEqual(solve('score-two', (stones) => {
    stones.find((s) => s.tag === 'shot').out = true;
    stones.push(makeStone('red', 0.2, SHEET.teeY));
  }), 3, 'deuce solved');
  console.log('ok puzzles: judges honest, solved boards earn 3 stars');
}
// 11. Commentary + analysis: a double take-out reads as great and the
// ticker says so; a hogged stone reads poor.
{
  const a = makeStone('blue', -0.3, SHEET.teeY);
  const b = makeStone('blue', 0.4, SHEET.teeY + 0.4);
  const thrown = makeStone('red', 0, SHEET.teeY + 0.1);
  const before = snapshot([a, b, thrown]);
  a.out = true; b.out = true;
  const facts = analyseShot(before, [a, b, thrown], thrown);
  assert.strictEqual(facts.oppRemoved, 2);
  assert.strictEqual(facts.grade, 'great');
  assert.ok(commentaryLine(facts, 'YOU', () => 0).includes('DOUBLE'), 'ticker calls the double');
  const hog = makeStone('red', 0, 9);
  hog.out = true;
  const hogFacts = analyseShot(snapshot([hog]), [hog], hog);
  assert.ok(hogFacts.hogged && hogFacts.grade === 'poor', 'hogged reads poor');
  console.log('ok commentary analysis: double great, hog poor');
}
console.log('ALL PHYSICS CHECKS PASSED');
