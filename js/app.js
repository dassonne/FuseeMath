import { PLANETS, GRADES, planetsFor, skillsOfGrade, buildMission, buildFlash, VIRGULE_SKILLS, NUM_MAX, TABLES_BY_LEVEL, tablesQuestion, factKey, answerTiles } from './skills.js';
import { MEMORY6_PAIRS } from './skills6.js';
import { PROTRACTOR, protractorRounds, protractorPoints, ROBOT, robotGrid as makeRobotGrid, runProgram, shortest, robotPoints, COMMANDS, cheer, ESTIMATE, estimateRounds, estimatePoints } from './games6.js';
import * as Store from './store.js';
import { rocket, planet, numberLine, fraction, hero, heroHead, monster, sceneBg, sceneColors, angle, robotGrid } from './visuals.js';
import { pick, shuffle, sample, escapeHtml, fmt, dec, fractionWords, fracHtml, todayStr } from './util.js';
import { storageRisks, protectStorage, isProtected, RISK_TEXT } from './safety.js';

const app = document.getElementById('app');
let state = Store.load();
let mission = null;

const persist = () => Store.save(state);
const rocketColor = () => (Store.ROCKETS.find((r) => r.id === state.rocket) || Store.ROCKETS[0]).color;
const planetById = (id) => PLANETS.find((p) => p.id === id);
const is6e = () => state.grade === '6e';
const myPlanets = () => planetsFor(state.grade);
const gradeName = () => (GRADES.find((g) => g.id === state.grade) || GRADES[0]).name;

// ------------------------------------------------------------------ Sons & voix
let audioCtx;
function beep(notes, type = 'triangle') {
  if (!state.sound) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    notes.forEach(([freq, start, dur]) => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(0.18, audioCtx.currentTime + start);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + start + dur);
      o.connect(g).connect(audioCtx.destination);
      o.start(audioCtx.currentTime + start); o.stop(audioCtx.currentTime + start + dur);
    });
  } catch { /* pas d'audio disponible */ }
}
const sfx = {
  good: () => { beep([[880, 0, 0.08], [660, 0.05, 0.08], [440, 0.1, 0.1]], 'square'); beep([[523, 0.15, 0.15], [784, 0.25, 0.25]]); },
  bad: () => beep([[220, 0, 0.25], [196, 0.15, 0.3]]),
  win: () => beep([[523, 0, 0.15], [659, 0.12, 0.15], [784, 0.24, 0.15], [1047, 0.36, 0.4]]),
  boss: () => beep([[196, 0, 0.3], [185, 0.3, 0.3], [175, 0.6, 0.5]], 'sawtooth'),
};

function toSpeech(html) {
  // Une fraction se lit « un cinquième », jamais « un sur cinq ».
  const txt = html
    .replace(/<span class="fr"><span>(\d+)<\/span><span>(\d+)<\/span><\/span>/g, (m, n, d) => ` ${fractionWords(Number(n), Number(d))} `)
    .replace(/\b(\d+)\/(\d+)\b/g, (m, n, d) => fractionWords(Number(n), Number(d)))
    .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ');
  return txt
    .replace(/(\d) (\d)/g, '$1$2')
    .replace(/×/g, ' fois ').replace(/−/g, ' moins ').replace(/\+/g, ' plus ')
    .replace(/= \?/g, 'égale combien ?').replace(/=/g, ' égale ')
    .replace(/(\d+) h (\d+)/g, '$1 heures $2').replace(/(\d+) h\b/g, '$1 heures')
    .replace(/(\d+) cm\b/g, '$1 centimètres').replace(/(\d+) km\b/g, '$1 kilomètres').replace(/(\d+) m\b/g, '$1 mètres')
    .replace(/(\d+) kg\b/g, '$1 kilos').replace(/(\d+) g\b/g, '$1 grammes').replace(/€/g, ' euros')
    .replace(/²/g, ' carrés').replace(/³/g, ' cubes').replace(/°/g, ' degrés').replace(/π/g, ' pi ');
}

function speak(text) {
  if (!canSpeak) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(toSpeech(text));
  u.lang = 'fr-FR'; u.rate = 0.9;
  const fr = speechSynthesis.getVoices().find((v) => v.lang && v.lang.startsWith('fr'));
  if (fr) u.voice = fr;
  speechSynthesis.speak(u);
}
const canSpeak = 'speechSynthesis' in window;

// ------------------------------------------------------------------ Mise en page
let keyHandler = null;
function setKeyHandler(fn) {
  if (keyHandler) document.removeEventListener('keydown', keyHandler);
  keyHandler = fn;
  if (fn) document.addEventListener('keydown', fn);
}

function screen(html, cls = '') {
  if (canSpeak) speechSynthesis.cancel();
  setKeyHandler(null);
  app.className = cls;
  app.innerHTML = html;
  window.scrollTo(0, 0);
}

const nav = (active) => `
  <nav class="tabbar">
    <button data-go="home" class="${active === 'home' ? 'on' : ''}"><span>🗺️</span>Carte</button>
    <button data-go="trophies" class="${active === 'trophies' ? 'on' : ''}"><span>🏅</span>Trophées</button>
    <button data-go="parent" class="${active === 'parent' ? 'on' : ''}"><span>👪</span>Parents</button>
  </nav>`;

app.addEventListener('click', (e) => {
  const go = e.target.closest('[data-go]');
  if (go) routes[go.dataset.go]();
});

// ------------------------------------------------------------------ Accueil
// ------------------------------------------------------------------ Joueurs
// Plusieurs enfants sur le même appareil : chacun choisit son profil en touchant sa carte, sans code.
const PLAYER_CHOSEN = 'fusee-maths-joueur-choisi'; // le choix vaut jusqu'à la fermeture de l'appli
const markChosen = () => { try { sessionStorage.setItem(PLAYER_CHOSEN, '1'); } catch { /* rien */ } };
const wasChosen = () => { try { return sessionStorage.getItem(PLAYER_CHOSEN) === '1'; } catch { return false; } };
const rocketOf = (s) => (Store.ROCKETS.find((r) => r.id === s.rocket) || Store.ROCKETS[0]).color;
const gradeOf = (s) => (GRADES.find((g) => g.id === s.grade) || GRADES[0]).name;

function renderPlayers() {
  const list = Store.profiles();
  if (!list.length) return renderProfileForm(Store.newProfile(), 'first');
  screen(`
    <main class="players">
      <h1>Qui joue ?</h1>
      <div class="player-grid">
        ${list.map((s) => `<div class="player-card ${s.id === state.id ? 'current' : ''}">
          <button class="player-pick" data-id="${s.id}">${rocket(rocketOf(s), 64)}<b>${escapeHtml(s.name)}</b>
            <small><span class="grade-chip">${gradeOf(s)}</span> ⭐ ${s.stars}</small></button>
          <button class="player-edit" data-edit="${s.id}" aria-label="modifier ${escapeHtml(s.name)}">✏️</button>
        </div>`).join('')}
        ${list.length < Store.MAX_PROFILES ? '<button class="player-card add" id="add-player"><span>＋</span><b>Ajouter un joueur</b></button>' : ''}
      </div>
    </main>`, 'space');
  app.querySelectorAll('.player-pick').forEach((b) => b.addEventListener('click', () => choosePlayer(b.dataset.id)));
  app.querySelectorAll('.player-edit').forEach((b) => b.addEventListener('click', () => {
    const s = Store.switchProfile(b.dataset.edit);
    if (s) { state = s; renderProfileForm(state, 'edit'); }
  }));
  app.querySelector('#add-player')?.addEventListener('click', () => renderProfileForm(Store.newProfile(), 'new'));
}

function choosePlayer(id) {
  const s = Store.switchProfile(id);
  if (!s) return renderPlayers();
  state = s; mission = null; markChosen(); renderHome();
}

// Création (premier joueur ou joueur en plus) et modification d'un joueur : prénom, classe, fusée.
function renderProfileForm(target, mode) {
  const editing = mode === 'edit';
  let chosen = target.rocket, grade = target.grade || 'ce1';
  const rockets = Store.ROCKETS.filter((r) => r.stars <= target.stars);
  const lead = mode === 'first'
    ? 'Des aliens farceurs ont envahi les planètes des maths ! Toi seul peux les capturer. Comment t\'appelles-tu, jeune astronaute ?'
    : editing ? 'Modifie ton profil d\'astronaute.' : 'Un nouvel astronaute rejoint l\'équipage ! Comment t\'appelles-tu ?';
  screen(`
    <main class="onboard">
      ${mode === 'first' ? '' : '<button class="btn back-players" id="back">← Retour</button>'}
      <div class="hero-rocket">${rocket(rocketOf(target), 120)}</div>
      <h1>${mode === 'first' ? 'Fusée Maths' : editing ? escapeHtml(target.name) : 'Nouveau joueur'}</h1>
      <p class="lead">${lead}</p>
      <input id="name" class="name-input" maxlength="20" autocomplete="off" placeholder="Ton prénom" value="${escapeHtml(target.name)}">
      <p class="lead small">Ta classe :</p>
      <div class="grade-pick">${GRADES.map((g) => `<button class="grade-opt ${g.id === grade ? 'on' : ''}" data-g="${g.id}">${g.name}</button>`).join('')}</div>
      ${editing ? '<p class="note-light">Chaque classe garde sa propre progression.</p>' : ''}
      <p class="lead small">Choisis ta fusée :</p>
      <div class="rocket-pick">${rockets.map((r) =>
        `<button class="rocket-opt ${r.id === chosen ? 'on' : ''}" data-r="${r.id}">${rocket(r.color, 64)}</button>`).join('')}</div>
      <button id="go" class="btn primary big">${editing ? 'Enregistrer ✓' : 'C\'est parti ! 🚀'}</button>
      ${editing ? `<button class="btn danger-light" id="delete">🗑️ Supprimer ${escapeHtml(target.name)}</button>` : ''}
    </main>`, 'space');
  app.querySelectorAll('.rocket-opt').forEach((b) => b.addEventListener('click', () => {
    chosen = b.dataset.r;
    app.querySelectorAll('.rocket-opt').forEach((x) => x.classList.toggle('on', x === b));
    app.querySelector('.hero-rocket').innerHTML = rocket(rocketOf({ rocket: chosen }), 120);
  }));
  app.querySelectorAll('.grade-opt').forEach((b) => b.addEventListener('click', () => {
    grade = b.dataset.g;
    app.querySelectorAll('.grade-opt').forEach((x) => x.classList.toggle('on', x === b));
  }));
  const go = () => {
    const input = app.querySelector('#name'), name = input.value.trim();
    if (!name) { input.focus(); input.classList.remove('shake'); void input.offsetWidth; input.classList.add('shake'); return; }
    if (editing && grade !== target.grade) Store.clearMission(); // la mission en cours était de l'autre classe
    Object.assign(target, { name, rocket: chosen, grade });
    state = target; mission = null; persist(); markChosen();
    if (editing) renderPlayers(); else renderHome();
  };
  app.querySelector('#go').addEventListener('click', go);
  app.querySelector('#name').addEventListener('keydown', (e) => e.key === 'Enter' && go());
  app.querySelector('#back')?.addEventListener('click', () => { state = Store.load(); renderPlayers(); });
  app.querySelector('#delete')?.addEventListener('click', () => {
    if (!confirm(`Supprimer ${target.name} et toute sa progression (étoiles, trophées, aliens, niveaux) ? Cette action est définitive.`)) return;
    Store.deleteProfile(target.id);
    state = Store.load(); mission = null;
    renderPlayers();
  });
}

