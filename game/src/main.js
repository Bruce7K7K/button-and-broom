// Button & Broom — match flow and input.
// Modes: 500 Years on Ice (10-chapter bilingual story mode),
// vs AI (3 difficulties), Crazy Ice (bumpers/zones vs AI),
// Shot Puzzles (8 endgames), 2-player local, Button Challenge.
// Every match end rolls an ice condition; every throw gets a
// broadcast commentary line; good shots build an on-fire streak.
// Phases: title -> aim -> charge -> slide -> (next stone | endBanner)
//         -> matchEnd, plus tutorial / paused overlays on top.
// Screenshot scenes (?shot=cover|aim|sweep|end) pose real game states so
// the entry's screenshots show the game itself, mid-play.
import { SHEET, MATCH, MODES, DIFFICULTIES, CHALLENGE, ICE_CONDITIONS, otherTeam } from './config.js';
import { makeStone, stepStones, previewPath, weightForDistance, distanceToButton, inHouse, speedOf } from './physics.js';
import { chooseShot, makeRng } from './ai.js';
import { PUZZLES, ACHIEVEMENTS, envFor, snapshot, analyseShot, commentaryLine, checkGuardViolation, applyGuardViolation, weightRating, splitLine, endOutcomeLine } from './features.js';
import { CHAPTERS, chapterEnterable, isPreviewOnlyRun, applyStoryResult, storyProgress, sweepAllowed, chapterEnv } from './story.js';
import { drawScene, VIEW, menuButtons, bannerButton, puzzleButtons, storyButtons } from './render.js';
import { ensureAudio, stoneClick, releaseWhoosh, setSweepSound, setSlideSound, scoreChime, crowdCheer, uiClick } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(location.search);
const rng = makeRng(Number(params.get('seed')) || 20261228);
// Judge entry: ?story=all (or #judge) opens the story timeline with
// every chapter previewable. Works offline and from file:// too.
const judgePreview = params.get('story') === 'all'
  || /(^|[#&])judge\b/.test(location.hash)
  || location.hash.includes('story=all');

// Settings survive reloads on the same machine; the game stays offline.
const saved = (() => {
  try { return JSON.parse(localStorage.getItem('button-and-broom') || '{}'); } catch { return {}; }
})();
function persist() {
  try {
    localStorage.setItem('button-and-broom', JSON.stringify({
      mode: state.mode, difficulty: state.difficulty, ends: state.endsTotal,
      bestChallenge: state.bestChallenge, seenTutorial: state.seenTutorial,
      puzzleStars: state.puzzleStars, achievements: state.achievements,
      storyStars: state.storyStars, storyLang: state.storyLang,
    }));
  } catch { /* private mode: play without saving */ }
}

const state = {
  phase: 'title',
  time: 0,
  mode: MODES[saved.mode] ? saved.mode : 'story',
  difficulty: DIFFICULTIES[saved.difficulty] ? saved.difficulty : 'club',
  endsTotal: MATCH.endOptions.includes(saved.ends) ? saved.ends : MATCH.ends,
  stones: [],
  thrown: null,
  cameraY: 13.6,
  cameraTargetY: 13.6,
  zoom: 1,
  zoomTarget: 1,
  end: 1,
  scores: { red: 0, blue: 0 },
  endScores: [], // per-end points, for the scoreboard table
  hammer: 'red',
  turnTeam: 'red',
  stonesLeft: { red: MATCH.stonesPerTeam, blue: MATCH.stonesPerTeam },
  aimAngle: 0,
  turn: 1,
  charge: 0,
  chargeDir: 1,
  chargeSpeed: weightForDistance(SHEET.teeY),
  lastSpeed: 0,
  preview: null,
  sweep: 0,
  sweepHeld: false,
  mouseX: VIEW.centreX,
  mouseY: 300,
  lastMouseX: VIEW.centreX,
  message: '',
  subMessage: '',
  bannerTitle: '',
  bannerText: '',
  bannerT: 0, // banner entrance animation clock
  aiTimer: 0,
  settleTimer: 0,
  paused: false,
  tutorial: false,
  tutorialStep: 0,
  seenTutorial: Boolean(saved.seenTutorial),
  particles: [],
  shake: 0,
  // Button Challenge bookkeeping
  challengeLeft: 0,
  challengeScore: 0,
  challengeLast: '',
  bestChallenge: saved.bestChallenge || 0,
  // v3: ice condition, commentary ticker, streaks, achievements, puzzles
  ice: ICE_CONDITIONS[0],
  commentary: '',
  commentaryT: 0,
  toast: null, // { label, desc, t } achievement unlock
  streak: { red: 0, blue: 0 },
  achievements: saved.achievements || {},
  puzzleStars: saved.puzzleStars || {},
  puzzleIndex: 0,
  puzzleLeft: 0,
  puzzleResult: null, // { stars, verdict }
  beforeShot: null,
  // v4: real-match rules — FGZ/no-tick window, splits, keener ice
  stonesThrownInEnd: 0,
  extraEnd: false,
  wear: 0,
  throwClock: 0,
  split: null, // { hog, tee } seconds
  lastWeight: '',
  // v5: story mode — chapter, language, progress
  storyIndex: 0,
  storyLeft: 0,
  storyResult: null, // { stars, verdict: { en, zh } }
  storyStars: saved.storyStars || {},
  storyLang: saved.storyLang === 'zh' ? 'zh' : 'en',
  // Judge preview: session-only, never persisted — a fresh visit
  // always starts with normal chapter-by-chapter unlocks.
  storyPreview: judgePreview,
  storyPreviewRun: false, // current chapter entered via preview while locked
};

function currentEnv() {
  if (state.mode === 'story') return chapterEnv(CHAPTERS[state.storyIndex]);
  return envFor(state.mode, state.end, state.ice, state.wear);
}

function setCommentary(text) {
  state.commentary = text;
  state.commentaryT = 7;
}

function unlock(id) {
  if (state.achievements[id]) return;
  state.achievements[id] = true;
  const def = ACHIEVEMENTS.find((a) => a.id === id);
  if (def) state.toast = { label: def.label, desc: def.desc, t: 4.2 };
  persist();
  scoreChime(true);
}

const MIN_SPEED = weightForDistance(8.5);
const MAX_SPEED = weightForDistance(23.5);

function say(message, sub = '') {
  state.message = message;
  state.subMessage = sub;
  status.textContent = sub ? `${message} ${sub}` : message;
}

function teamLabel(team) {
  if (state.mode === 'duo') return team === 'red' ? 'RED' : 'BLUE';
  if (state.mode === 'challenge' || state.mode === 'puzzles' || state.mode === 'story') return 'YOU';
  return team === 'red' ? 'YOU' : 'RIVAL';
}

function isHumanTurn() {
  if (state.mode === 'duo' || state.mode === 'challenge' || state.mode === 'puzzles' || state.mode === 'story') return true;
  return state.turnTeam === 'red'; // ai and crazy both duel the rival
}

// ---- particles -----------------------------------------------------------
function spawnParticles(x, y, count, colour, spread = 1.4, up = 1) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (0.3 + Math.random() * 0.7) * spread;
    state.particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v * 0.6 + up * Math.random(),
      life: 0,
      maxLife: 0.45 + Math.random() * 0.55,
      size: 1.5 + Math.random() * 3,
      colour,
    });
  }
  if (state.particles.length > 420) state.particles.splice(0, state.particles.length - 420);
}

