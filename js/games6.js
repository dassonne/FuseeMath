// Jeux de 6e : Rapporteur (estimer et construire des angles), Mission robot (programmer un déplacement)
// et Juste estimation (choisir l'ordre de grandeur d'un calcul, contre la montre).
// Logique pure, sans affichage : testée par tests/games6.test.mjs.
import { rand, pick, shuffle, fmt, dec } from './util.js';

// ------------------------------------------------------------------ Rapporteur
// 8 manches : une sur deux, estimer un angle dessiné ; sinon, construire un angle donné sans voir la mesure.
// Points par manche selon l'écart : ≤ 5° → 3, ≤ 10° → 2, ≤ 20° → 1, au-delà → 0.
export const PROTRACTOR = { rounds: 8, goal: 18 };

export function protractorRounds(n = PROTRACTOR.rounds) {
  const out = [];
  const used = new Set();
  for (let i = 0; i < n; i++) {
    let deg;
    do { deg = 5 * rand(3, 34); } while (used.has(deg)); // de 15° à 170°, sans répétition
    used.add(deg);
    const mode = i % 2 === 0 ? 'estimate' : 'build';
    // Les deux côtés restent dans le demi-plan supérieur (visibles en entier).
    const rot = mode === 'estimate' ? 5 * rand(0, (180 - deg) / 5) : 0;
    out.push({ mode, deg, rot });
  }
  return out;
}

export function protractorPoints(diff) {
  const d = Math.abs(diff);
  return d <= 5 ? 3 : d <= 10 ? 2 : d <= 20 ? 1 : 0;
}

// ------------------------------------------------------------------ Mission robot
// Grille vue de dessus ; le robot avance d'une case ou tourne d'un quart de tour sur place
// (à gauche ou à droite, par rapport à lui, comme dans Scratch). Il doit finir sur le cristal
// sans sortir de la grille ni heurter un rocher.
export const ROBOT = { rounds: 5, goal: 12, size: 6 };
export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // nord, est, sud, ouest
export const DIR_NAMES = ['le nord', 'l\'est', 'le sud', 'l\'ouest'];
export const COMMANDS = { F: 'Avancer', L: 'Tourner à gauche', R: 'Tourner à droite' };

const key = (x, y) => `${x},${y}`;

// Exécute un programme. Renvoie le chemin (positions successives) et le résultat :
// 'ok' (sur le cristal), 'wall' (sortie de la grille), 'rock' (rocher), 'short' (arrêté ailleurs).
export function runProgram(grid, program) {
  const rocks = new Set(grid.rocks);
  let { x, y, d } = grid.start;
  const path = [{ x, y, d }];
  for (const c of program) {
    if (c === 'L') d = (d + 3) % 4;
    else if (c === 'R') d = (d + 1) % 4;
    else if (c === 'F') {
      const nx = x + DIRS[d][0], ny = y + DIRS[d][1];
      if (nx < 0 || ny < 0 || nx >= grid.size || ny >= grid.size) return { path, status: 'wall', at: { x: nx, y: ny } };
      if (rocks.has(key(nx, ny))) return { path, status: 'rock', at: { x: nx, y: ny } };
      x = nx; y = ny;
    }
    path.push({ x, y, d });
  }
  return { path, status: x === grid.target.x && y === grid.target.y ? 'ok' : 'short' };
}

// Programme le plus court (parcours en largeur sur position + orientation).
export function shortest(grid) {
  const rocks = new Set(grid.rocks);
  const s = grid.start;
  const id = (x, y, d) => `${x},${y},${d}`;
  const prev = new Map([[id(s.x, s.y, s.d), null]]);
  const queue = [[s.x, s.y, s.d]];
  while (queue.length) {
    const [x, y, d] = queue.shift();
    if (x === grid.target.x && y === grid.target.y) {
      const prog = [];
      let k = id(x, y, d);
      while (prev.get(k)) { const [from, c] = prev.get(k); prog.unshift(c); k = from; }
      return prog;
    }
    const nx = x + DIRS[d][0], ny = y + DIRS[d][1];
    const next = [['L', x, y, (d + 3) % 4], ['R', x, y, (d + 1) % 4]];
    if (nx >= 0 && ny >= 0 && nx < grid.size && ny < grid.size && !rocks.has(key(nx, ny))) next.unshift(['F', nx, ny, d]);
    for (const [c, a, b, e] of next) {
      const k = id(a, b, e);
      if (!prev.has(k)) { prev.set(k, [id(x, y, d), c]); queue.push([a, b, e]); }
    }
  }
  return null;
}

