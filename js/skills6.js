// Générateurs d'exercices de 6e, d'après les « Exemples pour la mise en œuvre du programme
// de mathématiques en 6e » (éduscol, 2025).
//
// Le niveau (1 à 5) suit les 5 périodes de l'année de 6e :
//   1 = sept.–oct.  décimaux (lecture, comparaison, addition), proportionnalité simple, angles, cercle
//   2 = nov.–déc.   × 0,1 et ÷ 10, division euclidienne, fractions égales, fraction d'un nombre, symétrie
//   3 = janv.–fév.  produit de décimaux, division décimale, pourcentages, nombres mixtes, aires
//   4 = mars–avril  addition de fractions, problèmes à deux inconnues, échelles, probabilités
//   5 = mai–juin    consolidation
//
// Même format de question que pour le CE1 (voir skills.js). En plus :
//   decimal: true → réponse décimale au pavé numérique (touche virgule).
import { rand, pick, chance, shuffle, sample, fmt, eur, dec, NAMES, fracHtml, fractionWords, ordinal } from './util.js';
import * as V from './visuals.js';

const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
const lcm = (a, b) => (a * b) / gcd(a, b);
const simp = (n, d) => { const g = gcd(n, d) || 1; return [n / g, d / g]; };
const fs = (n, d) => `${n}/${d}`; // fraction affichée dans les choix (rendue en écriture fractionnaire)
const F = fracHtml;
const big = (html) => `<div class="big-expr">${html}</div>`;
const de = (word) => (/^[aeiouyéèêœh]/i.test(word) ? `d'${word}` : `de ${word}`);
const que = (word) => (/^[aeiouyéèêœh]/i.test(word) ? `qu'${word}` : `que ${word}`);
const plural = (n, word) => `${fmt(n)} ${word}${n > 1 ? 's' : ''}`;
const nth = (n) => `${n}<sup>${n === 1 ? 'er' : 'e'}</sup>`; // 1er, 2e, 3e…
const ordinals = (d) => (d === 3 ? 'tiers' : ordinal(d) + 's'); // « des neuvièmes »

// Valeur d'un choix (« 3/4 », « 0,75 », « 75 % ») pour éviter deux choix égaux.
const valueOf = (c) => {
  const s = String(c).replace(/ /g, '').replace(',', '.');
  const m = s.match(/^(\d+)\/(\d+)$/);
  if (m) return Number(m[1]) / Number(m[2]);
  return s.endsWith('%') ? Number(s.slice(0, -1).trim()) / 100 : Number(s);
};
// QCM : la bonne réponse et 3 erreurs (distinctes, sans doublon de valeur si `byValue`).
function mc(answer, wrongs, byValue = false, count = 4) {
  const out = [answer];
  for (const w of wrongs) {
    if (out.length >= count) break;
    if (w == null || out.includes(w)) continue;
    if (byValue && out.some((o) => Math.abs(valueOf(o) - valueOf(w)) < 1e-9)) continue;
    out.push(w);
  }
  return shuffle(out);
}

// Écrit un décimal donné en millièmes entiers : 1270 → 1,27.
const fromMil = (k) => dec(k / 1000);

// ---------------------------------------------------------------- Décimalia : entiers et décimaux
const RANKS = { '-3': 'millièmes', '-2': 'centièmes', '-1': 'dixièmes', 0: 'unités', 1: 'dizaines', 2: 'centaines', 3: 'unités de mille' };
const RANK_ONE = { '-3': 'millième', '-2': 'centième', '-1': 'dixième' };

