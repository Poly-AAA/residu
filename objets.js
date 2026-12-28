// Catalogue unique des objets. id : clé utilisée partout. nom : ce que le joueur lit.
export const OBJETS = {
  FER: { nom: 'FER', type: 'matiere', kg: [6, 12], couleur: '#6e4a3c', metal: true, desc: 'Minerai lourd. Sert à réparer.' },
  CUIVRE: { nom: 'CUIVRE', type: 'matiere', kg: [5, 9], couleur: '#b8662f', metal: true, desc: 'Conduit le courant.' },
  CRISTAL: { nom: 'CRISTAL', type: 'matiere', kg: [2, 4], couleur: '#d9c08a', desc: 'Rare et léger.' },
  EAU: { nom: 'EAU', type: 'boisson', kg: 1, couleur: '#5c7f86', desc: 'Va dans la gourde.' },
  ACIER: { nom: 'ACIER', type: 'matiere', kg: 12, dense: 1.3, couleur: '#8d7f72', metal: true, desc: 'Récupéré sur les machines.' },
  CABLE: { nom: 'CÂBLE', type: 'matiere', kg: 2, dense: 0.6, couleur: '#4a3d34', desc: 'Brûle bien, relie tout.' },
  PLAQUE: { nom: 'PLAQUE', type: 'matiere', kg: 10, dense: 1.5, couleur: '#6b4a35', metal: true, desc: 'Blindage plié.' },
  CELLULE: { nom: 'CELLULE', type: 'energie', kg: 4, dense: 0.8, couleur: '#e0b04a', desc: 'Recharge 25 % du robot.' },
  BANDAGE_PROPRE: { nom: 'BANDAGE PROPRE', type: 'soin', kg: 0.2, couleur: '#c4b496', desc: 'Arrête le saignement sans infecter.' },
  BANDAGE_SALE: { nom: 'BANDAGE SALE', type: 'soin', kg: 0.2, couleur: '#a08a6c', desc: 'Tissu de mort. Peut infecter.' },
  ATTELLE: { nom: 'ATTELLE', type: 'soin', kg: 0.6, couleur: '#8b6b48', desc: 'Maintient un membre cassé.' },
  RATION: { nom: 'RATION', type: 'repas', kg: 0.5, couleur: '#8e6e4a', desc: 'Repas compact pour une longue marche.' },
  VIANDE_SECHEE: { nom: 'VIANDE SÉCHÉE', type: 'repas', kg: 0.3, couleur: '#6a3e2a', desc: 'Dure à mâcher, se garde longtemps.' },
  BALLES: { nom: 'BALLES', type: 'arme', kg: 0.02, couleur: '#b8863f', desc: 'Va dans toutes les armes à feu.' },
  PISTOLET: { nom: 'PISTOLET BRICOLÉ', type: 'arme', kg: 1.4, couleur: '#6a351c', desc: '5 coups. Tire de travers, s’enraye.' },
  FUSIL_SCIE: { nom: 'FUSIL SCIÉ', type: 'arme', kg: 2.8, couleur: '#4d3320', desc: '2 coups. Terrible de près, nul de loin.' },
  CARABINE: { nom: 'CARABINE USÉE', type: 'arme', kg: 3.6, couleur: '#6b5338', desc: '4 coups. Lente, mais elle va loin.' },
  AUTOMATIQUE: { nom: 'FUSIL AUTOMATIQUE', type: 'arme', kg: 3.9, couleur: '#50301d', desc: '28 coups. Rare et cher.' },
  ESSENCE: { nom: 'ESSENCE', type: 'energie', kg: 8, couleur: '#a8481c', desc: 'Un bidon : 35 % du réservoir.' },
};
const TYPES = ['matiere', 'soin', 'repas', 'boisson', 'outil', 'energie', 'piece', 'arme', 'tenue'];
const LIEUX = ['main', 'feu', 'atelier'];
export const RECETTES = [];
export const nom = id => OBJETS[id]?.nom || id;
export const couleur = id => OBJETS[id]?.couleur || '#6e4a3c';
export const metal = o => !!OBJETS[o.n]?.metal;
// Crée un exemplaire. Poids fixe, ou tiré au sort entre deux bornes
export const objet = (n, kg) => {
  const k = OBJETS[n]?.kg ?? 1;
  return { n, kg: kg ?? (Array.isArray(k) ? Math.round(k[0] + Math.random() * (k[1] - k[0])) : k) };
};
// Contrôle un fichier de contenu avant de l'ajouter. Rend la liste des erreurs, vide si tout va bien
export function controle({ objets = [], recettes = [] }, base = OBJETS) {
  const err = [],
    ids = new Set(Object.keys(base)),
    vus = new Set(),
    grilles = new Map();
  for (const o of objets) {
    const q = o?.id || '?';
    if (!/^[A-Z][A-Z0-9_]*$/.test(q)) err.push(`${q} : id invalide`);
    if (vus.has(q)) err.push(`${q} : en double`);
    vus.add(q);
    if (typeof o.nom !== 'string' || !o.nom || o.nom.length > 18) err.push(`${q} : nom absent ou trop long`);
    if (!TYPES.includes(o.type)) err.push(`${q} : type inconnu ${o.type}`);
    if (!(o.kg >= 0 && o.kg <= 70)) err.push(`${q} : poids invalide`);
    if (!/^#[0-9a-f]{6}$/i.test(o.couleur || '')) err.push(`${q} : couleur invalide`);
    ids.add(q);
  }
  for (const r of recettes) {
    const q = r?.id || '?',
      g = r?.grille;
    if (!Array.isArray(g) || g.length !== 9) {
      err.push(`${q} : la grille doit avoir 9 cases`);
      continue;
    }
    if (g.every(c => !c)) err.push(`${q} : grille vide`);
    for (const c of g) if (c && !ids.has(c)) err.push(`${q} : ${c} n'existe pas`);
    if (!ids.has(r.donne)) err.push(`${q} : donne ${r.donne}, qui n'existe pas`);
    if (!(Number.isInteger(r.nombre) && r.nombre > 0 && r.nombre <= 20)) err.push(`${q} : nombre invalide`);
    if (!LIEUX.includes(r.lieu)) err.push(`${q} : lieu inconnu ${r.lieu}`);
    const k = r.lieu + g.join('|');
    if (grilles.has(k)) err.push(`${q} : même grille que ${grilles.get(k)}`);
    grilles.set(k, q);
  }
  return err;
}
export function ajoute(fichier) {
  const err = controle(fichier);
  if (err.length) return err;
  for (const { id, ...o } of fichier.objets || []) OBJETS[id] = { ...OBJETS[id], ...o };
  RECETTES.push(...(fichier.recettes || []));
  return [];
}
