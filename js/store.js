// Progression sauvegardée sur l'appareil (localStorage), sans compte ni serveur.
import { PLANETS, planetsFor, factKey } from './skills.js';
import { todayStr, dayStr } from './util.js';
import { PROTRACTOR, ROBOT, ESTIMATE } from './games6.js';

const KEY = 'fusee-maths-v1'; // ancienne sauvegarde (un seul joueur), reprise au premier lancement
const MISSION_KEY = 'fusee-maths-mission';
export const MISSION_SIZE = 5;
export const XP_TO_BOSS = 3; // étapes réussies avant d'affronter le boss du niveau
export const PASS_SCORE = 3; // réponses justes du premier coup (sur 5) pour réussir une étape

// Carte d'aventure : chaque niveau compte 3 étapes puis un boss, soit 20 étapes par planète.
export const NODES_PER_LEVEL = XP_TO_BOSS + 1;
export const NODES = 5 * NODES_PER_LEVEL;
export const nodeLevel = (i) => Math.floor(i / NODES_PER_LEVEL) + 1;
export const isBossNode = (i) => i % NODES_PER_LEVEL === NODES_PER_LEVEL - 1;
export const currentNode = (p) => (p.master ? NODES : (p.level - 1) * NODES_PER_LEVEL + Math.min(p.xp, XP_TO_BOSS));
export const DAILY_GOAL = 3; // missions par jour (~10-15 minutes)
export const BOSS = { size: 8, toWin: 6 };
export const FLASH = { size: 12, seconds: 180, toWin: 10 }; // fluence fin de CE1 : 12 calculs en 3 minutes
export const TABLES_CHALLENGE = { seconds: 60, goal: 8 }; // fluence fin de CE1 : 8 résultats de tables en 1 minute

export const ALIEN_NAMES = {
  nombres: ['Bloup', 'Dizou', 'Centi', 'Grobo', 'Millux'],
  calcul: ['Plussy', 'Moinsor', 'Foisy', 'Calcula', 'Opéron'],
  problemes: ['Énigmo', 'Questo', 'Rébus', 'Malino', 'Sphinxy'],
  grandeurs: ['Mesuro', 'Équerro', 'Géomo', 'Kilox', 'Règlo'],
  temps: ['Tic', 'Tac', 'Minuto', 'Horlox', 'Calendo'],
  decimaux: ['Virgulo', 'Décimo', 'Centix', 'Millia', 'Arrondo'],
  fractions: ['Tiersy', 'Quartix', 'Fractor', 'Mixto', 'Pourcento'],
  algebre: ['Barro', 'Propor', 'Motifo', 'Échello', 'Inconnux'],
  geometrie: ['Angly', 'Compasso', 'Symétro', 'Bissecto', 'Cubix'],
  mesures: ['Métrix', 'Airo', 'Volumo', 'Durax', 'Pi-Pi'],
  donnees: ['Bitou', 'Proba', 'Algo', 'Robo', 'Datax'],
};
export const BOSS_NAMES = {
  nombres: 'Capitaine Numéros', calcul: 'Général Éclair', problemes: 'Grand Énigmator', grandeurs: 'Reine Géométra', temps: 'Maître du Temps',
  decimaux: 'Amiral Virgule', fractions: 'Duchesse Fraction', algebre: 'Professeur Inconnu', geometrie: 'Architecte Compas', mesures: 'Gardien de Pi', donnees: 'IA Suprême',
};
export const ALIEN_COLORS = {
  nombres: '#ff9f43', calcul: '#4d8dff', problemes: '#3ddc84', grandeurs: '#c77dff', temps: '#2ec4b6',
  decimaux: '#ffb020', fractions: '#ff5c8a', algebre: '#3ddc84', geometrie: '#c77dff', mesures: '#4d8dff', donnees: '#2ec4b6',
};

