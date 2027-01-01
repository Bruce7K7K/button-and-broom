// v3 features: Shot Puzzles, broadcast commentary, achievements, and
// the shot analysis that feeds streaks and the commentary ticker.
import { SHEET, CRAZY_LAYOUTS } from './config.js';
import { distanceToButton, inHouse } from './physics.js';

// The physics environment for a mode/end/ice-condition combination.
// `wear` (0..~0.1) is the ice getting keener as the match wears on:
// pebble wears down, drag falls and the turn bites a little more.
export function envFor(mode, end, ice, wear = 0) {
  const env = {
    frictionScale: (ice ? ice.frictionScale : 1) * (1 - wear),
    curlScale: (ice ? ice.curlScale : 1) * (1 + wear * 0.6),
    wear,
    zones: [],
    bumpers: [],
  };
  if (mode === 'crazy') {
    const layout = CRAZY_LAYOUTS[(Math.max(1, end) - 1) % CRAZY_LAYOUTS.length];
    env.zones = layout.zones;
    env.bumpers = layout.bumpers;
  }
  return env;
}

// ---- Shot Puzzles --------------------------------------------------------
// Preset endgames. `setup` stones are placed (tagged so the judge can
// find them again); you throw `throws` red stones. judge(stones)
// returns 0-3 stars and a verdict line. Progress persists locally.
const T = SHEET.teeY;
const live = (stones) => stones.filter((s) => !s.out);
const houseOf = (stones, team) => live(stones).filter((s) => s.team === team && inHouse(s));
const closestOf = (stones, team) => houseOf(stones, team)
  .sort((a, b) => distanceToButton(a) - distanceToButton(b))[0] || null;
const tagged = (stones, tag) => stones.find((s) => s.tag === tag);
function counting(stones, team) {
  const inPlay = live(stones).filter((s) => inHouse(s))
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
  if (!inPlay.length || inPlay[0].team !== team) return 0;
  let n = 0;
  for (const s of inPlay) { if (s.team !== team) break; n++; }
  return n;
}
const isShot = (stones, team) => counting(stones, team) > 0;

