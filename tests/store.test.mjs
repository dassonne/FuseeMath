// Sauvegarde, restauration et reprise de mission.
// Lancer : node tests/store.test.mjs
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };

const Store = await import('../js/store.js');
const { buildMission, buildFlash, PLANETS } = await import('../js/skills.js');

let failures = 0;
const check = (ok, msg) => { if (!ok) { failures++; console.error('✗', msg); } };

// Une progression avec un peu de tout, y compris des accents.
const state = Store.load();
Object.assign(state, { name: 'Chloé', pin: '1234', stars: 42, missions: 7 });
state.planets.calcul = { ...state.planets.calcul, level: 3, xp: 2, nodes: { 0: 3, 1: 2 } };
state.aliens.push('calcul-1');
Store.save(state);
check(Store.load().stars === 42 && Store.load().name === 'Chloé', 'la progression est relue après enregistrement');

// Fichier de sauvegarde : le code parent n'est pas exporté, il est gardé à la restauration.
const file = Store.exportBackup(state);
check(!file.includes('1234'), 'le code parent ne doit pas être dans la sauvegarde');
const other = { ...Store.load(), pin: '9999' };
const fromFile = Store.importBackup(file, other);
check(fromFile.stars === 42 && fromFile.name === 'Chloé' && fromFile.planets.calcul.level === 3, 'restauration depuis un fichier');
check(fromFile.pin === '9999', 'le code parent de l\'appareil est conservé');
check(fromFile.planets.temps && fromFile.records.memory === 0, 'la restauration complète les champs manquants');

// Code de sauvegarde (base64) avec accents, et code découpé en plusieurs lignes au copier-coller.
const code = Store.backupCode(state);
check(/^[A-Za-z0-9+/=]+$/.test(code), 'le code ne contient que des caractères simples');
check(Store.importBackup(code, other).name === 'Chloé', 'restauration depuis un code (accents)');
check(Store.importBackup(code.replace(/(.{60})/g, '$1\n '), other).stars === 42, 'code avec retours à la ligne');

// Ancienne sauvegarde : les notions renommées sont migrées.
const old = JSON.parse(file);
old.state.skills = { g_clock: { attempts: 4, firstTry: 3, last: null } };
check(Store.importBackup(JSON.stringify(old), other).skills.t_clock?.attempts === 4, 'migration des anciennes notions');

// Fichiers invalides.
for (const bad of ['', 'bonjour', '{}', '{"app":"autre","state":{"stars":1,"planets":{}}}', JSON.stringify({ app: 'fusee-maths', state: { stars: 'x' } })]) {
  let threw = false;
  try { Store.importBackup(bad, other); } catch (e) { threw = /sauvegarde de Fusée Maths/.test(e.message); }
  check(threw, `sauvegarde invalide refusée : ${bad.slice(0, 30)}`);
}

// Mission en cours : toutes les questions doivent survivre à l'enregistrement (JSON).
for (let L = 1; L <= 5; L++) {
  const levels = Object.fromEntries(PLANETS.map((p) => [p.id, L]));
  for (const p of PLANETS) {
    for (let i = 0; i < 30; i++) {
      const questions = buildMission(levels, 8, [], p.id, {});
      check(JSON.stringify(JSON.parse(JSON.stringify(questions))) === JSON.stringify(questions), `questions sérialisables ${p.id} L${L}`);
    }
  }
}
const mission = { planetId: 'calcul', kind: 'flash', node: 3, questions: buildFlash(1, 12), idx: 4, score: 3, hits: 3, results: [true, true, false, true], foe: { id: 'calcul-boss-1', name: 'Général Éclair' }, theme: 'calcul', deadline: Date.now() + 90000 };
Store.saveMission(mission);
const back = Store.loadMission();
check(back && back.idx === 4 && back.score === 3 && back.questions.length === 12 && back.foe.name === 'Général Éclair', 'reprise de mission');
check(back.left > 85000 && back.left <= 90000, `temps restant au chronomètre conservé (${back && back.left})`);
Store.saveMission({ ...mission, deadline: Date.now() - 1000 });
check(Store.loadMission() === null, 'chronomètre écoulé : pas de reprise');
Store.saveMission({ ...mission, deadline: null, idx: 12 });
check(Store.loadMission() === null, 'mission terminée : pas de reprise');
Store.saveMission({ ...mission, deadline: null });
const snap = JSON.parse(localStorage.getItem('fusee-maths-mission'));
localStorage.setItem('fusee-maths-mission', JSON.stringify({ ...snap, savedAt: Date.now() - 3 * 24 * 3600 * 1000 }));
check(Store.loadMission() === null, 'mission trop ancienne oubliée');
Store.saveMission({ ...mission, deadline: null });
Store.clearMission();
check(Store.loadMission() === null, 'mission effacée');

// Classe : une ancienne sauvegarde (sans classe) reste en CE1 ; la 6e a ses planètes, records et trophées.
check(Store.fromSaved({ stars: 3, planets: {} }).grade === 'ce1', 'ancienne sauvegarde : classe CE1 par défaut');
const six = Store.fromSaved({ stars: 0, planets: {}, grade: '6e' });
check(six.planets.decimaux && six.planets.donnees && six.planets.nombres, 'les planètes des deux classes existent');
const outV = Store.finishArcade(six, { game: 'virgule', score: 11, total: 12 });
check(six.records.virgule === 11 && outV.newBadges.some((b) => b.id === 'virgule'), 'record et trophée du Défi virgule');
const outM = Store.finishArcade(six, { game: 'memory6', score: 9, total: 6 });
check(six.records.memory6 === 9 && outM.stars === 3, 'memory des écritures : record en coups');
Store.finishArcade(six, { game: 'memory6', score: 12, total: 6 });
check(six.records.memory6 === 9, 'memory : le record est le plus petit nombre de coups');
for (const p of ['decimaux', 'fractions', 'algebre', 'geometrie', 'mesures', 'donnees']) Store.finishMission(six, { planetId: p, score: 5, total: 5, kind: 'normal', won: true, passed: true, alienId: `${p}-1`, node: 0 });
check(six.badges.includes('tour'), 'tour des planètes de 6e');
check(six.planets.decimaux.xp === 1 && six.planets.nombres.xp === 0, 'la progression de 6e ne touche pas celle du CE1');

if (failures) { console.error(`\n${failures} échec(s)`); process.exit(1); }
console.log('OK — sauvegarde, restauration et reprise de mission');
