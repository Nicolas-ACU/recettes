'use strict';
const M = window.Moteur, C = window.Coffre, CLE = 'planque.admin', PORTE = 'planque.porte', BROUILLON = 'planque.brouillon';
const $ = (s, p) => (p || document).querySelector(s), $$ = (s, p) => [...(p || document).querySelectorAll(s)];
const h = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const vue = $('#vue');
let nbProp = 0; // propositions en attente, pour les administrateurs
let D = null, admin = null, moi = null, kek = null, rev = 0, filtre = { q: '', type: '', ing: [], test: false }, scrollListe = 0, brouillon = null, occupe = false;

const lit = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const ecrit = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
let tAvis; const avis = m => { $('#avis').innerHTML = `<p>${h(m)}</p>`; clearTimeout(tAvis); tAvis = setTimeout(() => { $('#avis').innerHTML = ''; }, 4500); };

/* ---------- données (toujours chiffrées, en ligne comme sur l'appareil) ---------- */
const URL_DATA = new URL('livre.json', location.href.split('#')[0]).href;
async function garde(env) { try { await (await caches.open('planque-donnees')).put(URL_DATA, new Response(JSON.stringify(env), { headers: { 'Content-Type': 'application/json' } })); } catch (e) {} }
async function envLocale() { try { const r = await (await caches.open('planque-donnees')).match(URL_DATA); if (r) return await r.json(); } catch (e) {} return null; }
async function envLigne() { try { const r = await fetch(URL_DATA, { cache: 'no-cache' }); if (r.ok) { const e = await r.json(); if (Array.isArray(e.portes)) return e; } } catch (e) {} return null; }
function installe(env, x) { D = prepare(x.data); moi = x.moi; rev = env.rev; const a = lit(CLE); admin = moi.admin && a && a.cle ? { ...a, nom: moi.nom } : null; majNav(); }
async function oublie(message) {
  D = moi = admin = kek = null; rev = 0; ecrit(PORTE, null); ecrit(CLE, null); ecrit(BROUILLON, null); ecrit(ENVOIS, null); nbProp = 0; brouillon = null; Object.values(photosVues).forEach(p => p.then(u => URL.revokeObjectURL(u), () => 0)); photosVues = {};
  try { await caches.delete('planque-donnees'); await caches.delete('planque-photos'); } catch (e) {} majNav(); pageCode(message);
}
async function charge() {
  const k = lit(PORTE); if (!k) { pageCode(); return; } kek = C.oct(k);
  const local = await envLocale(); if (local) { const x = await C.entre(local, kek).catch(() => null); if (x) { installe(local, x); route(); } }
  const net = await envLigne();
  if (net && (!D || net.rev > rev)) {
    const x = await C.entre(net, kek); if (!x) { await oublie('Votre accès a changé. Demandez votre nouveau code à la personne qui gère le livre.'); return; }
    const vide = !D; installe(net, x); garde(net); if (vide || !surFormulaire()) route();
  }
  if (!D) { vue.innerHTML = `<p class="attente">Le livre n’a pas pu être ouvert. Vérifiez la connexion internet, puis réessayez.</p><p style="text-align:center"><button onclick="location.reload()">Réessayer</button></p>`; return; }
  if (admin) compteProps();
  if (admin) try { const r = await lireDepot(); if (r.env.rev > rev) { installe(r.env, r); garde(r.env); if (!surFormulaire()) route(); } } catch (e) { if (e.code === 401) avis('Votre clé GitHub n’est plus valable. Remettez-en une dans « Gérer ».'); }
}
function pageCode(message) {
  majNav(); document.title = 'La Planque';
  vue.innerHTML = `<form class="page" id="fc" style="max-width:440px"><h1>Bienvenue</h1><p>Ce livre de recettes est réservé à la famille et aux invités. Entrez votre code personnel : il ne sera demandé qu’une fois sur cet appareil.</p>${message ? `<div class="erreur">${h(message)}</div>` : ''}<div class="champ"><label for="code">Votre code</label><input id="code" required autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX" style="letter-spacing:.06em"></div><div id="fce"></div><button class="fort" id="fcb">Ouvrir le livre</button></form>`;
  $('#fc').onsubmit = async e => {
    e.preventDefault(); const b = $('#fcb'), dit = m => { $('#fce').innerHTML = `<div class="erreur">${h(m)}</div>`; }; b.disabled = true; b.textContent = 'Ouverture…'; $('#fce').innerHTML = '';
    try {
      const env = await envLigne(); if (!env) return dit('Le livre est injoignable. Vérifiez la connexion internet, puis réessayez.');
      const k = await C.derive($('#code').value, env.sel, env.iter), x = await C.entre(env, k);
      if (!x) return dit('Ce code n’est pas reconnu. Vérifiez chaque caractère : il en compte douze.');
      kek = k; ecrit(PORTE, C.b64(k)); installe(env, x); garde(env); avis('Bienvenue ' + moi.nom); route();
    } catch (x) { console.error(x); dit('L’ouverture a échoué. Réessayez.'); } finally { if (b.isConnected) { b.disabled = false; b.textContent = 'Ouvrir le livre'; } }
  };
}

/* ---------- photos chiffrées ---------- */
let photosVues = {};
const TYPE_IMG = { type: 'image/jpeg' };
function photo(nom) { // photos/nom.cle.bin
  if (!photosVues[nom]) { photosVues[nom] = (async () => { const r = await fetch(new URL(nom, URL_DATA).href); if (!r.ok) throw new Error('photo'); return URL.createObjectURL(new Blob([await C.ouvre(C.oct(D.clesPhotos[nom.split('.')[1]]), new Uint8Array(await r.arrayBuffer()))], TYPE_IMG)); })(); photosVues[nom].catch(() => { delete photosVues[nom]; }); }
  return photosVues[nom];
}
const balise = (p, alt) => p.startsWith('data:') ? `<img src="${p}" alt="${h(alt)}">` : `<img data-p="${h(p)}" alt="${h(alt)}">`;
const montre = i => photo(i.dataset.p).then(u => { i.src = u; return i.decode().catch(() => 0); }, () => { i.hidden = true; });
let guetteur = null;
function photosPage(paresse) {
  if (guetteur) guetteur.disconnect(); const im = $$('img[data-p]', vue).filter(i => !i.src);
  if (!paresse || !('IntersectionObserver' in window)) return Promise.all(im.map(montre));
  guetteur = new IntersectionObserver(l => l.forEach(x => { if (x.isIntersecting) { guetteur.unobserve(x.target); montre(x.target); } }), { rootMargin: '400px' }); im.forEach(i => guetteur.observe(i));
}
const surFormulaire = () => !(location.hash === '#/ajouter' && !occupe && !$('#dial').open) && /^#\/(modifier|nouvelle|ajouter|carnet-modifier|propositions|boite|acces)/.test(location.hash);
function prepare(d) {
  d.corbeille = d.corbeille || [];
  d.recettes.forEach(r => { Object.defineProperty(r, '_t', { value: M.norm(r.titre), configurable: true }); Object.defineProperty(r, '_x', { value: M.norm([r.sousTitre, r.principaux.join(' '), r.types.join(' '), r.ingredients].join(' ')), configurable: true }); });
  return d;
}
const trouve = id => D.recettes.find(r => r.id === id);

