// All drawing: the sheet from above, stones, brush trail, scoreboard,
// minimap and weight meter. Canvas 2D, no assets, works offline.
import { SHEET, TEAMS, MATCH, MODES, DIFFICULTIES, CHALLENGE } from './config.js';
import { weightForDistance } from './physics.js';
import { PUZZLES, ACHIEVEMENTS, envFor } from './features.js';
import { CHAPTERS, STORY_TEXT, chapterUnlocked, chapterEnterable, isPreviewOnlyRun, storyProgress } from './story.js';

export const VIEW = { width: 1280, height: 720, scale: 104, centreX: 640 };

export function worldToScreen(state, x, y) {
  const scale = VIEW.scale * (state.zoom || 1);
  const shakeX = state.shake ? Math.sin(state.time * 90) * state.shake * 5 : 0;
  const shakeY = state.shake ? Math.cos(state.time * 110) * state.shake * 4 : 0;
  return {
    x: VIEW.centreX + x * scale + shakeX,
    y: VIEW.height * 0.62 - (y - state.cameraY) * scale + shakeY,
  };
}

export function scaleOf(state) {
  return VIEW.scale * (state.zoom || 1);
}

// Title-menu layout, shared with main.js hit-testing.
export function menuButtons(state) {
  const buttons = [];
  // Story mode is the flagship: one wide banner above the other modes.
  buttons.push({ action: 'mode', value: 'story', x: VIEW.centreX - 514, y: 248, w: 1028, h: 62 });
  Object.keys(MODES).filter((id) => id !== 'story').forEach((id, i) => {
    buttons.push({ action: 'mode', value: id, x: VIEW.centreX - 514 + i * 208, y: 326, w: 196, h: 54 });
  });
  Object.keys(DIFFICULTIES).forEach((id, i) => {
    buttons.push({ action: 'difficulty', value: id, x: VIEW.centreX - 330 + i * 224, y: 400, w: 212, h: 44 });
  });
  MATCH.endOptions.forEach((ends, i) => {
    buttons.push({ action: 'ends', value: ends, x: VIEW.centreX + 92 + i * 82, y: 458, w: 72, h: 44 });
  });
  buttons.push({ action: 'tutorial', x: VIEW.centreX - 330, y: 458, w: 212, h: 44 });
  buttons.push({ action: 'play', x: VIEW.centreX - 170, y: 522, w: 340, h: 62 });
  return buttons;
}

// Story screens: timeline grid, story card, chapter result.
// Shared with main.js hit-testing; language toggle on every screen.
export function storyButtons(state) {
  const lang = { action: 'lang', x: 1110, y: 22, w: 132, h: 42 };
  if (state.phase === 'storySelect') {
    const buttons = CHAPTERS.map((chapter, i) => ({
      action: 'chapter', value: i,
      x: 86 + (i % 5) * 224, y: 168 + Math.floor(i / 5) * 188, w: 212, h: 172,
    }));
    // Bottom row: the judge-preview toggle (wide, bilingual) beside
    // the menu button, aligned with the card grid above.
    buttons.push({ action: 'preview', x: 86, y: 560, w: 640, h: 54 });
    buttons.push({ action: 'menu', x: 742, y: 560, w: 452, h: 54 });
    buttons.push(lang);
    return buttons;
  }
  if (state.phase === 'storyCard') {
    return [
      { action: 'begin', x: VIEW.centreX - 340, y: 572, w: 410, h: 58 },
      { action: 'timeline', x: VIEW.centreX + 90, y: 572, w: 250, h: 58 },
      { ...lang, x: 930, y: 88 },
    ];
  }
  // storyResult
  const buttons = [
    { action: 'retryChapter', x: VIEW.centreX - 510, y: 548, w: 320, h: 58 },
    { action: 'timeline', x: VIEW.centreX + 190, y: 548, w: 320, h: 58 },
    lang,
  ];
  // In preview, judges can walk the whole timeline chapter by
  // chapter even without earning a star.
  const canNext = state.storyResult
    && (state.storyResult.stars > 0 || state.storyPreview)
    && state.storyIndex < CHAPTERS.length - 1;
  if (canNext) buttons.splice(1, 0, { action: 'nextChapter', x: VIEW.centreX - 160, y: 548, w: 320, h: 58 });
  return buttons;
}

export function bannerButton(state) {
  return { x: VIEW.centreX - 190, y: 452, w: 380, h: 62 };
}

// Puzzle select grid + result actions, shared with main.js hit-testing.
export function puzzleButtons(state) {
  if (state.phase === 'puzzleSelect') {
    const buttons = PUZZLES.map((puzzle, i) => ({
      action: 'puzzle', value: i,
      x: VIEW.centreX - 512 + (i % 4) * 262, y: 196 + Math.floor(i / 4) * 196, w: 246, h: 176,
    }));
    buttons.push({ action: 'menu', x: VIEW.centreX - 170, y: 612, w: 340, h: 56 });
    return buttons;
  }
  return [
    { action: 'retry', x: VIEW.centreX - 510, y: 470, w: 320, h: 60 },
    { action: 'nextPuzzle', x: VIEW.centreX - 160, y: 470, w: 320, h: 60 },
    { action: 'puzzleList', x: VIEW.centreX + 190, y: 470, w: 320, h: 60 },
  ];
}

function teamName(state, teamId) {
  if (state.mode === 'duo') return teamId === 'red' ? 'RED' : 'BLUE';
  if (state.mode === 'challenge') return 'YOU';
  return TEAMS[teamId].name;
}

export function drawScene(ctx, state) {
  drawArena(ctx, state);
  drawSheet(ctx, state);
  drawBrushTrail(ctx, state);
  if (state.phase === 'aim' || state.phase === 'charge') drawAimPreview(ctx, state);
  for (const stone of state.stones) if (!stone.out) drawStone(ctx, state, stone);
  drawBumpers(ctx, state);
  const eraHasBroom = state.mode !== 'story' || CHAPTERS[state.storyIndex].sweepScale > 0;
  if (state.thrown && !state.thrown.out && state.phase === 'slide' && eraHasBroom) drawBrush(ctx, state);
  drawParticles(ctx, state);
  if (!['title', 'puzzleSelect', 'storySelect', 'storyCard', 'storyResult'].includes(state.phase)) {
    if (state.mode === 'challenge') drawChallengeHud(ctx, state);
    else if (state.mode === 'puzzles') drawPuzzleHud(ctx, state);
    else if (state.mode === 'story') drawStoryHud(ctx, state);
    else drawScoreboard(ctx, state);
    drawMinimap(ctx, state);
    drawWeightMeter(ctx, state);
  }
  drawMessage(ctx, state);
  drawControlsHint(ctx, state);
  drawCommentary(ctx, state);
  drawToast(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state);
  if (state.phase === 'puzzleSelect') drawPuzzleSelect(ctx, state);
  if (state.phase === 'puzzleResult') drawPuzzleResult(ctx, state);
  if (state.phase === 'storySelect') drawStorySelect(ctx, state);
  if (state.phase === 'storyCard') drawStoryCard(ctx, state);
  if (state.phase === 'storyResult') drawStoryResult(ctx, state);
  if (state.phase === 'endBanner' || state.phase === 'matchEnd') drawBanner(ctx, state);
  if (state.tutorial) drawTutorial(ctx, state);
  if (state.paused) drawPaused(ctx, state);
}