const decimaux = [
  {
    id: 'd_rank', label: 'Valeur des chiffres d\'un nombre décimal', minLevel: 1,
    gen(L) {
      const places = L === 1 ? 2 : 3;
      let decPart = rand(1, 10 ** places - 1);
      if (decPart % 10 === 0) decPart += 1;
      if (L >= 2 && chance(0.4)) {
        // « Le chiffre des centièmes » n'est pas « le nombre de centièmes » (exemple : 1,27).
        // Le nombre a autant de décimales que le rang demandé : le compte tombe juste
        // (« combien de dixièmes dans 3,1 » → 31, sans ambiguïté sur les « dixièmes entiers »).
        const p = -rand(1, places);
        let last = rand(1, 10 ** -p - 1);
        if (last % 10 === 0) last += 1;
        const n = dec(rand(1, 99) + last / 10 ** -p);
        const count = Math.round(dec(n * 10 ** -p));
        return {
          prompt: `Combien de <b>${RANKS[p]}</b> y a-t-il en tout dans <b>${fmt(n)}</b> ?`, type: 'numpad', answer: count,
          hint: `Attention : on ne demande pas le chiffre des ${RANKS[p]}, mais combien de ${RANKS[p]} il y a en tout. 1 unité = ${fmt(10 ** -p)} ${RANKS[p]}.`,
          explain: `${fmt(n)} = <b>${fmt(count)}</b> ${RANKS[p]}, car 1 unité = ${fmt(10 ** -p)} ${RANKS[p]}.`,
        };
      }
      const intPart = rand(1, L >= 3 ? 9999 : 999);
      const n = dec(intPart + decPart / 10 ** places);
      const top = String(intPart).length - 1;
      const p = rand(-places, Math.min(top, 3));
      const digit = Math.floor(Math.round(n * 1000) / 10 ** (p + 3)) % 10;
      return {
        prompt: `Dans <b>${fmt(n)}</b>, quel est le chiffre des <b>${RANKS[p]}</b> ?`, type: 'numpad', answer: digit,
        hint: 'Après la virgule : dixièmes, puis centièmes, puis millièmes. Avant la virgule : unités, dizaines, centaines…',
        explain: `Dans ${fmt(n)}, le chiffre des ${RANKS[p]} est <b>${digit}</b>.`,
      };
    },
  },
  {
    id: 'd_big', label: 'Grands nombres (jusqu\'aux milliards)', minLevel: 1,
    gen(L) {
      if (chance(0.5)) {
        const g = rand(1, 99), m = rand(1, 999), k = chance(0.5) ? rand(1, 999) : 0;
        const n = g * 1e9 + m * 1e6 + k * 1e3;
        const words = `${g} milliard${g > 1 ? 's' : ''} ${m} million${m > 1 ? 's' : ''}${k ? ` ${k} mille` : ''}`;
        const wrongs = [g * 1e8 + m * 1e6 + k * 1e3, g * 1e9 + m * 1e5 + k * 1e3, g * 1e9 + m * 1e3 + k, g * 1e6 + m * 1e3 + k];
        return {
          prompt: `Comment s'écrit en chiffres : <b>${words}</b> ?`, type: 'choice',
          choices: mc(fmt(n), wrongs.map(fmt)), answer: fmt(n),
          hint: 'Écris chaque classe avec 3 chiffres : milliards | millions | milliers | unités. Complète avec des 0.',
          explain: `${words} = <b>${fmt(n)}</b>`,
        };
      }
      const n = rand(1, 999) * 1e9 + rand(0, 999999999);
      const ranks = [['unités de milliards', 9], ['dizaines de milliards', 10], ['centaines de millions', 8], ['dizaines de millions', 7], ['unités de millions', 6], ['centaines de mille', 5]];
      const [name, pow] = pick(ranks.filter(([, p]) => n >= 10 ** p));
      const digit = Math.floor(n / 10 ** pow) % 10;
      return {
        prompt: `Dans <b>${fmt(n)}</b>, quel est le chiffre des <b>${name}</b> ?`, type: 'numpad', answer: digit,
        hint: 'Repère les classes de 3 chiffres en partant de la droite : unités, mille, millions, milliards.',
        explain: `${fmt(n)} : le chiffre des ${name} est <b>${digit}</b>.`,
      };
    },
  },
  {
    id: 'd_writings', label: 'Écritures d\'un décimal : virgule, fraction, pourcentage', minLevel: 1,
    gen(L) {
      const r = Math.random();
      if (L >= 3 && r < 0.3) {
        const p = pick([5, 10, 20, 25, 30, 35, 40, 50, 60, 75, 80, 90]);
        const ans = fmt(dec(p / 100));
        return {
          prompt: `<b>${p} %</b> s'écrit aussi :`, type: 'choice',
          choices: mc(ans, [fmt(dec(p / 10)), fmt(dec(p / 1000)), fmt(p)], true), answer: ans,
          hint: `${p} % signifie ${p} pour cent, c'est-à-dire ${p}/100.`,
          explain: `${p} % = ${F(p, 100)} = <b>${ans}</b>`,
        };
      }
      if (r < 0.65) {
        const d = L === 1 ? pick([10, 100]) : pick([10, 100, 1000]);
        const n = rand(1, d === 10 ? 99 : d === 100 ? 999 : 9999), k = { 10: 1, 100: 2, 1000: 3 }[d];
        const ans = dec(n / d);
        return {
          prompt: `Écris ce nombre avec une virgule : ${F(n, d)}`, type: 'numpad', answer: ans, decimal: true,
          hint: `${F(1, d)}, c'est un ${RANK_ONE[-k]}. ${F(n, d)}, c'est ${fmt(n)} ${RANKS[-k]}.`,
          explain: `${F(n, d)} = ${fmt(n)} ${RANKS[-k]} = <b>${fmt(ans)}</b>`,
        };
      }
      const k = rand(1, 999), x = dec(k / 100);
      return {
        prompt: `Complète : <b>${fmt(x)} = …/100</b>`, visual: big(`${fmt(x)} = ${F('?', 100)}`), type: 'numpad', answer: k,
        hint: `Combien de centièmes y a-t-il dans ${fmt(x)} ? (1 unité = 100 centièmes)`,
        explain: `${fmt(x)} = ${k} centièmes = <b>${F(k, 100)}</b>`,
      };
    },
  },
  {
    id: 'd_compare', label: 'Comparer des nombres décimaux', minLevel: 1,
    gen() {
      const i = rand(0, 30), r = Math.random();
      let a, b;
      if (r < 0.2) { const d = rand(1, 9); a = `${i},${d}`; b = `${i},${d}0`; } // 3,1 = 3,10
      else if (r < 0.65) { const d1 = rand(1, 9), d2 = rand(11, 99); [a, b] = shuffle([`${i},${d1}`, `${i},${d2}`]); } // 2,5 et 2,45
      else if (r < 0.85) { const x = rand(1, 98); [a, b] = shuffle([`${i},${String(x).padStart(2, '0')}`, `${i},${String(x + rand(1, 99 - x)).padStart(2, '0')}`]); }
      else { a = `${i + rand(1, 9)},${rand(1, 9)}`; b = `${i},${rand(10, 99)}`; [a, b] = shuffle([a, b]); }
      const va = valueOf(a), vb = valueOf(b);
      const ans = va < vb ? '<' : va > vb ? '>' : '=';
      return {
        prompt: 'Choisis le bon signe.', say: `Compare ${a} et ${b}.`,
        visual: big(`${a} <span class="slot">?</span> ${b}`), type: 'choice', choices: ['<', '=', '>'], answer: ans,
        hint: 'Compare d\'abord les parties entières, puis les dixièmes, puis les centièmes. Tu peux ajouter des 0 : 2,5 = 2,50.',
        explain: `${a} <b>${ans}</b> ${b}${a.length !== b.length ? ` (on compare ${a.padEnd(b.length, '0')} et ${b.padEnd(a.length, '0')})` : ''}`,
      };
    },
  },
  {
    id: 'd_order', label: 'Ranger des nombres décimaux', minLevel: 1,
    gen(L) {
      const i = rand(0, 20);
      const set = new Set();
      const d1 = rand(1, 9);
      // Des pièges classiques : 4,5 ; 4,45 ; 4,405 ; 4,054…
      for (const k of [d1 * 100, d1 * 10 + rand(1, 9), d1 * 100 + rand(1, 9) * 10 + (L >= 2 ? rand(0, 9) : 0), rand(1, 9) * 10, 1000 + rand(1, 999)]) set.add(fromMil(i * 1000 + k));
      const items = sample([...set], L >= 3 ? 5 : 4);
      const desc = L >= 2 && chance(0.4);
      const answer = items.slice().sort((x, y) => (desc ? y - x : x - y));
      return {
        prompt: desc ? 'Range du <b>plus grand</b> au <b>plus petit</b>.' : 'Range du <b>plus petit</b> au <b>plus grand</b>.',
        type: 'order', items: shuffle(items), answer,
        hint: 'Compare les parties entières, puis les dixièmes, puis les centièmes. Un nombre plus long n\'est pas forcément plus grand !',
        explain: answer.map(fmt).join(desc ? ' &gt; ' : ' &lt; '),
      };
    },
  },
  {
    id: 'd_line', label: 'Repérer un décimal sur une demi-droite graduée', minLevel: 1,
    gen(L) {
      const step = L === 1 ? 0.1 : pick([0.1, 0.01, 0.01]);
      const start = step === 0.1 ? rand(0, 20) : dec(rand(0, 50) / 10);
      const idx = rand(1, 9);
      const target = dec(start + idx * step);
      return {
        prompt: `Touche la graduation du nombre <b>${fmt(target)}</b>.`, type: 'line', answer: idx,
        line: { start, step, count: 10, labels: [0, 10] },
        hint: `Entre ${fmt(start)} et ${fmt(dec(start + 10 * step))}, il y a 10 intervalles : chaque trait avance de ${fmt(step)}.`,
        explain: `${fmt(start)} + ${idx} × ${fmt(step)} = <b>${fmt(target)}</b> (le ${nth(idx)} trait)`,
      };
    },
  },
  {
    id: 'd_addsub', label: 'Additionner et soustraire des décimaux', minLevel: 1,
    gen(L) {
      const p1 = L === 1 ? 1 : pick([1, 2]), p2 = L === 1 ? 1 : pick([1, 2]);
      const a = dec(rand(10, L >= 3 ? 9999 : 999) / 10 ** p1), b = dec(rand(10, L >= 3 ? 999 : 300) / 10 ** p2);
      const add = chance(0.55);
      const [x, y] = add ? [a, b] : a >= b ? [a, b] : [b, a];
      const ans = add ? dec(x + y) : dec(x - y);
      return {
        prompt: `${fmt(x)} ${add ? '+' : '−'} ${fmt(y)} = ?`, type: 'numpad', answer: ans, decimal: true,
        hint: 'Unités avec unités, dixièmes avec dixièmes, centièmes avec centièmes. Pense que 2,5 = 2,50.',
        explain: `${fmt(x)} ${add ? '+' : '−'} ${fmt(y)} = <b>${fmt(ans)}</b>`,
      };
    },
  },
  {
    id: 'd_mult01', label: 'Multiplier par 0,1 ; 0,01 ; 0,001 et diviser par 10, 100, 1 000', minLevel: 2,
    gen() {
      const r = Math.random();
      if (r < 0.2) {
        // Résultats à mémoriser (« 10 × 0,01 = 0,1 ; 0,1 × 0,1 = 0,01 »).
        const [a, b] = pick([[10, 0.1], [100, 0.01], [1000, 0.001], [10, 0.01], [100, 0.001], [10, 0.001], [0.1, 0.1], [0.1, 0.01], [0.01, 0.1]]);
        const [x, y] = chance(0.5) ? [a, b] : [b, a];
        const ans = dec(x * y, 4);
        return {
          prompt: `${fmt(x)} × ${fmt(y)} = ?`, type: 'numpad', answer: ans, decimal: true,
          hint: 'Multiplier par 0,1, c\'est prendre le dixième (diviser par 10). Multiplier par 0,01, c\'est prendre le centième.',
          explain: `${fmt(x)} × ${fmt(y)} = <b>${fmt(ans)}</b>`,
        };
      }
      const n = chance(0.5) ? rand(1, 999) : dec(rand(11, 999) / 10);
      const k = pick([1, 2, 3]), f = dec(10 ** -k), d = 10 ** k;
      const ans = dec(n / d, 4);
      const asMult = chance(0.5);
      return {
        prompt: asMult ? `${fmt(n)} × ${fmt(f)} = ?` : `${fmt(n)} ÷ ${fmt(d)} = ?`, type: 'numpad', answer: ans, decimal: true,
        hint: asMult ? `Multiplier par ${fmt(f)}, c'est diviser par ${fmt(d)} : le résultat est ${fmt(d)} fois plus petit.`
          : `Diviser par ${fmt(d)} : chaque chiffre prend une valeur ${fmt(d)} fois plus petite (il recule de ${k} rang${k > 1 ? 's' : ''}).`,
        explain: `${asMult ? `${fmt(n)} × ${fmt(f)} = ${fmt(n)} ÷ ${fmt(d)}` : `${fmt(n)} ÷ ${fmt(d)}`} = <b>${fmt(ans)}</b>`,
      };
    },
  },
  {
    id: 'd_euclid', label: 'Division euclidienne (diviseur inférieur à 100)', minLevel: 2,
    gen(L) {
      const b = L === 2 ? rand(3, 25) : rand(12, 99), q = rand(3, L === 2 ? 30 : 60), r = rand(1, b - 1), a = b * q + r;
      const kind = pick(['bouquets', 'reste', 'bus']);
      if (kind === 'bus') return {
        prompt: `${fmt(a)} passagers doivent prendre des bus de ${b} places. Combien de bus faut-il au minimum ?`, type: 'numpad', answer: q + 1,
        hint: `Cherche combien de fois ${b} est contenu dans ${fmt(a)}. Attention : il ne faut laisser personne !`,
        explain: `${fmt(a)} = ${q} × ${b} + ${r}. ${q} bus pleins ne suffisent pas pour les ${r} derniers passagers : il faut <b>${q + 1}</b> bus.`,
      };
      const ask = kind === 'reste';
      return {
        prompt: `Un fleuriste a ${fmt(a)} roses. Il fait des bouquets de ${b} roses. ${ask ? 'Combien de roses lui reste-t-il après avoir fait le plus de bouquets possible ?' : 'Combien de bouquets complets peut-il faire ?'}`,
        type: 'numpad', answer: ask ? r : q,
        hint: `Combien de fois peut-on mettre ${b} dans ${fmt(a)} ? Essaie ${b} × 10, ${b} × 20…`,
        explain: `${fmt(a)} roses = ${q} × ${b} roses + ${r} roses : ${ask ? `il reste <b>${r}</b> roses` : `<b>${q}</b> bouquets`} (quotient ${q}, reste ${r}).`,
      };
    },
  },
  {
    id: 'd_round', label: 'Arrondir à l\'unité, au dixième, au centième', minLevel: 2,
    gen(L) {
      if (L >= 3 && chance(0.25)) {
        const [name, val, wrongs, why] = pick([
          ['1/3', '0,33', ['0,34', '0,3', '3,33'], '1 ÷ 3 = 0,3333… : la division ne s\'arrête jamais.'],
          ['2/3', '0,67', ['0,66', '0,6', '2,33'], '2 ÷ 3 = 0,6666… : au centième, on arrondit à 0,67.'],
          ['π', '3,14', ['3,15', '3,1', '3,41'], 'π = 3,14159… : ce n\'est pas un nombre décimal.'],
        ]);
        const shown = name.includes('/') ? F(...name.split('/')) : name;
        return {
          prompt: `Quelle est la valeur arrondie au centième de ${shown} ?`, type: 'choice', choices: mc(val, wrongs), answer: val,
          hint: 'Calcule (ou rappelle-toi) les premiers chiffres après la virgule, puis regarde le chiffre des millièmes.',
          explain: `${why} Arrondi au centième : <b>${val}</b>`,
        };
      }
      const mil = rand(1001, 99999);
      if (mil % 10 === 0) return this.gen(L);
      const n = fromMil(mil);
      const [name, unit] = pick([['à l\'unité', 1000], ['au dixième', 100], ['au centième', 10]]);
      const ans = dec((Math.round(mil / unit) * unit) / 1000);
      return {
        prompt: `Arrondis <b>${fmt(n)}</b> ${name}.`, type: 'numpad', answer: ans, decimal: true,
        hint: `Regarde le chiffre juste après celui ${unit === 1000 ? 'des unités' : unit === 100 ? 'des dixièmes' : 'des centièmes'} : s'il vaut 5 ou plus, on arrondit au-dessus.`,
        explain: `${fmt(n)} arrondi ${name} : <b>${fmt(ans)}</b>`,
      };
    },
  },
  {
    id: 'd_frame', label: 'Encadrer, intercaler un décimal', minLevel: 2,
    gen() {
      const i = rand(0, 30), k = rand(1, 8);
      const a = dec(i + k / 10), b = dec(a + 0.1);
      const ans = fmt(dec(a + rand(1, 9) / 100));
      const wrongs = [fmt(dec(a - rand(1, 9) / 100)), fmt(dec(b + rand(1, 9) / 100)), fmt(dec(i + k / 100)), fmt(dec(i + (k + 1) / 100 + 0.5))];
      return {
        prompt: `Quel nombre est compris entre <b>${fmt(a)}</b> et <b>${fmt(b)}</b> ?`, type: 'choice',
        choices: mc(ans, wrongs.filter((w) => !(valueOf(w) > a && valueOf(w) < b)), true), answer: ans,
        hint: `Écris ${fmt(a)} = ${fmt(a)}0 et ${fmt(b)} = ${fmt(b)}0 : quels centièmes sont entre les deux ?`,
        explain: `${fmt(a)} &lt; <b>${ans}</b> &lt; ${fmt(b)}`,
      };
    },
  },
  {
    id: 'd_mult', label: 'Multiplier des nombres décimaux', minLevel: 3,
    gen(L) {
      const r = Math.random();
      if (r < 0.4) {
        const a = rand(2, 9), b = rand(2, 9);
        return {
          prompt: `0,${a} × ${b} = ?`, type: 'numpad', answer: dec(a * b / 10), decimal: true,
          hint: `0,${a} = 0,1 × ${a}. Calcule d'abord ${a} × ${b}, puis prends le dixième.`,
          explain: `0,${a} × ${b} = 0,1 × (${a} × ${b}) = 0,1 × ${a * b} = <b>${fmt(dec(a * b / 10))}</b>`,
        };
      }
      if (r < 0.7) {
        const a = rand(1, 9), b = rand(1, 9);
        return {
          prompt: `0,${a} × 0,${b} = ?`, type: 'numpad', answer: dec(a * b / 100), decimal: true,
          hint: `0,${a} × 0,${b} = (0,1 × 0,1) × (${a} × ${b}). Et 0,1 × 0,1 = 0,01.`,
          explain: `0,${a} × 0,${b} = 0,01 × ${a * b} = <b>${fmt(dec(a * b / 100))}</b>`,
        };
      }
      const a = dec(rand(11, L >= 4 ? 99 : 49) / 10), b = rand(2, 9);
      const ans = dec(a * b);
      return {
        prompt: `${fmt(a)} × ${b} = ?`, type: 'numpad', answer: ans, decimal: true,
        hint: `Calcule ${Math.round(a * 10)} × ${b}, puis divise par 10. Vérifie avec un ordre de grandeur : ${Math.round(a)} × ${b} = ${Math.round(a) * b}.`,
        explain: `${Math.round(a * 10)} × ${b} = ${Math.round(a * 10) * b}, donc ${fmt(a)} × ${b} = <b>${fmt(ans)}</b>`,
      };
    },
  },
  {
    id: 'd_estimate', label: 'Ordre de grandeur d\'un calcul', minLevel: 3,
    gen() {
      const a = dec(rand(15, 95) / 10), b = dec(rand(15, 95) / 10);
      const ra = Math.round(a), rb = Math.round(b), p = ra * rb;
      const ans = fmt(p);
      return {
        prompt: `Sans poser le calcul : le résultat de <b>${fmt(a)} × ${fmt(b)}</b> est proche de…`, type: 'choice',
        choices: mc(ans, [fmt(dec(p / 10)), fmt(p * 10), fmt(p * 100)]), answer: ans,
        hint: 'Remplace chaque nombre par l\'entier le plus proche, puis calcule de tête.',
        explain: `${fmt(a)} ≈ ${ra} et ${fmt(b)} ≈ ${rb}, donc ${fmt(a)} × ${fmt(b)} ≈ ${ra} × ${rb} = <b>${ans}</b> (exactement : ${fmt(dec(a * b))})`,
      };
    },
  },
  {
    id: 'd_div', label: 'Division décimale par un nombre entier', minLevel: 3,
    gen(L) {
      const b = rand(2, 9);
      if (chance(0.4)) {
        const price = pick([2, 3, 4, 5]), len = dec(rand(11, 99) / 10), paid = dec(price * len);
        return {
          prompt: `Léo achète du tissu à ${price} € le mètre. Il paie ${eur(paid)} €. Quelle longueur de tissu a-t-il achetée ?`, type: 'numpad', answer: len, decimal: true, suffix: 'm',
          hint: `On cherche combien de fois ${price} € est contenu dans ${eur(paid)} € : c'est une division.`,
          explain: `${fmt(paid)} ÷ ${price} = <b>${fmt(len)}</b> m (vérification : ${fmt(len)} × ${price} = ${fmt(paid)})`,
        };
      }
      const q = dec(rand(11, L >= 4 ? 9999 : 999) / (chance(0.5) ? 10 : 100)), a = dec(q * b);
      return {
        prompt: `${fmt(a)} ÷ ${b} = ?`, type: 'numpad', answer: q, decimal: true,
        hint: `Pose la division. Quand tu abaisses le chiffre des dixièmes, place la virgule au quotient. Vérifie : le résultat × ${b} doit donner ${fmt(a)}.`,
        explain: `${fmt(a)} ÷ ${b} = <b>${fmt(q)}</b> car ${fmt(q)} × ${b} = ${fmt(a)}`,
      };
    },
  },
];