/* ---------- GitHub ---------- */
function depotDevine() {
  const m = location.hostname.match(/^([^.]+)\.github\.io$/), seg = location.pathname.split('/').filter(Boolean).filter(s => !/\.html$/.test(s));
  if (!m) return { depot: '', dossier: '' };
  return seg.length ? { depot: m[1] + '/' + seg[0], dossier: seg.slice(1).map(s => s + '/').join('') } : { depot: m[1] + '/' + m[1] + '.github.io', dossier: '' };
}
const err = (msg, code) => Object.assign(new Error(msg), { code });
async function gh(chemin, opt = {}, a = admin) {
  let r;
  try { r = await fetch('https://api.github.com/repos/' + a.depot + chemin, { ...opt, cache: 'no-store', headers: { Authorization: 'Bearer ' + a.cle, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' } }); }
  catch (e) { throw err('Pas de connexion internet. Rien n’a été perdu : réessayez dès que le réseau revient.', 0); }
  if (r.ok) return r.json();
  if (r.status === 401) throw err('La clé d’administration est refusée ou expirée. Créez-en une nouvelle, puis collez-la dans « Gérer ».', 401);
  if (r.status === 403) throw err('GitHub refuse l’écriture. Vérifiez que la clé a le droit « Contents : Read and write ».', 403);
  if (r.status === 404) throw err('Dépôt introuvable avec cette clé. Vérifiez le nom du dépôt et que la clé le concerne bien.', 404);
  throw err('GitHub a répondu par une erreur (' + r.status + '). Réessayez dans un instant.', r.status);
}
const enTexte = b => new TextDecoder().decode(C.oct(b));
async function lireDepot(a = admin) {
  const f = await gh('/contents/' + a.dossier + 'livre.json', {}, a);
  const b = f.content ? f : await gh('/git/blobs/' + f.sha, {}, a); // au-delà de 1 Mo, GitHub ne joint plus le contenu
  const env = JSON.parse(enTexte(b.content)), x = await C.entre(env, kek); if (!x) throw err('Votre code a changé. Fermez l’appli, rouvrez-la et entrez votre nouveau code.');
  return { sha: f.sha, env, ...x };
}
const JOURNAL = 'Mise à jour du livre'; // le dépôt est public : aucun titre ni prénom dans l'historique
async function envoie(prepareEnvoi) { // relit toujours la dernière version avant d'écrire : personne ne s'écrase
  if (!admin) throw err('Connectez-vous d’abord dans « Gérer ».');
  for (let essai = 0; ; essai++) {
    const x = await lireDepot(); x.data.corbeille = x.data.corbeille || [];
    const nk = await prepareEnvoi(x); x.data.maj = new Date().toISOString(); x.env.rev = Math.max(x.env.rev || 0, rev) + 1;
    await x.ferme();
    try {
      await gh('/contents/' + admin.dossier + 'livre.json', { method: 'PUT', body: JSON.stringify({ message: JOURNAL, content: C.b64(new TextEncoder().encode(JSON.stringify(x.env))), sha: x.sha }) });
      if (nk) { kek = nk; ecrit(PORTE, C.b64(nk)); }
      installe(x.env, await C.entre(x.env, kek)); garde(x.env); return;
    } catch (e) { if ((e.code === 409 || e.code === 422) && essai < 4) { await new Promise(r => setTimeout(r, 400 + 500 * essai)); continue; } throw e; }
  }
}
const publie = (_, change) => envoie(x => { change(x.data); x.ferme = async () => { x.env.d = await C.fermeJ(x.moi.k, x.data); }; });
const listeAcces = async () => (await C.ouvreJ(moi.ka, (await lireDepot()).env.coffre)).personnes;
/* change(personnes, env) ; nouvelleCle : la personne retirée ne peut plus ouvrir ce qui sera publié ensuite */
const publieAcces = (change, nouvelleCle) => envoie(async x => {
  const { personnes } = await C.ouvreJ(x.moi.ka, x.env.coffre), liste = await change(personnes, x.env); let k = x.moi.k, ka = x.moi.ka;
  if (nouvelleCle) { k = C.hasard(32); ka = C.hasard(32); const n = C.b64(C.hasard(6)).replace(/[^a-zA-Z0-9]/g, 'x'); x.data.clesPhotos[n] = C.b64(C.hasard(32)); x.data.clePhoto = n; }
  x.ferme = () => C.scelle(x.env, k, ka, liste, x.data);
  const je = liste.find(p => p.id === x.moi.id).kek; return je !== C.b64(kek) ? C.oct(je) : null;
});
async function publiePhoto(dataUrl) {
  const n = D.clePhoto, nom = 'photos/' + [...C.hasard(9)].map(o => o.toString(36).padStart(2, '0')).join('') + '.' + n + '.bin', clair = C.oct(dataUrl.split(',')[1]), o = await C.ferme(C.oct(D.clesPhotos[n]), clair);
  await gh('/contents/' + admin.dossier + nom, { method: 'PUT', body: JSON.stringify({ message: JOURNAL, content: C.b64(o) }) });
  photosVues[nom] = Promise.resolve(URL.createObjectURL(new Blob([clair], TYPE_IMG)));
  try { await (await caches.open('planque-photos')).put(new URL(nom, URL_DATA).href, new Response(o, { headers: { 'Content-Type': 'application/octet-stream' } })); } catch (e) {}
  return nom;
}

/* ---------- dialogue ---------- */
function dialogue(html, prep) {
  return new Promise(ok => {
    const d = $('#dial'); d.innerHTML = html; let rep = null;
    const clic = e => { const b = e.target.closest('[data-r]'); if (b) { rep = b.dataset.r; d.close(); } else if (e.target === d) d.close(); };
    d.onclick = clic; d.onclose = () => { d.onclick = null; ok(rep); };
    d.showModal(); if (prep) prep(d);
  });
}
const demande = (titre, texte, oui, cls = 'fort') => dialogue(`<h2>${h(titre)}</h2><p>${h(texte)}</p><div class="fin"><button data-r="">Annuler</button><button class="${cls}" data-r="oui">${h(oui)}</button></div>`).then(r => r === 'oui');
const alerte = (titre, texte) => dialogue(`<h2>${h(titre)}</h2><p>${h(texte)}</p><div class="fin"><button class="fort" data-r="ok">Fermer</button></div>`);
async function avecBouton(b, texte, f) {
  if (occupe) return; occupe = true; const avant = b.textContent; b.disabled = true; b.textContent = texte;
  try { await f(); } catch (e) { console.error(e); await alerte('L’enregistrement n’a pas abouti', e.message); } finally { occupe = false; if (b.isConnected) { b.disabled = false; b.textContent = avant; } }
}

/* ---------- mise en forme ---------- */
const gras = s => h(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
function texte(t, liste) {
  let o = '', ul = false, tab = null;
  const ferme = () => { if (ul) { o += '</ul>'; ul = false; } if (tab) { o += '<div class="tab"><table>' + tab + '</table></div>'; tab = null; } };
  (t || '').split('\n').forEach(l => {
    l = l.trim(); if (!l) return;
    if (l.startsWith('## ')) { ferme(); o += `<h2>${gras(l.slice(3))}</h2>`; return; }
    if (/^\|.*\|$/.test(l)) { if (ul) ferme(); tab = (tab || '') + '<tr>' + l.slice(1, -1).split(' | ').map(c => `<td>${gras(c.trim()).replace(/ ; /g, '<br>')}</td>`).join('') + '</tr>'; return; }
    const nu = l.replace(/\*\*/g, '').trim();
    if ((/:$/.test(nu) && nu.length < 70) || (/^\*\*[^*]+\*\*$/.test(l) && nu.length < 70)) { ferme(); o += `<h3>${h(nu.replace(/\s*:$/, ''))}</h3>`; return; }
    const p = /^[-•] /.test(l);
    if (liste || p) { if (tab) ferme(); if (!ul) { o += `<ul${liste ? ' class="ing"' : ''}>`; ul = true; } o += `<li>${gras(l.replace(/^[-•] ?/, ''))}</li>`; }
    else { ferme(); o += `<p>${gras(l)}</p>`; }
  });
  ferme(); return o;
}
const pour = p => p ? (/^[\d\s–àaou-]+$/.test(p) ? `${p} personne${p.trim() === '1' ? '' : 's'}` : p) : '';

/* ---------- liste et recherche ---------- */
function cherche() {
  if (/^\s*a tester\s*$/.test(M.norm(filtre.q))) { const r = D.recettes.filter(x => x.statut === 'test'); return { r, tri: true }; }
  const mots = M.norm(filtre.q).split(/[^a-z0-9]+/).filter(m => m && !['de', 'du', 'des', 'la', 'le', 'les', 'l', 'd', 'a', 'au', 'aux', 'et'].includes(m)).map(m => m.length > 3 ? m.replace(/[sx]$/, '') : m);
  let r = D.recettes.filter(x => (!filtre.type || x.types.includes(filtre.type)) && (!filtre.test || x.statut === 'test') && filtre.ing.every(i => x.principaux.includes(i)));
  if (mots.length) {
    const deb = (t, m) => t.startsWith(m) || new RegExp('[^a-z0-9]' + m).test(t);
    r = r.map(x => { let s = 0; for (const m of mots) { if (deb(x._t, m)) s += 10; else if (deb(x._x, m)) s += 1; else return null; } if (x._t.startsWith(M.norm(filtre.q).trim())) s += 5; return { x, s }; }).filter(Boolean).sort((a, b) => b.s - a.s).map(o => o.x);
  }
  return { r, tri: mots.length > 0 };
}
const ligne = r => `<li><a href="#/r/${r.id}"><span class="t">${r.statut === 'test' ? '<span class="test">À tester</span>' : ''}<b>${h(r.titre)}</b><small>${h([r.sousTitre, r.principaux.slice(0, 4).join(', ')].filter(Boolean).join(' · '))}</small></span>${r.photos[0] ? balise(r.photos[0], '') : ''}</a></li>`;
function dessineListe() {
  if (!$('#bType')) return;
  const { r, tri } = cherche(), f = filtre, actif = f.q || f.type || f.ing.length || f.test;
  $('#bType').className = f.type ? 'actif' : ''; $('#bType').innerHTML = `<span>${h(f.type || 'Type de plat')}</span>`;
  $('#bIng').className = f.ing.length ? 'actif' : ''; $('#bIng').innerHTML = `<span>${h(f.ing.length ? f.ing.join(' + ') : 'Ingrédients')}</span>`;
  const nt = D.recettes.filter(x => x.statut === 'test').length;
  $('#bTest').className = f.test ? 'actif' : ''; $('#bTest').setAttribute('aria-pressed', f.test); $('#bTest').innerHTML = `<span>À tester (${nt})</span>`;
  $('#compte').innerHTML = `<span>${r.length} recette${r.length > 1 ? 's' : ''}</span>${actif ? '<button class="nu" id="efface">Tout afficher</button>' : ''}`;
  if (actif) $('#efface').onclick = () => { filtre = { q: '', type: '', ing: [], test: false }; $('#q').value = ''; dessineListe(); };
  let o = '';
  if (!r.length) o = `<p class="vide">${f.test && !f.q && !f.type && !f.ing.length ? 'Aucune recette à tester pour l’instant.' : 'Aucune recette ne correspond.'}${f.ing.length > 1 ? ' Essayez avec un ingrédient de moins.' : ''}</p>`;
  else if (tri || f.type) o = `<ul class="lignes">${r.map(ligne).join('')}</ul>`;
  else M.TYPES.concat('').forEach(t => { const g = r.filter(x => (x.types[0] || '') === t || (t === '' && !M.TYPES.includes(x.types[0]))); if (g.length) o += `<h2 class="groupe">${h(t || 'Autres')}</h2><ul class="lignes">${g.map(ligne).join('')}</ul>`; });
  $('#res').innerHTML = o; photosPage(true);
}
function pageListe() {
  vue.innerHTML = `<div class="cherche"><input id="q" type="search" enterkeyhint="search" autocomplete="off" placeholder="Titre ou ingrédient" aria-label="Chercher par titre ou ingrédient"><div class="filtres"><button id="bType"></button><button id="bIng"></button><button id="bTest"></button></div></div>${admin && nbProp ? `<a class="bandeau" style="text-decoration:none;color:inherit" href="#/propositions"><span><b>${nbProp} recette${nbProp > 1 ? 's' : ''} proposée${nbProp > 1 ? 's' : ''}</b> par la famille</span><span style="text-decoration:underline">Examiner</span></a>` : ''}<p class="compte" id="compte"></p><div id="res"></div>`;
  const q = $('#q'); q.value = filtre.q; let t; q.oninput = () => { clearTimeout(t); t = setTimeout(() => { filtre.q = q.value; dessineListe(); }, 90); };
  q.onkeydown = e => { if (e.key === 'Enter') q.blur(); };
  $('#bTest').onclick = () => { filtre.test = !filtre.test; dessineListe(); };
  $('#bType').onclick = async () => {
    const n = {}; D.recettes.forEach(r => r.types.forEach(t => { n[t] = (n[t] || 0) + 1; }));
    const r = await dialogue(`<h2>Type de plat</h2><div class="choix">${['', ...M.TYPES.filter(t => n[t])].map(t => `<button class="${t === filtre.type ? 'fort' : ''}" data-r="${h(t || '*')}">${h(t || 'Tous')}${t ? ` (${n[t]})` : ''}</button>`).join('')}</div>`);
    if (r) { filtre.type = r === '*' ? '' : r; scrollTo(0, 0); dessineListe(); }
  };
  $('#bIng').onclick = async () => {
    const r = await choisitIngredients(filtre.ing, true); if (r) { filtre.ing = r; scrollTo(0, 0); dessineListe(); }
  };
  dessineListe();
}
async function choisitIngredients(deja, compter) {
  const n = {}; D.recettes.forEach(r => r.principaux.forEach(i => { n[i] = (n[i] || 0) + 1; }));
  const tous = compter ? Object.keys(n) : [...new Set([...M.INGREDIENTS, ...Object.keys(n), ...deja])]; tous.sort((a, b) => M.norm(a).localeCompare(M.norm(b)));
  let sel = [];
  const r = await dialogue(`<h2>Ingrédients principaux</h2><p class="aide" style="margin:0 0 10px">${compter ? 'Choisissez-en un ou plusieurs : la liste garde les recettes qui les contiennent tous.' : 'Cochez les ingrédients qui serviront à retrouver la recette.'}</p><input id="fi" type="search" placeholder="Filtrer la liste" aria-label="Filtrer la liste" style="margin-bottom:12px"><div class="choix" id="ci">${tous.map(i => `<label data-n="${h(M.norm(i))}"><input type="checkbox" value="${h(i)}" ${deja.includes(i) ? 'checked' : ''}><span>${h(i)}${compter ? ` <small>${n[i]}</small>` : ''}</span></label>`).join('')}</div>${compter ? '' : '<p class="aide" id="nv" hidden><button id="ajoutIng"></button></p>'}<div class="fin"><button data-r="vide">Aucun</button><button class="fort" data-r="ok">Appliquer</button></div>`, d => {
    const f = $('#fi', d), maj = () => { sel = $$('#ci input:checked', d).map(i => i.value); }; d.onchange = maj; maj();
    f.oninput = () => { const q = M.norm(f.value.trim()); $$('#ci label', d).forEach(l => { l.hidden = !!q && !l.dataset.n.includes(q); });
      if (!compter) { const nv = $('#nv', d), ex = $$('#ci label', d).some(l => l.dataset.n === q); nv.hidden = !q || ex; $('#ajoutIng', d).textContent = `Ajouter « ${f.value.trim()} »`; } };
    if (!compter) $('#ajoutIng', d).onclick = () => { const v = f.value.trim(), nom = v[0].toUpperCase() + v.slice(1); $('#ci', d).insertAdjacentHTML('afterbegin', `<label data-n="${h(M.norm(nom))}"><input type="checkbox" value="${h(nom)}" checked><span>${h(nom)}</span></label>`); f.value = ''; f.oninput(); maj(); };
  });
  return r === 'ok' ? sel : r === 'vide' ? [] : null;
}

/* ---------- fiche ---------- */
function pageFiche(id) {
  const r = trouve(id);
  if (!r) { vue.innerHTML = `<p class="vide">Cette recette n’est plus dans le livre.</p><p style="text-align:center"><a class="btn" href="#/">Voir toutes les recettes</a></p>`; return; }
  document.title = r.titre + ' – La Planque';
  const T = r.temps || {}, meta = [['Pour', pour(r.personnes)], ['Préparation', T.prep], ['Repos', T.repos], ['Cuisson', T.cuisson], ['Total', T.total]].filter(m => m[1]);
  vue.innerHTML = `<p class="retour"><a href="#/" id="ret">Retour aux recettes</a></p><article class="fiche">
  ${r.statut === 'test' ? `<div class="bandeau"><span><b>À tester.</b> ${admin ? 'Une fois la recette essayée et approuvée, validez-la.' : 'Elle sera validée après essai.'}</span>${admin ? '<button class="ok" id="valide">Valider la recette</button>' : ''}</div>` : ''}
  <h1>${h(r.titre)}</h1>${r.sousTitre ? `<p class="sous">${h(r.sousTitre)}</p>` : ''}
  <ul class="meta">${meta.map(m => `<li><b>${m[0]}</b> ${h(m[1])}</li>`).join('')}<li><b>Type</b> ${h(r.types.join(', '))}</li></ul>
  <div class="actions"><button class="fort" id="imprime">Imprimer</button><button id="pdf">PDF</button><button id="partage">Partager</button>${admin ? `<button id="phAj">Ajouter une photo</button><a class="btn" href="#/modifier/${r.id}">Modifier</a>${r.statut === 'ok' ? '<button id="retest">Remettre à tester</button>' : ''}<button class="danger" id="suppr">Supprimer</button>` : ''}</div>
  ${r.photos.length ? `<div class="photos">${r.photos.map(p => balise(p, r.titre)).join('')}</div>` : ''}
  ${r.intro ? texte(r.intro) : ''}
  ${r.ingredients ? `<h2>Ingrédients</h2>${texte(r.ingredients, true)}` : ''}${r.recette ? `<h2>Recette</h2>${texte(r.recette)}` : ''}${r.astuces ? `<h2>Astuces et variantes</h2>${texte(r.astuces)}` : ''}
  ${r.proposePar ? `<p class="pied">Proposée par ${h(r.proposePar)}</p>` : ''}${r.par ? `<p class="pied">Dernière modification par ${h(r.par)}, le ${new Date(r.maj).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</p>` : ''}</article>`;
  const papier = { titre: r.titre, sous: r.sousTitre, meta, intro: r.intro, ingredients: r.ingredients, recette: r.recette, astuces: r.astuces, _photo: r.photos[0] };
  $('#imprime').onclick = e => sortPapier(e.target, papier, true); $('#pdf').onclick = e => sortPapier(e.target, papier, false); photosPage();
  $('#partage').onclick = async () => { const d = { title: r.titre, text: r.titre, url: location.href }; try { if (navigator.share) await navigator.share(d); else { await navigator.clipboard.writeText(d.url); avis('Lien copié'); } } catch (e) { if (e.name !== 'AbortError') avis('Le partage n’a pas fonctionné'); } };
  if (!admin) return;
  $('#phAj').onclick = async e => {
    const b = e.target, l = await prendPhotos(); if (!l.length) return;
    avecBouton(b, 'Envoi de la photo…', async () => { const n = []; for (const x of l) n.push(await publiePhoto(x.url));
      await publie('', d => { const x = d.recettes.find(y => y.id === id); if (!x) throw err('Cette recette a été supprimée entre-temps.'); x.photos = n.concat(x.photos); x.maj = new Date().toISOString(); x.par = admin.nom; });
      avis(`${l.length > 1 ? 'Photos ajoutées' : 'Photo ajoutée'} : ${poids(l.reduce((s, x) => s + x.apres, 0))} au lieu de ${poids(l.reduce((s, x) => s + x.avant, 0))}`); if (location.hash === '#/r/' + id) pageFiche(id); });
  };
  const statut = (b, s, m) => avecBouton(b, 'Enregistrement…', async () => { await publie(`${s === 'ok' ? 'valide' : 'remet à tester'} « ${r.titre} »`, d => { const x = d.recettes.find(y => y.id === id); if (!x) throw err('Cette recette a été supprimée entre-temps.'); x.statut = s; x.maj = new Date().toISOString(); x.par = admin.nom; }); avis(m); if (location.hash === '#/r/' + id) pageFiche(id); });
  if ($('#valide')) $('#valide').onclick = e => statut(e.target, 'ok', 'Recette validée');
  if ($('#retest')) $('#retest').onclick = e => statut(e.target, 'test', 'Recette remise à tester');
  $('#suppr').onclick = async e => {
    const b = e.target; if (!await demande('Supprimer cette recette ?', `« ${r.titre} » disparaîtra du livre pour toute la famille. Vous pourrez la récupérer dans la corbeille, sous « Gérer ».`, 'Supprimer', 'danger')) return;
    avecBouton(b, 'Suppression…', async () => { await publie(`supprime « ${r.titre} »`, d => { const i = d.recettes.findIndex(x => x.id === id); if (i < 0) return; const [x] = d.recettes.splice(i, 1); x.maj = new Date().toISOString(); x.par = admin.nom; d.corbeille.unshift(x); d.corbeille = d.corbeille.slice(0, 50); }); avis('Recette supprimée'); location.hash = '#/'; });
  };
}
/* ---------- papier : un PDF d'une feuille A4, à imprimer, enregistrer ou envoyer ---------- */
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1), MOBILE = IOS || /Android/.test(navigator.userAgent);
async function photoPapier(nom) { // JPEG ordinaire, en octets, avec ses dimensions
  const i = await chargeImage(nom.startsWith('data:') ? nom : await photo(nom)), u = reduit(i, 1000, .82), w = i.naturalWidth, H = i.naturalHeight; return { octets: C.oct(u.split(',')[1]), l: w, h: H };
}
async function pageImage(blob, n, echelle) { // une page du PDF en image, pour l'aperçu et l'impression sur ordinateur
  const pdfjs = await import(new URL('lib/pdf.min.js', URL_DATA).href); pdfjs.GlobalWorkerOptions.workerSrc = new URL('lib/pdf.worker.min.js', URL_DATA).href;
  const doc = await pdfjs.getDocument({ data: await blob.arrayBuffer() }).promise, o = [];
  for (let i = 1; i <= Math.min(n, doc.numPages); i++) { const p = await doc.getPage(i), v = p.getViewport({ scale: echelle }), c = document.createElement('canvas'); c.width = v.width; c.height = v.height; await p.render({ canvas: c, canvasContext: c.getContext('2d'), viewport: v }).promise; o.push(c); }
  return o;
}
async function sortPapier(b, o, imprimer) {
  if (occupe) return; occupe = true; const avant = b.textContent; b.disabled = true; b.textContent = 'Préparation…';
  const fin = () => { occupe = false; if (b.isConnected) { b.disabled = false; b.textContent = avant; } };
  try {
    await script('papier.js'); const { _photo, ...x } = o;
    if (_photo) try { x.photo = await Promise.race([photoPapier(_photo), new Promise((r, k) => setTimeout(k, 6000))]); } catch (e) {} // sans réseau, la fiche sort sans photo
    const r = await window.fabriquePdf(x), nom = (o.titre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'recette') + '.pdf', f = new File([r.blob], nom, { type: 'application/pdf' });
    if (MOBILE) { fin(); await donnePapier(f, r.pages, imprimer); return; }
    if (imprimer) await imprimeImages(await pageImage(r.blob, r.pages, 2.8)); else { telecharge(f); avis('PDF enregistré dans vos téléchargements'); }
  } catch (e) { console.error(e); await alerte('Le document n’a pas pu être préparé', e.code !== undefined ? e.message : 'Vérifiez la connexion, puis réessayez.'); } finally { fin(); }
}
function telecharge(f) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
async function imprimeImages(l) {
  const z = document.createElement('div'); z.id = 'papier'; for (const c of l) { const i = new Image(); i.src = c.toDataURL('image/png'); await i.decode().catch(() => 0); z.append(i); }
  const st = document.createElement('style'); st.textContent = '@page{size:A4;margin:0}'; document.head.append(st); document.body.append(z); document.body.classList.add('papier');
  const ote = () => { z.remove(); st.remove(); document.body.classList.remove('papier'); }; addEventListener('afterprint', () => setTimeout(ote, 500), { once: true }); window.print(); setTimeout(ote, 120000);
}
/* Le menu de partage ne s'ouvre que sur un appui direct : d'où l'aperçu avec son bouton. */
async function donnePapier(f, pages, imprimer) {
  const partage = navigator.canShare && navigator.canShare({ files: [f] });
  await dialogue(`<h2>${imprimer ? 'Imprimer' : 'PDF'}</h2><div id="apercu" class="apercu"><p class="aide">Aperçu en préparation…</p></div><p>${!partage ? 'Ouvrez le document, puis imprimez-le ou enregistrez-le.' : imprimer ? `Touchez le bouton, puis « Imprimer » dans le menu qui s’ouvre${IOS ? ' (faites défiler la liste vers le bas)' : ''}.` : IOS ? 'Touchez le bouton, puis « Enregistrer dans Fichiers », ou choisissez à qui l’envoyer.' : 'Enregistrez le fichier ou choisissez à qui l’envoyer.'}</p><div class="fin"><button data-r="">Fermer</button>${partage && !IOS ? '<button type="button" id="enr">Enregistrer</button>' : ''}<button type="button" class="fort" id="sort">${!partage ? 'Ouvrir le PDF' : imprimer ? 'Imprimer' : IOS ? 'Enregistrer ou envoyer' : 'Envoyer'}</button></div>`, d => {
    pageImage(f, 1, 1.3).then(([c]) => { const a = $('#apercu', d); if (a) { a.replaceChildren(c); c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Aperçu de la page'); } }, () => { const a = $('#apercu', d); if (a) a.hidden = true; });
    if ($('#enr', d)) $('#enr', d).onclick = () => telecharge(f);
    $('#sort', d).onclick = () => { if (partage) navigator.share({ files: [f] }).catch(e => { if (e.name !== 'AbortError') { avis('Le menu de partage ne s’est pas ouvert'); } }); else location.href = URL.createObjectURL(f); };
  });
}

/* ---------- carnet ---------- */
function pageCarnet(id) {
  const c = id && D.carnet.find(x => x.id === id);
  if (!c) { vue.innerHTML = `<div class="page"><h1>Carnet</h1><div class="portes">${D.carnet.map(x => `<a class="porte" style="text-decoration:none" href="#/carnet/${x.id}"><b>${h(x.titre)}</b><span>${h((x.texte.match(/^## .*/gm) || []).map(l => l.slice(3)).slice(0, 5).join(', '))}</span></a>`).join('')}</div></div>`; return; }
  document.title = c.titre + ' – La Planque';
  let t = c.texte;
  if (id === 'saisons') { // le mois en cours d'abord
    const m = new Date().toLocaleDateString('fr-FR', { month: 'long' }), b = t.split(/\n(?=\*\*)/), i = b.findIndex(x => M.norm(x).startsWith('**' + M.norm(m) + '**'));
    if (i > 0) t = '## En ce moment\n' + b[i] + '\n## Toute l’année\n' + b.slice(1).join('\n');
  }
  vue.innerHTML = `<p class="retour"><a href="#/carnet">Retour au carnet</a></p><article class="fiche"><h1>${h(c.titre)}</h1><div class="actions"><button class="fort" id="imprime">Imprimer</button><button id="pdf">PDF</button>${admin ? `<a class="btn" href="#/carnet-modifier/${id}">Modifier</a>` : ''}</div>${texte(t)}</article>`;
  $('#imprime').onclick = e => sortPapier(e.target, { titre: c.titre, texte: t }, true); $('#pdf').onclick = e => sortPapier(e.target, { titre: c.titre, texte: t }, false);
}
function pageCarnetModif(id) {
  const c = D.carnet.find(x => x.id === id); if (!c || !admin) { location.hash = '#/carnet'; return; }
  vue.innerHTML = `<div class="page"><h1>Modifier « ${h(c.titre)} »</h1><div class="champ"><label for="ct">Texte</label><textarea id="ct" rows="22">${h(c.texte)}</textarea><p class="aide">« ## » en début de ligne fait un titre, « - » une puce, et **deux étoiles** mettent en gras.</p></div><div class="barre-form"><a class="btn" href="#/carnet/${id}">Annuler</a><button class="fort" id="cok">Enregistrer</button></div></div>`;
  const avant = c.texte;
  $('#cok').onclick = e => avecBouton(e.target, 'Enregistrement…', async () => { const v = $('#ct').value.trim(); await publie(`modifie le carnet « ${c.titre} »`, d => { const x = d.carnet.find(y => y.id === id); if (x.texte !== avant) throw err('Cette page vient d’être modifiée par quelqu’un d’autre. Copiez votre texte, rouvrez la page, puis reportez vos changements.'); x.texte = v; }); avis('Carnet enregistré'); location.hash = '#/carnet/' + id; });
}

/* ---------- ajout : lecture des fichiers ---------- */
const script = u => new Promise((ok, ko) => { if ($(`script[src="${u}"]`)) return ok(); const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = () => { s.remove(); ko(err('L’outil de lecture n’a pas pu être chargé. Vérifiez la connexion, puis réessayez.')); }; document.head.append(s); });
const chargeImage = f => new Promise((ok, ko) => { const u = typeof f === 'string' ? f : URL.createObjectURL(f), i = new Image(); i.onload = () => { if (typeof f !== 'string') setTimeout(() => URL.revokeObjectURL(u), 4000); ok(i); }; i.onerror = () => ko(err('Cette image ne peut pas être ouverte. Essayez avec une photo JPEG ou une capture d’écran.')); i.src = u; });
function reduit(img, max, q) {
  const w = img.naturalWidth || img.width, H = img.naturalHeight || img.height, k = Math.min(1, max / Math.max(w, H)), c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(H * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q || .78);
}
/* Photo de recette : 1000 points de large et 150 Ko au plus ; la réécriture efface aussi le lieu de prise de vue. */
function allege(img) { let u; for (const [m, q] of [[1000, .76], [1000, .66], [900, .6], [800, .55], [700, .5]]) { u = reduit(img, m, q); if (u.length * .75 < 150000) break; } return u; }
const poids = o => o > 1e6 ? (o / 1e6).toFixed(1).replace('.', ',') + ' Mo' : Math.max(1, Math.round(o / 1000)) + ' Ko';
async function allegeFichiers(f) { const o = []; for (const x of f) try { const url = allege(await chargeImage(x)); o.push({ url, avant: x.size, apres: Math.round(url.split(',')[1].length * .75) }); } catch (e) { await alerte('Photo illisible', e.message); } return o; }
async function prendPhotos() {
  let f = []; await dialogue(`<h2>Ajouter une photo</h2><div class="portes"><label class="porte"><b>Prendre une photo</b><span>Avec l’appareil du téléphone</span><input type="file" accept="image/*" capture="environment"></label><label class="porte"><b>Choisir dans mes photos</b><span>Une ou plusieurs</span><input type="file" accept="image/*" multiple></label></div><p class="aide">La photo est allégée avant l’envoi.</p><div class="fin"><button data-r="">Annuler</button></div>`, d => { d.onchange = e => { f = [...e.target.files]; d.onchange = null; d.close(); }; });
  return allegeFichiers(f);
}
function pourLecture(img) { // gris, taille adaptée, et captures en mode sombre inversées
  const w = img.naturalWidth || img.width, H = img.naturalHeight || img.height, k = Math.min(w < 700 ? 2.4 : w < 1000 ? 1.8 : 1, 4200 / Math.max(w, H)), c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(H * k); const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height);
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data; let s = 0;
  for (let i = 0; i < p.length; i += 4) { const g = p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11; p[i] = g; s += g; }
  const inv = s / (p.length / 4) < 100;
  for (let i = 0; i < p.length; i += 4) { const g = inv ? 255 - p[i] : p[i]; p[i] = p[i + 1] = p[i + 2] = g; }
  x.putImageData(d, 0, 0); return c;
}
let lecteur = null;
/* Cherche la gouttière entre deux colonnes, même penchée : une bande sans aucun mot, du bas de la page jusqu'à la hauteur « haut ». */
function gouttiere(d, W) {
  const m = []; (d.blocks || []).forEach(b => (b.paragraphs || []).forEach(p => p.lines.forEach(l => l.words.forEach(w => { if (w.confidence > 45 && /[a-zà-ÿœ0-9]/i.test(w.text)) m.push({ a: w.bbox.x0, b: w.bbox.x1, y: (w.bbox.y0 + w.bbox.y1) / 2, h: w.bbox.y1 - w.bbox.y0, t: w.bbox.y0 }); }))));
  if (m.length < 30) return null;
  const hm = m.map(w => w.h).sort((a, b) => a - b)[Math.floor(m.length * .35)], y1b = Math.max(...m.map(w => w.y)), lignes = []; let y0 = Math.min(...m.map(w => w.t));
  d.blocks.forEach(b => b.paragraphs.forEach(p => p.lines.forEach(l => { const t = l.words.map(w => w.bbox.y1 - w.bbox.y0).sort((a, b) => a - b); if (l.confidence > 30 && t.length > 1 && l.text.replace(/[^a-zà-ÿœ]/gi, '').length > 5 && l.bbox.y0 < y0 + (y1b - y0) * .4) lignes.push({ y: l.words.map(w => w.bbox.y1).sort((a, b) => a - b)[t.length >> 1], h: l.bbox.y0, r: t[t.length >> 1] / hm }); })));
  const grand = lignes.filter(l => l.r > 1.4).sort((a, b) => a.h - b.h)[0]; if (grand) y0 = grand.y; // le titre peut enjamber les colonnes
  const y1 = Math.max(...m.map(w => w.y)), rangs = l => new Set(l.map(w => Math.round(w.y / hm / 1.5))).size;
  for (let k = 0; k <= 12; k++) {
    const haut = y0 - 1 + (y1 - y0) * k * .05, c = m.filter(w => w.t >= haut); if (c.length < 24) break; let top = null;
    for (let s = -.2; s <= .2001; s += .01) {
      const q = c.map(w => [w.a - s * w.y, w.b - s * w.y]).sort((a, b) => a[0] - b[0]); let fin = q[0][1];
      for (const [a, b] of q) { const g = a - fin; if (g > hm * .95 && (!top || g > top.g)) { const x = (a + fin) / 2, G = c.filter(w => w.b - s * w.y <= x), D = c.filter(w => w.b - s * w.y > x); if (rangs(G) >= 6 && rangs(D) >= 6 && G.length >= 10 && D.length >= 10) top = { g, x, s, haut }; } fin = Math.max(fin, b); }
    }
    if (top) { // remonte jusque sous le titre si presque aucun mot ne barre la gouttière
      const u = m.filter(w => w.t >= y0 - 1 && w.t < top.haut), barre = u.filter(w => { const X = top.x + top.s * w.y; return w.a < X - hm * .5 && w.b > X + hm * .5; }).length;
      if (barre <= Math.max(2, u.length * .25)) top.haut = y0; return top;
    }
  }
  return null;
}
function colonne(c, g, gauche) { // garde un seul côté de la gouttière, sur fond clair
  const o = document.createElement('canvas'); o.width = c.width; o.height = c.height; const x = o.getContext('2d'), X = y => g.x + g.s * y, B = gauche ? 0 : c.width;
  x.fillStyle = '#d8d8d8'; x.fillRect(0, 0, o.width, o.height); x.beginPath(); x.moveTo(X(g.haut), g.haut); x.lineTo(X(c.height), c.height); x.lineTo(B, c.height); x.lineTo(B, g.haut); x.closePath(); x.clip(); x.drawImage(c, 0, 0); return o;
}
/* Remet en forme ce que le lecteur a vu : le plus gros texte devient le titre, les lignes illisibles sont écartées. */
function remetEnForme(d) {
  const L = []; (d.blocks || []).forEach(b => (b.paragraphs || []).forEach(p => { if (p.fin) L.push({ vide: true, fin: true }); p.lines.forEach(l => { const t = l.text.trim(); if (t) L.push({ t, c: l.confidence, h: l.bbox.y1 - l.bbox.y0, y: l.bbox.y0, x: l.bbox.x0 }); }); L.push({ vide: true }); }));
  const lettres = t => (t.match(/[a-zà-ÿœ]/gi) || []).length, bon = L.filter(l => l.vide || (l.c >= 35 && lettres(l.t) >= l.t.replace(/\s/g, '').length * .45) || /^\d+ ?[a-z]/i.test(l.t)), txt = bon.filter(l => !l.vide); if (!txt.length) return d.text || '';
  const med = txt.map(l => l.h).sort((a, b) => a - b)[txt.length >> 1], bas = Math.max(...txt.map(l => l.y));
  const cand = txt.filter(l => lettres(l.t) >= 4 && l.c >= 55 && l.t.length < 80 && l.y < bas * .5 && l.h > med * 1.25).sort((a, b) => b.h - a.h)[0]; let titre = '';
  if (cand) { const i = bon.indexOf(cand); let a = i, z = i; const pareil = l => l && !l.vide && l.h > cand.h * .8 && l.h > med * 1.25; while (pareil(bon[z + 1])) z++; while (pareil(bon[a - 1])) a--;
    titre = corrige(bon.slice(a, z + 1).map(l => l.t).join(' ')).replace(/[\s|_~«»*.,;:-]+$/, ''); bon.splice(a, z - a + 1); for (let k = a - 1; k >= 0; k--) if (!bon[k].vide && bon[k].t.length < 40 && bon[k].t === bon[k].t.toUpperCase()) bon.splice(k, 1); }
  return (titre ? 'Titre : ' + titre + '\n' : '') + corrige(bon.map(l => l.fin ? '—' : l.vide ? '' : l.t).join('\n'));
}
const corrige = t => t.replace(/fieur/g, 'fleur').replace(/ouffi(?=[ée])/g, 'ouffl').replace(/^1!(?= )/gm, '1').replace(/^[|Il](?= [a-zà-ÿœ])/gm, '1').replace(/ [|](?= (?:cuill|pinc|verre|tasse|c\.))/g, ' 1').replace(/(\d) ?[ç@](?= de? )/g, '$1 g').replace(/(\d) ci (?=d)/g, '$1 cl ').replace(/(\d) (?:om|cn)\b/g, '$1 cm').replace(/\bc ?\. ?à ?c ?\./g, 'c. à c.').replace(/\bc ?\. ?à ?s ?\./g, 'c. à s.').replace(/^(\d)(?=c\.)/gm, '$1 ').replace(/ +[‘|}\]"_~;]+$/gm, '').replace(/\n{3,}/g, '\n\n');
async function ocr(canevas, suivi) {
  await script('lib/tesseract.min.js');
  const b = new URL('lib/', URL_DATA).href;
  if (!lecteur) lecteur = await Tesseract.createWorker('fra', 1, { workerPath: b + 'worker.min.js', corePath: b + 'tesseract-core-simd-lstm.wasm.js', langPath: b.replace(/\/$/, ''), workerBlobURL: false, logger: m => { if (m.status === 'recognizing text' && lecteur && lecteur.suivi) lecteur.suivi(m.progress); } });
  const lis = async (c, a, z) => { lecteur.suivi = p => suivi(a + p * (z - a)); return (await lecteur.recognize(c, {}, { text: true, blocks: true })).data; };
  const d = await lis(canevas, 0, .4), g = gouttiere(d, canevas.width); if (!g) return remetEnForme(d);
  const G = await lis(colonne(canevas, g, true), .4, .7), E = await lis(colonne(canevas, g, false), .7, 1);
  const tete = (d.blocks || []).map(b => ({ ...b, paragraphs: b.paragraphs.map(p => ({ ...p, lines: p.lines.filter(l => (l.bbox.y0 + l.bbox.y1) / 2 <= g.haut) })) }));
  return remetEnForme({ blocks: [...tete, ...(G.blocks || []), { paragraphs: [{ lines: [], fin: true }] }, ...(E.blocks || [])], text: G.text + '\n' + E.text });
}
/* Cadrage : une page à la fois, sans les photos voisines. Rend un canevas, ou null si on renonce. */
async function cadre(img, i, n) {
  let c = document.createElement('canvas'); { const w = img.naturalWidth || img.width, H = img.naturalHeight || img.height, k = Math.min(1, 4000 / Math.max(w, H)); c.width = w * k; c.height = H * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); }
  let z = [0, 0, 1, 1];
  const r = await dialogue(`<h2>Cadrez la recette${n > 1 ? ` (${i + 1} sur ${n})` : ''}</h2><p style="margin:0 0 10px">Tirez les coins pour ne garder que le texte de la recette : une seule page, sans les photos.</p><div class="cadreur"><div class="toile"><div class="zone"><i data-c="0"></i><i data-c="1"></i><i data-c="2"></i><i data-c="3"></i></div></div></div><div class="fin"><button data-r="">Annuler</button><button type="button" id="tourne">Pivoter</button><button class="fort" data-r="ok">${i + 1 < n ? 'Suivante' : 'Lire'}</button></div>`, d => {
    const toile = $('.toile', d), zone = $('.zone', d);
    const pose = () => { zone.style.left = z[0] * 100 + '%'; zone.style.top = z[1] * 100 + '%'; zone.style.width = (z[2] - z[0]) * 100 + '%'; zone.style.height = (z[3] - z[1]) * 100 + '%'; };
    const met = () => { $$('canvas', toile).forEach(x => x.remove()); toile.prepend(c); toile.style.aspectRatio = c.width + '/' + c.height; toile.style.width = `min(100%, ${(56 * c.width / c.height).toFixed(2)}dvh)`; pose(); }; met();
    $('#tourne', d).onclick = () => { const t = document.createElement('canvas'); t.width = c.height; t.height = c.width; const x = t.getContext('2d'); x.translate(t.width, 0); x.rotate(Math.PI / 2); x.drawImage(c, 0, 0); c = t; z = [0, 0, 1, 1]; met(); };
    let g = null; const borne = v => Math.max(0, Math.min(1, v));
    zone.onpointerdown = e => { e.preventDefault(); const q = e.target.dataset.c; g = { q: q === undefined ? -1 : +q, x: e.clientX, y: e.clientY, z: z.slice() }; zone.setPointerCapture(e.pointerId); };
    zone.onpointermove = e => { if (!g) return; const b = toile.getBoundingClientRect(), dx = (e.clientX - g.x) / b.width, dy = (e.clientY - g.y) / b.height, o = g.z, m = .08;
      if (g.q < 0) { const x = Math.max(-o[0], Math.min(1 - o[2], dx)), y = Math.max(-o[1], Math.min(1 - o[3], dy)); z = [o[0] + x, o[1] + y, o[2] + x, o[3] + y]; }
      else { if (g.q % 2 === 0) z[0] = Math.min(borne(o[0] + dx), o[2] - m); else z[2] = Math.max(borne(o[2] + dx), o[0] + m); if (g.q < 2) z[1] = Math.min(borne(o[1] + dy), o[3] - m); else z[3] = Math.max(borne(o[3] + dy), o[1] + m); }
      pose(); };
    zone.onpointerup = zone.onpointercancel = () => { g = null; };
  });
  if (r !== 'ok') return null;
  const o = document.createElement('canvas'), x = Math.round(z[0] * c.width), y = Math.round(z[1] * c.height); o.width = Math.round((z[2] - z[0]) * c.width); o.height = Math.round((z[3] - z[1]) * c.height); o.getContext('2d').drawImage(c, -x, -y); return o;
}
async function lisImages(fichiers, suivi) {
  const pages = [], t = []; for (let i = 0; i < fichiers.length; i++) { const c = await cadre(await chargeImage(fichiers[i]), i, fichiers.length); if (!c) throw err('', 'annule'); pages.push(c); }
  for (let i = 0; i < pages.length; i++) { const m = `Lecture de l’image ${i + 1} sur ${pages.length}`; suivi(m, i / pages.length); t.push(await ocr(pourLecture(pages[i]), p => suivi(m, (i + p) / pages.length))); }
  return { texte: t.join('\n'), apercus: pages.map(c => reduit(c, 1700, .68)), photos: [] };
}
async function lisWord(f) {
  await script('lib/mammoth.browser.min.js'); const buf = await f.arrayBuffer(); let t;
  try { t = (await mammoth.extractRawText({ arrayBuffer: buf })).value; } catch (e) { throw err('Ce fichier Word ne peut pas être lu. S’il est au format .doc, enregistrez-le en .docx.'); }
  const im = []; 
  try { await mammoth.convertToHtml({ arrayBuffer: buf }, { convertImage: mammoth.images.imgElement(async i => { if (im.length < 4) { const b = await i.read('base64'); if (b.length > 20000) im.push(`data:${i.contentType};base64,${b}`); } return { src: '' }; }) }); } catch (e) {}
  const photos = []; for (const u of im) try { photos.push(allege(await chargeImage(u))); } catch (e) {}
  return { texte: t.replace(/\n\n/g, '\n'), apercus: [], photos };
}
async function lisPdf(f, suivi) {
  let pdfjs; try { pdfjs = await import(new URL('lib/pdf.min.js', URL_DATA).href); } catch (e) { throw err('L’outil de lecture des PDF n’a pas pu être chargé. Vérifiez la connexion, puis réessayez.'); }
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('lib/pdf.worker.min.js', URL_DATA).href;
  let doc; try { doc = await pdfjs.getDocument({ data: await f.arrayBuffer() }).promise; } catch (e) { throw err('Ce PDF ne peut pas être ouvert (fichier protégé ou abîmé).'); }
  const n = Math.min(doc.numPages, 8); let t = '', apercus = [], blanches = [];
  for (let i = 1; i <= n; i++) {
    suivi(`Lecture de la page ${i} sur ${n}`, (i - 1) / n); const pg = await doc.getPage(i), c = await pg.getTextContent();
    let s = '', y = null; c.items.forEach(it => { if (it.str === undefined) return; const ny = it.transform[5]; if (y !== null && Math.abs(ny - y) > 3 && !s.endsWith('\n')) s += '\n'; s += it.str; y = ny; if (it.hasEOL && !s.endsWith('\n')) s += '\n'; });
    if (s.replace(/\s/g, '').length < 40) blanches.push(i); else t += s + '\n';
  }
  if (t.length < 150) for (const [m, i] of blanches.entries()) { // document scanné : lecture des pages comme des images
    const pg = await doc.getPage(i), v = pg.getViewport({ scale: 2.4 }), k = document.createElement('canvas'), dit = p => suivi(`Lecture de la page ${i} sur ${n}`, (m + p) / blanches.length);
    k.width = v.width; k.height = v.height; dit(0); await pg.render({ canvas: k, canvasContext: k.getContext('2d'), viewport: v }).promise;
    apercus.push(reduit(k, 1400, .72)); t += await ocr(pourLecture(k), dit) + '\n';
  }
  return { texte: t, apercus, photos: [] };
}
function pageAjouter() {
  if (!admin && !propose()) { location.hash = '#/gerer'; return; }
  const b = lit(BROUILLON), envois = admin ? [] : lit(ENVOIS, []);
  vue.innerHTML = `<div class="page"><h1>${admin ? 'Ajouter' : 'Proposer'} une recette</h1>${admin ? (nbProp ? `<p><a class="btn" href="#/propositions">Voir les propositions reçues (${nbProp})</a></p>` : '') : '<p>Envoyez une recette sous la forme qui vous arrange. Elle rejoindra le livre une fois relue par un administrateur.</p>'}<div id="etat"></div>
  ${b && b.titre ? `<div class="bandeau"><span>Un brouillon vous attend : <b>${h(b.titre)}</b></span><span><button id="brOui">Reprendre</button> <button class="nu" id="brNon">Effacer</button></span></div>` : ''}
  <div class="portes">
  <label class="porte"><b>Captures d’écran ou photos</b><span>Vous cadrez chaque image avant la lecture</span><input type="file" id="fImg" accept="image/*" multiple></label>
  <label class="porte"><b>Fichier Word ou PDF</b><span>Une recette par fichier</span><input type="file" id="fDoc" accept=".docx,.pdf,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"></label>
  <button class="porte" id="colle"><b>Coller un texte</b><span>Copié d’un site ou d’un message</span></button>
  <button class="porte" id="main"><b>Écrire à la main</b><span>Une fiche vide à remplir</span></button></div>
  ${admin ? '' : `${envois.length ? `<h2>Mes propositions</h2><ul class="lignes">${envois.map(e => { const r = D.recettes.find(x => x.prop === e.id); return `<li style="padding:10px 0;border-bottom:1px solid var(--trait)"><b>${r ? `<a style="all:unset;cursor:pointer;text-decoration:underline" href="#/r/${h(r.id)}">${h(r.titre)}</a>` : h(e.titre)}</b><small>${r ? (r.statut === 'ok' ? 'Dans le livre' : 'Dans le livre, à tester') : 'Envoyée'} le ${new Date(r ? r.maj : e.le).toLocaleDateString('fr-FR')}</small></li>`; }).join('')}</ul>` : ''}</div>`}${admin ? `<h2>Une image difficile à lire ?</h2><p>Pour une photo de magazine, une page en colonnes ou une recette manuscrite, passez par Claude : copiez la consigne, collez-la dans Claude avec l’image, puis rapportez sa réponse ici avec « Coller un texte ».</p><button id="consigne">Copier la consigne</button></div>` : ''}`;
  const etat = (m, p) => { $('#etat').innerHTML = `<div class="bandeau" style="display:block"><p style="margin:0 0 8px">${h(m)}…</p><progress max="1" value="${p || 0}"></progress></div>`; };
  const traite = async f => {
    if (occupe) return; occupe = true; $$('.porte input,.porte').forEach(x => { x.disabled = true; }); etat('Ouverture', 0); $('#etat').scrollIntoView({ block: 'center' });
    try { const r = await f(etat); if (location.hash !== '#/ajouter') return; if (r.texte.replace(/\s/g, '').length < 20) { if (!admin && r.apercus.length) { brouillon = { ...neuve(), _apercus: r.apercus, _illisible: true }; location.hash = '#/nouvelle'; return; } throw err('Aucun texte lisible n’a été trouvé. Essayez avec une image plus nette' + (admin ? ', ou passez par Claude.' : ', ou collez le texte.')); } depuisTexte(r); }
    catch (e) { if (e.code === 'annule') { if (location.hash === '#/ajouter') pageAjouter(); return; } console.error(e); if (location.hash === '#/ajouter') { pageAjouter(); $('#etat').innerHTML = `<div class="erreur">${h(e.code === undefined && !/[éèà’]/.test(e.message) ? 'La lecture a échoué. Réessayez, ou passez par « Coller un texte ».' : e.message)}</div>`; } } finally { occupe = false; }
  };
  $('#fImg').onchange = e => { const f = [...e.target.files]; if (f.length) traite(s => lisImages(f, s)); };
  $('#fDoc').onchange = e => { const f = e.target.files[0]; if (!f) return; traite(async s => /\.pdf$/i.test(f.name) || f.type === 'application/pdf' ? lisPdf(f, s) : /\.docx$/i.test(f.name) ? lisWord(f) : /\.txt$/i.test(f.name) ? { texte: await f.text(), apercus: [], photos: [] } : Promise.reject(err('Ce type de fichier n’est pas pris en charge. Utilisez un fichier .docx ou .pdf (un ancien .doc se réenregistre en .docx).'))); };
  $('#colle').onclick = async () => { let v = ''; const r = await dialogue(`<h2>Coller un texte</h2><textarea id="ctx" rows="12" placeholder="Titre, ingrédients, préparation…" aria-label="Texte de la recette"></textarea><div class="fin"><button data-r="">Annuler</button><button class="fort" data-r="ok">Continuer</button></div>`, d => { const t = $('#ctx', d); t.oninput = () => { v = t.value; }; t.focus(); }); if (r === 'ok' && v.trim()) depuisTexte({ texte: v, apercus: [], photos: [] }); };
  $('#main').onclick = () => { brouillon = neuve(); location.hash = '#/nouvelle'; };
  if ($('#consigne')) $('#consigne').onclick = async () => { try { await navigator.clipboard.writeText(M.CONSIGNE); avis('Consigne copiée'); } catch (e) { dialogue(`<h2>Consigne à copier</h2><textarea rows="14">${h(M.CONSIGNE)}</textarea><div class="fin"><button class="fort" data-r="ok">Fermer</button></div>`); } };
  if ($('#brOui')) { $('#brOui').onclick = () => { brouillon = b; location.hash = '#/nouvelle'; }; $('#brNon').onclick = () => { ecrit(BROUILLON, null); pageAjouter(); }; }
}
const neuve = () => ({ id: '', titre: '', sousTitre: '', types: [], principaux: [], personnes: '', temps: {}, intro: '', ingredients: '', recette: '', astuces: '', photos: [], statut: 'test' });
function depuisTexte(s) {
  const l = M.lireTexte(s.texte), r = Object.assign(neuve(), { titre: l.titre, sousTitre: l.sousTitre, types: l.types, personnes: l.personnes, temps: l.temps, intro: l.intro, ingredients: l.ingredients, recette: l.recette, astuces: l.astuces, photos: s.photos || [] });
  r.principaux = M.ingredientsPrincipaux(r); r._lu = s.texte.trim(); r._apercus = s.apercus || []; r._plusieurs = l.plusieurs; Object.assign(r, s.suite); brouillon = r;
  if (location.hash === '#/nouvelle') pageForm(); else location.hash = '#/nouvelle';
}

/* ---------- formulaire ---------- */
function pageForm(id) {
  const prop = !admin && !id && propose();
  if (!admin && !prop) { location.hash = '#/gerer'; return; }
  const orig = id ? trouve(id) : null; if (id && !orig) { location.hash = '#/'; return; }
  const r = orig ? JSON.parse(JSON.stringify(orig)) : (brouillon || lit(BROUILLON) || neuve()), majOrig = orig ? orig.maj : null;
  let photos = r.photos.slice(), principaux = r.principaux.slice(), ingTouche = !!orig, envoye = false;
  const champ = (k, l, v, o = '') => `<div class="champ"><label for="f-${k}">${l}</label><input id="f-${k}" value="${h(v)}" ${o}></div>`;
  const zone = (k, l, v, n, a) => `<div class="champ"><label for="f-${k}">${l}</label><textarea id="f-${k}" rows="${Math.min(22, Math.max(n, (v || '').split('\n').reduce((s, x) => s + 1 + Math.floor(x.length / 46), 0) + 1))}">${h(v)}</textarea>${a ? `<p class="aide">${a}</p>` : ''}</div>`;
  vue.innerHTML = `<form class="page" id="form"><h1>${id ? 'Modifier la recette' : prop ? 'Votre proposition' : r._prop ? 'Recette proposée' : 'Nouvelle recette'}</h1>
  ${r._prop ? `<div class="bandeau"><span>Proposée par <b>${h(r._par)}</b>${r._mot ? ` : « ${h(r._mot)} »` : ''}</span></div>` : ''}${r._illisible ? '<div class="bandeau"><span>Le texte de l’image n’a pas pu être lu. Donnez au moins un titre : l’image sera envoyée avec votre proposition.</span></div>' : ''}
  ${r._plusieurs ? '<div class="bandeau"><span>Ce document contient plusieurs recettes. Seule la première a été reprise.</span></div>' : ''}
  ${r._lu || (r._apercus || []).length ? `<details><summary>Vérifier avec l’original</summary>${(r._apercus || []).map((a, i) => `<img src="${a}" alt="Image importée ${i + 1}"><button type="button" class="nu" data-ap="${i}">Garder cette image comme photo</button>`).join('')}${(r._apercus || []).length ? `<div class="actions"><button type="button" id="recadre">Recadrer et relire</button>${admin ? '<button type="button" id="parClaude">Faire lire par Claude</button>' : ''}</div>` : ''}<p class="aide">Texte lu. Vous pouvez le corriger, puis relancer le tri entre ingrédients et étapes.</p><textarea id="lu" rows="10" aria-label="Texte lu">${h(r._lu || '')}</textarea><button type="button" id="relire" style="margin-top:8px">Refaire le tri</button></details>` : ''}
  ${champ('titre', 'Titre', r.titre, 'required autocomplete="off"')}${champ('sous', 'Sous-titre', r.sousTitre, 'autocomplete="off"')}
  <fieldset class="champ"><legend>Type de plat</legend><div class="choix" id="f-types">${M.TYPES.map(t => `<label><input type="checkbox" value="${h(t)}" ${r.types.includes(t) ? 'checked' : ''}><span>${h(t)}</span></label>`).join('')}</div></fieldset>
  <div class="deux">${champ('pers', 'Personnes', r.personnes)}${champ('prep', 'Préparation', r.temps.prep || '')}${champ('repos', 'Repos', r.temps.repos || '')}${champ('cuisson', 'Cuisson', r.temps.cuisson || '')}${champ('total', 'Temps total', r.temps.total || '')}</div>
  ${zone('intro', 'Introduction', r.intro, 2)}${zone('ing', 'Ingrédients', r.ingredients, 6, 'Un par ligne. Une ligne finie par « : » devient un sous-titre.')}
  <div class="champ"><label id="lp">Ingrédients principaux, pour la recherche</label><p id="pp" style="margin:0 0 8px"></p><button type="button" id="choixP" aria-describedby="lp">Choisir</button></div>
  ${zone('rec', 'Recette', r.recette, 8, 'Une étape par ligne.')}${zone('ast', 'Astuces et variantes', r.astuces, 3)}
  <div class="champ"><label id="lph">Photos</label><div class="vignettes" id="vig"></div><button type="button" id="f-photo">Ajouter une photo</button></div>
  ${prop ? zone('mot', 'Un mot pour les administrateurs (facultatif)', r._mot || '', 2) : `<fieldset class="champ"><legend>État</legend><div class="choix"><label><input type="radio" name="st" value="test" ${r.statut === 'test' ? 'checked' : ''}><span>À tester</span></label><label><input type="radio" name="st" value="ok" ${r.statut === 'ok' ? 'checked' : ''}><span>Validée</span></label></div></fieldset>`}
  <div class="barre-form"><button type="button" id="annule">Annuler</button><button class="fort" id="ok">${prop ? 'Envoyer la proposition' : r._prop ? 'Ajouter au livre' : 'Enregistrer'}</button></div></form>`;
  const v = k => $('#f-' + k).value.replace(/\r/g, '').split('\n').map(l => l.trimEnd()).join('\n').trim();
  const lis = () => ({ titre: v('titre'), sousTitre: v('sous'), types: $$('#f-types input:checked').map(i => i.value), principaux, personnes: v('pers'), temps: Object.fromEntries([['prep', v('prep')], ['repos', v('repos')], ['cuisson', v('cuisson')], ['total', v('total')]].filter(x => x[1])), intro: v('intro'), ingredients: v('ing').split('\n').map(l => l.replace(/^[-•] ?/, '')).join('\n'), recette: v('rec'), astuces: v('ast'), photos, statut: prop ? 'test' : $('input[name=st]:checked').value });
  const dessP = () => { $('#pp').textContent = principaux.join(', ') || 'Aucun pour l’instant'; };
  const dessV = () => { $('#vig').innerHTML = photos.map((p, i) => `<figure>${balise(p, 'Photo ' + (i + 1))}<button type="button" data-x="${i}">Retirer</button></figure>`).join(''); photosPage(); };
  const suite = () => ({ _lu: r._lu, _prop: r._prop, _par: r._par, _illisible: r._illisible, _mot: prop ? v('mot') : r._mot });
  dessP(); dessV();
  let t; const memo = () => { if (id) return; clearTimeout(t); t = setTimeout(() => { if (envoye || !$('#form')) return; const x = { ...neuve(), ...lis(), ...suite() }; brouillon = { ...x, _apercus: r._apercus }; if (r._prop) return; if (!ecrit(BROUILLON, x)) ecrit(BROUILLON, { ...x, photos: [] }); }, 500); };
  const auto = () => { if (!ingTouche) { const x = lis(); principaux = M.ingredientsPrincipaux(x); dessP(); } };
  $('#form').oninput = e => { if (e.target.id === 'f-ing' || e.target.id === 'f-titre') auto(); memo(); };
  memo();
  $('#vig').onclick = e => { const b = e.target.closest('[data-x]'); if (b) { photos.splice(+b.dataset.x, 1); dessV(); memo(); } };
  $('#f-photo').onclick = async () => { const l = await prendPhotos(); if (!l.length) return; photos.push(...l.map(x => x.url)); dessV(); memo(); };
  $('#choixP').onclick = async () => { const x = await choisitIngredients(principaux, false); if (x) { principaux = x; ingTouche = true; dessP(); memo(); } };
  $$('[data-ap]').forEach(b => { b.onclick = async () => { photos.push(allege(await chargeImage(r._apercus[+b.dataset.ap]))); dessV(); memo(); avis('Image ajoutée aux photos'); }; });
  if ($('#relire')) $('#relire').onclick = async () => { if (await demande('Refaire le tri ?', 'Le contenu de la fiche sera remplacé à partir du texte lu.', 'Refaire le tri')) { const { _lu, _illisible, ...reste } = suite(); depuisTexte({ texte: $('#lu').value, apercus: r._apercus, photos, suite: reste }); } };
  const repart = (texte, apercus) => { const { _lu, _illisible, ...reste } = suite(); depuisTexte({ texte, apercus, photos, suite: reste }); };
  if ($('#recadre')) $('#recadre').onclick = e => avecBouton(e.target, 'Lecture…', async () => {
    const b = e.target; let x; try { x = await lisImages(r._apercus, (m, p) => { b.textContent = `Lecture… ${Math.round(p * 100)} %`; }); } catch (z) { if (z.code === 'annule') return; throw err('La lecture a échoué. Réessayez, ou passez par Claude.'); }
    if (!$('#form')) return; if (x.texte.replace(/\s/g, '').length < 20) throw err('Aucun texte lisible dans cette zone. Essayez un autre cadrage.');
    repart(x.texte, r._apercus); avis('Fiche remplie à nouveau');
  });
  if ($('#parClaude')) $('#parClaude').onclick = async () => {
    let v = ''; const q = await dialogue(`<h2>Faire lire par Claude</h2><p><b>1.</b> Envoyez l’image à l’appli Claude. La consigne est copiée en même temps : collez-la dans le message.</p><button type="button" id="versClaude">Envoyer l’image à Claude</button><p style="margin-top:18px"><b>2.</b> Copiez la réponse de Claude et collez-la ici.</p><textarea id="rep" rows="7" aria-label="Réponse de Claude"></textarea><div class="fin"><button data-r="">Annuler</button><button class="fort" data-r="ok">Remplir la fiche</button></div>`, d => {
      $('#rep', d).oninput = z => { v = z.target.value; };
      const f = r._apercus.map((a, i) => new File([C.oct(a.split(',')[1])], `recette-${i + 1}.jpg`, TYPE_IMG));
      $('#versClaude', d).onclick = () => {
        const copie = navigator.clipboard ? navigator.clipboard.writeText(M.CONSIGNE).then(() => true, () => false) : Promise.resolve(false);
        if (navigator.canShare && navigator.canShare({ files: f })) navigator.share({ files: f }).catch(() => 0);
        else f.forEach(x => { const a = document.createElement('a'); a.href = URL.createObjectURL(x); a.download = x.name; a.click(); });
        copie.then(o => { $('#versClaude', d).textContent = o ? 'Consigne copiée. Renvoyer l’image' : 'Renvoyer l’image'; if (!o) $('#versClaude', d).insertAdjacentHTML('afterend', `<textarea rows="5" readonly aria-label="Consigne à copier">${h(M.CONSIGNE)}</textarea>`); });
      };
    });
    if (q === 'ok' && v.trim() && $('#form')) { repart(v, r._apercus); avis('Fiche remplie à nouveau'); }
  };
  $('#annule').onclick = async () => { if (!id && (v('titre') || v('ing')) && !await demande('Abandonner cette recette ?', r._prop ? 'La proposition restera dans la liste. Vos corrections seront effacées.' : 'Ce que vous avez saisi sera effacé.', 'Abandonner', 'danger')) return; envoye = true; if (!id) { brouillon = null; if (!r._prop) ecrit(BROUILLON, null); } location.hash = id ? '#/r/' + id : r._prop ? '#/propositions' : '#/ajouter'; };
  $('#form').onsubmit = async e => {
    e.preventDefault(); const x = lis(), b = $('#ok');
    if (!x.titre) { $('#f-titre').focus(); return; }
    if (!prop && !x.types.length) { await alerte('Il manque le type de plat', 'Choisissez au moins un type : il sert à retrouver la recette.'); $('#f-types').scrollIntoView({ block: 'center' }); return; }
    const jumelle = !id && D.recettes.find(y => M.norm(y.titre) === M.norm(x.titre)); if (jumelle && !await demande('Une recette porte déjà ce titre', `« ${jumelle.titre} » est déjà dans le livre. ${prop ? 'Envoyer' : 'Ajouter'} celle-ci quand même ?`, prop ? 'Envoyer quand même' : 'Ajouter quand même')) return;
    if (prop) { avecBouton(b, 'Envoi…', async () => {
      const id = await envoieProposition(x, r); envoye = true; brouillon = null; ecrit(BROUILLON, null); ecrit(ENVOIS, [{ id, titre: x.titre, le: new Date().toISOString() }, ...lit(ENVOIS, [])].slice(0, 30));
      location.hash = '#/ajouter'; setTimeout(() => previens(x.titre), 60);
    }); return; }
    avecBouton(b, 'Enregistrement…', async () => {
      const base = M.norm(x.titre).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'recette'; let nid = id || base;
      for (let i = 0; i < photos.length; i++) if (photos[i].startsWith('data:')) { b.textContent = 'Envoi des photos…'; photos[i] = await publiePhoto(photos[i]); }
      b.textContent = 'Enregistrement…'; let ecrase = false;
      const change = d => {
        const n = { ...x, photos: photos.slice(), maj: new Date().toISOString(), par: admin.nom };
        if (id) { const i = d.recettes.findIndex(y => y.id === id); if (i < 0) throw err('Cette recette a été supprimée entre-temps. Récupérez-la dans la corbeille avant de la modifier.'); if (d.recettes[i].maj !== majOrig && !ecrase) throw err(d.recettes[i].par || 'Quelqu’un', 'conflit'); d.recettes[i] = { ...d.recettes[i], ...n }; }
        else { if (r._prop && d.recettes.concat(d.corbeille).some(y => y.prop === r._prop)) throw err('Cette proposition vient d’être traitée par l’autre administrateur.'); const pris = new Set(d.recettes.concat(d.corbeille).map(y => y.id)); nid = base; let k = 2; while (pris.has(nid)) nid = base + '-' + k++; d.recettes.push({ id: nid, rubrique: '', ...n, ...(r._prop ? { prop: r._prop, proposePar: r._par } : {}) }); }
      };
      const msg = `${id ? 'modifie' : 'ajoute'} « ${x.titre} »`;
      try { await publie(msg, change); } catch (e2) { if (e2.code !== 'conflit') throw e2; if (!await demande('Recette modifiée entre-temps', `${e2.message} a enregistré des changements pendant que vous écriviez. Remplacer par votre version ?`, 'Remplacer')) return; ecrase = true; await publie(msg, change); }
      envoye = true; if (!id) { brouillon = null; if (!r._prop) ecrit(BROUILLON, null); }
      if (r._prop) { nbProp = Math.max(0, nbProp - 1); majNav(); retireProposition(r._prop).catch(() => 0); }
      avis('Recette enregistrée. La famille la verra d’ici une à deux minutes.'); location.hash = '#/r/' + nid;
    });
  };
}

/* ---------- propositions de la famille : un dépôt séparé, dont la clé n'ouvre rien d'autre ---------- */
const ENVOIS = 'planque.envois', propose = () => !!(D && moi && !moi.admin && D.boite), IMG_OK = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
async function boite(chemin, opt) {
  try { return await gh(chemin, opt, D.boite); }
  catch (e) { if ([401, 403, 404].includes(e.code)) throw err(moi.admin ? 'La boîte aux propositions ne répond plus : sa clé a sans doute expiré. Remplacez-la dans « Gérer », puis « Propositions ».' : 'La boîte aux propositions est fermée pour le moment. Prévenez un administrateur : votre recette reste en brouillon ici.', e.code); throw e; }
}
async function envoieProposition(x, r) {
  const reduits = []; for (const a of (r._apercus || []).slice(0, 8)) reduits.push(reduit(await chargeImage(a), 1700, .6));
  const kid = D.clePhoto, id = Date.now().toString(36) + '-' + [...C.hasard(6)].map(o => o.toString(36).padStart(2, '0')).join('') + '.' + kid;
  const t = await C.fermeJ(C.oct(D.clesPhotos[kid]), { recette: { ...x, photos: x.photos.slice(0, 6) }, apercus: reduits, lu: (r._lu || '').slice(0, 30000), mot: $('#f-mot') ? $('#f-mot').value.trim().slice(0, 1000) : '', par: moi.nom, le: new Date().toISOString() });
  for (let essai = 0; ; essai++) try { await boite('/contents/propositions/' + id + '.bin', { method: 'PUT', body: JSON.stringify({ message: 'Proposition', content: t }) }); return id; }
  catch (e) { if ((e.code === 409 || e.code === 422) && essai < 4) { await new Promise(k => setTimeout(k, 500 + 500 * essai)); continue; } throw e; }
}
async function previens(titre) {
  const r = await dialogue(`<h2>Proposition envoyée</h2><p>Merci ! « ${h(titre)} » attend la relecture d’un administrateur.</p><p>L’appli ne les alerte pas quand elle est fermée : vous pouvez les prévenir par message.</p><div class="fin"><button data-r="">Fermer</button><button class="fort" data-r="ok">Les prévenir</button></div>`);
  if (r !== 'ok') return; const m = `Je viens de proposer une recette pour La Planque : « ${titre} ». ${adresse()}`;
  try { if (navigator.share) await navigator.share({ text: m }); else { await navigator.clipboard.writeText(m); avis('Message copié'); } } catch (e) { if (e.name !== 'AbortError') avis('Le partage n’a pas fonctionné'); }
}
async function listeProps() {
  let l; try { l = await gh('/contents/propositions', {}, D.boite); } catch (e) { if (e.code !== 404) return boite('/contents/propositions'); await boite(''); return []; } // dossier absent : la boîte est vide
  const faites = new Set(D.recettes.concat(D.corbeille).map(r => r.prop).filter(Boolean));
  return l.filter(f => /\.bin$/.test(f.name)).map(f => ({ id: f.name.slice(0, -4), sha: f.sha })).filter(f => { if (!faites.has(f.id)) return true; retireProposition(f.id, f.sha).catch(() => 0); return false; });
}
async function retireProposition(id, sha) {
  const c = '/contents/propositions/' + id + '.bin'; if (!sha) sha = (await boite(c)).sha;
  await boite(c, { method: 'DELETE', body: JSON.stringify({ message: 'Proposition traitée', sha }) });
}
async function compteProps() {
  if (!admin || !D.boite) { nbProp = 0; majNav(); return; }
  try { const n = (await listeProps()).length; if (n !== nbProp) { nbProp = n; majNav(); if (!location.hash.replace(/^#\/?/, '') && document.activeElement !== $('#q')) pageListe(); } } catch (e) {}
}
async function lisProposition(f) {
  const k = D.clesPhotos[f.id.split('.')[1]]; if (!k) throw new Error('clé');
  const b = await boite('/git/blobs/' + f.sha), p = await C.ouvreJ(C.oct(k), b.content), r = p.recette || {}, t = x => typeof x === 'string' ? x.slice(0, 30000) : '';
  const o = neuve(); for (const c of ['titre', 'sousTitre', 'personnes', 'intro', 'ingredients', 'recette', 'astuces']) o[c] = t(r[c]);
  for (const c of ['prep', 'repos', 'cuisson', 'total']) if (r.temps && t(r.temps[c])) o.temps[c] = t(r.temps[c]);
  o.types = M.TYPES.filter(x => (r.types || []).includes(x)); o.principaux = (r.principaux || []).map(t).filter(Boolean).slice(0, 20); o.photos = (r.photos || []).filter(x => IMG_OK.test(x));
  return Object.assign(o, { _prop: f.id, _sha: f.sha, _par: t(p.par), _mot: t(p.mot), _lu: t(p.lu), _le: t(p.le), _apercus: (p.apercus || []).filter(x => IMG_OK.test(x)) });
}
async function pagePropositions() {
  if (!admin) { location.hash = '#/gerer'; return; } if (!D.boite) { location.hash = '#/boite'; return; }
  const tete = '<p class="retour"><a href="#/gerer">Retour</a></p><h1>Recettes proposées</h1>';
  vue.innerHTML = `<div class="page">${tete}<p class="attente">Ouverture de la boîte…</p></div>`;
  let l = [], rate = 0; try { for (const f of await listeProps()) try { l.push(await lisProposition(f)); } catch (e) { if (e.code !== undefined) throw e; rate++; } }
  catch (e) { if (location.hash === '#/propositions') $('.attente').outerHTML = `<div class="erreur">${h(e.message)}</div><a class="btn" href="#/boite">Régler la boîte</a>`; return; }
  nbProp = l.length; majNav(); if (location.hash !== '#/propositions') return;
  vue.innerHTML = `<div class="page">${tete}${l.length ? `<ul class="acces">${l.map((r, i) => `<li style="display:flex;gap:14px"><div style="flex:1;min-width:0"><b>${h(r.titre)}</b><small>Par ${h(r._par)}, le ${new Date(r._le).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</small>${r._mot ? `<p style="margin:8px 0 0">« ${h(r._mot)} »</p>` : ''}<div class="actions"><button class="fort" data-e="${i}">Examiner</button><button class="danger" data-f="${i}">Refuser</button></div></div>${r.photos[0] || r._apercus[0] ? `<img src="${r.photos[0] || r._apercus[0]}" alt="" style="width:84px;height:84px;object-fit:cover;border-radius:8px;flex:none">` : ''}</li>`).join('')}</ul><p class="aide">En ouvrant une proposition, vous pouvez la corriger, puis choisir de l’ajouter « À tester » ou « Validée ».</p>` : '<p>Aucune proposition en attente.</p>'}${rate ? `<p class="aide">${rate} envoi${rate > 1 ? 's' : ''} illisible${rate > 1 ? 's' : ''} dans la boîte.</p>` : ''}<p><a href="#/boite">Réglages de la boîte</a></p></div>`;
  $$('[data-e]').forEach(b => { b.onclick = () => { brouillon = l[+b.dataset.e]; location.hash = '#/nouvelle'; }; });
  $$('[data-f]').forEach(b => { b.onclick = async () => { const r = l[+b.dataset.f]; if (!await demande('Refuser cette proposition ?', `« ${r.titre} » sera effacée de la boîte. ${r._par} n’en sera pas averti par l’appli.`, 'Refuser', 'danger')) return; avecBouton(b, 'Un instant…', async () => { await retireProposition(r._prop, r._sha); avis('Proposition effacée'); await pagePropositions(); }); }; });
}
function pageBoite() {
  if (!admin) { location.hash = '#/gerer'; return; }
  const compte = admin.depot.split('/')[0], nom = admin.depot.split('/')[1] + '-propositions', ouverte = !!D.boite;
  vue.innerHTML = `<div class="page"><p class="retour"><a href="#/gerer">Retour</a></p><h1>Boîte aux propositions</h1>
  <p>${ouverte ? `Elle est ouverte, dans le dépôt <code>${h(D.boite.depot)}</code>. La famille voit l’onglet « Proposer ».` : 'Une fois la boîte ouverte, chaque personne autorisée voit un onglet « Proposer ». À régler une seule fois, pour toute la famille.'}</p>
  <h2>${ouverte ? 'Remplacer la clé' : 'Ouvrir la boîte'}</h2><ol class="etapes">${ouverte ? '' : `<li>Sur un ordinateur, <a href="https://github.com/new?name=${encodeURIComponent(nom)}&visibility=private" target="_blank" rel="noopener">créez un nouveau dépôt</a> nommé <code>${h(nom)}</code>, en visibilité <b>Private</b>. Laissez-le vide.</li>`}
  <li><a href="https://github.com/settings/personal-access-tokens/new?name=${encodeURIComponent('Planque propositions')}&contents=write" target="_blank" rel="noopener">Créez une clé GitHub</a> nommée « Planque propositions ».</li><li>Dans « Repository access », prenez « Only select repositories », puis <b>uniquement</b> <code>${h(ouverte ? D.boite.depot.split('/')[1] : nom)}</code>, surtout pas celui du livre.</li><li>Dans « Permissions », vérifiez que « Contents » est sur « Read and write ».</li><li>Créez la clé et collez-la ici.</li></ol>
  <form id="fb"><div class="champ"><label for="bd">Dépôt des propositions</label><input id="bd" required value="${h(ouverte ? D.boite.depot : compte + '/' + nom)}" autocapitalize="off" spellcheck="false"></div><div class="champ"><label for="bc">Clé de la boîte</label><input id="bc" type="password" required autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="github_pat_…"><p class="aide">Elle est partagée, chiffrée, avec les personnes autorisées pour qu’elles puissent envoyer. Elle ne doit donc donner accès qu’à cette boîte.</p></div><div id="be"></div><button class="fort" id="bb">${ouverte ? 'Remplacer la clé' : 'Ouvrir la boîte'}</button></form>
  ${ouverte ? '<h2>Fermer la boîte</h2><p>L’onglet « Proposer » disparaîtra pour la famille.</p><button class="danger" id="bf">Fermer la boîte</button>' : ''}</div>`;
  $('#fb').onsubmit = async e => {
    e.preventDefault(); if (occupe) return; occupe = true; const b = $('#bb'), avant = b.textContent, a = { depot: $('#bd').value.trim().replace(/^https:\/\/github\.com\//, '').replace(/\/$/, ''), cle: $('#bc').value.trim() }; b.disabled = true; b.textContent = 'Vérification…'; $('#be').innerHTML = '';
    try {
      if (!/^[\w.-]+\/[\w.-]+$/.test(a.depot)) throw err('Indiquez le dépôt sous la forme compte/depot.');
      if (a.depot.toLowerCase() === admin.depot.toLowerCase()) throw err('Ce dépôt est celui du livre. Il en faut un autre, réservé aux propositions.');
      if (a.cle === admin.cle) throw err('C’est votre clé d’administrateur. Créez une clé à part : celle-ci sera partagée avec la famille.');
      try { await gh('', {}, a); const f = '/contents/propositions/essai-' + Date.now().toString(36) + '.txt', x = await gh(f, { method: 'PUT', body: JSON.stringify({ message: 'Essai', content: btoa('essai') }) }, a); await gh(f, { method: 'DELETE', body: JSON.stringify({ message: 'Essai', sha: x.content.sha }) }, a); }
      catch (x) { throw x.code === 401 ? err('Cette clé est refusée par GitHub. Vérifiez que vous l’avez copiée en entier.') : x; }
      await publie('', d => { d.boite = a; }); avis('La boîte est ouverte. La famille verra l’onglet d’ici une à deux minutes.'); pageBoite(); compteProps();
    } catch (x) { $('#be').innerHTML = `<div class="erreur">${h(x.message)}</div>`; } finally { occupe = false; if (b.isConnected) { b.disabled = false; b.textContent = avant; } }
  };
  if ($('#bf')) $('#bf').onclick = async e => { const b = e.target; if (!await demande('Fermer la boîte ?', 'La famille ne pourra plus proposer de recettes. Vous pourrez la rouvrir avec une clé.', 'Fermer la boîte', 'danger')) return; avecBouton(b, 'Un instant…', async () => { await publie('', d => { delete d.boite; }); nbProp = 0; majNav(); avis('La boîte est fermée'); pageBoite(); }); };
}

/* ---------- gérer ---------- */
function pageGerer() {
  const quitter = async () => { if (await demande('Fermer le livre sur cet appareil ?', 'Il faudra de nouveau entrer le code pour l’ouvrir.', 'Fermer le livre', 'danger')) oublie(); };
  if (!moi.admin) { vue.innerHTML = `<div class="page"><h1>Bonjour ${h(moi.nom)}</h1><p>Votre accès vous permet de consulter, d’imprimer et de partager les recettes${propose() ? ', et d’en proposer de nouvelles' : ''}.</p><button class="danger" id="deco">Fermer le livre sur cet appareil</button></div>`; $('#deco').onclick = quitter; return; }
  if (!admin) {
    const g = depotDevine();
    vue.innerHTML = `<div class="page"><h1>Bonjour ${h(moi.nom)}</h1><p>Votre code vous reconnaît comme administrateur. Pour modifier le livre depuis cet appareil, collez aussi votre clé GitHub. C’est à faire une seule fois.</p>
    <form id="cx"><div class="champ"><label for="cle">Clé GitHub</label><input id="cle" type="password" required autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="github_pat_…"><p class="aide">Elle reste sur cet appareil et n’est envoyée qu’à GitHub.</p></div>
    <div class="champ" ${g.depot ? 'hidden' : ''}><label for="dep">Dépôt GitHub</label><input id="dep" value="${h(g.depot)}" placeholder="compte/depot" autocapitalize="off" spellcheck="false"></div><div id="cxe"></div><button class="fort" id="cxb">Se connecter</button></form>
    <h2>Créer une clé</h2><ol class="etapes"><li>Sur un ordinateur, ouvrez <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">la page des clés GitHub</a> avec le compte qui possède le dépôt.</li><li>Nommez-la « Planque » suivi de votre prénom et choisissez sa durée.</li><li>Dans « Repository access », prenez « Only select repositories », puis uniquement ce dépôt${g.depot ? ` (<code>${h(g.depot)}</code>)` : ''}.</li><li>Dans « Permissions », ajoutez « Contents » avec « Read and write ».</li><li>Créez la clé et copiez-la ici, dans l’appli ouverte depuis l’écran d’accueil.</li></ol>
    <h2>Cet appareil</h2><button class="danger" id="deco">Fermer le livre sur cet appareil</button></div>`;
    $('#deco').onclick = quitter;
    $('#cx').onsubmit = async e => {
      e.preventDefault(); const b = $('#cxb'), a = { cle: $('#cle').value.trim(), depot: $('#dep').value.trim().replace(/^https:\/\/github\.com\//, '').replace(/\/$/, ''), dossier: g.dossier };
      b.disabled = true; b.textContent = 'Vérification…'; $('#cxe').innerHTML = '';
      try { if (!/^[\w.-]+\/[\w.-]+$/.test(a.depot)) throw err('Indiquez le dépôt sous la forme compte/depot.'); const d = await gh('', {}, a); if (d.permissions && !d.permissions.push) throw err('Cette clé permet de lire mais pas d’écrire. Donnez-lui le droit « Contents : Read and write ».'); const x = await lireDepot(a); ecrit(CLE, a); if (x.env.rev >= rev) { installe(x.env, x); garde(x.env); } else { admin = { ...a, nom: moi.nom }; majNav(); } avis('Vous pouvez modifier le livre'); pageGerer(); }
      catch (x) { $('#cxe').innerHTML = `<div class="erreur">${h(x.message)}</div>`; b.disabled = false; b.textContent = 'Se connecter'; }
    };
    return;
  }
  const tests = D.recettes.filter(r => r.statut === 'test');
  vue.innerHTML = `<div class="page"><h1>Bonjour ${h(admin.nom)}</h1><p><a class="btn fort" href="#/ajouter">Ajouter une recette</a></p>
  <h2>Propositions de la famille</h2>${D.boite ? `<p>${nbProp ? `${nbProp} recette${nbProp > 1 ? 's' : ''} à examiner.` : 'Aucune proposition en attente.'}</p><a class="btn" href="#/propositions">Ouvrir la boîte</a>` : '<p>Permettez à la famille de vous envoyer des recettes depuis l’appli.</p><a class="btn" href="#/boite">Activer les propositions</a>'}
  <h2>À tester</h2>${tests.length ? `<ul class="lignes">${tests.map(ligne).join('')}</ul>` : '<p>Aucune recette en attente.</p>'}
  <h2>Personnes autorisées</h2><p>Chaque personne a son code. Ajoutez, renouvelez ou retirez un accès.</p><a class="btn" href="#/acces">Gérer les accès</a>
  <h2>Corbeille</h2>${D.corbeille.length ? `<p class="aide">Les 50 dernières recettes supprimées.</p><ul class="lignes">${D.corbeille.map(r => `<li style="display:flex;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--trait)"><span class="t"><b>${h(r.titre)}</b><small>Supprimée par ${h(r.par)} le ${new Date(r.maj).toLocaleDateString('fr-FR')}</small></span><button data-res="${h(r.id)}">Récupérer</button></li>`).join('')}</ul>` : '<p>Elle est vide.</p>'}
  <h2>Sauvegarde</h2><p>Le livre compte ${D.recettes.length} recettes. GitHub conserve aussi chaque version enregistrée.</p><button id="sauve">Télécharger le livre</button>
  <h2>Cet appareil</h2><p class="aide" style="margin-bottom:10px">Relié au dépôt <code>${h(admin.depot)}</code></p><button class="danger" id="deco">Fermer le livre sur cet appareil</button></div>`;
  photosPage(true);
  $$('[data-res]').forEach(b => { b.onclick = () => avecBouton(b, 'Un instant…', async () => { const id = b.dataset.res; await publie('récupère une recette', d => { const i = d.corbeille.findIndex(x => x.id === id); if (i < 0) return; const [x] = d.corbeille.splice(i, 1); x.maj = new Date().toISOString(); x.par = admin.nom; d.recettes.push(x); }); avis('Recette remise dans le livre'); pageGerer(); }); });
  $('#sauve').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ ...D, clesPhotos: undefined, clePhoto: undefined, boite: undefined }, null, 1)], { type: 'application/json' })); a.download = 'recettes-planque-' + new Date().toISOString().slice(0, 10) + '.json'; a.click(); };
  $('#deco').onclick = quitter;
}

/* ---------- accès ---------- */
const adresse = () => location.href.split('#')[0].replace(/index\.html$/, '');
async function donneCode(p) {
  const msg = `Voici l’accès au livre de recettes « La Planque ».\n\n1. Ouvrez ${adresse()} (avec Safari sur iPhone, Chrome sur Android).\n2. Ajoutez la page à l’écran d’accueil depuis le menu de partage.\n3. Ouvrez l’appli depuis son icône et entrez votre code : ${p.code}\n\nCe code est personnel.`;
  const r = await dialogue(`<h2>Code de ${h(p.nom)}</h2><p style="font:700 25px/1.2 Titres,sans-serif;letter-spacing:.04em;margin:0 0 10px">${h(p.code)}</p><p>Le message à envoyer contient l’adresse, le code et la marche à suivre.</p><div class="fin"><button data-r="">Fermer</button><button class="fort" data-r="ok">Envoyer l’accès</button></div>`);
  if (r !== 'ok') return; try { if (navigator.share) await navigator.share({ text: msg }); else { await navigator.clipboard.writeText(msg); avis('Message copié'); } } catch (e) { if (e.name !== 'AbortError') dialogue(`<h2>Message à copier</h2><textarea rows="12">${h(msg)}</textarea><div class="fin"><button class="fort" data-r="ok">Fermer</button></div>`); }
}
async function pageAcces() {
  if (!admin) { location.hash = '#/gerer'; return; }
  vue.innerHTML = '<div class="page"><p class="retour"><a href="#/gerer">Retour</a></p><h1>Personnes autorisées</h1><p class="attente">Lecture de la liste…</p></div>';
  let l; try { l = await listeAcces(); } catch (e) { if (location.hash === '#/acces') $('.attente').outerHTML = `<div class="erreur">${h(e.message)}</div>`; return; }
  if (location.hash !== '#/acces') return;
  vue.innerHTML = `<div class="page"><p class="retour"><a href="#/gerer">Retour</a></p><h1>Personnes autorisées</h1>
  <form id="aj" style="display:flex;gap:8px;align-items:flex-end"><div class="champ" style="flex:1;margin:0"><label for="ajn">Prénom</label><input id="ajn" required maxlength="40" autocomplete="off"></div><button class="fort" id="ajb">Ajouter</button></form>
  <ul class="acces">${l.map(p => `<li><div><b>${h(p.nom)}</b><small>${p.admin ? 'Administrateur' : D.boite ? 'Consultation et propositions' : 'Consultation'}${p.id === moi.id ? ', c’est vous' : ''}</small></div><div class="actions"><button data-v="${p.id}">Voir le code</button><button data-n="${p.id}">Nouveau code</button>${p.admin ? '' : `<button class="danger" data-s="${p.id}">Retirer</button>`}</div></li>`).join('')}</ul>
  <p class="aide">Une personne retirée ne verra plus rien de ce qui est publié ensuite, et le livre se ferme sur son appareil dès qu’il se connecte. Elle peut garder ce qu’elle a déjà imprimé ou copié.${D.boite ? ' En cas de désaccord, remplacez aussi la clé de la boîte aux propositions.' : ''}</p></div>`;
  const qui = id => l.find(p => p.id === id), neuf = async env => { const code = C.nouveauCode(); return { code, kek: C.b64(await C.derive(code, env.sel, env.iter)) }; };
  $('#aj').onsubmit = e => { e.preventDefault(); const nom = $('#ajn').value.trim(); if (!nom) return; if (l.some(p => M.norm(p.nom) === M.norm(nom))) { alerte('Ce prénom existe déjà', 'Ajoutez une initiale pour distinguer les deux personnes.'); return; }
    let np; avecBouton($('#ajb'), 'Ajout…', async () => { await publieAcces(async (p, env) => { np = { id: C.b64(C.hasard(6)), nom, admin: false, ...await neuf(env) }; return p.concat(np); }); await pageAcces(); donneCode(np); }); };
  $$('[data-v]').forEach(b => { b.onclick = () => donneCode(qui(b.dataset.v)); });
  $$('[data-n]').forEach(b => { b.onclick = async () => { const p = qui(b.dataset.n); if (!await demande(`Nouveau code pour ${p.nom} ?`, p.id === moi.id ? 'Votre code actuel ne marchera plus. Cet appareil reste ouvert, mais il faudra entrer le nouveau code sur les autres.' : 'L’ancien code ne marchera plus. Il faudra lui envoyer le nouveau.', 'Créer un nouveau code')) return;
    let np; avecBouton(b, 'Un instant…', async () => { await publieAcces(async (x, env) => { const n = await neuf(env); return x.map(y => y.id === p.id ? (np = { ...y, ...n }) : y); }, true); await pageAcces(); donneCode(np); }); }; });
  $$('[data-s]').forEach(b => { b.onclick = async () => { const p = qui(b.dataset.s); if (!await demande(`Retirer l’accès de ${p.nom} ?`, 'Son code ne marchera plus et le livre se fermera sur son appareil.', 'Retirer', 'danger')) return;
    avecBouton(b, 'Un instant…', async () => { await publieAcces(x => x.filter(y => y.id !== p.id), true); avis('Accès retiré'); await pageAcces(); }); }; });
}

/* ---------- navigation ---------- */
const majNav = () => { $('#navAjouter').hidden = !admin && !propose(); $('#navAjouter').textContent = !admin && propose() ? 'Proposer' : nbProp ? `Ajouter (${nbProp})` : 'Ajouter'; $('#lienGerer').hidden = !moi; $('.bas').hidden = !moi; if (moi) $('#lienGerer').textContent = admin || !moi.admin ? moi.nom : 'Gérer'; };
let derniere = null;
function route() {
  if (!D) return;
  const [p, id] = (location.hash.replace(/^#\/?/, '') || '').split('/').map(decodeURIComponent), avant = derniere; derniere = p || '';
  if ($('#dial').open) $('#dial').close();
  document.title = 'La Planque';
  ({ '': pageListe, r: () => pageFiche(id), carnet: () => pageCarnet(id), 'carnet-modifier': () => pageCarnetModif(id), ajouter: pageAjouter, nouvelle: () => pageForm(), modifier: () => pageForm(id), gerer: pageGerer, acces: pageAcces, propositions: pagePropositions, boite: pageBoite }[p || ''] || pageListe)();
  const n = /^carnet/.test(p) ? 'carnet' : /^(ajouter|nouvelle|propositions)$/.test(p) ? 'ajouter' : /^(gerer|acces|boite)$/.test(p) ? '' : 'liste';
  $$('.bas a').forEach(a => { if (a.dataset.n === n) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  if (avant !== null) { if (!p) scrollTo(0, scrollListe); else if (avant !== derniere || p === 'r') { scrollTo(0, 0); vue.focus({ preventScroll: true }); } }
}
addEventListener('scroll', () => { if (derniere === '' && !location.hash.replace(/^#\/?/, '')) scrollListe = scrollY; }, { passive: true });
addEventListener('hashchange', route);
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
majNav(); charge();
let vuLe = Date.now(); document.addEventListener('visibilitychange', () => { if (document.hidden) { vuLe = Date.now(); return; } if (D && !occupe && Date.now() - vuLe > 120000 && !surFormulaire() && !$('#dial').open) charge(); });
if ('serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === 'localhost') navigator.serviceWorker.register('sw.js').catch(() => {});
