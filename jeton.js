// GESTOCK — jeton.js
// Jeton GitHub du poste, commun à toutes les pages. À charger avant common.js
// (ou avant le script d'epi.html, qui a ses propres fonctions GitHub).
//
// Le jeton est saisi une fois par poste et reste dans le navigateur.
// NE JAMAIS l'écrire dans ce dépôt, qui est public.

const CLE_JETON='gestock_jeton';
const API_DONNEES='https://api.github.com/repos/Domo-bdx/gestock-data';

// Anciennes clés, remplacées par CLE_JETON.
localStorage.removeItem('domo_data_token');
localStorage.removeItem('domo_gh_token');

function getDataToken(){return localStorage.getItem(CLE_JETON)||'';}
function entetesJeton(jeton){return {'Authorization':'Bearer '+jeton,'Accept':'application/vnd.github.v3+json','Content-Type':'application/json'};}
function getDataHeaders(){return entetesJeton(getDataToken());}
function assertToken(){if(!getDataToken())throw new Error("Jeton d'accès non configuré sur ce poste — rechargez la page pour le saisir.");}

// Refuse un jeton inutilisable avant de l'enregistrer.
async function verifierJeton(jeton){
  if(jeton.startsWith('ghp_'))throw new Error('ancien type de jeton (ghp_) refusé : il donne accès à tous les dépôts. Utilisez un jeton limité à gestock-data (github_pat_).');
  if(!/^github_pat_\w+$/.test(jeton))throw new Error('ce texte n\'est pas un jeton GitHub. Il doit commencer par github_pat_.');
  let lecture,ecriture;
  try{
    lecture=await fetch(API_DONNEES+'/contents/data?t='+Date.now(),{headers:entetesJeton(jeton)});
    // Un blob vide non rattaché ne modifie aucun fichier : il prouve seulement le droit d'écriture.
    if(lecture.ok)ecriture=await fetch(API_DONNEES+'/git/blobs',{method:'POST',headers:entetesJeton(jeton),body:JSON.stringify({content:'',encoding:'utf-8'})});
  }catch(e){throw new Error('GitHub est injoignable. Vérifiez la connexion réseau.');}
  const echec=lecture.ok?ecriture:lecture;
  if(echec.ok)return;
  if(echec.status===401)throw new Error('jeton refusé par GitHub : mal copié, expiré ou révoqué.');
  if(echec.status!==403&&echec.status!==404)throw new Error('GitHub a répondu '+echec.status+'. Réessayez dans quelques minutes.');
  if(lecture.ok)throw new Error('ce jeton peut lire les données mais pas les enregistrer. Il lui faut la permission « Contents : Read and write ».');
  throw new Error("ce jeton n'a pas accès au dépôt gestock-data.");
}

let _saisieJeton=null;

// Affiche la fenêtre de saisie. La promesse rend true une fois le jeton enregistré,
// false si l'utilisateur a annulé (possible seulement avec annulable).
function demanderJeton(message,annulable=false){
  if(_saisieJeton)return _saisieJeton;
  _saisieJeton=new Promise(resolve=>{
    const overlay=document.createElement('div');
    overlay.id='jeton-overlay';
    overlay.style.cssText='position:fixed;inset:0;background:#1a2e4a;display:flex;align-items:center;justify-content:center;z-index:100001';
    overlay.innerHTML=`
      <form style="background:#fff;border-radius:10px;padding:32px 40px;width:400px;max-width:90vw;box-sizing:border-box">
        <h3 style="color:#1a3a5c;font-size:18px;font-weight:700;margin:0 0 8px">🔑 Jeton d'accès du poste</h3>
        <p id="jeton-message" style="color:#666;font-size:13px;line-height:1.5;margin:0"></p>
        <label for="jeton-saisie" style="display:block;font-size:12px;color:#555;font-weight:600;margin:16px 0 4px">Jeton GitHub</label>
        <input type="password" id="jeton-saisie" placeholder="github_pat_…" autocomplete="off" spellcheck="false" style="width:100%;box-sizing:border-box;padding:9px 12px;border:1.5px solid #ddd;border-radius:6px;font-size:13px">
        <div id="jeton-erreur" role="alert" style="color:#c0392b;font-size:12px;line-height:1.4;margin-top:8px;min-height:14px"></div>
        <button type="submit" style="width:100%;margin-top:14px;padding:12px;background:#276749;color:#fff;border:none;border-radius:6px;font-size:14px;font-weight:700;cursor:pointer">Enregistrer</button>
        <button type="button" id="jeton-annuler" style="width:100%;margin-top:8px;padding:10px;background:none;color:#555;border:none;font-size:13px;cursor:pointer">Annuler</button>
      </form>`;
    const el=id=>overlay.querySelector('#'+id);
    const btn=overlay.querySelector('button[type=submit]');
    const fermer=resultat=>{overlay.remove();_saisieJeton=null;resolve(resultat);};
    el('jeton-message').textContent=message;
    if(annulable)el('jeton-annuler').addEventListener('click',()=>fermer(false));
    else el('jeton-annuler').remove();
    overlay.querySelector('form').addEventListener('submit',async e=>{
      e.preventDefault();
      const jeton=el('jeton-saisie').value.trim();
      const err=el('jeton-erreur');
      err.textContent='';
      btn.disabled=true;btn.textContent='Vérification…';
      try{
        await verifierJeton(jeton);
        localStorage.setItem(CLE_JETON,jeton);
        fermer(true);
      }catch(ex){
        err.textContent='Erreur : '+ex.message;
        btn.disabled=false;btn.textContent='Enregistrer';
      }
    });
    document.body.appendChild(overlay);
    el('jeton-saisie').focus();
  });
  return _saisieJeton;
}

// Réponse 401 : le jeton du poste est expiré ou révoqué. Redemande un jeton sans quitter
// la page, pour ne pas perdre une saisie en cours, et rend les en-têtes à réessayer.
async function renouvelerJeton(entetes){
  // Un autre appel a pu renouveler le jeton pendant cette requête
  if(entetes.Authorization==='Bearer '+getDataToken())
    await demanderJeton("Le jeton de ce poste a expiré ou a été révoqué. Saisissez le nouveau, fourni par l'administrateur de GESTOCK.");
  return {...entetes,'Authorization':'Bearer '+getDataToken()};
}

// Poste sans jeton : on le demande dès l'ouverture de la page.
window.addEventListener('DOMContentLoaded',async()=>{
  if(getDataToken())return;
  await demanderJeton("Ce poste n'a pas encore de jeton d'accès aux données. Saisissez celui fourni par l'administrateur de GESTOCK. Vous n'aurez à le faire qu'une fois.");
  location.reload();
});