// ---------------------------------------------------------------- Fractionis : fractions et pourcentages
const fractions = [
  {
    id: 'f_quotient', label: 'Une fraction est un quotient : 3/4 = 3 ÷ 4', minLevel: 1,
    gen(L) {
      const d = pick(L === 1 ? [2, 4, 5, 10] : [2, 4, 5, 8, 10, 20, 25, 50]);
      const n = chance(0.25) ? d * rand(1, 9) : rand(1, 3 * d);
      const ans = dec(n / d);
      return {
        prompt: `Écris ce nombre sans fraction : ${F(n, d)}`, visual: big(`${F(n, d)} = ?`), type: 'numpad', answer: ans, decimal: true,
        hint: `${F(n, d)} est le résultat de la division de ${n} par ${d}.`,
        explain: `${F(n, d)} = ${n} ÷ ${d} = <b>${fmt(ans)}</b>`,
      };
    },
  },
  {
    id: 'f_equal', label: 'Fractions égales', minLevel: 1,
    gen(L) {
      const d = rand(2, 9), n = rand(1, 2 * d), k = rand(2, L >= 3 ? 9 : 5);
      if (n === d) return this.gen(L);
      if (L >= 3 && chance(0.35)) {
        const ans = fs(n * k, d * k);
        return {
          prompt: `Quelle fraction est égale à ${F(n, d)} ?`, type: 'choice',
          choices: mc(ans, [fs(n + k, d + k), fs(d * k, n * k), fs(n * k, d * k + 1), fs(n * k + k, d * k)], true), answer: ans,
          hint: 'Une fraction ne change pas quand on multiplie le numérateur et le dénominateur par le même nombre. Ajouter le même nombre, ça ne marche pas !',
          explain: `${F(n, d)} = ${F(`${n} × ${k}`, `${d} × ${k}`)} = <b>${F(n * k, d * k)}</b>`,
        };
      }
      const askTop = chance(0.5);
      return {
        prompt: 'Complète l\'égalité.', say: askTop ? `${fractionWords(n, d)}, c'est combien de ${ordinals(d * k)} ?` : `Complète l'égalité : ${fractionWords(n, d)} est égal à une fraction de numérateur ${n * k}. Quel est son dénominateur ?`,
        visual: big(`${F(n, d)} = ${askTop ? F('?', d * k) : F(n * k, '?')}`), type: 'numpad', answer: askTop ? n * k : d * k,
        hint: askTop ? `Par combien a-t-on multiplié ${d} pour obtenir ${d * k} ? Fais pareil en haut.` : `Par combien a-t-on multiplié ${n} pour obtenir ${n * k} ? Fais pareil en bas.`,
        explain: `${F(n, d)} = ${F(`${n} × ${k}`, `${d} × ${k}`)} = <b>${F(n * k, d * k)}</b>`,
      };
    },
  },
  {
    id: 'f_line', label: 'Placer une fraction sur une demi-droite graduée', minLevel: 1,
    gen() {
      const d = pick([2, 3, 4, 5, 6, 8, 10]);
      const count = { 2: 6, 3: 9, 4: 8, 5: 10 }[d] || d;
      const labels = Array.from({ length: Math.floor(count / d) + 1 }, (_, i) => i * d);
      let n;
      do n = rand(1, Math.min(count - 1, 9)); while (labels.includes(n));
      return {
        prompt: `Touche le point qui correspond à ${F(n, d)}.`, type: 'line', answer: n,
        line: { start: 0, step: 1 / d, count, labels },
        hint: `L'unité (de 0 à 1) est partagée en ${d} parts égales : chaque trait avance de ${F(1, d)}.`,
        explain: `${F(n, d)}, c'est ${n} fois ${F(1, d)} : le ${nth(n)} trait après 0.`,
      };
    },
  },
  {
    id: 'f_of', label: 'Fraction d\'un nombre (2/5 de 60)', minLevel: 2,
    gen(L) {
      const d = pick([2, 3, 4, 5, 6, 8, 10]), q = rand(2, L >= 3 ? 30 : 12), x = d * q;
      let n; // fraction irréductible, jamais égale à un entier (pas de « 6/3 de 21 »)
      do { n = rand(1, L >= 4 ? 2 * d : d - 1); } while (gcd(n, d) !== 1 || n % d === 0);
      const [what, unit] = pick([['élèves', ''], ['€', ' €'], ['km', ' km'], ['minutes', ' min'], ['bonbons', '']]);
      const ans = n * q;
      return {
        prompt: `Combien font ${F(n, d)} de ${fmt(x)}${unit || ' ' + what} ?`, type: 'numpad', answer: ans, suffix: unit.trim() || undefined,
        hint: `D'abord ${F(1, d)} de ${fmt(x)} : ${fmt(x)} ÷ ${d}. Puis ${n} fois plus.`,
        explain: `${F(1, d)} de ${fmt(x)} = ${fmt(x)} ÷ ${d} = ${q}, donc ${F(n, d)} de ${fmt(x)} = ${n} × ${q} = <b>${fmt(ans)}</b>`,
      };
    },
  },
  {
    id: 'f_missing', label: 'Égalités à trou : 7 × … = 3', minLevel: 2,
    gen() {
      const b = pick([3, 6, 7, 9, 11]), a = rand(1, 3 * b);
      if (a % b === 0 || chance(0.25)) {
        const k = rand(2, 9);
        return {
          prompt: `Complète : <b>${b} × … = ${b * k}</b>`, type: 'numpad', answer: k,
          hint: `Dans quelle table de ${b} trouve-t-on ${b * k} ?`, explain: `${b} × <b>${k}</b> = ${b * k}`,
        };
      }
      const ans = fs(a, b);
      return {
        prompt: `Quel nombre complète l'égalité <b>${b} × … = ${a}</b> ?`, type: 'choice',
        choices: mc(ans, [fs(b, a), fs(a, b + 1), fmt(a - b > 0 ? a - b : a + b), fs(a + 1, b)], true), answer: ans,
        hint: `Le quotient de ${a} par ${b} est le nombre qui, multiplié par ${b}, donne ${a}.`,
        explain: `${b} × ${F(a, b)} = ${a} : le nombre cherché est <b>${F(a, b)}</b>. Ici, aucun nombre décimal ne convient : seule l'écriture fractionnaire marche.`,
      };
    },
  },
  {
    id: 'f_compare', label: 'Comparer des fractions', minLevel: 2,
    gen(L) {
      const r = Math.random();
      let a, b, why;
      if (r < 0.4 || L === 2) {
        const d = rand(3, 12), x = rand(1, 2 * d), y = rand(1, 2 * d);
        [a, b] = [[x, d], [y, d]]; why = 'Même dénominateur : la plus grande est celle qui a le plus grand numérateur.';
      } else if (r < 0.7) {
        const n = rand(1, 9), x = rand(2, 12), y = rand(2, 12);
        [a, b] = [[n, x], [n, y]]; why = 'Même numérateur : plus les parts sont nombreuses (grand dénominateur), plus elles sont petites.';
      } else {
        const d1 = rand(3, 9), d2 = rand(3, 9);
        [a, b] = shuffle([[d1 - 1, d1], [d2 + 1, d2]]); why = 'Compare chaque fraction à 1 : l\'une est plus petite que 1, l\'autre plus grande.';
      }
      const va = a[0] / a[1], vb = b[0] / b[1];
      const ans = Math.abs(va - vb) < 1e-9 ? '=' : va < vb ? '<' : '>';
      return {
        prompt: 'Choisis le bon signe.', say: `Compare ${fractionWords(...a)} et ${fractionWords(...b)}.`,
        visual: big(`${F(...a)} <span class="slot">?</span> ${F(...b)}`), type: 'choice', choices: ['<', '=', '>'], answer: ans,
        hint: why, explain: `${F(...a)} <b>${ans}</b> ${F(...b)}. ${why}`,
      };
    },
  },
  {
    id: 'f_mixed', label: 'Nombres mixtes et encadrement par deux entiers', minLevel: 3,
    gen() {
      const d = rand(2, 9), q = rand(1, 6), r = rand(1, d - 1), n = q * d + r;
      if (chance(0.5)) return {
        prompt: 'Complète pour écrire ce nombre sous forme mixte.', say: `${fractionWords(n, d)}, c'est ${q} plus combien de ${ordinals(d)} ?`,
        visual: big(`${F(n, d)} = ${q} + ${F('?', d)}`), type: 'numpad', answer: r,
        hint: `Combien de fois ${d} dans ${n} ? ${F(d, d)} = 1.`,
        explain: `${n} = ${q} × ${d} + ${r}, donc ${F(n, d)} = ${q} + ${F(r, d)}`,
      };
      const ans = `${q} et ${q + 1}`;
      return {
        prompt: `Entre quels nombres entiers consécutifs se trouve ${F(n, d)} ?`, type: 'choice',
        choices: mc(ans, [`${q - 1} et ${q}`, `${q + 1} et ${q + 2}`, `${n} et ${n + 1}`]), answer: ans,
        hint: `Écris ${F(n, d)} sous forme mixte : combien de fois ${d} dans ${n} ?`,
        explain: `${F(n, d)} = ${q} + ${F(r, d)}, donc <b>${q} &lt; ${F(n, d)} &lt; ${q + 1}</b>`,
      };
    },
  },
  {
    id: 'f_percent', label: 'Pourcentages', minLevel: 3,
    gen() {
      const r = Math.random();
      if (r < 0.35) {
        const p = pick([10, 20, 25, 50, 75, 5, 30, 40]), x = (100 / gcd(p, 100)) * rand(1, 12);
        return {
          prompt: `Combien font <b>${p} %</b> de ${fmt(x)} € ?`, type: 'numpad', answer: (p * x) / 100, suffix: '€',
          hint: `${p} % = ${F(p, 100)}. Calcule ${F(p, 100)} de ${fmt(x)}.`,
          explain: `${F(p, 100)} × ${fmt(x)} = <b>${fmt((p * x) / 100)}</b> €`,
        };
      }
      if (r < 0.65) {
        const N = pick([10, 20, 25, 50, 200, 400]), unit = N / gcd(N, 100), k = unit * rand(1, Math.floor((N - 1) / unit));
        const ans = (k * 100) / N;
        return {
          prompt: `Dans ${N <= 30 ? 'une classe' : N <= 50 ? 'un club de sport' : 'un collège'} de ${N} élèves, ${k} sont demi-pensionnaires. Quel pourcentage des élèves cela représente-t-il ?`, type: 'numpad', answer: ans, suffix: '%',
          hint: `Cherche combien cela ferait pour 100 élèves : ${F(k, N)} = ${F('?', 100)}.`,
          explain: `${F(k, N)} = ${F(ans, 100)} = <b>${ans} %</b>`,
        };
      }
      if (r < 0.85) {
        const p = rand(11, 89), m = pick([200, 300, 50]);
        return {
          prompt: `Un aliment contient ${p} % de glucides. Combien de grammes de glucides y a-t-il dans ${m} g de cet aliment ?`, type: 'numpad', answer: dec((p * m) / 100), decimal: true, suffix: 'g',
          hint: `${p} % : pour 100 g d'aliment, il y a ${p} g de glucides.`,
          explain: `Pour 100 g : ${p} g. Pour ${m} g : ${p} × ${fmt(m / 100)} = <b>${fmt(dec((p * m) / 100))}</b> g`,
        };
      }
      const [p, n, d] = pick([[50, 1, 2], [25, 1, 4], [75, 3, 4], [10, 1, 10], [20, 1, 5], [40, 2, 5], [30, 3, 10]]);
      return {
        prompt: `${p} % est égal à quelle fraction ?`, type: 'choice', choices: mc(fs(n, d), [fs(1, p), fs(p, 10), fs(n + 1, d), fs(d, n)], true), answer: fs(n, d),
        hint: `${p} % = ${F(p, 100)}. Simplifie cette fraction.`, explain: `${p} % = ${F(p, 100)} = <b>${F(n, d)}</b>`,
      };
    },
  },
  {
    id: 'f_add', label: 'Additionner et soustraire des fractions', minLevel: 3,
    gen(L) {
      let a, b, c, d;
      if (L === 3 || chance(0.35)) { d = b = rand(3, 12); a = rand(1, 2 * d); c = rand(1, 2 * d); }
      else if (L === 4 || chance(0.5)) { b = rand(2, 5); d = b * pick([2, 3]); a = rand(1, 2 * b); c = rand(1, 2 * d); }
      else { [b, d] = sample([2, 3, 4, 5, 6], 2); a = rand(1, 2 * b); c = rand(1, d); }
      const m = lcm(b, d), x = a * (m / b), y = c * (m / d);
      const add = chance(0.6) || x <= y;
      const [rn, rd] = simp(add ? x + y : x - y, m);
      const ans = fs(rn, rd);
      const wrongs = [fs(add ? a + c : Math.abs(a - c), add ? b + d : Math.max(1, Math.abs(b - d))), fs(add ? a + c : Math.abs(a - c), Math.max(b, d)), fs(rn + 1, rd), fs(rn, rd + 1)];
      return {
        prompt: 'Calcule.', say: `${fractionWords(a, b)} ${add ? 'plus' : 'moins'} ${fractionWords(c, d)}`,
        visual: big(`${F(a, b)} ${add ? '+' : '−'} ${F(c, d)} = ?`), type: 'choice', choices: mc(ans, wrongs, true), answer: ans,
        hint: b === d ? 'Même dénominateur : on ajoute (ou on soustrait) les numérateurs, le dénominateur ne change pas.'
          : `Écris d'abord les deux fractions avec le même dénominateur (${m}).`,
        explain: `${F(a, b)} ${add ? '+' : '−'} ${F(c, d)} = ${b === d ? '' : `${F(x, m)} ${add ? '+' : '−'} ${F(y, m)} = `}${rn === (add ? x + y : x - y) ? `<b>${F(rn, rd)}</b>` : `${F(add ? x + y : x - y, m)} = <b>${F(rn, rd)}</b>`}`,
      };
    },
  },
  {
    id: 'f_problem', label: 'Problèmes avec des fractions', minLevel: 4,
    gen() {
      if (chance(0.5)) {
        const [p, q] = sample([2, 3, 4, 6, 8, 12], 2).sort((x, y) => x - y);
        if (p === 2 && q === 2) return this.gen();
        const m = lcm(p, q), left = m - m / p - m / q;
        if (left <= 0) return this.gen();
        const [rn, rd] = simp(left, m);
        const [n1, n2] = sample(NAMES, 2);
        return {
          prompt: `${n1} prend ${F(1, p)} du gâteau et ${n2} prend ${F(1, q)} du gâteau. Quelle fraction du gâteau reste-t-il pour les autres invités ?`, type: 'choice',
          choices: mc(fs(rn, rd), [fs(2, p + q), fs(...simp(m / p + m / q, m)), fs(q - 2, q), fs(1, m)], true), answer: fs(rn, rd),
          hint: `Le gâteau entier vaut ${F(m, m)}. Écris ${F(1, p)} et ${F(1, q)} en ${m}<sup>es</sup>.`,
          explain: `${F(1, p)} + ${F(1, q)} = ${F(m / p, m)} + ${F(m / q, m)} = ${F(m / p + m / q, m)}. Il reste ${F(m, m)} − ${F(m / p + m / q, m)} = <b>${F(rn, rd)}</b>`,
        };
      }
      const d = pick([3, 4, 5, 6, 8]), n = rand(1, d - 1), total = d * rand(3, 8);
      return {
        prompt: `Dans un club de ${total} enfants, ${F(n, d)} font du judo. Les autres font de la danse. Combien d'enfants font de la danse ?`, type: 'numpad', answer: total - (total / d) * n,
        hint: `Calcule d'abord ${F(n, d)} de ${total}, puis enlève-le du total.`,
        explain: `${F(n, d)} de ${total} = ${(total / d) * n} enfants font du judo. ${total} − ${(total / d) * n} = <b>${total - (total / d) * n}</b>`,
      };
    },
  },
];

