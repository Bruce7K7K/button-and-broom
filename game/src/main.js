// Button & Broom — match flow and input.
// Phases: title -> aim -> charge -> slide -> (next stone | endBanner) -> matchEnd.
// Screenshot scenes (?shot=cover|aim|sweep|end) pose real game states so
// the entry's screenshots show the game itself, mid-play.
import { SHEET, MATCH, otherTeam } from './config.js';
import { makeStone, stepStones, previewPath, weightForDistance, distanceToButton, inHouse, speedOf } from './physics.js';
import { chooseShot, makeRng } from './ai.js';
import { drawScene, VIEW } from './render.js';
import { ensureAudio, stoneClick, releaseWhoosh, setSweepSound, scoreChime } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(location.search);
const rng = makeRng(Number(params.get('seed')) || 20261228);

const state = {
  phase: 'title',
  time: 0,
  stones: [],
  thrown: null,
  cameraY: 13.6,
  cameraTargetY: 13.6,
  end: 1,
  scores: { red: 0, blue: 0 },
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
  mouseX: VIEW.centreX,
  mouseY: 300,
  lastMouseX: VIEW.centreX,
  message: '',
  subMessage: '',
  bannerTitle: '',
  bannerText: '',
  aiTimer: 0,
  settleTimer: 0,
};

const MIN_SPEED = weightForDistance(8.5);
const MAX_SPEED = weightForDistance(23.5);

function say(message, sub = '') {
  state.message = message;
  state.subMessage = sub;
  status.textContent = sub ? `${message} ${sub}` : message;
}

function startMatch() {
  state.scores = { red: 0, blue: 0 };
  state.end = 1;
  state.hammer = 'red';
  startEnd();
}

function startEnd() {
  state.stones = [];
  state.thrown = null;
  state.stonesLeft = { red: MATCH.stonesPerTeam, blue: MATCH.stonesPerTeam };
  state.turnTeam = otherTeam(state.hammer); // hammer throws last
  say(`END ${state.end}`, state.hammer === 'red' ? 'You hold the hammer — last stone is yours.' : 'Rival holds the hammer this end.');
  nextStone();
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
  if (team === 'red') {
    state.phase = 'aim';
    state.aimAngle = 0;
    state.charge = chargeForSpeed(weightForDistance(SHEET.teeY));
    updateAim();
    say(`END ${state.end} — YOUR STONE`, 'Mouse aims · Q/E turn · hold and release to throw');
  } else {
    state.phase = 'aiAim';
    state.aiTimer = 1.15;
    say(`END ${state.end} — RIVAL TO THROW`, '');
  }
}

function chargeForSpeed(speed) {
  return (speed - MIN_SPEED) / (MAX_SPEED - MIN_SPEED);
}

function updateAim() {
  state.chargeSpeed = MIN_SPEED + state.charge * (MAX_SPEED - MIN_SPEED);
  state.preview = previewPath(state.aimAngle, state.chargeSpeed, state.turn);
}

function throwStone(angle, power, turn) {
  const stone = state.thrown;
  stone.vx = Math.sin(angle) * power;
  stone.vy = Math.cos(angle) * power;
  stone.turn = turn;
  stone.spin = turn * 0.55;
  stone.moving = true;
  stone.touched = false;
  state.stonesLeft[stone.team]--;
  state.lastSpeed = power;
  state.phase = 'slide';
  state.settleTimer = 0;
  state.sweep = 0;
  releaseWhoosh();
}

