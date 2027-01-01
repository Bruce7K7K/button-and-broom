// Button & Broom — sheet geometry and tuning, in metres.
// The sheet is drawn from above, hack at the bottom, house at the top.
export const SHEET = {
  halfWidth: 2.375, // a real sheet is 4.75 m wide
  hackY: 0,
  hogY: 10.97, // far hog line: a stone must cross it to stay in play
  teeY: 17.37, // centre of the house (the button)
  backY: 19.2, // back line: past it a stone is out
  houseRadius: 1.83, // the 12-foot ring
  stoneRadius: 0.145,
};

export const MATCH = {
  ends: 3, // default; the menu offers 3 / 5 / 8
  stonesPerTeam: 4, // a short match: 24 stones, about 3 minutes
  endOptions: [3, 5, 8],
};

// Three game modes, picked on the title menu.
export const MODES = {
  ai: { id: 'ai', label: 'VS RIVAL AI', blurb: 'A duel against the rival skip' },
  duo: { id: 'duo', label: '2 PLAYERS', blurb: 'Same keyboard, red vs blue' },
  challenge: { id: 'challenge', label: 'BUTTON CHALLENGE', blurb: '10 stones, closest wins points' },
};

// AI difficulty: error scale multiplies the skip's line/weight wander,
// aggression scales how eagerly it calls take-outs and guards.
export const DIFFICULTIES = {
  rookie: { id: 'rookie', label: 'ROOKIE', errorScale: 2.7, aggression: 0.45, sweep: 0.35 },
  club: { id: 'club', label: 'CLUB', errorScale: 1.0, aggression: 0.82, sweep: 0.55 },
  champion: { id: 'champion', label: 'CHAMPION', errorScale: 0.42, aggression: 0.97, sweep: 0.85 },
};

// Button Challenge scoring rings, by distance from the button (metres).
export const CHALLENGE = {
  stones: 10,
  rings: [
    { maxDist: 0.3, points: 100, label: 'ON THE BUTTON' },
    { maxDist: 0.61, points: 50, label: 'FOUR-FOOT' },
    { maxDist: 1.22, points: 25, label: 'EIGHT-FOOT' },
    { maxDist: SHEET.houseRadius, points: 10, label: 'IN THE HOUSE' },
  ],
};

export const PHYSICS = {
  friction: 0.115, // m/s^2 of ice drag on a fresh stone
  curlAccel: 0.0095, // sideways acceleration from the turn, grows as the stone slows
  restitution: 0.94, // stone-on-stone bounce
  stopSpeed: 0.035,
  sweepFrictionCut: 0.28, // hard sweeping can cut drag by this share
  sweepCurlCut: 0.45, // and straightens the line by this share
};

export const TEAMS = {
  red: { id: 'red', name: 'YOU', handle: '#d7263d', dark: '#8f1626', light: '#ff8fa0' },
  blue: { id: 'blue', name: 'RIVAL', handle: '#1d6fd1', dark: '#124a8a', light: '#8fc3ff' },
};

export const otherTeam = (team) => (team === 'red' ? 'blue' : 'red');
