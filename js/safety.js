// Protection de la progression : détecte les situations où le navigateur risque d'effacer
// les données (navigation privée, navigateur intégré à une autre appli, Safari sur iPhone)
// et demande au navigateur de ne pas les effacer.

// Navigateurs intégrés aux applis (Facebook, Messenger, Instagram, Snapchat, TikTok, LinkedIn…).
const IN_APP = /FBAN|FBAV|FB_IAB|FBIOS|Messenger|Instagram|Snapchat|musical_ly|TikTok|Bytedance|LinkedInApp|Line\/|MicroMessenger|Pinterest|Twitter|GSA\//i;

const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isStandalone = () => navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);

function storageWorks() {
  try {
    const k = '__fusee_test__';
    localStorage.setItem(k, '1');
    localStorage.removeItem(k);
    return true;
  } catch {
    return false;
  }
}

// Navigation privée : pas de méthode officielle, on s'appuie sur des indices connus.
async function looksPrivate() {
  try {
    // Safari 17+ et Firefox refusent le système de fichiers privé en navigation privée.
    if (navigator.storage && navigator.storage.getDirectory) {
      const ok = await Promise.race([
        navigator.storage.getDirectory().then(() => true, () => false),
        new Promise((r) => setTimeout(() => r(true), 1500)),
      ]);
      if (!ok) return true;
    }
    // Chrome, Edge, Samsung Internet : en navigation privée, l'espace de stockage est très réduit.
    if (performance.memory && navigator.storage && navigator.storage.estimate) {
      const { quota } = await navigator.storage.estimate();
      if (quota && quota < performance.memory.jsHeapSizeLimit * 2) return true;
    }
  } catch { /* indice indisponible */ }
  return false;
}

// Renvoie la liste des risques détectés : 'unavailable' | 'private' | 'inapp' | 'ios-browser'.
export async function storageRisks() {
  if (!storageWorks()) return ['unavailable'];
  const risks = [];
  if (IN_APP.test(navigator.userAgent)) risks.push('inapp');
  else if (await looksPrivate()) risks.push('private');
  if (isIOS() && !isStandalone() && !risks.length) risks.push('ios-browser');
  return risks;
}

// Demande au navigateur de ne pas effacer les données quand l'appareil manque de place.
// Chrome décide seul (sans question) ; Firefox peut afficher une demande d'autorisation.
export async function protectStorage() {
  try {
    if (!navigator.storage || !navigator.storage.persist) return null;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return null;
  }
}

export async function isProtected() {
  try {
    return navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : null;
  } catch {
    return null;
  }
}

export const RISK_TEXT = {
  unavailable: {
    title: '⚠️ La progression ne peut pas être enregistrée',
    text: 'Ce navigateur bloque l\'enregistrement (navigation privée ou réglage de confidentialité). Ouvre Fusée Maths dans Safari ou Chrome, en mode normal.',
  },
  private: {
    title: '⚠️ Navigation privée ?',
    text: 'Il semble que tu sois en navigation privée : tout sera effacé en fermant l\'onglet. Ouvre Fusée Maths dans un onglet normal.',
  },
  inapp: {
    title: '⚠️ Ouvre Fusée Maths dans ton navigateur',
    text: 'Le lien s\'est ouvert à l\'intérieur d\'une autre appli, qui peut effacer la progression. Touche ⋯ puis « Ouvrir dans le navigateur » (Safari ou Chrome).',
  },
  'ios-browser': {
    title: '📲 Ajoute Fusée Maths à l\'écran d\'accueil',
    text: 'Sur iPhone et iPad, Safari efface les données d\'un site après 7 jours sans visite. Touche le bouton Partager puis « Sur l\'écran d\'accueil », et joue toujours depuis cette icône.',
  },
};
