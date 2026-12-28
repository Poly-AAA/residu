// Qui habite où, et ce que chacun fait, heure par heure, chaque jour de la semaine
export const JOURS = ['LUNDI', 'MARDI', 'MERCREDI', 'JEUDI', 'VENDREDI', 'SAMEDI', 'DIMANCHE'];
// foyer : qui y vit. ou : un bâtiment déjà là, sinon une maison est construite
export const FOYERS = [
  { id: 'riche', nom: 'Brann', ou: 'maison_riche', qui: ['Brann', 'Ferro'] }, // l'ancien et son homme de maison
  { id: 'soin', nom: 'Ulma', ou: 'maison', qui: ['Ulma', 'Selma'] }, // deux sœurs
  { id: 'bar1', nom: 'Dalmi', qui: ['Dalmi', 'Doran', 'Milo'] }, // la patronne du bar, son mari, leur fils
  { id: 'arme1', nom: 'Corvel', qui: ['Corvel', 'Nima'] }, // le père et la fille
  { id: 'gare1', nom: 'Toban', qui: ['Toban', 'Sunn'] }, // frère et sœur
  { id: 'dort1', nom: 'Risa', qui: ['Risa', 'Pelu'] }, // la mère et le fils
  { id: 'gard1', nom: 'Ilva', qui: ['Ilva', 'Haska'] }, // un couple de gardes
  { id: 'gard2', nom: 'Gorek', qui: ['Gorek', 'Yelva', 'Tarn'] }, // un couple et leur neveu
  { id: 'pris1', nom: 'Ruvin', qui: ['Ruvin', 'Weska'] },
  { id: 'chas1', nom: 'Radek', qui: ['Radek'] },
];
/* « heure:quoi,ou bien quoi ». Vaut jusqu'à l'heure suivante.
   s : la semaine. Puis un numéro par jour (0 lundi … 6 dimanche) : « de-à:quoi » remplace ces heures-là */