function levelDots(p) {
  if (p.master) return '<span class="max">👑 Maître</span>';
  if (Store.bossReady(p)) return '<span class="boss-tag">⚔️ Boss !</span>';
  let s = '';
  for (let i = 0; i < Store.XP_TO_BOSS; i++) s += `<i class="${i < p.xp ? 'on' : ''}"></i>`;
  return s;
}

function dailyGoal() {
  const n = Store.todayCount(state);
  if (n >= Store.DAILY_GOAL) return '<div class="goal done">✅ Objectif du jour atteint, bravo !</div>';
  return `<div class="goal">🎯 Objectif du jour : ${Array.from({ length: Store.DAILY_GOAL }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')} <small>${n}/${Store.DAILY_GOAL} missions</small></div>`;
}

function renderHome() {
  if (!state.name) return renderPlayers();
  screen(`
    <header class="top">
      <div class="hello">${rocket(rocketColor(), 44)}<div><b>Salut ${escapeHtml(state.name)} !</b><small><span class="grade-chip">${gradeName()}</span> ${state.streak > 1 ? `🔥 ${state.streak} jours de suite` : 'Prêt pour une mission ?'}</small></div></div>
      <div class="top-right"><div class="star-count">⭐ ${state.stars}</div><button class="switch-player" id="switch-player">👥 Changer de joueur</button></div>
    </header>
    <main class="map">
      <div id="safety"></div>
      ${resumeCard()}
      ${dailyGoal()}
      <div class="planets n${myPlanets().length}">
        ${myPlanets().map((p) => {
          const ps = state.planets[p.id];
          return `<button class="planet-card ${Store.bossReady(ps) ? 'has-boss' : ''}" data-planet="${p.id}" style="--c:${p.colors[1]}">
            ${planet(p.colors[0], p.colors[1], p.ring)}
            <b>${p.name}</b><span class="theme">${p.emoji} ${p.theme}</span>
            <span class="lvl">Niveau ${ps.level}</span><span class="dots">${levelDots(ps)}</span><small class="step">Étape ${Math.min(Store.currentNode(ps) + 1, Store.NODES)}/${Store.NODES}</small>
          </button>`;
        }).join('')}
      </div>
      <button class="btn mix" data-planet="">🌌 Mission mélange <small>un peu de tout</small></button>
      <h3 class="defis-title">Défis & jeux</h3>
      <div class="defis">${is6e() ? `
        <button data-arcade="virgule"><span>🔟</span><b>Défi virgule</b><small>12 calculs · 3 min</small><small class="rec">${state.records.virgule ? `Record : ${state.records.virgule}/12` : 'Pas encore de record'}</small></button>
        <button data-arcade="tables"><span>✖️</span><b>Défi tables</b><small>1 minute · objectif ${Store.TABLES_CHALLENGE.goal}</small><small class="rec">${state.records.tables ? `Record : ${state.records.tables}` : 'Pas encore de record'}</small></button>
        <button data-arcade="memory6"><span>🃏</span><b>Memory</b><small>des écritures</small><small class="rec">${state.records.memory6 ? `Record : ${state.records.memory6} coups` : 'Pas encore de record'}</small></button>
        <button data-arcade="rapporteur"><span>📐</span><b>Rapporteur</b><small>estimer les angles</small><small class="rec">${state.records.rapporteur ? `Record : ${state.records.rapporteur}/${PROTRACTOR.rounds * 3}` : 'Pas encore de record'}</small></button>
        <button data-arcade="estimation"><span>🎯</span><b>Juste estimation</b><small>ordre de grandeur · chrono</small><small class="rec">${state.records.estimation ? `Record : ${state.records.estimation}/${ESTIMATE.rounds * 3}` : 'Pas encore de record'}</small></button>
        <button data-arcade="robot"><span>🤖</span><b>Mission robot</b><small>programmer le rover</small><small class="rec">${state.records.robot ? `Record : ${state.records.robot}/${ROBOT.rounds * 3}` : 'Pas encore de record'}</small></button>` : `
        <button data-arcade="flash"><span>⚡</span><b>Défi éclair</b><small>12 calculs · 3 min</small><small class="rec">${state.records.flash ? `Record : ${state.records.flash}/12` : 'Pas encore de record'}</small></button>
        <button data-arcade="tables"><span>✖️</span><b>Défi tables</b><small>1 minute · objectif ${Store.TABLES_CHALLENGE.goal}</small><small class="rec">${state.records.tables ? `Record : ${state.records.tables}` : 'Pas encore de record'}</small></button>
        <button data-arcade="memory" ${memoryOpen() ? '' : 'disabled'}><span>🃏</span><b>Memory</b><small>des fractions</small><small class="rec">${!memoryOpen() ? '🔒 Numéris niveau 2' : state.records.memory ? `Record : ${state.records.memory} coups` : 'Pas encore de record'}</small></button>`}
      </div>
    </main>
    ${nav('home')}`, 'space');
  app.querySelectorAll('[data-planet]').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.planet || null;
    if (id) renderMap(id); else startMission(null, 'normal');
  }));
  app.querySelectorAll('[data-arcade]').forEach((b) => b.addEventListener('click', () => {
    const a = b.dataset.arcade;
    if (a.startsWith('memory')) renderMemory(a); else if (a === 'rapporteur') startProtractor(); else if (a === 'robot') startRobot(); else if (a === 'estimation') startEstimate(); else startArcade(a);
  }));
  app.querySelector('#switch-player').addEventListener('click', renderPlayers);
  app.querySelector('#resume-mission')?.addEventListener('click', resumeMission);
  app.querySelector('#drop-mission')?.addEventListener('click', () => { Store.clearMission(); renderHome(); });
  showSafety();
}

// ------------------------------------------------------------------ Protection de la progression
// Bandeaux d'alerte si le navigateur risque d'effacer la progression (navigation privée,
// navigateur intégré à WhatsApp ou Facebook, Safari sur iPhone).
let risks = null;
const hiddenRisks = new Set();
async function showSafety() {
  if (!risks) risks = await storageRisks();
  const box = app.querySelector('#safety');
  if (!box) return;
  const shown = risks.filter((r) => !hiddenRisks.has(r) && !(r === 'ios-browser' && state.iosTipSeen));
  box.innerHTML = shown.map((r) => `<div class="safety" data-risk="${r}"><b>${RISK_TEXT[r].title}</b><p>${RISK_TEXT[r].text}</p>
    <button class="btn">${r === 'ios-browser' ? 'J\'ai compris' : 'Fermer'}</button></div>`).join('');
  box.querySelectorAll('.safety button').forEach((b) => b.addEventListener('click', () => {
    const r = b.closest('.safety').dataset.risk;
    hiddenRisks.add(r);
    if (r === 'ios-browser') { state.iosTipSeen = true; persist(); }
    b.closest('.safety').remove();
  }));
}

// Mission interrompue (téléphone verrouillé, appli fermée) : on propose de la reprendre.
function resumeCard() {
  const m = Store.loadMission();
  if (!m) return '';
  const p = m.planetId && planetById(m.planetId);
  const where = p ? `${p.name} · ${m.kind === 'normal' ? `étape ${m.node + 1}` : 'boss'}` : 'Mission mélange';
  return `<div class="resume">${foeSvg(m.foe, 56)}<div><b>Mission en cours</b><small>${where} · question ${m.idx + 1}/${m.questions.length}</small></div>
    <button class="btn primary" id="resume-mission">Reprendre ▶</button><button class="btn" id="drop-mission" aria-label="abandonner la mission">✕</button></div>`;
}

function resumeMission() {
  const m = Store.loadMission();
  if (!m) return renderHome();
  mission = { ...m, attempts: 0, deadline: null, timer: null, left: null, paused: false };
  if (m.left != null) {
    mission.deadline = Date.now() + m.left;
    mission.timer = setInterval(tick, 250);
  }
  renderQuestion();
}

const memoryOpen = () => state.planets.nombres.level >= 2;
const tablesLevel = () => (is6e() ? 5 : state.planets.calcul.level);

// ------------------------------------------------------------------ Défis (entraînement libre, sans changer de niveau)
function startArcade(kind) {
  const tables = kind === 'tables', virgule = kind === 'virgule';
  const foe = { id: null, planet: 'calcul', level: 3, boss: false, name: tables ? 'Multiplix' : virgule ? 'Virgulax' : 'Zappy', color: tables ? '#ff5c7a' : virgule ? '#ffb020' : '#ffd23f' };
  const opts = { tables: state.tables };
  const questions = tables ? [tablesQuestion(tablesLevel(), opts, state.facts)]
    : virgule ? buildFlash(state.planets.decimaux.level, Store.FLASH.size, opts, VIRGULE_SKILLS)
      : buildFlash(tablesLevel(), Store.FLASH.size, opts);
  mission = { planetId: null, kind, arcade: true, questions, idx: 0, attempts: 0, score: 0, hits: 0, results: [], foe, theme: 'arcade', deadline: null, timer: null };
  const timed = tables || state.flashTimer;
  screen(`
    <main class="launch boss-intro">
      <div class="boss-big">${foeSvg(foe, 130)}</div>
      <h2>${tables ? 'Défi tables' : virgule ? 'Défi virgule' : 'Défi éclair'}</h2>
      <p class="rule">${tables
        ? `✖️ Trouve un maximum de résultats des tables en <b>1 minute</b>. Objectif : ${Store.TABLES_CHALLENGE.goal} !`
        : `${virgule ? '🔟' : '⚡'} ${Store.FLASH.size} calculs${virgule ? ' avec des nombres décimaux' : ''}${timed ? ' en <b>3 minutes</b>' : ''}. Objectif : ${Store.FLASH.toWin} justes !`}</p>
      <p class="small">${state.records[kind] ? `Ton record : ${state.records[kind]}` : 'Premier essai : bonne chance !'}</p>
      <div class="result-actions">
        <button class="btn primary big" id="go">Partez ! 🚀</button>
        <button class="btn" data-go="home">Retour</button>
      </div>
    </main>`, 'space');
  app.querySelector('#go').addEventListener('click', () => {
    if (timed) {
      mission.deadline = Date.now() + (tables ? Store.TABLES_CHALLENGE.seconds : Store.FLASH.seconds) * 1000;
      mission.timer = setInterval(tick, 250);
    }
    renderQuestion();
  });
}

// ------------------------------------------------------------------ Memory des fractions (livret CE1, séquence 1)
// Memory des écritures (6e) : une même valeur en fraction, en décimal ou en pourcentage.
function memory6Cards() {
  const cards = [];
  for (const [a, b] of sample(MEMORY6_PAIRS, 6)) {
    cards.push({ key: a, face: `<span class="mem-txt">${choiceLabel(a)}</span>` });
    cards.push({ key: a, face: `<span class="mem-txt">${escapeHtml(b)}</span>`, say: b });
  }
  return shuffle(cards);
}

function memoryCards() {
  const L = state.planets.nombres.level;
  const pool = [2, 3, 4, 5, 6, 8, 10].map((d) => [1, d]);
  if (L >= 3) pool.push([2, 3], [3, 4], [2, 5], [3, 5], [5, 6], [3, 8], [3, 10], [7, 10]);
  const chosen = sample(pool, 6);
  const kinds = { 2: ['disc', 'square', 'rect', 'fan'], 4: ['disc', 'square', 'rect'], 8: ['disc', 'square', 'rect'], 3: ['disc', 'hex', 'rect'], 6: ['disc', 'hex', 'rect'] };
  const cards = [];
  for (const [n, d] of chosen) {
    const key = `${n}/${d}`;
    cards.push({ key, face: fraction(d, pick(kinds[d] || ['disc', 'rect']), n) });
    cards.push({ key, face: `<span class="mem-txt">${pick([true, false]) ? fracHtml(n, d) : fractionWords(n, d)}</span>` });
  }
  return shuffle(cards);
}