function finishStone() {
  const stone = state.thrown;
  // Hog-line rule: a stone that never crossed and touched nothing is out.
  if (!stone.out && !stone.touched && stone.y < SHEET.hogY) {
    stone.out = true;
    say('HOGGED!', 'It never crossed the hog line — stone removed.');
  }
  setSweepSound(0);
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
  state.cameraTargetY = SHEET.teeY - 0.6;
  const lastEnd = state.end >= MATCH.ends;
  if (winner) {
    state.bannerTitle = winner === 'red' ? `YOU TAKE ${points}!` : `RIVAL TAKES ${points}`;
    state.hammer = otherTeam(winner); // scoring team gives up the hammer
  } else {
    state.bannerTitle = 'BLANK END';
    // Hammer stays where it is on a blank.
  }
  state.bannerText = `End ${state.end} of ${MATCH.ends} · You ${state.scores.red} — ${state.scores.blue} Rival`
    + (winner ? ` · Hammer to ${state.hammer === 'red' ? 'you' : 'the rival'}` : ' · Hammer stays');
  state.message = '';
  state.subMessage = '';
  status.textContent = `${state.bannerTitle} ${state.bannerText}`;
  scoreChime(winner === 'red');
  if (lastEnd) {
    state.phase = 'matchEnd';
    if (state.scores.red === state.scores.blue) {
      state.bannerTitle = 'PEELED — A DRAW';
    } else {
      state.bannerTitle = state.scores.red > state.scores.blue ? 'YOU WIN THE MATCH!' : 'RIVAL WINS THE MATCH';
    }
    state.bannerText = `Final score · You ${state.scores.red} — ${state.scores.blue} Rival`;
  } else {
    state.phase = 'endBanner';
  }
}

function update(dt) {
  state.time += dt;
  state.cameraY += (state.cameraTargetY - state.cameraY) * Math.min(1, dt * 3.2);

  if (state.phase === 'charge') {
    state.charge += state.chargeDir * dt * 0.55;
    if (state.charge > 1) { state.charge = 1; state.chargeDir = -1; }
    if (state.charge < 0) { state.charge = 0; state.chargeDir = 1; }
    updateAim();
  }

  if (state.phase === 'aiAim') {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0) {
      const shot = chooseShot(state.stones.filter((s) => s !== state.thrown), 'blue', state.stonesLeft.blue, rng);
      say(`RIVAL CALLS: ${shot.call}`, '');
      throwStone(shot.angle, shot.power, shot.turn);
    }
  }

  if (state.phase === 'slide' || state.phase === 'settling') {
    const thrown = state.thrown;
    if (state.phase === 'slide') {
      // Player sweeping: mouse wiggle speed becomes brush power.
      const wiggle = Math.abs(state.mouseX - state.lastMouseX);
      const target = thrown.team === 'red' && state.sweepHeld
        ? Math.min(1, wiggle / 26 + 0.25)
        : thrown.team === 'blue' ? 0.55 : 0;
      state.sweep += (target - state.sweep) * Math.min(1, dt * 10);
      setSweepSound(thrown.moving ? state.sweep : 0);
      if (thrown.moving && thrown.y > 3) {
        state.cameraTargetY = Math.min(SHEET.teeY - 0.8, Math.max(2.2, thrown.y + 2.6));
      }
    }
    const steps = 3;
    for (let i = 0; i < steps; i++) {
      stepStones(state.stones, thrown, state.sweep, dt / steps, (strength) => stoneClick(strength));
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

// ---- input -------------------------------------------------------------
function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (VIEW.width / rect.width),
    y: (event.clientY - rect.top) * (VIEW.height / rect.height),
  };
}

canvas.addEventListener('mousemove', (event) => {
  const pos = canvasPos(event);
  state.mouseX = pos.x;
  state.mouseY = pos.y;
  if (state.phase === 'aim' || state.phase === 'charge') {
    // Aim line leans with the mouse across the sheet.
    state.aimAngle = ((pos.x - VIEW.centreX) / VIEW.width) * 0.055;
    updateAim();
  }
});

canvas.addEventListener('mousedown', (event) => {
  ensureAudio();
  const pos = canvasPos(event);
  state.mouseX = pos.x;
  state.lastMouseX = pos.x;
  if (state.phase === 'title') { startMatch(); return; }
  if (state.phase === 'endBanner') { state.end++; startEnd(); return; }
  if (state.phase === 'matchEnd') { startMatch(); return; }
  if (state.phase === 'aim') {
    state.phase = 'charge';
    state.chargeDir = 1;
    say('SET THE WEIGHT…', 'Release to throw — watch the meter');
  }
  if (state.phase === 'slide') state.sweepHeld = true;
});

window.addEventListener('mouseup', () => {
  state.sweepHeld = false;
  if (state.phase === 'charge') {
    say(state.turn === 1 ? 'IN-TURN AWAY' : 'OUT-TURN AWAY', 'Wiggle the mouse to sweep!');
    throwStone(state.aimAngle, state.chargeSpeed, state.turn);
  }
});

