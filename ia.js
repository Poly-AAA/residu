// Joss, ton sauveur : il te parle avec une vraie IA qui tourne dans ton téléphone. Le jeu, lui, garde la main sur ce qui se passe
import { $, clamp, partage } from './base.js';
import { fusion, forme, matiere } from './formes.js';
import { ARSENAL } from './arsenal.js';
import { OBJETS } from './objets.js';
import * as THREE from 'three/webgpu';

const LIB = 'https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/lib/index.js',
  // Du plus malin au plus léger. Le suivant est essayé si le premier ne passe pas : [nom, taille en Mo]
  MODELES = [
    ['Qwen2.5-1.5B-Instruct', 880],
    ['Qwen2.5-0.5B-Instruct', 290],
  ],
  ACTIONS = ['rien', 'mission', 'suivre', 'attendre', 'efface_dette', 'reclame_dette', 'donne_eau', 'refuse', 'partir'],
  SCHEMA = JSON.stringify({
    type: 'object',
    properties: {
      dit: { type: 'string', maxLength: 220 },
      avis: { type: 'integer', minimum: -10, maximum: 10 },
      action: { type: 'string', enum: ACTIONS },
      choix: { type: 'array', items: { type: 'string', maxLength: 48 }, minItems: 3, maxItems: 3 },
    },
    required: ['dit', 'avis', 'action', 'choix'],
  });

