// All drawing: the sheet from above, stones, brush trail, scoreboard,
// minimap and weight meter. Canvas 2D, no assets, works offline.
import { SHEET, TEAMS, MATCH } from './config.js';
import { weightForDistance } from './physics.js';

export const VIEW = { width: 1280, height: 720, scale: 104, centreX: 640 };

export function worldToScreen(state, x, y) {
  return {
    x: VIEW.centreX + x * VIEW.scale,
    y: VIEW.height * 0.62 - (y - state.cameraY) * VIEW.scale,
  };
}

export function drawScene(ctx, state) {
  drawArena(ctx);
  drawSheet(ctx, state);
  drawBrushTrail(ctx, state);
  if (state.phase === 'aim' || state.phase === 'charge') drawAimPreview(ctx, state);
  for (const stone of state.stones) if (!stone.out) drawStone(ctx, state, stone);
  if (state.thrown && !state.thrown.out && state.phase === 'slide') drawBrush(ctx, state);
  drawScoreboard(ctx, state);
  drawMinimap(ctx, state);
  drawWeightMeter(ctx, state);
  drawMessage(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state);
  if (state.phase === 'endBanner' || state.phase === 'matchEnd') drawBanner(ctx, state);
}

function drawArena(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#0d1b2e');
  grad.addColorStop(0.55, '#12283f');
  grad.addColorStop(1, '#0a1624');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Arena boards and a soft crowd glow at the top.
  ctx.fillStyle = 'rgba(255,214,150,0.05)';
  ctx.fillRect(0, 0, VIEW.width, 64);
  ctx.fillStyle = '#1d3a57';
  ctx.fillRect(0, 64, VIEW.width, 6);
}

function sheetLeft() {
  return VIEW.centreX - SHEET.halfWidth * VIEW.scale;
}

