"use strict";

$("#annuler").onclick = annuler;
$("#retablir").onclick = retablir;
addEventListener("pagehide", valider);

traduirePage();
noirceur();
afficherEtat();
garder();
selection = doc.items[0]?.id ?? null;
toutAfficher();
onglet(selection ? "modifier" : "ajouter");

// Un canvas n'attend pas les polices : on redessine quand elles sont arrivées, ou en échec.
Promise.allSettled(
  POLICES.map(({ famille, graisse }) => document.fonts.load(`${graisse} 20px "${famille}"`, "Aé")),
).then(() => {
  dessiner();
  cartes();
});
