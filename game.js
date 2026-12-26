(() => {
"use strict";

const { places, diary } = window.CONTENT;
const T = 16, COLS = 16, ROWS = 11, W = 256, H = 224, HUD = 48;
const $ = (id) => document.getElementById(id);
const canvas = $("screen"), ctx = canvas.getContext("2d");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Colours and small helpers ---------- */

const C = {
  ink: "#17150f", snow: "#f4f7fb", sky: "#8fc3e8", mtn: "#6b7a9c", mtnD: "#4c5878",
  earth: "#c98f55", earthD: "#b0753f", grass: "#8f9f42", grassD: "#73842f",
  path: "#e3bb82", pathD: "#cfa267", stone: "#b9b3a2", stoneD: "#7d776a", stoneL: "#ddd8c8",
  leaf: "#5f7340", leafL: "#9bad72", leafD: "#38472a", trunk: "#77573a", trunkD: "#46311f",
  bush: "#4f8a3c", bushL: "#7fb552", bushD: "#2f5a2b", thorn: "#3f4a2c", thornL: "#66703f",
  thornD: "#262f1c", dry: "#c9ac62", dryD: "#a98a45",
  wood: "#3f5f35", woodL: "#648a48", woodD: "#25391f", water: "#4a86b8", waterL: "#9ccbe6", waterD: "#356a99",
  crop: "#6f9a45", cropD: "#557c33", tilled: "#d3c4a4", tilledD: "#b3a281", red: "#a63d26", grape: "#dfe08a", straw: "#efc75e",
};

const hash = (a, b = 0, c = 0) => {
  let h = (a * 374761393 + b * 668265263 + c * 974634777) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const rect = (g, col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
const bake = (w, h, paint) => {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  paint(c.getContext("2d"));
  return c;
};

/* ---------- Pixel lettering: 5x7, one number per column, top bit first ---------- */

const GLYPHS = {
  "!": "00005F0000", "'": "0005030000", "(": "001C224100", ")": "0041221C00", ",": "0050300000",
  "-": "0808080808", ".": "0060600000", "/": "2010080402", ":": "0036360000", "?": "0201510906",
  "¡": "00007D0000", "¿": "3048454020",
  0: "3E5149453E", 1: "00427F4000", 2: "4261514946", 3: "2141454B31", 4: "1814127F10",
  5: "2745454539", 6: "3C4A494930", 7: "0171090503", 8: "3649494936", 9: "064949291E",
  A: "7E1111117E", B: "7F49494936", C: "3E41414122", D: "7F4141221C", E: "7F49494941",
  F: "7F09090901", G: "3E4149497A", H: "7F0808087F", I: "00417F4100", J: "2040413F01",
  K: "7F08142241", L: "7F40404040", M: "7F020C027F", N: "7F0408107F", O: "3E4141413E",
  P: "7F09090906", Q: "3E4151215E", R: "7F09192946", S: "4649494931", T: "01017F0101",
  U: "3F4040403F", V: "1F2040201F", W: "3F4038403F", X: "6314081463", Y: "0708700807",
  Z: "6151494543",
};
function write(g, text, x, y, col = C.snow, s = 1) {
  g.fillStyle = col;
  let cx = x - 6 * s;
  for (const ch of text.toUpperCase().normalize("NFD")) {
    if (ch === "\u0301" || ch === "\u0300") { g.fillRect(cx + 2 * s, y - 2 * s, 2 * s, s); continue; }
    if (ch === "\u0303") { g.fillRect(cx + s, y - 2 * s, 3 * s, s); continue; }
    cx += 6 * s;
    const bits = GLYPHS[ch];
    if (!bits) continue;
    for (let i = 0; i < 5; i++) {
      const colBits = parseInt(bits.substr(i * 2, 2), 16);
      for (let j = 0; j < 7; j++) if (colBits >> j & 1) g.fillRect(cx + i * s, y + j * s, s, s);
    }
  }
}
const centre = (g, text, y, col, s = 1) =>
  write(g, text, Math.round((W - (text.length * 6 - 1) * s) / 2), y, col, s);

/* ---------- Sprites ---------- */

const INK = {
  k: C.ink, y: C.straw, o: "#b98a35", s: "#d99a6c", h: "#3a2618", r: C.red,
  b: "#3d5a8a", w: "#f3efe4", g: "#a89c86",
};
const sprite = (rows) => bake(16, 16, (g) =>
  rows.forEach((row, y) => [...row].forEach((ch, x) => INK[ch] && rect(g, INK[ch], x, y, 1, 1))));
const HAT = ["................", ".....yyyyyy.....", "....yyyyyyyy....", "....oooooooo....", "..yyyyyyyyyyyy.."];
const FRONT = [...HAT, "....hssssssh....", "....hskssksh....", "....ssssssss....", ".....ssssss.....",
  "...rrrrwwrrrr...", "..srrrrrrrrrrs..", "..ssrrrrrrrrss..", "....bbbbbbbb....", "....bbbbbbbb...."];
const BACK = [...HAT, "....hhhhhhhh....", "....hhhhhhhh....", "....hhhhhhhh....", ".....ssssss.....",
  "...rrrrrrrrrr...", "..srrrrrrrrrrs..", "..ssrrrrrrrrss..", "....bbbbbbbb....", "....bbbbbbbb...."];
const SIDE = [...HAT, "....hhssssss....", "....hhsssks.....", "....hhssssss....", ".....sssss......",
  "....rrrrrrr.....", "....rrrsrrr.....", "....rrrssrr.....", "....bbbbbbb.....", "....bbbbbbb....."];
const STAND = ["....bbb..bbb....", "....kkk..kkk...."], STEP = ["....bbb..kkk....", "....kkk........."];
const HERO = {
  down: [sprite([...FRONT, ...STAND]), sprite([...FRONT, ...STEP])],
  up: [sprite([...BACK, ...STAND]), sprite([...BACK, ...STEP])],
  side: [sprite([...SIDE, ".....bbbbb......", ".....kkkkk......"]),
         sprite([...SIDE, "...bbb...bbb....", "...kkk...kkk...."])],
};
const GOAT = sprite(["................", "...........kk...", "..........kk....", "..........wwww..",
  ".........wwwkww.", ".........wwwwwg.", ".w.......www.g..", ".wwwwwwwwwww....", "..wwwwwwwwww....",
  "..wwwwwwwwww....", "..wwwwwwwwww....", "..wwggggggww....", "..ww......ww....", "..ww......ww....",
  "..gg......gg....", "................"]);

// A leafy clump, lit from the top left.
function clump(g, cx, cy, r, light, mid, dark, seed) {
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const d = Math.hypot(x, y) / r, n = hash(x + 50, y + 50, seed);
    if (d > 1 || (d > .8 && n < .35)) continue;
    const lit = (-x - y * 1.4) / r + (n - .5) * 1.3;
    rect(g, lit > .7 ? light : lit < -.6 ? dark : mid, cx + x, cy + y, 1, 1);
  }
}
const bigOlive = (healthy) => bake(48, 48, (g) => {
  rect(g, "rgba(23,21,15,.25)", 8, 43, 32, 4);
  for (let y = 22; y < 46; y++) {
    const twist = Math.round(Math.sin(y / 3.5) * 2), flare = y > 40 ? y - 40 : 0;
    rect(g, C.trunkD, 18 + twist - flare, y, 13 + flare * 2, 1);
    rect(g, C.trunk, 20 + twist - flare, y, 5 + flare, 1);
    if (y % 5 < 2) rect(g, C.trunkD, 22 + twist, y, 2, 1);
  }
  const all = [[24, 12, 12], [12, 18, 10], [36, 18, 10], [24, 22, 10], [8, 26, 6], [40, 26, 6]];
  (healthy ? all : [[25, 11, 9], [13, 17, 9], [35, 19, 8], [23, 22, 7]])
    .forEach(([x, y, r], i) => clump(g, x, y, r, C.leafL, C.leaf, C.leafD, i + 3));
});
const TREE = { recovering: bigOlive(false), recovered: bigOlive(true) };

const ART = {
  youngOlive: bake(16, 16, (g) => {
    rect(g, "rgba(23,21,15,.2)", 4, 14, 9, 2);
    rect(g, C.trunk, 7, 8, 2, 7); rect(g, C.straw, 11, 5, 1, 10);
    clump(g, 7, 5, 5, C.leafL, C.leaf, C.leafD, 9);
  }),
  bush: bake(16, 16, (g) => clump(g, 8, 8, 7, C.bushL, C.bush, C.bushD, 5)),
  shoot: bake(16, 16, (g) => {
    for (const [x, h] of [[4, 8], [7, 12], [10, 9], [12, 6]]) {
      rect(g, C.bushD, x, 15 - h, 1, h);
      for (let i = 0; i < h; i += 3) { rect(g, C.bushL, x - 1, 15 - h + i, 1, 2); rect(g, C.bush, x + 1, 16 - h + i, 1, 2); }
    }
  }),
  stone: bake(16, 16, (g) => {
    rect(g, C.ink, 2, 4, 12, 10); rect(g, C.ink, 3, 3, 10, 12);
    rect(g, C.stone, 3, 4, 10, 10); rect(g, C.stoneL, 3, 4, 8, 5); rect(g, C.snow, 4, 5, 3, 2);
  }),
  sign: bake(16, 16, (g) => {
    rect(g, C.trunkD, 7, 9, 2, 7); rect(g, C.trunkD, 1, 2, 14, 9); rect(g, "#c79a5f", 2, 3, 12, 7);
    rect(g, C.trunkD, 4, 5, 8, 1); rect(g, C.trunkD, 4, 7, 6, 1);
  }),
  stake: bake(16, 16, (g) => { rect(g, C.trunkD, 8, 3, 2, 13); rect(g, "#c79a5f", 7, 3, 2, 12); }),
  ribbon: bake(16, 16, (g) => { rect(g, C.red, 9, 4, 6, 3); rect(g, C.red, 9, 7, 3, 2); }),
};
const vineArt = (grapes) => bake(16, 16, (g) => {
  rect(g, C.trunkD, 7, 7, 2, 9); rect(g, C.trunk, 2, 7, 12, 1);
  clump(g, 4, 6, 4, C.bushL, C.bush, C.bushD, 2); clump(g, 11, 6, 4, C.bushL, C.bush, C.bushD, 4);
  if (grapes) for (const x of [3, 10]) { rect(g, C.grape, x, 9, 3, 2); rect(g, C.grape, x + 1, 11, 1, 2); }
});
ART.vine = vineArt(places.vineyard.stage === "producing");

/* ---------- The map ---------- */

// The screens follow the real land, seen with north at the top. It goes downhill from the lane
// to the river: small plot, irrigation channel, flat field, terraced slope, riverside woods.
//
//   [ camino ]
//   [ llano  ][ bancales ]
//             [ viña     ][ ribera ]
const LANE = 0, FIELD = 1, SLOPE = 2, VINES = 3;
const POS = [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2]];
const NAMES = ["Junto al camino", "El llano", "Los bancales", "La viña", "La ribera"];
const BASE = ["d", ",", ".", ".", ","]; // what the ground is under trees, stones and signs
const PLACE_AT = { [LANE]: "olives", [SLOPE]: "terraces", [VINES]: "vineyard" };
const SCREEN_OF = { olives: LANE, terraces: SLOPE, vineyard: VINES };
const neighbour = (s, dx, dy) => POS.findIndex(([x, y]) => x === POS[s][0] + dx && y === POS[s][1] + dy);

const M = "MMMMMMMMMMMMMMMM";
const SCRUB = ["XXXXXXXXXXXXPPXX", "XXXXXXXXXXXXPPXX", "XXXXXXXXXXXXbXXX", "XXXXXX.XXXXX.XXX",
  "XXXX.....bb..XXX", "XXXX.....XXX.XXX", "XXXX.....XXX.XXX"];
function vineyardRows(stage) {
  if (stage === "overgrown") return SCRUB;
  const open = SCRUB.map((row) => row.replace(/[Xb]/g, "."));
  if (stage === "cleared") return open;
  return open.map((row, y) => y % 2 === 0 ? row : [...row].map((ch, x) =>
    ch === "." && x % 2 === 0 && x > 1 && x < 11 ? "v" : ch).join(""));
}

// d dry grass  , grass  . earth  P path  l crop  k tilled soil  R rock  M mountain  F woods
// A irrigation channel  B footbridge  W river  # wall  = steps  X bramble  b bush  t young olive  v vine
const MAPS = [
  [M, M, "PPPPPPPPPPPPPFFF", "PPFFdddddddPPFFF", "PPFdddddddddPPFF", "PPFdddddddddPPFF", "PPFdddddddddPPFF",
    "PPFdtddddddtPPFF", "PPFFddddtdddPPFF", "AAAAAAAAAAAABBAA", "FFFFFFFFFFFFPPFF"],
  ["FFFFFFFFFFFFPPFF", "FFF,,,,,,,,,PP,F", "FF,,lllkkk,,PP,F", "F,,llllkkkk,PP,F", "F,,llllkkkk,PP,F",
    "F,,llllkkkk,PP,F", "F,,lllkkkk,,PPPP", "F,,lllkkk,,,PPPP", "FF,,llkkk,,,,,,F", "FFF,,lkk,,,,FFFF", "FFFFFFFFFFFFFFFF"],
  [M, M, "R..............R", "R..............R", "#############=##", "R..............R",
    "PPPPPPPPPPPPPPPR", "PPPPPPPPPPPPPPPR", "###=############", "R..............R", "############==##"],
  [...vineyardRows(places.vineyard.stage), "############=###", "R...........PPPP", "R...........PPPP", "XXXXXXXXXXXXXXXX"],
  ["FFFFFFFFFFFWWWFF", "FFFFF,,FFFWWWFFF", "FFF,,,,,FFWWWFFF", "FF,,,,,,,WWWFFFF", "F,,,,,,,,WWWFFFF", "F,,,,,,,WWWFFFFF",
    "F,,,,,,,WWWFFFFF", "F,,,,,,,WWWFFFFF", "PPPP,,,,WWWFFFFF", "PPPPP,,WWWFFFFFF", "FFFFFFWWWFFFFFFF"],
];
const SHOOTS = [[6, 5], [8, 5], [7, 6]];
const GAPS = [[5, 4], [6, 4], [9, 4]];
const STONES = [[3, 6], [8, 9], [8, 2]];
const GOAT_AT = [10, 6], STAKE_AT = [6, 3];
const SIGNS = [[4, 5], [11, 8], [11, 5], [8, 6]];

/* ---------- Progress ---------- */

const SAVE = "olives-and-vines-2"; // change the number when the map changes shape
const fresh = () => ({
  shoots: [0, 0, 0], gaps: [0, 0, 0], stones: [0, 0, 0], bushes: [], stake: 0, ended: 0,
});
let game;
function load() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(SAVE)); } catch { /* private mode or damaged save */ }
  game = { ...fresh(), ...saved };
  // Work finished on the real land is finished here too.
  if (places.olives.stage === "recovered") game.shoots = [1, 1, 1];
  if (places.terraces.stage === "rebuilt") { game.gaps = [1, 1, 1]; game.stones = [1, 1, 1]; }
}
function save() { try { localStorage.setItem(SAVE, JSON.stringify(game)); } catch { /* play without saving */ } }
const count = (list) => list.filter(Boolean).length;
const allDone = () => count(game.shoots) === 3 && count(game.gaps) === 3 && game.stake;