function renderMemory(game = 'memory') {
  const six = game === 'memory6';
  const cards = six ? memory6Cards() : memoryCards();
  if (window.__state) window.__memoryCards = cards; // accès de test (?debug)
  let open = [], moves = 0, found = 0, busy = false;
  screen(`
    <header class="mission-top"><button class="close" data-go="home" aria-label="quitter">✕</button>
      <div class="progress"><span>🃏 Memory des ${six ? 'écritures' : 'fractions'}</span><span class="moves">0 coup</span></div></header>
    <main class="memory-wrap">
      <p class="mem-help">${six ? 'Retourne deux cartes : associe deux écritures du même nombre (fraction, décimal, pourcentage).' : 'Retourne deux cartes : associe chaque dessin à sa fraction.'}</p>
      <div class="memory">${cards.map((c, i) => `<button class="mem-card" data-i="${i}" aria-label="carte"><div class="mem-back">?</div><div class="mem-face">${c.face}</div></button>`).join('')}</div>
    </main>`, 'space');
  const els = [...app.querySelectorAll('.mem-card')];
  els.forEach((el) => el.addEventListener('click', () => {
    const i = Number(el.dataset.i);
    if (busy || el.classList.contains('up') || el.classList.contains('done')) return;
    el.classList.add('up');
    open.push(i);
    if (open.length < 2) return;
    moves++;
    app.querySelector('.moves').textContent = `${moves} coup${moves > 1 ? 's' : ''}`;
    const [a, b] = open;
    open = [];
    if (cards[a].key === cards[b].key) {
      sfx.good();
      [a, b].forEach((k) => els[k].classList.add('done'));
      const [n, d] = cards[a].key.split('/').map(Number);
      if (state.sound) speak(six ? `${fractionWords(n, d)}, ${(cards[a].say || cards[b].say)}` : fractionWords(n, d));
      if (++found === cards.length / 2) setTimeout(() => memoryResult(moves, cards.length / 2, game), 900);
    } else {
      busy = true;
      setTimeout(() => { [a, b].forEach((k) => els[k].classList.remove('up')); busy = false; }, 1100);
    }
  }));
}

function memoryResult(moves, pairs, game = 'memory') {
  const out = Store.finishArcade(state, { game, score: moves, total: pairs });
  persist();
  sfx.win();
  screen(`
    <main class="result">
      <h2>Memory terminé !</h2>
      <p>Tu as trouvé les ${pairs} paires en <b>${moves} coups</b>.</p>
      <div class="big-stars">${[1, 2, 3].map((i) => `<span class="${i <= out.stars ? 'on' : ''}" style="animation-delay:${i * 0.25}s">★</span>`).join('')}</div>
      ${out.record && out.prev ? '<div class="banner level">🏆 Nouveau record !</div>' : ''}
      ${arcadeBanners(out)}
      <div class="result-actions">
        <button class="btn primary big" id="again">Rejouer 🃏</button>
        <button class="btn" data-go="home">Retour à la carte</button>
      </div>
    </main>`, 'space');
  app.querySelector('#again').addEventListener('click', () => renderMemory(game));
}

// ------------------------------------------------------------------ Jeux de 6e : Rapporteur et Mission robot
let game = null; // partie en cours (accès de test : window.__game)
const pts = (n) => `${n} point${n > 1 ? 's' : ''}`;
const starsOf = (n) => (n ? '⭐'.repeat(n) : '—');

// Rapporteur : estimer un angle dessiné, ou construire un angle donné, sans instrument.
function startProtractor() {
  game = { kind: 'rapporteur', rounds: protractorRounds(), idx: 0, score: 0 };
  renderProtractor();
}

function renderProtractor() {
  const r = game.rounds[game.idx], build = r.mode === 'build';
  let v = 90;
  screen(`
    <header class="mission-top"><button class="close" data-go="home" aria-label="quitter">✕</button>
      <div class="progress"><span>📐 Manche ${game.idx + 1}/${game.rounds.length}</span><span>${pts(game.score)}</span></div></header>
    <main class="game6">
      <div class="q-card">
        <p class="g6-prompt">${build ? `Construis un angle de <b>${r.deg}°</b> en faisant tourner le côté.` : 'Estime la mesure de cet angle, à l\'œil.'}</p>
        <div class="g6-vis" id="pvis">${angle(build ? v : r.deg, r.rot)}</div>
        ${build ? '' : `<div class="g6-value" id="pval">${v}°</div>`}
        <div class="g6-slider">
          <button class="btn" data-step="-1" aria-label="moins un degré">−</button>
          <input type="range" id="pdeg" min="0" max="180" step="1" value="${v}" aria-label="${build ? 'ouverture de l\'angle' : 'ta mesure'}">
          <button class="btn" data-step="1" aria-label="plus un degré">+</button>
        </div>
        <button class="btn primary big" id="pok">Valider ✓</button>
        <div id="pfb"></div>
      </div>
    </main>`, 'space');
  const input = app.querySelector('#pdeg');
  const set = (x) => {
    v = Math.max(0, Math.min(180, x)); input.value = v;
    if (build) app.querySelector('#pvis').innerHTML = angle(v, 0);
    else app.querySelector('#pval').textContent = `${v}°`;
  };
  input.addEventListener('input', () => set(Number(input.value)));
  app.querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => set(v + Number(b.dataset.step))));
  app.querySelector('#pok').addEventListener('click', () => {
    const diff = Math.abs(v - r.deg), n = protractorPoints(diff);
    game.score += n;
    if (n >= 2) sfx.good(); else sfx.bad();
    app.querySelectorAll('.g6-slider button, #pdeg, #pok').forEach((e) => { e.disabled = true; });
    // Correction : le rapporteur posé sur l'angle, et le côté attendu en pointillés.
    app.querySelector('#pvis').innerHTML = build ? angle(v, 0, true, r.deg) : angle(r.deg, r.rot, true);
    const msg = build ? `Ton angle mesure <b>${v}°</b> : écart de ${diff}°.` : `Cet angle mesure <b>${r.deg}°</b>. Tu as dit ${v}° : écart de ${diff}°.`;
    const last = game.idx === game.rounds.length - 1;
    app.querySelector('#pfb').innerHTML = `<div class="feedback ${n >= 2 ? 'good-soft' : 'hint'}"><p>${n === 3 ? cheer() + ' ' : ''}${msg}</p><p class="g6-pts">${starsOf(n)} +${pts(n)}</p>
      <button class="btn primary" id="pnext">${last ? 'Voir mon score' : 'Manche suivante ▶'}</button></div>`;
    app.querySelector('.progress span:last-child').textContent = pts(game.score);
    app.querySelector('#pnext').addEventListener('click', () => {
      if (last) return gameResult('rapporteur', game.score, game.rounds.length * 3, PROTRACTOR.goal);
      game.idx++; renderProtractor();
    });
  });
}

// Mission robot : assembler des cartes d'instructions pour amener le rover jusqu'au cristal.
function startRobot() {
  game = { kind: 'robot', round: 0, score: 0 };
  newRobotRound();
}

function newRobotRound() {
  Object.assign(game, { grid: makeRobotGrid(game.round), program: [], fails: 0, running: false, solution: false });
  renderRobot();
}

function renderRobot(view = null) {
  const g = game.grid;
  const pos = view ? view.pos : g.start;
  screen(`
    <header class="mission-top"><button class="close" data-go="home" aria-label="quitter">✕</button>
      <div class="progress"><span>🤖 Mission ${game.round + 1}/${ROBOT.rounds}</span><span>${pts(game.score)}</span></div></header>
    <main class="game6">
      <div class="q-card">
        <p class="g6-prompt">Programme le rover pour qu'il s'arrête sur le cristal 💎 sans toucher les rochers ni sortir de la grille.</p>
        <div class="g6-vis" id="rvis">${robotGrid(g, pos, view ? view.trail : [], view ? view.crash : null)}</div>
        <p class="g6-small">Le rover tourne sur place, vers sa gauche ou sa droite (son nez montre où il va).</p>
        <ol class="prog-line" id="rprog" aria-label="programme"></ol>
        <div class="cmd-row">
          <button class="cmd" data-cmd="F">↑<small>${COMMANDS.F}</small></button>
          <button class="cmd" data-cmd="L">↺<small>${COMMANDS.L}</small></button>
          <button class="cmd" data-cmd="R">↻<small>${COMMANDS.R}</small></button>
        </div>
        <div class="row-btns center">
          <button class="btn" id="rdel">⌫ Effacer</button>
          <button class="btn primary big" id="rgo">▶ Lancer</button>
        </div>
        <div id="rfb"></div>
      </div>
    </main>`, 'space');
  const drawProg = () => {
    app.querySelector('#rprog').innerHTML = game.program.length
      ? game.program.map((c, i) => `<li><button data-del="${i}" aria-label="retirer ${COMMANDS[c]}">${{ F: '↑', L: '↺', R: '↻' }[c]}</button></li>`).join('')
      : '<li class="empty">Touche les cartes ci-dessous pour écrire le programme.</li>';
    app.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => { if (!game.running) { game.program.splice(Number(b.dataset.del), 1); drawProg(); } }));
  };
  drawProg();
  app.querySelectorAll('[data-cmd]').forEach((b) => b.addEventListener('click', () => {
    if (game.running || game.program.length >= g.maxLength) return;
    game.program.push(b.dataset.cmd); drawProg();
  }));
  app.querySelector('#rdel').addEventListener('click', () => { if (!game.running) { game.program.pop(); drawProg(); } });
  app.querySelector('#rgo').addEventListener('click', () => { if (!game.running && game.program.length) runRobot(); });
}

function runRobot() {
  const g = game.grid, res = runProgram(g, game.program);
  game.running = true;
  app.querySelectorAll('.cmd, #rdel, #rgo').forEach((e) => { e.disabled = true; });
  let i = 0;
  const step = () => {
    const vis = app.querySelector('#rvis');
    if (!vis) return; // écran quitté
    const crash = i === res.path.length - 1 && (res.status === 'wall' || res.status === 'rock') ? res.at : null;
    vis.innerHTML = robotGrid(g, res.path[i], res.path.slice(0, i + 1), crash);
    app.querySelectorAll('#rprog li').forEach((li, k) => li.classList.toggle('on', k === i - 1));
    if (i < res.path.length - 1) { i++; setTimeout(step, 380); return; }
    setTimeout(() => robotOutcome(res), 300);
  };
  step();
}

function robotOutcome(res) {
  const g = game.grid, fb = app.querySelector('#rfb');
  if (!fb) return;
  const last = game.round === ROBOT.rounds - 1;
  const nextLabel = last ? 'Voir mon score' : 'Mission suivante ▶';
  if (res.status === 'ok') {
    const n = robotPoints(game.fails, !game.solution); // solution montrée : pas de point
    game.score += n; sfx.good();
    const best = game.program.length === g.best ? ' C\'est le programme le plus court possible ! 🏅' : ` (le plus court possible : ${g.best} instructions)`;
    const text = game.solution ? 'Voici une solution. Observe-la bien pour la prochaine mission !' : `${cheer()} Cristal récupéré en ${game.program.length} instructions.${best}`;
    fb.innerHTML = `<div class="feedback good-soft"><p>${text}</p><p class="g6-pts">${starsOf(n)} +${pts(n)}</p>
      <button class="btn primary" id="rnext">${nextLabel}</button></div>`;
    app.querySelector('.progress span:last-child').textContent = pts(game.score);
  } else {
    game.fails++; sfx.bad();
    const why = { wall: 'Le rover est sorti de la grille !', rock: 'Boum ! Le rover a heurté un rocher.', short: 'Le rover s\'est arrêté avant le cristal.' }[res.status];
    fb.innerHTML = `<div class="feedback hint"><p>${why} Corrige ton programme et relance-le.</p>
      <div class="row-btns center"><button class="btn primary" id="rretry">Réessayer</button>${game.fails >= 3 ? '<button class="btn" id="rsol">Voir une solution</button>' : ''}</div></div>`;
    app.querySelector('#rretry').addEventListener('click', () => { game.running = false; renderRobot(); });
    app.querySelector('#rsol')?.addEventListener('click', () => {
      game.program = shortest(g); game.solution = true;
      renderRobot(); runRobot();
    });
  }
  app.querySelector('#rnext')?.addEventListener('click', () => {
    if (last) return gameResult('robot', game.score, ROBOT.rounds * 3, ROBOT.goal);
    game.round++; newRobotRound();
  });
}