// ---------------------------------------------------------------- Algébra : problèmes et proportionnalité
// Objets du quotidien et fourchette de prix réaliste (en €) ; f : nom féminin.
const ITEMS6 = [
  { one: 'cahier', many: 'cahiers', lo: 1.5, hi: 4 }, { one: 'stylo', many: 'stylos', lo: 0.5, hi: 3 },
  { one: 'ticket de bus', many: 'tickets de bus', lo: 1.5, hi: 2.5 }, { one: 'croissant', many: 'croissants', lo: 0.9, hi: 1.6 },
  { one: 'place de cinéma', many: 'places de cinéma', lo: 6, hi: 12, f: true }, { one: 'baguette', many: 'baguettes', lo: 0.9, hi: 1.5, f: true },
  { one: 'livre de poche', many: 'livres de poche', lo: 5, hi: 9 }, { one: 'bouteille d\'eau', many: 'bouteilles d\'eau', lo: 0.5, hi: 1.5, f: true },
];

const algebre = [
  {
    id: 'a_bar', label: 'Problèmes avec un schéma en barres', minLevel: 1,
    gen(L) {
      if (L >= 3 && chance(0.5)) {
        // Primes d'or, d'argent et de bronze (exemple du document).
        const s = rand(6, 20) * 10, up = rand(3, 9) * 10, down = rand(1, Math.floor(s / 10) - 1) * 10, total = 3 * s + up - down;
        const ask = pick(['or', 'argent', 'bronze']);
        const val = { or: s + up, argent: s, bronze: s - down }[ask];
        return {
          prompt: `Une prime de ${total} € est partagée entre les trois premiers d'une course. La prime d'or vaut ${up} € de plus que la prime d'argent, et la prime de bronze ${down} € de moins que la prime d'argent. Combien vaut la prime ${ask === 'argent' ? 'd\'argent' : ask === 'or' ? 'd\'or' : 'de bronze'} ?`,
          type: 'numpad', answer: val, suffix: '€',
          hint: `Dessine trois barres : argent, argent + ${up}, argent − ${down}. Trois barres « argent » valent ${total} − ${up} + ${down}.`,
          explain: `3 × argent = ${total} − ${up} + ${down} = ${3 * s}, donc argent = ${s} €, or = ${s + up} €, bronze = ${s - down} €. Réponse : <b>${val}</b> €`,
        };
      }
      const small = rand(5, L === 1 ? 40 : 150), diff = rand(2, L === 1 ? 20 : 80), total = 2 * small + diff;
      const [a, b] = sample(NAMES, 2);
      return {
        prompt: `${a} et ${b} ont ${total} billes en tout. ${a} a ${diff} billes de plus ${que(b)}. Combien de billes a ${b} ?`, type: 'numpad', answer: small,
        hint: `Dessine deux barres : celle ${de(a)} dépasse celle ${de(b)} de ${diff}. Enlève ${diff} au total : il reste deux barres égales.`,
        explain: `${total} − ${diff} = ${2 * small}, puis ${2 * small} ÷ 2 = <b>${small}</b> billes pour ${b} (et ${small + diff} pour ${a}).`,
      };
    },
  },
  {
    id: 'a_prop_check', label: 'Reconnaître une situation de proportionnalité', minLevel: 1,
    gen() {
      const [text, yes, why] = pick([
        ['Des pommes sont vendues 2,50 € le kilo. Le prix payé est-il proportionnel à la masse de pommes ?', true, 'Le « prix au kilo » est toujours le même : 2 fois plus de pommes, 2 fois plus cher.'],
        ['L\'âge d\'un enfant et sa taille sont-ils proportionnels ?', false, 'À 2 fois plus d\'âge ne correspond pas 2 fois plus de taille.'],
        ['Une imprimante imprime 20 pages par minute. Le nombre de pages imprimées est-il proportionnel à la durée ?', true, 'C\'est toujours 20 pages par minute.'],
        ['Un paquet de gâteaux coûte 1,20 €, mais le lot de 4 paquets est en promotion. Le prix est-il proportionnel au nombre de paquets ?', false, 'Avec la promotion, 4 paquets ne coûtent pas 4 × 1,20 €.'],
        ['Une voiture roule à vitesse constante. La distance parcourue est-elle proportionnelle à la durée du trajet ?', true, 'À vitesse constante, 2 fois plus de temps donne 2 fois plus de distance.'],
        ['Au péage, 150 voitures passent entre 7 h et 7 h 15. Le nombre de voitures qui passent est-il proportionnel à la durée, quelle que soit l\'heure ?', false, 'La circulation n\'est pas la même à toute heure de la journée : on ne peut pas en déduire le nombre de voitures entre 12 h et 12 h 30.'],
        ['Le périmètre d\'un carré est-il proportionnel à la longueur de son côté ?', true, 'Périmètre = 4 × côté : on multiplie toujours par 4.'],
        ['La température extérieure est-elle proportionnelle à l\'heure de la journée ?', false, 'La température monte puis redescend : ce n\'est pas proportionnel.'],
        ['Un robinet débite 12 litres par minute. Le volume d\'eau est-il proportionnel à la durée ?', true, 'C\'est toujours 12 litres par minute.'],
      ]);
      return {
        prompt: text, type: 'choice', choices: ['Oui', 'Non'], answer: yes ? 'Oui' : 'Non',
        hint: 'Demande-toi : si on double une quantité, l\'autre double-t-elle aussi, toujours ?',
        explain: `<b>${yes ? 'Oui' : 'Non'}</b> : ${why}`,
      };
    },
  },
  {
    id: 'a_prop', label: 'Proportionnalité : calculer une quantité', minLevel: 1,
    gen(L) {
      if (L >= 3 && chance(0.5)) {
        const m1 = pick([2, 2.5, 4, 5]), u = dec(rand(11, 49) / 10), price1 = dec(u * m1), m2 = dec(rand(3, 15) / 2), ans = dec(u * m2);
        return {
          prompt: `Des pommes de terre sont vendues au poids. ${fmt(m1)} kg coûtent ${eur(price1)} €. Combien coûtent ${fmt(m2)} kg ?`, type: 'numpad', answer: ans, decimal: true, suffix: '€',
          hint: `Cherche d'abord le prix d'un kilo : ${eur(price1)} ÷ ${fmt(m1)}.`,
          explain: `1 kg coûte ${eur(price1)} ÷ ${fmt(m1)} = ${eur(u)} €. ${fmt(m2)} kg coûtent ${fmt(m2)} × ${eur(u)} = <b>${eur(ans)}</b> €`,
        };
      }
      // Au niveau 1, prix unitaire entier ; ensuite, prix en dixièmes d'euro dans la fourchette de l'objet.
      const it = pick(L === 1 ? ITEMS6.filter((x) => Math.floor(x.hi) >= Math.ceil(x.lo)) : ITEMS6);
      const { one, many, f } = it;
      const q1 = pick([2, 4, 5, 10]);
      const u = L === 1 ? rand(Math.ceil(it.lo), Math.floor(it.hi)) : dec(rand(Math.round(it.lo * 10), Math.round(it.hi * 10)) / 10), p1 = dec(q1 * u);
      const q2 = pick([q1 * 2, q1 * 3, q1 + q1 / 2, q1 / 2, q1 * 10].filter((v) => Number.isInteger(v) && v !== q1));
      const ans = dec(q2 * u);
      return {
        prompt: `${q1} ${many} coûtent ${eur(p1)} €. ${q2 > 1 ? `Combien coûtent ${q2} ${many}` : `Combien coûte ${f ? 'une' : 'un'} ${one}`} ?`, type: 'numpad', answer: ans, decimal: !Number.isInteger(ans), suffix: '€',
        hint: q2 % q1 === 0 ? `${q2}, c'est ${q2 / q1} fois ${q1}.` : `Passe par le prix ${q2 === q1 / 2 ? 'de la moitié' : (f ? 'd\'une seule ' : 'd\'un seul ') + one}, ou décompose ${q2} = ${q1} + ${q2 - q1}.`,
        explain: `${f ? 'Une' : 'Un'} ${one} coûte ${eur(p1)} ÷ ${q1} = ${eur(u)} €, donc ${q2} ${q2 > 1 ? 'coûtent' : 'coûte'} ${q2} × ${eur(u)} = <b>${eur(ans)}</b> €`,
      };
    },
  },
  {
    id: 'a_table', label: 'Compléter un tableau de proportionnalité', minLevel: 2,
    gen(L) {
      const k = pick(L === 2 ? [2, 3, 4, 5, 1.5] : [1.5, 2.5, 3, 4, 0.5, 1.2]);
      const xs = sample([1, 2, 3, 4, 5, 6, 8, 10, 12, 20], 4).sort((a, b) => a - b);
      const ys = xs.map((x) => dec(x * k));
      const hide = rand(1, 3), topRow = L >= 3 && chance(0.4);
      const cell = (row, i) => (i === hide && row === (topRow ? 0 : 1) ? '<b class="slot">?</b>' : fmt((row ? ys : xs)[i]));
      const [h1, h2] = pick([['Masse (kg)', 'Prix (€)'], ['Nombre de tours', 'Distance (km)'], ['Durée (min)', 'Pages imprimées']]);
      const ans = topRow ? xs[hide] : ys[hide];
      return {
        prompt: 'Ce tableau est un tableau de proportionnalité. Quel nombre remplace le « ? » ?',
        visual: V.table([], [[h1, ...xs.map((_, i) => cell(0, i))], [h2, ...ys.map((_, i) => cell(1, i))]]),
        type: 'numpad', answer: ans, decimal: !Number.isInteger(ans),
        hint: topRow ? `On passe de la 2e ligne à la 1re en divisant par ${fmt(k)}.` : `Cherche par quel nombre on multiplie la 1re ligne pour obtenir la 2e (${fmt(xs[0])} → ${fmt(ys[0])}).`,
        explain: topRow ? `${fmt(ys[hide])} ÷ ${fmt(k)} = <b>${fmt(ans)}</b>` : `${fmt(xs[hide])} × ${fmt(k)} = <b>${fmt(ans)}</b>`,
      };
    },
  },
  {
    id: 'a_pattern', label: 'Motifs évolutifs (allumettes)', minLevel: 2,
    gen(L) {
      const [what, first, step, fem] = pick([['maisons', 6, 5, true], ['carrés', 4, 3], ['triangles', 3, 2], ['hexagones', 6, 5]]);
      const n = L === 2 ? rand(4, 6) : rand(10, 30);
      const ans = first + (n - 1) * step;
      return {
        prompt: `On fabrique des ${what} ${fem ? 'alignées' : 'alignés'} avec des allumettes : ${first} allumettes pour 1, ${first + step} pour 2, ${first + 2 * step} pour 3… Combien faut-il d'allumettes pour <b>${n} ${what}</b> ?`,
        visual: V.table([`Nombre ${de(what)}`, '1', '2', '3', '…', String(n)], [['Allumettes', String(first), String(first + step), String(first + 2 * step), '…', '<b class="slot">?</b>']]),
        type: 'numpad', answer: ans,
        hint: `${fem ? 'Chaque nouvelle' : 'Chaque nouveau'} ${what.slice(0, -1)} ajoute ${step} allumettes. ${fem ? 'La première' : 'Le premier'} en demande ${first}.`,
        explain: `${first} + ${n - 1} × ${step} = <b>${ans}</b> allumettes`,
      };
    },
  },
  {
    id: 'a_scale', label: 'Échelles : plan et réalité', minLevel: 3,
    gen(L) {
      const k = pick([5, 10, 20, 50, 100]), cm = dec(rand(5, 95) / 10);
      if (L >= 4 && chance(0.4)) {
        const real = dec(k * cm);
        return {
          prompt: `Sur un plan, 1 cm représente ${k} m dans la réalité. ${pick(['Un parc', 'Un lac', 'Un stade', 'Un champ'])} mesure ${fmt(real)} m de long. Quelle est sa longueur sur le plan ?`, type: 'numpad', answer: cm, decimal: true, suffix: 'cm',
          hint: `Combien de fois ${k} m dans ${fmt(real)} m ?`, explain: `${fmt(real)} ÷ ${k} = <b>${fmt(cm)}</b> cm`,
        };
      }
      return {
        prompt: `Sur un plan, 1 cm représente ${k} m dans la réalité. Deux arbres sont à ${fmt(cm)} cm l'un de l'autre sur le plan. Quelle est la distance réelle ?`, type: 'numpad', answer: dec(k * cm), decimal: true, suffix: 'm',
        hint: `Chaque centimètre du plan vaut ${k} m : multiplie par ${k}.`, explain: `${fmt(cm)} × ${k} = <b>${fmt(dec(k * cm))}</b> m`,
      };
    },
  },
  {
    id: 'a_unknown', label: 'Retrouver des nombres inconnus', minLevel: 4,
    gen() {
      const p = dec(rand(10, 60) / 2), a = dec(rand(4, 40) / 2);
      const ask = pick(['pastèque', 'ananas']);
      const ans = ask === 'pastèque' ? p : a;
      return {
        prompt: `2 pastèques et 1 ananas coûtent ${eur(dec(2 * p + a))} €. 1 pastèque et 1 ananas coûtent ${eur(dec(p + a))} €. Quel est le prix ${ask === 'ananas' ? 'd\'un ananas' : 'd\'une pastèque'} ?`,
        type: 'numpad', answer: ans, decimal: !Number.isInteger(ans), suffix: '€',
        hint: 'Compare les deux achats : qu\'est-ce que le premier a en plus du second ?',
        explain: `Le 1er achat a une pastèque de plus : 1 pastèque = ${eur(dec(2 * p + a))} − ${eur(dec(p + a))} = ${eur(p)} €. 1 ananas = ${eur(dec(p + a))} − ${eur(p)} = ${eur(a)} €. Réponse : <b>${eur(ans)}</b> €`,
      };
    },
  },
];