function confetti() {
  const colours = ['#ffd166', '#d7263d', '#1d6fd1', '#7fc8a9', '#ffffff'];
  for (let i = 0; i < 130; i++) {
    state.particles.push({
      x: (Math.random() - 0.5) * 4.4,
      y: SHEET.teeY + 1.6 + Math.random() * 1.2,
      vx: (Math.random() - 0.5) * 1.6,
      vy: -(0.4 + Math.random() * 1.1),
      life: 0,
      maxLife: 1.6 + Math.random() * 1.4,
      size: 2.5 + Math.random() * 3.5,
      colour: colours[i % colours.length],
      confetti: true,
      spin: Math.random() * 9,
    });
  }
}

// ---- match flow ----------------------------------------------------------
function startMatch() {
  state.scores = { red: 0, blue: 0 };
  state.endScores = [];
  state.end = 1;
  state.extraEnd = false;
  state.wear = 0;
  state.hammer = 'red';
  state.paused = false;
  state.streak = { red: 0, blue: 0 };
  if (state.mode === 'story') {
    state.phase = 'storySelect';
    state.ice = ICE_CONDITIONS[0];
    state.cameraTargetY = SHEET.teeY - 1.1;
    say('', '');
  } else if (state.mode === 'challenge') startChallenge();
  else if (state.mode === 'puzzles') {
    state.phase = 'puzzleSelect';
    state.ice = ICE_CONDITIONS[0];
    state.cameraTargetY = SHEET.teeY - 1.1;
    say('SHOT PUZZLES', 'Pick an endgame — 3 stars if you nail it');
  } else startEnd();
  if (!state.seenTutorial && state.mode !== 'story') {
    state.tutorial = true;
    state.tutorialStep = 0;
  }
}

function startEnd() {
  state.stones = [];
  state.stonesThrownInEnd = 0;
  state.split = null;
  // The ice gets keener as the match wears on, stacked on the
  // end's condition: less drag, a touch more curl each end.
  state.wear = Math.min(0.09, (state.end - 1) * 0.022);
  state.thrown = null;
  state.stonesLeft = { red: MATCH.stonesPerTeam, blue: MATCH.stonesPerTeam };
  state.turnTeam = otherTeam(state.hammer); // hammer throws last
  // Fresh ice every end, announced on the commentary ticker.
  state.ice = ICE_CONDITIONS[Math.floor(rng() * ICE_CONDITIONS.length)];
  setCommentary(`ICE REPORT — ${state.extraEnd ? 'EXTRA END' : `END ${state.end}`}: ${state.ice.label}. ${state.ice.blurb}.`
    + (state.wear > 0.02 ? ' The ice is getting keener — everything runs a touch farther.' : '')
    + (state.mode === 'crazy' ? ' Bumpers and frost are live!' : '')
    + ' Five-stone free guard zone in force.');
  nextStone();
}

// Button Challenge: 10 stones at the button, guard stones appear as
// obstacles from stone 4, scoring rings pay 100 / 50 / 25 / 10.
function startChallenge() {
  state.ice = ICE_CONDITIONS[0]; // fair ice: scores stay comparable
  state.stones = [];
  state.challengeLeft = CHALLENGE.stones;
  state.challengeScore = 0;
  state.challengeLast = '';
  state.turnTeam = 'red';
  say('BUTTON CHALLENGE', `${CHALLENGE.stones} stones · land on the button for 100`);
  nextChallengeStone();
}

function challengeGuards(thrownSoFar) {
  // Deterministic guard layout that tightens as the challenge goes on.
  const layouts = [
    [],
    [],
    [],
    [{ x: 0, y: SHEET.teeY - 3.0 }],
    [{ x: -0.55, y: SHEET.teeY - 2.7 }, { x: 0.55, y: SHEET.teeY - 2.7 }],
    [{ x: 0, y: SHEET.teeY - 2.5 }, { x: -0.9, y: SHEET.teeY - 0.4 }],
    [{ x: 0.35, y: SHEET.teeY - 2.9 }, { x: -0.35, y: SHEET.teeY - 1.5 }],
    [{ x: 0, y: SHEET.teeY - 3.1 }, { x: 0.8, y: SHEET.teeY + 0.5 }, { x: -0.8, y: SHEET.teeY + 0.5 }],
    [{ x: -0.45, y: SHEET.teeY - 2.6 }, { x: 0.45, y: SHEET.teeY - 2.6 }, { x: 0, y: SHEET.teeY - 1.2 }],
    [{ x: 0, y: SHEET.teeY - 2.8 }, { x: -1.0, y: SHEET.teeY - 0.9 }, { x: 1.0, y: SHEET.teeY - 0.9 }],
  ];
  return layouts[Math.min(thrownSoFar, layouts.length - 1)];
}

function nextChallengeStone() {
  if (state.challengeLeft === 0) {
    finishChallenge();
    return;
  }
  const thrownSoFar = CHALLENGE.stones - state.challengeLeft;
  state.stones = challengeGuards(thrownSoFar).map((g) => {
    const guard = makeStone('blue', g.x, g.y);
    guard.guard = true;
    return guard;
  });
  const stone = makeStone('red', 0, SHEET.hackY);
  state.stones.push(stone);
  state.thrown = stone;
  state.cameraTargetY = 2.2;
  state.zoomTarget = 0.92;
  state.phase = 'aim';
  state.aimAngle = 0;
  state.charge = chargeForSpeed(weightForDistance(SHEET.teeY, currentEnv().frictionScale));
  updateAim();
  say(`STONE ${thrownSoFar + 1} OF ${CHALLENGE.stones} — SCORE ${state.challengeScore}`,
    state.challengeLast || 'Mouse aims · Q/E turn · hold and release to throw');
}

function finishChallenge() {
  const isBest = state.challengeScore > state.bestChallenge;
  if (isBest) state.bestChallenge = state.challengeScore;
  persist();
  state.phase = 'matchEnd';
  state.bannerT = 0;
  state.bannerTitle = isBest ? 'NEW BEST!' : 'CHALLENGE DONE';
  state.bannerText = `You scored ${state.challengeScore} · best ${state.bestChallenge} · `
    + (state.challengeScore >= 400 ? 'Skip material.' : state.challengeScore >= 250 ? 'Club standard.' : 'The button is small. Again?');
  state.message = '';
  state.subMessage = '';
  status.textContent = `${state.bannerTitle} ${state.bannerText}`;
  scoreChime(true);
  crowdCheer(state.challengeScore >= 250);
  if (state.challengeScore >= 250) confetti();
  state.cameraTargetY = SHEET.teeY - 0.6;
}