// Difficulté croissante : nombre de rochers et longueur du programme le plus court.
const ROBOT_LEVELS = [
  { rocks: 0, min: 3, max: 4, turns: 0 },
  { rocks: 2, min: 4, max: 6, turns: 1 },
  { rocks: 4, min: 6, max: 8, turns: 2 },
  { rocks: 6, min: 7, max: 9, turns: 2 },
  { rocks: 8, min: 8, max: 11, turns: 3 },
];

export function robotGrid(round) {
  const L = ROBOT_LEVELS[Math.min(round, ROBOT_LEVELS.length - 1)];
  const n = ROBOT.size;
  for (let tries = 0; tries < 2000; tries++) {
    const cells = shuffle(Array.from({ length: n * n }, (_, i) => [i % n, Math.floor(i / n)]));
    const [sx, sy] = cells[0], [tx, ty] = cells[1];
    const grid = {
      size: n, start: { x: sx, y: sy, d: rand(0, 3) }, target: { x: tx, y: ty },
      rocks: cells.slice(2, 2 + L.rocks).map(([x, y]) => key(x, y)),
    };
    const best = shortest(grid);
    if (!best || best.length < L.min || best.length > L.max) continue;
    if (best.filter((c) => c !== 'F').length < L.turns) continue;
    return { ...grid, best: best.length, maxLength: best.length + 6 };
  }
  // Grille de secours (jamais atteinte en pratique).
  return { size: n, start: { x: 0, y: n - 1, d: 0 }, target: { x: 0, y: n - 4 }, rocks: [], best: 3, maxLength: 9 };
}

// Points d'une mission robot : réussie au 1er essai → 3, au 2e → 2, ensuite → 1 ; solution montrée → 0.
export const robotPoints = (failedRuns, solved) => (solved ? Math.max(1, 3 - failedRuns) : 0);

// ------------------------------------------------------------------ Juste estimation
// 10 calculs à estimer sans les poser : on arrondit chaque nombre, on calcule de tête, et on choisit
// parmi 4 propositions celle qui est la plus proche du résultat exact, avant la fin du chrono.
// Points : 3 si la réponse est juste dans la première moitié du temps, 2 ensuite, 0 sinon.
export const ESTIMATE = { rounds: 10, seconds: 15, goal: 20 };

const noisy = (x, spread) => x + (Math.random() * 2 - 1) * spread; // x à ±spread près
const oneDec = (x) => dec(x, 1);
const PEOPLE = ['Léa', 'Hugo', 'Inès', 'Noah', 'Jade', 'Adam', 'Emma', 'Yanis'];

