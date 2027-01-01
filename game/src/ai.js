// The rival skip: reads the house, picks draw / guard / take-out, and
// throws with human-sized error so ends stay winnable.
import { SHEET, DIFFICULTIES } from './config.js';
import { distanceToButton, inHouse, previewPath, weightForDistance } from './physics.js';

// Deterministic little RNG so screenshot scenes and replays are stable.
export function makeRng(seed) {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function gauss(rng) {
  return (rng() + rng() + rng() - 1.5) / 1.5; // roughly -1..1, centred
}

// Choose a shot for `team`. Returns { angle, power, turn, call } where
// call is the skip's shouted plan, shown on screen.
export function chooseShot(stones, team, stonesLeft, rng, difficulty = DIFFICULTIES.club, env = null) {
  const live = stones.filter((s) => !s.out);
  const mine = live.filter((s) => s.team === team && inHouse(s));
  const theirs = live.filter((s) => s.team !== team && inHouse(s));
  const shotRock = theirs.sort((a, b) => distanceToButton(a) - distanceToButton(b))[0];
  const iAmShot = mine.length > 0 && (!shotRock || distanceToButton(mine[0]) < distanceToButton(shotRock));

  let target;
  let call;
  let takeout = false;
  if (shotRock && !iAmShot && distanceToButton(shotRock) < 1.15 && rng() < difficulty.aggression) {
    target = { x: shotRock.x, y: shotRock.y };
    call = 'TAKE-OUT!';
    takeout = true;
  } else if (iAmShot && stonesLeft > 1 && rng() < 0.25 + difficulty.aggression * 0.4) {
    target = { x: mine[0].x * 0.7, y: SHEET.teeY - 3.1 }; // guard in front
    call = 'GUARD UP';
  } else if (mine.length >= 2 && rng() < 0.4) {
    target = { x: (rng() - 0.5) * 1.6, y: SHEET.teeY + 0.9 }; // freeze / bite the back
    call = 'DRAW BEHIND';
  } else {
    target = { x: (rng() - 0.5) * 0.9, y: SHEET.teeY + (rng() - 0.5) * 0.8 };
    call = 'DRAW TO THE BUTTON';
  }

  const turn = target.x > 0.15 ? -1 : target.x < -0.15 ? 1 : (rng() < 0.5 ? 1 : -1);
  // Aim off for the curl: throw wide of the target, let the turn bring
  // it in. The skip reads the ice too — slow ice wants more weight,
  // big-curl ice wants a wider line.
  const curlAllowance = 0.55 * (env ? env.curlScale || 1 : 1);
  const aimX = target.x - turn * curlAllowance;
  const travel = Math.hypot(aimX, target.y - SHEET.hackY);
  let power = weightForDistance(travel, env ? env.frictionScale || 1 : 1);
  if (takeout) power *= 1.22; // hitting weight: arrive with pace
  const angle = Math.atan2(aimX, target.y - SHEET.hackY);

  // Human error: line and weight both wander a little.
  const finalAngle = angle + gauss(rng) * 0.009 * difficulty.errorScale;
  const finalPower = power * (1 + gauss(rng) * 0.04 * difficulty.errorScale);
  return { angle: finalAngle, power: finalPower, turn, call };
}

// Would this preview rest in the house? Used for the aim readout.
export function previewRest(angle, power, turn) {
  return previewPath(angle, power, turn).rest;
}