export const SEMAINE = {
  Corvel: {
    s: '0:lit 6:maison 7:eau 8:poste 12:bar,table 13:poste 19:maison 20:bar 22:lit',
    0: '18-19:lessive',
    1: '9-12:marche',
    3: '20-22:maison',
    4: '20-23:fete',
    5: '9-13:marche 17-19:parle',
    6: '7-8:maison 8-10:parle 10-12:marche 12-14:repas 14-17:chasse 17-19:maison',
  },
  Nima: {
    s: '0:lit 7:maison 8:tri 12:table,bar 13:tri 16:client,parle 18:feu 19:maison 21:feu 22:lit',
    0: '8-10:lessive',
    1: '13-16:marche',
    2: '8-12:chasse',
    3: '14-18:repare',
    4: '19-23:fete',
    5: '9-13:marche 14-16:parle',
    6: '7-9:lit 9-12:parle,eau 12-14:repas 14-17:chasse 17-18:conte',
  },
  Toban: {
    s: '0:lit 6:maison 7:poste 12:bar 13:poste 18:repare 19:maison 21:bar 23:lit',
    0: '19-20:lessive',
    2: '7-12:repare',
    4: '20-24:fete',
    5: '7-9:maison 15-19:marche',
    6: '6-9:lit 9-12:maison 12-14:repas 14-18:feu 18-19:conte',
  },
  Sunn: {
    s: '0:lit 7:maison 8:repare 12:table 13:repare 17:client 18:bar 20:maison 23:lit',
    0: '10-12:lessive',
    1: '9-11:marche',
    2: '8-17:repare',
    3: '18-20:conte',
    4: '19-24:fete',
    5: '13-17:parle,feu',
    6: '7-10:lit 10-12:eau 12-14:repas 14-17:maison 17-19:conte',
  },
  Ulma: {
    s: '0:lit 6:eau 7:poste 12:maison 13:poste 19:maison 21:lit',
    1: '10-12:marche',
    2: '15-17:chasse',
    4: '20-22:fete',
    6: '8-12:poste 12-14:repas 14-17:parle 17-19:conte',
  },
  Selma: {
    s: '0:lit 7:maison 9:eau 10:parle 12:bar 14:parle,client 17:feu 18:conte 21:maison 23:lit',
    0: '9-12:lessive',
    1: '9-13:marche',
    3: '14-17:cuisine',
    4: '20-23:fete',
    5: '9-14:marche',
    6: '9-11:cuisine 12-14:repas 15-19:conte',
  },
  Dalmi: { s: '0:lit 8:maison 9:eau 10:poste 24:poste', 0: '8-10:lessive', 1: '9-11:marche', 6: '8-12:maison 12-14:repas 14-17:parle 17-24:poste' },
  Doran: {
    s: '0:lit 7:maison 8:cuisine 12:table 13:marche 15:cuisine 19:bar 22:maison 23:lit',
    0: '13-15:lessive',
    2: '13-15:chasse',
    4: '19-24:fete',
    6: '7-9:lit 9-12:cuisine 12-14:repas 14-17:chasse 17-19:feu',
  },
  Milo: {
    s: '0:lit 8:maison 9:balaie 12:table 13:balaie 16:parle,feu 18:conte 20:maison 22:lit',
    0: '9-11:lessive',
    1: '15-18:marche',
    2: '13-16:tri',
    3: '9-12:chasse',
    4: '18-23:fete',
    5: '10-12:marche 13-16:parle',
    6: '8-10:lit 10-12:feu 12-14:repas 14-18:parle,feu',
  },
  Risa: {
    s: '0:lit 6:maison 7:poste 13:bar 14:poste 22:lit',
    0: '7-9:lessive',
    1: '10-12:marche',
    4: '20-22:fete',
    6: '7-9:maison 12-14:repas 15-17:conte',
  },
  Pelu: {
    s: '0:lit 7:maison 8:tri 11:client 12:bar 13:chasse 17:tri 18:parle 19:maison 21:bar 23:lit',
    0: '8-10:lessive',
    1: '13-17:marche',
    3: '8-12:chasse',
    4: '19-24:fete',
    5: '9-13:marche',
    6: '7-10:lit 10-12:parle 12-14:repas 13-17:feu 17-19:conte',
  },
  // Ton sauveur : passeur, il loge au dortoir
  Joss: {
    s: '0:lit 6:eau 7:parle 9:repare,client 12:bar,table 13:parle,tri 16:repare,client 18:bar 20:feu 23:lit',
    0: '9-11:lessive',
    1: '9-12:marche',
    3: '8-12:chasse',
    4: '19-24:fete',
    6: '8-10:lit 12-14:repas 17-19:conte',
  },
  // Gardes : Ilva le jour au portail, Gorek la nuit, Haska tourne. Le dimanche ils échangent
  Ilva: {
    s: '0:lit 5:maison 6:poste 12:table 13:poste 19:maison 20:bar 22:lit',
    0: '19-20:lessive',
    3: '19-22:conte',
    4: '20-23:fete',
    6: '5-9:lit 9-12:maison 12-14:repas 14-18:parle,feu 18-22:poste',
  },
  Haska: { s: '0:lit 7:maison 8:poste 13:bar 14:poste 21:maison 22:lit', 0: '7-8:lessive', 1: '10-12:marche', 4: '21-24:poste', 6: '6-18:poste' },
  Gorek: {
    s: '0:poste 6:maison 7:lit 14:maison 15:bar 17:parle 19:poste',
    0: '14-16:lessive',
    5: '15-19:marche',
    6: '7-12:lit 12-14:repas 14-17:lit',
  },
  Yelva: {
    s: '0:lit 6:eau 7:cuisine 12:table 13:maison 15:parle 16:cuisine 19:table 20:feu 21:lit',
    0: '9-12:lessive',
    1: '8-12:marche',
    4: '19-22:fete',
    5: '8-12:marche',
    6: '6-8:maison 8-12:cuisine 12-14:repas 14-18:conte',
  },
  Tarn: {
    s: '0:lit 7:maison 8:tri 12:bar 13:tri 17:client 18:bar 21:feu 23:lit',
    0: '17-19:lessive',
    1: '9-12:marche',
    2: '13-17:repare',
    4: '18-24:fete',
    5: '14-18:marche',
    6: '7-11:lit 11-12:eau 12-14:repas 14-18:tri',
  },
  Ruvin: {
    s: '0:lit 6:maison 7:poste 12:bar 13:poste 20:maison 22:lit',
    0: '6-7:lessive',
    4: '20-23:fete',
    6: '7-12:maison,parle 12-14:repas 14-20:poste',
  },
  Weska: {
    s: '0:lit 6:maison 7:tri 12:table 13:tri 16:repare 18:bar 20:maison 22:lit',
    0: '18-20:lessive',
    1: '9-13:marche',
    3: '13-18:chasse',
    4: '18-23:fete',
    6: '6-9:lit 9-12:parle 12-14:repas 14-17:repare 17-19:conte',
  },
  Radek: {
    s: '0:lit 5:maison 6:chasse 11:marche 12:table 13:chasse 18:cuisine 19:bar 21:feu 22:lit',
    0: '13-15:lessive',
    3: '6-18:chasse',
    4: '19-23:fete',
    5: '9-13:marche',
    6: '5-9:lit 9-12:maison 12-14:repas 14-17:chasse',
  },
  Brann: {
    s: '0:lit 7:maison 9:parle,client 12:bar 14:client,parle 18:bar 21:maison 23:lit',
    0: '10-12:client',
    1: '9-12:marche',
    3: '9-11:tri 14-16:repare',
    4: '18-24:fete',
    5: '10-13:marche',
    6: '7-11:maison 12-14:repas 15-19:conte',
  },
  Ferro: {
    s: '0:lit 5:maison 6:balaie 11:table 12:balaie 15:eau 16:balaie 18:parle 19:feu 21:lit',
    0: '9-11:lessive',
    1: '16-19:balaie',
    4: '21-24:fete',
    6: '6-10:lit 10-12:maison 12-14:repas 14-17:balaie 17-19:conte',
  },
};
// Une case par heure : 7 jours de 24 heures
export function programme(p) {
  const base = [];
  const mots = s => s.split(' ').map(q => q.split(':'));
  let k = 0,
    d = null;
  const L = mots(p.s);
  for (let h = 0; h < 24; h++) {
    while (k < L.length && +L[k][0] <= h) d = L[k++][1].split(',');
    base.push(d);
  }
  return JOURS.map((_, j) => {
    const J = base.slice();
    if (p[j])
      for (const [q, a] of mots(p[j])) {
        const [x, y] = q.split('-').map(Number);
        for (let h = x; h < y; h++) J[h] = a.split(',');
      }
    return J;
  });
}
