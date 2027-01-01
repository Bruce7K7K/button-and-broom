// v5 Story Mode: "500 Years on Ice" — ten chapters that teach the
// history of curling through play. Every chapter is bilingual
// (EN / 中文); the player toggles language on the story screens.
// Facts are kept careful: curling's exact origin is debated, so the
// early chapters say what the evidence shows and what it does not.
import { SHEET } from './config.js';
import { distanceToButton, inHouse } from './physics.js';

const T = SHEET.teeY;
const live = (stones) => stones.filter((s) => !s.out);
const houseOf = (stones, team) => live(stones).filter((s) => s.team === team && inHouse(s));
const closestOf = (stones, team) => houseOf(stones, team)
  .sort((a, b) => distanceToButton(a) - distanceToButton(b))[0] || null;
const tagged = (stones, tag) => stones.find((s) => s.tag === tag);
const thrownReds = (stones) => stones.filter((s) => s.storyThrown && !s.out);
function counting(stones, team) {
  const inPlay = live(stones).filter((s) => inHouse(s))
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
  if (!inPlay.length || inPlay[0].team !== team) return 0;
  let n = 0;
  for (const s of inPlay) { if (s.team !== team) break; n++; }
  return n;
}
const verdict = (stars, en, zh) => ({ stars, verdict: { en, zh } });
// A guard resting between hog line and house, near the centre line.
const hasGuard = (stones, team) => live(stones).some((s) => s.team === team
  && !inHouse(s) && s.y > SHEET.hogY && s.y < T - SHEET.houseRadius + 0.15
  && Math.abs(s.x) <= 1.05);