// ---- Shot Puzzles ---------------------------------------------------------
function startPuzzle(index) {
  state.puzzleIndex = index;
  const puzzle = PUZZLES[index];
  state.ice = ICE_CONDITIONS[0];
  state.streak = { red: 0, blue: 0 };
  state.puzzleResult = null;
  state.puzzleLeft = puzzle.throws;
  state.stones = puzzle.setup.map((spec) => {
    const stone = makeStone(spec.team, spec.x, spec.y);
    stone.tag = spec.tag;
    stone.angle = spec.x * 2 + spec.y;
    return stone;
  });
  setCommentary(`PUZZLE ${index + 1}: ${puzzle.title} — ${puzzle.goal}`);
  nextPuzzleStone();
}

function nextPuzzleStone() {
  const puzzle = PUZZLES[state.puzzleIndex];
  if (state.puzzleLeft === 0) {
    finishPuzzle();
    return;
  }
  const stone = makeStone('red', 0, SHEET.hackY);
  stone.puzzleThrown = true;
  state.stones.push(stone);
  state.thrown = stone;
  state.turnTeam = 'red';
  state.cameraTargetY = 2.2;
  state.zoomTarget = 0.92;
  state.phase = 'aim';
  state.aimAngle = 0;
  state.charge = chargeForSpeed(weightForDistance(SHEET.teeY, currentEnv().frictionScale));
  updateAim();
  say(`${puzzle.title} — ${state.puzzleLeft} STONE${state.puzzleLeft > 1 ? 'S' : ''} LEFT`, puzzle.hint);
}

function finishPuzzle() {
  const puzzle = PUZZLES[state.puzzleIndex];
  const result = puzzle.judge(state.stones);
  state.puzzleResult = result;
  const prev = state.puzzleStars[puzzle.id] || 0;
  if (result.stars > prev) state.puzzleStars[puzzle.id] = result.stars;
  persist();
  if (result.stars === 3) unlock('puzzle-star');
  state.phase = 'puzzleResult';
  state.bannerT = 0;
  state.cameraTargetY = SHEET.teeY - 0.9;
  state.zoomTarget = 1;
  state.message = '';
  state.subMessage = '';
  status.textContent = `${puzzle.title}: ${result.stars} stars. ${result.verdict}`;
  setCommentary(result.verdict);
  scoreChime(result.stars > 0);
  if (result.stars === 3) {
    crowdCheer(true);
    confetti();
  }
}

// ---- Story Mode: 500 Years on Ice -----------------------------------------
function startChapter(index) {
  if (!chapterEnterable(index, state.storyStars, state.storyPreview)) return;
  state.storyPreviewRun = isPreviewOnlyRun(index, state.storyStars, state.storyPreview);
  state.storyIndex = index;
  const chapter = CHAPTERS[index];
  state.ice = ICE_CONDITIONS[0];
  state.streak = { red: 0, blue: 0 };
  state.storyResult = null;
  state.storyLeft = chapter.throws;
  state.stones = chapter.setup.map((spec) => {
    const stone = makeStone(spec.team, spec.x, spec.y);
    stone.tag = spec.tag;
    stone.angle = spec.x * 2 + spec.y;
    return stone;
  });
  state.thrown = null;
  state.phase = 'storyCard';
  state.cameraTargetY = SHEET.teeY - 1.4;
  state.zoomTarget = 0.95;
  say('', '');
  setCommentary(`${chapter.year} · ${chapter.place.en} — ${chapter.title.en}`);
  status.textContent = `${chapter.year} ${chapter.title[state.storyLang]}. ${chapter.objective[state.storyLang]}`;
}

function beginChapterPlay() {
  const chapter = CHAPTERS[state.storyIndex];
  setCommentary(`${chapter.year}: ${chapter.objective.en}`);
  nextStoryStone();
}

function nextStoryStone() {
  const chapter = CHAPTERS[state.storyIndex];
  if (state.storyLeft === 0) {
    finishChapter();
    return;
  }
  const stone = makeStone('red', 0, SHEET.hackY);
  stone.storyThrown = true;
  state.stones.push(stone);
  state.thrown = stone;
  state.turnTeam = 'red';
  state.cameraTargetY = 2.2;
  state.zoomTarget = 0.92;
  state.phase = 'aim';
  state.aimAngle = 0;
  state.charge = chargeForSpeed(weightForDistance(SHEET.teeY, currentEnv().frictionScale));
  updateAim();
  const lang = state.storyLang;
  say(`${chapter.year} · ${chapter.title[lang]} — ${state.storyLeft} ${lang === 'zh' ? '颗壶' : state.storyLeft > 1 ? 'STONES' : 'STONE'}`,
    chapter.hint[lang]);
}

function finishChapter() {
  const chapter = CHAPTERS[state.storyIndex];
  const result = chapter.judge(state.stones);
  // Preview-only runs (locked chapter entered via judge preview)
  // show stars and the fact but save nothing: no stars, no
  // unlocks, no Time Traveller. Unlocked chapters save as usual.
  const applied = applyStoryResult(state.storyStars, state.storyIndex, result.stars, state.storyPreview);
  result.previewOnly = applied.previewOnly;
  result.saved = applied.saved;
  state.storyResult = result;
  if (applied.saved) {
    state.storyStars = applied.stars;
    persist();
    if (storyProgress(state.storyStars).complete) unlock('time-traveller');
  }
  state.phase = 'storyResult';
  state.bannerT = 0;
  state.cameraTargetY = SHEET.teeY - 0.9;
  state.zoomTarget = 1;
  state.message = '';
  state.subMessage = '';
  status.textContent = `${chapter.year} ${chapter.title[state.storyLang]}: ${result.stars} stars. ${result.verdict[state.storyLang]}`;
  setCommentary(result.verdict.en);
  scoreChime(result.stars > 0);
  if (result.stars === 3 || (state.storyIndex === CHAPTERS.length - 1 && result.stars > 0)) {
    crowdCheer(true);
    confetti();
  }
}

function toggleStoryPreview() {
  state.storyPreview = !state.storyPreview;
  status.textContent = state.storyPreview
    ? 'Preview all eras on: every chapter is open; locked chapters save no progress.'
    : 'Preview off: chapters unlock one by one as you earn stars.';
}

function toggleStoryLang() {
  state.storyLang = state.storyLang === 'zh' ? 'en' : 'zh';
  persist();
  if (state.phase === 'storyCard') {
    const chapter = CHAPTERS[state.storyIndex];
    status.textContent = `${chapter.year} ${chapter.title[state.storyLang]}. ${chapter.objective[state.storyLang]}`;
  }
}