export const ROCKETS = [
  { id: 'rouge', color: '#ff4d4d', name: 'Rouge', stars: 0 },
  { id: 'bleu', color: '#4d8dff', name: 'Bleue', stars: 0 },
  { id: 'vert', color: '#3ddc84', name: 'Verte', stars: 10 },
  { id: 'violet', color: '#b05cff', name: 'Violette', stars: 25 },
  { id: 'or', color: '#ffc93c', name: 'Dorée', stars: 50 },
  { id: 'arc', color: 'arc', name: 'Arc-en-ciel', stars: 100 },
];

export const BADGES = [
  { id: 'premier-vol', icon: '🚀', name: 'Premier décollage', desc: 'Termine ta première mission', test: (s) => s.missions >= 1 },
  { id: 'sans-faute', icon: '🎯', name: 'Sans faute', desc: 'Réussis une mission sans aucune erreur', test: (s) => s.perfect >= 1 },
  { id: 'tour', icon: '🪐', name: 'Tour des planètes', desc: 'Fais une mission sur chaque planète', test: (s) => planetsFor(s.grade).every((p) => s.planets[p.id].played > 0) },
  { id: 'objectif', icon: '✅', name: 'Objectif atteint', desc: `Fais ${DAILY_GOAL} missions dans la journée`, test: (s) => s.goalsMet >= 1 },
  { id: 'boss1', icon: '⚔️', name: 'Chasseur de boss', desc: 'Bats ton premier boss', test: (s) => s.bossWins >= 1 },
  { id: 'eclair', grade: 'ce1', icon: '⚡', name: 'Éclair', desc: 'Gagne un Défi éclair (12 calculs en 3 minutes)', test: (s) => s.flashWins >= 1 },
  { id: 'virgule', grade: '6e', icon: '🔟', name: 'As de la virgule', desc: `Réussis ${FLASH.toWin} calculs au Défi virgule`, test: (s) => s.records.virgule >= FLASH.toWin },
  { id: 'tables8', icon: '✖️', name: 'As des tables', desc: `Trouve ${TABLES_CHALLENGE.goal} résultats de tables en 1 minute`, test: (s) => s.records.tables >= TABLES_CHALLENGE.goal },
  { id: 'memory', grade: 'ce1', icon: '🃏', name: 'Bonne mémoire', desc: 'Termine un memory des fractions', test: (s) => s.records.memory > 0 },
  { id: 'rapporteur', grade: '6e', icon: '📐', name: 'Œil de lynx', desc: `Marque ${PROTRACTOR.goal} points au Rapporteur`, test: (s) => s.records.rapporteur >= PROTRACTOR.goal },
  { id: 'robot', grade: '6e', icon: '🤖', name: 'Programmeur', desc: `Marque ${ROBOT.goal} points en Mission robot`, test: (s) => s.records.robot >= ROBOT.goal },
  { id: 'estimation', grade: '6e', icon: '🎯', name: 'Flair des nombres', desc: `Marque ${ESTIMATE.goal} points à Juste estimation`, test: (s) => s.records.estimation >= ESTIMATE.goal },
  { id: 'memory6', grade: '6e', icon: '🃏', name: 'Mille écritures', desc: 'Termine un memory des écritures', test: (s) => s.records.memory6 > 0 },
  { id: 'explorateur', icon: '🧭', name: 'Explorateur', desc: 'Termine 10 missions', test: (s) => s.missions >= 10 },
  { id: 'serie3', icon: '🔥', name: 'Régulier', desc: 'Joue 3 jours de suite', test: (s) => s.bestStreak >= 3 },
  { id: 'album10', icon: '👾', name: 'Collectionneur', desc: 'Capture 10 aliens', test: (s) => s.aliens.length >= 10 },
  { id: 'etoiles50', icon: '🌟', name: 'Chasseur d\'étoiles', desc: 'Gagne 50 étoiles', test: (s) => s.stars >= 50 },
  { id: 'objectif5', icon: '🗓️', name: 'Bon élève', desc: 'Atteins l\'objectif du jour 5 fois', test: (s) => s.goalsMet >= 5 },
  { id: 'precision', icon: '🏹', name: 'Précision', desc: 'Réussis 10 missions sans faute', test: (s) => s.perfect >= 10 },
  { id: 'astronaute', icon: '👩‍🚀', name: 'Astronaute', desc: 'Termine 30 missions', test: (s) => s.missions >= 30 },
  { id: 'serie7', icon: '📅', name: 'Une semaine dans l\'espace', desc: 'Joue 7 jours de suite', test: (s) => s.bestStreak >= 7 },
  ...PLANETS.map((p) => ({
    id: 'max-' + p.id, grade: p.grade, icon: '👑', name: 'Maître de ' + p.name, desc: `Bats le boss du niveau 5 sur ${p.name}`, test: (s) => s.planets[p.id].master,
  })),
];