export const CHAPTERS = [
  {
    id: 'dunblane-1511', year: '1511', throws: 1, sweepScale: 0,
    env: { frictionScale: 1.22, curlScale: 0.75 },
    palette: { bg: '#241a10', accent: '#d9a441', tint: 'rgba(190,140,70,0.20)' },
    place: { en: 'Dunblane, Scotland', zh: '苏格兰 · 邓布兰' },
    title: { en: 'The Stone in the Pond', zh: '池塘里的石壶' },
    story: {
      en: 'A stone carved with the year 1511 was found in a drained pond near Dunblane. It is the oldest curling stone known, now kept in the Stirling Smith Museum. On frozen ponds, players slid rough, flat-bottomed stones toward a mark — no polished granite, no modern broom.',
      zh: '一块刻有“1511”字样的石头在邓布兰附近干涸的池塘中被发现，是已知最古老的冰壶，现藏于斯特林史密斯博物馆。那时人们在结冰的池塘上，把粗糙的平底石头滑向一个标记——没有抛光花岗岩，也没有现代冰刷。',
    },
    why: {
      en: 'It proves a stone-sliding game existed on Scottish ice by 1511 — though nobody can say exactly where or when curling began.',
      zh: '它证明 1511 年苏格兰冰面上已有滑石游戏——但冰壶确切的起源地与年份，至今无人能断言。',
    },
    objective: { en: 'Draw as close to the button as you can. No sweeping — rough pond ice, just your weight.', zh: '尽量把壶投到圆心附近。不能扫冰——粗糙的池塘冰面，只靠你的力度。' },
    skill: { en: 'Weight: how hard to throw', zh: '力度：投多重' },
    hint: { en: 'Slow, rough ice grabs the stone. Throw firmer than button weight.', zh: '粗糙的慢冰会“咬住”壶，要比投圆心的力度再大一点。' },
    constraint: { en: 'NO SWEEPING · ROUGH ICE', zh: '禁止扫冰 · 粗糙冰面' },
    fact: { en: 'Early stones were river stones or roughly shaped “loofies”, sometimes with a finger grip instead of a handle.', zh: '早期的壶是河石或粗加工的“loofies”，有的只有指槽，没有壶柄。' },
    setup: [],
    judge(stones) {
      const mine = closestOf(stones, 'red');
      if (!mine) return verdict(0, 'Short of the house. The pond ice is hungry — throw firmer.', '没进大本营。池塘冰面很“吃力”，再投重一点。');
      const d = distanceToButton(mine);
      if (d <= 0.35) return verdict(3, 'On the mark! Five centuries of curlers nod approvingly.', '正中标记！五百年的冰壶手都为你点头。');
      if (d <= 0.75) return verdict(2, 'Close to the mark — fine weight on rough ice.', '很接近标记了——粗糙冰面上难得的力度。');
      if (d <= 1.35) return verdict(1, 'In the rings. The game is born; the touch will come.', '进了圆圈。游戏诞生了，手感会慢慢来。');
      return verdict(0, 'In the house, but far from the mark. Softer.', '进了大本营，但离标记太远。轻一点。');
    },
  },
  {
    id: 'paisley-1540', year: '1540', throws: 1, sweepScale: 0.3,
    env: { frictionScale: 1.12, curlScale: 1.1 },
    palette: { bg: '#1d1a12', accent: '#c8b06a', tint: 'rgba(200,176,106,0.16)' },
    place: { en: 'Paisley, Scotland', zh: '苏格兰 · 佩斯利' },
    title: { en: 'The Monks’ Challenge', zh: '修道士的挑战' },
    story: {
      en: 'In 1540 the notary John McQuhin recorded a challenge on the ice between John Sclater, a monk of Paisley Abbey, and Gavin Hamilton. It is the earliest written record of the game. Around the same years, Bruegel painted similar stone-sliding in the Low Countries — so the origin is still debated.',
      zh: '1540 年，公证人约翰·麦克奎恩记录了佩斯利修道院修士约翰·斯克莱特与贾文·汉密尔顿的一场冰上挑战，这是冰壶最早的文字记录。几乎同时，勃鲁盖尔的画中也出现了低地国家的类似滑石游戏——所以起源仍有争议。',
    },
    why: {
      en: 'The game was established enough to be worth a formal, notarised challenge — and the word “curling” first appears in print in 1620.',
      zh: '这项游戏已经成熟到值得正式下战书、请公证人记录——而“curling”一词 1620 年首次见于印刷品。',
    },
    objective: { en: 'A guard blocks the centre. Curl around it and become shot rock. Sweeping is weak in this era.', zh: '一颗守卫壶挡住中线。绕过它，成为最接近圆心的壶。这个年代扫冰作用很弱。' },
    skill: { en: 'Line & curl: choosing the turn', zh: '线路与弯曲：选择旋转方向' },
    hint: { en: 'Aim wide, let the turn bend it back late. Q/E picks the curl direction.', zh: '瞄宽一点，让旋转在末段把壶弯回来。Q/E 选择弯曲方向。' },
    constraint: { en: 'WEAK SWEEPING', zh: '扫冰作用微弱' },
    fact: { en: 'Curling is also called “the roaring game”, from the sound of granite rumbling over pebbled ice.', zh: '冰壶也叫“咆哮的游戏”，源于花岗岩在颗粒冰面上滑行的轰鸣声。' },
    setup: [
      { team: 'blue', x: 0, y: T - 2.7, tag: 'guard' },
      { team: 'blue', x: 0.25, y: T + 0.3, tag: 'shot' },
    ],
    judge(stones) {
      const guard = tagged(stones, 'guard');
      const guardMoved = Math.hypot(guard.x, guard.y - (T - 2.7)) > 0.25;
      const mine = closestOf(stones, 'red');
      if (counting(stones, 'red') > 0 && mine && distanceToButton(mine) <= 0.45 && !guardMoved) {
        return verdict(3, 'Around the guard and onto the button. The monks applaud.', '绕过守卫、正落圆心。修道士们鼓掌了。');
      }
      if (counting(stones, 'red') > 0) return verdict(2, 'Shot rock is yours — the curl did the work.', '最接近圆心的是你的壶——弯曲立功了。');
      if (mine) return verdict(1, 'In the house, but blue still counts. Bend it more.', '进了大本营，但蓝壶仍领先。再弯一点。');
      return verdict(0, 'The guard wins. Wider line, more turn.', '守卫壶赢了。线路再宽，旋转再多。');
    },
  },
  {
    id: 'clubs-1838', year: '1716–1838', throws: 2, sweepScale: 0.55,
    env: { frictionScale: 1.05, curlScale: 1 },
    palette: { bg: '#141c2a', accent: '#8fb8dd', tint: 'rgba(120,160,210,0.13)' },
    place: { en: 'Kilsyth & Edinburgh, Scotland', zh: '苏格兰 · 基尔西斯与爱丁堡' },
    title: { en: 'Clubs & Rules', zh: '俱乐部与规则' },
    story: {
      en: 'Kilsyth Curling Club, founded in 1716, claims to be the world’s oldest. In 1838 the Grand Caledonian Curling Club in Edinburgh adopted the first standard Rules in Curling. Queen Victoria saw the game in 1842, and in 1843 the club became “Royal”.',
      zh: '1716 年成立的基尔西斯冰壶俱乐部自称世界最古老。1838 年，爱丁堡的大喀里多尼亚冰壶俱乐部制定了首套统一规则。1842 年维多利亚女王观看了冰壶，1843 年该俱乐部获赐“皇家”称号。',
    },
    why: {
      en: 'Scotland turned a pond pastime into a governed sport: clubs, written rules, four players a side — the shape of the modern game.',
      zh: '苏格兰把池塘游戏变成了有组织的运动：俱乐部、成文规则、每队四人——现代冰壶的雏形就此形成。',
    },
    objective: { en: 'Two stones: first place a guard, then draw behind it to take shot rock. Protect what you build.', zh: '两颗壶：先放一颗守卫壶，再投到它后面抢占圆心。守住你建起的局面。' },
    skill: { en: 'Guards: building an end', zh: '守卫壶：经营一局' },
    hint: { en: 'Stone 1: guard weight, centre line. Stone 2: curl around your own guard.', zh: '第一壶：守卫力度、中线。第二壶：绕过自己的守卫壶。' },
    constraint: { en: 'BUILD, THEN DRAW', zh: '先建守卫，再投营' },
    fact: { en: 'The Royal Caledonian Curling Club is still called the “Mother Club of Curling”.', zh: '皇家喀里多尼亚冰壶俱乐部至今仍被称为“冰壶之母俱乐部”。' },
    setup: [{ team: 'blue', x: 0.3, y: T + 0.35, tag: 'shot' }],
    judge(stones) {
      const guard = hasGuard(stones, 'red');
      const shot = counting(stones, 'red') > 0;
      if (guard && shot) return verdict(3, 'Guard up, shot rock buried behind it. Textbook end-building.', '守卫就位，圆心壶藏在后面。教科书式的经营。');
      if (shot) return verdict(2, 'Shot rock taken — but no guard protects it.', '抢到了圆心——但没有守卫保护它。');
      if (guard && closestOf(stones, 'red')) return verdict(1, 'Guard placed and a stone in the house. Nearly there.', '守卫放好了，也有一壶进营。差一点。');
      if (guard) return verdict(1, 'A fine guard, but blue still counts. Draw behind it.', '守卫不错，但蓝壶仍领先。投到它后面去。');
      return verdict(0, 'No guard, no shot rock. Build first, then draw.', '既无守卫也无圆心。先建，再投。');
    },
  },
  {
    id: 'atlantic-1807', year: '1807', throws: 1, sweepScale: 1,
    env: { frictionScale: 1, curlScale: 1 },
    palette: { bg: '#0d2233', accent: '#4fc3d9', tint: 'rgba(80,190,220,0.12)' },
    place: { en: 'Montreal, Canada', zh: '加拿大 · 蒙特利尔' },
    title: { en: 'Across the Atlantic', zh: '漂洋过海' },
    story: {
      en: 'Scottish emigrants carried curling across the Atlantic. The Royal Montreal Curling Club, founded in 1807, was North America’s first — and Canada became the sport’s great stronghold. The stones themselves stayed Scottish: Olympic granite still comes from Ailsa Craig, a tiny island off Ayrshire.',
      zh: '苏格兰移民把冰壶带过大西洋。1807 年成立的皇家蒙特利尔冰壶俱乐部是北美第一家——加拿大成为这项运动的大本营。而冰壶本身仍是苏格兰的：奥运冰壶的花岗岩至今来自艾尔郡外海的小岛艾尔莎克雷格。',
    },
    why: {
      en: 'A regional game became an international one — and sweeping grew into a real skill: brush hard and the stone runs farther and straighter.',
      zh: '地方游戏走向了世界——扫冰也成为真本事：刷得越用力，壶滑得越远、越直。',
    },
    objective: { en: 'Sweeping is unlocked. Take out the blue stone on the button — and stay in the house.', zh: '扫冰解锁。把圆心上的蓝壶击出——并让自己的壶留在大本营。' },
    skill: { en: 'Sweeping & the take-out', zh: '扫冰与击出' },
    hint: { en: 'Hitting weight, nose hit. Wiggle hard to sweep it home.', zh: '击打力度，正面命中。用力晃动扫冰把它送到位。' },
    constraint: { en: 'SWEEPING UNLOCKED', zh: '扫冰已解锁' },
    fact: { en: 'A competition stone weighs about 19 kg — and its running band is blue hone granite from Ailsa Craig.', zh: '一颗比赛冰壶重约 19 公斤——它的滑行带是艾尔莎克雷格的蓝磨花岗岩。' },
    setup: [{ team: 'blue', x: 0.1, y: T + 0.15, tag: 'target' }],
    judge(stones) {
      const gone = !inHouse(tagged(stones, 'target'));
      const mine = closestOf(stones, 'red');
      if (gone && mine && distanceToButton(mine) <= 0.61) return verdict(3, 'Cleared out and rolled to shot rock. Montreal approves.', '击出并滚到圆心附近。蒙特利尔为你喝彩。');
      if (gone && mine) return verdict(2, 'Blue gone, you stayed in. Clean take-out.', '蓝壶出局，你留在营内。干净的击出。');
      if (gone) return verdict(1, 'Removed — but you rolled out too. Softer.', '击出了——但你也滚出去了。轻一点。');
      return verdict(0, 'Blue still counts. More weight, straighter line.', '蓝壶还在。再重一点，线路再直一点。');
    },
  },
  {
    id: 'chamonix-1924', year: '1924', throws: 1, sweepScale: 1,
    env: { frictionScale: 0.97, curlScale: 1.05 },
    palette: { bg: '#101c30', accent: '#e8eef7', tint: 'rgba(220,235,255,0.12)' },
    place: { en: 'Chamonix, France', zh: '法国 · 夏蒙尼' },
    title: { en: 'The 82-Year Gold', zh: '迟到 82 年的金牌' },
    story: {
      en: 'Men’s curling was played at the first Winter Olympics in Chamonix in 1924, and Great Britain won. But the event’s official status was only confirmed in 2006 — a gold medal recognised 82 years late, long after the champions had died.',
      zh: '1924 年夏蒙尼首届冬奥会上就有了男子冰壶，英国队夺冠。但该项目直到 2006 年才被追认为正式奥运项目——一枚迟到 82 年才确认的金牌，冠军们早已离世。',
    },
    why: {
      en: 'Curling was there at the birth of the Winter Games, then vanished from the programme for decades. Precision under pressure is its oldest Olympic test.',
      zh: '冰壶见证了冬奥会的诞生，随后却从赛程中消失了几十年。压力下的精准，是它最古老的奥运考题。',
    },
    objective: { en: 'One stone, Olympic pressure: rest as close to the button as you can. Watch your split time.', zh: '一颗壶，奥运压力：尽量停在圆心上。留意你的分段计时。' },
    skill: { en: 'Precision: button weight', zh: '精准：圆心力度' },
    hint: { en: 'Draw weight exactly. Sweep late to carry it the last metre.', zh: '力度恰到好处。末段扫冰，把它送完最后一米。' },
    constraint: { en: 'ONE STONE · NO SECOND CHANCE', zh: '一颗壶 · 没有第二次机会' },
    fact: { en: 'Between 1924 and 1998 curling appeared at the Olympics only as a demonstration sport (1932, 1988, 1992).', zh: '1924 至 1998 年间，冰壶只作为表演项目出现在奥运会上（1932、1988、1992）。' },
    setup: [],
    judge(stones) {
      const mine = closestOf(stones, 'red');
      if (!mine) return verdict(0, 'Out of the house. The 1924 champions shake their heads.', '出了大本营。1924 年的冠军们摇头了。');
      const d = distanceToButton(mine);
      if (d <= 0.22) return verdict(3, 'Dead on the button. Gold-medal weight!', '正中圆心。金牌级的力度！');
      if (d <= 0.45) return verdict(2, 'Snug in the four-foot. A medal stone.', '稳稳停在四英尺圈内。奖牌级的一壶。');
      if (d <= 0.9) return verdict(1, 'Counting, but the button was there for the taking.', '能得分，但圆心本可拿下。');
      return verdict(0, 'In the house, far from glory. Find the weight.', '进了大本营，却离荣耀很远。找准力度。');
    },
  },
  {
    id: 'world-1959', year: '1959–1966', throws: 2, sweepScale: 1,
    env: { frictionScale: 1, curlScale: 1 },
    palette: { bg: '#1a1430', accent: '#b79ced', tint: 'rgba(160,130,230,0.12)' },
    place: { en: 'Scotland & Canada', zh: '苏格兰与加拿大' },
    title: { en: 'The World Stage', zh: '世界舞台' },
    story: {
      en: 'The Scotch Cup of 1959 was the first men’s world championship. In 1966 the International Curling Federation was founded — today’s World Curling. With a world title to chase, tactics sharpened: the hammer, the last stone of the end, became a weapon to plan around.',
      zh: '1959 年的苏格兰威士忌杯是首届男子世锦赛。1966 年国际冰壶联合会成立——即今天的世界冰壶联合会。有了世界冠军可争，战术也精细起来：后手，也就是一局的最后一壶，成了要围绕它布局的武器。',
    },
    why: {
      en: 'Skips stopped playing stone by stone and started playing the scoreboard: with the hammer, one point is a failure — you play for two.',
      zh: '队长们不再一壶一壶地打，而是盯着记分牌打：有后手时只拿 1 分是失败——要冲 2 分。',
    },
    objective: { en: 'You hold the hammer and lie second. Two stones: finish counting two — score the deuce.', zh: '你握有后手，目前第二。两颗壶：最终数出两颗——拿下 2 分。' },
    skill: { en: 'Hammer tactics: play for two', zh: '后手战术：冲 2 分' },
    hint: { en: 'Take out blue first, then draw the second counter.', zh: '先击出蓝壶，再投第二颗得分壶。' },
    constraint: { en: 'HAMMER · DEUCE OR BUST', zh: '后手 · 非 2 分不可' },
    fact: { en: 'Blanking an end on purpose keeps the hammer — sometimes scoring nothing is the smartest play.', zh: '故意打成空局可以保留后手——有时不得分才是最聪明的打法。' },
    setup: [
      { team: 'red', x: -0.75, y: T - 0.45, tag: 'mine' },
      { team: 'blue', x: 0.3, y: T + 0.1, tag: 'shot' },
    ],
    judge(stones) {
      const n = counting(stones, 'red');
      const blueGone = !inHouse(tagged(stones, 'shot'));
      if (n >= 2 && blueGone) return verdict(3, 'Deuce! Blue removed, two reds counting. World class.', '2 分！蓝壶清除，两颗红壶得分。世界级。');
      if (n >= 2) return verdict(2, 'Two counting — the hammer pays off.', '两颗得分——后手兑现了。');
      if (n === 1) return verdict(1, 'One point with the hammer. The deuce slipped away.', '后手只拿 1 分。2 分溜走了。');
      return verdict(0, 'Blue still counts. Clear it, then draw.', '蓝壶仍领先。先清除，再投营。');
    },
  },
  {
    id: 'nagano-1998', year: '1998', throws: 1, sweepScale: 1,
    env: { frictionScale: 0.95, curlScale: 1.08 },
    palette: { bg: '#0e2438', accent: '#7fd4ff', tint: 'rgba(110,200,255,0.13)' },
    place: { en: 'Nagano, Japan', zh: '日本 · 长野' },
    title: { en: 'The Olympic Return', zh: '奥运回归' },
    story: {
      en: 'At Nagano 1998, men’s and women’s curling returned as full Olympic medal events — and television audiences discovered “chess on ice”. Every stone became a move in a longer argument, and stealing points without the hammer became an art.',
      zh: '1998 年长野冬奥会，男女冰壶以正式奖牌项目回归——电视观众发现了“冰上国际象棋”。每一壶都成了长局博弈的一步，没有后手时偷分也成了一门艺术。',
    },
    why: {
      en: 'The modern game is televised, timed and tactical. A freeze — drawing up to touch the shot stone — can steal an end from nowhere.',
      zh: '现代冰壶有转播、有计时、重战术。一记贴壶——投到紧贴对方得分壶——能无中生有偷走一局。',
    },
    objective: { en: 'Blue lies shot. Freeze against it, closer to the button, and steal the end.', zh: '蓝壶领先。贴住它、比它更靠近圆心，偷走这一局。' },
    skill: { en: 'The freeze & the steal', zh: '贴壶与偷分' },
    hint: { en: 'Dead weight. The stone should sigh to a stop touching blue.', zh: '力度要“死”。让壶轻轻叹息着停在蓝壶旁边。' },
    constraint: { en: 'STEAL THE END', zh: '偷走这一局' },
    fact: { en: 'Wheelchair curling joined the Paralympics in 2006 — played with a delivery stick and no sweeping.', zh: '轮椅冰壶 2006 年进入冬残奥会——用投壶杆投壶，不扫冰。' },
    setup: [{ team: 'blue', x: 0.05, y: T + 0.42, tag: 'target' }],
    judge(stones) {
      const target = tagged(stones, 'target');
      const mine = closestOf(stones, 'red');
      if (!mine) return verdict(0, 'No red in the house. Softer — freeze weight.', '红壶没进营。轻一点——贴壶力度。');
      const gap = Math.hypot(mine.x - target.x, mine.y - target.y);
      const closer = distanceToButton(mine) < distanceToButton(target);
      if (closer && gap <= 0.37) return verdict(3, 'Frozen solid and stolen! Nagano erupts.', '贴得严丝合缝，偷分成功！长野沸腾了。');
      if (closer && gap <= 0.55) return verdict(2, 'Snug against it and counting. A lovely steal.', '紧贴着它并得分。漂亮的偷分。');
      if (closer) return verdict(1, 'You count, but there is daylight between you.', '你得分了，但两壶之间还有空隙。');
      return verdict(0, 'Blue still closer. Creep up in front of it.', '蓝壶仍更近。悄悄贴到它前面。');
    },
  },
  {
    id: 'china-2010', year: '2009–2010', throws: 1, sweepScale: 1,
    env: { frictionScale: 1, curlScale: 1 },
    palette: { bg: '#2a0f12', accent: '#e8b13c', tint: 'rgba(215,60,60,0.13)' },
    place: { en: 'Gangneung & Vancouver', zh: '江陵与温哥华' },
    title: { en: 'China Breaks Through', zh: '中国突破' },
    story: {
      en: 'Curling was only introduced to China in 1995; the women’s national team formed in 2003. Six years later they were world champions, and at Vancouver 2010 they beat Switzerland 12–6 — stealing four in the eighth end — to take Olympic bronze.',
      zh: '冰壶 1995 年才引进中国，女子国家队 2003 年才成立。六年后她们成了世界冠军；2010 年温哥华冬奥会，她们 12 比 6 击败瑞士——第八局偷得 4 分——夺得奥运铜牌。',
    },
    why: {
      en: 'A country with almost no curling tradition reached the podium in fifteen years — proof the sport’s map was still being drawn.',
      zh: '一个几乎没有冰壶传统的国家，十五年就站上领奖台——这项运动的版图仍在绘制之中。',
    },
    objective: { en: 'Two blues in the house. One stone, both gone — the double take-out, China-style.', zh: '两颗蓝壶在大本营。一壶双飞——中国式的双击。' },
    skill: { en: 'Combination shots', zh: '组合击打' },
    hint: { en: 'Clip the front stone into the back one. Angle is everything.', zh: '擦碰前壶撞向后壶。角度决定一切。' },
    constraint: { en: 'ONE STONE · DOUBLE', zh: '一壶 · 双飞' },
    fact: { en: 'In 2018 China’s wheelchair curling team won Paralympic gold — the country’s first Winter Paralympic title.', zh: '2018 年中国轮椅冰壶队夺得冬残奥会金牌——中国首个冬残奥会冠军。' },
    setup: [
      { team: 'blue', x: -0.38, y: T + 0.1, tag: 'a' },
      { team: 'blue', x: 0.42, y: T + 0.5, tag: 'b' },
    ],
    judge(stones) {
      const gone = ['a', 'b'].filter((tag) => !inHouse(tagged(stones, tag))).length;
      const mine = closestOf(stones, 'red');
      if (gone === 2 && mine) return verdict(3, 'DOUBLE! Both gone, you stay for shot. Bronze-medal nerve!', '双飞！两壶全清，你留在营内得分。铜牌级的大心脏！');
      if (gone === 2) return verdict(2, 'Both blues cleared. The house is yours.', '两颗蓝壶全清。大本营归你了。');
      if (gone === 1 && counting(stones, 'red') > 0) return verdict(1, 'One removed and you count. Half the double.', '清掉一颗且你得分。双飞完成一半。');
      return verdict(0, 'Both blues survive. Find the angle between them.', '两颗蓝壶都还在。找准它们之间的角度。');
    },
  },
  {
    id: 'newforms-2018', year: '2018', throws: 2, sweepScale: 1,
    env: { frictionScale: 0.96, curlScale: 1.05 },
    palette: { bg: '#0c2a2e', accent: '#3fd9c0', tint: 'rgba(70,220,200,0.12)' },
    place: { en: 'PyeongChang, Korea', zh: '韩国 · 平昌' },
    title: { en: 'New Forms', zh: '新形态' },
    story: {
      en: 'Mixed doubles made its Olympic debut at PyeongChang 2018: two players, five stones an end, and two stones pre-placed before the end even starts. The same winter, China won wheelchair curling gold at the Paralympics — a format with no sweeping at all.',
      zh: '2018 年平昌，混双冰壶首次登上奥运舞台：两名选手、每局五壶，开局前就有两颗壶预置在场上。同一个冬天，中国轮椅冰壶队夺得冬残奥会金牌——那个项目完全不扫冰。',
    },
    why: {
      en: 'Curling keeps reinventing itself: shorter games, pre-placed stones, new athletes — the 500-year-old game is still changing.',
      zh: '冰壶不断自我革新：更短的比赛、预置壶、新的运动员——这项五百年的运动仍在变化。',
    },
    objective: { en: 'Mixed-doubles style: stones are pre-placed. Two throws to finish counting two.', zh: '混双模式：壶已预置。两颗壶，最终数出两颗得分。' },
    skill: { en: 'Playing a pre-set position', zh: '打预置局面' },
    hint: { en: 'Your guard is already up. Remove blue, then draw behind cover.', zh: '你的守卫已经就位。清掉蓝壶，再投到掩护后面。' },
    constraint: { en: 'PRE-PLACED STONES', zh: '预置壶局面' },
    fact: { en: 'In mixed doubles each player throws five stones an end — one throws first and last, the other the middle three.', zh: '混双中每人每局投五壶——一人投第一和最后一壶，另一人投中间三壶。' },
    setup: [
      { team: 'red', x: 0, y: T - 2.9, tag: 'guard' },
      { team: 'blue', x: -0.45, y: T + 0.55, tag: 'shot' },
      { team: 'red', x: 0.7, y: T - 0.55, tag: 'mine' },
    ],
    judge(stones) {
      const n = counting(stones, 'red');
      const threwIn = thrownReds(stones).some((s) => inHouse(s));
      if (n >= 2) return verdict(3, 'Two counting behind your guard. Mixed-doubles mastery!', '守卫之后两颗得分。混双大师！');
      if (n === 1) return verdict(2, 'Shot rock is yours. The pre-placed guard did its job.', '圆心归你。预置守卫立功了。');
      if (threwIn) return verdict(1, 'A red in the house, but blue still counts.', '红壶进营了，但蓝壶仍领先。');
      return verdict(0, 'Blue keeps the house. Use the guard — draw behind it.', '蓝壶守住了大本营。利用守卫——投到它后面。');
    },
  },
  {
    id: 'beijing-2022', year: '2022', throws: 1, sweepScale: 1,
    env: { frictionScale: 0.95, curlScale: 1.1 },
    palette: { bg: '#101a33', accent: '#ffd166', tint: 'rgba(255,209,102,0.12)' },
    place: { en: 'Beijing, China', zh: '中国 · 北京' },
    title: { en: 'Home Ice', zh: '主场冰面' },
    story: {
      en: 'At Beijing 2022 curling was played in the “Ice Cube”, the former Water Cube, across three events: men, women and mixed doubles. A game from Scottish ponds now filled an Olympic arena in China — 511 years after that stone in the pond.',
      zh: '2022 年北京冬奥会，冰壶在由“水立方”改造的“冰立方”举行，设男子、女子、混双三个项目。一项源于苏格兰池塘的游戏，如今在中国填满奥运场馆——距池塘里那块石头，已过去 511 年。',
    },
    why: {
      en: 'The Spirit of Curling travels with the game: play to win, never to humble your opponent. Curlers call their own fouls — and shake hands before and after.',
      zh: '冰壶精神随这项运动一起传播：全力争胜，但永不羞辱对手。冰壶手会主动承认自己的犯规——赛前赛后都要握手。',
    },
    objective: { en: 'Final stone, home crowd: become shot rock and win the end.', zh: '最后一壶，主场观众：成为最接近圆心的壶，赢下这一局。' },
    skill: { en: 'Everything: the last stone', zh: '集大成：最后一壶' },
    hint: { en: 'Around, through, or off the blue — any road to shot rock.', zh: '绕、穿、或借蓝壶——条条大路通圆心。' },
    constraint: { en: 'LAST STONE · HOME ICE', zh: '最后一壶 · 主场' },
    fact: { en: 'After a match, winners traditionally buy the losers a drink — “broomstacking”. The rivalry ends at the handshake.', zh: '赛后胜者按传统请负者喝一杯，叫“broomstacking”。对抗止于握手。' },
    setup: [
      { team: 'blue', x: 0.2, y: T + 0.2, tag: 'shot' },
      { team: 'blue', x: -0.7, y: T - 2.4, tag: 'guard' },
      { team: 'red', x: -0.85, y: T - 0.5, tag: 'mine' },
    ],
    judge(stones) {
      const n = counting(stones, 'red');
      const removed = !inHouse(tagged(stones, 'shot'));
      if (n >= 2) return verdict(3, 'Counting two with the last stone! The Ice Cube roars — the roaring game, at home.', '最后一壶数出两颗！冰立方沸腾了——咆哮的游戏，回家了。');
      if (n === 1) return verdict(2, 'Shot rock with the final stone. Five hundred years, well played.', '最后一壶抢到圆心。五百年，打得漂亮。');
      if (removed && closestOf(stones, 'red')) return verdict(1, 'Blue cleared and red counts nearby. So close.', '蓝壶清掉，红壶在附近得分。差一点。');
      return verdict(0, 'Blue keeps the end. One more try — history is patient.', '蓝壶守住了这一局。再试一次——历史有耐心。');
    },
  },
];

