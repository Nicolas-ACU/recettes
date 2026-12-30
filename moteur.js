/* Règles partagées : types de plats, ingrédients principaux, lecture d'un texte de recette. */
(function (racine) {
'use strict';

const TYPES = ['Apéro','Entrée','Soupe','Salade','Sandwich','Quiche & bouchées','Œufs','Légumes','Pâtes, riz & céréales',
  'Protéines végétales','Poisson','Viande','Fromage','Dessert','Biscuits & bonbons','Pain & pâtes','Sauces & bases','Boisson'];

const norm = s => (s || '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[’`´]/g, "'")
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/* [nom affiché, motif sur texte sans accents, 'titre' = ne compte que s'il figure dans le titre] */
const ING = [
  ['Abricot','abricots?'],['Agneau','agneau|gigot|souris d.agneau'],['Agrumes','oranges?|clementines?|mandarines?|pamplemousses?'],
  ['Amandes','amandes?|amandes en poudre'],['Ananas','ananas'],['Anchois','anchois'],['Artichaut','artichauts?'],['Asperge','asperges?'],
  ['Aubergine','aubergines?'],['Avocat','avocats?'],['Banane','bananes?'],['Betterave','betteraves?'],['Blettes','blettes?'],
  ['Bœuf','boeuf|steaks? haches?|bavette|paleron|entrecote'],['Boulgour & semoule','boulgours?|boulghour|semoule|couscous'],['Brocoli','brocolis?'],
  ['Cabillaud & morue','cabillaud|morue|lieu noir|colin|haddock'],['Cacahuète','cacahuetes?|arachides?'],['Canard','canards?|foie gras'],['Câpres','capres?','titre'],
  ['Caramel','caramels?','titre'],['Carotte','carottes?'],['Céleri','celeri[- ]rave|celeris?','titre'],['Champignon','champignons?|shii?takes?|cepes?|girolles?|morilles?|pleurotes?|trompettes? de la mort'],
  ['Châtaigne & marron','chataignes?|marrons?'],['Chèvre','chevre|buche de chevre'],['Chocolat','chocolat|cacao'],['Chorizo','chorizo'],
  ['Chou','choux?|pak choi'],['Chou de Bruxelles','choubruxelles'],['Chou-fleur','choufleur'],
  ['Citron','citrons?|limes?|lemon'],['Coing','coings?'],['Comté & gruyère','comte|gruyere|emmental|beaufort|cheddar|gouda'],['Concombre','concombres?'],
  ['Courge & potimarron','courges?|potimarrons?|butternuts?|potirons?|citrouilles?'],['Courgette','courgettes?'],
  ['Crevette','crevettes?|gambas'],['Dattes','dattes?'],['Endive','endives?|chicons?'],['Épinard','epinards?'],['Fenouil','fenouils?'],['Feta','feta'],['Figue','figues?'],
  ['Flocons d’avoine','flocons? d.avoine'],['Fraise','fraises?'],['Framboise & fruits rouges','framboises?|fruits rouges|myrtilles?|groseilles?|fruits des bois'],
  ['Graines de chia','chia'],['Haricots','haricots? (?:blancs?|rouges?|verts?|noirs?|coco)|cocos? de paimpol|cocos? (?:blancs?|plats?)|haricots?'],
  ['Homard & coquillages','homards?|couteaux(?= |$)|moules?(?= de bouchot| marini)|coques'],
  ['Jambon','jambon|speck|bresaola'],['Coco','lait de coco|noix de coco|creme de coco|coco rapee?|coco'],['Lardons','lardons?|lard|pancetta|guanciale|poitrine fumee'],
  ['Lentilles','lentilles?|lentillons?'],['Mangue','mangues?'],['Mascarpone & ricotta','mascarpone|ricotta'],['Miso','miso'],
  ['Mozzarella','moz+arella|burrata'],['Navet','navets?'],['Noisette','noisettes?'],['Noix','noix'],['Noix de cajou','cajou'],['Nouilles','nouilles?|vermicelles?|soba|udon'],
  ['Œufs','oeufs?'],['Oignon','oignons?','titre'],['Olives','olives? (?:vertes?|noires?)|olives?'],['Pain','pain de mie|pain rassis|tranches? de pain|pain perdu|baguettes?|pain de campagne','plat'],
  ['Panais & topinambour','panais|topinambours?'],['Parmesan','parmesan|pecorino'],['Patate douce','patates? douces?'],
  ['Pâtes','spaghettis?|spaghettoni|penne?s?|tagliatelles?|taglion?lini|taglioni|lasagnes?|farfalles?|rigatoni|bucatini|coquillettes?|pap+ardelles?|macaronis?|linguine|pici|ravioles?|raviolis?|gnocchis?|pates fraiches'],
  ['Pêche','peches?|nectarines?'],['Petit épeautre','epeautre'],['Petits pois','petits?[- ]pois'],['Piment','piments?','titre'],['Pistache','pistaches?'],['Poire','poires?'],['Poireau','poireaux?'],
  ['Pois chiches','pois[- ]chiches?'],['Poisson blanc','daurades?|dorades?|lotte|loup|raies?|sole|merlu|poissons? blancs?|flétan|poissons?'],['Poivron','poivrons?'],['Polenta','polenta'],
  ['Pralines','pralines?'],['Pomme','pommes?'],['Pomme de terre','pommes? de terre|patates?'],['Porc','porc|filet mignon|ribs|travers|chair a saucisse'],
  ['Poulet','poulets?|poulets? fermier|volaille|dinde'],['Poulpe & calamar','poulpes?|supions?|calamars?|seiches?|encornets?'],
  ['Quinoa','quinoa'],['Reblochon & fromages de montagne','reblochon|morbier|raclette|maroilles?|tomme'],['Rhubarbe','rhubarbe'],['Riz','riz'],['Roquefort','roquefort|gorgonzola|bleu d.auvergne'],
  ['Saint-Jacques','saint[- ]jacques'],['Saucisse','saucisses?|merguez'],['Saumon','saumons?'],['Seitan','seitan'],['Soja texturé','proteines? texturees?|proteines? de soja'],
  ['Tapioca','tapioca|perles? du japon'],['Thon','thon'],['Tofu','tofu|tempeh'],['Tomate','tomates?'],['Truffe','truffes?','titre'],['Veau','veau'],['Viande hachée','viande hachee|boeuf hache|porc hache'],
  ['Yaourt','yaourts?','titre'],['Fromage frais','fromage frais|philadelphia|st moret|fromage blanc|faisselle'],
  ['Basilic','basilic','titre'],['Gingembre','gingembre','titre'],['Cerise','cerises?'],['Coriandre','coriandre','titre'],['Sésame & tahin','tahin|tahini']
].map(([nom, m, r]) => ({ nom, re: new RegExp('(?:^|[^a-z])(?:' + norm(m) + ')(?![a-z])'), regle: r }));

/* expressions qui contiennent un nom d'ingrédient sans en être */
const LEURRES = [
  /noix de (?:muscade|beurre|margarine)|noisettes? de beurre|(?:une?|1|2|petite|belle) (?:noix|noisette) d[e'] ?(?:beurre|huile|margarine)/g,
  /(?:huiles?|vinaigres?) (?:vegetale |neutre |vierge |extra |d'|de |des |du |la |aux? )*(?:olives?|noix(?: de coco)?|noisettes?|coco|sesame|truffes?|arachides?|cacahuetes?|cidre(?: de pommes?)?|riz|framboises?|citron|pepins? de raisins?)/g,
  /fleurs? d'orangers?|eau de fleur d'oranger|farine de (?:pois[- ]chiches?|riz|chataignes?|mais|sarrasin)|galettes? de riz|feuilles? de riz/g,
  /bouillons? (?:cube )?(?:d'|de |aux? )(?:legumes?|volaille|poulet|boeuf|poissons?|veau|poule)|(?:cubes?|fonds?|fumet) (?:de bouillon )?(?:d'|de )(?:legumes?|volaille|poulet|boeuf|veau|poissons?)|fond de veau/g,
  /sauce (?:de )?(?:poisson|soja|huitres?)|sel de celeri|oignons? nouveaux?|creme de tartre|beurre de cacao|vin de noix|aux yeux|noix de lavage|sucre de coco|sucre semoule|fecules? de [a-z' ]+|graines? [^|]*?(?:courge|potiron|fenouil|coriandre)s?|pates? a choux?|truffes? au chocolat|cocos? (?:blancs?|plats?|rouges?|frais)|haricots? cocos?|sans (?:boeuf|viande|lait|pate|oeufs?)|vin de riz|bouillon cube [a-z' ]+/g,
  /echalotes? bananes?|(?:a la|en) coque|lait de (?:riz|soja|amandes?|noisettes?)|\([^)]*lait de (?:riz|soja|amande)[^)]*\)|creme de riz|vermicelles? (?:de |en )?chocolat|blancs? de poireaux?(?= $)/g
];

function nettoieLeurres(t) {
  let s = ' ' + norm(t) + ' ';
  // la farine de pois chiches, le marron, la truffe… restent repérés par le titre
  LEURRES.forEach(r => { s = s.replace(r, ' '); });
  return s.replace(/tomates?[- ]cerises?/g, 'tomate').replace(/choux?[- ]fleurs?/g, 'choufleur').replace(/choux? de bruxelles/g, 'choubruxelles').replace(/(?:nouilles?|vermicelles?|pates) de riz/g, 'nouilles').replace(/(lait[^(),]*)\([^)]*\)/g, '$1').replace(/noix de coco/g, 'coco').replace(/noix de cajou/g, 'cajou').replace(/noix de (?:saint|st)[- ]jacques/g, 'saint-jacques')
    .replace(/pommes? de terre|\bpdt\b/g, 'patate').replace(/patates? douces?/g, 'PDOUCE').replace(/farines?/g, 'farine')
    .replace(/oignons? rouges?/g, 'oignon').replace(/gousses? de vanille/g, ' ');
}

function ingredientsPrincipaux(rec, max) {
  const titre = nettoieLeurres(rec.titre + ' , ' + (rec.sousTitre || '')).replace(/tomate(?= )(.*) cerises? /, 'tomate$1 ');
  const brutTitre = ' ' + norm(rec.titre + ' , ' + (rec.sousTitre || '')) + ' ';
  const lignes = (rec.ingredients || '').split('\n').filter(l => !/optionnel|facultatif|decor|pour servir|garniture au choix/.test(norm(l))).map(nettoieLeurres);
  const liste = ' ' + lignes.join(' , ') + ' ';
  const out = [];
  for (const g of ING) {
    let dansTitre, dansListe;
    if (g.nom === 'Pomme de terre') { dansTitre = /patate/.test(titre); dansListe = /patate/.test(liste); }
    else if (g.nom === 'Patate douce') { dansTitre = /PDOUCE/.test(titre); dansListe = /PDOUCE/.test(liste); }
    else if (g.nom === 'Coco') { dansTitre = /[^a-z]coco(?!s? de paimpol)(?![a-z])/.test(titre); dansListe = /[^a-z]coco(?!s? de paimpol)(?![a-z])/.test(liste); }
    else { dansTitre = g.re.test(titre); dansListe = g.re.test(liste); }
    if (g.nom === 'Pois chiches' && /pois[- ]chiches?/.test(brutTitre + norm(rec.ingredients))) dansListe = true;
    if (g.nom === 'Pomme' && /pomme d'amour/.test(liste)) dansListe = false;
    if (g.nom === 'Citron' && dansListe && !dansTitre) { // un simple filet de jus ne compte pas
      dansListe = lignes.some(l => g.re.test(l) && /(?:^|[^0-9,.\/])(?:[3-9]|1[0-9]) ?(?:gros |beaux |petits )?(?:citrons?|limes?)/.test(l));
    }
    if (g.nom === 'Œufs' && dansListe && !dansTitre) {
      dansListe = lignes.some(l => { const m = l.match(/(\d+)[^0-9,\/]{0,28}oeufs?/); return m && +m[1] >= 3 && +m[1] < 20; });
    }
    if (g.nom === 'Œufs' && /jaunes? d'oeuf|pates a pates/.test(titre)) dansTitre = true;
    if (g.nom === 'Petits pois' && !dansTitre) dansListe = /petits?[- ]pois/.test(liste);
    if (g.regle === 'titre') dansListe = false;
    if (dansTitre || dansListe) out.push({ nom: g.nom, p: dansTitre ? 0 : 1, pos: dansTitre ? 0 : liste.search(g.re) });
  }
  out.sort((a, b) => a.p - b.p || a.pos - b.pos);
  return out.slice(0, max || 8).map(o => o.nom);
}

function devineTypes(rec) {
  const t = norm(rec.titre + ' ' + (rec.sousTitre || '')), i = nettoieLeurres(rec.ingredients || ''), out = [];
  const a = (x, re) => { if (re.test(t) && !out.includes(x)) out.push(x); };
  a('Soupe', /soupe|veloute|gaspacho|bisque|potage|minestrone/); a('Salade', /salade|taboule|poke/);
  a('Biscuits & bonbons', /biscuit|cookie|sable(?!s? au parm)|financier|madeleine|truffes|meringue|nougat|caramels/);
  a('Dessert', /dessert|gateau(?! de)|tarte au[x]? (?:fr|pom|poi|cit|abr|choc|noix)|mousse|creme|tiramisu|flan|crumble|cheesecake|brownie|fondant|clafoutis|glace|compote|panna|buche|chocolat|mug ?cake/);
  a('Pain & pâtes', /(?:^| )pains?(?! perdu| de genes)|brioche|focaccia|pate a|pate bris|buns?|naan|pita/);
  a('Sauces & bases', /sauce |pesto|mayonnaise|vinaigrette|bechamel|chutney/); a('Boisson', /cocktail|limonade|sirop|smoothie|punch|spritz/);
  a('Sandwich', /sandwich|burger|croque|wrap|bruschetta|tartines?(?: |$)/); a('Quiche & bouchées', /quiche|cake (?:sale|aux? ol)|samos|nems?|feuillete|tourte/);
  a('Pâtes, riz & céréales', /risotto|pates |spaghetti|tagliatel|penne|lasagne|nouille|riz |gnocchi|ravio|pasta/);
  a('Apéro', /apero|houmous|tartinade|tapenade|guacamole|crackers|gougeres|tzatziki/);
  a('Poisson', /saumon|poisson|crevette|gambas|cabillaud|thon |calamar|poulpe|saint[- ]jacques|lotte|daurade/);
  a('Viande', /poulet|boeuf|porc|veau|agneau|canard|dinde|saucisse|filet mignon|magret/);
  a('Protéines végétales', /tofu|seitan|tempeh|lentille|pois chiche|falafel|dahl/); a('Œufs', /omelette|oeufs? |frittata|shakshuka/);
  if (!out.length) {
    if (/sucre/.test(i) && /farine|chocolat|vanille|creme/.test(i) && !/oignon|(?:^| )ail |poivre/.test(i)) out.push('Dessert');
    else if (/poulet|boeuf|porc|veau|agneau|canard|lardon/.test(i)) out.push('Viande');
    else if (/saumon|poisson|crevette|cabillaud/.test(i)) out.push('Poisson');
    else if (/courgette|aubergine|carotte|chou|poireau|champignon|courge|patate|epinard/.test(i)) out.push('Légumes');
  }
  return out.slice(0, 2);
}

/* ---------- Lecture d'un texte brut (capture, Word, PDF, collage, réponse de Claude) ---------- */
const T_ING = /^(?:les |liste des |vos )?ingredients?(?: necessaires| principaux)?(?=$|[ :(]|pour)/;
const T_REC = /^(?:la |les )?(?:recettes?|preparations?|etapes?(?: de (?:la )?preparation)?|instructions?|realisation|methode|deroule|directions?|mode operatoire|progression|marche a suivre)(?: de la recette)?\s*:?$/;
const T_AST = /^(?:les |nos |mon |notre |l'|le )?(?:astuces?|conseils?|variantes?|notes?|remarques?|suggestions?|bon a savoir|le petit plus)(?:[ ,&]*(?:et|du chef|variantes?|astuces?|conseils?|\s))*\s*:?$/;
const T_INT = /^(?:introduction|description|presentation)\s*:?$/;
const T_FIN = /^(?:commentaires?|avis|recettes similaires|vous aimerez aussi|a lire aussi|newsletter|partager cette recette|publicite|mentions legales|voir aussi)\b/;
const BRUIT = /^(?:\d{1,2}[:h]\d{2}(?: ?[a-z%0-9 ]{0,8})?|[\W_]{1,4}|\d{1,3} ?%|[45]g|https?:\/\/\S+|www\.\S+|marmiton|750 ?g|cuisine ?az|cuisine actuelle|journal des femmes|ricardo|instagram|facebook|pinterest|accueil|menu|rechercher|partager|imprimer|enregistrer|j'aime|repondre|suivre|s'abonner|publicite|connexion|voir plus|page \d+(?: ?\/ ?\d+| sur \d+)?)$/;
const UNITE = "(?:k?gr?s?|kilos?|grammes?|m[gl]|c[lL]|dl|l|litres?|c(?:uill[eè]re)?s?\\.? ?(?:à|a) ?\\.?(?:s|c|soupe|caf[ée])\\b\\.?|cas|cac|càc|càs|verres?|tasses?|pots?|sachets?|pinc[ée]es?|gousses?|tranches?|feuilles?|brins?|bottes?|bo[iî]tes?|briques?|branches?|poign[ée]es?|cubes?|filets?|morceaux?|noix)";
const QTE = new RegExp("^(?:environ |± ?)?(?:\\d+(?:[.,/]\\d+)?(?: ?(?:à|-|ou) ?\\d+)?|[½¼¾⅓⅔]|une?|deux|trois|quatre|cinq|six|quelques|un peu d|du |de la |de l'|des |le jus|sel|poivre|huile|beurre)", 'i');
const PUCE = /^\s*(?:[-–—•·●▪◦*¢»>□☐✓©]|e(?= (?:\d|une? ))|o(?= \d))\s*/;

function lireTexte(brut) {
  const r = { titre: '', sousTitre: '', types: [], ingredients: '', recette: '', astuces: '', intro: '', personnes: '', temps: {}, plusieurs: false };
  let lignes = (brut || '').replace(/\r/g, '').replace(/[\u00a0\u202f]/g, ' ').replace(/[\u200b\ufeff]/g, '').split('\n').map(l => l.replace(/[ \t]+/g, ' ').trim());
  const secs = { intro: [], ing: [], rec: [], ast: [] };
  let sec = null, nbIng = 0, clef = false;

  // champs « Clé : valeur » (format demandé à Claude)
  const champs = { titre: 'titre', 'sous-titre': 'sousTitre', 'sous titre': 'sousTitre', types: 'types', type: 'types', personnes: 'personnes', portions: 'personnes',
    'temps de preparation': 'prep', preparation: 'prep', 'temps de repos': 'repos', repos: 'repos', 'temps de cuisson': 'cuisson', cuisson: 'cuisson', 'temps total': 'total', total: 'total' };
  const duree = '((?:\\d+ ?(?:h(?:eures?)?|min(?:utes?|s)?\\.?|mn|jours?)(?: ?(?:et )?\\d{0,2} ?(?:min(?:utes?|s)?|mn)?)?))';
  const lisTemps = l => {
    const n = norm(l); let vu = false;
    [['prep', '(?:temps de )?prep(?:aration|\\.)?'], ['repos', '(?:temps de )?repos'], ['cuisson', '(?:temps de )?cuisson'], ['total', '(?:temps )?total']].forEach(([k, m]) => {
      const x = n.match(new RegExp('(?:^|[^a-z])' + m + ' ?:? ?' + duree)); if (x && !r.temps[k]) { r.temps[k] = x[1].trim(); vu = true; }
    });
    const p = n.match(/(?:pour|personnes? ?:?|portions? ?:?|couverts? ?:?) ?(\d+(?: ?(?:a|-|ou) ?\d+)?)(?: (personnes?|pers\.?|parts?|portions?|gourmands|convives|couverts))?/) || n.match(/(\d+(?: ?(?:a|-) ?\d+)?) (personnes?|pers\.?|parts?|portions?|couverts)/);
    if (p && !r.personnes && (p[2] || /personnes?|portions?|couverts/.test(n))) { r.personnes = p[1].replace(/ ?a ?/, ' à ') + (/part/.test(p[2] || '') ? ' parts' : ''); vu = true; }
    return vu && n.replace(/[^a-z]/g, '').length < 75;
  };

  for (let k = 0; k < lignes.length; k++) {
    let l = lignes[k].replace(/^#+ */, ''); if (!l) { secs[sec || 'intro'].push(''); continue; }
    const nu = l.replace(/\*\*/g, '').trim(), n = norm(nu).replace(/^[^a-z0-9]+/, '');
    if (nu === '—') { secs[sec || 'intro'].push('—'); continue; } // changement de colonne
    if (BRUIT.test(norm(nu))) continue;
    if (T_FIN.test(n) && sec === 'rec') break;
    const kv = n.match(/^([a-z -]{4,22}?) ?: ?(.*)$/);
    if (kv && champs[kv[1]] && sec !== 'rec' && sec !== 'ast' && kv[2]) {
      const c = champs[kv[1]], v = nu.slice(nu.indexOf(':') + 1).trim(), vide = /^(?:-|–|aucune?|non precise|inconnu|\?)\.?$/i.test(norm(v));
      if (!vide) {
        if (c === 'types') { r.types = TYPES.filter(t => norm(v).includes(norm(t))); clef = true; continue; }
        if (c === 'titre' || c === 'sousTitre') { r[c] = v; clef = true; continue; }
        if (c === 'personnes') { r.personnes = v; continue; }
        if (/\d/.test(v) && v.length < 40 && !/(?:prep|cuisson|repos).*(?:prep|cuisson|repos)/.test(n)) { r.temps[c] = v; continue; }
      } else continue;
    }
    if (/^(?:titre|sous[- ]titre|types?|personnes|portions|temps [a-z ]+) ?:$/.test(n)) continue;
    if (T_ING.test(n) && n.length < 60) { nbIng++; if (nbIng > 1 && secs.rec.length) { r.plusieurs = true; break; } sec = 'ing'; lisTemps(nu); 
      const reste = nu.replace(/^[^:]*:?/, '').trim(); if (/:/.test(nu) && reste && QTE.test(reste)) secs.ing.push(...reste.split(/, (?=\d|une? |du |de )/)); continue; }
    if (T_REC.test(n)) { if (sec !== null || r.titre) { sec = 'rec'; } continue; }
    if (T_AST.test(n)) { sec = 'ast'; continue; }
    if (T_INT.test(n)) { sec = 'intro'; continue; }
    if ((sec === null || sec === 'intro' || sec === 'ing') && lisTemps(nu)) continue;
    if (!r.titre && sec === null) { if (n.length > 2 && n.length < 90 && /[a-z]{3}/.test(n)) { r.titre = nu; continue; } }
    secs[sec || 'intro'].push(l);
  }

  // aucun titre « Ingrédients » : on trie ligne à ligne
  const etape = n => secs.intro.findIndex(l => new RegExp('^' + n + ' ?[.)] ?[A-ZÀ-Ý]').test(l));
  let debut1 = nbIng || secs.rec.length ? -1 : etape(1), sans1 = false; if (debut1 < 0 && !nbIng && !secs.rec.length) { debut1 = etape(2); sans1 = debut1 > 0; }
  if (debut1 > 0) { // livres et magazines : pas de titres, mais des étapes numérotées
    const src = secs.intro, STRICT = new RegExp('^(?:\\d+(?:[.,/]\\d+)?|[½¼¾⅓⅔]) ?(?:' + UNITE + '(?![a-z])|[a-zà-ÿœ(])', 'i'); let dans = false, vide = false;
    secs.intro = []; secs.rec = src.slice(debut1);
    src.slice(0, debut1).forEach(l => {
      if (l === '—') { dans = false; vide = true; secs.intro.push(''); return; }
      if (!l) { vide = true; secs[dans ? 'ing' : 'intro'].push(''); return; }
      const s = l.replace(PUCE, '');
      if (STRICT.test(s) && s.length < 60) dans = true; else if (dans && vide && s.length > 42) dans = false;
      secs[dans ? 'ing' : 'intro'].push(l); vide = false;
    });
    if (sans1) { // le « 1. » a été mal lu : la première étape est le dernier paragraphe avant le « 2. »
      const i = secs.intro; while (i.length && !i[i.length - 1]) i.pop(); let k = i.length - 1; while (k > 0 && i[k - 1] && !/^\W*\w{0,2}\.+ ?[A-ZÀ-Ý]/.test(i[k])) k--;
      const e = i.splice(Math.max(k, 0)); if (e.length) { e[0] = e[0].replace(/^\W*\w{0,2}\.+ ?(?=[A-ZÀ-Ý])/, ''); secs.rec = e.concat('', secs.rec); }
    }
  } else if (!nbIng) {
    const src = secs.intro.concat(secs.rec.length ? [] : []); secs.intro = [];
    src.forEach(l => { if (!l || l === '—') return; const s = l.replace(PUCE, '');
      if ((new RegExp('^\\d+(?:[.,/]\\d+)? ?' + UNITE + '(?![a-z])', 'i').test(s) || (QTE.test(s) && s.length < 55 && !/[.!]$/.test(s)) || (PUCE.test(l) && s.length < 60 && !/[.!]$/.test(s))) && !/^\d+[.)] /.test(s)) secs.ing.push(s); else secs.rec.push(l); });
  }
  const recolle = (tab, estIng) => {
    const o = []; let saut = true;
    tab.forEach(l => {
      if (!l || l === '—') { saut = true; return; }
      const puce = PUCE.test(l), s = l.replace(PUCE, '').trim(); if (!s) return;
      const prec = o[o.length - 1];
      const suite = prec && !puce && !/^\d+[.)]? /.test(s) && (estIng ? /^(?:\(|[a-zàâéèêîôûç])/.test(s) && !QTE.test(s) && (!saut || /[(,]$|(?: de| d’| d'| et| ou| à)$/.test(prec))
        : !/[.!?:…]$/.test(prec) && (/^[a-zàâéèêîôûç(«]/.test(s) || (!saut && prec.length > 45)));
      if (suite) o[o.length - 1] = prec.replace(/-$/, '') + (/[a-z]-$/.test(prec) ? '' : ' ') + s; else o.push(s);
      saut = false;
    });
    return o;
  };
  r.intro = recolle(secs.intro).join('\n');
  r.ingredients = recolle(secs.ing, true).join('\n');
  r.recette = recolle(secs.rec).map(l => l.replace(/^(?:\d{1,2}[.)] ?|(?:étape|etape) ?\d+ ?[:.-]? ?)/i, '')).filter(Boolean).join('\n');
  r.astuces = recolle(secs.ast).join('\n');
  r.titre = r.titre.replace(/\*\*/g, '').replace(/^recettes? (?:de |d'|du |des |: ?)/i, m => '').replace(/\s*[|–-]\s*(?:marmiton|750g|cuisine az|journal des femmes).*$/i, '').trim();
  if (r.titre) { const t = r.titre === r.titre.toUpperCase() ? r.titre.toLowerCase() : r.titre; r.titre = t[0].toUpperCase() + t.slice(1); }
  if (!r.types.length) r.types = devineTypes(r);
  return r;
}

const CONSIGNE = `Lis la recette ci-jointe (capture d’écran, photo ou document) et recopie-la en français, sans rien inventer. Si une information manque, laisse la ligne vide. Réponds uniquement avec ce format, sans commentaire :

Titre : 
Sous-titre : 
Types : (un ou deux parmi ${TYPES.join(' ; ')})
Personnes : 
Temps de préparation : 
Temps de repos : 
Temps de cuisson : 
Temps total : 

Introduction

Ingrédients
- un ingrédient par ligne, avec sa quantité

Recette
une étape par ligne

Astuces
`;

const API = { TYPES, INGREDIENTS: ING.map(i => i.nom).sort((a, b) => norm(a).localeCompare(norm(b))), norm, ingredientsPrincipaux, devineTypes, lireTexte, CONSIGNE };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else racine.Moteur = API;
})(typeof self !== 'undefined' ? self : this);