export const PUZZLES = [
  {
    id: 'clean-takeout', title: 'CLEAN TAKE-OUT', throws: 1,
    goal: 'Blue sits on the button. Remove it — and stay in the house.',
    hint: 'Hitting weight, nose hit. Roll to the four-foot for 3 stars.',
    setup: [{ team: 'blue', x: 0.1, y: T + 0.15, tag: 'target' }],
    judge(stones) {
      const gone = !inHouse(tagged(stones, 'target'));
      const mine = closestOf(stones, 'red');
      if (gone && mine && distanceToButton(mine) <= 0.61) return { stars: 3, verdict: 'Textbook! Cleared out and rolled to shot rock.' };
      if (gone && mine) return { stars: 2, verdict: 'Blue is gone and you stayed in. Clean.' };
      if (gone) return { stars: 1, verdict: 'Removed — but you rolled out too.' };
      return { stars: 0, verdict: 'Blue still counts. Hit it harder, straighter.' };
    },
  },
  {
    id: 'around-guard', title: 'AROUND THE GUARD', throws: 1,
    goal: 'A centre guard blocks the draw. Curl around it and take shot rock.',
    hint: 'Wide line, big turn, sweep late to hold it. Do not touch the guard.',
    setup: [
      { team: 'blue', x: 0, y: T - 2.7, tag: 'guard' },
      { team: 'blue', x: 0.2, y: T + 0.25, tag: 'shot' },
    ],
    judge(stones) {
      const guard = tagged(stones, 'guard');
      const guardMoved = Math.hypot(guard.x - 0, guard.y - (T - 2.7)) > 0.25;
      const mine = closestOf(stones, 'red');
      if (isShot(stones, 'red') && mine && distanceToButton(mine) <= 0.35 && !guardMoved) {
        return { stars: 3, verdict: 'Threaded it! Around the guard, onto the button.' };
      }
      if (isShot(stones, 'red')) return { stars: 2, verdict: 'Shot rock is yours. The guard never saw it.' };
      if (mine) return { stars: 1, verdict: 'In the house, but blue still counts.' };
      return { stars: 0, verdict: 'The guard did its job. Wider, with more turn.' };
    },
  },
  {
    id: 'the-double', title: 'THE DOUBLE', throws: 1,
    goal: 'Two blues in the house. One stone, both gone — the double take-out.',
    hint: 'Clip the front stone into the back one. Angle is everything.',
    setup: [
      { team: 'blue', x: -0.38, y: T + 0.1, tag: 'a' },
      { team: 'blue', x: 0.42, y: T + 0.5, tag: 'b' },
    ],
    judge(stones) {
      const gone = ['a', 'b'].filter((tag) => !inHouse(tagged(stones, tag))).length;
      const mine = closestOf(stones, 'red');
      if (gone === 2 && mine) return { stars: 3, verdict: 'DOUBLE! Both gone and you stay for shot.' };
      if (gone === 2) return { stars: 2, verdict: 'Both blues cleared. The house is empty — and yours.' };
      if (gone === 1 && isShot(stones, 'red')) return { stars: 1, verdict: 'One removed and you count. Half the double.' };
      return { stars: 0, verdict: 'Both blues survive. Find the angle between them.' };
    },
  },
  {
    id: 'freeze', title: 'FREEZE ON IT', throws: 1,
    goal: 'Draw up and freeze against the blue stone, closer to the button.',
    hint: 'Dead weight. The stone should sigh to a stop touching blue.',
    setup: [{ team: 'blue', x: 0.05, y: T + 0.42, tag: 'target' }],
    judge(stones) {
      const target = tagged(stones, 'target');
      const mine = closestOf(stones, 'red');
      if (!mine) return { stars: 0, verdict: 'No red in the house. Softer — freeze weight.' };
      const gap = Math.hypot(mine.x - target.x, mine.y - target.y);
      const closer = distanceToButton(mine) < distanceToButton(target);
      if (closer && gap <= 0.37) return { stars: 3, verdict: 'Frozen solid. Blue cannot move you now.' };
      if (closer && gap <= 0.55) return { stars: 2, verdict: 'Snug against it and counting. Lovely touch.' };
      if (closer) return { stars: 1, verdict: 'You count, but there is daylight between you.' };
      return { stars: 0, verdict: 'Blue still closer. Creep up in front of it.' };
    },
  },
  {
    id: 'raise-guard', title: 'RAISE THE GUARD', throws: 1,
    goal: 'Your guard sits in front. Raise it into the house to take shot rock.',
    hint: 'Hit your own guard square with draw-plus weight.',
    setup: [
      { team: 'red', x: 0, y: T - 2.3, tag: 'mine' },
      { team: 'blue', x: 0.25, y: T + 0.2, tag: 'shot' },
    ],
    judge(stones) {
      const guard = tagged(stones, 'mine');
      if (inHouse(guard) && isShot(stones, 'red')
        && distanceToButton(guard) <= distanceToButton(closestOf(stones, 'red')) + 0.01) {
        return { stars: 3, verdict: 'Raised to perfection — the guard becomes shot rock!' };
      }
      if (isShot(stones, 'red')) return { stars: 2, verdict: 'Shot rock is red, one way or another.' };
      if (closestOf(stones, 'red')) return { stars: 1, verdict: 'Red in the house, blue still counts.' };
      return { stars: 0, verdict: 'The raise missed. Square contact, more weight.' };
    },
  },
  {
    id: 'score-two', title: 'SCORE TWO', throws: 2,
    goal: 'Two stones to force a deuce: you already lie second. Finish counting two.',
    hint: 'Take out blue first, then draw the second counter.',
    setup: [
      { team: 'red', x: -0.75, y: T - 0.45, tag: 'mine' },
      { team: 'blue', x: 0.3, y: T + 0.1, tag: 'shot' },
    ],
    judge(stones) {
      const n = counting(stones, 'red');
      const blueGone = !inHouse(tagged(stones, 'shot'));
      if (n >= 2 && blueGone) return { stars: 3, verdict: 'Deuce! Blue removed, two reds counting.' };
      if (n >= 2) return { stars: 2, verdict: 'Two counting. That is the deuce.' };
      if (n === 1) return { stars: 1, verdict: 'One point. The deuce slipped away.' };
      return { stars: 0, verdict: 'Blue still counts. Clear it, then draw.' };
    },
  },
  {
    id: 'needle', title: 'THREAD THE NEEDLE', throws: 1,
    goal: 'Twin guards, one gap. Draw through it to the button, untouched.',
    hint: 'Straight down the middle, dead weight, minimal turn.',
    setup: [
      { team: 'blue', x: -0.55, y: T - 2.6, tag: 'g1' },
      { team: 'blue', x: 0.55, y: T - 2.6, tag: 'g2' },
      { team: 'blue', x: -1.0, y: T + 0.75, tag: 'shot' },
    ],
    judge(stones) {
      const touched = ['g1', 'g2'].some((tag) => {
        const g = tagged(stones, tag);
        const startX = tag === 'g1' ? -0.55 : 0.55;
        return Math.hypot(g.x - startX, g.y - (T - 2.6)) > 0.15;
      });
      const mine = closestOf(stones, 'red');
      if (mine && distanceToButton(mine) <= 0.28 && !touched) return { stars: 3, verdict: 'Through the eye of the needle. Dead on the button!' };
      if (mine && distanceToButton(mine) <= 0.45) return { stars: 2, verdict: 'Slipped through and snuggled up close.' };
      if (isShot(stones, 'red')) return { stars: 1, verdict: 'Shot rock, if not quite the needle.' };
      return { stars: 0, verdict: 'The guards win this one. Centre line, softer.' };
    },
  },
  {
    id: 'last-stone', title: 'LAST STONE DRAMA', throws: 1,
    goal: 'Blue lies two with guards up. Last stone: steal the end — become shot rock.',
    hint: 'Around, through, or raise your own guard. Any road to shot rock.',
    setup: [
      { team: 'blue', x: 0.35, y: T + 0.1, tag: 'a' },
      { team: 'blue', x: -0.5, y: T - 0.3, tag: 'b' },
      { team: 'red', x: 0, y: T - 2.9, tag: 'mine' },
      { team: 'blue', x: -1.05, y: T - 1.7, tag: 'guard' },
    ],
    judge(stones) {
      const n = counting(stones, 'red');
      const removed = ['a', 'b'].some((tag) => !inHouse(tagged(stones, tag)));
      if (n >= 2) return { stars: 3, verdict: 'UNBELIEVABLE! From lying two down to counting two!' };
      if (n === 1 && removed) return { stars: 3, verdict: 'Stolen AND cleared! Shot rock, blue sent packing.' };
      if (n === 1) return { stars: 2, verdict: 'Stolen! Shot rock with the last stone.' };
      if (removed) return { stars: 1, verdict: 'Damage limited — one blue gone.' };
      return { stars: 0, verdict: 'Blue keeps both. The drama fizzles.' };
    },
  },
];