// Chapter i is unlocked when every earlier chapter has at least
// one star (chapter 1 is always open).
export function chapterUnlocked(index, stars) {
  if (index <= 0) return true;
  return CHAPTERS.slice(0, index).every((c) => (stars[c.id] || 0) >= 1);
}

// Judge preview: with preview on, every chapter is enterable so
// judges (and the curious) can see the whole journey at once,
// while normal players still unlock era by era.
export function chapterEnterable(index, stars, preview) {
  return Boolean(preview) || chapterUnlocked(index, stars);
}

// A preview-only run is a chapter the player has not unlocked yet,
// entered through preview. Its result is shown but never saved:
// no stars, no unlocks, no achievement — player progression and
// the saved game stay exactly as they were. Chapters already
// unlocked normally still save as usual, preview or not.
export function isPreviewOnlyRun(index, stars, preview) {
  return Boolean(preview) && !chapterUnlocked(index, stars);
}

// Apply a chapter result to the saved stars, honouring preview.
// Pure: returns the next stars object (unchanged for preview-only
// runs) plus whether anything was saved.
export function applyStoryResult(stars, index, earnedStars, preview) {
  if (isPreviewOnlyRun(index, stars, preview)) {
    return { stars, saved: false, previewOnly: true };
  }
  const chapter = CHAPTERS[index];
  const prev = stars[chapter.id] || 0;
  const next = earnedStars > prev ? { ...stars, [chapter.id]: earnedStars } : stars;
  return { stars: next, saved: true, previewOnly: false };
}