let mode = "title", clock = 0, screen = 0, slide = null, carrying = -1, talk = null, puffs = [], arrived = 0;
const START = { x: 80, y: 96, dir: "down", walk: 0 };
const hero = { ...START };
const held = new Set();

const at = ([x, y], tx, ty) => x === tx && y === ty;
const indexAt = (list, tx, ty) => list.findIndex((p) => at(p, tx, ty));

// What stands on a tile, beyond the ground itself.
function thingAt(s, tx, ty) {
  if (SIGNS[s] && at(SIGNS[s], tx, ty)) return { type: "sign" };
  let i;
  if (s === LANE) {
    if ((i = indexAt(SHOOTS, tx, ty)) >= 0 && !game.shoots[i]) return { type: "shoot", i };
    if (at(GOAT_AT, tx, ty)) return { type: "goat" };
    if (tx >= 6 && tx <= 8 && ty >= 3 && ty <= 5) return { type: "tree" };
  }
  if (s === SLOPE) {
    if ((i = indexAt(GAPS, tx, ty)) >= 0) return { type: game.gaps[i] ? "mended" : "gap", i };
    if ((i = indexAt(STONES, tx, ty)) >= 0 && !game.stones[i] && carrying !== i) return { type: "stone", i };
  }
  if (s === VINES && at(STAKE_AT, tx, ty)) return { type: "stake" };
  const ch = MAPS[s][ty]?.[tx];
  if (ch === "b") return game.bushes.includes(ty * COLS + tx) ? null : { type: "bush", i: ty * COLS + tx };
  if (ch === "t") return { type: "young" };
  if (ch === "X") return { type: "bramble" };
  if (ch === "v") return { type: "vine" };
  if (ch === "A") return { type: "channel" };
  if (ch === "W") return { type: "river" };
  return null;
}
function solid(s, tx, ty) {
  if (tx < 0 || tx >= COLS) return neighbour(s, Math.sign(tx), 0) < 0;
  if (ty < 0 || ty >= ROWS) return neighbour(s, 0, Math.sign(ty)) < 0;
  return "MRF#".includes(MAPS[s][ty]?.[tx] ?? "M") || !!thingAt(s, tx, ty);
}