// ---------------------------------------------------------------- Géométra : géométrie
const geometrie = [
  {
    id: 'e_angle_kind', label: 'Angles : aigu, droit, obtus, plat', minLevel: 1,
    gen() {
      const kind = pick(['aigu', 'aigu', 'droit', 'obtus', 'obtus', 'plat']);
      const deg = { aigu: rand(15, 80), droit: 90, obtus: rand(100, 165), plat: 180 }[kind];
      return {
        prompt: 'Quelle est la nature de cet angle ?', visual: V.angle(deg, kind === 'plat' ? 0 : rand(0, 50)), type: 'choice',
        choices: ['aigu', 'droit', 'obtus', 'plat'], answer: kind,
        hint: 'Compare avec l\'angle droit de ton équerre : plus petit = aigu, plus grand = obtus. Un angle plat fait une ligne droite.',
        explain: `Cet angle mesure environ ${deg}° : c'est un angle <b>${kind}</b>.`,
      };
    },
  },
  {
    id: 'e_circle', label: 'Cercle : rayon, diamètre, corde', minLevel: 1,
    gen(L) {
      if (chance(0.5)) {
        const kind = pick(['rayon', 'diamètre', 'corde']);
        return {
          prompt: 'Comment s\'appelle le segment rouge ?', visual: V.circleParts(kind), type: 'choice', choices: ['rayon', 'diamètre', 'corde'], answer: kind,
          hint: 'Un rayon va du centre O au cercle. Un diamètre relie deux points du cercle en passant par O. Une corde relie deux points du cercle.',
          explain: `C'est ${kind === 'corde' ? 'une' : 'un'} <b>${kind}</b>.`,
        };
      }
      const r = L === 1 ? rand(2, 20) : dec(rand(15, 99) / 10);
      const toD = chance(0.5);
      return {
        prompt: toD ? `Un cercle a un rayon de ${fmt(r)} cm. Quelle est la longueur de son diamètre ?` : `Un cercle a un diamètre de ${fmt(dec(2 * r))} cm. Quelle est la longueur de son rayon ?`,
        type: 'numpad', answer: toD ? dec(2 * r) : r, decimal: true, suffix: 'cm',
        hint: 'Le diamètre est le double du rayon.', explain: `${toD ? `2 × ${fmt(r)}` : `${fmt(dec(2 * r))} ÷ 2`} = <b>${fmt(toD ? dec(2 * r) : r)}</b> cm`,
      };
    },
  },
  {
    id: 'e_cubes', label: 'Vision dans l\'espace : compter les cubes', minLevel: 1,
    gen(L) {
      const rows = rand(2, 3), cols = rand(2, L >= 3 ? 4 : 3), maxH = L >= 3 ? 4 : 3;
      // Hauteurs décroissantes vers l'avant : aucun cube n'est caché.
      const h = Array.from({ length: rows }, () => Array(cols).fill(0));
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        const lim = Math.min(y ? h[y - 1][x] : maxH, x ? h[y][x - 1] : maxH);
        h[y][x] = rand(y === 0 && x === 0 ? 1 : 0, lim);
      }
      const total = h.flat().reduce((a, b) => a + b, 0);
      if (total < 3) return this.gen(L);
      return {
        prompt: 'Combien de cubes y a-t-il dans cet assemblage ? (Aucun cube ne flotte en l\'air.)', visual: V.cubes(h), type: 'numpad', answer: total,
        hint: 'Compte colonne par colonne : pour chaque pile, regarde combien de cubes elle a.',
        explain: `Piles : ${h.flat().filter((v) => v).join(' + ')} = <b>${total}</b> cubes`,
      };
    },
  },
  {
    id: 'e_measure', label: 'Lire la mesure d\'un angle au rapporteur', minLevel: 2,
    gen() {
      let deg;
      do deg = rand(2, 34) * 5; while (deg === 90);
      const ans = `${deg}°`;
      return {
        prompt: 'Quelle est la mesure de cet angle ?', visual: V.angle(deg, 0, true), type: 'choice',
        choices: mc(ans, [`${180 - deg}°`, `${deg + 10}°`, `${deg - 10}°`, `${deg + 20}°`].filter((c) => parseInt(c, 10) > 0 && parseInt(c, 10) < 180)), answer: ans,
        hint: `Pars du 0 qui est sur le côté de l'angle, et suis cette graduation. L'angle est-il ${deg < 90 ? 'aigu' : 'obtus'} ?`,
        explain: `L'angle mesure <b>${deg}°</b>. Attention à ne pas lire l'autre graduation (${180 - deg}°) : un angle ${deg < 90 ? 'aigu mesure moins' : 'obtus mesure plus'} de 90°.`,
      };
    },
  },
  {
    id: 'e_triangle', label: 'Somme des angles d\'un triangle', minLevel: 2,
    gen(L) {
      const r = L === 2 ? 0 : Math.random();
      if (r > 0.65) {
        const top = rand(2, 14) * 10, base = (180 - top) / 2;
        const askTop = chance(0.4);
        return {
          prompt: askTop ? `ABC est un triangle isocèle en A. Ses angles à la base mesurent ${base}°. Combien mesure l'angle en A ?`
            : `ABC est un triangle isocèle en A. L'angle en A mesure ${top}°. Combien mesure chacun des deux autres angles ?`,
          visual: V.triangle(askTop ? [`${base}°`, `${base}°`, '?'] : ['?', '?', `${top}°`], true), type: 'numpad', answer: askTop ? top : base, suffix: '°',
          hint: 'Les angles d\'un triangle font 180° en tout. Dans un triangle isocèle, les deux angles à la base sont égaux.',
          explain: askTop ? `180 − ${base} − ${base} = <b>${top}</b>°` : `(180 − ${top}) ÷ 2 = <b>${base}</b>°`,
        };
      }
      if (r > 0.5) return {
        prompt: 'Combien mesure chaque angle d\'un triangle équilatéral ?', visual: V.triangle(['?', '?', '?'], true), type: 'numpad', answer: 60, suffix: '°',
        hint: 'Ses trois angles sont égaux et font 180° en tout.', explain: '180 ÷ 3 = <b>60</b>°',
      };
      const a = chance(0.3) ? 90 : rand(20, 100), b = rand(15, 160 - a), c = 180 - a - b;
      return {
        prompt: `Un triangle a deux angles de ${a}° et ${b}°. Combien mesure le troisième ?`, visual: V.triangle([`${a}°`, `${b}°`, '?']), type: 'numpad', answer: c, suffix: '°',
        hint: 'La somme des trois angles d\'un triangle vaut toujours 180° (un angle plat).', explain: `180 − ${a} − ${b} = <b>${c}</b>°`,
      };
    },
  },
  {
    id: 'e_symmetry', label: 'Symétrie axiale sur quadrillage', minLevel: 2,
    gen() {
      const W = 8, H = 6, vertical = chance(0.6);
      const ax = vertical ? rand(3, 5) : rand(2, 4);
      let P, S;
      if (vertical) { const px = rand(Math.max(1, ax - 3), ax - 1); P = [px, rand(1, H - 1)]; S = [2 * ax - px, P[1]]; }
      else { const py = rand(Math.max(1, ax - 2), ax - 1); P = [rand(1, W - 1), py]; S = [P[0], 2 * ax - py]; }
      const inside = ([x, y]) => x >= 0 && x <= W && y >= 0 && y <= H;
      const key = (p) => p.join(',');
      const cands = vertical
        ? [[S[0] + 1, S[1]], [S[0] - 1, S[1]], [S[0], S[1] + 1], [S[0], S[1] - 1], [P[0] + (S[0] - P[0]) + 2, P[1]]]
        : [[S[0], S[1] + 1], [S[0], S[1] - 1], [S[0] + 1, S[1]], [S[0] - 1, S[1]]];
      const wrong = shuffle(cands.filter((p) => inside(p) && key(p) !== key(S) && key(p) !== key(P)));
      const uniq = [...new Map(wrong.map((p) => [key(p), p])).values()].slice(0, 3);
      const letters = shuffle(['A', 'B', 'C', 'D']).slice(0, uniq.length + 1);
      const marks = {}; letters.forEach((l, i) => { marks[l] = i === 0 ? S : uniq[i - 1]; });
      return {
        prompt: 'Quel point est le symétrique du point P par rapport à la droite rouge ?', visual: V.symGrid(W, H, vertical ? { v: ax } : { h: ax }, P, marks),
        type: 'choice', choices: letters.slice().sort(), answer: letters[0],
        hint: 'Le symétrique est de l\'autre côté de l\'axe, à la même distance, sur la perpendiculaire à l\'axe. Compte les carreaux !',
        explain: `P est à ${plural(Math.abs(vertical ? ax - P[0] : ax - P[1]), 'carreau').replace('carreaus', 'carreaux')} de l'axe : son symétrique est le point <b>${letters[0]}</b>, à la même distance de l'autre côté.`,
      };
    },
  },
  {
    id: 'e_angle_props', label: 'Bissectrice, angles opposés, supplémentaires', minLevel: 3,
    gen() {
      const x = rand(4, 34) * 5, whole = rand(2, 17) * 10, parts = pick([2, 3, 4, 6]);
      const [text, value, why] = pick([
        [`La bissectrice d'un angle de ${whole}° le partage en deux angles égaux. Combien mesure chacun d'eux ?`, whole / 2, 'La bissectrice partage l\'angle en deux angles adjacents égaux : on divise par 2.'],
        [`Deux droites sécantes forment un angle de ${x}°. Combien mesure l'angle qui lui est opposé par le sommet ?`, x, 'Deux angles opposés par le sommet ont la même mesure.'],
        [`Deux angles sont supplémentaires. L'un mesure ${x}°. Combien mesure l'autre ?`, 180 - x, 'Deux angles supplémentaires font 180° à eux deux.'],
        [`On partage un angle plat en ${parts} angles égaux. Combien mesure chacun ?`, 180 / parts, 'Un angle plat mesure 180°.'],
      ]);
      return { prompt: text, type: 'numpad', answer: value, suffix: '°', hint: why, explain: `${why} Réponse : <b>${value}</b>°` };
    },
  },
  {
    id: 'e_disk', label: 'Cercle et disque : distance au centre', minLevel: 3,
    gen() {
      const r = rand(2, 6), d = pick([dec(r - rand(1, 9) / 10), r, dec(r + rand(1, 9) / 10)]);
      const ans = d === r ? 'sur le cercle' : d < r ? 'dans le disque, pas sur le cercle' : 'en dehors du disque';
      return {
        prompt: `Le cercle a pour centre O et pour rayon ${r} cm. Le point M est tel que OM = ${fmt(d)} cm. Où se trouve M ?`, type: 'choice',
        choices: ['sur le cercle', 'dans le disque, pas sur le cercle', 'en dehors du disque'], answer: ans,
        hint: `Le cercle est formé de tous les points situés à ${r} cm du centre O. Le disque contient les points à ${r} cm ou moins du centre.`,
        explain: `OM = ${fmt(d)} cm ${d === r ? '=' : d < r ? '&lt;' : '&gt;'} ${r} cm : M est <b>${ans}</b>.`,
      };
    },
  },
  {
    id: 'e_sym_props', label: 'Symétrie : longueurs et angles conservés', minLevel: 4,
    gen() {
      if (chance(0.35)) {
        const [what, ans] = pick([['d\'une droite', 'une droite'], ['d\'un segment', 'un segment de même longueur'], ['d\'un cercle', 'un cercle de même rayon'], ['d\'un point de l\'axe', 'lui-même']]);
        return {
          prompt: `Par une symétrie axiale, le symétrique ${what} est toujours…`, type: 'choice',
          choices: mc(ans, ['une droite', 'un segment de même longueur', 'un cercle de même rayon', 'lui-même', 'un segment deux fois plus long']), answer: ans,
          hint: 'Plie la feuille le long de l\'axe : les figures se superposent exactement.', explain: `Le symétrique ${what} est <b>${ans}</b>.`,
        };
      }
      const len = dec(rand(15, 99) / 10), deg = rand(3, 34) * 5;
      const angle = chance(0.5);
      return {
        prompt: angle ? `L'angle ABC mesure ${deg}°. Combien mesure son symétrique A'B'C' par rapport à une droite ?` : `Le segment [AB] mesure ${fmt(len)} cm. Combien mesure son symétrique [A'B'] par rapport à une droite ?`,
        type: 'numpad', answer: angle ? deg : len, decimal: !angle, suffix: angle ? '°' : 'cm',
        hint: 'La symétrie axiale conserve les longueurs et les mesures des angles.', explain: `La symétrie conserve ${angle ? 'les angles' : 'les longueurs'} : <b>${angle ? deg + '°' : fmt(len) + ' cm'}</b>.`,
      };
    },
  },
];

