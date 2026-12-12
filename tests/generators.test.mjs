// Génère beaucoup d'exercices à chaque niveau et vérifie leur cohérence.
// Lancer : node tests/generators.test.mjs
import { SKILLS, SKILL_BY_ID, NUM_MAX, buildMission, buildFlash, PLANETS, planetsFor, GRADES, VIRGULE_SKILLS, tablesQuestion, factKey, answerTiles } from '../js/skills.js';
import { toWords, fractionWords } from '../js/util.js';

let failures = 0;
const fail = (msg, q) => { failures++; if (failures < 30) console.error('✗', msg, JSON.stringify(q).slice(0, 300)); };

// Écriture en lettres : quelques cas connus.
const words = { 1: 'un', 17: 'dix-sept', 21: 'vingt-et-un', 71: 'soixante-et-onze', 80: 'quatre-vingts', 81: 'quatre-vingt-un',
  91: 'quatre-vingt-onze', 100: 'cent', 200: 'deux-cents', 201: 'deux-cent-un', 380: 'trois-cent-quatre-vingts', 999: 'neuf-cent-quatre-vingt-dix-neuf', 1000: 'mille' };
for (const [n, w] of Object.entries(words)) if (toWords(Number(n)) !== w) fail(`toWords(${n}) = ${toWords(Number(n))}, attendu ${w}`, {});

// Fractions lues « un septième », « trois centièmes ».
const fw = { '1/7': 'un septième', '1/9': 'un neuvième', '1/12': 'un douzième', '3/100': 'trois centièmes', '2/3': 'deux tiers', '5/2': 'cinq demis', '1/1000': 'un millième' };
for (const [f, w] of Object.entries(fw)) if (fractionWords(...f.split('/').map(Number)) !== w) fail(`fractionWords(${f}) = ${fractionWords(...f.split('/').map(Number))}, attendu ${w}`, {});

const decimals = (x) => (String(x).split('.')[1] || '').length;
for (const skill of SKILLS) {
  const ce1 = PLANETS.find((p) => p.id === skill.planet).grade === 'ce1';
  for (let L = skill.minLevel; L <= 5; L++) {
    for (let i = 0; i < 400; i++) {
      const q = skill.gen(L);
      const where = `${skill.id} L${L}`;
      // Écriture française : virgule décimale, jamais de point (« 1.5 »).
      const shown = [q.prompt, q.hint, q.explain, ...(q.choices || [])].join(' ').replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ');
      if (/\d\.\d/.test(shown)) fail(`${where}: point décimal au lieu d'une virgule`, q);
      if (q.type === 'choice' && q.choices.length < 2) fail(`${where}: moins de 2 choix`, q);
      if (/\d+ sur \d+/.test(q.say || '')) fail(`${where}: fraction lue « a sur b » au lieu de « deux tiers »`, q);
      if (!q.prompt || !q.hint || !q.explain) fail(`${where}: texte manquant`, q);
      if (/\bde [aeiouéœ]/i.test(q.prompt + q.hint)) fail(`${where}: élision manquante (de → d')`, q);
      if (/undefined|NaN/.test(q.prompt + q.explain + q.hint + (q.visual || '') + (q.say || ''))) fail(`${where}: undefined/NaN`, q);
      // Clarté des énoncés : montants avec centimes, accords, fractions et rangs sans ambiguïté.
      const text = shown.replace(/\s+/g, ' ');
      if (/\d,\d €/.test(text.replace(/ /g, ''))) fail(`${where}: montant en euros avec un seul chiffre après la virgule`, q);
      if (/\b(maisons|places|baguettes|bouteilles) alignés|Combien coûtent 1 |un seul (place|baguette|bouteille)|Chaque nouveau maison/.test(text)) fail(`${where}: faute d'accord`, q);
      const frac = q.prompt.match(/<span class="fr"><span>(\d+)<\/span><span>(\d+)<\/span><\/span> de /);
      if (frac && +frac[1] % +frac[2] === 0) fail(`${where}: fraction égale à un entier (« 6/3 de … »)`, q);
      const cnt = skill.id === 'd_rank' && q.prompt.match(/de <b>(dixièmes|centièmes|millièmes)<\/b> y a-t-il en tout dans <b>([\d ,]+)<\/b>/);
      if (cnt) {
        const k = { dixièmes: 10, centièmes: 100, millièmes: 1000 }[cnt[1]], x = Number(cnt[2].replace(/ /g, '').replace(',', '.'));
        if (Math.abs(x * k - q.answer) > 1e-6) fail(`${where}: « combien de ${cnt[1]} en tout » ambigu (${cnt[2]} → ${q.answer})`, q);
      }
      if (/Une piscine mesure \d/.test(text)) fail(`${where}: situation irréaliste`, q);
      if (q.type === 'numpad') {
        const t = answerTiles(q);
        if (t.length !== 4 || new Set(t).size !== 4 || !t.includes(q.answer) || t.some((v) => v < 0 || decimals(v) > 4)) fail(`${where}: tuiles invalides ${t}`, q);
      }
      switch (q.type) {
        case 'numpad':
          if (!Number.isFinite(q.answer) || q.answer < 0) fail(`${where}: réponse invalide`, q);
          if (!q.decimal && !Number.isInteger(q.answer)) fail(`${where}: réponse décimale sans pavé à virgule`, q);
          if (decimals(q.answer) > 4) fail(`${where}: trop de décimales`, q);
          if (ce1 && q.answer > 1000) fail(`${where}: réponse > 1000`, q);
          if (!ce1 && q.answer > 1e7) fail(`${where}: réponse trop grande`, q);
          break;
        case 'choice':
          if (!q.choices.includes(q.answer)) fail(`${where}: réponse absente des choix`, q);
          if (new Set(q.choices).size !== q.choices.length) fail(`${where}: choix en double`, q);
          break;
        case 'order': {
          const sorted = [...q.items].sort((a, b) => a - b);
          const asc = JSON.stringify(sorted) === JSON.stringify(q.answer);
          const desc = JSON.stringify(sorted.reverse()) === JSON.stringify(q.answer);
          if (!asc && !desc) fail(`${where}: ordre incorrect`, q);
          if (ce1 && q.items.some((n) => n >= NUM_MAX[L] || n < 0)) fail(`${where}: nombre hors programme`, q);
          if (new Set(q.items).size !== q.items.length) fail(`${where}: nombres en double`, q);
          break;
        }
        case 'line':
          if (!(q.answer >= 1 && q.answer <= 9)) fail(`${where}: graduation invalide`, q);
          if (ce1 && q.line.start + q.line.count * q.line.step > NUM_MAX[L]) fail(`${where}: droite hors programme`, q);
          if (q.line.labels.includes(q.answer)) fail(`${where}: la réponse est une graduation déjà écrite`, q);
          break;
        default: fail(`${where}: type inconnu`, q);
      }
    }
  }
}