// Juste estimation : choisir l'ordre de grandeur d'un calcul avant la fin du chrono, sans le poser.
function startEstimate() {
  game = { kind: 'estimation', rounds: estimateRounds(), idx: 0, score: 0, timer: null };
  renderEstimate();
}

function renderEstimate() {
  const q = game.rounds[game.idx], unit = q.unit ? ` ${q.unit}` : '';
  const story = q.kind === 'price' || q.kind === 'trip';
  const start = Date.now(), total = ESTIMATE.seconds * 1000;
  screen(`
    <header class="mission-top"><button class="close" data-go="home" aria-label="quitter">✕</button>
      <div class="progress"><span>🎯 Calcul ${game.idx + 1}/${game.rounds.length}</span><span>${pts(game.score)}</span></div></header>
    <main class="game6">
      <div class="q-card">
        <p class="g6-small">${story ? 'Estime sans poser le calcul :' : 'Quel est l\'ordre de grandeur de ce calcul ? Arrondis, puis calcule de tête.'}</p>
        <p class="${story ? 'g6-prompt' : 'est-calc'}">${q.prompt}</p>
        <div class="est-bar"><i id="ebar"></i></div>
        <div class="choices">${q.choices.map((c) => `<button data-c="${c}">≈ ${fmt(c)}${unit}</button>`).join('')}</div>
        <div id="efb"></div>
      </div>
    </main>`, 'space');
  const bar = app.querySelector('#ebar');
  const done = (picked) => {
    clearInterval(game.timer);
    const elapsed = (Date.now() - start) / 1000, ok = picked === q.answer, n = estimatePoints(ok, elapsed);
    game.score += n;
    if (ok) sfx.good(); else sfx.bad();
    app.querySelectorAll('.choices button').forEach((b) => {
      b.disabled = true;
      if (Number(b.dataset.c) === q.answer) b.classList.add('good');
      else if (Number(b.dataset.c) === picked) b.classList.add('bad');
    });
    const head = picked === null ? '⏰ Temps écoulé !' : ok ? `${cheer()}${n === 3 ? ' Et en un éclair !' : ''}` : 'Pas tout à fait.';
    const last = game.idx === game.rounds.length - 1;
    app.querySelector('#efb').innerHTML = `<div class="feedback ${ok ? 'good-soft' : 'hint'}"><p><b>${head}</b></p>
      <p>On arrondit : ${q.how}${unit}. Le calcul exact donne ${dec(q.exact, 2) === q.exact ? '' : 'environ '}${fmt(dec(q.exact, 2))}${unit} : la bonne estimation était <b>${fmt(q.answer)}${unit}</b>.</p>
      <p class="g6-pts">${starsOf(n)} +${pts(n)}</p>
      <button class="btn primary" id="enext">${last ? 'Voir mon score' : 'Calcul suivant ▶'}</button></div>`;
    app.querySelector('.progress span:last-child').textContent = pts(game.score);
    app.querySelector('#enext').addEventListener('click', () => {
      if (last) return gameResult('estimation', game.score, game.rounds.length * 3, ESTIMATE.goal);
      game.idx++; renderEstimate();
    });
  };
  app.querySelectorAll('.choices button').forEach((b) => b.addEventListener('click', () => done(Number(b.dataset.c))));
  clearInterval(game.timer);
  game.timer = setInterval(() => {
    if (!app.contains(bar)) return clearInterval(game.timer); // écran quitté
    const left = Math.max(0, 1 - (Date.now() - start) / total);
    bar.style.width = `${left * 100}%`;
    bar.classList.toggle('urgent', left < 0.3);
    bar.classList.toggle('half', left < 0.5);
    if (!left) done(null);
  }, 100);
}

function gameResult(kind, score, total, goal) {
  const out = Store.finishArcade(state, { game: kind, score, total });
  persist();
  protectStorage();
  game = null;
  const won = score >= goal;
  if (won) sfx.win(); else sfx.bad();
  const icon = { robot: '🤖', rapporteur: '📐', estimation: '🎯' }[kind];
  screen(`
    <main class="result">
      <h2>${won ? 'Défi réussi !' : 'Bien essayé !'}</h2>
      <div class="g6-trophy">${icon}</div>
      <p>Tu as marqué <b>${score} points</b> sur ${total}. ${won ? '' : `L'objectif est ${goal} : tu vas y arriver !`}</p>
      <div class="big-stars">${[1, 2, 3].map((i) => `<span class="${i <= out.stars ? 'on' : ''}" style="animation-delay:${i * 0.25}s">★</span>`).join('')}</div>
      ${out.record && out.prev ? `<div class="banner level">🏆 Nouveau record ! (avant : ${out.prev})</div>` : ''}
      ${arcadeBanners(out)}
      <div class="result-actions">
        <button class="btn primary big" id="again">Rejouer ${icon}</button>
        <button class="btn" data-go="home">Retour à la carte</button>
      </div>
    </main>`, 'space');
  app.querySelector('#again').addEventListener('click', () => ({ robot: startRobot, rapporteur: startProtractor, estimation: startEstimate })[kind]());
}

const arcadeBanners = (out) => `
  ${out.goalReached ? '<div class="banner badge">✅ Objectif du jour atteint !</div>' : ''}
  ${out.newBadges.map((b) => `<div class="banner badge">${b.icon} Nouveau trophée : <b>${b.name}</b></div>`).join('')}
  ${out.newRockets.map((r) => `<div class="banner badge">${rocket(r.color, 28)} Nouvelle fusée débloquée : <b>${r.name}</b> !</div>`).join('')}`;

// ------------------------------------------------------------------ Carte d'aventure
// Chaque planète : 5 niveaux × (3 étapes + 1 boss) = 20 étapes sur un chemin sinueux.
const DECOS = {
  nombres: ['🪨', '🌵', '🏜️', '🦂', '🌵', '🪨'], calcul: ['💎', '🧊', '❄️', '🔷', '💎', '🧊'],
  problemes: ['🍄', '🌿', '🌳', '🐸', '🌼', '🍄'], grandeurs: ['🔷', '🔶', '📐', '🔺', '🟣', '📏'],
  temps: ['⏳', '🕰️', '🌙', '☀️', '⌛', '📅'],
  decimaux: ['🔟', '💯', '🪙', '🏜️', '🔢', '🪨'], fractions: ['🍕', '🥧', '🍰', '🍫', '🧁', '🍉'],
  algebre: ['🧩', '🌿', '⚖️', '🗺️', '🌳', '🔍'], geometrie: ['📐', '🔺', '⭕', '🔷', '📏', '🧭'],
  mesures: ['📏', '⏱️', '🧊', '🌊', '❄️', '⏳'], donnees: ['🤖', '🎲', '📊', '💾', '🛰️', '🎯'],
};
const nodeX = (i) => 50 + 30 * Math.sin(i * 1.15);
const nodeY = (i) => 120 + i * 96 + Math.floor(i / Store.NODES_PER_LEVEL) * 64;

function renderMap(planetId, justUnlocked = false) {
  const p = planetById(planetId), ps = state.planets[planetId];
  const cur = Store.currentNode(ps);
  const colors = sceneColors(planetId);
  const height = nodeY(Store.NODES - 1) + 120;
  const pts = Array.from({ length: Store.NODES }, (_, i) => [nodeX(i), nodeY(i)]);
  // Chemin : courbes douces entre les étapes (coordonnées x en %, converties sur une largeur de 100).
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], my = (y0 + y1) / 2;
    d += ` C${x0} ${my} ${x1} ${my} ${x1} ${y1}`;
  }
  const totalStars = Object.values(ps.nodes).reduce((a, b) => a + b, 0);
  const nodes = pts.map(([x, y], i) => {
    const boss = Store.isBossNode(i), L = Store.nodeLevel(i);
    const st = i < cur ? 'done' : i === cur ? 'current' : 'locked';
    const stars = ps.nodes[i] || 0;
    const banner = i % Store.NODES_PER_LEVEL === 0
      ? `<div class="lvl-banner" style="top:${y - 74}px">Niveau ${L} <small>${PERIODS[L].split(' (')[0]}</small></div>` : '';
    const deco = `<span class="deco" style="top:${y - 20}px;left:${x > 50 ? 8 + (i * 7) % 14 : 78 + (i * 5) % 12}%">${DECOS[planetId][i % 6]}</span>`;
    return `${banner}${deco}<button class="node ${st} ${boss ? 'boss' : ''} ${justUnlocked && i === cur ? 'unlocked' : ''}" data-node="${i}" style="left:${x}%;top:${y}px" aria-label="étape ${i + 1}">
      <span class="n-num">${boss ? monster(st === 'locked' ? '#b9b4d8' : Store.ALIEN_COLORS[planetId], L, true, 54) : i + 1}</span>
      <span class="n-stars">${[1, 2, 3].map((k) => `<i class="${k <= stars ? 'on' : ''}">★</i>`).join('')}</span>
      ${i === cur ? `<span class="n-hero">${hero(rocketColor(), 64)}</span>` : ''}
    </button>`;
  }).join('');
  screen(`
    <header class="map-top" style="--c:${p.colors[1]}">
      <button class="round-btn" data-go="home" aria-label="retour">‹</button>
      <div><b>${p.emoji} ${p.name}</b><small>${p.theme} · étape ${Math.min(cur + 1, Store.NODES)}/${Store.NODES}</small></div>
      <div class="star-count">⭐ ${totalStars}/${Store.NODES * 3}</div>
    </header>
    <main class="adv-map" style="height:${height}px;--sky1:${colors.sky[0]};--sky2:${colors.sky[1]};--ground:${colors.ground};--ground2:${colors.ground2}">
      <svg class="path" viewBox="0 0 100 ${height}" preserveAspectRatio="none" aria-hidden="true">
        <path d="${d}" class="path-bg"/><path d="${d}" class="path-dash"/>
      </svg>
      ${nodes}
      ${ps.master ? `<div class="lvl-banner master" style="top:${height - 60}px">👑 Planète maîtrisée !</div>` : ''}
    </main>`, 'map-screen');
  app.querySelectorAll('.node').forEach((b) => b.addEventListener('click', () => {
    const i = Number(b.dataset.node);
    if (i > cur) { animate(b, 'nope'); toast(`Termine d'abord l'étape ${cur + 1} !`); return; }
    if (Store.isBossNode(i)) renderBossIntro(planetId, i);
    else startMission(planetId, 'normal', i);
  }));
  const target = app.querySelector('.node.current') || app.querySelector('.node:last-of-type');
  if (target) setTimeout(() => target.scrollIntoView({ block: 'center', behavior: justUnlocked ? 'smooth' : 'auto' }), 30);
}

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  app.appendChild(t);
  setTimeout(() => t.remove(), 1800);
}

// ------------------------------------------------------------------ Missions & combats
function makeFoe(planetId, kind, level = null) {
  const pid = planetId || pick(myPlanets()).id, L = level || state.planets[pid].level;
  const boss = kind !== 'normal';
  return {
    id: boss ? `${pid}-boss-${L}` : `${pid}-${L}`, planet: pid, level: L, boss,
    name: boss ? Store.BOSS_NAMES[pid] : Store.ALIEN_NAMES[pid][L - 1], color: Store.ALIEN_COLORS[pid],
  };
}
const foeSvg = (f, size) => monster(f.color, f.level, f.boss, size);

function renderBossIntro(planetId, node = Store.currentNode(state.planets[planetId])) {
  const p = planetById(planetId), L = Store.nodeLevel(node);
  const foe = makeFoe(planetId, 'boss', L);
  const flash = planetId === 'calcul';
  const replay = node < Store.currentNode(state.planets[planetId]);
  sfx.boss();
  screen(`
    <main class="launch boss-intro">
      <div class="boss-big">${foeSvg(foe, 160)}</div>
      <h2>${foe.name} t'attend !</h2>
      <p>C'est le boss du niveau ${L} sur ${p.name}.</p>
      <p class="rule">${flash
        ? (state.flashTimer ? `⚡ <b>Défi éclair</b> : ${Store.FLASH.size} calculs en 3 minutes. Réussis-en ${Store.FLASH.toWin} pour gagner !` : `⚡ <b>Défi éclair</b> : ${Store.FLASH.size} calculs. Réussis-en ${Store.FLASH.toWin} du premier coup pour gagner !`)
        : `⚔️ ${Store.BOSS.size} défis. Réussis-en ${Store.BOSS.toWin} du premier coup pour gagner !`}</p>
      <p class="small">${replay ? 'Revanche : améliore tes étoiles !' : L < 5 ? `Si tu gagnes : niveau ${L + 1} débloqué !` : 'Si tu gagnes : tu deviens Maître de la planète !'}</p>
      <div class="result-actions">
        <button class="btn primary big" id="fight">Combattre ⚔️</button>
        <button class="btn" id="later">Retour à la carte</button>
      </div>
    </main>`, 'space');
  app.querySelector('#fight').addEventListener('click', () => startMission(planetId, flash ? 'flash' : 'boss', node));
  app.querySelector('#later').addEventListener('click', () => renderMap(planetId));
}

function startMission(planetId, kind, node = null) {
  const levels = Object.fromEntries(myPlanets().map((p) => [p.id, state.planets[p.id].level]));
  if (planetId && node !== null) levels[planetId] = Store.nodeLevel(node);
  const opts = { tables: state.tables };
  const questions = kind === 'flash' ? buildFlash(levels.calcul, Store.FLASH.size, opts)
    : buildMission(levels, kind === 'boss' ? Store.BOSS.size : Store.MISSION_SIZE, state.review, planetId, opts);
  const foe = makeFoe(planetId, kind, planetId ? levels[planetId] : null);
  Store.clearMission();
  mission = { planetId, kind, node, questions, idx: 0, attempts: 0, score: 0, hits: 0, results: [], foe, theme: foe.planet, deadline: null, timer: null };
  const p = planetId && planetById(planetId);
  screen(`
    <main class="launch">
      <div class="launch-rocket">${rocket(rocketColor(), 100)}</div>
      <h2>${p ? `${p.name} · étape ${node + 1}` : 'Mission mélange !'}</h2>
      <div class="encounter">${foeSvg(foe, 110)}<p>${kind === 'normal' ? `Un alien sauvage apparaît : <b>${foe.name}</b> !` : `Le boss <b>${foe.name}</b> est prêt !`}</p></div>
      <p class="small">${kind === 'normal' ? `Réussis ${Store.PASS_SCORE} défis sur ${Store.MISSION_SIZE} du premier coup pour le capturer !` : 'Concentre-toi bien !'}</p>
    </main>`, 'space');
  setTimeout(() => {
    if (mission && kind === 'flash' && state.flashTimer) {
      mission.deadline = Date.now() + Store.FLASH.seconds * 1000;
      mission.timer = setInterval(tick, 250);
    }
    if (mission) renderQuestion();
  }, 1600);
}

function tick() {
  if (!mission || !mission.deadline || mission.paused) return;
  const left = Math.max(0, Math.ceil((mission.deadline - Date.now()) / 1000));
  const el = app.querySelector('.timer');
  if (el) { el.textContent = `⏱ ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; el.classList.toggle('urgent', left <= (mission.kind === 'tables' ? 10 : 30)); }
  if (left === 0) { clearTimeout(nextTimer); renderResult(); }
}

