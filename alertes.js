// GESTOCK — alertes.js
// Données et règles des alertes. Une seule règle pour alertes.html et pour le compteur
// du Dashboard, afin que les deux pages affichent toujours le même total.
// À charger après common.js, catalogue.js et echeances.js.

let collabsCache=[];
let attentesCache=[];          // articles EPI encore en attente
let papeterieStockCache={};    // id → { stock_cartons, seuil }
const parcs={
  fontaines:{appareils:[],contrats:[],entretiens:[]},
  vae:{appareils:[],contrats:[],entretiens:[]}
};

// ─── CHARGEMENT ──────────────────────────────────────────────────────────────
// Rend la liste des données non chargées. Une lecture en échec ne doit jamais passer
// pour « aucune alerte » : l'appelant affiche cette liste.
async function chargerAlertes(){
  const sources=[
    ['stock EPI',async()=>{
      const obj=await readObj('stock');
      stockCache={};
      Object.entries(obj).forEach(([k,v])=>{stockCache[k]={...v,id:k};});
    }],
    ['collaborateurs',async()=>{collabsCache=await readData('collaborateurs');}],
    ['EPI en attente',async()=>{attentesCache=(await readData('attentes')).filter(a=>a.statut==='en_attente');}],
    ['stock papeterie',async()=>{papeterieStockCache=await readObj('papeterie_stock');}],
    ['fontaines',()=>chargerParc(parcs.fontaines,'fontaines')],
    ['VAE',()=>chargerParc(parcs.vae,'mob_velos')]
  ];
  const resultats=await Promise.allSettled(sources.map(([,charger])=>charger()));
  return sources.filter((s,i)=>{
    if(resultats[i].status==='rejected')console.error('chargerAlertes',s[0],resultats[i].reason);
    return resultats[i].status==='rejected';
  }).map(([nom])=>nom);
}
async function chargerParc(parc,fichier){
  const [appareils,contrats,entretiens]=await Promise.all([
    readData(fichier),readData(fichier+'_contrats'),readData(fichier+'_maintenances')
  ]);
  Object.assign(parc,{appareils,contrats,entretiens});
}

// ─── STOCK EPI ET PAPETERIE ──────────────────────────────────────────────────
function getStock(ref,taille){
  const s=stockCache[ref+'__'+(taille||'Unique')]||{};
  return {...s,qte:Number(s.qte)||0,seuil:Number(s.seuil)||0};
}
function getAlertes(){
  const out=[];
  CATALOGUE.forEach(art=>art.tailles.forEach(t=>{
    const s=getStock(art.ref,t);
    if(s.qte<=s.seuil)out.push({ref:art.ref,nom:art.nom,cat:art.cat,taille:t,qte:s.qte,seuil:s.seuil});
  }));
  return out;
}
function getPapeterieAlertes(){
  return PAPETERIE_ARTICLES.map(a=>{
    const s=papeterieStockCache[a.id]||{stock_cartons:0,seuil:2};
    return {id:a.id,nom:a.designation,qte:Number(s.stock_cartons)||0,seuil:Number(s.seuil)||0};
  }).filter(a=>a.qte<=a.seuil);
}

// ─── EPI EN ATTENTE ──────────────────────────────────────────────────────────
function attentePrete(a){return getStock(a.ref,a.taille).qte>=a.qte;}
function getAttentesDisponibles(){return attentesCache.filter(attentePrete);}

// ─── FINS DE PÉRIODE D'ESSAI ─────────────────────────────────────────────────
function getToutesPE(){
  return collabsCache.filter(co=>!co.complement_envoye&&!co.pe_annule&&co.date_embauche);
}
// Jours écoulés depuis la fin de la période d'essai (3 mois), négatif si elle est en cours
function joursDepuisFinPE(co){return -_joursAvant(addMonths(co.date_embauche,3));}
function getPEAlertes(){return getToutesPE().filter(co=>joursDepuisFinPE(co)>=0);}

// ─── FINS DE CONTRAT (CDD, alternance, stage, intérim) ───────────────────────
const FIN_CONTRAT_PREAVIS_JOURS=0; // alerte le jour de la fin de contrat
const CONTRATS_DETERMINES=['CDD','Alternance','Stage','Intérim'];

function _joursAvant(iso){
  const today=new Date();today.setHours(0,0,0,0);
  return Math.round((new Date(iso+'T00:00:00')-today)/86400000);
}
function getFinContratSuivis(){
  return collabsCache.filter(co=>co.date_fin_contrat&&!co.fin_contrat_traitee&&CONTRATS_DETERMINES.includes(co.type_contrat));
}
function getFinContratAlertes(){
  return getFinContratSuivis().filter(co=>_joursAvant(co.date_fin_contrat)<=FIN_CONTRAT_PREAVIS_JOURS);
}

// ─── CONTRATS ET ENTRETIENS (FONTAINES, VAE) ─────────────────────────────────
function getContratsAlertes(parc){
  return parc.contrats.map(c=>({contrat:c,etat:ctrEtat(c),echeance:ctrEcheance(c)}))
    .filter(x=>x.etat==='preavis'||x.etat==='expire');
}
// Résumé seulement, hors compteur : au 24/12/2026 les derniers entretiens saisis datent
// de 2025, presque tout le parc sortirait « en retard » et noierait les vraies alertes.
function resumeEntretiens(parc,cle,frequence,enService){
  const appareils=parc.appareils.filter(enService);
  const dates=parc.entretiens.filter(m=>m.type==='entretien'&&m.date);
  const etats=appareils.map(a=>
    etatEntretien(dates.filter(m=>m[cle]===a.id).map(m=>m.date).sort().pop(),frequence,0).etat);
  return {
    total:appareils.length,
    retard:etats.filter(e=>e==='retard').length,
    jamais:etats.filter(e=>e==='jamais').length,
    dernier:dates.map(m=>m.date).sort().pop()||''
  };
}

// ─── COMPTEUR ────────────────────────────────────────────────────────────────
function compteurAlertes(){
  const stock=[...getAlertes(),...getPapeterieAlertes()];
  const ruptures=stock.filter(a=>a.qte===0).length;
  return {
    aTraiter:getAttentesDisponibles().length+getPEAlertes().length+getFinContratAlertes().length
      +getContratsAlertes(parcs.fontaines).length+getContratsAlertes(parcs.vae).length,
    ruptures,
    stockBas:stock.length-ruptures
  };
}