function defaults() {
  return {
    id: null, name: '', grade: 'ce1', rocket: 'rouge', stars: 0, missions: 0, perfect: 0, bossWins: 0, flashWins: 0,
    planets: Object.fromEntries(PLANETS.map((p) => [p.id, { level: 1, xp: 0, played: 0, master: false, nodes: {} }])),
    skills: {}, // id -> { attempts, firstTry, last }
    review: [], // notions ratées récemment, reproposées en priorité
    aliens: [], // aliens capturés (album)
    facts: {}, // faits des tables : '7x8' -> { box: 0..4, seen } (récupération espacée)
    records: { flash: 0, tables: 0, memory: 0, virgule: 0, memory6: 0, rapporteur: 0, robot: 0, estimation: 0 }, // meilleurs scores des défis (memory : moins de coups)
    badges: [], history: [], lastDay: null, streak: 0, bestStreak: 0,
    daily: { date: null, count: 0 }, goalsMet: 0,
    sound: true, autoSpeak: false, tables: null, flashTimer: true, answerMode: 'tiles',
    iosTipSeen: false, // conseil iPhone déjà lu
  };
}

// Remet une progression enregistrée (ou importée) au format actuel.
export function fromSaved(saved) {
  const d = defaults();
  // Notions du temps déplacées de Géomia vers Chronos.
  const renamed = { g_clock: 't_clock', g_calendar: 't_calendar', g_duration: 't_duration' };
  for (const [from, to] of Object.entries(renamed)) {
    if (saved.skills && saved.skills[from]) { saved.skills[to] = saved.skills[from]; delete saved.skills[from]; }
    if (saved.review) saved.review = saved.review.map((id) => renamed[id] || id);
  }
  const planets = Object.fromEntries(PLANETS.map((p) => [p.id, { ...d.planets[p.id], ...(saved.planets || {})[p.id] }]));
  const { pin, lastBackup, ...rest } = saved; // désormais communs à l'appareil
  return { ...d, ...rest, planets, records: { ...d.records, ...saved.records } };
}

// ------------------------------------------------------------------ Joueurs
// Plusieurs enfants peuvent jouer sur le même appareil : chacun a sa propre progression.
// INDEX = { ids: [...], current, pin, lastBackup } ; chaque joueur est rangé sous PROFILE_KEY + id.
const INDEX_KEY = 'fusee-maths-profiles';
const PROFILE_KEY = 'fusee-maths-p-';
export const MAX_PROFILES = 6;

const read = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* stockage indisponible : on continue sans sauvegarder */ } };
const remove = (key) => { try { localStorage.removeItem(key); } catch { /* rien à faire */ } };
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// Lit l'index des joueurs. La première fois, l'ancienne progression (un seul joueur) devient le premier joueur.
function index() {
  const idx = read(INDEX_KEY);
  if (idx && Array.isArray(idx.ids)) return { pin: null, lastBackup: null, current: null, ...idx };
  const fresh = { ids: [], current: null, pin: null, lastBackup: null };
  const old = read(KEY);
  if (old && typeof old === 'object' && (old.name || old.missions)) {
    const id = newId();
    const { pin, lastBackup, ...rest } = old;
    Object.assign(fresh, { ids: [id], current: id, pin: pin || null, lastBackup: lastBackup || null });
    write(PROFILE_KEY + id, { ...rest, id });
    const mission = read(MISSION_KEY);
    if (mission) { write(MISSION_KEY + '-' + id, mission); remove(MISSION_KEY); }
  }
  write(INDEX_KEY, fresh);
  return fresh;
}
const setIndex = (patch) => write(INDEX_KEY, { ...index(), ...patch });
const currentId = () => index().current;

