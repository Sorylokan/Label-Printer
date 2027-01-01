"use strict";
/* ================= Alignement ================= */
/* On imprime une croix avec la correction `base`, puis on indique de combien elle est sortie de travers (`ecart`).
   Nouvelle correction = base - écart. Chaque impression repart de la correction précédente : on affine au lieu de recommencer. */
let base={x:0,y:0},ecart={x:0,y:0},sortie=false;   // en points ; sortie : un test a été imprimé depuis l'ouverture
const PAS_CAL=2;                                   // un quart de mm
const corr=()=>({x:borne(base.x-ecart.x,-W(),W()),y:borne(base.y-ecart.y,-TETE,TETE)});
const ecartTxt=(v,moins,plus)=>`${fr(Math.abs(v)/DPM)} mm ${v<0?moins:plus}`;
function texteCal(){
  const d=decal(),t=[d.x&&ecartTxt(d.x,"vers la gauche","vers la droite"),d.y&&ecartTxt(d.y,"vers le haut","vers le bas")].filter(Boolean);
  $("#calTexte").textContent=t.length?`Sur ce rouleau, l'impression est ramenée de ${t.join(" et ")}.`:"Aucune correction sur ce rouleau.";
}
function vueCal(){
  const bouge=ecart.x||ecart.y,c=corr(),d=decal(),garde=c.x===d.x&&c.y===d.y;
  $("#calSuite").hidden=!sortie;
  $("#calAide").textContent=sortie?"Tiens l'étiquette avec le mot « haut » en haut à gauche. Si la croix est bien au milieu, enregistre. Sinon, fais glisser le dessin pour qu'il soit placé comme sur la vraie étiquette, puis réimprime."
    :"Imprime une étiquette de test. Tu la compareras ensuite avec l'écran."+(base.x||base.y?" Le réglage actuel est déjà appliqué.":"");
  $("#calTest").textContent=!sortie?"Imprimer le test":bouge?"Corriger et réimprimer":"Réimprimer le test";
  $("#calTest").classList.toggle("fort",!sortie||!!bouge);$("#calOk").classList.toggle("fort",sortie&&!bouge);
  $("#calOk").disabled=!sortie&&garde;$("#calZero").hidden=!c.x&&!c.y;
  $("#calX").textContent=ecart.x?ecartTxt(ecart.x,"trop à gauche","trop à droite"):"Au milieu en longueur";
  $("#calY").textContent=ecart.y?ecartTxt(ecart.y,"trop haut","trop bas"):"Au milieu en hauteur";
  // l'écran montre ce que l'imprimante a pu sortir : la correction coupe un bout du dessin, l'écart déplace le tout
  const z=toile(W(),TETE),e=$("#calDessin");z.getContext("2d").drawImage(mire(),base.x,base.y);
  e.width=W();e.height=doc.lar*DPM;e.getContext("2d").drawImage(z,ecart.x-base.x,(e.height-TETE)/2+ecart.y-base.y);
}
function bougerCal(x,y){
  if(imp.occupe)return;const r=(v,m)=>borne(Math.round(v/PAS_CAL)*PAS_CAL,-m,m);
  ecart={x:r(x,W()/2),y:r(y,doc.lar*DPM/2)};vueCal();
}
$("#calibrer").onclick=async()=>{
  if(imp.occupe||!await rouleauPret(rouleauDe(doc),"On va régler son alignement."))return;
  base={...decal()};ecart={x:0,y:0};sortie=false;$("#calMsg").textContent="";
  $("#calEtq").style.setProperty("--papier",rouleauDe(doc).couleur);vueCal();$("#cal").showModal();
};
let prise=null;                              // le dessin suit le doigt sans sauter dessous
$("#calEtq").onpointerdown=e=>{$("#calEtq").setPointerCapture(e.pointerId);prise={x:e.clientX,y:e.clientY,o:ecart,k:W()/$("#calEtq").clientWidth}};
$("#calEtq").onpointermove=e=>{if(prise)bougerCal(prise.o.x+(e.clientX-prise.x)*prise.k,prise.o.y+(e.clientY-prise.y)*prise.k)};
$("#calEtq").onpointerup=$("#calEtq").onpointercancel=()=>{prise=null};
const pasCal=(x,y)=>bougerCal(ecart.x+x*PAS_CAL,ecart.y+y*PAS_CAL);
$("#calEtq").onkeydown=e=>{const m={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(m){e.preventDefault();pasCal(...m)}};
document.querySelectorAll("[data-cal]").forEach(b=>b.onclick=()=>pasCal(...b.dataset.cal.split(",").map(Number)));
$("#calTest").onclick=async()=>{
  const d=corr();let partie=false;
  await lancer([{d,rendu:()=>{partie=true;return mire()}}],t=>$("#calMsg").textContent=t);
  if(partie){base=d;ecart={x:0,y:0};sortie=true;vueCal()}
};
$("#calZero").onclick=()=>{base={x:0,y:0};ecart={x:0,y:0};sortie=false;$("#calMsg").textContent="";vueCal()};
$("#calFermer").onclick=()=>$("#cal").close();
$("#calOk").onclick=()=>{rouleauDe(doc).cal=corr();garderReglages();$("#cal").close();texteCal();dessiner()};