function nextStone() {
  if (state.stonesLeft.red === 0 && state.stonesLeft.blue === 0) {
    finishEnd();
    return;
  }
  const team = state.turnTeam;
  const stone = makeStone(team, 0, SHEET.hackY);
  state.stones.push(stone);
  state.thrown = stone;
  state.cameraTargetY = 2.2;
  state.zoomTarget = 0.92;
  if (isHumanTurn()) {
    state.phase = 'aim';
    state.aimAngle = 0;
    state.charge = chargeForSpeed(weightForDistance(SHEET.teeY, currentEnv().frictionScale));
    updateAim();
    say(`END ${state.end} — ${teamLabel(team)} TO THROW`, 'Mouse aims · Q/E turn · hold and release to throw');
  } else {
    state.phase = 'aiAim';
    state.aiTimer = 1.15;
    say(`END ${state.end} — RIVAL TO THROW`, `${DIFFICULTIES[state.difficulty].label} skip is reading the house…`);
  }
}

function chargeForSpeed(speed) {
  return (speed - MIN_SPEED) / (MAX_SPEED - MIN_SPEED);
}

function updateAim() {
  state.chargeSpeed = MIN_SPEED + state.charge * (MAX_SPEED - MIN_SPEED);
  state.preview = previewPath(state.aimAngle, state.chargeSpeed, state.turn, currentEnv());
}

function throwStone(angle, power, turn) {
  const stone = state.thrown;
  stone.vx = Math.sin(angle) * power;
  stone.vy = Math.cos(angle) * power;
  stone.turn = turn;
  stone.spin = turn * 0.55;
  stone.moving = true;
  stone.touched = false;
  stone.bumperHits = 0;
  state.beforeShot = snapshot(state.stones);
  state.stonesThrownInEnd++;
  state.throwClock = 0;
  state.split = { hog: null, tee: null };
  state.lastWeight = weightRating(power, weightForDistance(SHEET.teeY, currentEnv().frictionScale)).label;
  if (state.mode === 'challenge') state.challengeLeft--;
  else if (state.mode === 'puzzles') state.puzzleLeft--;
  else if (state.mode === 'story') state.storyLeft--;
  else state.stonesLeft[stone.team]--;
  state.lastSpeed = power;
  state.phase = 'slide';
  state.settleTimer = 0;
  state.sweep = 0;
  state.zoomTarget = 1.12; // lean in and follow the stone
  releaseWhoosh();
}

function finishStone() {
  const stone = state.thrown;
  setSweepSound(0);
  setSlideSound(0);
  state.zoomTarget = 1;
  // Hog-line rule first so analysis sees the stone as removed.
  const hogged = !stone.out && !stone.touched && stone.y < SHEET.hogY
    && state.mode !== 'challenge';
  if (hogged) stone.out = true;
  // Free Guard Zone / no-tick: first five stones of a match end.
  let violation = null;
  if (state.beforeShot && ['ai', 'crazy', 'duo'].includes(state.mode)) {
    violation = checkGuardViolation(state.beforeShot, state.stones, stone, state.stonesThrownInEnd);
    if (violation) applyGuardViolation(state.beforeShot, state.stones, stone, violation);
  }
  const facts = state.beforeShot ? analyseShot(state.beforeShot, state.stones, stone) : null;
  if (violation) {
    state.streak[stone.team] = 0;
    setCommentary(violation.type === 'fgz'
      ? `RULES! ${teamLabel(stone.team)} clear a free guard zone stone inside five — thrown stone removed, guard restored!`
      : `NO-TICK! ${teamLabel(stone.team)} tick the centre guard off line inside five — stone removed, guard restored!`);
    say(violation.type === 'fgz' ? 'FREE GUARD ZONE!' : 'NO-TICK RULE!',
      'First five stones: guards are protected — your stone comes off.');
  } else if (facts) {
    const splits = splitLine(state.split);
    setCommentary(`${commentaryLine(facts, teamLabel(stone.team))} [${state.lastWeight}${splits ? ` · ${splits}` : ''}]`);
    // Streaks: good/great builds the fire, poor puts it out.
    if (facts.grade === 'good' || facts.grade === 'great') {
      state.streak[stone.team]++;
      if (state.streak[stone.team] >= 3 && stone.team === 'red') unlock('on-fire');
    } else if (facts.grade === 'poor') {
      state.streak[stone.team] = 0;
    }
    if (stone.team === 'red' || state.mode === 'duo') {
      if (facts.oppRemoved >= 2) unlock('double');
      if (facts.inHouse && facts.dist <= 0.15) unlock('button-kisser');
      if (facts.bumperHits > 0 && facts.inHouse) unlock('bank-shot');
    }
  }
  if (state.mode === 'challenge') {
    const dist = distanceToButton(stone);
    const ring = stone.out ? null : CHALLENGE.rings.find((r) => dist <= r.maxDist);
    const points = ring ? ring.points : 0;
    state.challengeScore += points;
    state.challengeLast = ring
      ? `${ring.label} — +${points} (${dist.toFixed(2)} m from the button)`
      : stone.out ? 'Through the house — no points' : `Short of the rings — no points (${dist.toFixed(2)} m)`;
    if (points >= 50) {
      spawnParticles(stone.x, stone.y, 46, '#ffd166', 1.8, 1.4);
      scoreChime(true);
    }
    if (points === 100) unlock('century');
    state.cameraTargetY = SHEET.teeY - 1.2;
    state.phase = 'settling';
    setTimeout(nextChallengeStone, 950);
    return;
  }
  if (state.mode === 'puzzles') {
    if (hogged) say('HOGGED!', 'It never crossed the hog line — stone removed.');
    state.cameraTargetY = SHEET.teeY - 1.2;
    state.phase = 'settling';
    setTimeout(nextPuzzleStone, 850);
    return;
  }
  if (state.mode === 'story') {
    if (hogged) say('HOGGED!', state.storyLang === 'zh' ? '没过前掷线——壶被移走。' : 'It never crossed the hog line — stone removed.');
    state.cameraTargetY = SHEET.teeY - 1.2;
    state.phase = 'settling';
    setTimeout(nextStoryStone, 850);
    return;
  }
  if (hogged) {
    say('HOGGED!', 'It never crossed the hog line — stone removed.');
  }
  state.cameraTargetY = SHEET.teeY - 1.2;
  state.turnTeam = otherTeam(state.turnTeam);
  // Skip a team with no stones left (can happen after the hammer order).
  if (state.stonesLeft[state.turnTeam] === 0 && state.stonesLeft[otherTeam(state.turnTeam)] > 0) {
    state.turnTeam = otherTeam(state.turnTeam);
  }
  setTimeout(nextStone, 650);
  state.phase = 'settling';
}