function loadProfile(id) {
  const saved = read(PROFILE_KEY + id);
  return saved && typeof saved === 'object' ? fromSaved({ ...saved, id }) : null;
}

// Tous les joueurs de l'appareil, dans l'ordre de création.
export function profiles() {
  return index().ids.map(loadProfile).filter(Boolean);
}

// Joueur en cours. Sans joueur, une progression vierge (pas encore enregistrée).
export function load() {
  const id = currentId();
  return (id && loadProfile(id)) || defaults();
}

export function save(state) {
  if (!state.id) state.id = newId();
  const { pin, ...data } = state;
  write(PROFILE_KEY + state.id, data);
  const idx = index();
  if (!idx.ids.includes(state.id)) idx.ids.push(state.id);
  idx.current = state.id;
  write(INDEX_KEY, idx);
}

// Nouveau joueur : progression vierge, enregistrée au premier save().
export const newProfile = () => defaults();

export function switchProfile(id) {
  const state = loadProfile(id);
  if (state) setIndex({ current: id });
  return state;
}

export function deleteProfile(id) {
  const idx = index();
  remove(PROFILE_KEY + id);
  remove(MISSION_KEY + '-' + id);
  idx.ids = idx.ids.filter((x) => x !== id);
  if (idx.current === id) idx.current = idx.ids[0] || null;
  write(INDEX_KEY, idx);
}

// Code parent et date de dernière sauvegarde : communs à l'appareil.
export const getPin = () => index().pin;
export const setPin = (pin) => setIndex({ pin });
export const lastBackup = () => index().lastBackup;
export const stampBackup = () => setIndex({ lastBackup: todayStr() });

export function reset(state) {
  const keep = { id: state.id, name: state.name, grade: state.grade, rocket: state.rocket, sound: state.sound, autoSpeak: state.autoSpeak, tables: state.tables, flashTimer: state.flashTimer, answerMode: state.answerMode, iosTipSeen: state.iosTipSeen };
  return { ...defaults(), ...keep };
}

export const bossReady = (p) => p.xp >= XP_TO_BOSS && !p.master;
export const todayCount = (state) => (state.daily.date === todayStr() ? state.daily.count : 0);

export function recordAnswer(state, skillId, firstTry) {
  const st = state.skills[skillId] || (state.skills[skillId] = { attempts: 0, firstTry: 0, last: null });
  st.attempts++;
  if (firstTry) st.firstTry++;
  st.last = todayStr();
  state.review = state.review.filter((id) => id !== skillId);
  if (!firstTry) state.review = [skillId, ...state.review].slice(0, 8);
}

// Boîtes de récupération espacée pour les faits des tables.
export function recordFact(state, fact, ok) {
  if (!fact) return;
  const key = factKey(fact[0], fact[1]);
  const f = state.facts[key] || (state.facts[key] = { box: 0, seen: 0 });
  f.seen++;
  f.box = ok ? Math.min(4, f.box + 1) : 0;
}

