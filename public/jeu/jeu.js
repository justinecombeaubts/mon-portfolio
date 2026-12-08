// Justine Quest : moteur de plateforme minimal (canvas 384×208, pixel art dessiné en code).
import { NIVEAUX, TILE, G, SAUT, genererNiveau, rang, remplir } from './niveaux.js?v=4';

const $ = (s) => document.querySelector(s);
const cv = $('#jeu'), ctx = cv.getContext('2d');
// En portrait (mobile), on zoome : vue plus étroite, pixels plus gros.
if (innerWidth < innerHeight) { cv.width = 224; $('#ecran').style.aspectRatio = '224 / 208'; }
const W = cv.width, H = cv.height;
const DEMO = new URLSearchParams(location.search).has('demo');

// ---------- Sprites (1 caractère = 1 pixel) ----------
const PAL = { h: '#4a2b1d', s: '#f2c6a0', e: '#1a1030', m: '#e0607e', v: '#f4ede5', o: '#8a3340', g: '#c9a6a0', p: '#2a2a4a', k: '#111', r: '#d9b8b0', a: '#c9a6a0', l: '#e8d5cf', d: '#8a3340', w: '#f4ede5', y: '#f4ede5' };
const HAUT = ['...hhhhhh...', '..hhhhhhhh..', '.hhhhhhhhhh.', '.hhsssssshh.', '.hhsesseshh.', '.hhsssssshh.', '.hhssmmsshh.', '.hh.ssss.hh.', '..vvvvvvvv..', '.vvvvoovvvv.', '.svvvvvvvvs.', '..vvvvvvvv..', '..pppppppp..'];
const JAMBES = [['..ppp..ppp..', '..ppp..ppp..', '..kkk..kkk..'], ['.ppp....ppp.', '.ppp....ppp.', '.kkk....kkk.'], ['...pppppp...', '...ppp.ppp..', '...kkk.kkk..']];
const BUG = ['..a....a..', '...rrrr...', '..rrkrrr..', '.rrrrrrrr.', '.rkrrrrkr.', '.rrrrrrrr.', '..k.k.k.k.'];
const GEMME = ['...g...', '..gyg..', '.gyygg.', 'gyggggg', '.ggggg.', '..ggg..', '...g...'];
const NOXI = ['..d......d..', '..dd....dd..', '..dddddddd..', '.dddddddddd.', '.ddwkddwkdd.', '.dddddddddd.', '.ddggggggdd.', '..dggggggd..', 'll.dddddd.ll', '.lldggggdll.', '...dd..dd...', '...gg..gg...'];

function sprite(g, rows, x, y, flip = false) {
  rows.forEach((row, j) => [...row].forEach((c, i) => {
    if (c === '.') return;
    g.fillStyle = PAL[c]; g.fillRect(Math.round(x + (flip ? row.length - 1 - i : i)), Math.round(y + j), 1, 1);
  }));
}
sprite($('#portrait').getContext('2d'), NOXI, 0, 0);

// ---------- Entrées ----------
const touches = { gauche: false, droite: false, saut: false };
const MAP = { ArrowLeft: 'gauche', KeyA: 'gauche', KeyQ: 'gauche', ArrowRight: 'droite', KeyD: 'droite', Space: 'saut', ArrowUp: 'saut', KeyW: 'saut', KeyZ: 'saut' };
addEventListener('keydown', (e) => {
  if (MAP[e.code] && etat === 'jeu') { if (MAP[e.code] === 'saut' && !e.repeat) joueur.tampon = 8; touches[MAP[e.code]] = true; e.preventDefault(); }
  if (e.code === 'Enter' && etat === 'dialogue' && !$('#suivant').disabled) $('#suivant').click();
});
addEventListener('keyup', (e) => { if (MAP[e.code]) touches[MAP[e.code]] = false; });
document.querySelectorAll('#manette button').forEach((b) => {
  const k = b.dataset.touche;
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); touches[k] = true; if (k === 'saut' && joueur) joueur.tampon = 8; });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => { touches[k] = false; });
});
const tactile = matchMedia('(pointer: coarse)').matches;

// ---------- État de la partie ----------
let etat = 'titre', n = 0, carte, joueur, bugs, gemmes, cam = 0, debut = 0, t = 0, popups = [];
const total = { gemmes: 0, total: 0, bugs: 0, chutes: 0, temps: 0 };
let stats;