function finishEnd() {
  const inPlay = state.stones.filter((s) => inHouse(s));
  inPlay.sort((a, b) => distanceToButton(a) - distanceToButton(b));
  let points = 0;
  let winner = null;
  if (inPlay.length > 0) {
    winner = inPlay[0].team;
    for (const stone of inPlay) {
      if (stone.team !== winner) break;
      points++;
    }
    state.scores[winner] += points;
  }
  state.endScores.push({
    red: winner === 'red' ? points : 0,
    blue: winner === 'blue' ? points : 0,
  });
  state.cameraTargetY = SHEET.teeY - 0.6;
  state.zoomTarget = 1;
  const lastEnd = state.end >= state.endsTotal;
  const hammerBefore = state.hammer;
  if (winner) {
    state.bannerTitle = state.mode === 'duo'
      ? `${teamLabel(winner)} TAKES ${points}!`
      : winner === 'red' ? `YOU TAKE ${points}!` : `RIVAL TAKES ${points}`;
    state.hammer = otherTeam(winner); // scoring team gives up the hammer
  } else {
    state.bannerTitle = 'BLANK END';
    // Hammer stays where it is on a blank.
  }
  const scoreLine = state.mode === 'duo'
    ? `Red ${state.scores.red} — ${state.scores.blue} Blue`
    : `You ${state.scores.red} — ${state.scores.blue} Rival`;
  state.bannerText = `${state.extraEnd && state.end > state.endsTotal - 1 ? 'Extra end' : `End ${state.end} of ${state.endsTotal}`} · ${scoreLine}`
    + (winner ? ` · Hammer to ${teamLabel(state.hammer).toLowerCase()}` : ' · Hammer stays');
  state.message = '';
  state.subMessage = '';
  state.bannerT = 0;
  status.textContent = `${state.bannerTitle} ${state.bannerText}`;
  if (winner && (winner === 'red' || state.mode === 'duo')) {
    if (points >= 3) unlock('big-end');
    const rivalInHouse = state.stones.some((s) => s.team !== winner && inHouse(s));
    if (!rivalInHouse) unlock('shutout');
  }
  setCommentary(`END ${state.end}: ${endOutcomeLine({ winner, points, hammerTeam: hammerBefore, label: teamLabel })} ${scoreLine}.`);
  const humanWonEnd = winner === 'red' || state.mode === 'duo';
  scoreChime(humanWonEnd);
  if (winner && humanWonEnd) {
    crowdCheer(points >= 3);
    if (points >= 2) confetti();
  }
  if (lastEnd && state.scores.red === state.scores.blue) {
    // Tied after the last end: extra end decides it, hammer to the
    // team that scored (or kept it on a blank), as in real curling.
    state.extraEnd = true;
    state.endsTotal++;
    state.phase = 'endBanner';
    state.bannerTitle = 'TIED — EXTRA END!';
    state.bannerText = `${scoreLine} · One more end decides it · Hammer to ${teamLabel(state.hammer).toLowerCase()}`;
    setCommentary(`All square at ${state.scores.red}-${state.scores.blue}. Extra end — winner takes the match!`);
  } else if (lastEnd) {
    state.phase = 'matchEnd';
    if (state.mode === 'duo') {
      state.bannerTitle = `${teamLabel(state.scores.red > state.scores.blue ? 'red' : 'blue')} WINS THE MATCH!`;
    } else {
      state.bannerTitle = state.scores.red > state.scores.blue ? 'YOU WIN THE MATCH!' : 'RIVAL WINS THE MATCH';
    }
    state.bannerText = `Final score · ${scoreLine} · ${state.endsTotal} ends`;
    if (state.scores.red !== state.scores.blue) {
      crowdCheer(true);
      confetti();
    }
  } else {
    state.phase = 'endBanner';
  }
}

function backToTitle() {
  const keepMode = state.mode;
  state.paused = false;
  state.tutorial = false;
  setupShot('cover'); // dressed Crazy Ice backdrop behind the menu
  state.mode = keepMode;
  state.frozen = false;
  state.phase = 'title';
  state.sweep = 0;
  say('', '');
}

// ---- update --------------------------------------------------------------
function update(dt) {
  state.time += dt;
  state.cameraY += (state.cameraTargetY - state.cameraY) * Math.min(1, dt * 3.2);
  state.zoom += (state.zoomTarget - state.zoom) * Math.min(1, dt * 2.4);
  state.shake = Math.max(0, state.shake - dt * 2.2);
  if (['endBanner', 'matchEnd', 'puzzleResult', 'storyResult'].includes(state.phase)) state.bannerT += dt;
  if (state.commentaryT > 0) state.commentaryT -= dt;
  if (state.toast) {
    state.toast.t -= dt;
    if (state.toast.t <= 0) state.toast = null;
  }

  // Particles drift, fall and fade.
  for (const p of state.particles) {
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy -= (p.confetti ? 0.55 : 1.7) * dt;
    if (p.confetti) p.vx += Math.sin(state.time * 6 + p.spin) * dt * 0.7;
  }
  state.particles = state.particles.filter((p) => p.life < p.maxLife);

  if (state.paused || state.tutorial) return;

  if (state.phase === 'charge') {
    state.charge += state.chargeDir * dt * 0.55;
    if (state.charge > 1) { state.charge = 1; state.chargeDir = -1; }
    if (state.charge < 0) { state.charge = 0; state.chargeDir = 1; }
    updateAim();
  }

  if (state.phase === 'aiAim') {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0) {
      const shot = chooseShot(
        state.stones.filter((s) => s !== state.thrown), 'blue', state.stonesLeft.blue, rng,
        DIFFICULTIES[state.difficulty], currentEnv(),
        { hammer: state.hammer, stonesThrown: state.stonesThrownInEnd,
          scoreDiff: state.scores.blue - state.scores.red, end: state.end, endsTotal: state.endsTotal },
      );
      say(`RIVAL CALLS: ${shot.call}`, '');
      throwStone(shot.angle, shot.power, shot.turn);
    }
  }

  if (state.phase === 'slide' || state.phase === 'settling') {
    const thrown = state.thrown;
    if (state.phase === 'slide') {
      // Sweeping: mouse/touch wiggle speed becomes brush power. The AI
      // sweeps its own stone at a strength set by difficulty.
      const wiggle = Math.abs(state.mouseX - state.lastMouseX);
      const aiThrowing = thrown.team === 'blue' && (state.mode === 'ai' || state.mode === 'crazy');
      const eraSweep = state.mode === 'story' ? sweepAllowed(CHAPTERS[state.storyIndex]) : 1;
      const target = aiThrowing
        ? DIFFICULTIES[state.difficulty].sweep
        : state.sweepHeld
          ? Math.min(1, wiggle / 26 + 0.25) * eraSweep
          : 0;
      state.sweep += (target - state.sweep) * Math.min(1, dt * 10);
      setSweepSound(thrown.moving ? state.sweep : 0);
      setSlideSound(thrown.moving ? Math.min(1, speedOf(thrown) / 2.4) : 0);
      if (thrown.moving && state.sweep > 0.45 && Math.random() < 0.75) {
        spawnParticles(thrown.x, thrown.y + 0.3, 2, 'rgba(255,255,255,0.9)', 0.55, 0.5);
      }
      // On fire: a hot streak leaves a flame trail down the sheet.
      if (thrown.moving && state.streak[thrown.team] >= 2) {
        const flame = ['#ff6b35', '#ffb703', '#ffd166'][Math.floor(Math.random() * 3)];
        spawnParticles(thrown.x, thrown.y - 0.15, 3, flame, 0.35, 1.5);
      }
      if (thrown.moving && thrown.y > 3) {
        state.cameraTargetY = Math.min(SHEET.teeY - 0.8, Math.max(2.2, thrown.y + 2.6));
      }
    }
    const steps = 3;
    const env = currentEnv();
    for (let i = 0; i < steps; i++) {
      stepStones(state.stones, thrown, state.sweep, dt / steps, (strength, a, b) => {
        stoneClick(strength);
        if (b.isBumper) {
          // Springy post: orange sparks and a boing of a shake.
          spawnParticles(b.x, b.y, Math.round(8 + strength * 18), '#ffb703', 1.2, 1.1);
          state.shake = Math.min(1, 0.3 + strength * 0.7);
          say('BOING!', 'Off the bumper — bank shot!');
          return;
        }
        // Ice chips fly where granite meets granite; hard hits shake.
        spawnParticles((a.x + b.x) / 2, (a.y + b.y) / 2, Math.round(6 + strength * 22),
          'rgba(230,245,255,0.95)', 0.8 + strength * 1.5, 0.8);
        if (strength > 0.45) state.shake = Math.min(1, strength);
        if (strength > 0.7) say('CRACK!', 'Granite on granite — that one moved.');
      }, env);
    }
    if (state.phase === 'slide') {
      state.throwClock += dt;
      if (state.split && state.split.hog == null && thrown.y >= SHEET.hogY) state.split.hog = state.throwClock;
      if (state.split && state.split.hog != null && state.split.tee == null && thrown.y >= SHEET.teeY) {
        state.split.tee = state.throwClock - state.split.hog;
      }
    }
    if (state.phase === 'slide' && state.stones.every((s) => s.out || !s.moving)) {
      state.settleTimer += dt;
      if (state.settleTimer > 0.45) finishStone();
    }
  }
  state.lastMouseX = state.mouseX;
}

