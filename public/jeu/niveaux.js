// Données des niveaux + générateur de cartes (module pur, testé avec node --test).
export const NIVEAUX = [
  { id: 'bts', titre: 'BTS Informatique Développement', monde: 'Le campus', teinte: 265,
    gemmes: ['HTML / CSS', 'JavaScript', 'SQL'],
    secours: "Premier niveau, premières lignes de code : c'est ici que Justine a appris à faire parler une machine. Pas mal pour un échauffement, tu as attrapé {gemmes} gemmes sur {total} !" },
  { id: 'bachelor', titre: 'Bachelor 3 IA & Automation', monde: 'Digital Campus Paris', teinte: 285,
    gemmes: ['API LLM', 'n8n', 'Make'],
    secours: "Bachelor IA & Automation à Digital Campus Paris : 2 jours à l'école, et 3 jours qui n'attendent que ton entreprise. {bugs} bugs corrigés, tu as l'esprit d'équipe !" },
  { id: 'veille', titre: 'Veille & Co', monde: 'Le serveur Discord', teinte: 235,
    gemmes: ['Discord', 'GitHub Actions', 'Node.js'],
    secours: "Jour 1 du défi : un bot Discord qui fait la veille IA tout seul, toutes les heures. Justine dort, le bot bosse. Et toi, {chutes} chute(s) seulement, joli !" },
  { id: 'studio', titre: 'Studio de contenus', monde: "L'atelier d'écriture", teinte: 20,
    gemmes: ['Gemini', 'Guide de ton', 'Prompting'],
    secours: "Jour 2 : un studio qui écrit des posts avec le vrai ton de Justine. Le code cadre, l'IA rédige, l'humaine valide. Tu as fini en {temps} secondes, rapide !" },
  { id: 'noxi', titre: 'NoXi', monde: 'La tour de productivité', teinte: 275,
    gemmes: ['PWA', 'Vercel', 'Bilan IA'],
    secours: "Jour 3 : NoXi, l'appli qui suit la productivité de la semaine et en tire un bilan IA. Ton bilan à toi : {gemmes} gemmes sur {total}, on note !" },
  { id: 'planner', titre: 'NoXi Planner', monde: 'Le calendrier Insta', teinte: 320,
    gemmes: ['Calendrier', 'Idées IA', 'Instagram'],
    secours: "Jour 4 : un planificateur de posts Instagram où l'IA propose les idées. Toi, tu planifies tes sauts comme une pro : {bugs} bugs écrasés." },
  { id: 'insights', titre: 'NoXi Insights', monde: 'La salle des stats', teinte: 200,
    gemmes: ['CSV', 'Statistiques', 'Tests'],
    secours: "Jour 5 : NoXi Insights calcule les stats Insta et LinkedIn, puis l'IA les explique. Le code calcule, l'IA restitue. Tes stats : {chutes} chute(s), {temps} s." },
  { id: 'courses', titre: 'Courses', monde: 'Le supermarché', teinte: 140,
    gemmes: ['Rayons', 'Emojis', 'Mémoire'],
    secours: "Jour 6 : une liste de courses où l'IA range chaque article dans le bon rayon, avec son emoji. Tu as ramassé {gemmes} gemmes, panier rempli !" },
  { id: 'heynoxi', titre: 'Hey Noxi', monde: 'Le nid du dragon', teinte: 300,
    gemmes: ['Recherche web', 'Recettes', 'Chatbot'],
    secours: "Jour 7 : c'est moi ! Un chatbot qu'on interroge comme Google, qui recalcule même les recettes. Oui, je suis fière. {bugs} bugs corrigés, bravo." },
  { id: 'selena', titre: 'Séléna Studio', monde: 'La tempête', teinte: 230,
    gemmes: ['Canvas', 'Anti-spoiler', 'Légendes'],
    secours: "Jour 8 : Séléna Studio crée des posts Instagram pour le roman fantasy de Justine, sans spoiler. Dernier niveau bouclé en {temps} s, la fin approche..." },
];

export const TILE = 16, HAUTEUR = 13, SOL = 11, PLATEFORME = 8;
// Physique (px par image à 60 i/s) : hauteur de saut = SAUT² / 2G, environ 57 px, soit 3,5 cases.
export const G = 0.35, SAUT = -6.3;

// Générateur pseudo-aléatoire déterministe (mulberry32).
export function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Construit la carte du niveau n : 3 gemmes, des trous de 2 cases max, des bugs qui patrouillent. */
export function genererNiveau(n) {
  const r = rng(1000 + n * 97);
  const segs = ['plateforme', 'plateforme', 'plateforme', 'marche', 'marche', 'plat', 'plat', 'plat'];
  for (let i = 0; i < 1 + Math.floor(n / 3); i++) segs.push('trou');
  for (let i = segs.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [segs[i], segs[j]] = [segs[j], segs[i]]; }
  const cols = []; // hauteur du sol par colonne (0 = trou), + blocs
  const gemmes = [], bugs = [], plateformes = [];
  const sol = (k) => { for (let i = 0; i < k; i++) cols.push({ sol: true, bloc: 0 }); };
  sol(8);
  let bugsPlaces = 0;
  const maxBugs = 1 + Math.ceil(n / 2);
  for (const s of segs) {
    const x0 = cols.length;
    if (s === 'trou') { cols.push({ sol: false, bloc: 0 }, { sol: false, bloc: 0 }); sol(3); }
    else if (s === 'marche') { sol(2); const h = 1 + Math.floor(r() * 2); cols.push({ sol: true, bloc: h }, { sol: true, bloc: h }); sol(2); }
    else if (s === 'plateforme') { sol(7); plateformes.push({ x: x0 + 1, y: PLATEFORME, l: 4 }); gemmes.push({ x: x0 + 3, y: PLATEFORME - 1 }); }
    else { sol(6); if (bugsPlaces < maxBugs) { bugs.push({ x: x0 + 1, xmin: x0 + 1, xmax: x0 + 5 }); bugsPlaces++; } }
  }
  sol(10);
  const w = cols.length;
  const tiles = new Uint8Array(w * HAUTEUR);
  cols.forEach((c, x) => {
    if (c.sol) { tiles[SOL * w + x] = 1; tiles[(SOL + 1) * w + x] = 1; }
    for (let k = 1; k <= c.bloc; k++) tiles[(SOL - k) * w + x] = 2;
  });
  for (const p of plateformes) for (let i = 0; i < p.l; i++) tiles[p.y * w + p.x + i] = 2;
  return { w, h: HAUTEUR, tiles, gemmes, bugs, depart: { x: 2, y: SOL - 1 }, drapeau: { x: w - 4, y: SOL - 1 } };
}

/** Rang final calculé par le code (pas par l'IA). */
export function rang({ gemmes, total, chutes }) {
  const ratio = total ? gemmes / total : 0;
  if (ratio === 1 && chutes <= 3) return { lettre: 'S', titre: 'Œil de lynx' };
  if (ratio >= 0.7) return { lettre: 'A', titre: 'Bon flair' };
  return { lettre: 'B', titre: 'Mode express' };
}

export function remplir(texte, stats) {
  return texte.replace(/\{(\w+)\}/g, (_, k) => (k in stats ? String(stats[k]) : ''));
}