// ---- shot analysis + commentary -----------------------------------------
export function snapshot(stones) {
  const map = new Map();
  for (const s of stones) {
    map.set(s.id, { team: s.team, x: s.x, y: s.y, out: s.out, inHouse: inHouse(s) });
  }
  return map;
}

// Compare before/after a thrown stone settles. Returns facts the
// commentary, streaks and achievements all read.
export function analyseShot(before, stones, thrown) {
  const opp = thrown.team === 'red' ? 'blue' : 'red';
  let oppRemoved = 0;
  let ownRemoved = 0;
  for (const s of stones) {
    const was = before.get(s.id);
    if (!was || s === thrown) continue;
    if (was.inHouse && !inHouse(s)) {
      if (s.team === opp) oppRemoved++;
      else ownRemoved++;
    }
  }
  const dist = distanceToButton(thrown);
  const facts = {
    team: thrown.team,
    dist,
    inHouse: inHouse(thrown),
    out: thrown.out,
    hogged: thrown.out && !thrown.touched && thrown.y < SHEET.hogY,
    through: thrown.out && thrown.y > SHEET.backY,
    oppRemoved,
    ownRemoved,
    bumperHits: thrown.bumperHits || 0,
    counting: counting(stones, thrown.team),
    isShotRock: isShot(stones, thrown.team)
      && closestOf(stones, thrown.team) === thrown,
    guardPlaced: !thrown.out && !inHouse(thrown)
      && thrown.y > SHEET.hogY && thrown.y < T - SHEET.houseRadius + 0.1
      && Math.abs(thrown.x) <= 1.15,
    onButton: inHouse(thrown) && dist <= 0.3,
  };
  facts.grade = gradeOf(facts);
  return facts;
}

