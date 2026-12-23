// GESTOCK — auteur.js
// Auteur des saisies, commun à toutes les pages. À charger avant common.js et le
// script de la page. Utilise currentUser (common.js, ou epi.html qui a sa version).
//
// L'identifiant vient de la session du navigateur : une indication, pas une preuve.

// Identifiant du compte connecté, enregistré dans le champ « par » des mouvements.
// Garder l'identifiant court : mouvements.json devient instable au-delà de 500 Ko.
function auteurSaisie(){
  return (currentUser&&currentUser.login)||'';
}

// Ajouté au message de chaque commit de données : trace aussi les modifications et
// suppressions qui ne créent pas de mouvement (fiches, seuils, comptes…).
function mentionAuteur(){
  const login=auteurSaisie();
  return login?' par '+login:'';
}