// ---------------------------------------------------------------- Mesuria : longueurs, aires, volumes, durées
const fmtTime = (t) => { const h = Math.floor(t / 60) % 24, m = t % 60; return `${h} h${m ? ' ' + String(m).padStart(2, '0') : ''}`; };

const mesures = [
  {
    id: 'm_length', label: 'Longueurs : conversions', minLevel: 1,
    gen(L) {
      const [from, to, f] = pick([['km', 'm', 1000], ['m', 'cm', 100], ['cm', 'mm', 10], ['m', 'km', 0.001], ['cm', 'm', 0.01], ['mm', 'cm', 0.1]]);
      const v = f >= 1 ? dec(rand(11, L === 1 ? 99 : 999) / 10) : rand(5, 9999);
      const ans = dec(v * f, 4);
      return {
        prompt: `${fmt(v)} ${from} = … ${to}`, type: 'numpad', answer: ans, decimal: true, suffix: to,
        hint: { 1000: '1 km = 1 000 m.', 100: '1 m = 100 cm.', 10: '1 cm = 10 mm.', 0.001: '1 000 m = 1 km : on divise par 1 000.', 0.01: '100 cm = 1 m : on divise par 100.', 0.1: '10 mm = 1 cm : on divise par 10.' }[f],
        explain: `${fmt(v)} ${from} = <b>${fmt(ans)}</b> ${to}`,
      };
    },
  },
  {
    id: 'm_rect', label: 'Périmètre et aire du carré et du rectangle', minLevel: 1,
    gen(L) {
      const sq = chance(0.35), area = chance(0.5);
      const a = L >= 3 ? dec(rand(15, 99) / 10) : rand(3, 15), b = sq ? a : L >= 3 ? rand(1, 9) : rand(2, a - 1);
      const ans = area ? dec(a * b) : dec(2 * (a + b));
      const fig = sq ? `un carré de ${fmt(a)} cm de côté` : `un rectangle de ${fmt(a)} cm de longueur et ${fmt(b)} cm de largeur`;
      return {
        prompt: `${area ? 'Quelle est l\'aire' : 'Quel est le périmètre'} d'${fig} ?`,
        type: 'numpad', answer: ans, decimal: !Number.isInteger(ans), suffix: area ? 'cm²' : 'cm',
        hint: area ? (sq ? 'Aire du carré = côté × côté.' : 'Aire du rectangle = longueur × largeur.') : (sq ? 'Périmètre du carré = 4 × côté.' : 'Périmètre du rectangle = 2 × (longueur + largeur).'),
        explain: area ? `${fmt(a)} × ${fmt(b)} = <b>${fmt(ans)}</b> cm²` : (sq ? `4 × ${fmt(a)} = <b>${fmt(ans)}</b> cm` : `2 × (${fmt(a)} + ${fmt(b)}) = <b>${fmt(ans)}</b> cm`),
      };
    },
  },
  {
    id: 'm_volume', label: 'Volume en centimètres cubes', minLevel: 1,
    gen() {
      const l = rand(2, 4), w = rand(2, 3), h = rand(1, 3);
      const heights = Array.from({ length: w }, () => Array(l).fill(h));
      return {
        prompt: 'Ce pavé est fait de cubes de 1 cm d\'arête. Quel est son volume ?', visual: V.cubes(heights), type: 'numpad', answer: l * w * h, suffix: 'cm³',
        hint: '1 cube de 1 cm d\'arête = 1 cm³. Compte les cubes d\'une couche, puis multiplie par le nombre de couches.',
        explain: `Une couche : ${l} × ${w} = ${l * w} cubes. ${h} couche${h > 1 ? 's' : ''} : ${l * w} × ${h} = <b>${l * w * h}</b> cm³`,
      };
    },
  },
  {
    id: 'm_time', label: 'Calculer un horaire ou une durée', minLevel: 1,
    gen() {
      const start = rand(8, 20) * 60 + rand(0, 11) * 5, d = rand(8, 30) * 5, end = start + d;
      if (chance(0.5)) {
        const ans = fmtTime(end);
        const wrong = [fmtTime(start + Math.floor(d / 100) * 60 + (d % 100)), fmtTime(end + 10), fmtTime(end - 60), fmtTime(start + Math.floor(d / 60) * 60)];
        return {
          prompt: `Une séance de cinéma commence à ${fmtTime(start)} et dure ${d} minutes. À quelle heure se termine-t-elle ?`, type: 'choice',
          choices: mc(ans, wrong), answer: ans,
          hint: `${d} min = ${Math.floor(d / 60)} h ${d % 60} min (1 h = 60 min, pas 100 !).`,
          explain: `${d} min = ${Math.floor(d / 60)} h ${String(d % 60).padStart(2, '0')} min. ${fmtTime(start)} + ${Math.floor(d / 60)} h ${String(d % 60).padStart(2, '0')} = <b>${ans}</b>`,
        };
      }
      return {
        prompt: `Un train part à ${fmtTime(start)} et arrive à ${fmtTime(end)}. Combien de minutes dure le trajet ?`, type: 'numpad', answer: d, suffix: 'min',
        hint: 'Avance jusqu\'à l\'heure pile suivante, puis compte les heures entières, puis les minutes restantes.',
        explain: `De ${fmtTime(start)} à ${fmtTime(end)} : <b>${d}</b> minutes (${Math.floor(d / 60)} h ${d % 60} min)`,
      };
    },
  },
  {
    id: 'm_time_conv', label: 'Convertir des durées (0,75 h = 45 min)', minLevel: 2,
    gen(L) {
      const r = Math.random();
      if (r < 0.35) {
        const h = pick([0.5, 0.25, 0.75, 0.1, 1.5, 2.5, 0.2]);
        return {
          prompt: `${fmt(h)} h = … min`, type: 'numpad', answer: Math.round(h * 60), suffix: 'min',
          hint: '1 h = 60 min. 0,5 h, c\'est une demi-heure ; 0,1 h, c\'est un dixième d\'heure.', explain: `${fmt(h)} × 60 = <b>${Math.round(h * 60)}</b> min`,
        };
      }
      if (r < 0.7 || L < 4) {
        const t = rand(70, 400), ans = `${Math.floor(t / 60)} h ${t % 60} min`;
        return {
          prompt: `${t} minutes, c'est…`, type: 'choice',
          choices: mc(ans, [`${Math.floor(t / 100)} h ${t % 100} min`, `${Math.floor(t / 60) + 1} h ${t % 60} min`, `${Math.floor(t / 60)} h ${(t % 60) + 10} min`, `${fmt(dec(t / 60, 1))} h`]), answer: ans,
          hint: 'Combien de fois 60 dans ce nombre de minutes ? C\'est une division euclidienne.', explain: `${t} = ${Math.floor(t / 60)} × 60 + ${t % 60}, donc <b>${ans}</b>`,
        };
      }
      if (chance(0.5)) {
        const H = rand(170, 900), w = Math.floor(H / 168), dd = Math.floor((H % 168) / 24), hh = H % 24;
        const ans = `${w} sem. ${dd} j ${hh} h`;
        return {
          prompt: `Combien font ${H} heures en semaines, jours et heures ?`, type: 'choice',
          choices: mc(ans, [`${w} sem. ${dd + 1} j ${hh} h`, `${Math.floor(H / 100)} sem. ${dd} j ${hh} h`, `${w} sem. ${dd} j ${hh + 4} h`]), answer: ans,
          hint: '1 jour = 24 h et 1 semaine = 7 jours = 168 h.', explain: `${H} = ${w} × 168 + ${dd} × 24 + ${hh} : <b>${ans}</b>`,
        };
      }
      const months = rand(50, 90), years = rand(4, 7), longer = months > years * 12 ? `${months} mois` : months < years * 12 ? `${years} ans` : 'c\'est pareil';
      return {
        prompt: `Qu'est-ce qui est le plus long : ${months} mois ou ${years} ans ?`, type: 'choice', choices: [`${months} mois`, `${years} ans`, 'c\'est pareil'], answer: longer,
        hint: '1 an = 12 mois.', explain: `${years} ans = ${years * 12} mois. Réponse : <b>${longer}</b>`,
      };
    },
  },
  {
    id: 'm_disk', label: 'Périmètre d\'un disque (π ≈ 3,14)', minLevel: 2,
    gen(L) {
      const useR = L >= 4 && chance(0.5), v = rand(1, 20);
      const ans = dec(3.14 * (useR ? 2 * v : v), 2);
      return {
        prompt: `Quel est le périmètre d'un cercle de ${useR ? 'rayon' : 'diamètre'} ${v} cm ? (Prends π ≈ 3,14.)`, type: 'numpad', answer: ans, decimal: true, suffix: 'cm',
        hint: 'Périmètre = π × diamètre (ou 2 × π × rayon).',
        explain: `${useR ? `2 × 3,14 × ${v}` : `3,14 × ${v}`} = <b>${fmt(ans)}</b> cm`,
      };
    },
  },
  {
    id: 'm_area_conv', label: 'Aires : m², dm², cm²', minLevel: 3,
    gen() {
      const [from, to, f] = pick([['m²', 'dm²', 100], ['dm²', 'cm²', 100], ['dm²', 'm²', 0.01], ['cm²', 'dm²', 0.01]]);
      const v = f > 1 ? dec(rand(11, 999) / 10) : rand(10, 9999);
      const ans = dec(v * f, 4);
      return {
        prompt: `${fmt(v)} ${from} = … ${to}`, type: 'numpad', answer: ans, decimal: true, suffix: to,
        hint: f > 1 ? `1 ${from} = 100 ${to} : un carré de 1 ${from.slice(0, -1)} de côté contient 10 × 10 carrés de 1 ${to.slice(0, -1)}.` : `1 ${from} est le centième de 1 ${to} : on divise par 100.`,
        explain: `${fmt(v)} ${from} = <b>${fmt(ans)}</b> ${to}`,
      };
    },
  },
];

