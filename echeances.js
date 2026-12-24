// GESTOCK — echeances.js
// Échéances des contrats et des entretiens : fontaines.html, vae.html et alertes.js.

const PREAVIS_DEFAUT = 90;            // jours
const FREQ_ENTRETIEN_FONTAINE = 92;   // jours, trimestriel (réglementaire)
const FREQ_ENTRETIEN_VAE = 365;       // jours, annuel (à ajuster selon le contrat)

function todayISO(){return new Date().toISOString().slice(0,10);}
function addMonths(iso,n){
  if(!iso) return '';
  const d=new Date(iso+'T00:00:00'); const day=d.getDate();
  d.setMonth(d.getMonth()+n);
  if(d.getDate()!==day) d.setDate(0);
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
function addDays(iso,n){
  if(!iso) return '';
  const d=new Date(iso+'T00:00:00'); d.setDate(d.getDate()+n);
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}

// Échéance effective : saisie, sinon début + durée ; en tacite reconduction, on avance par périodes jusqu'à une date future
function ctrEcheance(c){
  let e=c.date_echeance || (c.date_debut&&c.duree_mois ? addMonths(c.date_debut,Number(c.duree_mois)) : '');
  let reconduit=false;
  if(e && c.tacite!=='non' && c.statut!=='resilie' && Number(c.duree_mois)>0){
    const t=todayISO(); let guard=0;
    while(e<t && guard++<200){ e=addMonths(e,Number(c.duree_mois)); reconduit=true; }
  }
  return {date:e, reconduit};
}
function ctrEtat(c){
  if(c.statut==='resilie') return 'resilie';
  const {date}=ctrEcheance(c);
  if(!date) return 'actif';
  const t=todayISO();
  if(date<t) return 'expire';
  const preavis=Number(c.preavis_jours!==undefined&&c.preavis_jours!==''?c.preavis_jours:PREAVIS_DEFAUT);
  if(t>=addDays(date,-preavis)) return 'preavis';
  return 'actif';
}
// Entretien suivant, d'après la date du dernier et la fréquence en jours
function etatEntretien(last,frequence,joursAvis){
  if(!last) return {last:'',next:'',etat:'jamais'};
  const next=addDays(last,frequence);
  const t=todayISO();
  return {last,next,etat: next<t?'retard':(next<=addDays(t,joursAvis)?'bientot':'ok')};
}