export function ia(G) {
  const { me, say, snd, ton, climat, inp } = G,
    { civils, N1, pense, humeur } = G.gensJ;
  const joss = civils.find(h => h.vie === 'Joss');
  let moteur = null, // l'IA, une fois chargée
    etat = 'absente', // absente, charge, prete, bloquee
    ouvert = null,
    occupe = false;
  const E = { dette: 12, hist: [], sait: [], vus: 0 };

  // ---------- Charger le modèle ----------
  let info = 'IA pas chargée', // toujours affiché : on sait où ça en est
    erreur = '';
  const dis = t => {
    info = t;
    montre();
  };
  async function charge(i = 0) {
    if (etat === 'charge' || etat === 'prete') return;
    etat = 'charge';
    erreur = i ? erreur : '';
    dis('IA : je regarde ton téléphone…');
    let etape = 'téléphone',
      w = null;
    try {
      if (!navigator.gpu) throw Error('ce navigateur n’a pas WebGPU, prends Chrome à jour');
      const ad = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
      if (!ad) throw Error('la puce graphique ne répond pas');
      const [nom, mo] = MODELES[i],
        id = `${nom}-q4f${ad.features.has('shader-f16') ? 16 : 32}_1-MLC`;
      navigator.storage?.persist?.().catch(() => {});
      const place = await navigator.storage?.estimate?.().catch(() => null);
      if (place && place.quota - place.usage < mo * 1.1e6) throw Error(`pas assez de place : il faut ${mo} Mo libres`);
      etape = 'programme';
      dis('IA : je prépare le programme…');
      const L = await import(LIB);
      etape = 'modèle';
      dis('IA : je contacte le serveur du modèle…');
      w = new Worker('ia-ouvrier.js', { type: 'module' });
      const casse = new Promise((_, non) => (w.onerror = e => non(Error(e.message || 'le programme de l’IA n’a pas démarré'))));
      moteur = await Promise.race([
        L.CreateWebWorkerMLCEngine(w, id, {
          initProgressCallback: p => {
            const k = Math.round((p.progress || 0) * 100);
            dis(
              /shader/i.test(p.text)
                ? `IA : dernière étape, ${k} %`
                : /from cache/i.test(p.text)
                  ? `IA : ouverture ${k} %`
                  : `IA : téléchargement ${k} % (${Math.round((mo * k) / 100)} / ${mo} Mo)`,
            );
          },
        }),
        casse,
      ]);
      etat = 'prete';
      erreur = '';
      try {
        localStorage.setItem('sop-ia', '1');
      } catch {}
      dis('IA prête');
      say('Joss est réveillé : l’IA est prête', 3);
      if (ouvert) parle('');
    } catch (e) {
      console.warn('IA', etape, e);
      w?.terminate();
      moteur = null;
      etat = 'absente';
      const m = String(e?.message || e).slice(0, 160);
      erreur = `${etape} : ${m}`;
      // Trop gros pour la puce ou la mémoire : on tente le plus léger. Un souci de réseau ne changera pas
      if (etape === 'modèle' && i + 1 < MODELES.length && !/fetch|network|load failed|démarré/i.test(m)) return charge(i + 1);
      dis(/fetch|network/i.test(m) ? 'IA : le téléchargement est bloqué ou coupé' : 'IA : ça n’a pas marché');
    }
  }

  // ---------- Ce que l'IA sait ----------
  const consigne = () => {
    const op = Math.round(joss.op),
      M = G.missionsJ.M;
    return `Tu joues Joss dans un jeu vidéo. Réponds uniquement en français, en JSON.
JOSS : ancien soldat, 38 ans, passeur dans le désert. Sec, moqueur, loyal quand on le mérite. Il parle court, à l'oral, il tutoie. Il déteste les menteurs et le gaspillage d'eau. Il cherche son frère, disparu avec un convoi. Secret : c'est lui qui guidait ce convoi. Il ne le dit que si l'autre l'aime beaucoup.
LE JOUEUR : trouvé mourant dans le désert, dépouillé par des contrebandiers. Joss l'a ramené en ville.
MAINTENANT : ${climat.clock}, ${climat.night > 0.5 ? 'nuit' : 'jour'}, en ville. Avis de Joss sur le joueur : ${op} sur 100. Le joueur lui doit ${E.dette} pièces et en a ${me.bag}. Eau du joueur : ${Math.round(me.water)} %. ${joss.compagnon ? 'Joss suit le joueur.' : 'Joss ne suit pas le joueur.'} ${M ? 'Le joueur a déjà une mission en cours.' : 'Le joueur n’a pas de mission.'}${me.rangee || !G.armesJ.possede() ? '' : ' Le joueur a une arme en main.'}
${E.sait.length ? 'JOSS SE SOUVIENT : ' + E.sait.join(' ; ') + '.' : ''}
RÈGLES : « dit » : une ou deux phrases courtes, jamais de narration. N'invente ni lieu, ni objet, ni mission : pour donner du travail, utilise l'action mission et dis juste que tu as quelque chose. « avis » : ce que la phrase du joueur change à ton opinion, de -10 à 10, souvent 0. « action », seulement si c'est logique : rien, mission (il demande du travail), suivre (il demande que tu viennes et ton avis dépasse 10), attendre (il te dit de rester), reclame_dette, efface_dette (avis au-dessus de 35 ou très bonne raison), donne_eau (il a soif), refuse, partir (la discussion est finie). « choix » : trois réponses courtes que le joueur pourrait dire ensuite, différentes : une gentille, une neutre, une dure.`;
  };
  async function demande(txt) {
    const m = [
      { role: 'system', content: consigne() },
      ...E.hist.slice(-8),
      { role: 'user', content: txt || '(Le joueur vient te parler. Salue-le.)' },
    ];
    const r = await moteur.chat.completions.create({
      messages: m,
      temperature: 0.8,
      max_tokens: 220,
      response_format: { type: 'json_object', schema: SCHEMA },
      extra_body: { enable_thinking: false },
    });
    return lis(r.choices[0].message.content);
  }
  // On ne fait confiance à rien de ce que l'IA renvoie
  function lis(s) {
    let o = {};
    try {
      o = JSON.parse(
        String(s)
          .replace(/<think>[\s\S]*?<\/think>/g, '')
          .match(/\{[\s\S]*\}/)?.[0] || '{}',
      );
    } catch {}
    const court = (t, n) =>
      String(t ?? '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, n);
    return {
      dit: court(o.dit, 240) || 'Hm.',
      avis: clamp(Math.round(+o.avis) || 0, -10, 10),
      action: ACTIONS.includes(o.action) ? o.action : 'rien',
      choix: (Array.isArray(o.choix) ? o.choix : [])
        .map(c => court(c, 48))
        .filter(Boolean)
        .slice(0, 3),
    };
  }

  // ---------- Sans IA : des réponses écrites ----------
  const BASE = ['T’as du travail ?', 'Viens avec moi.', 'Je te dois combien ?'];
  function ecrit(t) {
    const q = t.toLowerCase(),
      ami = joss.op > 10;
    if (!t)
      return {
        dit: E.vus > 1 ? 'Encore toi. Assieds-toi si tu veux.' : 'Tiens, le ressuscité. Tu marches droit, c’est déjà ça.',
        avis: 0,
        action: 'rien',
        choix: BASE,
      };
    if (/tiens|quittes|voilà/.test(q))
      return {
        dit: E.dette ? 'C’est un début. J’oublie pas le reste.' : 'Compte bon. Toi, je m’en souviendrai.',
        avis: 2,
        action: 'rien',
        choix: BASE,
      };
    if (/travail|mission|boulot|job/.test(q)) return { dit: 'J’ai peut-être un truc pour toi.', avis: 1, action: 'mission', choix: [] };
    if (/viens|suis|accompagne|avec moi/.test(q))
      return ami
        ? { dit: 'Passe devant. Je couvre tes arrières.', avis: 1, action: 'suivre', choix: ['Merci.', 'Reste là.', 'T’as du travail ?'] }
        : {
            dit: 'Te suivre ? Je te connais à peine.',
            avis: 0,
            action: 'refuse',
            choix: ['Je te rembourse d’abord.', 'T’as du travail ?', 'Trouillard.'],
          };
    if (/reste (là|ici)|attends/.test(q)) return { dit: 'Je bouge pas.', avis: 0, action: 'attendre', choix: BASE };
    if (/dois|dette|rembourse|combien/.test(q))
      return {
        dit: E.dette ? `${E.dette} pièces. L’eau et le trajet, c’est pas gratuit.` : 'Plus rien. On est quittes.',
        avis: 1,
        action: E.dette ? 'reclame_dette' : 'rien',
        choix: BASE,
      };
    if (/soif|eau/.test(q))
      return {
        dit: me.water < 60 ? 'Bois. Doucement.' : 'T’as encore de quoi. Gaspille pas.',
        avis: 0,
        action: me.water < 60 ? 'donne_eau' : 'refuse',
        choix: BASE,
      };
    if (/merci|sauv/.test(q)) return { dit: 'Remercie-moi en restant en vie.', avis: 4, action: 'rien', choix: BASE };
    if (/ta gueule|crève|nul|trouillard|con\b|dégage/.test(q))
      return {
        dit: 'Continue comme ça et la prochaine fois je te laisse au soleil.',
        avis: -9,
        action: 'rien',
        choix: ['Pardon.', 'T’as du travail ?', 'Je te dois combien ?'],
      };
    if (/salut|adieu|à plus|bye/.test(q)) return { dit: 'C’est ça. File.', avis: 0, action: 'partir', choix: [] };
    return { dit: 'Mouais. On verra.', avis: 0, action: 'rien', choix: BASE };
  }

  // ---------- Le jeu fait ce qui a été décidé, s'il est d'accord ----------
  function agit(r) {
    if (r.avis) pense(joss, r.avis);
    joss.n++;
    switch (r.action) {
      case 'suivre':
        if (joss.op > 5 && !me.down) {
          joss.compagnon = true;
          say('Joss te suit', 2);
        }
        break;
      case 'attendre':
        joss.compagnon = false;
        break;
      case 'efface_dette':
        if (joss.op > 30 && E.dette) {
          E.dette = 0;
          say('Dette effacée', 2);
        }
        break;
      case 'donne_eau':
        if (me.water < 70 && !(E.eauT > G.clock)) {
          me.water = Math.min(100, me.water + 35);
          E.eauT = G.clock + 240;
          say('+35 % d’eau', 1.8);
        }
        break;
      case 'mission':
        setTimeout(() => {
          if (!ouvert) return;
          ferme();
          if (!G.missionsJ.propose(joss)) say(G.missionsJ.M ? 'Joss : finis d’abord ce que t’as commencé' : 'Joss : rien pour l’instant. Repasse', 3);
        }, 1900);
        break;
      case 'partir':
        setTimeout(ferme, 1900);
        break;
    }
  }
  function paie() {
    const n = Math.min(me.bag, E.dette);
    if (!n) return note('T’as pas une pièce.');
    me.bag -= n;
    E.dette -= n;
    joss.pieces += n;
    pense(joss, 3 + n);
    if (!E.dette) E.sait.push('le joueur a remboursé toute sa dette');
    ton(700, 1100, 0.08, 0.1);
    parle(E.dette ? `Tiens, voilà ${n} pièces. Le reste plus tard.` : `Tiens, tes ${n} pièces. On est quittes.`);
  }

  // ---------- Panneau : ce qu'il dit, trois réponses, ta phrase, ta voix ----------
  const css = document.createElement('style');
  css.textContent = `#ia{position:fixed;left:0;right:0;bottom:0;max-width:620px;margin:auto;background:#1c0e07f2;border:1px solid #ffb43c;border-bottom:0;padding:10px 12px max(12px,env(safe-area-inset-bottom));display:grid;gap:8px;touch-action:manipulation}
#ia[hidden]{display:none}#ia .h{display:flex;gap:8px;align-items:center;justify-content:space-between}#ia .h b{font-weight:400;font-size:24px;color:#ffe2b4}#ia .h span{flex:1;font-size:17px;color:#c98f4e}
#ia .d{margin:0;min-height:54px;max-height:24vh;overflow:auto;color:#ffe2b4;font-size:21px;line-height:1.2}#ia .n{margin:0;color:#c98f4e;font-size:17px}#ia .n:empty{display:none}
#ia0{margin-top:10px}#ia0 p{margin:6px 0 0;font-size:18px;min-height:22px}#intro #ia0 button{background:none;color:var(--ambre);font-size:20px;min-height:44px}#ia button:disabled,#ia0 button:disabled{opacity:.6}#ia [hidden],#ia0 [hidden]{display:none}
#ia .c{display:grid;gap:6px}#ia .c button{text-align:left;min-height:40px;font-size:19px}#ia .o{display:flex;flex-wrap:wrap;gap:6px}#ia .o button{font-size:17px;min-height:38px;padding:4px 10px}#ia .o button[hidden],#ia .f button[hidden]{display:none}
#ia .f{display:flex;gap:6px;margin:0}#ia input{flex:1;min-width:0;background:#0f0703;border:1px solid #7a4a1c;padding:6px 10px;min-height:44px;font-size:20px;user-select:text;-webkit-user-select:text}#ia .f button{padding:6px 12px}#ia .on{background:#ffb43c;color:#1c0e07}`;
  document.head.append(css);
  const B = document.createElement('section');
  B.id = 'ia';
  B.hidden = true;
  B.setAttribute('aria-label', 'Discussion avec Joss');
  B.innerHTML = `<div class="h"><b>JOSS</b><span></span><button class="x">FERMER</button></div><p class="d" aria-live="polite"></p><p class="n"></p><p class="n e"></p><div class="c"></div><form class="f"><input maxlength="160" placeholder="Dis-lui ce que tu veux" aria-label="Ta phrase"><button type="button" class="v">PARLER</button><button>DIRE</button></form><div class="o"><button class="ch"></button><button class="p">PAYER</button><button class="a">SON ARME</button></div>`;
  document.body.append(B);
  const q = s => B.querySelector(s),
    note = s => (q('.n').textContent = s);
  // Le même bouton et le même état sur l'écran d'accueil : on peut charger avant de jouer
  const A = document.createElement('div');
  A.id = 'ia0';
  A.innerHTML = '<button class="ch"></button><p class="e"></p>';
  $('intro').append(A);
  function montre() {
    const t = etat === 'charge' ? 'CHARGEMENT…' : erreur ? 'RÉESSAYER L’IA' : `CHARGER L’IA (${MODELES[0][1]} MO, EN WIFI)`;
    for (const D of [A, B]) {
      const b = D.querySelector('.ch');
      b.textContent = t;
      b.disabled = etat === 'charge';
      b.hidden = etat === 'prete';
      D.querySelector('.e').textContent = info + (erreur ? `. ${erreur}` : '');
    }
  }
  A.querySelector('.ch').onclick = () => charge();
  for (const e of ['keydown', 'keyup', 'pointerdown', 'pointerup', 'pointermove']) B.addEventListener(e, v => v.stopPropagation());
  B.addEventListener('contextmenu', e => e.preventDefault());
  q('.x').onclick = () => ferme();
  q('.ch').onclick = () => charge();
  q('.p').onclick = () => paie();
  q('.a').onclick = () => change();
  q('.f').onsubmit = e => {
    e.preventDefault();
    const t = q('input').value.trim();
    if (!t || occupe) return;
    q('input').value = '';
    q('input').blur();
    parle(t);
  };
  // Voix : on garde le bouton appuyé, on parle, on lâche
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let ecoute = null;
  q('.v').hidden = !SR;
  q('.v').onpointerdown = e => {
    e.preventDefault();
    if (occupe || ecoute) return;
    let t = '';
    ecoute = new SR();
    ecoute.lang = 'fr-FR';
    ecoute.interimResults = true;
    ecoute.onresult = r => {
      t = [...r.results].map(x => x[0].transcript).join(' ');
      q('input').value = t;
    };
    ecoute.onerror = x => note(x.error === 'not-allowed' ? 'Le micro est bloqué ici. Écris-lui.' : 'J’ai rien entendu.');
    ecoute.onend = () => {
      ecoute = null;
      q('.v').classList.remove('on');
      if (t.trim()) {
        q('input').value = '';
        parle(t.trim());
      }
    };
    try {
      ecoute.start();
      q('.v').classList.add('on');
    } catch {
      ecoute = null;
    }
  };
  q('.v').onpointerup = q('.v').onpointercancel = q('.v').onpointerleave = () => ecoute?.stop();

  function rel() {
    const h = { ami: 'ami', neutre: 'neutre', mefiant: 'méfiant', hostile: 'hostile' }[humeur(joss)];
    q('.h span').textContent = `${h} (${Math.round(joss.op)})${E.dette ? `, tu lui dois ${E.dette}` : ''}${etat === 'prete' ? '' : ', sans IA'}`;
    q('.p').hidden = !E.dette;
  }
  function choix(L) {
    q('.c').replaceChildren(
      ...L.map(t => {
        const b = document.createElement('button');
        b.textContent = t;
        b.onclick = () => occupe || parle(t);
        return b;
      }),
    );
  }
  async function parle(t) {
    if (occupe || !ouvert) return;
    occupe = true;
    choix([]);
    q('.d').textContent = t ? `Toi : ${t}` : '…';
    let r = null;
    if (moteur) {
      note('Joss réfléchit…');
      try {
        r = await demande(t);
        note('');
      } catch (e) {
        console.warn('IA', e);
        note(`L’IA a raté cette réponse : ${String(e?.message || e).slice(0, 120)}`);
      }
    }
    r ||= ecrit(t);
    occupe = false;
    if (t) E.hist.push({ role: 'user', content: t });
    E.hist.push({ role: 'assistant', content: JSON.stringify(r) });
    if (E.hist.length > 12) E.hist.splice(0, E.hist.length - 12);
    if (E.sait.length > 8) E.sait.shift();
    if (!ouvert) return;
    q('.d').textContent = r.dit;
    G.blah();
    agit(r);
    rel();
    if (r.action !== 'mission' && r.action !== 'partir') choix(r.choix.length ? r.choix : BASE);
  }
  function ouvre(h) {
    if (h !== joss || ouvert || me.dead) return false;
    ouvert = h;
    E.vus++;
    G.gensJ.fin();
    G.appel = null;
    inp.x = inp.y = 0;
    inp.fire = false;
    if (document.pointerLockElement) document.exitPointerLock();
    B.hidden = false;
    note('');
    rel();
    // Déjà téléchargée une fois : elle revient toute seule
    let deja = false;
    try {
      deja = !!localStorage.getItem('sop-ia');
    } catch {}
    if (deja && etat === 'absente' && !erreur) charge();
    parle('');
    return true;
  }
  function ferme() {
    ouvert = null;
    B.hidden = true;
    joss.repos = 20;
    ecoute?.stop();
  }

  // ---------- Ses armes : on lui met ce qu'on veut, ou rien ----------
  const mail = {};
  function arme(n) {
    const c = joss.psx;
    E.arme = n;
    joss.sansArme = !n;
    for (const k of ['main', 'dos']) {
      if (c[k]) c[k].parent.remove(c[k]);
      c[k] = null;
    }
    if (!n) return;
    const g = (mail[n] ||= fusion(ARSENAL[n]?.blocs || forme(n), 1.45));
    c.main = new THREE.Mesh(g, matiere);
    c.dos = new THREE.Mesh(g, matiere);
    c.main.rotation.set(Math.PI / 2, 0, 0);
    c.main.position.set(0, 0.12, 0.03);
    c.osDe('DEF-hand_R').add(c.main);
    c.dos.position.set(0.02, 0.1, -0.19);
    c.dos.rotation.set(1.57, 0.55, 0, 'ZXY');
    c.osDe('DEF-spine_003').add(c.dos);
    c.main.castShadow = c.dos.castShadow = true;
  }
  const ARMES1 = ['CARABINE', 'PISTOLET', 'FUSIL_SCIE', 'AUTOMATIQUE', ...Object.keys(ARSENAL), null];
  // Pour l'essai, le bouton fait défiler toutes les armes
  function change() {
    const n = ARMES1[(ARMES1.indexOf(E.arme ?? null) + 1) % ARMES1.length];
    arme(n);
    note(n ? `Son arme : ${OBJETS[n].nom.toLowerCase()}` : 'Il n’a plus d’arme');
    snd(700, 1, 0.1, 0.3);
  }
  arme('CARABINE');

  // ---------- Quand il te suit ----------
  function maj() {
    if (ouvert && (me.dead || me.down || joss.dead || joss.pos.distanceTo(me.p) > 7)) ferme();
    if (!joss.compagnon) return;
    if (joss.dead) return (joss.compagnon = false);
    const d = joss.pos.distanceTo(me.p);
    if (G.car.on) {
      if (d < 10) joss.abord = true;
      if (joss.abord) joss.pos.copy(me.p);
      joss.root.visible = !joss.abord && d < 110;
    } else if (joss.abord || d > 70) {
      joss.abord = false;
      joss.pos.set(me.p.x + Math.sin(me.yaw) * 2, 0, me.p.z + Math.cos(me.yaw) * 2);
      joss.pos.y = G.villeJ.sol(joss.pos.x, joss.pos.z);
      joss.vel.set(0, 0, 0);
    }
  }
  montre();
  const F = {
    get info() {
      return `${info} ${erreur}`;
    },
    joss,
    E,
    ouvre,
    ferme,
    parle,
    charge,
    maj,
    arme,
    lis,
    consigne,
    get h() {
      return ouvert;
    },
    get etat() {
      return etat;
    },
    // Pour les essais : un faux moteur à la place du modèle
    essai(m) {
      moteur = m;
      etat = m ? 'prete' : 'absente';
      montre();
    },
    range: () => ({ dette: E.dette, sait: [...E.sait], hist: E.hist.slice(-6), vus: E.vus, arme: E.arme ?? '', suit: joss.compagnon ? 1 : 0 }),
    reprend(d) {
      F.oublie();
      if (!d) return;
      E.dette = clamp(+d.dette || 0, 0, 99);
      E.sait = (Array.isArray(d.sait) ? d.sait : []).map(s => String(s).slice(0, 90)).slice(-8);
      E.hist = (Array.isArray(d.hist) ? d.hist : []).filter(m => ['user', 'assistant'].includes(m?.role) && typeof m.content === 'string').slice(-6);
      E.vus = +d.vus || 0;
      arme(d.arme === '' ? null : ARMES1.includes(d.arme) ? d.arme : 'CARABINE');
      joss.compagnon = !!d.suit;
    },
    oublie() {
      Object.assign(E, { dette: 12, hist: [], sait: [], vus: 0, eauT: 0 });
      joss.compagnon = joss.abord = false;
      arme('CARABINE');
      if (ouvert) ferme();
    },
  };
  partage(G, {
    get iaJ() {
      return F;
    },
  });
}