function chargerNiveau(i) {
  n = i; carte = genererNiveau(i);
  gemmes = carte.gemmes.map((g, k) => ({ ...g, pris: false, label: NIVEAUX[i].gemmes[k] }));
  bugs = carte.bugs.map((b) => ({ x: b.x * TILE, y: (carte.depart.y + 1) * TILE - 7, xmin: b.xmin * TILE, xmax: b.xmax * TILE, dir: 1, mort: 0 }));
  stats = { gemmes: 0, total: gemmes.length, bugs: 0, chutes: 0, temps: 0 };
  respawn(); debut = performance.now(); popups = [];
  $('#hud-niveau').textContent = `Niv. ${i + 1}/${NIVEAUX.length} · ${NIVEAUX[i].titre}`;
  majHud();
}
function respawn() { joueur = { x: carte.depart.x * TILE, y: carte.depart.y * TILE - 2, vx: 0, vy: 0, sol: false, dir: 1, inv: 60, tampon: 0, coyote: 0 }; cam = 0; }
function majHud() { $('#hud-stats').textContent = `◆ ${stats.gemmes}/${stats.total}  ✖ ${stats.bugs}`; }

const solide = (tx, ty) => tx >= 0 && tx < carte.w && ty >= 0 && ty < carte.h && carte.tiles[ty * carte.w + tx] > 0;
function collision(x, y, w, h) {
  for (let ty = Math.floor(y / TILE); ty <= Math.floor((y + h - 1) / TILE); ty++)
    for (let tx = Math.floor(x / TILE); tx <= Math.floor((x + w - 1) / TILE); tx++) if (solide(tx, ty)) return { tx, ty };
  return null;
}

// ---------- Physique ----------
const PW = 10, PH = 16, VMAX = 2.1;
function update() {
  t++;
  const j = joueur;
  const ax = (touches.droite ? 1 : 0) - (touches.gauche ? 1 : 0);
  j.vx = ax ? Math.max(-VMAX, Math.min(VMAX, j.vx + ax * 0.3)) : j.vx * 0.7;
  if (ax) j.dir = ax;
  // saut toujours complet ; tampon (appui juste avant d'atterrir) et petit délai après le bord
  if (j.tampon > 0) j.tampon--;
  if (j.sol) j.coyote = 6; else if (j.coyote > 0) j.coyote--;
  if (j.tampon > 0 && j.coyote > 0) { j.vy = SAUT; j.sol = false; j.tampon = 0; j.coyote = 0; }
  j.vy = Math.min(j.vy + G, 7);
  j.x += j.vx;
  let c = collision(j.x, j.y, PW, PH);
  if (c) { j.x = j.vx > 0 ? c.tx * TILE - PW : (c.tx + 1) * TILE; j.vx = 0; }
  j.x = Math.max(0, j.x);
  j.y += j.vy; j.sol = false;
  c = collision(j.x, j.y, PW, PH);
  if (c) { if (j.vy > 0) { j.y = c.ty * TILE - PH; j.sol = true; } else j.y = (c.ty + 1) * TILE; j.vy = 0; }
  if (!j.sol && j.vy >= 0 && collision(j.x, j.y + 1, PW, PH)) j.sol = true; // posé sur le sol
  if (j.inv) j.inv--;
  if (j.y > carte.h * TILE) return chute('Oups, dans le trou !');

  for (const b of bugs) {
    if (b.mort) { b.mort++; continue; }
    b.x += b.dir * 0.5; if (b.x < b.xmin || b.x > b.xmax) b.dir *= -1;
    if (j.x < b.x + 10 && j.x + PW > b.x && j.y < b.y + 7 && j.y + PH > b.y) {
      if (j.vy > 0 && j.y + PH - b.y < 8) { b.mort = 1; j.vy = -4; stats.bugs++; popup('Bug corrigé !', b.x, b.y - 4); majHud(); }
      else if (!j.inv) return chute('Aïe, un bug !');
    }
  }
  for (const g of gemmes) {
    if (g.pris) continue;
    const gx = g.x * TILE + 4, gy = g.y * TILE + 4;
    if (j.x < gx + 8 && j.x + PW > gx && j.y < gy + 8 && j.y + PH > gy) { g.pris = true; stats.gemmes++; popup(g.label, gx - 10, gy - 6); majHud(); }
  }
  popups = popups.filter((p) => ++p.age < 70);
  cam = Math.max(0, Math.min(carte.w * TILE - W, j.x - W / 2 + 40));
  if (j.x >= carte.drapeau.x * TILE) finNiveau();
}
function chute(msg) { stats.chutes++; popup(msg, joueur.x - 20, joueur.y - 10); respawn(); }
function popup(txt, x, y) { popups.push({ txt, x, y, age: 0 }); }

