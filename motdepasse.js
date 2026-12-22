// GESTOCK — motdepasse.js
// Changement obligatoire du mot de passe provisoire, commun à toutes les pages.
// À charger avant le script de la page. Utilise ghRead, ghWrite, sha256 et currentUser
// (common.js, ou epi.html qui a ses propres versions).

// Enregistre le nouveau mot de passe d'un compte. Relit toujours users.json juste avant :
// écrire usersCache, vide si la session vient du navigateur, effacerait tous les comptes.
async function enregistrerMotDePasse(login,pwd){
  const hash=await sha256(pwd);
  const users=await ghRead('data/users.json');
  const user=Array.isArray(users)?users.find(u=>u.login===login):null;
  if(!user)throw new Error('compte introuvable, mot de passe non modifié.');
  if(hash===user.hash)throw new Error("choisissez un mot de passe différent de l'actuel.");
  user.hash=hash;
  user.premiere_connexion=false;
  await ghWrite('data/users.json',users);
}

let _changementMdp=null;

// Affiche la fenêtre de changement par-dessus la page. La promesse n'aboutit
// qu'une fois le nouveau mot de passe enregistré.
function imposerChangementMdp(login){
  if(_changementMdp)return _changementMdp;
  _changementMdp=new Promise(resolve=>{
    const champ='width:100%;box-sizing:border-box;padding:9px 12px;border:1.5px solid #ddd;border-radius:6px;font-size:13px';
    const label='display:block;font-size:12px;color:#555;font-weight:600;margin:12px 0 4px';
    const overlay=document.createElement('div');
    overlay.id='mdp-overlay';
    overlay.style.cssText='position:fixed;inset:0;background:#1a2e4a;display:flex;align-items:center;justify-content:center;z-index:100000';
    overlay.innerHTML=`
      <form style="background:#fff;border-radius:10px;padding:32px 40px;width:360px;max-width:90vw;box-sizing:border-box">
        <h3 style="color:#1a3a5c;font-size:18px;font-weight:700;margin:0 0 8px">🔐 Changement de mot de passe</h3>
        <p style="color:#666;font-size:13px;margin:0">Votre mot de passe est provisoire. Choisissez un mot de passe personnel pour continuer.</p>
        <label for="mdp-nouveau" style="${label}">Nouveau mot de passe</label>
        <input type="password" id="mdp-nouveau" placeholder="8 caractères minimum" autocomplete="new-password" style="${champ}">
        <label for="mdp-confirmation" style="${label}">Confirmer le mot de passe</label>
        <input type="password" id="mdp-confirmation" placeholder="Répétez le mot de passe" autocomplete="new-password" style="${champ}">
        <div id="mdp-erreur" role="alert" style="color:#c0392b;font-size:12px;margin-top:8px;min-height:14px"></div>
        <button type="submit" style="width:100%;margin-top:14px;padding:12px;background:#276749;color:#fff;border:none;border-radius:6px;font-size:14px;font-weight:700;cursor:pointer">Valider</button>
      </form>`;
    const el=id=>overlay.querySelector('#'+id);
    const btn=overlay.querySelector('button');
    overlay.querySelector('form').addEventListener('submit',async e=>{
      e.preventDefault();
      const pwd=el('mdp-nouveau').value;
      const err=el('mdp-erreur');
      err.textContent='';
      if(pwd.length<8){err.textContent='8 caractères minimum.';return;}
      if(pwd!==el('mdp-confirmation').value){err.textContent='Les mots de passe ne correspondent pas.';return;}
      btn.disabled=true;btn.textContent='Enregistrement…';
      try{
        await enregistrerMotDePasse(login,pwd);
        overlay.remove();
        _changementMdp=null;
        resolve();
      }catch(ex){
        err.textContent='Erreur : '+ex.message;
        btn.disabled=false;btn.textContent='Valider';
      }
    });
    document.body.appendChild(overlay);
    el('mdp-nouveau').focus();
  });
  return _changementMdp;
}

// Session déjà ouverte dans le navigateur : la connexion n'est pas repassée,
// il faut donc vérifier ici si le mot de passe a été réinitialisé entre-temps.
window.addEventListener('DOMContentLoaded',async()=>{
  if(!currentUser)return;
  const login=currentUser.login;
  try{
    const users=await ghRead('data/users.json');
    const user=(users||[]).find(u=>u.login===login);
    if(user&&user.premiere_connexion)await imposerChangementMdp(login);
  }catch(e){console.error('vérification du mot de passe provisoire',e);}
});
