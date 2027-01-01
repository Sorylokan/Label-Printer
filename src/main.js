"use strict";
$("#annuler").onclick=()=>remonter(passe,futur);$("#retablir").onclick=()=>remonter(futur,passe);
addEventListener("pagehide",valider);
densite();etat();garder();sel=doc.items[0]?.id??null;tout();onglet(sel?"modifier":"ajouter");
Promise.allSettled(POLICES.map(p=>document.fonts.load(`${p[1]} 20px "${p[0]}"`,"Aé"))).then(()=>{dessiner();cartes()});