function stopMission() {
  if (!mission) return;
  clearInterval(mission.timer);
  clearTimeout(nextTimer);
}

// Pause : le chronomètre s'arrête, on peut reprendre ou quitter.
function pauseMenu() {
  if (!mission || mission.paused) return;
  mission.paused = true;
  if (mission.deadline) { mission.left = mission.deadline - Date.now(); clearInterval(mission.timer); }
  const o = document.createElement('div');
  o.className = 'pause-overlay';
  o.innerHTML = `<div class="pause-box"><h2>Pause</h2>
    <button class="btn primary big" id="resume">Reprendre ▶</button>
    <button class="btn" id="quit">Quitter la mission</button>
    <p class="small">Si tu quittes, cette mission ne compte pas.</p></div>`;
  app.appendChild(o);
  o.querySelector('#resume').addEventListener('click', () => {
    o.remove();
    mission.paused = false;
    if (mission.left != null) { mission.deadline = Date.now() + mission.left; mission.left = null; mission.timer = setInterval(tick, 250); }
    if (mission.pendingNext) { mission.pendingNext = false; next(); }
  });
  o.querySelector('#quit').addEventListener('click', () => {
    const pid = mission.planetId, arcade = mission.arcade;
    stopMission(); mission = null;
    if (!arcade) Store.clearMission();
    if (pid && !arcade) renderMap(pid); else renderHome();
  });
}

// Points de vie de l'adversaire : une bonne réponse = un point (objectif 8 pour le Défi tables).
const foeHp = () => (mission.kind === 'tables' ? Store.TABLES_CHALLENGE.goal : mission.questions.length);

function progressBar() {
  if (mission.kind === 'tables') return `<div class="b-progress"><span class="b-score">✓ ${mission.score}</span></div>`;
  const n = mission.questions.length, pct = (mission.idx / n) * 100;
  return `<div class="b-progress"><div class="track"><div class="fill" style="width:${pct}%"></div>
    <div class="head" style="left:${pct}%">${heroHead(rocketColor(), 30)}</div></div></div>`;
}

// « 3/4 » s'affiche en écriture fractionnaire.
const choiceLabel = (c) => escapeHtml(c).replace(/(\d+)\/(\d+)/g, (m, n, d) => fracHtml(n, d));
const plainText = (html) => html.replace(/<[^>]+>/g, '');

function answerArea(q) {
  switch (q.type) {
    case 'tiles':
      return `<div class="tiles">${q.choices.map((c) => `<button class="tile" data-c="${c}">${fmt(Number(c))}${q.suffix ? `<small>${q.suffix}</small>` : ''}</button>`).join('')}</div>`;
    case 'numpad':
      return `<div class="answer-box"><span class="answer-display" aria-live="polite"></span>${q.suffix ? `<span class="suffix">${q.suffix}</span>` : ''}</div>
        <div class="numpad">${[7, 8, 9, 4, 5, 6, 1, 2, 3].map((d) => `<button data-k="${d}">${d}</button>`).join('')}
        ${q.decimal ? '<button data-k="," aria-label="virgule">,</button><button data-k="0">0</button><button data-k="del" aria-label="effacer">⌫</button><button data-k="ok" class="ok wide" aria-label="valider">✓</button>'
          : '<button data-k="del" aria-label="effacer">⌫</button><button data-k="0">0</button><button data-k="ok" class="ok" aria-label="valider">✓</button>'}</div>`;
    case 'choice':
      return `<div class="choices ${q.choices.every((c) => c.length <= 2 || /^\d+\/\d+$/.test(c)) ? 'symbols' : ''}" style="--n:${Math.min(4, q.choices.length)}">${q.choices.map((c) => `<button data-c="${escapeHtml(c)}">${choiceLabel(c)}</button>`).join('')}</div>`;
    case 'order':
      return `<div class="slots">${q.items.map(() => '<button class="slot-btn empty"></button>').join('')}</div>
        <div class="chips">${q.items.map((n, i) => `<button class="chip" data-i="${i}">${fmt(n)}</button>`).join('')}</div>
        <button class="btn primary validate" disabled>Valider ✓</button>`;
    case 'line':
      return `<div class="nl-wrap">${numberLine(q.line.start, q.line.step, q.line.count, q.line.labels)}</div>
        <button class="btn primary validate" disabled>Valider ✓</button>`;
  }
  return '';
}

function renderQuestion() {
  const q = mission.questions[mission.idx];
  // Mode jeu : les réponses numériques deviennent 4 tuiles (sauf si le parent préfère le pavé numérique).
  if (q.type === 'numpad' && state.answerMode !== 'pad' && !q.tiles) q.tiles = answerTiles(q).map(String);
  const view = q.tiles && state.answerMode !== 'pad' ? { ...q, type: 'tiles', choices: q.tiles, answer: String(q.answer) } : q;
  mission.attempts = 0;
  locked = false;
  if (!mission.arcade) Store.saveMission(mission);
  const f = mission.foe, total = foeHp(), hp = Math.max(0, total - mission.hits);
  // Les calculs courts (« 60 + 9 = ? ») s'affichent en grand dans le décor, comme dans un jeu.
  const txt = plainText(q.prompt).trim();
  const compact = !q.visual && (/^[\d\s+−×=?:<>,.\/]+$/.test(txt) || txt.length <= 18);
  const speakBtn = canSpeak ? '<button class="speak" aria-label="écouter la consigne">🔊</button>' : '';
  screen(`
    <div class="battle">
      <header class="b-top">
        <button class="b-pause" aria-label="pause">❚❚</button>
        ${progressBar()}
        <div class="b-stars">${mission.deadline ? '<span class="timer"></span>' : `⭐ ${state.stars}`}</div>
      </header>
      <div class="stage">
        ${sceneBg(mission.theme)}
        ${compact ? `<div class="banner-q"><span>${q.prompt}</span>${speakBtn}</div>` : ''}
        <div class="hero-wrap">${hero(rocketColor(), 104)}</div>
        <div class="beam"></div>
        <div class="foe">
          <div class="foe-hp"><b>${f.name}</b><div class="hp"><div class="hp-fill" style="width:${(hp / total) * 100}%"></div></div></div>
          <div class="bubble"></div>
          ${foeSvg(f, f.boss ? 124 : 110)}
          <div class="impact">💥</div>
        </div>
      </div>
      <main class="b-panel">
        <div class="q-card ${compact ? 'compact' : ''}">
          ${compact ? '' : `<div class="q-prompt"><p>${q.prompt}</p>${speakBtn}</div>`}
          ${q.visual ? `<div class="q-visual">${q.visual}</div>` : ''}
          <div class="q-answer">${answerArea(view)}</div>
          <div class="feedback" aria-live="assertive"></div>
        </div>
      </main>
    </div>`, `mission theme-${mission.theme}${mission.kind !== 'normal' && !mission.arcade ? ' boss-fight' : ''}`);
  tick();

  app.querySelector('.b-pause').addEventListener('click', pauseMenu);
  const sayText = q.say || q.prompt;
  app.querySelector('.speak')?.addEventListener('click', () => speak(sayText));
  if (state.autoSpeak) setTimeout(() => speak(sayText), 300);

  ({ numpad: bindNumpad, choice: bindChoice, tiles: bindChoice, order: bindOrder, line: bindLine })[view.type](view);
}