/* ---------- Sound ---------- */

let audio = null, soundOn = true;
function beep(notes, type = "square", len = .07) {
  if (!soundOn) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") audio.resume();
    notes.forEach((f, i) => {
      const o = audio.createOscillator(), v = audio.createGain(), t = audio.currentTime + i * len;
      o.type = type; o.frequency.value = f;
      v.gain.setValueAtTime(.05, t); v.gain.exponentialRampToValueAtTime(.001, t + len * 1.4);
      o.connect(v).connect(audio.destination); o.start(t); o.stop(t + len * 1.5);
    });
  } catch { /* no audio available */ }
}
const SFX = {
  cut: () => beep([420, 240, 160], "sawtooth", .04), lift: () => beep([220, 330]),
  place: () => beep([140, 100], "triangle", .09), page: () => beep([520], "square", .04),
  win: () => beep([392, 494, 587, 784, 587, 784], "square", .11),
};

/* ---------- Talking ---------- */

function say(text, then) {
  const lines = [""];
  for (const word of text.split(" ")) {
    const last = lines[lines.length - 1];
    if ((last + " " + word).trim().length > 37) lines.push(word);
    else lines[lines.length - 1] = (last + " " + word).trim();
  }
  const pages = [];
  while (lines.length) pages.push(lines.splice(0, 3));
  talk = { pages, page: 0, shown: calm ? 999 : 0, then };
  $("spoken").textContent = text;
}
function advanceTalk() {
  const total = talk.pages[talk.page].join("").length;
  if (talk.shown < total) { talk.shown = total; return; }
  SFX.page();
  if (++talk.page < talk.pages.length) { talk.shown = calm ? 999 : 0; return; }
  const { then } = talk;
  talk = null;
  then?.();
}