function drawArena(ctx, state) {
  const era = state && state.mode === 'story' ? CHAPTERS[state.storyIndex].palette : null;
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, era ? era.bg : '#0d1b2e');
  grad.addColorStop(0.55, '#12283f');
  grad.addColorStop(1, '#0a1624');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Arena boards and a soft crowd glow at the top.
  ctx.fillStyle = 'rgba(255,214,150,0.05)';
  ctx.fillRect(0, 0, VIEW.width, 64);
  ctx.fillStyle = era ? era.accent : '#1d3a57';
  ctx.globalAlpha = era ? 0.55 : 1;
  ctx.fillRect(0, 64, VIEW.width, 6);
  ctx.globalAlpha = 1;
  // Crowd: rows of soft dots above the boards.
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 90; col++) {
      const hash = Math.sin(row * 91.7 + col * 47.3) * 24634.6;
      const f = hash - Math.floor(hash);
      ctx.fillStyle = `rgba(${190 + f * 60},${170 + f * 50},${150 + f * 60},${0.16 + f * 0.2})`;
      ctx.beginPath();
      ctx.arc(12 + col * 14.2 + f * 5, 14 + row * 18 + f * 4, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function sheetLeft(state) {
  return VIEW.centreX - SHEET.halfWidth * scaleOf(state || {});
}

function drawSheet(ctx, state) {
  const left = sheetLeft(state);
  const width = SHEET.halfWidth * 2 * scaleOf(state);
  const ice = ctx.createLinearGradient(left, 0, left + width, 0);
  ice.addColorStop(0, '#cfe6f2');
  ice.addColorStop(0.5, '#eef7fc');
  ice.addColorStop(1, '#c9e0ee');
  ctx.fillStyle = ice;
  ctx.fillRect(left, 0, width, VIEW.height);
  drawPebble(ctx, state, left, width);
  drawIceWear(ctx, state, left, width);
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

  // Ice-condition tint: matte white slow ice, glassy blue fast ice,
  // violet sheen when the curl bites.
  if (state.ice && state.ice.tint) {
    ctx.fillStyle = state.ice.tint;
    ctx.fillRect(left, 0, width, VIEW.height);
  }
  // Story era tint: sepia pond, parchment, Victorian blue, arena gold…
  if (state.mode === 'story') {
    ctx.fillStyle = CHAPTERS[state.storyIndex].palette.tint;
    ctx.fillRect(left, 0, width, VIEW.height);
  }
  // Free Guard Zone band: shaded while the five-stone rule is live.
  if (['ai', 'crazy', 'duo'].includes(state.mode) && (state.stonesThrownInEnd || 0) < 5
    && !['title', 'endBanner', 'matchEnd', 'puzzleSelect', 'puzzleResult'].includes(state.phase)) {
    const top = worldToScreen(state, 0, SHEET.teeY).y;
    const bottom = worldToScreen(state, 0, SHEET.hogY).y;
    ctx.fillStyle = 'rgba(255,209,102,0.13)';
    ctx.fillRect(left, top, width, bottom - top);
    ctx.fillStyle = 'rgba(140,100,10,0.85)';
    ctx.font = '800 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    if (bottom > 90 && top < VIEW.height - 40) {
      ctx.fillText(`FREE GUARD ZONE · ${5 - (state.stonesThrownInEnd || 0)} PROTECTED`, left + 10, Math.min(bottom - 8, VIEW.height - 70));
    }
  }
  drawLineAt(ctx, state, SHEET.hogY, '#d7263d', 10, 'HOG LINE');
  drawLineAt(ctx, state, SHEET.teeY, 'rgba(30,80,130,0.5)', 2, '');
  drawLineAt(ctx, state, SHEET.backY, 'rgba(30,80,130,0.65)', 4, 'BACK LINE');
  drawHouse(ctx, state);
  drawHack(ctx, state);
  drawZones(ctx, state);
}

// Crazy Ice friction zones: glossy cyan speed strip with chevrons,
// sparkly white frost that grabs the stone.
function drawZones(ctx, state) {
  const env = envFor(state.phase === 'title' ? 'crazy' : state.mode, state.phase === 'title' ? 1 : state.end, state.ice);
  for (const zone of env.zones) {
    const a = worldToScreen(state, zone.x, zone.y + zone.h);
    const b = worldToScreen(state, zone.x + zone.w, zone.y);
    if (b.y < -20 || a.y > VIEW.height + 20) continue;
    const w = b.x - a.x;
    const h = b.y - a.y;
    if (zone.type === 'boost') {
      const grad = ctx.createLinearGradient(a.x, 0, b.x, 0);
      grad.addColorStop(0, 'rgba(0,190,255,0.34)');
      grad.addColorStop(0.5, 'rgba(140,240,255,0.55)');
      grad.addColorStop(1, 'rgba(0,190,255,0.34)');
      ctx.fillStyle = grad;
      ctx.fillRect(a.x, a.y, w, h);
      ctx.strokeStyle = 'rgba(0,140,220,0.8)';
      ctx.lineWidth = 3;
      ctx.strokeRect(a.x, a.y, w, h);
      // Chevrons pointing up-sheet: this way is faster.
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      const rows = Math.max(1, Math.round(zone.h / 0.55));
      for (let r = 0; r < rows; r++) {
        const cy = a.y + (r + 0.5) * (h / rows);
        for (let cx = a.x + 42; cx < b.x - 20; cx += 84) {
          ctx.beginPath();
          ctx.moveTo(cx - 16, cy + 9);
          ctx.lineTo(cx, cy - 9);
          ctx.lineTo(cx + 16, cy + 9);
          ctx.stroke();
        }
      }
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.62)';
      roundRect(ctx, a.x, a.y, w, h, 18);
      ctx.fill();
      ctx.strokeStyle = 'rgba(150,200,235,0.9)';
      ctx.lineWidth = 3;
      ctx.stroke();
      // Frost sparkle, deterministic per patch.
      ctx.fillStyle = 'rgba(120,190,240,0.8)';
      for (let i = 0; i < 42; i++) {
        const hash = Math.sin(i * 91.7 + zone.x * 37.3) * 24634.6;
        const fx = a.x + (hash - Math.floor(hash)) * w;
        const fy = a.y + ((hash * 3.7) % 1) * h;
        ctx.beginPath();
        ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = zone.type === 'boost' ? '#005f8f' : '#2c6ea8';
    ctx.font = '900 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(zone.label, a.x + w / 2, a.y + h / 2 + 6);
  }
}

// Crazy Ice bumpers: striped springy posts with a pulsing glow ring.
function drawBumpers(ctx, state) {
  const env = envFor(state.phase === 'title' ? 'crazy' : state.mode, state.phase === 'title' ? 1 : state.end, state.ice);
  for (const bumper of env.bumpers) {
    const p = worldToScreen(state, bumper.x, bumper.y);
    if (p.y < -60 || p.y > VIEW.height + 60) continue;
    const r = bumper.r * scaleOf(state);
    const pulse = 1 + Math.sin(state.time * 4 + bumper.x * 3) * 0.08;
    ctx.beginPath();
    ctx.arc(p.x, p.y + 4, r * 1.28 * pulse, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,150,0,0.30)';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(p.x + 3, p.y + 6, r, r * 0.9, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(20,50,80,0.30)';
    ctx.fill();
    const grad = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.4, r * 0.15, p.x, p.y, r);
    grad.addColorStop(0, '#ffd166');
    grad.addColorStop(0.6, '#ff8500');
    grad.addColorStop(1, '#d95d00');
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = '#8a3c00';
    ctx.lineWidth = 3;
    ctx.stroke();
    // Hazard stripes + centre cap.
    ctx.save();
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = 'rgba(60,30,0,0.55)';
    ctx.lineWidth = r * 0.34;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(p.x + i * r * 0.62 - r, p.y + r);
      ctx.lineTo(p.x + i * r * 0.62 + r, p.y - r);
      ctx.stroke();
    }
    ctx.restore();
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.34, 0, Math.PI * 2);
    ctx.fillStyle = '#fff3d6';
    ctx.fill();
    ctx.strokeStyle = '#8a3c00';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawPebble(ctx, state, left, width) {
  // Deterministic pebble speckle so the ice texture scrolls with the camera.
  ctx.fillStyle = 'rgba(120,170,205,0.20)';
  const step = 26;
  const startRow = Math.floor((state.cameraY * scaleOf(state)) / step) - 16;
  for (let row = startRow; row < startRow + 34; row++) {
    for (let col = 0; col < width / step; col++) {
      const hash = Math.sin(row * 127.1 + col * 311.7) * 43758.5453;
      const jx = (hash - Math.floor(hash)) * step;
      const jy = ((hash * 7) % 1) * step;
      const sx = left + col * step + jx;
      const sy = VIEW.height * 0.62 - (row * step / scaleOf(state) - state.cameraY) * scaleOf(state) + jy;
      if (sy < -4 || sy > VIEW.height + 4) continue;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// Skate scratches, old brush lanes and a moving sheen: the ice looks used.
function drawIceWear(ctx, state, left, width) {
  const scale = scaleOf(state);
  ctx.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const hash = Math.sin(i * 173.3) * 43758.5;
    const f = hash - Math.floor(hash);
    const worldY = ((i * 1.37 + f * 2) % 22) - 1;
    const p = worldToScreen(state, (f - 0.5) * 4.2, worldY);
    if (p.y < -30 || p.y > VIEW.height + 30) continue;
    ctx.strokeStyle = `rgba(255,255,255,${0.10 + f * 0.14})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.quadraticCurveTo(p.x + (f - 0.5) * 60, p.y - 40 - f * 50, p.x + (f - 0.5) * 110, p.y - 90 - f * 70);
    ctx.stroke();
  }
  // Arena light reflecting down the middle of the sheet.
  const sheen = ctx.createLinearGradient(left, 0, left + width, 0);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.42, 'rgba(255,255,255,0.10)');
  sheen.addColorStop(0.55, 'rgba(255,244,214,0.16)');
  sheen.addColorStop(0.68, 'rgba(255,255,255,0.06)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(left, 0, width, VIEW.height);
  void scale;
}

function drawParticles(ctx, state) {
  for (const p of state.particles || []) {
    const s = worldToScreen(state, p.x, p.y);
    const alpha = Math.max(0, 1 - p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.colour;
    if (p.confetti) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(state.time * 5 + (p.spin || 0));
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(s.x, s.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawControlsHint(ctx, state) {
  if (['title', 'storySelect', 'storyCard', 'storyResult'].includes(state.phase)) return;
  ctx.fillStyle = 'rgba(10,24,40,0.66)';
  roundRect(ctx, 28, VIEW.height - 52, 356, 34, 10);
  ctx.fill();
  ctx.fillStyle = '#9fc3dd';
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Q/E turn · hold+release · wiggle sweep · P pause', 44, VIEW.height - 30);
}

function drawChallengeHud(ctx, state) {
  panel(ctx, 28, 92, 300, 330);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 25px system-ui, sans-serif';
  ctx.fillText('BUTTON CHALLENGE', 52, 136);
  ctx.fillStyle = '#eef7fc';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillText(String(state.challengeScore), 52, 205);
  ctx.fillStyle = '#9fc3dd';
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText(`best ${state.bestChallenge} · ${state.challengeLeft} stones left`, 52, 234);
  ctx.font = '600 16px system-ui, sans-serif';
  const rows = [['ON THE BUTTON ≤0.30 m', '100'], ['FOUR-FOOT ≤0.61 m', '50'], ['EIGHT-FOOT ≤1.22 m', '25'], ['IN THE HOUSE', '10']];
  rows.forEach(([label, pts], i) => {
    ctx.fillStyle = '#cfe6f2';
    ctx.fillText(label, 52, 282 + i * 34);
    ctx.fillStyle = '#ffd166';
    ctx.textAlign = 'right';
    ctx.fillText(pts, 304, 282 + i * 34);
    ctx.textAlign = 'left';
  });
  if (state.challengeLast) {
    ctx.fillStyle = '#7fc8a9';
    ctx.font = '700 15px system-ui, sans-serif';
    wrapText(ctx, state.challengeLast, 52, 428 - 34, 252, 20);
  }
}

// Line wrapping that handles both spaced English and unspaced
// Chinese (story mode is bilingual): CJK characters are their own
// break opportunities, English breaks at word boundaries.
function wrapLines(ctx, text, maxWidth) {
  const tokens = text.match(/[\u3400-\u9fff\uff00-\uffef]|[\u3000-\u30ff]|[^\s\u3400-\u9fff\uff00-\uffef\u3000-\u30ff]+|\s+/g) || [text];
  const lines = [];
  let line = '';
  for (const token of tokens) {
    if (!line && /^\s+$/.test(token)) continue;
    const test = line + token;
    if (ctx.measureText(test).width > maxWidth && line.trim()) {
      lines.push(line.trimEnd());
      line = /^\s+$/.test(token) ? '' : token;
    } else line = test;
  }
  if (line.trim()) lines.push(line.trimEnd());
  return lines;
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const lines = wrapLines(ctx, text, maxWidth);
  lines.forEach((line, i) => ctx.fillText(line, x, y + i * lineHeight));
  return y + lines.length * lineHeight;
}

function drawLineAt(ctx, state, worldY, colour, thickness, label) {
  const p = worldToScreen(state, 0, worldY);
  if (p.y < -30 || p.y > VIEW.height + 30) return;
  ctx.fillStyle = colour;
  ctx.fillRect(sheetLeft(state), p.y - thickness / 2, SHEET.halfWidth * 2 * scaleOf(state), thickness);
  if (label) {
    ctx.fillStyle = 'rgba(20,50,80,0.75)';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, sheetLeft(state) + 10, p.y - thickness / 2 - 6);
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
    ctx.arc(c.x, c.y, radius * scaleOf(state), 0, Math.PI * 2);
    ctx.fillStyle = colour;
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,50,80,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(20,50,80,0.8)';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BUTTON', c.x, c.y - SHEET.houseRadius * scaleOf(state) - 12);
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
      ctx.lineWidth = SHEET.stoneRadius * 2 * scaleOf(state) * (0.85 + swept * 0.75);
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
    ctx.arc(rest.x, rest.y, SHEET.stoneRadius * scaleOf(state), 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(140,20,40,0.95)';
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RESTS HERE', rest.x, rest.y - SHEET.stoneRadius * scaleOf(state) - 8);
    drawSkipBroom(ctx, state, rest);
  }
}

// The skip's broom target: where the captain holds the brush for the
// thrower to aim at, planted beside the projected resting spot.
function drawSkipBroom(ctx, state, rest) {
  const bx = rest.x + 34;
  const by = rest.y - 6;
  ctx.strokeStyle = '#7a4a21';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(bx + 30, by - 62);
  ctx.stroke();
  ctx.fillStyle = '#ffb703';
  roundRect(ctx, bx - 24, by - 8, 48, 15, 7);
  ctx.fill();
  ctx.fillStyle = 'rgba(122,74,33,0.9)';
  for (let i = -2; i <= 2; i++) ctx.fillRect(bx + i * 8 - 2, by + 5, 4, 8);
  ctx.fillStyle = 'rgba(20,50,80,0.95)';
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText("SKIP'S BROOM", bx + 14, by + 30);
}

function drawStone(ctx, state, stone) {
  const p = worldToScreen(state, stone.x, stone.y);
  if (p.y < -50 || p.y > VIEW.height + 50) return;
  const r = SHEET.stoneRadius * scaleOf(state);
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
  ctx.fillText(`END ${Math.min(state.end, state.endsTotal)} / ${state.endsTotal}`, 52, 168);
  ctx.fillStyle = '#9fc3dd';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText(state.mode === 'duo' ? '2 PLAYERS · LOCAL'
    : state.mode === 'crazy' ? `CRAZY ICE · ${DIFFICULTIES[state.difficulty].label}`
      : `VS AI · ${DIFFICULTIES[state.difficulty].label}`, 196, 168);
  if (state.ice) {
    ctx.fillStyle = '#7fd4ff';
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillText(`ICE: ${state.ice.label}`, 52, 192);
  }
  drawTeamRow(ctx, state, 'red', 212);
  drawTeamRow(ctx, state, 'blue', 292);
  // Per-end score table.
  const tableY = 372;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillStyle = '#9fc3dd';
  ctx.fillText('END', 52, tableY);
  for (let e = 0; e < state.endsTotal; e++) {
    const x = 96 + e * 26;
    ctx.fillStyle = e + 1 === state.end ? '#ffd166' : '#9fc3dd';
    ctx.fillText(String(e + 1), x, tableY);
    const rec = state.endScores[e];
    ctx.fillStyle = '#ff8fa0';
    ctx.fillText(rec ? String(rec.red) : '·', x, tableY + 20);
    ctx.fillStyle = '#8fc3ff';
    ctx.fillText(rec ? String(rec.blue) : '·', x, tableY + 40);
  }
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
  ctx.fillText(teamName(state, teamId), 102, y + 17);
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
  if (state.streak && state.streak[teamId] >= 2) {
    ctx.fillStyle = '#ff8500';
    ctx.font = '900 16px system-ui, sans-serif';
    ctx.fillText(`ON FIRE x${state.streak[teamId]}`, 228, y + 54);
  } else if (state.turnTeam === teamId && state.phase !== 'title' && state.phase !== 'matchEnd') {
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
  for (const bumper of envFor(state.mode, state.end, state.ice).bumpers) {
    ctx.beginPath();
    ctx.arc(mapX(bumper.x), mapY(bumper.y), 5, 0, Math.PI * 2);
    ctx.fillStyle = '#ff8500';
    ctx.fill();
    ctx.strokeStyle = '#8a3c00';
    ctx.lineWidth = 1.5;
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

function menuButton(ctx, button, label, sub, selected, accent = '#d7263d', fontSize = 19) {
  ctx.fillStyle = selected ? accent : 'rgba(16,38,60,0.88)';
  roundRect(ctx, button.x, button.y, button.w, button.h, 14);
  ctx.fill();
  ctx.strokeStyle = selected ? '#ffd166' : 'rgba(140,190,230,0.45)';
  ctx.lineWidth = selected ? 3 : 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${fontSize}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(label, button.x + button.w / 2, button.y + (sub ? 27 : button.h / 2 + 7));
  if (sub) {
    ctx.fillStyle = selected ? '#ffe3e8' : '#9fc3dd';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(sub, button.x + button.w / 2, button.y + 47);
  }
}

function drawPuzzleHud(ctx, state) {
  const puzzle = PUZZLES[state.puzzleIndex];
  panel(ctx, 28, 92, 300, 330);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.fillText('SHOT PUZZLES', 52, 132);
  ctx.fillStyle = '#eef7fc';
  ctx.font = '900 25px system-ui, sans-serif';
  wrapText(ctx, `${state.puzzleIndex + 1}. ${puzzle.title}`, 52, 172, 252, 30);
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 30px system-ui, sans-serif';
  const earned = state.puzzleStars[puzzle.id] || 0;
  ctx.fillText('★★★'.slice(0, earned) + '☆☆☆'.slice(0, 3 - earned), 52, 238);
  ctx.fillStyle = '#cfe6f2';
  ctx.font = '600 16px system-ui, sans-serif';
  wrapText(ctx, puzzle.goal, 52, 272, 252, 22);
  ctx.fillStyle = '#9fc3dd';
  ctx.font = '700 15px system-ui, sans-serif';
  wrapText(ctx, `Hint: ${puzzle.hint}`, 52, 340, 252, 21);
  const total = PUZZLES.reduce((sum, p) => sum + (state.puzzleStars[p.id] || 0), 0);
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText(`Total stars ${total} / ${PUZZLES.length * 3}`, 52, 408);
}

// Broadcast lower-third: LIVE badge + the commentator's line.
function drawCommentary(ctx, state) {
  if (!state.commentary || state.commentaryT <= 0 || ['title', 'storySelect', 'storyCard', 'storyResult'].includes(state.phase)) return;
  const alpha = Math.min(1, state.commentaryT / 0.8);
  ctx.globalAlpha = alpha;
  const x = 400;
  const y = VIEW.height - 58;
  const w = 660;
  ctx.fillStyle = 'rgba(8,18,32,0.88)';
  roundRect(ctx, x, y, w, 46, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#d7263d';
  roundRect(ctx, x + 10, y + 10, 58, 26, 7);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LIVE', x + 39, y + 28);
  ctx.fillStyle = '#eef7fc';
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.textAlign = 'left';
  // Shrink to fit one line; the ticker never wraps.
  let text = state.commentary;
  while (ctx.measureText(text).width > w - 92 && text.length > 10) text = text.slice(0, -2);
  if (text !== state.commentary) text = `${text.trim()}…`;
  ctx.fillText(text, x + 80, y + 29);
  ctx.globalAlpha = 1;
}

// Achievement unlock toast, top centre-right.
function drawToast(ctx, state) {
  if (!state.toast) return;
  const t = state.toast.t;
  const slide = Math.min(1, (4.2 - t) / 0.35, t / 0.5);
  const x = 648;
  const y = 92 - (1 - slide) * 30;
  ctx.globalAlpha = Math.max(0, Math.min(1, slide));
  ctx.fillStyle = 'rgba(58,38,4,0.94)';
  roundRect(ctx, x, y, 404, 74, 14);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('ACHIEVEMENT UNLOCKED', x + 22, y + 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 23px system-ui, sans-serif';
  ctx.fillText(state.toast.label, x + 22, y + 56);
  ctx.fillStyle = '#ffe3a3';
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(state.toast.desc, x + 382, y + 28);
  ctx.globalAlpha = 1;
}

function drawPuzzleSelect(ctx, state) {
  ctx.fillStyle = 'rgba(8,18,32,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillText('SHOT PUZZLES', VIEW.centreX, 104);
  const total = PUZZLES.reduce((sum, p) => sum + (state.puzzleStars[p.id] || 0), 0);
  ctx.fillStyle = '#eef7fc';
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.fillText(`Eight endgames. One or two stones. ${total} / ${PUZZLES.length * 3} stars earned.`, VIEW.centreX, 142);
  for (const button of puzzleButtons(state)) {
    if (button.action === 'menu') {
      menuButton(ctx, button, 'BACK TO MENU', '', false, '#1d6fd1');
      continue;
    }
    const puzzle = PUZZLES[button.value];
    const earned = state.puzzleStars[puzzle.id] || 0;
    ctx.fillStyle = earned === 3 ? 'rgba(74,54,6,0.92)' : 'rgba(16,38,60,0.92)';
    roundRect(ctx, button.x, button.y, button.w, button.h, 16);
    ctx.fill();
    ctx.strokeStyle = earned === 3 ? '#ffd166' : 'rgba(140,190,230,0.5)';
    ctx.lineWidth = earned === 3 ? 3 : 2;
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#9fc3dd';
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.fillText(`PUZZLE ${button.value + 1} · ${puzzle.throws} STONE${puzzle.throws > 1 ? 'S' : ''}`, button.x + 18, button.y + 32);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 21px system-ui, sans-serif';
    wrapText(ctx, puzzle.title, button.x + 18, button.y + 62, button.w - 36, 25);
    ctx.fillStyle = '#cfe6f2';
    ctx.font = '600 14px system-ui, sans-serif';
    wrapText(ctx, puzzle.goal, button.x + 18, button.y + 104, button.w - 36, 19);
    ctx.fillStyle = '#ffd166';
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.fillText('★★★'.slice(0, earned) + '☆☆☆'.slice(0, 3 - earned), button.x + 18, button.y + button.h - 16);
  }
}

function drawPuzzleResult(ctx, state) {
  const puzzle = PUZZLES[state.puzzleIndex];
  const result = state.puzzleResult || { stars: 0, verdict: '' };
  ctx.fillStyle = 'rgba(8,18,32,0.52)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const t = Math.min(1, (state.bannerT || 0) / 0.45);
  const ease = 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
  ctx.save();
  ctx.translate(VIEW.centreX, 240);
  ctx.scale(0.7 + 0.3 * ease, 0.7 + 0.3 * ease);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.fillText('★★★'.slice(0, result.stars) + '☆☆☆'.slice(0, 3 - result.stars), 0, 0);
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 38px system-ui, sans-serif';
  ctx.fillText(result.stars === 3 ? 'PERFECT!' : result.stars > 0 ? 'SOLVED!' : 'NOT THIS TIME', VIEW.centreX, 318);
  panel(ctx, VIEW.centreX - 420, 342, 840, 92);
  ctx.fillStyle = '#eef7fc';
  ctx.font = '700 23px system-ui, sans-serif';
  wrapTextCentred(ctx, `${puzzle.title} — ${result.verdict}`, VIEW.centreX, 382, 780, 30);
  const labels = { retry: '↻  RETRY', nextPuzzle: 'NEXT PUZZLE  ▶', puzzleList: 'ALL PUZZLES' };
  for (const button of puzzleButtons(state)) {
    menuButton(ctx, button, labels[button.action], '', button.action === 'nextPuzzle');
  }
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(8,18,32,0.58)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText('BUTTON & BROOM', VIEW.centreX, 108);
  ctx.fillStyle = '#eef7fc';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillText('Aim it. Curl it. Sweep it home. Closest stone to the button scores.', VIEW.centreX, 144);
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillStyle = '#cfe6f2';
  ctx.fillText('MOUSE aim · Q/E turn · HOLD + RELEASE throw · WIGGLE to sweep', VIEW.centreX, 176);
  ctx.fillText('Six modes · a 500-year story · fresh ice every end · live commentary', VIEW.centreX, 202);

  const buttons = menuButtons(state);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fc3dd';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText('MODE  (keys 1-6)', VIEW.centreX - 514, 238);
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillText('RIVAL DIFFICULTY', VIEW.centreX - 330, 396);
  ctx.fillText('ENDS:', VIEW.centreX + 28, 487);
  for (const button of buttons) {
    if (button.action === 'mode' && button.value === 'story') {
      // Flagship banner: gold era strip, years, story progress.
      const progress = storyProgress(state.storyStars || {});
      const selected = state.mode === 'story';
      const grad = ctx.createLinearGradient(button.x, 0, button.x + button.w, 0);
      grad.addColorStop(0, selected ? '#8a5a10' : 'rgba(74,54,6,0.92)');
      grad.addColorStop(0.5, selected ? '#c98a1b' : 'rgba(96,70,10,0.92)');
      grad.addColorStop(1, selected ? '#8a5a10' : 'rgba(74,54,6,0.92)');
      ctx.fillStyle = grad;
      roundRect(ctx, button.x, button.y, button.w, button.h, 14);
      ctx.fill();
      ctx.strokeStyle = selected ? '#ffe9a8' : 'rgba(255,209,102,0.65)';
      ctx.lineWidth = selected ? 3 : 2;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff6dd';
      ctx.font = '900 27px system-ui, sans-serif';
      ctx.fillText('★ 500 YEARS ON ICE · 冰上五百年 ★', button.x + button.w / 2, button.y + 30);
      ctx.fillStyle = '#ffe3a3';
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.fillText(`STORY MODE · 1511 → 2022 · 10 chapters · EN/中文 · ${progress.done}/10 eras · ${progress.total}/${progress.max} stars`,
        button.x + button.w / 2, button.y + 52);
    } else if (button.action === 'mode') {
      menuButton(ctx, button, MODES[button.value].label, MODES[button.value].blurb, state.mode === button.value, '#d7263d', 16);
    } else if (button.action === 'difficulty') {
      const dimmed = state.mode !== 'ai' && state.mode !== 'crazy';
      ctx.globalAlpha = dimmed ? 0.45 : 1;
      menuButton(ctx, button, DIFFICULTIES[button.value].label, '', state.difficulty === button.value, '#1d6fd1');
      ctx.globalAlpha = 1;
    } else if (button.action === 'ends') {
      const dimmed = !['ai', 'crazy', 'duo'].includes(state.mode);
      ctx.globalAlpha = dimmed ? 0.45 : 1;
      menuButton(ctx, button, String(button.value), '', state.endsTotal === button.value, '#1d6fd1');
      ctx.globalAlpha = 1;
    } else if (button.action === 'tutorial') {
      menuButton(ctx, button, 'HOW TO PLAY', '', false, '#1d6fd1');
    } else if (button.action === 'play') {
      const pulse = 1 + Math.sin(state.time * 3.2) * 0.015;
      ctx.save();
      ctx.translate(button.x + button.w / 2, button.y + button.h / 2);
      ctx.scale(pulse, pulse);
      ctx.translate(-button.w / 2, -button.h / 2);
      menuButton(ctx, { ...button, x: 0, y: 0 }, '▶  PLAY', '', true);
      ctx.restore();
    }
  }
  const stars = PUZZLES.reduce((sum, p) => sum + ((state.puzzleStars || {})[p.id] || 0), 0);
  const unlocked = ACHIEVEMENTS.filter((a) => (state.achievements || {})[a.id]).length;
  ctx.fillStyle = '#ffd166';
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const story = storyProgress(state.storyStars || {});
  ctx.fillText(`Story ${story.done}/10 eras · ${story.total}/${story.max} stars · Puzzle stars ${stars}/${PUZZLES.length * 3} · Achievements ${unlocked}/${ACHIEVEMENTS.length}`
    + (state.bestChallenge > 0 ? ` · Challenge best ${state.bestChallenge}` : ''), VIEW.centreX, 626);
}

function drawBanner(ctx, state) {
  ctx.fillStyle = 'rgba(8,18,32,0.52)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Entrance: title scales in with a slight overshoot.
  const t = Math.min(1, (state.bannerT || 0) / 0.45);
  const ease = 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
  ctx.save();
  ctx.translate(VIEW.centreX, 292);
  ctx.scale(0.7 + 0.3 * ease, 0.7 + 0.3 * ease);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 60px system-ui, sans-serif';
  ctx.fillText(state.bannerTitle || '', 0, 0);
  ctx.restore();
  panel(ctx, VIEW.centreX - 330, 318, 660, state.mode === 'challenge' ? 64 : 132);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#eef7fc';
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillText(state.bannerText || '', VIEW.centreX, 352);
  // Per-end table on the banner too.
  if (state.mode !== 'challenge' && state.endScores.length) {
    ctx.font = '700 17px system-ui, sans-serif';
    const startX = VIEW.centreX - (state.endsTotal * 44) / 2;
    for (let e = 0; e < state.endsTotal; e++) {
      const x = startX + e * 44 + 22;
      const rec = state.endScores[e];
      ctx.fillStyle = '#9fc3dd';
      ctx.fillText(String(e + 1), x, 392);
      ctx.fillStyle = '#ff8fa0';
      ctx.fillText(rec ? String(rec.red) : '·', x, 416);
      ctx.fillStyle = '#8fc3ff';
      ctx.fillText(rec ? String(rec.blue) : '·', x, 440);
    }
  }
  const button = bannerButton(state);
  menuButton(ctx, button,
    state.phase === 'matchEnd' ? 'BACK TO MENU  (R = REMATCH)' : 'NEXT END  ▶', '', true);
}

const TUTORIAL_STEPS = [
  ['1 · AIM & TURN', 'Move the mouse to lean the dotted line. Press Q / E (or tap the top corners on touch) to choose the turn — the stone curls that way, bending late as it slows. The ring shows where it would rest with no sweeping.'],
  ['2 · SET THE WEIGHT', 'Hold the mouse (or finger) and release to throw. The WEIGHT meter is marked like a skip calls it: HOG, GUARD, HOUSE, BUTTON, THROUGH. Too light and the stone is hogged out; too heavy and it sails through.'],
  ['3 · SWEEP!', 'While your stone slides, hold and wiggle fast. Sweeping melts the pebble: the stone runs farther AND straighter. Sweep to carry a draw home, or to hold the line past a guard.'],
  ['4 · SCORE', 'Only the team with the closest stone scores — one point per stone closer than the rival\'s best. The hammer throws last; win the end and you give the hammer up. Blank an end to keep it.'],
];

function drawTutorial(ctx, state) {
  ctx.fillStyle = 'rgba(6,14,26,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 760;
  const h = 380;
  const x = VIEW.centreX - w / 2;
  const y = 150;
  panel(ctx, x, y, w, h);
  const [title, body] = TUTORIAL_STEPS[Math.min(state.tutorialStep, TUTORIAL_STEPS.length - 1)];
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 36px system-ui, sans-serif';
  ctx.fillText(title, VIEW.centreX, y + 74);
  ctx.fillStyle = '#eef7fc';
  ctx.font = '600 21px system-ui, sans-serif';
  wrapTextCentred(ctx, body, VIEW.centreX, y + 140, w - 110, 32);
  // Progress dots.
  for (let i = 0; i < TUTORIAL_STEPS.length; i++) {
    ctx.beginPath();
    ctx.arc(VIEW.centreX - 45 + i * 30, y + h - 84, 7, 0, Math.PI * 2);
    ctx.fillStyle = i === state.tutorialStep ? '#ffd166' : 'rgba(160,190,215,0.4)';
    ctx.fill();
  }
  ctx.fillStyle = '#9fc3dd';
  ctx.font = '800 18px system-ui, sans-serif';
  ctx.fillText(state.tutorialStep >= TUTORIAL_STEPS.length - 1 ? 'CLICK TO PLAY' : 'CLICK FOR NEXT  ▶', VIEW.centreX, y + h - 34);
}

function wrapTextCentred(ctx, text, cx, y, maxWidth, lineHeight) {
  const lines = wrapLines(ctx, text, maxWidth);
  lines.forEach((line, i) => ctx.fillText(line, cx, y + i * lineHeight));
  return y + lines.length * lineHeight;
}

function drawPaused(ctx, state) {
  ctx.fillStyle = 'rgba(6,14,26,0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 56px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW.centreX, 320);
  ctx.fillStyle = '#eef7fc';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillText('P / Esc resume · R restart · M menu · H how to play', VIEW.centreX, 372);
  void state;
}

// ---- Story Mode screens ---------------------------------------------------
function drawLangToggle(ctx, state, button) {
  ctx.fillStyle = 'rgba(16,38,60,0.92)';
  roundRect(ctx, button.x, button.y, button.w, button.h, 12);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.fillStyle = state.storyLang === 'en' ? '#ffd166' : '#9fc3dd';
  ctx.fillText('EN', button.x + 34, button.y + 28);
  ctx.fillStyle = '#9fc3dd';
  ctx.fillText('/', button.x + button.w / 2, button.y + 28);
  ctx.fillStyle = state.storyLang === 'zh' ? '#ffd166' : '#9fc3dd';
  ctx.fillText('中文', button.x + button.w - 36, button.y + 28);
}

// Small gold pill marking judge-preview screens.
function drawPreviewBadge(ctx, x, y) {
  ctx.save();
  ctx.fillStyle = 'rgba(138,90,0,0.95)';
  roundRect(ctx, x, y, 212, 34, 17);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9b0';
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.fillText(STORY_TEXT.previewBadge, x + 106, y + 22);
  ctx.restore();
}

function drawStorySelect(ctx, state) {
  const lang = state.storyLang;
  ctx.fillStyle = 'rgba(8,18,32,0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 50px system-ui, sans-serif';
  ctx.fillText(lang === 'zh' ? '冰上五百年' : '500 YEARS ON ICE', VIEW.centreX, 84);
  const progress = storyProgress(state.storyStars || {});
  ctx.fillStyle = state.storyPreview ? '#ffd166' : '#eef7fc';
  ctx.font = '700 19px system-ui, sans-serif';
  const sub = state.storyPreview ? STORY_TEXT.previewSelectSub[lang] : STORY_TEXT.selectSub[lang];
  ctx.fillText(`${sub}  ·  ${progress.done}/10 · ★ ${progress.total}/${progress.max}`, VIEW.centreX, 120);
  // Timeline spine behind the cards.
  ctx.strokeStyle = 'rgba(255,209,102,0.4)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(86, 254);
  ctx.lineTo(1194, 254);
  ctx.moveTo(86, 442);
  ctx.lineTo(1194, 442);
  ctx.stroke();
  for (const button of storyButtons(state)) {
    if (button.action === 'lang') { drawLangToggle(ctx, state, button); continue; }
    if (button.action === 'menu') {
      menuButton(ctx, button, STORY_TEXT.menu[lang], '', false, '#1d6fd1');
      continue;
    }
    if (button.action === 'preview') {
      // Judge preview toggle: gold when on, outlined when off,
      // always bilingual so anyone can spot it.
      menuButton(ctx, button,
        state.storyPreview ? STORY_TEXT.previewOn : STORY_TEXT.previewAll,
        STORY_TEXT.previewSub[lang], Boolean(state.storyPreview), '#8a5a00', 20);
      continue;
    }
    const chapter = CHAPTERS[button.value];
    const earned = (state.storyStars || {})[chapter.id] || 0;
    const unlocked = chapterUnlocked(button.value, state.storyStars || {});
    const enterable = chapterEnterable(button.value, state.storyStars || {}, state.storyPreview);
    const previewOnly = isPreviewOnlyRun(button.value, state.storyStars || {}, state.storyPreview);
    ctx.fillStyle = earned === 3 ? 'rgba(74,54,6,0.95)' : 'rgba(16,38,60,0.95)';
    roundRect(ctx, button.x, button.y, button.w, button.h, 14);
    ctx.fill();
    ctx.strokeStyle = earned > 0 ? '#ffd166' : 'rgba(140,190,230,0.5)';
    ctx.lineWidth = earned > 0 ? 3 : 2;
    ctx.stroke();
    // Era strip.
    ctx.fillStyle = chapter.palette.accent;
    roundRect(ctx, button.x, button.y, button.w, 10, 5);
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = chapter.palette.accent;
    ctx.font = '900 27px system-ui, sans-serif';
    ctx.fillText(chapter.year, button.x + 16, button.y + 44);
    ctx.fillStyle = '#9fc3dd';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText(chapter.place[lang], button.x + 16, button.y + 66);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 19px system-ui, sans-serif';
    wrapText(ctx, chapter.title[lang], button.x + 16, button.y + 94, button.w - 32, 23);
    if (enterable) {
      const shortSkill = chapter.skill[lang].split(/[:：&]/)[0].trim();
      ctx.fillStyle = '#cfe6f2';
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.fillText(`${STORY_TEXT.teaches[lang]}: ${shortSkill}`, button.x + 16, button.y + 134);
      ctx.fillStyle = '#ffd166';
      ctx.font = '900 24px system-ui, sans-serif';
      ctx.fillText('★★★'.slice(0, earned) + '☆☆☆'.slice(0, 3 - earned), button.x + 16, button.y + button.h - 14);
      if (previewOnly) {
        // Open for preview, but not yet earned: gold eye pill.
        ctx.fillStyle = 'rgba(138,90,0,0.95)';
        roundRect(ctx, button.x + button.w - 104, button.y + button.h - 38, 92, 26, 13);
        ctx.fill();
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffe9b0';
        ctx.font = '900 13px system-ui, sans-serif';
        ctx.fillText(`👁 ${STORY_TEXT.previewCard[lang]}`, button.x + button.w - 58, button.y + button.h - 20);
        ctx.textAlign = 'left';
      }
    }
    if (!enterable) {
      ctx.fillStyle = 'rgba(8,16,28,0.72)';
      roundRect(ctx, button.x, button.y, button.w, button.h, 14);
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#cfe6f2';
      ctx.font = '900 30px system-ui, sans-serif';
      ctx.fillText('🔒', button.x + button.w / 2, button.y + 92);
      ctx.font = '800 15px system-ui, sans-serif';
      ctx.fillText(STORY_TEXT.locked[lang], button.x + button.w / 2, button.y + 122);
    }
  }
}

function drawStoryCard(ctx, state) {
  const lang = state.storyLang;
  const chapter = CHAPTERS[state.storyIndex];
  ctx.fillStyle = 'rgba(8,18,32,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const x = 200;
  const y = 70;
  const w = 880;
  const h = 580;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = chapter.palette.accent;
  roundRect(ctx, x, y, w, 12, 6);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = chapter.palette.accent;
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText(chapter.year, x + 40, y + 66);
  ctx.fillStyle = '#9fc3dd';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText(`${chapter.place[lang]} · ${lang === 'zh' ? `第 ${state.storyIndex + 1} / 10 章` : `CHAPTER ${state.storyIndex + 1} / 10`}`, x + 40, y + 94);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 38px system-ui, sans-serif';
  ctx.fillText(chapter.title[lang], x + 40, y + 136);
  if (state.storyPreview) drawPreviewBadge(ctx, x + w - 372, y + 18);
  ctx.fillStyle = '#eef7fc';
  ctx.font = '600 19px system-ui, sans-serif';
  let cursor = wrapText(ctx, chapter.story[lang], x + 40, y + 170, w - 80, 26);
  cursor += 10;
  ctx.fillStyle = chapter.palette.accent;
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.fillText(STORY_TEXT.why[lang], x + 40, cursor);
  ctx.fillStyle = '#cfe6f2';
  ctx.font = '600 17px system-ui, sans-serif';
  cursor = wrapText(ctx, chapter.why[lang], x + 40, cursor + 24, w - 80, 23);
  // Objective box.
  const boxY = Math.max(cursor + 14, y + 428);
  ctx.fillStyle = 'rgba(255,209,102,0.12)';
  roundRect(ctx, x + 32, boxY, w - 64, 84, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.fillText(`${STORY_TEXT.objective[lang]} · ${chapter.constraint[lang]}`, x + 52, boxY + 26);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 17px system-ui, sans-serif';
  wrapText(ctx, chapter.objective[lang], x + 52, boxY + 50, w - 104, 21);
  ctx.fillStyle = '#9fc3dd';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText(`${STORY_TEXT.teaches[lang]}: ${chapter.skill[lang]}`, x + 40, boxY - 14);
  for (const button of storyButtons(state)) {
    if (button.action === 'lang') drawLangToggle(ctx, state, button);
    else if (button.action === 'begin') menuButton(ctx, button, STORY_TEXT.begin[lang], '', true, '#c98a1b', 22);
    else if (button.action === 'timeline') menuButton(ctx, button, STORY_TEXT.timeline[lang], '', false, '#1d6fd1', 19);
  }
}

function drawStoryResult(ctx, state) {
  const lang = state.storyLang;
  const chapter = CHAPTERS[state.storyIndex];
  const result = state.storyResult || { stars: 0, verdict: { en: '', zh: '' } };
  const isFinal = state.storyIndex === CHAPTERS.length - 1;
  const progress = storyProgress(state.storyStars || {});
  ctx.fillStyle = 'rgba(8,18,32,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const t = Math.min(1, (state.bannerT || 0) / 0.45);
  const ease = 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
  ctx.save();
  ctx.translate(VIEW.centreX, 118);
  ctx.scale(0.7 + 0.3 * ease, 0.7 + 0.3 * ease);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 72px system-ui, sans-serif';
  ctx.fillText('★★★'.slice(0, result.stars) + '☆☆☆'.slice(0, 3 - result.stars), 0, 0);
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 36px system-ui, sans-serif';
  const headline = isFinal && result.stars > 0
    ? STORY_TEXT.complete[lang]
    : `${chapter.year} · ${chapter.title[lang]}`;
  ctx.fillText(headline, VIEW.centreX, 182);
  ctx.fillStyle = '#9fc3dd';
  ctx.font = '700 17px system-ui, sans-serif';
  const previewNote = result.previewOnly ? `  ·  ${STORY_TEXT.previewNoSave[lang]}` : '';
  ctx.fillStyle = result.previewOnly ? '#ffd166' : '#9fc3dd';
  ctx.fillText(`${progress.done}/10 ${lang === 'zh' ? '个时代' : 'eras'} · ★ ${progress.total}/${progress.max}${previewNote}`, VIEW.centreX, 212);
  panel(ctx, VIEW.centreX - 440, 232, 880, 78);
  ctx.fillStyle = '#eef7fc';
  ctx.font = '700 21px system-ui, sans-serif';
  wrapTextCentred(ctx, result.verdict[lang], VIEW.centreX, 266, 800, 27);
  if (result.stars > 0) {
    panel(ctx, VIEW.centreX - 440, 326, 880, 92);
    ctx.fillStyle = chapter.palette.accent;
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.fillText(STORY_TEXT.factUnlocked[lang], VIEW.centreX, 354);
    ctx.fillStyle = '#cfe6f2';
    ctx.font = '600 18px system-ui, sans-serif';
    wrapTextCentred(ctx, chapter.fact[lang], VIEW.centreX, 384, 800, 24);
  }
  if (isFinal && result.stars > 0) {
    // Full timeline recap + the Spirit of Curling.
    panel(ctx, VIEW.centreX - 440, 432, 880, 100);
    ctx.fillStyle = '#ffd166';
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.fillText(CHAPTERS.map((c) => c.year).join('  →  '), VIEW.centreX, 464);
    ctx.fillStyle = '#eef7fc';
    ctx.font = '700 17px system-ui, sans-serif';
    wrapTextCentred(ctx, STORY_TEXT.spirit[lang], VIEW.centreX, 496, 800, 23);
  }
  for (const button of storyButtons(state)) {
    if (button.action === 'lang') drawLangToggle(ctx, state, button);
    else if (button.action === 'retryChapter') menuButton(ctx, button, STORY_TEXT.retry[lang], '', result.stars === 0, '#c98a1b', 20);
    else if (button.action === 'nextChapter') menuButton(ctx, button, STORY_TEXT.next[lang], '', true, '#c98a1b', 20);
    else if (button.action === 'timeline') menuButton(ctx, button, STORY_TEXT.timeline[lang], '', false, '#1d6fd1', 20);
  }
}

function drawStoryHud(ctx, state) {
  const lang = state.storyLang;
  const chapter = CHAPTERS[state.storyIndex];
  panel(ctx, 28, 92, 300, 330);
  ctx.textAlign = 'left';
  ctx.fillStyle = chapter.palette.accent;
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText(chapter.year, 52, 136);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 21px system-ui, sans-serif';
  let cursor = wrapText(ctx, chapter.title[lang], 52, 168, 252, 26);
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 26px system-ui, sans-serif';
  const earned = (state.storyStars || {})[chapter.id] || 0;
  ctx.fillText('★★★'.slice(0, earned) + '☆☆☆'.slice(0, 3 - earned), 52, cursor + 22);
  ctx.fillStyle = '#cfe6f2';
  ctx.font = '600 15px system-ui, sans-serif';
  cursor = wrapText(ctx, chapter.objective[lang], 52, cursor + 54, 252, 20);
  ctx.fillStyle = '#9fc3dd';
  ctx.font = '700 14px system-ui, sans-serif';
  cursor = wrapText(ctx, `${STORY_TEXT.teaches[lang]}: ${chapter.skill[lang]}`, 52, cursor + 14, 252, 19);
  ctx.fillStyle = chapter.sweepScale === 0 ? '#ff8fa0' : '#7fc8a9';
  ctx.font = '900 15px system-ui, sans-serif';
  wrapText(ctx, chapter.constraint[lang], 52, cursor + 16, 252, 20);
  ctx.fillStyle = state.storyPreview ? '#ffd166' : '#9fc3dd';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText(state.storyPreview
    ? `${STORY_TEXT.previewBadge} · L = EN/中文`
    : (lang === 'zh' ? '按 L 切换 EN/中文' : 'Press L for EN/中文'), 52, 408);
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