for (const g of GRADES) {
  for (let L = 1; L <= 5; L++) {
    const levels = Object.fromEntries(planetsFor(g.id).map((p) => [p.id, L]));
    for (const p of planetsFor(g.id)) {
      const m = buildMission(levels, 5, ['n_compare', 'c_add', 'd_compare'], p.id);
      if (m.length !== 5) fail(`mission ${p.id} L${L}: ${m.length} questions`, {});
      if (m.some((q) => SKILL_BY_ID[q.skill].planet !== p.id)) fail(`mission ${p.id}: notion d'une autre planète`, m);
    }
    const mix = buildMission(levels, 5);
    if (mix.length !== 5 || mix.some((q) => !(SKILL_BY_ID[q.skill].planet in levels))) fail(`mission mélange ${g.id} L${L}: notion d'une autre classe`, mix);
  }
}

// Défi virgule (6e) : 12 calculs décimaux au pavé numérique.
for (let L = 1; L <= 5; L++) {
  const f = buildFlash(L, 12, {}, VIRGULE_SKILLS);
  if (f.length !== 12 || f.some((q) => q.type !== 'numpad' || !VIRGULE_SKILLS.includes(q.skill))) fail(`défi virgule L${L}`, f);
}

// Défi éclair : 12 calculs rapides à saisir au pavé numérique.
for (let L = 1; L <= 5; L++) {
  const f = buildFlash(L, 12);
  if (f.length !== 12 || f.some((q) => q.type !== 'numpad' || !q.skill.startsWith('c_'))) fail(`défi éclair L${L}`, f);
}

// Tables choisies par le parent.
const mult = SKILLS.find((s) => s.id === 'c_mult');
for (let i = 0; i < 200; i++) {
  const q = mult.gen(5, { tables: [7] });
  if (!/\b7\b/.test(q.prompt)) fail('tables imposées non respectées', q);
}

// Défi tables : les faits fragiles (boîte 0) reviennent plus souvent que les faits sûrs (boîte 4).
{
  const facts = {};
  for (let k = 1; k <= 10; k++) facts[factKey(2, k)] = { box: 4 };
  let fragile = 0;
  for (let i = 0; i < 2000; i++) {
    const q = tablesQuestion(2, { tables: [2, 3] }, facts);
    if (q.answer !== (q.prompt.startsWith('?') ? q.fact[0] : q.fact[0] * q.fact[1])) fail('défi tables : réponse fausse', q);
    if (!q.fact.includes(2) || q.fact.includes(3)) fragile += q.fact.includes(3) ? 1 : 0;
  }
  if (fragile < 1500) fail(`défi tables : la table de 3 (non sue) devrait dominer (${fragile}/2000)`, {});
}

if (failures) { console.error(`\n${failures} échec(s)`); process.exit(1); }
console.log(`OK — ${SKILLS.length} notions vérifiées sur tous les niveaux`);