function goatSays() {
  const todo = [];
  if (count(game.shoots) < 3) todo.push("al olivo viejo le han salido varetas al pie y le roban la fuerza. Córtalas");
  if (count(game.gaps) < 3) todo.push("cruza la acequia y el llano, que en los bancales se ha caído un muro. Lleva las piedras sueltas a los huecos");
  if (!game.stake) todo.push("debajo de los bancales todo es maleza. Busca la estaca donde irá la primera cepa");
  if (!todo.length) return say("Beee. No está mal, para tener solo dos patas.");
  say(`Beee. Soy una cabra, pero me fijo en las cosas: ${todo[0]}.`);
}

function finish(text, place) {
  SFX.win(); save();
  say(text, () => openCard(place, () => {
    if (allDone() && !game.ended) {
      game.ended = 1; save();
      say("Has hecho todo esto en unos minutos. En la tierra de verdad lleva años. Vuelve: cuando avance el trabajo allí, este mapa también cambiará.");
    }
  }));
}

function act() {
  if (mode === "title") { mode = "play"; SFX.lift(); say("Esta tierra fue de mi abuela y después de mi madre. Ahora quiero devolverle la vida, en su memoria. Date un paseo y pulsa A o espacio junto a lo que te llame la atención."); return; }
  if (talk) return advanceTalk();
  if (slide) return;
  const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[hero.dir];
  const tx = Math.floor((hero.x + 8 + dx * 14) / T), ty = Math.floor((hero.y + 12 + dy * 16) / T);
  const thing = thingAt(screen, tx, ty);
  if (!thing) return;
  const puff = (col) => puffs.push({ x: tx * T + 8, y: ty * T + 8, t: 0, col });

  switch (thing.type) {
    case "sign": return PLACE_AT[screen] ? openCard(PLACE_AT[screen])
      : say("El llano. La parte más plana de toda la tierra, antes de que empiece la cuesta.");
    case "channel": return say("La acequia. El agua pasa justo entre las dos parcelas.");
    case "river": return say("El río. Aquí abajo termina la tierra.");
    case "goat": return goatSays();
    case "young": return say("Un olivo joven, recién plantado. No tiene ninguna prisa.");
    case "vine": return say("Vijiriego. Una uva blanca de estas montañas.");
    case "mended": return say("Firme otra vez. Unas piedras sostienen a las otras.");
    case "bramble": return say("Demasiado espeso. Esta parte se abrirá cuando se desbroce la tierra de verdad.");
    case "tree": return say(count(game.shoots) < 3
      ? "Un olivo viejo, todavía vivo. La fuerza se le va en las varetas del pie."
      : "El olivo viejo vuelve a respirar.");
    case "shoot":
      game.shoots[thing.i] = 1; SFX.cut(); puff(C.bushL); save();
      if (count(game.shoots) === 3) finish("Ahora la savia puede subir a las ramas. El olivo viejo lo notará.", "olives");
      return;
    case "stone":
      if (carrying >= 0) return say("Las piedras, de una en una. Pesan más de lo que parece.");
      carrying = thing.i; SFX.lift();
      return;
    case "gap":
      if (carrying < 0) return say("Aquí se ha caído el muro. Encajaría una piedra suelta.");
      game.gaps[thing.i] = 1; game.stones[carrying] = 1; carrying = -1;
      SFX.place(); puff(C.stoneL); save();
      if (count(game.gaps) === 3) finish("El muro está en pie. Sujeta la tierra, y la tierra sujetará las cepas.", "terraces");
      return;
    case "bush":
      game.bushes.push(thing.i); SFX.cut(); puff(C.bushL); save();
      return;
    case "stake":
      if (game.stake) return say(places.vineyard.stage === "overgrown" || places.vineyard.stage === "cleared"
        ? "Tu cinta sigue aquí. Y el plan también." : "Aquí se plantó la primera cepa.");
      game.stake = 1; puff(C.red);
      return finish(["planted", "producing"].includes(places.vineyard.stage)
        ? "Atas una cinta a la estaca. Aquí se plantó la primera cepa de Vijiriego."
        : "Atas una cinta a la estaca. Aquí irá la primera cepa de Vijiriego.", "vineyard");
  }
}