// Jeux bonus (défis et memory) : étoiles, records, objectif du jour, sans changer les niveaux.
// g = { game: 'flash' | 'tables' | 'memory' | 'virgule' | 'memory6' | 'rapporteur' | 'robot' | 'estimation', score, total }
export function finishArcade(state, g) {
  const starsBefore = state.stars;
  const today = todayStr();
  const prev = state.records[g.game] || 0;
  let record, stars;
  if (g.game.startsWith('memory')) {
    record = !prev || g.score < prev; // moins de coups = mieux
    stars = g.score <= g.total + 3 ? 3 : g.score <= g.total * 2 ? 2 : 1;
  } else {
    record = g.score > prev;
    const goal = { tables: TABLES_CHALLENGE.goal, rapporteur: PROTRACTOR.goal, robot: ROBOT.goal, estimation: ESTIMATE.goal }[g.game] || FLASH.toWin;
    stars = g.score >= goal ? 3 : g.score >= goal / 2 ? 2 : 1;
    if (g.game === 'flash' && g.score >= FLASH.toWin) state.flashWins++;
  }
  if (record) state.records[g.game] = g.score;
  state.stars += stars;
  state.missions++;
  if (state.daily.date !== today) state.daily = { date: today, count: 0 };
  state.daily.count++;
  const goalReached = state.daily.count === DAILY_GOAL;
  if (goalReached) state.goalsMet++;
  if (state.lastDay !== today) {
    const y = new Date(); y.setDate(y.getDate() - 1);
    state.streak = state.lastDay === dayStr(y) ? state.streak + 1 : 1;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    state.lastDay = today;
  }
  state.history = [{ date: today, planet: g.game, kind: 'arcade', score: g.score, total: g.total }, ...state.history].slice(0, 30);
  const newBadges = BADGES.filter((b) => !state.badges.includes(b.id) && b.test(state));
  state.badges.push(...newBadges.map((b) => b.id));
  const newRockets = ROCKETS.filter((r) => r.stars > starsBefore && r.stars <= state.stars);
  return { stars, record, prev, newBadges, newRockets, goalReached };
}

export function starsFor(score, total) {
  if (score === total) return 3;
  return score / total >= 0.6 ? 2 : 1;
}

// Fin de mission : étoiles, niveau, boss, série de jours, badges. Renvoie ce qui a changé.
// m = { planetId, score, total, kind: 'normal' | 'boss' | 'flash', won, alienId, node }
// `node` : étape de la carte jouée. Rejouer une étape déjà réussie améliore ses étoiles sans faire avancer.
export function finishMission(state, m) {
  const starsBefore = state.stars;
  let stars = starsFor(m.score, m.total);
  if (m.kind !== 'normal' && m.won) stars += 5;
  state.stars += stars;
  state.missions++;
  if (m.score === m.total) state.perfect++;

  const today = todayStr();
  if (state.lastDay !== today) {
    const y = new Date(); y.setDate(y.getDate() - 1); const yesterday = dayStr(y);
    state.streak = state.lastDay === yesterday ? state.streak + 1 : 1;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    state.lastDay = today;
  }
  if (state.daily.date !== today) state.daily = { date: today, count: 0 };
  state.daily.count++;
  const goalReached = state.daily.count === DAILY_GOAL;
  if (goalReached) state.goalsMet++;

  let levelUp = false, mastered = false;
  const p = m.planetId && state.planets[m.planetId];
  let advanced = false;
  if (p) {
    p.played++;
    const node = m.node ?? currentNode(p);
    const onFront = node === currentNode(p);
    if (m.won || m.kind === 'normal') p.nodes[node] = Math.max(p.nodes[node] || 0, m.kind === 'normal' && !m.passed ? 0 : stars > 3 ? 3 : stars);
    if (m.kind === 'normal') {
      if (onFront && m.passed && p.xp < XP_TO_BOSS) { p.xp++; advanced = true; }
    } else if (m.won && onFront) {
      state.bossWins++;
      if (m.kind === 'flash') state.flashWins++;
      if (p.level < 5) { p.level++; p.xp = 0; levelUp = true; } else { p.master = true; mastered = true; }
    }
  }

  const newAlien = m.won && m.alienId && !state.aliens.includes(m.alienId);
  if (newAlien) state.aliens.push(m.alienId);

  state.history = [{ date: today, planet: m.planetId || 'melange', kind: m.kind, level: p ? p.level : null, score: m.score, total: m.total }, ...state.history].slice(0, 30);

  const newBadges = BADGES.filter((b) => !state.badges.includes(b.id) && b.test(state));
  state.badges.push(...newBadges.map((b) => b.id));
  const newRockets = ROCKETS.filter((r) => r.stars > starsBefore && r.stars <= state.stars);
  return { stars, levelUp, mastered, advanced, newBadges, newRockets, newAlien, goalReached };
}

