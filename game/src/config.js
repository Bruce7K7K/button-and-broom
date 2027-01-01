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

// Six game modes, picked on the title menu. Story mode leads:
// five centuries of curling history, played chapter by chapter.
export const MODES = {
  story: { id: 'story', label: '500 YEARS ON ICE', blurb: 'Story mode · 10 chapters · EN/中文' },
  ai: { id: 'ai', label: 'VS RIVAL AI', blurb: 'A duel against the rival skip' },
  crazy: { id: 'crazy', label: 'CRAZY ICE', blurb: 'Bumpers, speed strip, frost!' },
  puzzles: { id: 'puzzles', label: 'SHOT PUZZLES', blurb: '8 endgames, earn 3 stars' },
  duo: { id: 'duo', label: '2 PLAYERS', blurb: 'Same keyboard, red vs blue' },
  challenge: { id: 'challenge', label: 'BUTTON CHALLENGE', blurb: '10 stones, closest wins' },
};

// Ice conditions, drawn fresh every end of a match and announced at the
// start: frictionScale multiplies ice drag, curlScale the turn's bend.
export const ICE_CONDITIONS = [
  { id: 'classic', label: 'CLASSIC ICE', blurb: 'True and honest', frictionScale: 1, curlScale: 1, tint: null },
  { id: 'slow', label: 'SLOW ICE', blurb: 'Heavy pebble — throw it harder', frictionScale: 1.2, curlScale: 0.8, tint: 'rgba(255,255,255,0.20)' },
  { id: 'fast', label: 'FAST ICE', blurb: 'Glass! Everything runs long', frictionScale: 0.82, curlScale: 1.12, tint: 'rgba(90,180,255,0.14)' },
  { id: 'curl', label: 'BIG CURL', blurb: 'The turn bites — aim wide', frictionScale: 1.02, curlScale: 1.75, tint: 'rgba(160,120,255,0.10)' },
];

// Crazy Ice furniture. Bumpers are springy posts a stone banks off;
// zones change the drag under the stone: the polished SPEED STRIP lets
// it glide, FROST patches grab and kill it. Layouts rotate each end.
export const CRAZY_LAYOUTS = [
  {
    bumpers: [
      { x: -1.1, y: 13.1, r: 0.23 }, { x: 1.1, y: 13.1, r: 0.23 }, { x: 0, y: 14.9, r: 0.23 },
    ],
    zones: [
      { x: -2.375, y: 11.7, w: 4.75, h: 1.1, type: 'boost', label: 'SPEED STRIP' },
      { x: -2.1, y: 14.0, w: 1.25, h: 1.5, type: 'frost', label: 'FROST' },
      { x: 0.85, y: 14.0, w: 1.25, h: 1.5, type: 'frost', label: 'FROST' },
    ],
  },
  {
    bumpers: [
      { x: 0, y: 12.6, r: 0.23 }, { x: -1.35, y: 14.6, r: 0.23 }, { x: 1.35, y: 14.6, r: 0.23 },
      { x: 0, y: 16.0, r: 0.2 },
    ],
    zones: [
      { x: -0.55, y: 11.4, w: 1.1, h: 2.6, type: 'boost', label: 'SPEED LANE' },
      { x: -2.2, y: 15.2, w: 1.5, h: 1.3, type: 'frost', label: 'FROST' },
      { x: 0.7, y: 15.2, w: 1.5, h: 1.3, type: 'frost', label: 'FROST' },
    ],
  },
  {
    bumpers: [
      { x: -0.75, y: 13.6, r: 0.23 }, { x: 0.75, y: 13.6, r: 0.23 },
      { x: -1.6, y: 15.6, r: 0.2 }, { x: 1.6, y: 15.6, r: 0.2 },
    ],
    zones: [
      { x: -2.375, y: 12.4, w: 4.75, h: 0.9, type: 'boost', label: 'SPEED STRIP' },
      { x: -0.65, y: 14.6, w: 1.3, h: 1.2, type: 'frost', label: 'FROST TRAP' },
    ],
  },
];

export const ZONE_FRICTION = { boost: 0.32, frost: 2.7 };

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