/* ---------- Movement ---------- */

const blocked = (x, y) => [[4, 9], [11, 9], [4, 15], [11, 15]]
  .map(([ox, oy]) => solid(screen, Math.floor((x + ox) / T), Math.floor((y + oy) / T)));

function move(dx, dy) {
  const speed = 1.25;
  const hits = blocked(hero.x + dx * speed, hero.y + dy * speed);
  if (!hits.some(Boolean)) { hero.x += dx * speed; hero.y += dy * speed; return; }
  // Slip around a corner when only one side is caught.
  const pair = dy ? [hits[0] || hits[2], hits[1] || hits[3]] : [hits[0] || hits[1], hits[2] || hits[3]];
  if (pair[0] === pair[1]) return;
  const slip = pair[0] ? 1 : -1, nx = hero.x + (dy ? slip : 0), ny = hero.y + (dx ? slip : 0);
  if (!blocked(nx, ny).some(Boolean)) { hero.x = nx; hero.y = ny; }
}

function step() {
  clock++;
  puffs = puffs.filter((p) => ++p.t < 18);
  if (mode === "title") return;
  if (slide) {
    if (++slide.t >= slide.len) { screen = slide.to; hero.x = slide.x1; hero.y = slide.y1; slide = null; arrived = 110; }
    return;
  }
  if (arrived) arrived--;
  if (talk) { if (clock % 2 === 0) talk.shown++; return; }
  const dir = [...held].pop();
  if (!dir) { hero.walk = 0; return; }
  hero.dir = dir; hero.walk++;
  move(dir === "left" ? -1 : dir === "right" ? 1 : 0, dir === "up" ? -1 : dir === "down" ? 1 : 0);
  const dx = hero.x > 246 ? 1 : hero.x < -6 ? -1 : 0, dy = hero.y > 166 ? 1 : hero.y < -6 ? -1 : 0;
  const to = dx || dy ? neighbour(screen, dx, dx ? 0 : dy) : -1;
  if (to < 0) return;
  slide = {
    to, dx, dy: dx ? 0 : dy, x0: hero.x, y0: hero.y, t: 0, len: calm ? 1 : 40,
    x1: dx > 0 ? 0 : dx < 0 ? 240 : hero.x, y1: dx ? hero.y : dy > 0 ? 0 : 160,
  };
}

/* ---------- Drawing ---------- */

const RANGES = [0, 1, 2].map((s) => bake(W, 32, (g) => {
  rect(g, C.sky, 0, 0, W, 32);
  for (let x = 0; x < W; x++) {
    const wx = x + s * W;
    const tri = (p, o) => Math.abs(((wx + o) % p) / p - .5) * 2;
    const top = Math.round(3 + tri(128, 20) * 13 + tri(54, 7) * 7 + tri(19, 0) * 2);
    for (let y = top; y < 32; y++) {
      const shade = ((wx + y + (y >> 2)) % 27) < 11;
      const snow = y < top + 7 - (top >> 2) + hash(wx >> 1, 3) * 4;
      rect(g, snow ? (shade ? "#c9d8ea" : C.snow) : shade ? C.mtnD : C.mtn, x, y, 1, 1);
    }
  }
  for (let x = 0; x < W; x += 5) clump(g, x, 31, 4, C.leafL, C.leaf, C.leafD, x + s);
}));

