// Jeux de 6e : Rapporteur (estimer et construire des angles) et Mission robot (programmer un déplacement).
// Logique pure, sans affichage : testée par tests/games6.test.mjs.
import { rand, pick, shuffle } from './util.js';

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

// Pour varier les phrases d'encouragement.
export const cheer = () => pick(['Bravo !', 'Super !', 'Génial !', 'Bien joué !', 'Excellent !']);