export function storyProgress(stars) {
  const done = CHAPTERS.filter((c) => (stars[c.id] || 0) >= 1).length;
  const total = CHAPTERS.reduce((sum, c) => sum + (stars[c.id] || 0), 0);
  return { done, total, max: CHAPTERS.length * 3, complete: done === CHAPTERS.length };
}

// Sweep strength allowed in a chapter: 0 = no broom yet,
// 0.3 = weak early sweeping, 1 = the modern brush.
export function sweepAllowed(chapter) {
  return chapter.sweepScale;
}

export function chapterEnv(chapter) {
  return { frictionScale: chapter.env.frictionScale, curlScale: chapter.env.curlScale, zones: [], bumpers: [] };
}

export const STORY_TEXT = {
  modeLabel: { en: '500 YEARS ON ICE', zh: '冰上五百年' },
  modeBlurb: { en: 'Story mode · 10 chapters · EN/中文', zh: '剧情模式 · 10 章 · EN/中文' },
  selectTitle: { en: '500 YEARS ON ICE', zh: '冰上五百年' },
  selectSub: {
    en: 'Play through five centuries of curling. Earn a star to unlock the next era.',
    zh: '打穿冰壶的五百年。拿到一颗星，解锁下一个时代。',
  },
  locked: { en: 'LOCKED', zh: '未解锁' },
  // Judge preview toggle (always bilingual, so anyone can find it).
  previewAll: '👁 Preview all eras / 预览全部章节',
  previewSub: {
    en: 'For judges & the curious — every chapter open, progress untouched · V',
    zh: '评委与好奇的玩家专享——全部章节开放，不影响进度 · 按 V',
  },
  previewOn: '👁 PREVIEW ON / 预览中 — tap to exit / 点此退出',
  previewBadge: '👁 PREVIEW / 预览模式',
  previewCard: { en: 'PREVIEW', zh: '预览' },
  previewSelectSub: {
    en: '👁 Preview: all ten eras are open. Locked chapters show their story but save no progress.',
    zh: '👁 预览模式：十章全部开放。未解锁章节可看可玩，但不计进度。',
  },
  previewNoSave: {
    en: '👁 Preview — progress not saved',
    zh: '👁 预览模式，不计进度',
  },
  chapter: { en: 'CHAPTER', zh: '第' },
  why: { en: 'WHY IT MATTERS', zh: '为什么重要' },
  objective: { en: 'YOUR SHOT', zh: '你的任务' },
  teaches: { en: 'TEACHES', zh: '学到' },
  begin: { en: '▶  PLAY THIS ERA', zh: '▶  进入这个时代' },
  timeline: { en: 'TIMELINE', zh: '时间线' },
  retry: { en: '↻  RETRY', zh: '↻  再试一次' },
  next: { en: 'NEXT CHAPTER  ▶', zh: '下一章  ▶' },
  factUnlocked: { en: 'FACT UNLOCKED', zh: '解锁冷知识' },
  menu: { en: 'BACK TO MENU', zh: '返回菜单' },
  spirit: {
    en: 'THE SPIRIT OF CURLING — Play to win, never to humble your opponent. Call your own fouls. Shake hands. 🤝',
    zh: '冰壶精神——全力争胜，永不羞辱对手。主动承认犯规。赛后握手。🤝',
  },
  complete: { en: 'FIVE CENTURIES COMPLETE!', zh: '五百年，通关！' },
};