// Chaque générateur renvoie { prompt, exact, E (estimation), how (calcul arrondi), others (pièges), unit }.
const ESTIMATORS = {
  // 49,8 × 3,1 ≈ 50 × 3 = 150
  mul() {
    const A = pick([20, 30, 40, 50, 60, 70, 80, 90, 200, 300, 400, 500]), B = rand(2, 9);
    let a = oneDec(noisy(A, A * 0.04)), b = oneDec(noisy(B, 0.2));
    if (a === A) a = oneDec(A - 0.2);
    if (b === B) b = oneDec(B + 0.1);
    const E = A * B;
    return { prompt: `${fmt(a)} × ${fmt(b)}`, exact: a * b, E, how: `${fmt(A)} × ${B} = ${fmt(E)}`, others: [E / 10, E * 10, E / 100, E * 100, E + A, E - A] };
  },
  // 612 ÷ 2,9 ≈ 600 ÷ 3 = 200
  div() {
    const E = pick([20, 30, 40, 50, 60, 70, 80, 90, 200, 300]), B = rand(2, 9), A = E * B;
    const a = Math.round(noisy(A, A * 0.02)) || A + 1, b = oneDec(B + pick([-0.1, 0.1, 0.2, -0.2]));
    return { prompt: `${fmt(a)} ÷ ${fmt(b)}`, exact: a / b, E, how: `${fmt(A)} ÷ ${B} = ${fmt(E)}`, others: [E / 10, E * 10, E * 100, E + E / 2] };
  },
  // 2 987 + 4 012 ≈ 3 000 + 4 000 = 7 000
  add() {
    const A = 1000 * rand(1, 8), B = 1000 * rand(1, 9 - A / 1000);
    const a = A + rand(-140, 140) || A + 37, b = B + rand(-140, 140) || B - 21;
    const E = A + B;
    return { prompt: `${fmt(a)} + ${fmt(b)}`, exact: a + b, E, how: `${fmt(A)} + ${fmt(B)} = ${fmt(E)}`, others: [E - 1000, E + 1000, E * 10, E / 10, E + 2000] };
  },
  // 8 104 − 2 896 ≈ 8 000 − 3 000 = 5 000
  sub() {
    const A = 1000 * rand(4, 9), B = 1000 * rand(1, A / 1000 - 2);
    const a = A + rand(-140, 140) || A + 12, b = B + rand(-140, 140) || B - 8;
    const E = A - B;
    return { prompt: `${fmt(a)} − ${fmt(b)}`, exact: a - b, E, how: `${fmt(A)} − ${fmt(B)} = ${fmt(E)}`, others: [E - 1000, E + 1000, E * 10, A + B] };
  },
  // 49 % de 812 ≈ 50 % de 800 = 400
  pct() {
    const [p, frac] = pick([[50, 'la moitié'], [25, 'le quart'], [10, 'le dixième']]);
    const N = 100 * rand(2, 9) * (p === 25 ? 4 : 1);
    const q = p === 10 ? 10 : p + pick([-1, 1]), n = N + (rand(-15, 15) || 9);
    const E = (p * N) / 100;
    return { prompt: `${q} % de ${fmt(n)}`, exact: (q * n) / 100, E, how: `${p} % de ${fmt(N)}, c'est ${frac} : ${fmt(E)}`, others: [E * 10, E / 10, E * 2, N] };
  },
  // Situations : prix, distances.
  price() {
    const who = pick(PEOPLE), n = rand(3, 9);
    const [item, P, une] = pick([['livres', 20], ['places de cinéma', 10, true], ['cahiers', 3], ['jeux', 30], ['t-shirts', 15], ['bouteilles de jus', 2, true]]);
    const p = dec(P - pick([0.1, 0.05, 0.2, 0.01]), 2), E = n * P;
    return { prompt: `${who} achète ${n} ${item} à ${p.toFixed(2).replace('.', ',')} € ${une ? 'l\'une' : 'l\'un'}. Combien paie-t-${/^(Léa|Inès|Jade|Emma)$/.test(who) ? 'elle' : 'il'} environ ?`, exact: n * p, E, how: `${n} × ${P} = ${fmt(E)}`, others: [E * 10, E / 10, E * 2, E + 10 * n], unit: '€' };
  },
  trip() {
    const v = pick([50, 60, 80, 90, 100, 110, 120]), t = rand(2, 6);
    const vv = v + pick([-2, -1, 1, 2, 3]), tt = oneDec(t + pick([-0.1, 0.1, -0.2]));
    const E = v * t;
    return { prompt: `Une voiture roule pendant ${fmt(tt)} h à ${vv} km/h. Quelle distance parcourt-elle environ ?`, exact: vv * tt, E, how: `${v} × ${t} = ${fmt(E)}`, others: [E * 10, E / 10, v + t * 10, E + 2 * v], unit: 'km' };
  },
};

// Ordre des manches : additions et soustractions d'abord, puis produits, quotients, pourcentages et situations.
const ESTIMATE_PLAN = [['add', 'sub'], ['add', 'mul'], ['mul', 'sub'], ['mul', 'div'], ['div', 'mul'], ['pct', 'mul'], ['price', 'div'], ['pct', 'trip'], ['trip', 'price'], ['div', 'pct', 'price']];

// Garde 3 pièges plus éloignés du résultat exact que l'estimation, distincts et positifs.
function estimateChoices(q) {
  const far = (d) => Math.abs(q.exact - d) > Math.abs(q.exact - q.E) * 1.5 + 1e-9;
  const traps = [...new Set(q.others.map((x) => dec(x, 2)))].filter((d) => d > 0 && d !== q.E && far(d));
  return shuffle([q.E, ...shuffle(traps).slice(0, 3)]);
}

export function estimateQuestion(round) {
  for (let i = 0; i < 50; i++) {
    const kind = pick(ESTIMATE_PLAN[Math.min(round, ESTIMATE_PLAN.length - 1)]);
    const q = { kind, ...ESTIMATORS[kind]() };
    const choices = estimateChoices(q);
    if (choices.length === 4) return { ...q, exact: dec(q.exact, 4), answer: q.E, choices };
  }
  return estimateQuestion(0);
}

export const estimateRounds = (n = ESTIMATE.rounds) => Array.from({ length: n }, (_, i) => estimateQuestion(i));
export const estimatePoints = (correct, elapsed) => (!correct ? 0 : elapsed <= ESTIMATE.seconds / 2 ? 3 : 2);
export const ESTIMATE_KINDS = Object.keys(ESTIMATORS);

// Pour varier les phrases d'encouragement.
export const cheer = () => pick(['Bravo !', 'Super !', 'Génial !', 'Bien joué !', 'Excellent !']);