function drawSheet(ctx, state) {
  const left = sheetLeft();
  const width = SHEET.halfWidth * 2 * VIEW.scale;
  const ice = ctx.createLinearGradient(left, 0, left + width, 0);
  ice.addColorStop(0, '#cfe6f2');
  ice.addColorStop(0.5, '#eef7fc');
  ice.addColorStop(1, '#c9e0ee');
  ctx.fillStyle = ice;
  ctx.fillRect(left, 0, width, VIEW.height);
  drawPebble(ctx, state, left, width);
  // Side lines and centre line.
  ctx.strokeStyle = 'rgba(30,80,130,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(left + 2, 0); ctx.lineTo(left + 2, VIEW.height);
  ctx.moveTo(left + width - 2, 0); ctx.lineTo(left + width - 2, VIEW.height);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(30,80,130,0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(VIEW.centreX, 0); ctx.lineTo(VIEW.centreX, VIEW.height);
  ctx.stroke();

  drawLineAt(ctx, state, SHEET.hogY, '#d7263d', 10, 'HOG LINE');
  drawLineAt(ctx, state, SHEET.teeY, 'rgba(30,80,130,0.5)', 2, '');
  drawLineAt(ctx, state, SHEET.backY, 'rgba(30,80,130,0.65)', 4, 'BACK LINE');
  drawHouse(ctx, state);
  drawHack(ctx, state);
}

function drawPebble(ctx, state, left, width) {
  // Deterministic pebble speckle so the ice texture scrolls with the camera.
  ctx.fillStyle = 'rgba(120,170,205,0.20)';
  const step = 26;
  const startRow = Math.floor((state.cameraY * VIEW.scale) / step) - 16;
  for (let row = startRow; row < startRow + 34; row++) {
    for (let col = 0; col < width / step; col++) {
      const hash = Math.sin(row * 127.1 + col * 311.7) * 43758.5453;
      const jx = (hash - Math.floor(hash)) * step;
      const jy = ((hash * 7) % 1) * step;
      const sx = left + col * step + jx;
      const sy = VIEW.height * 0.62 - (row * step / VIEW.scale - state.cameraY) * VIEW.scale + jy;
      if (sy < -4 || sy > VIEW.height + 4) continue;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawLineAt(ctx, state, worldY, colour, thickness, label) {
  const p = worldToScreen(state, 0, worldY);
  if (p.y < -30 || p.y > VIEW.height + 30) return;
  ctx.fillStyle = colour;
  ctx.fillRect(sheetLeft(), p.y - thickness / 2, SHEET.halfWidth * 2 * VIEW.scale, thickness);
  if (label) {
    ctx.fillStyle = 'rgba(20,50,80,0.75)';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, sheetLeft() + 10, p.y - thickness / 2 - 6);
  }
}

function drawHouse(ctx, state) {
  const c = worldToScreen(state, 0, SHEET.teeY);
  if (c.y < -260 || c.y > VIEW.height + 260) return;
  const rings = [
    [SHEET.houseRadius, '#1d6fd1'],
    [1.22, '#f4f9fc'],
    [0.61, '#d7263d'],
    [0.15, '#f4f9fc'],
  ];
  for (const [radius, colour] of rings) {
    ctx.beginPath();
    ctx.arc(c.x, c.y, radius * VIEW.scale, 0, Math.PI * 2);
    ctx.fillStyle = colour;
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,50,80,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(20,50,80,0.8)';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BUTTON', c.x, c.y - SHEET.houseRadius * VIEW.scale - 12);
}

function drawHack(ctx, state) {
  const p = worldToScreen(state, 0, SHEET.hackY);
  if (p.y < -40 || p.y > VIEW.height + 40) return;
  ctx.fillStyle = '#33475e';
  ctx.fillRect(p.x - 34, p.y + 16, 68, 10);
  ctx.fillStyle = 'rgba(20,50,80,0.8)';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HACK', p.x, p.y + 46);
}

// The polished path the brush leaves: brighter where sweeping was hard.
function drawBrushTrail(ctx, state) {
  for (const stone of state.stones) {
    if (stone.trail.length < 2) continue;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 1; i < stone.trail.length; i++) {
      const a = worldToScreen(state, stone.trail[i - 1].x, stone.trail[i - 1].y);
      const b = worldToScreen(state, stone.trail[i].x, stone.trail[i].y);
      const swept = stone.trail[i].sweep;
      ctx.strokeStyle = swept > 0.25
        ? `rgba(255,255,255,${0.45 + swept * 0.5})`
        : 'rgba(170,210,235,0.5)';
      ctx.lineWidth = SHEET.stoneRadius * 2 * VIEW.scale * (0.85 + swept * 0.75);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }
}

function drawAimPreview(ctx, state) {
  if (!state.preview) return;
  ctx.fillStyle = 'rgba(215,38,61,0.75)';
  state.preview.points.forEach((point, i) => {
    if (i % 2 === 1) return;
    const p = worldToScreen(state, point.x, point.y);
    if (p.y < -10 || p.y > VIEW.height + 10) return;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fill();
  });
  const rest = worldToScreen(state, state.preview.rest.x, state.preview.rest.y);
  if (rest.y > -40 && rest.y < VIEW.height + 40) {
    ctx.strokeStyle = 'rgba(215,38,61,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(rest.x, rest.y, SHEET.stoneRadius * VIEW.scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(140,20,40,0.95)';
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RESTS HERE', rest.x, rest.y - SHEET.stoneRadius * VIEW.scale - 8);
  }
}

function drawStone(ctx, state, stone) {
  const p = worldToScreen(state, stone.x, stone.y);
  if (p.y < -50 || p.y > VIEW.height + 50) return;
  const r = SHEET.stoneRadius * VIEW.scale;
  const team = TEAMS[stone.team];
  ctx.beginPath();
  ctx.ellipse(p.x + 3, p.y + 5, r, r * 0.92, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20,50,80,0.28)';
  ctx.fill();
  const granite = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.4, r * 0.2, p.x, p.y, r);
  granite.addColorStop(0, '#9fb2c1');
  granite.addColorStop(0.7, '#63798c');
  granite.addColorStop(1, '#42566a');
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fillStyle = granite;
  ctx.fill();
  ctx.strokeStyle = 'rgba(15,35,55,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Granite speckle, fixed per stone.
  ctx.fillStyle = 'rgba(230,240,248,0.5)';
  for (let i = 0; i < 7; i++) {
    const a = stone.id * 2.4 + i * 0.9;
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(a) * r * 0.62, p.y + Math.sin(a) * r * 0.62, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }
  // Coloured handle, rotated by the stone's turn.
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(stone.angle);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2);
  ctx.fillStyle = team.handle;
  ctx.fill();
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = team.dark;
  roundRect(ctx, -r * 0.52, -r * 0.16, r * 1.04, r * 0.32, r * 0.16);
  ctx.fill();
  ctx.fillStyle = team.light;
  roundRect(ctx, -r * 0.52, -r * 0.16, r * 1.04, r * 0.13, r * 0.07);
  ctx.fill();
  ctx.restore();
  if (stone === state.thrown && stone.moving) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 5, 0, Math.PI * 2);
    ctx.stroke();
  }
}