const GROUND = { // base colour, speck colour, speck width, speck height
  d: [C.dry, C.dryD, 1, 3], ",": [C.grass, C.grassD, 1, 3], ".": [C.earth, C.earthD, 2, 1], P: [C.path, C.pathD, 2, 1],
};
function drawGround(g, s, tx, ty, x, y) {
  const ch = MAPS[s][ty][tx];
  if (ch === "M") return;
  // Mending the wall brings the terrace above it back to life.
  const kind = s === SLOPE && ty < 4 && count(game.gaps) === 3 ? "," : GROUND[ch] ? ch : BASE[s];
  const [base, speck, w, h] = GROUND[kind];
  rect(g, base, x, y, T, T);
  for (let i = 0; i < 4; i++)
    rect(g, speck, x + (hash(tx + s * 16, ty, i) * 14 | 0), y + (hash(ty, tx + s * 16, i + 9) * 13 | 0), w, h);
  if (ch === "l" || ch === "k") {
    rect(g, ch === "l" ? C.crop : C.tilled, x, y, T, T);
    for (let i = 1; i < T; i += 5) rect(g, ch === "l" ? C.cropD : C.tilledD, x + i, y, 2, T);
  }
  if (ch === "B") {
    rect(g, C.trunkD, x, y, T, T);
    for (let i = 0; i < T; i += 4) rect(g, "#c79a5f", x, y + i, T, 3);
  }
  if (ch === "F") {
    rect(g, C.woodD, x, y, T, T);
    clump(g, x + 5, y + 5, 6, C.woodL, C.wood, C.woodD, tx * 3 + ty * 11 + s);
    clump(g, x + 11, y + 10, 6, C.woodL, C.wood, C.woodD, tx * 13 + ty + s);
  }
  if (ch === "#") {
    const gap = s === SLOPE ? indexAt(GAPS, tx, ty) : -1;
    if (gap >= 0 && !game.gaps[gap]) {
      rect(g, C.trunkD, x, y, T, T); rect(g, C.earthD, x, y + 2, T, 11);
      rect(g, C.stoneD, x + 2, y + 12, 4, 3); rect(g, C.stone, x + 9, y + 11, 5, 3);
    } else drawWall(g, tx, ty, x, y);
  }
  if (ch === "=") for (let i = 0; i < 4; i++) {
    rect(g, C.stoneL, x, y + i * 4, T, 2); rect(g, C.stoneD, x, y + i * 4 + 2, T, 2);
  }
  if (ch === "R") {
    rect(g, "#5d5648", x + 1, y + 3, 14, 12); rect(g, "#857c69", x + 2, y + 2, 11, 10);
    rect(g, "#a0967f", x + 3 + (hash(tx, ty) * 3 | 0), y + 3, 5, 2);
  }
  if (ch === "X") {
    rect(g, C.thornD, x, y, T, T);
    clump(g, x + 5, y + 6, 6, C.thornL, C.thorn, C.thornD, tx * 7 + ty);
    clump(g, x + 11, y + 10, 5, C.thornL, C.thorn, C.thornD, tx + ty * 5);
    if (hash(tx, ty, 4) > .6) rect(g, C.red, x + 7, y + 6, 2, 2);
  }
}
function drawWall(g, tx, ty, x, y) {
  rect(g, C.trunkD, x, y, T, T);
  for (let r = 0; r < 3; r++) {
    const cut = 5 + (hash(tx, ty, r) * 6 | 0), top = y + r * 5 + 1;
    for (const [a, w] of [[0, cut], [cut + 1, T - cut - 1]]) {
      rect(g, hash(tx + a, ty, r + 5) > .5 ? C.stone : "#a39b88", x + a, top, w, 4);
      rect(g, C.stoneL, x + a + 1, top, Math.max(1, w - 3), 1);
    }
  }
}

// Water moves, so it is drawn fresh every frame on top of the still ground.
function drawWater(g, tx, ty, x, y, river) {
  if (!river) { rect(g, C.stoneD, x, y, T, T); rect(g, C.stone, x, y, T, 2); }
  const top = river ? 0 : 4, tall = river ? T : 9;
  rect(g, C.water, x, y + top, T, tall);
  for (let i = 0; i < 3; i++) {
    const flow = Math.floor(clock / 6) + (hash(tx, ty, i) * 16 | 0), light = i ? C.waterD : C.waterL;
    if (river) rect(g, light, x + (hash(ty, tx, i) * 13 | 0), y + flow % 13, 2, 3);
    else rect(g, light, x + flow % 12, y + 5 + i * 3, 4, 1);
  }
}

const still = [];
function stillGround(s) {
  const key = s === SLOPE ? game.gaps.join("") : "";
  if (still[s]?.key !== key) still[s] = { key, img: bake(W, ROWS * T, (g) => {
    if (MAPS[s][0] === M) g.drawImage(RANGES[s === LANE ? 0 : 1], 0, 0);
    for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) drawGround(g, s, tx, ty, tx * T, ty * T);
  }) };
  return still[s].img;
}