let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (!state.frozen) update(dt);
  drawScene(ctx, state);
  requestAnimationFrame(frame);
}

// ---- input (mouse + touch unified through pointer events) ----------------
function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (VIEW.width / rect.width),
    y: (event.clientY - rect.top) * (VIEW.height / rect.height),
  };
}

function hit(button, pos) {
  return pos.x >= button.x && pos.x <= button.x + button.w
    && pos.y >= button.y && pos.y <= button.y + button.h;
}

function handleMenuClick(pos) {
  for (const button of menuButtons(state)) {
    if (!hit(button, pos)) continue;
    uiClick();
    if (button.action === 'mode') state.mode = button.value;
    if (button.action === 'difficulty') state.difficulty = button.value;
    if (button.action === 'ends') state.endsTotal = button.value;
    if (button.action === 'tutorial') { state.tutorial = true; state.tutorialStep = 0; }
    if (button.action === 'play') { persist(); startMatch(); }
    persist();
    return true;
  }
  return false;
}

canvas.addEventListener('pointermove', (event) => {
  const pos = canvasPos(event);
  state.mouseX = pos.x;
  state.mouseY = pos.y;
  if ((state.phase === 'aim' || state.phase === 'charge') && !state.paused && !state.tutorial) {
    // Aim line leans with the pointer across the sheet.
    state.aimAngle = ((pos.x - VIEW.centreX) / VIEW.width) * 0.055;
    updateAim();
  }
});

canvas.addEventListener('pointerdown', (event) => {
  ensureAudio();
  const pos = canvasPos(event);
  state.mouseX = pos.x;
  state.lastMouseX = pos.x;
  if (state.tutorial) {
    state.tutorialStep++;
    if (state.tutorialStep >= 4) {
      state.tutorial = false;
      state.seenTutorial = true;
      persist();
    }
    uiClick();
    return;
  }
  if (state.paused) return;
  if (state.phase === 'title') { handleMenuClick(pos); return; }
  if (['storySelect', 'storyCard', 'storyResult'].includes(state.phase)) {
    for (const button of storyButtons(state)) {
      if (!hit(button, pos)) continue;
      uiClick();
      if (button.action === 'lang') toggleStoryLang();
      if (button.action === 'preview') toggleStoryPreview();
      if (button.action === 'chapter') startChapter(button.value);
      if (button.action === 'begin') beginChapterPlay();
      if (button.action === 'retryChapter') startChapter(state.storyIndex);
      if (button.action === 'nextChapter') startChapter(Math.min(CHAPTERS.length - 1, state.storyIndex + 1));
      if (button.action === 'timeline') { state.phase = 'storySelect'; say('', ''); }
      if (button.action === 'menu') backToTitle();
      return;
    }
    return;
  }
  if (state.phase === 'puzzleSelect' || state.phase === 'puzzleResult') {
    for (const button of puzzleButtons(state)) {
      if (!hit(button, pos)) continue;
      uiClick();
      if (button.action === 'puzzle') startPuzzle(button.value);
      if (button.action === 'retry') startPuzzle(state.puzzleIndex);
      if (button.action === 'nextPuzzle') startPuzzle((state.puzzleIndex + 1) % PUZZLES.length);
      if (button.action === 'puzzleList') {
        state.phase = 'puzzleSelect';
        say('SHOT PUZZLES', 'Pick an endgame — 3 stars if you nail it');
      }
      if (button.action === 'menu') backToTitle();
      return;
    }
    return;
  }
  if (state.phase === 'endBanner' || state.phase === 'matchEnd') {
    if (hit(bannerButton(state), pos)) {
      uiClick();
      if (state.phase === 'endBanner') { state.end++; startEnd(); }
      else backToTitle();
    }
    return;
  }
  if (state.phase === 'aim') {
    state.phase = 'charge';
    state.chargeDir = 1;
    say('SET THE WEIGHT…', 'Release to throw — watch the meter');
  }
  if (state.phase === 'slide') state.sweepHeld = true;
});

window.addEventListener('pointerup', () => {
  state.sweepHeld = false;
  if (state.phase === 'charge' && !state.paused && !state.tutorial) {
    const noSweep = state.mode === 'story' && sweepAllowed(CHAPTERS[state.storyIndex]) === 0;
    say(state.turn === 1 ? 'IN-TURN AWAY' : 'OUT-TURN AWAY',
      noSweep ? (state.storyLang === 'zh' ? '这个年代没有扫冰——看它自己滑。' : 'No broom in this era — watch it run.')
        : 'Wiggle to sweep — farther and straighter!');
    throwStone(state.aimAngle, state.chargeSpeed, state.turn);
  }
});

