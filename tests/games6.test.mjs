// Jeux de 6e : Rapporteur et Mission robot.
// Lancer : node tests/games6.test.mjs
const G = await import('../js/games6.js');
const Store = await import('../js/store.js');

let failures = 0;
const check = (ok, msg) => { if (!ok) { failures++; console.error('✗', msg); } };

// Rapporteur : angles variés, entièrement visibles, une manche sur deux à construire.
for (let i = 0; i < 500; i++) {
  const rounds = G.protractorRounds();
  check(rounds.length === G.PROTRACTOR.rounds, 'nombre de manches');
  check(new Set(rounds.map((r) => r.deg)).size === rounds.length, 'pas deux fois le même angle');
  for (const [k, r] of rounds.entries()) {
    check(r.deg >= 15 && r.deg <= 170 && r.deg % 5 === 0, `angle ${r.deg}`);
    check(r.rot >= 0 && r.rot + r.deg <= 180, `angle visible en entier (${r.rot} + ${r.deg})`);
    check(r.mode === (k % 2 ? 'build' : 'estimate'), 'alternance estimer / construire');
  }
}
check([0, 5, -5].every((d) => G.protractorPoints(d) === 3) && G.protractorPoints(10) === 2 && G.protractorPoints(-20) === 1 && G.protractorPoints(21) === 0, 'points du Rapporteur');
check(G.PROTRACTOR.goal <= G.PROTRACTOR.rounds * 3, 'objectif du Rapporteur atteignable');

// Mission robot : chaque grille a une solution de la bonne longueur, que l'exécution valide.
for (let round = 0; round < G.ROBOT.rounds; round++) {
  for (let i = 0; i < 300; i++) {
    const g = G.robotGrid(round);
    const sol = G.shortest(g);
    check(sol && sol.length === g.best, `solution la plus courte (mission ${round + 1})`);
    check(G.runProgram(g, sol).status === 'ok', `la solution mène au cristal (mission ${round + 1})`);
    check(g.maxLength >= g.best, 'place suffisante dans le programme');
    check(!g.rocks.includes(`${g.start.x},${g.start.y}`) && !g.rocks.includes(`${g.target.x},${g.target.y}`), 'ni le rover ni le cristal sur un rocher');
    check(g.start.x !== g.target.x || g.start.y !== g.target.y, 'le rover ne part pas du cristal');
    // Une instruction de moins ne suffit jamais.
    check(G.runProgram(g, sol.slice(0, -1)).status !== 'ok', 'programme trop court refusé');
  }
}
// Exécution : murs, rochers, rotations.
const g = { size: 3, start: { x: 0, y: 2, d: 0 }, target: { x: 2, y: 0 }, rocks: ['1,1'] };
check(G.runProgram(g, ['F', 'F', 'R', 'F', 'F']).status === 'ok', 'chemin par le bord');
check(G.runProgram(g, ['R', 'F', 'L', 'F']).status === 'rock', 'rocher heurté');
check(G.runProgram(g, ['L', 'F']).status === 'wall', 'sortie de la grille');
check(G.runProgram(g, ['F']).status === 'short', 'arrêt avant le cristal');
check(G.runProgram(g, ['R', 'R', 'R', 'R', 'F']).path.at(-1).y === 1, 'quatre quarts de tour : même direction');
check(G.shortest(g).length === 5, 'plus court chemin autour du rocher');
check(G.robotPoints(0, true) === 3 && G.robotPoints(1, true) === 2 && G.robotPoints(5, true) === 1 && G.robotPoints(0, false) === 0, 'points de la Mission robot');

// Juste estimation : l'estimation proposée est toujours la proposition la plus proche du résultat exact.
const { fmt } = await import('../js/util.js');
const seenKinds = new Set();
for (let i = 0; i < 400; i++) {
  for (const [round, q] of G.estimateRounds().entries()) {
    seenKinds.add(q.kind);
    const tag = `${q.prompt} (manche ${round + 1})`;
    check(q.choices.length === 4 && new Set(q.choices).size === 4 && q.choices.includes(q.answer), `4 propositions distinctes dont la bonne : ${tag}`);
    check(q.choices.every((c) => c > 0 && Number.isFinite(c)), `propositions positives : ${tag}`);
    const dist = (c) => Math.abs(q.exact - c);
    check(q.choices.every((c) => c === q.answer || dist(c) > dist(q.answer) * 1.5), `la bonne réponse est nettement la plus proche : ${tag} → ${q.choices}`);
    check(Math.abs(q.exact - q.answer) / q.answer < 0.15, `l'estimation est proche du résultat exact : ${tag} (${q.exact} ≈ ${q.answer})`);
    check(!/\d\.\d/.test(q.prompt) && !/\d\.\d/.test(q.how) && !/undefined|NaN/.test(q.prompt + q.how), `écriture française : ${tag}`);
    check(q.choices.every((c) => !fmt(c).includes('.')), 'propositions avec virgule');
    if (q.unit === '€') check(/\d,\d\d €/.test(q.prompt) && !/,00 €/.test(q.prompt), `prix avec centimes : ${tag}`);
  }
}
check(G.ESTIMATE_KINDS.every((k) => seenKinds.has(k)), 'tous les types de calcul apparaissent');
check(G.estimatePoints(true, 3) === 3 && G.estimatePoints(true, G.ESTIMATE.seconds - 1) === 2 && G.estimatePoints(false, 1) === 0, 'points de Juste estimation');

// Records et trophées.
const s = Store.fromSaved({ stars: 0, planets: {}, grade: '6e' });
const out = Store.finishArcade(s, { game: 'rapporteur', score: 19, total: 24 });
check(s.records.rapporteur === 19 && out.stars === 3 && out.newBadges.some((b) => b.id === 'rapporteur'), 'record et trophée du Rapporteur');
const out2 = Store.finishArcade(s, { game: 'robot', score: 7, total: 15 });
check(s.records.robot === 7 && out2.stars === 2 && !out2.newBadges.some((b) => b.id === 'robot'), 'Mission robot : record sans trophée');
Store.finishArcade(s, { game: 'robot', score: 13, total: 15 });
check(s.badges.includes('robot'), 'trophée Programmeur');
const out3 = Store.finishArcade(s, { game: 'estimation', score: 21, total: 30 });
check(s.records.estimation === 21 && out3.stars === 3 && out3.newBadges.some((b) => b.id === 'estimation'), 'record et trophée de Juste estimation');

if (failures) { console.error(`\n${failures} échec(s)`); process.exit(1); }
console.log('OK — Rapporteur, Mission robot et Juste estimation');