// The broom, scrubbing just ahead of the thrown stone.
function drawBrush(ctx, state) {
  const stone = state.thrown;
  const ahead = 0.55;
  const speed = Math.hypot(stone.vx, stone.vy) || 1;
  const bx = stone.x + (stone.vx / speed) * ahead + Math.sin(state.time * 26) * 0.16 * (0.3 + state.sweep);
  const by = stone.y + (stone.vy / speed) * ahead;
  const p = worldToScreen(state, bx, by);
  const s = worldToScreen(state, stone.x, stone.y);
  ctx.strokeStyle = '#7a4a21';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + 52, p.y + 74);
  ctx.stroke();
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.sin(state.time * 26) * 0.35);
  ctx.fillStyle = state.sweep > 0.25 ? '#ffb703' : '#e8c96a';
  roundRect(ctx, -34, -9, 68, 18, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(122,74,33,0.85)';
  for (let i = -3; i <= 3; i++) ctx.fillRect(i * 9 - 2, 6, 4, 9);
  ctx.restore();
  if (state.sweep > 0.25) {
    ctx.font = '900 21px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(140,20,40,0.9)';
    ctx.strokeText('SWEEP!', s.x, s.y - 46);
    ctx.fillStyle = '#ffd166';
    ctx.fillText('SWEEP!', s.x, s.y - 46);
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,24,40,0.82)';
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,190,230,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawScoreboard(ctx, state) {
  panel(ctx, 28, 92, 300, 330);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 25px system-ui, sans-serif';
  ctx.fillText('BUTTON & BROOM', 52, 136);
  ctx.fillStyle = '#cfe6f2';
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText(`END ${Math.min(state.end, MATCH.ends)} / ${MATCH.ends}`, 52, 168);
  drawTeamRow(ctx, state, 'red', 196);
  drawTeamRow(ctx, state, 'blue', 282);
  ctx.fillStyle = '#9fc3dd';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('Hammer throws last —', 52, 372);
  ctx.fillText('win the end, give it up.', 52, 394);
}

function drawTeamRow(ctx, state, teamId, y) {
  const team = TEAMS[teamId];
  ctx.fillStyle = team.handle;
  ctx.beginPath();
  ctx.arc(72, y + 8, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#eef7fc';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#eef7fc';
  ctx.font = '900 23px system-ui, sans-serif';
  ctx.fillText(team.name, 102, y + 17);
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(state.scores[teamId]), 304, y + 20);
  ctx.textAlign = 'left';
  if (state.hammer === teamId) drawHammer(ctx, 222, y - 8);
  // Stones still to throw this end.
  for (let i = 0; i < MATCH.stonesPerTeam; i++) {
    ctx.beginPath();
    ctx.arc(108 + i * 30, y + 48, 10, 0, Math.PI * 2);
    ctx.fillStyle = i < state.stonesLeft[teamId] ? team.handle : 'rgba(160,190,215,0.25)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(238,247,252,0.7)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  if (state.turnTeam === teamId && state.phase !== 'title' && state.phase !== 'matchEnd') {
    ctx.fillStyle = '#ffd166';
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.fillText('THROWING', 238, y + 54);
  }
}

function drawHammer(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.fillStyle = '#c98a4b';
  ctx.fillRect(-3, 0, 6, 30);
  ctx.fillStyle = '#ffd166';
  roundRect(ctx, -15, -11, 30, 13, 4);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillText('HAMMER', x - 30, y + 40);
}

// Whole-sheet minimap: where every stone sits, house at the top.
function drawMinimap(ctx, state) {
  const x = 1086;
  const y = 92;
  const w = 150;
  const h = 330;
  panel(ctx, x - 14, y - 14, w + 28, h + 58);
  ctx.fillStyle = '#cfe6f2';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THE SHEET', x + w / 2, y + 4);
  const mapY = (worldY) => y + 18 + h - ((worldY + 1) / (SHEET.backY + 2.2)) * h;
  const mapX = (worldX) => x + w / 2 + (worldX / SHEET.halfWidth) * (w / 2);
  ctx.fillStyle = '#dceef8';
  ctx.fillRect(x, y + 18, w, h);
  const rings = [[SHEET.houseRadius, '#1d6fd1'], [1.22, '#f4f9fc'], [0.61, '#d7263d'], [0.15, '#f4f9fc']];
  for (const [radius, colour] of rings) {
    ctx.beginPath();
    ctx.arc(mapX(0), mapY(SHEET.teeY), (radius / SHEET.halfWidth) * (w / 2), 0, Math.PI * 2);
    ctx.fillStyle = colour;
    ctx.fill();
  }
  ctx.fillStyle = '#d7263d';
  ctx.fillRect(x, mapY(SHEET.hogY) - 2, w, 4);
  for (const stone of state.stones) {
    if (stone.out) continue;
    ctx.beginPath();
    ctx.arc(mapX(stone.x), mapY(stone.y), 6, 0, Math.PI * 2);
    ctx.fillStyle = TEAMS[stone.team].handle;
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // Camera window marker.
  ctx.strokeStyle = 'rgba(255,209,102,0.9)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 2, mapY(state.cameraY + 3.4), w - 4, mapY(state.cameraY - 3.4) - mapY(state.cameraY + 3.4));
}

// Weight meter with the calls a skip makes: hog, guard, house, button.
function drawWeightMeter(ctx, state) {
  const x = 1128;
  const y = 500;
  const h = 168;
  panel(ctx, x - 56, y - 34, 178, h + 66);
  ctx.fillStyle = '#cfe6f2';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WEIGHT', x + 33, y - 12);
  const zones = [
    [SHEET.hogY, 'HOG', '#8aa6bb'],
    [SHEET.teeY - 3.2, 'GUARD', '#7fc8a9'],
    [SHEET.teeY - SHEET.houseRadius, 'HOUSE', '#ffd166'],
    [SHEET.teeY, 'BUTTON', '#ff8fa0'],
    [SHEET.backY, 'THROUGH', '#d7263d'],
  ];
  const minSpeed = weightForDistance(8.5);
  const maxSpeed = weightForDistance(23);
  const frac = (speed) => Math.max(0, Math.min(1, (speed - minSpeed) / (maxSpeed - minSpeed)));
  ctx.fillStyle = 'rgba(160,190,215,0.25)';
  roundRect(ctx, x, y, 26, h, 8);
  ctx.fill();
  const shown = state.phase === 'charge' || state.phase === 'aim' ? state.chargeSpeed : state.lastSpeed;
  if (shown) {
    const fh = frac(shown) * h;
    const grad = ctx.createLinearGradient(0, y + h, 0, y);
    grad.addColorStop(0, '#7fc8a9');
    grad.addColorStop(0.62, '#ffd166');
    grad.addColorStop(1, '#d7263d');
    ctx.fillStyle = grad;
    roundRect(ctx, x, y + h - fh, 26, fh, 8);
    ctx.fill();
  }
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  for (const [dist, label, colour] of zones) {
    const zy = y + h - frac(weightForDistance(dist)) * h;
    ctx.fillStyle = colour;
    ctx.fillRect(x - 6, zy - 1, 38, 2);
    ctx.fillText(label, x + 38, zy + 4);
  }
}

function drawMessage(ctx, state) {
  if (!state.message) return;
  ctx.textAlign = 'center';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(10,24,40,0.72)';
  const w = ctx.measureText(state.message).width + 56;
  roundRect(ctx, VIEW.centreX - w / 2, 22, w, 52, 14);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.fillText(state.message, VIEW.centreX, 58);
  if (state.subMessage) {
    ctx.font = '700 17px system-ui, sans-serif';
    const sw = ctx.measureText(state.subMessage).width + 40;
    ctx.fillStyle = 'rgba(10,24,40,0.72)';
    roundRect(ctx, VIEW.centreX - sw / 2, 80, sw, 32, 10);
    ctx.fill();
    ctx.fillStyle = '#eef7fc';
    ctx.fillText(state.subMessage, VIEW.centreX, 102);
  }
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(8,18,32,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 76px system-ui, sans-serif';
  ctx.fillText('BUTTON & BROOM', VIEW.centreX, 190);
  ctx.fillStyle = '#eef7fc';
  ctx.font = '700 24px system-ui, sans-serif';
  ctx.fillText('A three-end curling duel. Out-draw, out-hit, out-sweep the rival skip.', VIEW.centreX, 236);
  const lines = [
    'MOUSE — aim the line      Q / E — choose the turn (curl)',
    'HOLD + RELEASE — set the weight and throw',
    'While it slides: WIGGLE THE MOUSE to sweep — sweeping carries it farther and straighter',
    'Closest stone scores. Hammer throws last. Win more ends, win the match.',
  ];
  ctx.font = '600 20px system-ui, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, VIEW.centreX, 320 + i * 38));
  ctx.fillStyle = '#d7263d';
  roundRect(ctx, VIEW.centreX - 170, 512, 340, 68, 18);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText('CLICK TO PLAY', VIEW.centreX, 556);
}

function drawBanner(ctx, state) {
  ctx.fillStyle = 'rgba(8,18,32,0.52)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 58px system-ui, sans-serif';
  ctx.fillText(state.bannerTitle || '', VIEW.centreX, 300);
  ctx.fillStyle = '#eef7fc';
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillText(state.bannerText || '', VIEW.centreX, 352);
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillStyle = '#9fc3dd';
  ctx.fillText(state.phase === 'matchEnd' ? 'CLICK OR PRESS R FOR A REMATCH' : 'CLICK TO START THE NEXT END', VIEW.centreX, 430);
}

export function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}