// ---------- Rendu ----------
function dessiner() {
  const hue = NIVEAUX[n].teinte;
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, `hsl(${352 + (hue % 30) - 15} 45% 9%)`); grad.addColorStop(1, `hsl(${352 + (hue % 30) - 15} 50% 20%)`);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  // étoiles et skyline en parallaxe
  for (let i = 0; i < 40; i++) { // étoiles
    const x = ((i * 97 - cam * 0.1) % (W + 20) + W + 20) % (W + 20) - 10, y = (i * 53 + i * i * 7) % 95;
    ctx.fillStyle = i % 7 ? '#f4ede555' : '#c9a6a0aa'; ctx.fillRect(Math.round(x), y, 1, 1);
  }
  ctx.fillStyle = '#2e0d12aa';
  for (let i = 0; i < 30; i++) {
    const bw = 18 + (i * 13) % 22, bh = 30 + (i * 29) % 60;
    const x = Math.round(i * 34 - cam * 0.35) % (30 * 34);
    ctx.fillRect(x, H - 32 - bh, bw, bh + 32);
  }
  ctx.save(); ctx.translate(-Math.round(cam), 0);
  const x0 = Math.floor(cam / TILE), x1 = x0 + W / TILE + 1;
  for (let ty = 0; ty < carte.h; ty++) for (let tx = x0; tx <= x1; tx++) {
    const v = carte.tiles[ty * carte.w + tx]; if (!v || tx >= carte.w) continue;
    const X = tx * TILE, Y = ty * TILE;
    if (v === 1) {
      ctx.fillStyle = '#241719'; ctx.fillRect(X, Y, TILE, TILE);
      if (!solide(tx, ty - 1)) { ctx.fillStyle = '#c9a6a0'; ctx.fillRect(X, Y, TILE, 2); }
      ctx.fillStyle = '#33201f'; ctx.fillRect(X + 3, Y + 7, 2, 2); ctx.fillRect(X + 10, Y + 11, 2, 2);
    } else {
      ctx.fillStyle = '#6b1f2a'; ctx.fillRect(X, Y, TILE, TILE);
      ctx.fillStyle = '#48151c'; ctx.fillRect(X, Y + 7, TILE, 1); ctx.fillRect(X + 7, Y, 1, 7); ctx.fillRect(X + 3, Y + 8, 1, 8); ctx.fillRect(X + 12, Y + 8, 1, 8);
      ctx.fillStyle = '#c9a6a0'; ctx.fillRect(X, Y, TILE, 1);
    }
  }
  // drapeau
  const fx = carte.drapeau.x * TILE + 6, fy = (carte.drapeau.y + 1) * TILE;
  ctx.fillStyle = '#f4ede5'; ctx.fillRect(fx, fy - 56, 2, 56);
  const ondule = Math.round(Math.sin(t / 8) * 1.5);
  ctx.fillStyle = '#c9a6a0'; ctx.fillRect(fx + 2, fy - 56 + ondule, 18, 11);
  ctx.fillStyle = '#48151c'; ctx.font = '8px monospace'; ctx.fillText('✓', fx + 7, fy - 47 + ondule);
  for (const g of gemmes) if (!g.pris) sprite(ctx, GEMME, g.x * TILE + 4, g.y * TILE + 4 + Math.round(Math.sin((t + g.x * 9) / 12) * 2));
  for (const b of bugs) if (!b.mort) sprite(ctx, BUG, b.x, b.y, b.dir < 0); else if (b.mort < 20) { ctx.fillStyle = '#6b5457'; ctx.fillRect(b.x, b.y + 5, 10, 2); }
  const j = joueur;
  if (!(j.inv && t % 6 < 3)) {
    const marche = Math.abs(j.vx) > 0.3 && j.sol ? 1 + (Math.floor(t / 7) % 2) : 0;
    sprite(ctx, [...HAUT, ...JAMBES[j.sol ? (marche ? marche : 0) : 2]], j.x - 1, j.y, j.dir < 0);
  }
  ctx.font = '8px "JetBrains Mono", monospace'; ctx.textAlign = 'center';
  for (const p of popups) {
    ctx.fillStyle = '#241719'; ctx.fillText(p.txt, p.x + 9, p.y - p.age / 4 + 1);
    ctx.fillStyle = '#f4ede5'; ctx.fillText(p.txt, p.x + 8, p.y - p.age / 4);
  }
  ctx.textAlign = 'left';
  ctx.restore();
}