function bindNumpad(q) {
  const display = app.querySelector('.answer-display');
  let value = '';
  // La saisie reste une chaîne (« 3, » ou « 0,50 » s'affichent tels quels pendant la frappe).
  const show = () => {
    const [int, decs] = value.split(',');
    display.textContent = value ? fmt(Number(int || 0)) + (decs !== undefined ? ',' + decs : '') : '';
    display.classList.toggle('empty', !value);
  };
  const maxLen = q.decimal || q.answer >= 10000 ? 9 : 4;
  const press = (k) => {
    if (locked) return;
    if (k === 'del') value = value.slice(0, -1);
    else if (k === 'ok') {
      if (value === '' || value === ',') return;
      const n = Number(value.replace(',', '.'));
      check(Math.abs(n - q.answer) < 1e-9, () => { value = ''; show(); });
      return;
    } else if (k === ',') { if (q.decimal && !value.includes(',') && value.length < maxLen) value = (value || '0') + ','; }
    else if (value.length < maxLen) value = (value + k).replace(/^0+(?=\d)/, '');
    show();
  };
  show();
  app.querySelectorAll('.numpad button').forEach((b) => b.addEventListener('click', () => press(b.dataset.k)));
  setKeyHandler((e) => {
    if (/^[0-9]$/.test(e.key)) press(e.key);
    else if (e.key === ',' || e.key === '.') press(',');
    else if (e.key === 'Backspace') press('del');
    else if (e.key === 'Enter') press('ok');
  });
}

function bindChoice(q) {
  const buttons = [...app.querySelectorAll('.choices button, .tiles button')];
  const choose = (b) => {
    if (locked || b.disabled) return;
    const ok = b.dataset.c === q.answer;
    b.classList.add(ok ? 'good' : 'bad');
    check(ok, () => { b.disabled = true; });
  };
  buttons.forEach((b) => b.addEventListener('click', () => choose(b)));
  // Sur ordinateur : touches 1 à 4 pour choisir une tuile.
  setKeyHandler((e) => { const i = Number(e.key) - 1; if (i >= 0 && i < buttons.length) choose(buttons[i]); });
}

function bindOrder(q) {
  const slots = [...app.querySelectorAll('.slot-btn')], chips = [...app.querySelectorAll('.chip')];
  const validate = app.querySelector('.validate');
  let placed = [];
  const refresh = () => {
    slots.forEach((s, i) => {
      const idx = placed[i];
      s.textContent = idx === undefined ? '' : fmt(q.items[idx]);
      s.classList.toggle('empty', idx === undefined);
    });
    chips.forEach((c) => c.classList.toggle('used', placed.includes(Number(c.dataset.i))));
    validate.disabled = placed.length !== q.items.length;
  };
  chips.forEach((c) => c.addEventListener('click', () => {
    const i = Number(c.dataset.i);
    if (!locked && !placed.includes(i)) { placed.push(i); refresh(); }
  }));
  slots.forEach((s, i) => s.addEventListener('click', () => {
    if (!locked && placed[i] !== undefined) { placed.splice(i, 1); refresh(); }
  }));
  validate.addEventListener('click', () => {
    const ok = placed.every((idx, i) => q.items[idx] === q.answer[i]);
    check(ok, () => { placed = []; refresh(); });
  });
}

function bindLine(q) {
  const validate = app.querySelector('.validate');
  let sel = null;
  const hits = [...app.querySelectorAll('.nl-hit')];
  hits.forEach((h) => h.addEventListener('click', () => {
    if (locked) return;
    sel = Number(h.dataset.idx);
    hits.forEach((x) => x.classList.toggle('sel', x === h));
    validate.disabled = false;
  }));
  validate.addEventListener('click', () => {
    check(sel === q.answer, () => { sel = null; hits.forEach((x) => x.classList.remove('sel')); validate.disabled = true; });
  });
}

const BRAVO = ['Bravo !', 'Super !', 'Génial !', 'Excellent !', 'Parfait !', 'Bien joué !', 'Trop fort !', 'Waouh !', 'En plein dans le mille !'];
const RETRY = ['Presque !', 'Pas tout à fait…', 'Essaie encore !', 'Oups !'];
const TAUNTS = ['Hé hé !', 'Raté !', 'Gloup gloup !', 'Même pas mal !', 'Hi hi hi !'];
let locked = false;
let nextTimer = null;

function animate(el, cls) {
  if (!el) return;
  el.classList.remove(cls); void el.getBoundingClientRect(); el.classList.add(cls);
}

function hitFoe(first) {
  mission.hits++;
  const total = foeHp();
  const fill = app.querySelector('.hp-fill');
  if (fill) fill.style.width = `${(Math.max(0, total - mission.hits) / total) * 100}%`;
  animate(app.querySelector('.hero-wrap'), 'shoot');
  animate(app.querySelector('.beam'), 'fire');
  setTimeout(() => {
    animate(app.querySelector('.foe'), mission.hits >= total ? 'defeated' : 'hit');
    animate(app.querySelector('.impact'), 'boom');
    if (first) {
      const s = document.createElement('div');
      s.className = 'star-pop'; s.textContent = '⭐';
      app.querySelector('.foe')?.appendChild(s);
    }
  }, 220);
}

function taunt() {
  const b = app.querySelector('.bubble');
  if (b) { b.textContent = pick(TAUNTS); animate(b, 'show'); }
  animate(app.querySelector('.foe'), 'laugh');
  animate(app.querySelector('.hero-wrap'), 'hurt');
}

