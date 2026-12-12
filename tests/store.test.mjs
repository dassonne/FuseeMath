// Sauvegarde, restauration et reprise de mission.
// Lancer : node tests/store.test.mjs
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };

const Store = await import('../js/store.js');
const { buildMission, buildFlash, PLANETS } = await import('../js/skills.js');

let failures = 0;
const check = (ok, msg) => { if (!ok) { failures++; console.error('✗', msg); } };

// Première ouverture après la mise à jour : l'ancienne progression (un seul joueur) devient le premier joueur.
mem.set('fusee-maths-v1', JSON.stringify({ name: 'Chloé', pin: '1234', stars: 42, missions: 7, planets: { calcul: { level: 3, xp: 2, played: 4, master: false, nodes: { 0: 3, 1: 2 } } }, aliens: ['calcul-1'] }));
mem.set('fusee-maths-mission', JSON.stringify({ idx: 1, questions: [{}, {}], savedAt: Date.now() }));
const state = Store.load();
check(state.name === 'Chloé' && state.stars === 42 && state.planets.calcul.level === 3 && state.aliens.length === 1 && state.id, 'migration : progression reprise sans perte');
check(Store.profiles().length === 1, 'migration : un seul joueur');
check(Store.getPin() === '1234' && !('pin' in state), 'migration : le code parent devient celui de l\'appareil');
check(Store.loadMission()?.idx === 1, 'migration : la mission en cours est reprise');
Store.clearMission();
check(Store.load().id === state.id && Store.profiles().length === 1, 'la migration n\'a lieu qu\'une fois');

// Deuxième joueur, en 6e : progressions séparées.
const leo = Store.newProfile();
Object.assign(leo, { name: 'Léo', grade: '6e', rocket: 'bleu' });
Store.save(leo);
check(Store.profiles().length === 2 && Store.load().name === 'Léo', 'nouveau joueur créé et sélectionné');
Store.finishMission(leo, { planetId: 'decimaux', score: 5, total: 5, kind: 'normal', won: true, passed: true, node: 0 });
Store.save(leo);
Store.saveMission({ planetId: 'decimaux', kind: 'normal', node: 1, questions: [{}, {}, {}], idx: 2, score: 2, hits: 2, results: [] });
const chloe = Store.switchProfile(state.id);
check(chloe.name === 'Chloé' && chloe.stars === 42 && chloe.planets.decimaux.xp === 0, 'Chloé retrouve sa progression');
check(Store.loadMission() === null, 'la mission de Léo n\'apparaît pas chez Chloé');
chloe.stars += 3; Store.save(chloe);
const leo2 = Store.switchProfile(leo.id);
check(leo2.stars === 3 && leo2.planets.decimaux.xp === 1 && leo2.grade === '6e', 'Léo retrouve sa progression');
check(Store.loadMission()?.idx === 2, 'Léo retrouve sa mission en cours');
check(Store.switchProfile('inconnu') === null && Store.load().id === leo.id, 'joueur inconnu : rien ne change');

// Sauvegarde de tous les joueurs : le code parent n'est pas exporté, il est gardé à la restauration.
const file = Store.exportBackup();
check(!file.includes('1234'), 'le code parent ne doit pas être dans la sauvegarde');
const fromFile = Store.importBackup(file);
check(fromFile.length === 2 && fromFile[0].name === 'Chloé' && fromFile[0].stars === 45 && fromFile[0].planets.calcul.level === 3 && fromFile[1].name === 'Léo', 'restauration depuis un fichier');
check(fromFile[0].planets.temps && fromFile[0].records.memory === 0, 'la restauration complète les champs manquants');

// Code de sauvegarde (base64) avec accents, et code découpé en plusieurs lignes au copier-coller.
const code = Store.backupCode(Store.profiles());
check(/^[A-Za-z0-9+/=]+$/.test(code), 'le code ne contient que des caractères simples');
check(Store.importBackup(code)[0].name === 'Chloé', 'restauration depuis un code (accents)');
check(Store.importBackup(code.replace(/(.{60})/g, '$1\n '))[1].stars === 3, 'code avec retours à la ligne');

// Ancienne sauvegarde (version 1, un seul joueur) : acceptée, notions renommées migrées.
const v1 = { app: 'fusee-maths', version: 1, state: { name: 'Inès', stars: 5, planets: {}, skills: { g_clock: { attempts: 4, firstTry: 3, last: null } } } };
const fromV1 = Store.importBackup(JSON.stringify(v1));
check(fromV1.length === 1 && fromV1[0].id && fromV1[0].skills.t_clock?.attempts === 4, 'sauvegarde version 1 et migration des anciennes notions');

// Fichiers invalides.
for (const bad of ['', 'bonjour', '{}', '{"app":"autre","state":{"stars":1,"planets":{}}}', JSON.stringify({ app: 'fusee-maths', state: { stars: 'x' } }), JSON.stringify({ app: 'fusee-maths', profiles: [] })]) {
  let threw = false;
  try { Store.importBackup(bad); } catch (e) { threw = /sauvegarde de Fusée Maths/.test(e.message); }
  check(threw, `sauvegarde invalide refusée : ${bad.slice(0, 30)}`);
}

// Restauration : remplace tous les joueurs, garde le code parent.
Store.restoreProfiles(fromV1);
check(Store.profiles().length === 1 && Store.load().name === 'Inès' && Store.getPin() === '1234', 'restauration : joueurs remplacés, code parent gardé');
Store.restoreProfiles(fromFile);
check(Store.profiles().map((p) => p.name).join() === 'Chloé,Léo', 'restauration des deux joueurs');

// Suppression d'un joueur.
Store.switchProfile(fromFile[1].id);
Store.deleteProfile(fromFile[1].id);
check(Store.profiles().length === 1 && Store.load().name === 'Chloé', 'joueur supprimé, retour au joueur restant');
const reset = Store.reset(Store.load());
check(reset.name === 'Chloé' && reset.stars === 0 && reset.id === Store.load().id, 'remise à zéro d\'un joueur');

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
const mKey = 'fusee-maths-mission-' + Store.load().id;
const snap = JSON.parse(localStorage.getItem(mKey));
localStorage.setItem(mKey, JSON.stringify({ ...snap, savedAt: Date.now() - 3 * 24 * 3600 * 1000 }));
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
console.log('OK — joueurs, sauvegarde, restauration et reprise de mission');