function drawScreen(g, s, ox, oy) {
  g.drawImage(stillGround(s), ox, oy);
  for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
    const x = ox + tx * T, y = oy + ty * T, ch = MAPS[s][ty][tx];
    if (ch === "W" || ch === "A") drawWater(g, tx, ty, x, y, ch === "W");
    const art = { young: ART.youngOlive, bush: ART.bush, stone: ART.stone, sign: ART.sign, vine: ART.vine, stake: ART.stake }[thingAt(s, tx, ty)?.type];
    if (art) g.drawImage(art, x, y);
  }
  if (s === LANE) {
    g.drawImage(count(game.shoots) === 3 ? TREE.recovered : TREE.recovering, ox + 96, oy + 48);
    SHOOTS.forEach(([x, y], i) => game.shoots[i] || g.drawImage(ART.shoot, ox + x * T, oy + y * T));
    g.drawImage(GOAT, ox + GOAT_AT[0] * T, oy + GOAT_AT[1] * T + (clock % 90 < 8 ? 1 : 0));
  }
  if (s === VINES && game.stake) g.drawImage(ART.ribbon, ox + STAKE_AT[0] * T, oy + STAKE_AT[1] * T);
}

function drawHero(x, y) {
  const stepping = Math.floor(hero.walk / 7) % 2 === 1, side = hero.dir === "left" || hero.dir === "right";
  const img = HERO[side ? "side" : hero.dir][stepping ? 1 : 0];
  const flip = side ? hero.dir === "left" : stepping && Math.floor(hero.walk / 14) % 2 === 1;
  x = Math.round(x); y = Math.round(y);
  ctx.save();
  if (flip) { ctx.translate(x + 16, y); ctx.scale(-1, 1); ctx.drawImage(img, 0, 0); }
  else ctx.drawImage(img, x, y);
  ctx.restore();
  if (carrying >= 0) ctx.drawImage(ART.stone, x, y - 12);
}

function drawHud() {
  rect(ctx, C.ink, 0, 0, W, HUD);
  write(ctx, "LA TIERRA", 12, 9, "#9fabc2");
  POS.forEach(([px, py], i) => {
    const x = 12 + px * 15, y = 20 + py * 8;
    rect(ctx, [C.dry, C.crop, C.stone, C.thornL, C.water][i], x, y, 14, 7);
    if (i === (slide ? slide.to : screen) && clock % 40 < 28) { rect(ctx, C.ink, x + 4, y + 1, 6, 5); rect(ctx, C.straw, x + 5, y + 2, 4, 3); }
  });
  const row = (label, n, of, y) => {
    write(ctx, label, 84, y, n === of ? C.straw : C.snow);
    write(ctx, `${n}/${of}`, 154, y, n === of ? C.straw : C.snow);
  };
  row("OLIVO", count(game.shoots), 3, 9);
  row("MURO", count(game.gaps), 3, 21);
  row("PRIMERA VID", game.stake ? 1 : 0, 1, 33);
  write(ctx, "MANOS", 206, 9, "#9fabc2");
  rect(ctx, "#6b7a9c", 209, 19, 24, 22); rect(ctx, C.ink, 211, 21, 20, 18);
  if (carrying >= 0) ctx.drawImage(ART.stone, 213, 21);
}

function drawTalk() {
  const y = hero.y > 88 ? HUD + 8 : H - 60;
  rect(ctx, C.ink, 8, y, 240, 52); rect(ctx, C.snow, 10, y + 2, 236, 48); rect(ctx, C.ink, 11, y + 3, 234, 46);
  let left = talk.shown;
  talk.pages[talk.page].forEach((line, i) => {
    write(ctx, line.slice(0, Math.max(0, left)), 18, y + 11 + i * 12);
    left -= line.length;
  });
  if (left >= 0 && clock % 40 < 26) { rect(ctx, C.straw, 232, y + 42, 7, 2); rect(ctx, C.straw, 234, y + 44, 3, 2); }
}

function drawTitle() {
  ctx.imageSmoothingEnabled = false;
  rect(ctx, C.sky, 0, 0, W, H);
  ctx.drawImage(RANGES[0], 0, 0, 170, 32, 0, 48, W, 64);
  rect(ctx, C.grass, 0, 110, W, 24);
  for (let x = 0; x < 16; x++) { drawWall(ctx, x, 2, x * T, 134); drawWall(ctx, x, 7, x * T, 190); }
  rect(ctx, C.earth, 0, 150, W, 40); rect(ctx, C.earthD, 0, 206, W, 18);
  ctx.drawImage(TREE.recovered, 20, 90); ctx.drawImage(TREE.recovering, 186, 88);
  for (let x = 24; x < 240; x += 24) ctx.drawImage(ART.vine, x, 172);
  rect(ctx, C.ink, 24, 14, 208, 44);
  centre(ctx, "OLIVOS", 19, C.straw, 2); centre(ctx, "Y VIÑAS", 40, C.straw, 2);
  if (clock % 70 < 50) { rect(ctx, C.ink, 62, 152, 132, 15); centre(ctx, "PULSA A O ESPACIO", 156, C.snow); }
}

function draw() {
  if (mode === "title") return drawTitle();
  if (slide) {
    const p = slide.t / slide.len, high = ROWS * T, { dx, dy, x0, y0, x1, y1 } = slide;
    const ox = -Math.round(p * W) * dx, oy = -Math.round(p * high) * dy;
    drawScreen(ctx, screen, ox, HUD + oy); drawScreen(ctx, slide.to, ox + W * dx, HUD + oy + high * dy);
    drawHero(x0 + (x1 - x0) * p, HUD + y0 + (y1 - y0) * p);
  } else {
    drawScreen(ctx, screen, 0, HUD);
    drawHero(hero.x, HUD + hero.y);
  }
  for (const p of puffs) for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, r = 2 + p.t * .7;
    rect(ctx, p.col, Math.round(p.x + Math.cos(a) * r), Math.round(HUD + p.y + Math.sin(a) * r), 2, 2);
  }
  drawHud();
  if (talk) drawTalk();
  else if (arrived && !slide) {
    const name = NAMES[screen], w = name.length * 6 + 11, y = hero.y > 88 ? HUD + 8 : H - 24;
    rect(ctx, C.ink, (W - w) >> 1, y, w, 15); centre(ctx, name, y + 5, C.snow);
  }
}