// Vérifie une réponse : indice à la 1re erreur, correction à la 2e.
// Défis chronométrés : pas d'indice, la correction s'affiche brièvement pour garder le rythme.
function check(ok, resetInput) {
  const q = mission.questions[mission.idx];
  const fb = app.querySelector('.feedback');
  const card = app.querySelector('.q-card');
  const flash = mission.kind === 'flash' || mission.kind === 'tables';
  if (ok) {
    locked = true;
    const first = mission.attempts === 0;
    if (first) mission.score++;
    mission.results.push(first);
    Store.recordAnswer(state, q.skill, first);
    Store.recordFact(state, q.fact, first);
    persist();
    sfx.good();
    // Associer à l'oral l'opération et son résultat : « 3 fois 7, 21 ».
    if (q.fact && state.sound) speak(`${q.fact[0]} fois ${q.fact[1]}, ${q.fact[0] * q.fact[1]}`);
    hitFoe(first);
    card.classList.add('win');
    fb.className = 'feedback good';
    fb.innerHTML = `<b>${pick(BRAVO)}</b>`;
    nextTimer = setTimeout(next, flash ? (q.fact && state.sound ? 1300 : 700) : 1300);
    return;
  }
  sfx.bad();
  taunt();
  animate(card, 'shake');
  mission.attempts++;
  if (mission.attempts === 1 && !flash) {
    fb.className = 'feedback hint';
    fb.innerHTML = `<b>${pick(RETRY)}</b><p>💡 ${q.hint}</p>`;
    resetInput();
    return;
  }
  locked = true;
  mission.results.push(false);
  Store.recordAnswer(state, q.skill, false);
  Store.recordFact(state, q.fact, false);
  persist();
  fb.className = 'feedback explain';
  if (flash) {
    fb.innerHTML = `<p class="expl">${q.explain}</p>`;
    nextTimer = setTimeout(next, 1600);
    return;
  }
  fb.innerHTML = `<p>Voici la réponse :</p><div class="expl">${q.explain}</div><button class="btn primary">J'ai compris ➜</button>`;
  fb.querySelector('button').addEventListener('click', next);
  fb.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function next() {
  if (!mission) return;
  if (mission.paused) { mission.pendingNext = true; return; }
  locked = false;
  mission.idx++;
  if (mission.kind === 'tables') {
    const last = mission.questions[mission.idx - 1];
    mission.questions.push(tablesQuestion(tablesLevel(), { tables: state.tables }, state.facts, factKey(...last.fact)));
  }
  if (mission.idx < mission.questions.length) renderQuestion();
  else renderResult();
}

function renderResult() {
  if (!mission) return;
  stopMission();
  if (mission.arcade) return arcadeResult();
  const { planetId, kind, score, results, foe, node } = mission;
  const total = mission.questions.length;
  const passed = kind === 'normal' ? score >= Store.PASS_SCORE
    : kind === 'flash' ? score >= Store.FLASH.toWin : score >= Store.BOSS.toWin;
  const out = Store.finishMission(state, { planetId, score, total, kind, won: passed, passed, alienId: foe.id, node });
  persist();
  Store.clearMission();
  protectStorage();
  if (passed) sfx.win(); else sfx.bad();
  const p = planetId && planetById(planetId);

  let title, sub;
  if (kind === 'normal') {
    title = passed ? (score === total ? 'Mission parfaite !' : 'Alien capturé !') : 'Il s\'est échappé…';
    sub = passed ? `Tu as capturé <b>${foe.name}</b> !` : `Il fallait ${Store.PASS_SCORE} bonnes réponses du premier coup, tu en as ${score}. Réessaie, tu vas y arriver !`;
  } else {
    title = passed ? 'Boss vaincu !' : 'Le boss résiste…';
    sub = passed ? `Tu as battu <b>${foe.name}</b> !` : `Tu as réussi ${score} défi${score > 1 ? 's' : ''} sur ${total}. Il en fallait ${kind === 'flash' ? Store.FLASH.toWin : Store.BOSS.toWin}. Entraîne-toi et retente ta chance !`;
  }
  const shownStars = passed || kind !== 'normal' ? Math.min(3, Store.starsFor(score, total)) : 0;
  screen(`
    <main class="result">
      <h2>${title}</h2>
      <div class="foe-result ${passed ? 'caught' : 'fled'}">${foeSvg(foe, 120)}</div>
      <p>${sub}</p>
      <div class="big-stars">${[1, 2, 3].map((i) => `<span class="${i <= shownStars ? 'on' : ''}" style="animation-delay:${i * 0.25}s">★</span>`).join('')}</div>
      <p class="small">+${out.stars} étoile${out.stars > 1 ? 's' : ''}${kind !== 'normal' && passed ? ' (bonus de boss inclus)' : ''}</p>
      <div class="recap">${results.map((r) => `<span class="${r ? 'ok' : 'ko'}">${r ? '✓' : '•'}</span>`).join('')}</div>
      ${out.levelUp ? `<div class="banner level">🎉 Niveau <b>${state.planets[planetId].level}</b> débloqué sur ${p.name} !</div>` : ''}
      ${out.mastered ? `<div class="banner level">👑 Tu es Maître de ${p.name} !</div>` : ''}
      ${out.newAlien ? '<div class="banner badge">👾 Nouvel alien dans ton album !</div>' : ''}
      ${out.goalReached ? '<div class="banner badge">✅ Objectif du jour atteint !</div>' : ''}
      ${out.newBadges.map((b) => `<div class="banner badge">${b.icon} Nouveau trophée : <b>${b.name}</b></div>`).join('')}
      ${out.newRockets.map((r) => `<div class="banner badge">${rocket(r.color, 28)} Nouvelle fusée débloquée : <b>${r.name}</b> !</div>`).join('')}
      ${p && Store.bossReady(state.planets[planetId]) && kind === 'normal' && out.advanced ? `<div class="banner boss">⚔️ Le boss de ${p.name} t'attend !</div>` : ''}
      <div class="result-actions">
        ${p ? `<button class="btn primary big" id="continue">${passed ? 'Continuer ➜' : 'Réessayer 🔁'}</button>
               <button class="btn" id="map">Voir la carte</button>`
          : `<button class="btn primary big" id="again">Encore une mission 🚀</button><button class="btn" data-go="home">Retour</button>`}
      </div>
    </main>`, 'space');
  if (p) {
    app.querySelector('#continue').addEventListener('click', () => {
      if (!passed) return Store.isBossNode(node) ? renderBossIntro(planetId, node) : startMission(planetId, kind, node);
      renderMap(planetId, out.advanced || out.levelUp);
    });
    app.querySelector('#map').addEventListener('click', () => renderMap(planetId));
  } else app.querySelector('#again').addEventListener('click', () => startMission(null, 'normal'));
  mission = null;
}

function arcadeResult() {
  const { kind, score, results, foe } = mission;
  const tables = kind === 'tables';
  const total = tables ? results.length : mission.questions.length;
  const goal = tables ? Store.TABLES_CHALLENGE.goal : Store.FLASH.toWin;
  const out = Store.finishArcade(state, { game: kind, score, total });
  persist();
  protectStorage();
  const won = score >= goal;
  if (won) sfx.win(); else sfx.bad();
  screen(`
    <main class="result">
      <h2>${won ? 'Défi réussi !' : 'Bien essayé !'}</h2>
      <div class="foe-result ${won ? 'caught' : 'fled'}">${foeSvg(foe, 100)}</div>
      <p>${tables ? `Tu as trouvé <b>${score}</b> résultat${score > 1 ? 's' : ''} en 1 minute.` : `<b>${score}</b> calcul${score > 1 ? 's' : ''} juste${score > 1 ? 's' : ''} sur ${total}.`}
        ${won ? '' : `L'objectif est ${goal} : entraîne-toi un peu chaque jour !`}</p>
      <div class="big-stars">${[1, 2, 3].map((i) => `<span class="${i <= out.stars ? 'on' : ''}" style="animation-delay:${i * 0.25}s">★</span>`).join('')}</div>
      ${out.record && out.prev ? `<div class="banner level">🏆 Nouveau record ! (avant : ${out.prev})</div>` : ''}
      ${arcadeBanners(out)}
      <div class="result-actions">
        <button class="btn primary big" id="again">Rejouer ${tables ? '✖️' : kind === 'virgule' ? '🔟' : '⚡'}</button>
        <button class="btn" data-go="home">Retour à la carte</button>
      </div>
    </main>`, 'space');
  app.querySelector('#again').addEventListener('click', () => startArcade(kind));
  mission = null;
}

// ------------------------------------------------------------------ Trophées & album
function renderTrophies() {
  const caught = new Set(state.aliens);
  screen(`
    <header class="top"><h2>🏅 Mes trophées</h2><div class="star-count">⭐ ${state.stars}</div></header>
    <main class="trophies">
      <h3>Ma fusée</h3>
      <div class="garage">${Store.ROCKETS.map((r) => {
        const open = state.stars >= r.stars;
        return `<button class="rocket-opt ${r.id === state.rocket ? 'on' : ''} ${open ? '' : 'locked'}" data-r="${r.id}" ${open ? '' : 'disabled'}>
          ${rocket(r.color, 56)}<small>${open ? r.name : `🔒 ${r.stars} ⭐`}</small></button>`;
      }).join('')}</div>
      <h3>Album des aliens <small>(${state.aliens.filter((id) => myPlanets().some((p) => id.startsWith(p.id + '-'))).length}/${myPlanets().length * 10})</small></h3>
      ${myPlanets().map((p) => `<div class="album-row"><p>${p.emoji} ${p.name}</p><div class="album">${[
        ...[1, 2, 3, 4, 5].map((L) => ({ id: `${p.id}-${L}`, name: Store.ALIEN_NAMES[p.id][L - 1], level: L, boss: false })),
        ...[1, 2, 3, 4, 5].map((L) => ({ id: `${p.id}-boss-${L}`, name: `Boss niv. ${L}`, level: L, boss: true })),
      ].map((a) => `<div class="album-card ${caught.has(a.id) ? 'got' : ''} ${a.boss ? 'is-boss' : ''}">
          ${monster(caught.has(a.id) ? Store.ALIEN_COLORS[p.id] : '#ffffff22', a.level, a.boss, 58)}
          <small>${caught.has(a.id) ? a.name : '?'}</small></div>`).join('')}</div></div>`).join('')}
      <h3>Trophées</h3>
      <div class="badges">${Store.BADGES.filter((b) => !b.grade || b.grade === state.grade).map((b) => {
        const got = state.badges.includes(b.id);
        return `<div class="badge-card ${got ? 'got' : ''}"><span>${got ? b.icon : '🔒'}</span><b>${b.name}</b><small>${b.desc}</small></div>`;
      }).join('')}</div>
    </main>
    ${nav('trophies')}`, 'space');
  app.querySelectorAll('.garage .rocket-opt:not(.locked)').forEach((b) => b.addEventListener('click', () => {
    state.rocket = b.dataset.r; persist(); renderTrophies();
  }));
}

// ------------------------------------------------------------------ Espace parents
function renderPinGate() {
  const creating = !Store.getPin();
  let first = null, code = '';
  let currentMsg = creating ? 'Première visite : choisissez un code à 4 chiffres pour protéger cet espace.' : 'Entrez votre code parent :';
  const draw = () => {
    screen(`
      <header class="top"><h2>👪 Espace parents</h2></header>
      <main class="pin">
        <p>${currentMsg}</p>
        <div class="pin-dots">${[0, 1, 2, 3].map((i) => `<i class="${i < code.length ? 'on' : ''}"></i>`).join('')}</div>
        <div class="numpad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => `<button data-k="${d}">${d}</button>`).join('')}
          <button data-k="del" aria-label="effacer">⌫</button><button data-k="0">0</button><button data-go="home" aria-label="fermer">✕</button></div>
      </main>
      ${nav('parent')}`, 'parent-bg');
    app.querySelectorAll('.numpad [data-k]').forEach((b) => b.addEventListener('click', () => press(b.dataset.k)));
  };
  const press = (k) => {
    if (k === 'del') { code = code.slice(0, -1); return draw(); }
    code += k;
    if (code.length < 4) return draw();
    if (creating && first === null) { first = code; code = ''; currentMsg = 'Confirmez le code :'; return draw(); }
    if (creating) {
      if (code === first) { Store.setPin(code); return renderParent(); }
      first = null; code = ''; currentMsg = 'Les codes ne correspondent pas. Choisissez un code à 4 chiffres :'; return draw();
    }
    if (code === Store.getPin()) return renderParent();
    code = ''; currentMsg = 'Code incorrect. Réessayez :'; draw();
  };
  draw();
}

const PERIODS = ['', 'Période 1 (sept.–oct.)', 'Période 2 (nov.–déc.)', 'Période 3 (janv.–fév.)', 'Période 4 (mars–avril)', 'Période 5 (mai–juin)'];

function renderParent() {
  const rows = skillsOfGrade(state.grade).map((s) => {
    const st = state.skills[s.id];
    const pct = st ? Math.round((st.firstTry / st.attempts) * 100) : null;
    const cls = pct === null ? 'none' : pct >= 80 ? 'good' : pct >= 50 ? 'mid' : 'low';
    return `<tr class="${cls}"><td>${planetById(s.planet).emoji} ${s.label}<small>dès le niveau ${s.minLevel}</small></td>
      <td>${st ? st.attempts : '–'}</td><td><span class="pct">${pct === null ? '–' : pct + ' %'}</span></td></tr>`;
  }).join('');
  const review = state.review.map((id) => skillsOfGrade(state.grade).find((s) => s.id === id)?.label).filter(Boolean);
  const totalQ = Object.values(state.skills).reduce((a, s) => a + s.attempts, 0);
  const totalOk = Object.values(state.skills).reduce((a, s) => a + s.firstTry, 0);
  const customTables = Array.isArray(state.tables);
  const tablesShown = customTables ? state.tables : TABLES_BY_LEVEL[tablesLevel()];
  const players = Store.profiles();

  screen(`
    <header class="top"><h2>👪 Espace parents</h2>${players.length > 1 ? `
      <label class="parent-player">Suivi de <select id="parent-player">${players.map((p) => `<option value="${p.id}" ${p.id === state.id ? 'selected' : ''}>${escapeHtml(p.name)} (${gradeOf(p)})</option>`).join('')}</select></label>` : ''}</header>
    <main class="parent">
      <section class="cards">
        <div><b>${state.missions}</b><small>missions</small></div>
        <div><b>${totalQ ? Math.round((totalOk / totalQ) * 100) : 0} %</b><small>réussi du 1<sup>er</sup> coup</small></div>
        <div><b>${state.bestStreak}</b><small>jours d'affilée (record)</small></div>
      </section>

      <section>
        <h3>Classe</h3>
        <label class="row">Programme suivi :
          <select id="grade">${GRADES.map((g) => `<option value="${g.id}" ${g.id === state.grade ? 'selected' : ''}>${g.name}</option>`).join('')}</select></label>
        <p class="note">Chaque classe a ses propres planètes et sa propre progression : changer de classe ne fait rien perdre. Étoiles, fusées et trophées sont communs.</p>
      </section>

      <section>
        <h3>Niveaux par planète</h3>
        <p class="note">Chaque niveau compte ${Store.XP_TO_BOSS} étapes (réussies avec au moins ${Store.PASS_SCORE}/5 du premier coup), puis un boss. Le battre fait passer au niveau suivant.
          ${is6e() ? 'Les contenus suivent les « exemples de réussite » du programme de 6e (éduscol, 2025).' : `Sur Calculo, le boss est un « Défi éclair » : ${Store.FLASH.size} calculs en 3 minutes, la fluence attendue en fin de CE1.`}</p>
        ${myPlanets().map((p) => {
          const ps = state.planets[p.id];
          return `<div class="lvl-row"><span>${p.emoji} <b>${p.name}</b> <small>${p.theme}</small></span>
          <span class="stepper"><button data-lv="${p.id}" data-d="-1" aria-label="baisser">−</button><b>${ps.level}</b><button data-lv="${p.id}" data-d="1" aria-label="monter">+</button></span>
          <small class="period">${PERIODS[ps.level]} · ${ps.master ? '👑 maîtrisé' : Store.bossReady(ps) ? '⚔️ boss à affronter' : `${ps.xp}/${Store.XP_TO_BOSS} missions avant le boss`}</small></div>`;
        }).join('')}
        <label class="row">Tout régler sur :
          <select id="period"><option value="">— choisir une période —</option>${PERIODS.slice(1).map((t, i) => `<option value="${i + 1}">${t}</option>`).join('')}</select></label>
        <p class="note">${is6e() ? 'Niveau 1 : décimaux, proportionnalité, angles et cercle. Niveau 2 : division euclidienne, fractions égales, symétrie. Niveau 3 : produits et quotients décimaux, pourcentages. Niveau 4 : calculs sur les fractions, échelles, probabilités.'
          : `Niveau 1 : nombres jusqu'à ${fmt(NUM_MAX[1])}. Dès le niveau 2 : nombres jusqu'à ${fmt(NUM_MAX[2])} et fractions, comme le prévoit le programme 2025.`}</p>
      </section>

      <section>
        <h3>Tables de multiplication</h3>
        <label class="row"><input type="radio" name="tmode" value="auto" ${customTables ? '' : 'checked'}> ${is6e() ? 'Automatique (toutes les tables)' : 'Automatique selon le niveau de Calculo'}</label>
        <label class="row"><input type="radio" name="tmode" value="custom" ${customTables ? 'checked' : ''}> Choisir les tables à travailler</label>
        <div class="tables ${customTables ? '' : 'disabled'}">${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((t) =>
          `<label class="tbl ${tablesShown.includes(t) ? 'on' : ''}"><input type="checkbox" value="${t}" ${tablesShown.includes(t) ? 'checked' : ''} ${customTables ? '' : 'disabled'}>×${t}</label>`).join('')}</div>
        <label class="row"><input type="checkbox" id="flashTimer" ${state.flashTimer ? 'checked' : ''}> Chronomètre pour le Défi ${is6e() ? 'virgule' : 'éclair'} (3 minutes)</label>
        <label class="row">Réponses aux calculs :
          <select id="answerMode"><option value="tiles" ${state.answerMode !== 'pad' ? 'selected' : ''}>🎮 4 tuiles (comme un jeu)</option><option value="pad" ${state.answerMode === 'pad' ? 'selected' : ''}>🔢 Pavé numérique (sans deviner)</option></select></label>
        <p class="note">Mémorisation : un résultat est « sûr » après plusieurs bonnes réponses du premier coup ; une erreur le fait revenir plus souvent (récupération espacée). Records : Défi tables ${state.records.tables || 0} (objectif ${Store.TABLES_CHALLENGE.goal} en 1 min), ${is6e() ? `Défi virgule ${state.records.virgule || 0}/12` : `Défi éclair ${state.records.flash || 0}/12`}.</p>
        <div class="mastery">${[2, 3, 4, 5, 6, 7, 8, 9].map((t) => {
          const keys = Array.from({ length: 10 }, (_, i) => factKey(t, i + 1));
          const sure = keys.filter((k) => state.facts[k] && state.facts[k].box >= 3).length;
          return `<div class="m-row"><span>×${t}</span><div class="m-bar"><div style="width:${sure * 10}%"></div></div><small>${sure}/10</small></div>`;
        }).join('')}</div>
        ${(() => {
          const weak = Object.entries(state.facts).filter(([, f]) => f.box === 0 && f.seen > 0).map(([k]) => k.replace('x', ' × '));
          return weak.length ? `<p class="note">À revoir : <b>${weak.slice(0, 12).join(', ')}</b></p>` : '';
        })()}
      </section>

      <section>
        <h3>Notions à revoir</h3>
        ${review.length ? `<ul class="review">${review.map((r) => `<li>${r}</li>`).join('')}</ul>` : '<p class="note">Aucune pour l\'instant 👍</p>'}
      </section>

      <section>
        <h3>Détail par notion</h3>
        <table class="skills"><thead><tr><th>Notion</th><th>Essais</th><th>1<sup>er</sup> coup</th></tr></thead><tbody>${rows}</tbody></table>
      </section>

      <section>
        <h3>Dernières missions</h3>
        ${state.history.length ? `<ul class="history">${state.history.slice(0, 10).map((h) => {
          const p = planetById(h.planet);
          const kind = h.kind === 'flash' ? ' ⚡' : h.kind === 'boss' ? ' ⚔️' : '';
          return `<li><span>${h.date.split('-').reverse().join('/')}</span><span>${p ? p.emoji + ' ' + p.name : '🌌 Mélange'}${kind}</span><b>${h.score}/${h.total || Store.MISSION_SIZE}</b></li>`;
        }).join('')}</ul>` : '<p class="note">Pas encore de mission.</p>'}
      </section>

      <section>
        <h3>💾 Sauvegarde de la progression</h3>
        <p class="note">La progression est enregistrée dans ce navigateur, sur cet appareil. Une sauvegarde permet de la retrouver si le navigateur l'efface, ou de la transférer sur un autre appareil.</p>
        <p class="note" id="protect-status"></p>
        <p class="note">${Store.lastBackup() ? `Dernière sauvegarde : <b>${Store.lastBackup().split('-').reverse().join('/')}</b>` : 'Aucune sauvegarde pour l\'instant.'}</p>
        <div class="row-btns">
          <button class="btn" id="backup-file">📥 Télécharger une sauvegarde</button>
          <button class="btn" id="backup-code">📋 Copier le code de sauvegarde</button>
        </div>
        <h4>Restaurer</h4>
        <div class="row-btns">
          <label class="btn file-btn">📂 Depuis un fichier<input type="file" id="restore-file" accept=".json,application/json,text/plain" hidden></label>
        </div>
        <textarea id="restore-code" rows="3" placeholder="… ou colle ici un code de sauvegarde"></textarea>
        <div class="row-btns"><button class="btn" id="restore-go">Restaurer depuis le code</button></div>
        <p class="note" id="backup-msg" aria-live="polite"></p>
      </section>

      <section>
        <h3>Réglages</h3>
        <label class="row">Prénom <input id="pname" maxlength="20" value="${escapeHtml(state.name)}"></label>
        <label class="row"><input type="checkbox" id="snd" ${state.sound ? 'checked' : ''}> Effets sonores</label>
        <label class="row"><input type="checkbox" id="auto" ${state.autoSpeak ? 'checked' : ''} ${canSpeak ? '' : 'disabled'}> Lire chaque consigne à voix haute automatiquement</label>
        <div class="row-btns">
          <button class="btn" id="newpin">Changer le code</button>
          <button class="btn danger" id="reset">Remettre à zéro la progression</button>
        </div>
        <p class="note">Les données restent sur cet appareil (aucun compte, aucun envoi sur internet).</p>
      </section>
    </main>
    ${nav('parent')}`, 'parent-bg');

  app.querySelector('#parent-player')?.addEventListener('change', (e) => { state = Store.switchProfile(e.target.value) || state; mission = null; renderParent(); });
  app.querySelectorAll('[data-lv]').forEach((b) => b.addEventListener('click', () => {
    const p = state.planets[b.dataset.lv];
    p.level = Math.min(5, Math.max(1, p.level + Number(b.dataset.d))); p.xp = 0; p.master = false; persist(); renderParent();
  }));
  app.querySelector('#grade').addEventListener('change', (e) => { state.grade = e.target.value; Store.clearMission(); persist(); renderParent(); });
  app.querySelector('#period').addEventListener('change', (e) => {
    const L = Number(e.target.value);
    if (!L) return;
    myPlanets().forEach((p) => Object.assign(state.planets[p.id], { level: L, xp: 0, master: false }));
    persist(); renderParent();
  });
  app.querySelectorAll('input[name=tmode]').forEach((r) => r.addEventListener('change', () => {
    state.tables = r.value === 'custom' ? TABLES_BY_LEVEL[Math.max(2, tablesLevel())].slice() : null;
    persist(); renderParent();
  }));
  app.querySelectorAll('.tables input').forEach((c) => c.addEventListener('change', () => {
    const chosen = [...app.querySelectorAll('.tables input:checked')].map((x) => Number(x.value));
    if (!chosen.length) { c.checked = true; return; } // au moins une table
    state.tables = chosen; persist();
    c.parentElement.classList.toggle('on', c.checked);
  }));
  app.querySelector('#flashTimer').addEventListener('change', (e) => { state.flashTimer = e.target.checked; persist(); });
  app.querySelector('#answerMode').addEventListener('change', (e) => { state.answerMode = e.target.value; persist(); });
  app.querySelector('#pname').addEventListener('change', (e) => { const v = e.target.value.trim(); if (v) { state.name = v; persist(); } });
  app.querySelector('#snd').addEventListener('change', (e) => { state.sound = e.target.checked; persist(); });
  app.querySelector('#auto').addEventListener('change', (e) => { state.autoSpeak = e.target.checked; persist(); });
  app.querySelector('#newpin').addEventListener('click', () => { Store.setPin(null); renderPinGate(); });
  bindBackup();
  app.querySelector('#reset').addEventListener('click', () => {
    if (confirm(`Effacer toutes les étoiles, trophées, aliens et niveaux de ${state.name} ? Cette action est définitive.`)) { state = Store.reset(state); Store.clearMission(); persist(); renderParent(); }
  });
}

// Sauvegarde : fichier à télécharger ou code à copier ; restauration depuis l'un ou l'autre.
function bindBackup() {
  const msg = app.querySelector('#backup-msg');
  const say = (text, ok = true) => { msg.textContent = text; msg.className = `note ${ok ? 'ok' : 'ko'}`; };
  const stamp = () => Store.stampBackup();

  isProtected().then((p) => {
    const el = app.querySelector('#protect-status');
    if (el) el.textContent = p ? '🛡️ Ce navigateur s\'est engagé à ne pas effacer la progression automatiquement.'
      : p === false ? 'ℹ️ Ce navigateur peut effacer les données s\'il manque de place : pense à faire une sauvegarde de temps en temps.' : '';
  });

  app.querySelector('#backup-file').addEventListener('click', () => {
    persist();
    const players = Store.profiles();
    const blob = new Blob([Store.exportBackup(players)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    const who = players.length === 1 ? players[0].name : 'sauvegarde';
    a.download = `fusee-maths-${who.normalize('NFD').replace(/[^\w-]+/g, '')}-${todayStr()}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    stamp(); say('Sauvegarde téléchargée. Garde ce fichier précieusement (dans tes fichiers, ou envoie-le toi par e-mail).');
  });

  app.querySelector('#backup-code').addEventListener('click', async () => {
    persist();
    const code = Store.backupCode(Store.profiles());
    try {
      await navigator.clipboard.writeText(code);
      stamp(); say('Code copié ! Colle-le dans une note ou un e-mail pour le garder.');
    } catch {
      const area = app.querySelector('#restore-code');
      area.value = code; area.select();
      stamp(); say('Le code est affiché ci-dessus : sélectionne-le et copie-le pour le garder.');
    }
  });

  const restore = (text) => {
    let list;
    try { list = Store.importBackup(text); } catch (e) { return say(e.message, false); }
    const summary = list.map((p) => `${p.name || 'sans prénom'} (${gradeOf(p)}) · ${p.stars} étoile${p.stars > 1 ? 's' : ''} · ${p.missions} mission${p.missions > 1 ? 's' : ''}`).join('\n');
    if (!confirm(`Remplacer tous les joueurs de cet appareil par cette sauvegarde ?\n\n${summary}`)) return;
    Store.restoreProfiles(list);
    state = list.find((p) => p.id === state.id) || Store.load(); persist(); renderParent();
    app.querySelector('#backup-msg').textContent = `✅ Progression restaurée : ${summary.replace(/\n/g, ' ; ')}.`;
  };
  app.querySelector('#restore-file').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    file.text().then(restore, () => say('Impossible de lire ce fichier.', false));
    e.target.value = '';
  });
  app.querySelector('#restore-go').addEventListener('click', () => {
    const v = app.querySelector('#restore-code').value.trim();
    if (v) restore(v); else say('Colle d\'abord un code de sauvegarde.', false);
  });
}

// L'appli passe en arrière-plan (téléphone verrouillé, changement d'appli) : on enregistre
// la mission en cours avec le temps restant au chronomètre.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && mission && !mission.arcade) Store.saveMission(mission);
});

const routes = { home: renderHome, trophies: renderTrophies, parent: renderPinGate };

// Hors ligne / installation sur l'écran d'accueil.
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
if (canSpeak) speechSynthesis.getVoices();
// Accès de test (?debug) : utilisé par les tests navigateur.
if (new URLSearchParams(location.search).has('debug')) {
  window.__mission = () => mission;
  window.__state = () => state;
  window.__game = () => game;
}

if (Store.profiles().length >= 2 && !wasChosen()) renderPlayers(); else renderHome();
