// Node self-checks for the stone physics and AI. Run: node tests/physics.test.mjs
import assert from 'node:assert';
import { SHEET, DIFFICULTIES, ICE_CONDITIONS } from '../game/src/config.js';
import { makeStone, stepStones, previewPath, weightForDistance, distanceToButton } from '../game/src/physics.js';
import { chooseShot, makeRng } from '../game/src/ai.js';
import { PUZZLES, envFor, snapshot, analyseShot, commentaryLine, inFreeGuardZone, checkGuardViolation, applyGuardViolation, weightRating, splitLine, endOutcomeLine, ACHIEVEMENTS } from '../game/src/features.js';
import { CHAPTERS, chapterUnlocked, chapterEnterable, isPreviewOnlyRun, applyStoryResult, storyProgress, sweepAllowed, chapterEnv } from '../game/src/story.js';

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

// 12. Free Guard Zone + no-tick: inside five stones, clearing an
// opponent guard is a violation (thrown removed, guard restored);
// ticking a centre guard off line likewise; after five, both legal.
{
  const guard = makeStone('blue', 0.6, SHEET.teeY - 2.7);
  assert.ok(inFreeGuardZone(guard), 'guard sits in FGZ');
  assert.ok(!inFreeGuardZone(makeStone('blue', 0, SHEET.teeY)), 'house stone not FGZ');
  const thrown = makeStone('red', 0.5, SHEET.teeY - 1);
  const before = snapshot([guard, thrown]);
  guard.out = true; // cleared out of play
  const v = checkGuardViolation(before, [guard, thrown], thrown, 3);
  assert.ok(v && v.type === 'fgz', 'FGZ violation detected');
  applyGuardViolation(before, [guard, thrown], thrown, v);
  assert.ok(!guard.out && Math.abs(guard.x - 0.6) < 1e-9, 'guard restored');
  assert.ok(thrown.out, 'thrown stone removed');
  assert.strictEqual(checkGuardViolation(before, [guard, thrown], thrown, 6), null,
    'after five stones the hit is legal');
  // No-tick: centre guard nudged off the centre line.
  const centre = makeStone('blue', 0, SHEET.teeY - 2.9);
  const t2 = makeStone('red', 0.4, SHEET.teeY - 1.2);
  const before2 = snapshot([centre, t2]);
  centre.x = 0.55;
  const v2 = checkGuardViolation(before2, [centre, t2], t2, 2);
  assert.ok(v2 && v2.type === 'no-tick', 'no-tick violation detected');
  applyGuardViolation(before2, [centre, t2], t2, v2);
  assert.strictEqual(centre.x, 0, 'centre guard restored to the line');
  assert.ok(t2.out, 'ticker removed');
  // Own guard cleared is fine; opponent house stone removed is fine.
  const own = makeStone('red', 0.5, SHEET.teeY - 2.7);
  const t3 = makeStone('red', 0, SHEET.teeY);
  const before3 = snapshot([own, t3]);
  own.out = true;
  assert.strictEqual(checkGuardViolation(before3, [own, t3], t3, 2), null, 'own guard is fair game');
  console.log('ok FGZ + no-tick: violations restored, legal after five');
}
// 13. Weight ratings, split line, end outcomes, keener ice, AI tactics.
{
  const bw = weightForDistance(SHEET.teeY);
  assert.strictEqual(weightRating(bw * 0.7, bw).id, 'hog');
  assert.strictEqual(weightRating(bw * 0.88, bw).id, 'guard');
  assert.strictEqual(weightRating(bw, bw).id, 'draw');
  assert.strictEqual(weightRating(bw * 1.1, bw).id, 'hack');
  assert.strictEqual(weightRating(bw * 1.3, bw).id, 'board');
  assert.ok(splitLine({ hog: 3.42, tee: 2.1 }).includes('3.42s'));
  assert.strictEqual(splitLine({ hog: null }), '');
  const label = (t) => t.toUpperCase();
  assert.ok(endOutcomeLine({ winner: 'blue', points: 1, hammerTeam: 'red', label }).includes('STEAL'));
  assert.ok(endOutcomeLine({ winner: null, points: 0, hammerTeam: 'red', label }).includes('Blanked'));
  assert.ok(endOutcomeLine({ winner: 'red', points: 1, hammerTeam: 'red', label }).includes('Forced'));
  assert.ok(endOutcomeLine({ winner: 'red', points: 2, hammerTeam: 'red', label }).includes('Deuce'));
  // Keener ice: worn ice runs farther than fresh on the same weight.
  const classic = ICE_CONDITIONS[0];
  const fresh = previewPath(0, bw, 1, envFor('ai', 1, classic, 0)).rest;
  const worn = previewPath(0, bw, 1, envFor('ai', 5, classic, 0.09)).rest;
  assert.ok(worn.y > fresh.y + 0.4, `keener ice runs long: ${fresh.y.toFixed(2)} -> ${worn.y.toFixed(2)}`);
  // AI hammer tactics: last stone, hammer, lying one -> draw for two.
  const mine = makeStone('blue', 0.3, SHEET.teeY + 0.2);
  const theirs = makeStone('red', -0.9, SHEET.teeY - 0.6);
  const shot = chooseShot([mine, theirs], 'blue', 1, makeRng(7), DIFFICULTIES.club, null,
    { hammer: 'blue', stonesThrown: 7 });
  assert.strictEqual(shot.call, 'DRAW FOR TWO');
  // AI respects FGZ: opponent guard up inside five, no take-out call.
  const guard = makeStone('red', 0, SHEET.teeY - 2.8);
  const shotRock = makeStone('red', 0.1, SHEET.teeY + 0.1);
  for (let seed = 1; seed <= 20; seed++) {
    const s = chooseShot([guard, shotRock], 'blue', 3, makeRng(seed), DIFFICULTIES.champion, null,
      { hammer: 'red', stonesThrown: 2 });
    assert.ok(!s.call.includes('TAKE-OUT') && !s.call.includes('FORCE'),
      `FGZ respected, call=${s.call}`);
  }
  console.log('ok weight/splits/outcomes/keener ice/AI hammer tactics');
}

