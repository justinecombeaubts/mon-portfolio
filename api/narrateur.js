// POST /api/narrateur { id, stats } -> { texte, source } : Noxi commente le niveau terminé.
// Les faits sont ici, côté serveur : le client n'envoie qu'un identifiant et des nombres.
import { generateJson } from './_gemini.js';

const FAITS = {
  bts: 'BTS Informatique option Développement : bases du web, JavaScript, bases de données SQL.',
  bachelor: 'Bachelor 3 IA & Automation à Digital Campus Paris, rythme alternance 3 jours en entreprise / 2 jours à l\'école, recherche d\'une entreprise en cours.',
  veille: 'Jour 1 du défi : Veille & Co, bot Discord de veille IA lancé par GitHub Actions toutes les heures, avec rôles et rangs selon le nombre de messages.',
  studio: 'Jour 2 : Studio de contenus, générateur de posts avec l\'IA Gemini qui respecte le guide de ton de Justine.',
  noxi: 'Jour 3 : NoXi, appli de suivi de productivité installable (PWA) avec un bilan IA hebdomadaire.',
  planner: 'Jour 4 : NoXi Planner, planificateur de posts Instagram, l\'IA propose des idées de posts.',
  insights: 'Jour 5 : NoXi Insights, le code calcule les statistiques Instagram et LinkedIn depuis un CSV, l\'IA les explique.',
  courses: 'Jour 6 : Courses, liste de courses où l\'IA range chaque article dans un rayon avec un emoji.',
  heynoxi: 'Jour 7 : Hey Noxi, chatbot bébé dragon (toi, Noxi) qu\'on interroge comme Google, qui cherche sur le web et recalcule les recettes.',
  selena: 'Jour 8 : Séléna Studio, générateur de posts Instagram pour le roman fantasy de Justine, avec contrôle anti-spoiler.',
  fin: 'Fin du jeu : le joueur a traversé tout le parcours de Justine. Elle cherche une alternance (3 jours entreprise / 2 jours école) en développement Web & IA / Automation, disponible immédiatement, à Paris.',
};

const entier = (v) => Math.max(0, Math.min(9999, Math.round(Number(v) || 0)));

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ erreur: 'POST attendu' });
  const { id, stats = {} } = req.body || {};
  if (!FAITS[id]) return res.status(400).json({ erreur: 'niveau inconnu' });
  const s = { gemmes: entier(stats.gemmes), total: entier(stats.total), bugs: entier(stats.bugs), chutes: entier(stats.chutes), temps: entier(stats.temps) };
  const prompt = `Tu es Noxi, un bébé dragon, narratrice d'un petit jeu vidéo rétro qui sert de CV à Justine Combeau, développeuse Web & IA / Automation.
Le joueur est sans doute un recruteur. ${id === 'fin' ? 'Fais le bilan de la partie' : 'Commente le niveau qu\'il vient de finir'} en 2 phrases maximum (35 mots maximum), en français, tutoiement, ton chaleureux et un peu taquin, style jeu vidéo.
Cite un fait du niveau et une statistique du joueur. N'invente aucun fait ni aucun chiffre. Pas de tiret cadratin, pas de hashtag.
Faits : ${FAITS[id]}
Statistiques du joueur : ${s.gemmes} gemmes de compétence sur ${s.total}, ${s.bugs} bugs écrasés, ${s.chutes} chute(s), ${s.temps} secondes.
Réponds uniquement en JSON : {"texte": "..."}`;
  try {
    const out = await generateJson(prompt, { temperature: 0.9 });
    const texte = String(out?.texte || '').replace(/[—–]/g, ',').trim().slice(0, 280);
    if (!texte) throw new Error('texte vide');
    return res.status(200).json({ texte, source: 'ia' });
  } catch (e) {
    return res.status(e.code === 'no_key' ? 503 : 502).json({ erreur: e.code === 'no_key' ? 'pas de clé' : 'IA indisponible' });
  }
}