// ------------------------------------------------------------------ Sauvegarde et restauration
// Fichier ou code de sauvegarde de tous les joueurs, pour changer d'appareil ou se protéger
// d'un effacement du navigateur. Le code parent n'est pas exporté.
const BACKUP_APP = 'fusee-maths';
const strip = ({ pin, lastBackup, ...data }) => data;

export function exportBackup(list = profiles()) {
  return JSON.stringify({ app: BACKUP_APP, version: 2, date: todayStr(), profiles: list.map(strip) });
}

const toBase64 = (text) => {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
};
const fromBase64 = (code) => new TextDecoder().decode(Uint8Array.from(atob(code.replace(/\s+/g, '')), (c) => c.charCodeAt(0)));

// Code à copier-coller (le même contenu que le fichier, en une ligne).
export const backupCode = (list) => toBase64(exportBackup(list));

const validState = (x) => x && typeof x === 'object' && typeof x.stars === 'number' && x.planets && typeof x.planets === 'object';

// Lit un fichier ou un code de sauvegarde. Renvoie la liste des joueurs, ou lance une erreur lisible.
// Les anciennes sauvegardes (version 1) ne contiennent qu'un joueur.
export function importBackup(text) {
  const bad = new Error('Ce fichier ou ce code n\'est pas une sauvegarde de Fusée Maths.');
  let data;
  const raw = String(text || '').trim();
  try {
    data = JSON.parse(raw.startsWith('{') ? raw : fromBase64(raw));
  } catch {
    throw bad;
  }
  if (!data || data.app !== BACKUP_APP) throw bad;
  const list = Array.isArray(data.profiles) ? data.profiles : [data.state];
  if (!list.length || !list.every(validState)) throw bad;
  return list.map((x) => fromSaved({ ...x, id: x.id || newId() }));
}

// Remplace tous les joueurs de l'appareil par ceux d'une sauvegarde (le code parent est conservé).
export function restoreProfiles(list) {
  const idx = index();
  idx.ids.forEach((id) => { remove(PROFILE_KEY + id); remove(MISSION_KEY + '-' + id); });
  list.forEach((p) => write(PROFILE_KEY + p.id, strip(p)));
  write(INDEX_KEY, { ...idx, ids: list.map((p) => p.id), current: list[0] ? list[0].id : null });
}

// ------------------------------------------------------------------ Mission en cours
// La mission est enregistrée à chaque question : si l'application est fermée (téléphone verrouillé,
// changement d'appli), on peut la reprendre au retour au lieu de la perdre.
const missionKey = () => MISSION_KEY + '-' + currentId(); // une mission en cours par joueur
const MISSION_MAX_AGE = 2 * 24 * 3600 * 1000; // au-delà de 2 jours, la mission est oubliée

export function saveMission(m) {
  try {
    const left = m.deadline ? Math.max(0, m.deadline - Date.now()) : m.left ?? null;
    const snap = {
      planetId: m.planetId, kind: m.kind, node: m.node, questions: m.questions, idx: m.idx,
      score: m.score, hits: m.hits, results: m.results, foe: m.foe, theme: m.theme, left, savedAt: Date.now(),
    };
    localStorage.setItem(missionKey(), JSON.stringify(snap));
  } catch { /* stockage indisponible */ }
}

export function loadMission() {
  try {
    const m = JSON.parse(localStorage.getItem(missionKey()));
    if (!m || !Array.isArray(m.questions) || m.idx >= m.questions.length || Date.now() - m.savedAt > MISSION_MAX_AGE) return null;
    if (m.left === 0) return null; // chronomètre écoulé
    return m;
  } catch {
    return null;
  }
}

export function clearMission() {
  try { localStorage.removeItem(missionKey()); } catch { /* rien à faire */ }
}