/* ---------- Diary and story cards ---------- */

// Entries without a photo get a view of their place, a different one for each where possible.
const VIEWS = {
  olives: [[-40, -36], [-90, -76]], terraces: [[-28, -20], [-96, -76]], vineyard: [[-36, -26], [-96, -76]],
};
const drawings = {};
function drawingOf(entry) {
  const { place } = entry, older = diary.filter((e) => e.place === place).reverse().indexOf(entry);
  const view = older % VIEWS[place].length;
  return drawings[place + view] ??= bake(160, 100, (g) =>
    drawScreen(g, SCREEN_OF[place], ...VIEWS[place][view])).toDataURL();
}
function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
}
function entryNode(e) {
  const node = el("article", "entry"), img = el("img", e.photo ? "" : "drawn"), body = el("div");
  img.src = e.photo || drawingOf(e);
  img.alt = e.photo ? e.alt : "";
  body.append(el("p", "meta", [places[e.place].name, e.date].filter(Boolean).join(", ")), el("h3", "", e.title), el("p", "text", e.text));
  node.append(img, body);
  return node;
}

const card = $("card");
let afterCard = null;
function openCard(place, then) {
  held.clear(); afterCard = then;
  $("card-status").textContent = `En la tierra de verdad: ${places[place].status.toLowerCase()}`;
  $("card-title").textContent = places[place].name;
  $("card-entries").replaceChildren(...diary.filter((e) => e.place === place).map(entryNode));
  card.showModal();
  card.scrollTop = 0;
}
$("card-close").onclick = () => card.close();
card.addEventListener("keydown", (e) => { if (e.repeat && (e.key === "Enter" || e.key === " ")) e.preventDefault(); });
card.addEventListener("close", () => {
  $("game").focus({ preventScroll: true });
  const then = afterCard;
  afterCard = null;
  then?.();
});

/* ---------- Controls ---------- */

const KEYS = {
  ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
  KeyW: "up", KeyS: "down", KeyA: "left", KeyD: "right",
  Space: "act", Enter: "act", KeyZ: "act", KeyX: "act",
};
let gameInView = true;
new IntersectionObserver(([e]) => { gameInView = e.intersectionRatio > .5; if (!gameInView) held.clear(); },
  { threshold: [0, .5, 1] }).observe(canvas);

function press(key) { if (key === "act") act(); else { held.delete(key); held.add(key); } }
document.addEventListener("keydown", (e) => {
  const key = KEYS[e.code];
  if (!key || card.open || !gameInView || e.metaKey || e.ctrlKey || e.altKey) return;
  if (key === "act" && e.target.closest?.("a, button")) return;
  e.preventDefault();
  if (!e.repeat) press(key);
});
document.addEventListener("keyup", (e) => held.delete(KEYS[e.code]));
addEventListener("blur", () => held.clear());

for (const b of document.querySelectorAll(".pad button")) {
  const key = b.dataset.key;
  b.addEventListener("pointerdown", (e) => { e.preventDefault(); b.classList.add("on"); press(key); });
  for (const up of ["pointerup", "pointercancel", "pointerleave"])
    b.addEventListener(up, () => { b.classList.remove("on"); held.delete(key); });
  b.addEventListener("contextmenu", (e) => e.preventDefault());
}
canvas.addEventListener("click", () => { if (mode === "title" || talk) act(); });

$("sound").onclick = (e) => {
  soundOn = !soundOn;
  e.currentTarget.textContent = soundOn ? "Sonido: sí" : "Sonido: no";
};
$("restart").onclick = () => {
  try { localStorage.removeItem(SAVE); } catch { /* nothing saved */ }
  load();
  mode = "title"; screen = 0; slide = talk = null; carrying = -1;
  Object.assign(hero, START);
  $("game").focus({ preventScroll: true });
};

// Scale by whole device pixels so every game pixel is the same size.
function fit() {
  const touch = matchMedia("(pointer: coarse)").matches, dpr = devicePixelRatio || 1;
  const room = Math.min(document.documentElement.clientWidth / W, (innerHeight - (touch ? 290 : 90)) / H);
  const k = touch && dpr < 2 ? room : Math.max(1, Math.floor(room * dpr)) / dpr;
  canvas.style.width = W * k + "px"; canvas.style.height = H * k + "px";
}
addEventListener("resize", fit);

/* ---------- Go ---------- */

load();
fit();
$("entries").append(...diary.map(entryNode));

let last = 0, owed = 0;
function frame(now) {
  owed = Math.min(owed + now - last, 100); last = now;
  while (owed >= 1000 / 60) { owed -= 1000 / 60; if (!card.open) step(); }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// For testing: open index.html#debug to drive the game by hand.
if (location.hash === "#debug") window.debugGame = {
  press, release: (k) => held.delete(k), draw,
  step: (n = 1) => { while (n--) step(); },
  look: () => ({ mode, screen, x: hero.x, y: hero.y, carrying, talk: talk?.pages.flat().join(" "), card: card.open, game }),
};
})();