// Touch turn buttons: tap left/right third of the top strip during aim.
canvas.addEventListener('touchstart', (event) => {
  if (state.phase !== 'aim' && state.phase !== 'charge') return;
  const pos = canvasPos(event.touches[0]);
  if (pos.y < 130) {
    state.turn = pos.x < VIEW.centreX ? -1 : 1;
    updateAim();
  }
}, { passive: true });

window.addEventListener('keydown', (event) => {
  ensureAudio();
  const key = event.key.toLowerCase();
  if (key === 'q') { state.turn = -1; updateAim(); }
  if (key === 'e') { state.turn = 1; updateAim(); }
  if (key === 'arrowleft') { state.aimAngle -= 0.0016; updateAim(); }
  if (key === 'arrowright') { state.aimAngle += 0.0016; updateAim(); }
  if (key === ' ' && state.phase === 'slide') state.sweepHeld = true;
  if ((key === 'p' || key === 'escape') && state.phase !== 'title') {
    state.paused = !state.paused;
    if (state.paused) { setSweepSound(0); setSlideSound(0); }
  }
  if (key === 'h') { state.tutorial = true; state.tutorialStep = 0; }
  if (key === 'm' && state.phase !== 'title') backToTitle();
  if (key === 'r' && state.phase !== 'title') {
    if (state.mode === 'story' && ['aim', 'charge', 'storyCard', 'storyResult'].includes(state.phase)) startChapter(state.storyIndex);
    else startMatch();
  }
  if (key === 'l' && state.mode === 'story') toggleStoryLang();
  if (key === 'v' && state.phase === 'storySelect') toggleStoryPreview();
  if (key === 'enter' && state.phase === 'storyCard') beginChapterPlay();
  if (key === 'enter' && state.phase === 'storyResult') {
    const canNext = state.storyResult && (state.storyResult.stars > 0 || state.storyPreview)
      && state.storyIndex < CHAPTERS.length - 1;
    if (canNext) startChapter(state.storyIndex + 1);
    else startChapter(state.storyIndex);
  }
  if (key === 'enter' && state.phase === 'title') { persist(); startMatch(); }
  if (state.phase === 'title' && ['1', '2', '3', '4', '5', '6'].includes(key)) {
    state.mode = Object.keys(MODES)[Number(key) - 1];
    persist();
  }
  if (state.phase === 'puzzleSelect' && /^[1-8]$/.test(key)) startPuzzle(Number(key) - 1);
  if (state.phase === 'storySelect' && /^[0-9]$/.test(key)) {
    startChapter(key === '0' ? 9 : Number(key) - 1);
  }
});
window.addEventListener('keyup', (event) => {
  if (event.key === ' ') state.sweepHeld = false;
});

// ---- screenshot scenes ---------------------------------------------------
// Real game states, posed: stones in the house, a brush trail, the
// scoreboard with end and hammer — what the screenshots must show.
function poseStone(team, x, y, trail = false) {
  const stone = makeStone(team, x, y);
  stone.angle = x * 2 + y;
  if (trail) {
    for (let i = 0; i <= 26; i++) {
      const t = i / 26;
      stone.trail.push({ x: x * t + Math.sin(t * 5) * 0.08, y: 6 + (y - 6) * t, sweep: 0.45 + 0.5 * Math.sin(t * 9) ** 2 });
    }
  }
  state.stones.push(stone);
  return stone;
}