window.addEventListener('keydown', (event) => {
  ensureAudio();
  const key = event.key.toLowerCase();
  if (key === 'q') { state.turn = -1; updateAim(); }
  if (key === 'e') { state.turn = 1; updateAim(); }
  if (key === 'arrowleft') { state.aimAngle -= 0.0016; updateAim(); }
  if (key === 'arrowright') { state.aimAngle += 0.0016; updateAim(); }
  if (key === ' ' && state.phase === 'slide') state.sweepHeld = true;
  if (key === 'r' && state.phase === 'matchEnd') startMatch();
  if (key === 'enter' && state.phase === 'title') startMatch();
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
  state.end = 2;
  state.scores = { red: 3, blue: 2 };
  state.hammer = 'red';
  state.turnTeam = 'red';
  state.stonesLeft = { red: 2, blue: 1 };
  state.cameraY = SHEET.teeY - 1.1;
  state.cameraTargetY = state.cameraY;
  if (name === 'sweep') {
    poseStone('blue', 0.42, SHEET.teeY + 0.28);
    poseStone('red', -0.55, SHEET.teeY - 0.62);
    poseStone('blue', 0.12, SHEET.teeY - 3.05);
    const thrown = poseStone('red', 0.35, SHEET.teeY - 5.4, true);
    thrown.moving = true;
    thrown.vy = 1.1;
    state.thrown = thrown;
    state.phase = 'slide';
    state.sweep = 0.95;
    state.cameraY = SHEET.teeY - 4.4;
    state.cameraTargetY = state.cameraY;
    state.lastSpeed = weightForDistance(SHEET.teeY);
    say('HARD! HARD! HARD!', 'Sweeping carries it farther — and straighter');
  } else if (name === 'cover') {
    poseStone('blue', 0.42, SHEET.teeY + 0.28);
    poseStone('red', -0.55, SHEET.teeY - 0.62);
    poseStone('blue', -1.15, SHEET.teeY + 0.85);
    poseStone('red', 0.95, SHEET.teeY - 1.25);
    poseStone('blue', 0.12, SHEET.teeY - 3.05); // guard
    const thrown = poseStone('red', -0.18, SHEET.teeY - 2.15, true);
    thrown.moving = true;
    thrown.vy = 0.7;
    state.thrown = thrown;
    state.phase = 'slide';
    state.sweep = 0.9;
    state.lastSpeed = weightForDistance(SHEET.teeY);
    say('END 2 — SWEEP! SWEEP!', 'Red draws for shot rock · hammer with you');
  } else if (name === 'aim') {
    poseStone('blue', 0.3, SHEET.teeY + 0.2);
    poseStone('red', -0.8, SHEET.teeY - 0.9);
    const stone = poseStone('red', 0, SHEET.hackY);
    state.thrown = stone;
    state.phase = 'aim';
    state.cameraY = 2.0;
    state.cameraTargetY = 2.0;
    state.turn = 1;
    state.aimAngle = -0.012;
    state.charge = chargeForSpeed(weightForDistance(SHEET.teeY));
    updateAim();
    say('END 2 — YOUR STONE', 'Mouse aims · Q/E turn · hold and release to throw');
  } else if (name === 'end') {
    poseStone('red', 0.18, SHEET.teeY + 0.12);
    poseStone('red', -0.62, SHEET.teeY - 0.55);
    poseStone('blue', 0.85, SHEET.teeY + 0.7);
    poseStone('blue', -1.3, SHEET.teeY - 0.4);
    state.phase = 'endBanner';
    state.bannerTitle = 'YOU TAKE 2!';
    state.bannerText = 'End 2 of 3 · You 5 — 2 Rival · Hammer to the rival';
    state.scores = { red: 5, blue: 2 };
    state.stonesLeft = { red: 0, blue: 0 };
    state.message = '';
    state.subMessage = '';
  }
}

const shot = params.get('shot');
if (shot) setupShot(shot);
else {
  // Title backdrop: a dressed house behind the menu.
  setupShot('cover');
  state.frozen = false;
  state.phase = 'title';
  state.sweep = 0;
  say('', '');
}
requestAnimationFrame(frame);