function gradeOf(f) {
  if (f.oppRemoved >= 2 || f.onButton || (f.isShotRock && f.dist <= 0.45)) return 'great';
  if (f.oppRemoved === 1 || f.isShotRock || f.guardPlaced || (f.inHouse && f.dist <= 0.9)) return 'good';
  if (f.hogged || f.through || f.ownRemoved > 0 || (!f.inHouse && !f.guardPlaced)) return 'poor';
  return 'neutral';
}

const LINES = {
  double: [
    'DOUBLE TAKE-OUT! Two stones vanish in one glorious crack!',
    'Both of them! The double — the crowd is on its feet!',
  ],
  takeout: [
    'Clean take-out! Granite meets granite and the house changes hands.',
    'Removed with authority. That is hitting weight done right.',
  ],
  bank: [
    'Off the bumper and in! A bank shot the skip drew up on a napkin!',
    'It caroms off the post and settles — outrageous, and it counts!',
  ],
  button: [
    'Dead on the button! You could cover that stone with a coin.',
    'Buried on the button. The rival skip just aged a year.',
  ],
  shotRock: [
    'Shot rock! Closest to the button and daring them to move it.',
    'That nestles in for shot. Pressure flips to the other skip.',
  ],
  guard: [
    'Guard up, centre line protected. Textbook end-building.',
    'A tidy guard — now the house has a locked front door.',
  ],
  draw: [
    'A gentle draw, curling late, settling in the rings.',
    'Lovely touch. The sweepers judged that to the centimetre.',
  ],
  hogged: [
    'Oh no — hogged! It never crossed the line and it is coming off.',
    'Too light! The hog line claims another victim.',
  ],
  through: [
    'Through the house! That one had a plane to catch.',
    'Way heavy — straight through and out the back.',
  ],
  ownRemoved: [
    'Disaster — that clears their own stone instead!',
    'Friendly fire! Their own counter is gone.',
  ],
  miss: [
    'It slides by and settles harmlessly. The house shrugs.',
    'Not quite. The line was there, the weight was not.',
  ],
  neutral: [
    'It comes to rest and the end takes shape.',
    'A stone in play, and the chess match continues.',
  ],
};

// One broadcast line for the ticker. `who` is the thrower's label.
export function commentaryLine(facts, who, pick = Math.random) {
  let key = 'neutral';
  if (facts.oppRemoved >= 2) key = 'double';
  else if (facts.bumperHits > 0 && (facts.inHouse || facts.oppRemoved > 0)) key = 'bank';
  else if (facts.hogged) key = 'hogged';
  else if (facts.through) key = 'through';
  else if (facts.ownRemoved > 0 && facts.oppRemoved === 0) key = 'ownRemoved';
  else if (facts.onButton) key = 'button';
  else if (facts.oppRemoved === 1) key = 'takeout';
  else if (facts.isShotRock) key = 'shotRock';
  else if (facts.guardPlaced) key = 'guard';
  else if (facts.inHouse) key = 'draw';
  else if (facts.grade === 'poor') key = 'miss';
  const options = LINES[key];
  const line = options[Math.floor(pick() * options.length) % options.length];
  return `${who}: ${line}`;
}

// ---- real-match rules (v4) ------------------------------------------------
// Free Guard Zone: for the first five stones of an end, an opponent
// stone resting between the hog line and the tee line, outside the
// house, may not be removed from play. No-tick: in the same window a
// centre-line guard may not even be ticked off the centre line.
// Penalty for both: the thrown stone is removed and the offended
// stone(s) are restored to where they lay.
export const FGZ_STONES = 5;

export function inFreeGuardZone(stone) {
  return !stone.out && stone.y > SHEET.hogY && stone.y < SHEET.teeY && !inHouse(stone);
}

export function onCentreLine(stone) {
  return Math.abs(stone.x) <= SHEET.stoneRadius;
}