// ---------------------------------------------------------------- Robotix : données, probabilités, algorithmique
const ARROWS = { up: ['↑', 0, -1], down: ['↓', 0, 1], left: ['←', -1, 0], right: ['→', 1, 0] };

const donnees = [
  {
    id: 'r_scale', label: 'Probabilité : de impossible à certain', minLevel: 1,
    gen() {
      const [ev, ans] = pick([
        ['Obtenir 7 en lançant un dé à six faces (1 à 6)', 'Impossible (0)'],
        ['Obtenir un nombre entre 1 et 6 en lançant un dé à six faces', 'Certain (1)'],
        ['Obtenir pile en lançant une pièce', 'Une chance sur deux'],
        ['Obtenir un nombre pair avec un dé à six faces', 'Une chance sur deux'],
        ['Ne pas gagner le gros lot au loto', 'Très probable'],
        ['Obtenir 10 fois de suite 1 avec un dé', 'Très peu probable'],
        ['Tirer une bille rouge dans un sac qui ne contient que des billes rouges', 'Certain (1)'],
        ['Tirer une bille verte dans un sac de billes rouges et bleues', 'Impossible (0)'],
        ['Tirer la seule bille bleue d\'un sac de 100 billes', 'Très peu probable'],
        ['Tirer une bille rouge dans un sac de 99 billes rouges et 1 bille bleue', 'Très probable'],
      ]);
      return {
        prompt: `Place cet évènement sur l'échelle des probabilités : <b>${ev}</b>.`, type: 'choice',
        choices: ['Impossible (0)', 'Très peu probable', 'Une chance sur deux', 'Très probable', 'Certain (1)'], answer: ans,
        hint: 'Une probabilité va de 0 (impossible) à 1 (certain). « Une chance sur deux », c\'est 1/2.', explain: `<b>${ans}</b>`,
      };
    },
  },
  {
    id: 'r_table', label: 'Lire un tableau et choisir selon un critère', minLevel: 1,
    gen() {
      const names = sample(NAMES, 4);
      const rows = names.map((n) => ({ n, dep: rand(6, 18) * 60 + rand(0, 3) * 15, dur: rand(5, 9) * 60 + rand(0, 3) * 15, price: rand(18, 45), seats: rand(1, 4) }));
      if (new Set(rows.map((r) => r.price)).size < 4 || new Set(rows.map((r) => r.dur)).size < 4) return this.gen();
      const visual = V.table(['Conducteur', 'Départ', 'Durée', 'Prix', 'Places'], rows.map((r) => [r.n, fmtTime(r.dep), `${Math.floor(r.dur / 60)} h ${String(r.dur % 60).padStart(2, '0')}`, `${r.price} €`, r.seats]));
      const q = pick(['cheap', 'fast', 'count', 'seats']);
      if (q === 'count') {
        const lim = rand(25, 40), n = rows.filter((r) => r.price < lim).length;
        return {
          prompt: `Covoiturage de Paris aux Sables-d'Olonne. Combien de trajets coûtent moins de ${lim} € ?`, visual, type: 'numpad', answer: n,
          hint: 'Lis la colonne « Prix » ligne par ligne.', explain: `Trajets à moins de ${lim} € : ${rows.filter((r) => r.price < lim).map((r) => r.n).join(', ') || 'aucun'} → <b>${n}</b>`,
        };
      }
      if (q === 'seats') {
        const need = rand(2, 3), ok = rows.filter((r) => r.seats >= need).sort((a, b) => a.price - b.price)[0];
        if (!ok) return this.gen();
        return {
          prompt: `Vous êtes ${need} à voyager ensemble. Quel conducteur choisir pour payer le moins cher ?`, visual, type: 'choice', choices: names, answer: ok.n,
          hint: `Garde d'abord les trajets avec au moins ${need} places, puis compare leurs prix.`, explain: `Avec au moins ${need} places, le moins cher est <b>${ok.n}</b> (${ok.price} €).`,
        };
      }
      const best = rows.slice().sort((a, b) => (q === 'cheap' ? a.price - b.price : a.dur - b.dur))[0];
      return {
        prompt: `Covoiturage de Paris aux Sables-d'Olonne. Quel trajet est ${q === 'cheap' ? 'le moins cher' : 'le plus rapide'} ?`, visual, type: 'choice', choices: names, answer: best.n,
        hint: `Compare la colonne « ${q === 'cheap' ? 'Prix' : 'Durée'} ».`, explain: `C'est le trajet ${de(best.n).replace(best.n, `<b>${best.n}</b>`)}.`,
      };
    },
  },
  {
    id: 'r_program', label: 'Programme de calcul', minLevel: 1,
    gen(L) {
      const ops = [];
      const steps = L >= 3 ? 3 : 2;
      for (let i = 0; i < steps; i++) ops.push(pick([['ajouter', rand(1, 9)], ['multiplier par', rand(2, 5)], ['soustraire', rand(1, 5)]]));
      const x = rand(2, 12);
      let v = x;
      const trace = ops.map(([o, k]) => { v = o === 'ajouter' ? v + k : o === 'soustraire' ? v - k : v * k; return v; });
      if (trace.some((t) => t < 0)) return this.gen(L);
      const y = trace[trace.length - 1];
      const card = `<ol class="prog">${['Choisir un nombre', ...ops.map(([o, k]) => `${o[0].toUpperCase() + o.slice(1)} ${k}`)].map((s) => `<li>${s}</li>`).join('')}</ol>`;
      if (L >= 4 && chance(0.4)) return {
        prompt: `Avec ce programme, on obtient <b>${y}</b>. Quel nombre avait-on choisi ?`, visual: card, type: 'numpad', answer: x,
        hint: 'Remonte le programme à l\'envers : fais les opérations inverses, en partant de la fin.',
        explain: `On vérifie : en partant de ${x}, on obtient bien ${y}. Réponse : <b>${x}</b>`,
      };
      return {
        prompt: `On choisit le nombre <b>${x}</b>. Quel nombre obtient-on à la fin du programme ?`, visual: card, type: 'numpad', answer: y,
        hint: 'Fais les instructions une par une, dans l\'ordre, en notant chaque résultat.', explain: `${x} → ${trace.join(' → ')} : on obtient <b>${y}</b>`,
      };
    },
  },
  {
    id: 'r_robot', label: 'Suivre une séquence d\'instructions', minLevel: 1,
    gen(L) {
      const N = 5, start = [rand(0, N - 1), rand(0, N - 1)];
      const n = L === 1 ? rand(3, 4) : rand(4, 6);
      const moves = [];
      let pos = start.slice();
      for (let i = 0; i < n; i++) {
        const ok = Object.keys(ARROWS).filter((k) => { const [, dx, dy] = ARROWS[k]; const x = pos[0] + dx, y = pos[1] + dy; return x >= 0 && x < N && y >= 0 && y < N; });
        const k = pick(ok); moves.push(k); pos = [pos[0] + ARROWS[k][1], pos[1] + ARROWS[k][2]];
      }
      const end = pos;
      const sim = (list, swapLR = false, swapUD = false) => list.reduce((p, k) => {
        let [, dx, dy] = ARROWS[k]; if (swapLR) dx = -dx; if (swapUD) dy = -dy; return [p[0] + dx, p[1] + dy];
      }, start);
      const key = (p) => p.join(',');
      const inside = ([x, y]) => x >= 0 && x < N && y >= 0 && y < N;
      const wrong = [sim(moves, true), sim(moves, false, true), sim(moves.slice(0, -1)), sim(moves, true, true), [end[0] + 1, end[1]], [end[0], end[1] - 1]]
        .filter((p) => inside(p) && key(p) !== key(end) && key(p) !== key(start));
      const uniq = [...new Map(wrong.map((p) => [key(p), p])).values()].slice(0, 3);
      if (uniq.length < 2 || key(end) === key(start)) return this.gen(L);
      const letters = shuffle(['A', 'B', 'C', 'D']).slice(0, uniq.length + 1);
      const marks = {}; letters.forEach((l, i) => { marks[l] = i === 0 ? end : uniq[i - 1]; });
      return {
        prompt: `Le rover 🚀 suit ces instructions (une flèche = une case) : <b class="arrows">${moves.map((k) => ARROWS[k][0]).join(' ')}</b>. Sur quelle case arrive-t-il ?`,
        visual: V.grid(N, start, marks), type: 'choice', choices: letters.slice().sort(), answer: letters[0],
        hint: 'Suis les flèches une par une avec ton doigt, à partir du rover.', explain: `Le rover arrive sur la case <b>${letters[0]}</b>.`,
      };
    },
  },
  {
    id: 'r_proba', label: 'Calculer une probabilité', minLevel: 2,
    gen(L) {
      if (chance(0.3)) {
        const [ev, k] = pick([['un nombre pair', 3], ['un multiple de 3', 2], ['un 5', 1], ['un nombre plus grand que 4', 2], ['un nombre plus petit que 5', 4]]);
        const ans = fs(k, 6);
        return {
          prompt: `On lance un dé équilibré à six faces. Quelle est la probabilité d'obtenir ${ev} ?`, type: 'choice',
          choices: mc(ans, [fs(6 - k, 6), fs(k, 10), k > 1 ? fs(1, k) : fs(1, 5), k > 1 ? fs(6, k) : fs(6, 7)], true), answer: ans,
          hint: 'Compte les faces qui conviennent, sur les 6 faces possibles.', explain: `${k} face${k > 1 ? 's' : ''} sur 6 : probabilité <b>${F(k, 6)}</b>`,
        };
      }
      const red = rand(1, 7), blue = rand(1, 7), green = L >= 4 ? rand(0, 4) : 0, total = red + blue + green;
      const balls = shuffle([...Array(red).fill('#ff4d4d'), ...Array(blue).fill('#4d8dff'), ...Array(green).fill('#3ddc84')]);
      const ans = fs(blue, total);
      return {
        prompt: `On tire une bille au hasard, sans regarder. Quelle est la probabilité de tirer une bille <b>bleue</b> ?`, visual: V.urn(balls), type: 'choice',
        choices: mc(ans, [fs(blue, red), fs(red, total), fs(1, total), fs(1, blue), fs(blue + 1, total)], true), answer: ans,
        hint: 'Probabilité = nombre de billes bleues ÷ nombre total de billes.',
        explain: `${blue} bille${blue > 1 ? 's' : ''} bleue${blue > 1 ? 's' : ''} sur ${total} billes : <b>${F(blue, total)}</b>`,
      };
    },
  },
  {
    id: 'r_sequence', label: 'Suites et répétition d\'instructions', minLevel: 2,
    gen(L) {
      if (chance(0.4)) {
        const n = rand(6, 15);
        return {
          prompt: `Dans la suite 1 ; 2 ; 4 ; 8 ; 16… on passe d'un terme au suivant en multipliant par 2. Combien de fois faut-il répéter « multiplier par 2 » pour passer du 1<sup>er</sup> terme au ${n}<sup>e</sup> ?`,
          type: 'numpad', answer: n - 1,
          hint: 'Pour passer du 1er au 2e terme, on le fait 1 fois ; du 1er au 3e, 2 fois…', explain: `Du 1<sup>er</sup> au ${n}<sup>e</sup> terme : <b>${n - 1}</b> fois.`,
        };
      }
      const mult = chance(0.5), start = mult ? rand(1, 3) : rand(1, 20), k = mult ? pick([2, 3]) : rand(3, 12), n = mult ? rand(5, 7) : rand(6, L >= 4 ? 20 : 10);
      const term = (i) => (mult ? start * k ** (i - 1) : start + (i - 1) * k);
      return {
        prompt: `Voici le début d'une suite : <b>${[1, 2, 3, 4].map(term).join(' ; ')} ; …</b> Quel est le ${n}<sup>e</sup> terme ?`, type: 'numpad', answer: term(n),
        hint: mult ? `On multiplie par ${k} à chaque fois.` : `On ajoute ${k} à chaque fois.`,
        explain: mult ? `${start}${Array(n - 1).fill(` × ${k}`).join('')} = <b>${term(n)}</b>` : `${start} + ${n - 1} × ${k} = <b>${term(n)}</b>`,
      };
    },
  },
  {
    id: 'r_draw', label: 'Quel programme dessine cette figure ?', minLevel: 2,
    gen() {
      const side = rand(3, 9);
      const [shape, ans, wrongs] = pick([
        ['un carré', `Répéter 4 fois : avancer de ${side}, tourner de 90°`, [`Répéter 3 fois : avancer de ${side}, tourner de 90°`, `Répéter 4 fois : avancer de ${side}, tourner de 60°`, `Répéter 4 fois : avancer de ${side}`]],
        ['un triangle équilatéral', `Répéter 3 fois : avancer de ${side}, tourner de 120°`, [`Répéter 3 fois : avancer de ${side}, tourner de 60°`, `Répéter 4 fois : avancer de ${side}, tourner de 90°`, `Répéter 3 fois : avancer de ${side}, tourner de 90°`]],
      ]);
      return {
        prompt: `Quel programme permet au robot de dessiner <b>${shape}</b> ?`, type: 'choice', choices: mc(ans, wrongs), answer: ans,
        hint: 'Combien de côtés a la figure ? De combien le robot doit-il tourner à chaque coin pour revenir à son point de départ après un tour complet (360°) ?',
        explain: `<b>${ans}</b>`,
      };
    },
  },
  {
    id: 'r_compose', label: 'Composer un sac de billes pour une probabilité donnée', minLevel: 3,
    gen() {
      const [n, d, label] = pick([[1, 4, '1/4'], [1, 2, '1/2'], [3, 4, '3/4'], [1, 5, '1/5'], [2, 5, '2/5'], [1, 4, '25 %'], [1, 10, '0,1']]);
      const total = d * rand(2, 5);
      const shown = label.includes('/') ? F(...label.split('/')) : label;
      return {
        prompt: `Un sac contient ${total} billes, rouges ou bleues. Combien faut-il de billes bleues pour que la probabilité de tirer une bille bleue soit égale à ${shown} ?`,
        type: 'numpad', answer: (total / d) * n,
        hint: `Calcule ${F(n, d)} de ${total}.`, explain: `${F(n, d)} de ${total} = <b>${(total / d) * n}</b> billes bleues`,
      };
    },
  },
];

export const SKILLS_6E = { decimaux, fractions, algebre, geometrie, mesures, donnees };

// Défi virgule (6e) : calculs rapides sur les décimaux, comme le Défi éclair du CE1.
export const VIRGULE_SKILLS = ['d_addsub', 'd_mult01', 'd_mult', 'f_quotient', 'f_of', 'm_length'];

// Memory des écritures : une même valeur sous deux écritures (fraction, décimal, pourcentage).
export const MEMORY6_PAIRS = [
  [fs(1, 2), '0,5'], [fs(1, 4), '25 %'], [fs(3, 4), '0,75'], [fs(1, 10), '10 %'], [fs(1, 5), '0,2'], [fs(3, 10), '30 %'],
  [fs(7, 4), '1,75'], [fs(6, 5), '1,2'], [fs(2, 5), '40 %'], [fs(1, 100), '0,01'], [fs(5, 2), '2,5'], [fs(9, 10), '90 %'],
  [fs(1, 20), '5 %'], [fs(3, 2), '1,5'], [fs(7, 10), '0,7'], [fs(1, 1000), '0,001'],
];