let acc = 0, last = 0;
function boucle(now) {
  acc += Math.min(100, now - (last || now)); last = now;
  while (acc >= 1000 / 60) { if (etat === 'jeu') update(); else t++; acc -= 1000 / 60; }
  if (carte) dessiner();
  requestAnimationFrame(boucle);
}

// ---------- Narratrice IA ----------
const SECOURS_FIN = "Bravo, tu as traversé tout le parcours de Justine : {gemmes} gemmes sur {total}, {bugs} bugs corrigés. Il ne manque plus qu'une pièce au puzzle : ton entreprise.";
async function narrer(id, s, secours) {
  if (!DEMO) {
    try {
      const r = await fetch('/api/narrateur', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, stats: s }), signal: AbortSignal.timeout(9000) });
      if (r.ok) { const d = await r.json(); if (d.texte) return { texte: d.texte, source: 'IA Gemini' }; }
    } catch { /* repli sur le texte de secours */ }
  }
  return { texte: remplir(secours, s), source: 'texte de secours' };
}
async function ecrire(el, texte) {
  el.textContent = '';
  for (const c of texte) { el.textContent += c; await new Promise((r) => setTimeout(r, 18)); }
}

async function finNiveau() {
  etat = 'dialogue'; Object.keys(touches).forEach((k) => (touches[k] = false));
  stats.temps = Math.round((performance.now() - debut) / 1000);
  for (const k of Object.keys(total)) total[k] += stats[k];
  $('#manette').hidden = true;
  $('#dialogue').hidden = false;
  $('#dialogue-titre').textContent = `Niveau ${n + 1} terminé · ${NIVEAUX[n].titre}`;
  $('#dialogue-stats').textContent = `◆ ${stats.gemmes}/${stats.total} gemmes · ✖ ${stats.bugs} bugs · ${stats.chutes} chute(s) · ${stats.temps} s`;
  $('#dialogue-texte').textContent = 'Noxi réfléchit…'; $('#source').textContent = '';
  $('#suivant').textContent = n + 1 < NIVEAUX.length ? 'Niveau suivant ▶' : 'Écran final ▶';
  $('#suivant').disabled = true;
  const { texte, source } = await narrer(NIVEAUX[n].id, stats, NIVEAUX[n].secours);
  $('#source').textContent = `· ${source}`;
  await ecrire($('#dialogue-texte'), texte);
  $('#suivant').disabled = false; $('#suivant').focus();
}

async function ecranFinal() {
  etat = 'final';
  $('#dialogue').hidden = true; $('#manette').hidden = true; $('#hud').hidden = true; $('#titre').hidden = true;
  $('#final').hidden = false;
  const joue = total.total > 0;
  const r = rang(total);
  $('#rang-lettre').textContent = joue ? r.lettre : '?';
  $('#rang-titre').textContent = joue ? r.titre : 'Mode express';
  $('#final-texte').textContent = 'Noxi fait le bilan…';
  const { texte } = joue ? await narrer('fin', total, SECOURS_FIN) : { texte: "Tu as sauté le jeu ? Pas de souci, voici l'essentiel. Mais les 10 niveaux t'attendent si tu veux voir les projets en vrai !" };
  await ecrire($('#final-texte'), texte);
}

function lancer() {
  Object.assign(total, { gemmes: 0, total: 0, bugs: 0, chutes: 0, temps: 0 });
  $('#titre').hidden = true; $('#final').hidden = true; $('#hud').hidden = false; $('#manette').hidden = !tactile;
  chargerNiveau(0); etat = 'jeu';
}
$('#jouer').onclick = lancer;
$('#rejouer').onclick = lancer;
$('#presse').onclick = ecranFinal;
$('#suivant').onclick = () => {
  $('#dialogue').hidden = true;
  if (n + 1 < NIVEAUX.length) { chargerNiveau(n + 1); etat = 'jeu'; $('#manette').hidden = !tactile; } else ecranFinal();
};

chargerNiveau(0);
requestAnimationFrame(boucle);
// Accès direct à un niveau pour les tests et captures : ?niveau=5
const q = new URLSearchParams(location.search).get('niveau');
if (q) { lancer(); chargerNiveau(Math.max(0, Math.min(NIVEAUX.length - 1, Number(q) - 1))); }
window.__jeu = { get etat() { return etat; }, get joueur() { return joueur; }, get carte() { return carte; }, finNiveau, ecranFinal, touches, chargerNiveau };