// `before` is a snapshot() taken at release; `stonesThrown` counts the
// stone just thrown (1-based within the end).
export function checkGuardViolation(before, stones, thrown, stonesThrown) {
  if (stonesThrown > FGZ_STONES) return null;
  const restored = [];
  let type = null;
  for (const s of stones) {
    if (s === thrown || s.team === thrown.team) continue;
    const was = before.get(s.id);
    if (!was || was.out) continue;
    const wasGuard = was.y > SHEET.hogY && was.y < SHEET.teeY
      && Math.hypot(was.x, was.y - SHEET.teeY) > SHEET.houseRadius + SHEET.stoneRadius;
    if (!wasGuard) continue;
    if (s.out) {
      restored.push(s.id);
      type = 'fgz';
    } else if (Math.abs(was.x) <= SHEET.stoneRadius && !onCentreLine(s)) {
      restored.push(s.id);
      if (!type) type = 'no-tick';
    }
  }
  return restored.length ? { type, restored } : null;
}

export function applyGuardViolation(before, stones, thrown, violation) {
  for (const s of stones) {
    if (!violation.restored.includes(s.id)) continue;
    const was = before.get(s.id);
    s.x = was.x;
    s.y = was.y;
    s.vx = 0;
    s.vy = 0;
    s.moving = false;
    s.out = false;
  }
  thrown.out = true;
  thrown.moving = false;
  thrown.vx = 0;
  thrown.vy = 0;
}

// Weight calls a skip makes, by release speed against button weight
// on the ice being played: draw weight dies in the house, hack weight
// is a firm hit, board weight is a cannon to the back boards.
export function weightRating(power, buttonWeight) {
  const ratio = power / buttonWeight;
  if (ratio < 0.8) return { id: 'hog', label: 'HOG WEIGHT' };
  if (ratio < 0.93) return { id: 'guard', label: 'GUARD WEIGHT' };
  if (ratio <= 1.04) return { id: 'draw', label: 'DRAW WEIGHT' };
  if (ratio <= 1.14) return { id: 'hack', label: 'HACK WEIGHT' };
  return { id: 'board', label: 'BOARD WEIGHT' };
}

// Split times the way broadcasters quote them: hack-to-hog is the
// weight tell (quicker = heavier), hog-to-tee the finish.
export function splitLine(split) {
  if (!split || split.hog == null) return '';
  const parts = [`split ${split.hog.toFixed(2)}s to the hog`];
  if (split.tee != null) parts.push(`${split.tee.toFixed(2)}s hog-to-tee`);
  return parts.join(', ');
}

// End outcome in skip's language: steal, blank, force, deuce.
export function endOutcomeLine({ winner, points, hammerTeam, label }) {
  if (!winner) return 'Blanked — the hammer stays, exactly as the skip drew it up.';
  if (winner !== hammerTeam) return `A STEAL of ${points} without the hammer! ${label(winner)} pinches the end.`;
  if (points >= 2) return `Deuce with the hammer — ${label(winner)} cash in for ${points}.`;
  return `Forced to one. ${label(winner)} take the single and hand over the hammer.`;
}

// ---- achievements ---------------------------------------------------------
export const ACHIEVEMENTS = [
  { id: 'double', label: 'DOUBLE TROUBLE', desc: 'Remove two rival stones with one throw' },
  { id: 'button-kisser', label: 'BUTTON KISSER', desc: 'Rest within 0.15 m of the button' },
  { id: 'shutout', label: 'SHUTOUT', desc: 'Win an end with no rival stone in the house' },
  { id: 'big-end', label: 'BIG END', desc: 'Score 3 or more in one end' },
  { id: 'bank-shot', label: 'BANK SHOT', desc: 'Bank off a Crazy Ice bumper into the house' },
  { id: 'on-fire', label: 'ON FIRE', desc: 'Three good shots in a row' },
  { id: 'puzzle-star', label: 'PUZZLE MASTER', desc: 'Earn 3 stars on a Shot Puzzle' },
  { id: 'century', label: 'CENTURY', desc: 'Score 100 with one Button Challenge stone' },
  { id: 'time-traveller', label: 'TIME TRAVELLER', desc: 'Finish all 10 story chapters' },
];