function setupShot(name) {
  state.frozen = true;
  state.stones = [];
  state.paused = false;
  state.tutorial = false;
  state.end = 2;
  state.endsTotal = 5;
  state.scores = { red: 3, blue: 2 };
  state.endScores = [{ red: 2, blue: 0 }, { red: 1, blue: 2 }];
  state.hammer = 'red';
  state.turnTeam = 'red';
  state.stonesLeft = { red: 2, blue: 1 };
  state.cameraY = SHEET.teeY - 1.1;
  state.cameraTargetY = state.cameraY;
  state.zoom = 1;
  state.zoomTarget = 1;
  state.particles = [];
  state.mode = 'ai';
  state.ice = ICE_CONDITIONS[0];
  state.commentary = '';
  state.commentaryT = 0;
  state.toast = null;
  state.streak = { red: 0, blue: 0 };
  if (name === 'sweep') {
    // Crazy Ice mid-slide: bumpers, frost, speed strip, on-fire trail,
    // commentary ticker — the v3 feature stack in one frame.
    state.mode = 'crazy';
    state.end = 1;
    state.ice = ICE_CONDITIONS[3]; // BIG CURL
    poseStone('blue', 0.42, SHEET.teeY + 0.28);
    poseStone('red', -0.55, SHEET.teeY - 0.62);
    const thrown = poseStone('red', 0.35, SHEET.teeY - 4.6, true);
    thrown.moving = true;
    thrown.vy = 1.1;
    state.thrown = thrown;
    state.phase = 'slide';
    state.sweep = 0.95;
    state.streak.red = 3;
    state.cameraY = SHEET.teeY - 3.6;
    state.cameraTargetY = state.cameraY;
    state.lastSpeed = weightForDistance(SHEET.teeY);
    for (let i = 0; i < 46; i++) {
      const flame = i < 26;
      state.particles.push({
        x: thrown.x + (Math.random() - 0.5) * 0.7,
        y: thrown.y + (flame ? -0.15 - Math.random() * 0.9 : 0.2 + Math.random() * 0.5),
        vx: 0, vy: 0, life: 0.2, maxLife: 1, size: 2 + Math.random() * 3.4,
        colour: flame ? ['#ff6b35', '#ffb703', '#ffd166'][i % 3] : 'rgba(255,255,255,0.9)',
      });
    }
    say('HARD! HARD! HARD!', 'Sweeping carries it farther — and straighter');
    setCommentary('YOU: Off the bumper and in! A bank shot the skip drew up on a napkin!');
    state.commentaryT = 99;
  } else if (name === 'cover') {
    // Title menu over a dressed Crazy Ice sheet: story mode featured
    // up front, bumpers and frost behind.
    state.mode = 'story';
    state.end = 1;
    poseStone('blue', 0.42, SHEET.teeY + 0.28);
    poseStone('red', -0.55, SHEET.teeY - 0.62);
    poseStone('blue', -1.15, SHEET.teeY + 0.85);
    poseStone('red', 0.95, SHEET.teeY - 1.25);
    const thrown = poseStone('red', -0.18, SHEET.teeY - 2.15, true);
    thrown.moving = true;
    thrown.vy = 0.7;
    state.thrown = thrown;
    state.phase = 'title';
    state.sweep = 0;
    state.cameraY = SHEET.teeY - 2.6; // bumpers + frost peek around the menu
    state.cameraTargetY = state.cameraY;
    state.lastSpeed = weightForDistance(SHEET.teeY);
    say('', '');
  } else if (name === 'story') {
    // Timeline select mid-journey: early chapters starred, later
    // locked, judge-preview toggle visible at the bottom.
    state.mode = 'story';
    state.storyPreview = false;
    state.storyStars = { 'dunblane-1511': 3, 'paisley-1540': 2, 'clubs-1838': 3, 'atlantic-1807': 2 };
    state.phase = 'storySelect';
    state.cameraY = SHEET.teeY - 2.2;
    state.cameraTargetY = state.cameraY;
    poseStone('blue', 0.42, SHEET.teeY + 0.28);
    poseStone('red', -0.55, SHEET.teeY - 0.62);
    say('', '');
  } else if (name === 'storycard') {
    // Chapter 8 story card (China breakthrough), English.
    state.mode = 'story';
    state.storyIndex = 7;
    state.storyLang = 'en';
    state.storyStars = Object.fromEntries(CHAPTERS.slice(0, 7).map((c) => [c.id, 2]));
    state.phase = 'storyCard';
    poseStone('blue', -0.38, SHEET.teeY + 0.1);
    poseStone('blue', 0.42, SHEET.teeY + 0.5);
    state.cameraY = SHEET.teeY - 1.4;
    state.cameraTargetY = state.cameraY;
    say('', '');
  } else if (name === 'storyplay') {
    // Chapter 1 gameplay: sepia pond, no sweeping, draw to the mark.
    state.mode = 'story';
    state.storyIndex = 0;
    state.storyLeft = 1;
    state.phase = 'aim';
    const stone = poseStone('red', 0, SHEET.hackY);
    stone.storyThrown = true;
    state.thrown = stone;
    state.cameraY = SHEET.teeY - 3.0;
    state.cameraTargetY = state.cameraY;
    state.zoom = 0.92;
    state.zoomTarget = 0.92;
    state.turn = 1;
    state.aimAngle = -0.012;
    state.charge = chargeForSpeed(weightForDistance(SHEET.teeY, currentEnv().frictionScale));
    updateAim();
    say('1511 · The Stone in the Pond — 1 STONE', CHAPTERS[0].hint.en);
    setCommentary('1511 · Dunblane, Scotland — The Stone in the Pond');
    state.commentaryT = 99;
  } else if (name === 'storyfinal') {
    // Final chapter result: timeline recap + Spirit of Curling.
    state.mode = 'story';
    state.storyIndex = 9;
    state.storyStars = Object.fromEntries(CHAPTERS.map((c) => [c.id, 3]));
    state.storyResult = CHAPTERS[9].judge([
      Object.assign(makeStone('blue', 0.2, SHEET.teeY + 0.2), { tag: 'shot', out: true }),
      Object.assign(makeStone('red', -0.3, SHEET.teeY - 0.1), { storyThrown: true }),
      Object.assign(makeStone('red', 0.1, SHEET.teeY + 0.05), { storyThrown: true }),
    ]);
    state.phase = 'storyResult';
    state.bannerT = 1.2;
    poseStone('red', -0.3, SHEET.teeY - 0.1);
    poseStone('red', 0.1, SHEET.teeY + 0.05);
    state.cameraY = SHEET.teeY - 0.9;
    state.cameraTargetY = state.cameraY;
    say('', '');
  } else if (name === 'aim') {
    // A Shot Puzzle at the hack: goal card, guard, curl preview.
    state.mode = 'puzzles';
    state.puzzleIndex = 1; // AROUND THE GUARD
    state.puzzleLeft = 1;
    state.puzzleStars = { 'clean-takeout': 3, 'around-guard': 2 };
    const guard = poseStone('blue', 0, SHEET.teeY - 2.7);
    guard.tag = 'guard';
    poseStone('blue', 0.2, SHEET.teeY + 0.25);
    const stone = poseStone('red', 0, SHEET.hackY);
    state.thrown = stone;
    state.phase = 'aim';
    state.cameraY = SHEET.teeY - 3.0;
    state.cameraTargetY = state.cameraY;
    state.zoom = 0.92;
    state.zoomTarget = 0.92;
    state.turn = 1;
    state.aimAngle = -0.014;
    state.charge = chargeForSpeed(weightForDistance(SHEET.teeY, currentEnv().frictionScale));
    updateAim();
    say('AROUND THE GUARD — 1 STONE LEFT', PUZZLES[1].hint);
    setCommentary(`PUZZLE 2: AROUND THE GUARD — ${PUZZLES[1].goal}`);
    state.commentaryT = 99;
  } else if (name === 'end') {
    poseStone('red', 0.18, SHEET.teeY + 0.12);
    poseStone('red', -0.62, SHEET.teeY - 0.55);
    poseStone('blue', 0.85, SHEET.teeY + 0.7);
    poseStone('blue', -1.3, SHEET.teeY - 0.4);
    state.phase = 'endBanner';
    state.bannerT = 1.2;
    state.bannerTitle = 'YOU TAKE 2!';
    state.bannerText = 'End 2 of 5 · You 5 — 2 Rival · Deuce with hammer';
    setCommentary('END 2: Deuce with the hammer — YOU cash in for 2. [DRAW WEIGHT · split 3.42s to the hog]');
    state.commentaryT = 99;
    state.scores = { red: 5, blue: 2 };
    state.stonesLeft = { red: 0, blue: 0 };
    state.message = '';
    state.subMessage = '';
    for (let i = 0; i < 90; i++) {
      const colours = ['#ffd166', '#d7263d', '#1d6fd1', '#7fc8a9', '#ffffff'];
      state.particles.push({
        x: (Math.random() - 0.5) * 4.2, y: SHEET.teeY + Math.random() * 2.2,
        vx: 0, vy: 0, life: 0.3, maxLife: 2, size: 2.5 + Math.random() * 3.5,
        colour: colours[i % colours.length], confetti: true, spin: i,
      });
    }
  }
}

const shot = params.get('shot');
if (shot) setupShot(shot);
else if (judgePreview) {
  // Judge link (?story=all or #judge): straight to the timeline
  // with preview on, all ten eras open.
  setupShot('story');
  state.storyStars = saved.storyStars || {}; // real progress, not the posed screenshot stars
  state.storyPreview = true;
  state.frozen = false;
  state.phase = 'storySelect';
  say('', '');
  status.textContent = 'Preview all eras: every story chapter is open. Locked chapters save no progress.';
} else {
  // Title backdrop: a dressed Crazy Ice sheet behind the menu.
  const keepMode = state.mode;
  setupShot('cover');
  state.mode = keepMode;
  state.frozen = false;
  state.phase = 'title';
  state.sweep = 0;
  say('', '');
}
requestAnimationFrame(frame);