// 14. Story mode: 10 bilingual chapters, honest judges (untouched
// setup = 0 stars, solved board = 3), unlock progression, era
// sweep limits, and a Time Traveller achievement to earn.
{
  assert.strictEqual(CHAPTERS.length, 10, 'ten story chapters');
  const ids = new Set();
  for (const chapter of CHAPTERS) {
    assert.ok(!ids.has(chapter.id), `unique chapter id ${chapter.id}`);
    ids.add(chapter.id);
    assert.ok(chapter.year && chapter.throws >= 1 && chapter.throws <= 2, `${chapter.id} shape`);
    for (const field of ['place', 'title', 'story', 'why', 'objective', 'skill', 'hint', 'constraint', 'fact']) {
      assert.ok(chapter[field].en && chapter[field].en.length > 3, `${chapter.id}.${field}.en present`);
      assert.ok(chapter[field].zh && chapter[field].zh.length > 2, `${chapter.id}.${field}.zh present`);
      assert.ok(/[一-鿿]/.test(chapter[field].zh), `${chapter.id}.${field}.zh is Chinese`);
    }
    assert.ok(chapter.palette.accent && chapter.palette.tint, `${chapter.id} era palette`);
    const env = chapterEnv(chapter);
    assert.ok(env.frictionScale > 0 && env.curlScale > 0 && env.zones.length === 0, `${chapter.id} env`);
    const setup = chapter.setup.map((spec) => {
      const stone = makeStone(spec.team, spec.x, spec.y);
      stone.tag = spec.tag;
      assert.ok(Math.abs(spec.x) < SHEET.halfWidth, `${chapter.id} setup inside sheet`);
      return stone;
    });
    assert.strictEqual(chapter.judge(setup).stars, 0, `${chapter.id}: untouched setup scores 0`);
    const judged = chapter.judge(setup);
    assert.ok(judged.verdict.en && judged.verdict.zh, `${chapter.id} bilingual verdict`);
  }
  // Solved boards earn 3 stars on every chapter.
  const solvedExtras = {
    'dunblane-1511': [[0.05, SHEET.teeY]],
    'paisley-1540': [[0.05, SHEET.teeY]],
    'clubs-1838': [[0, SHEET.teeY - 2.8], [0.05, SHEET.teeY]],
    'atlantic-1807': [[0.05, SHEET.teeY]],
    'chamonix-1924': [[0.05, SHEET.teeY]],
    'world-1959': [[0.1, SHEET.teeY - 0.2]],
    'nagano-1998': [[0.05, SHEET.teeY + 0.14]],
    'china-2010': [[0.05, SHEET.teeY]],
    'newforms-2018': [[0.1, SHEET.teeY]],
    'beijing-2022': [[-0.3, SHEET.teeY - 0.1], [0.1, SHEET.teeY + 0.05]],
  };
  for (const chapter of CHAPTERS) {
    const stones = chapter.setup.map((spec) => {
      const stone = makeStone(spec.team, spec.x, spec.y);
      stone.tag = spec.tag;
      if (spec.team === 'blue') stone.out = true; // solved: blues cleared
      return stone;
    });
    // Guard stones that must stay put for a 3-star board.
    const guard = stones.find((stone) => stone.tag === 'guard');
    if (guard && chapter.id === 'paisley-1540') guard.out = false;
    if (chapter.id === 'world-1959' || chapter.id === 'newforms-2018') {
      // Keep the pre-placed red counters; blue shot is cleared above.
    }
    for (const [x, y] of solvedExtras[chapter.id]) {
      const stone = makeStone('red', x, y);
      stone.storyThrown = true;
      stones.push(stone);
    }
    assert.strictEqual(chapter.judge(stones).stars, 3, `${chapter.id}: solved board earns 3 stars`);
  }
  // Unlock progression: chapter 1 open, each next needs a star before.
  assert.ok(chapterUnlocked(0, {}), 'chapter 1 always unlocked');
  assert.ok(!chapterUnlocked(1, {}), 'chapter 2 locked at start');
  assert.ok(chapterUnlocked(1, { 'dunblane-1511': 1 }), 'one star unlocks chapter 2');
  assert.ok(!chapterUnlocked(2, { 'dunblane-1511': 3 }), 'skipping ahead stays locked');
  const allStars = Object.fromEntries(CHAPTERS.map((c) => [c.id, 2]));
  assert.ok(chapterUnlocked(9, allStars), 'final chapter unlocks when journey done');
  const progress = storyProgress(allStars);
  assert.ok(progress.complete && progress.done === 10 && progress.total === 20 && progress.max === 30,
    'story progress tallies');
  assert.ok(!storyProgress({}).complete, 'empty progress incomplete');
  // Era sweep limits: no broom in 1511, weak in 1540, full by 1807.
  assert.strictEqual(sweepAllowed(CHAPTERS[0]), 0, '1511: no sweeping');
  assert.ok(sweepAllowed(CHAPTERS[1]) > 0 && sweepAllowed(CHAPTERS[1]) < 1, '1540: weak sweeping');
  assert.strictEqual(sweepAllowed(CHAPTERS[3]), 1, '1807: sweeping unlocked');
  assert.ok(CHAPTERS[0].env.frictionScale > 1.1, '1511 rough ice is slow');
  assert.ok(ACHIEVEMENTS.some((a) => a.id === 'time-traveller'), 'Time Traveller achievement exists');
  // Judge preview: locked chapters enterable only in preview, and
  // preview completions never touch saved progression.
  assert.ok(!chapterEnterable(9, {}, false), 'final chapter locked for players');
  assert.ok(chapterEnterable(9, {}, true), 'final chapter open in preview');
  assert.ok(chapterEnterable(0, {}, false), 'chapter 1 enterable without preview');
  assert.ok(isPreviewOnlyRun(9, {}, true), 'locked chapter in preview is preview-only');
  assert.ok(!isPreviewOnlyRun(0, {}, true), 'unlocked chapter in preview still counts');
  assert.ok(!isPreviewOnlyRun(9, allStars, true), 'earned final chapter in preview still counts');
  assert.ok(!isPreviewOnlyRun(9, {}, false), 'no preview, no preview-only run');
  const fresh = {};
  const previewed = applyStoryResult(fresh, 9, 3, true);
  assert.ok(previewed.previewOnly && !previewed.saved, 'preview result flagged unsaved');
  assert.deepStrictEqual(previewed.stars, {}, 'preview 3 stars save nothing');
  assert.deepStrictEqual(fresh, {}, 'preview does not mutate saved stars');
  assert.ok(!chapterUnlocked(1, previewed.stars), 'preview unlocks nothing');
  assert.ok(!storyProgress(previewed.stars).complete, 'preview cannot complete the journey');
  // Normal play still saves and unlocks, with or without preview on.
  const earned = applyStoryResult({}, 0, 2, false);
  assert.ok(earned.saved && !earned.previewOnly, 'normal result saved');
  assert.strictEqual(earned.stars['dunblane-1511'], 2, 'normal stars recorded');
  assert.ok(chapterUnlocked(1, earned.stars), 'normal star unlocks chapter 2');
  const earnedInPreview = applyStoryResult({}, 0, 1, true);
  assert.ok(earnedInPreview.saved, 'unlocked chapter saves even in preview');
  assert.ok(chapterUnlocked(1, earnedInPreview.stars), 'preview-mode earned star unlocks next');
  const noDowngrade = applyStoryResult({ 'dunblane-1511': 3 }, 0, 1, false);
  assert.strictEqual(noDowngrade.stars['dunblane-1511'], 3, 'best stars kept');
  console.log('ok story mode: 10 bilingual chapters, judges honest, unlocks + era sweep');
  console.log('ok judge preview: all chapters open, preview saves nothing, players still unlock');
}
console.log('ALL PHYSICS CHECKS PASSED');
