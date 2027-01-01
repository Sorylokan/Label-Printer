"use strict";
/* ================= Alignement ================= */
/* `pousse` est le décalage demandé, en points : vers la droite et vers le bas quand il est positif.
   L'écran montre ce décalage et rien d'autre ; il ne change jamais tout seul, même après une impression. */
let pousse={x:0,y:0},essai="";               // essai : le décalage du dernier test imprimé
const PAS_CAL=2,BORD=40;                     // un quart de mm par appui ; 5 mm visibles autour de l'étiquette
const pousseTxt=(v,moins,plus)=>`${fr(Math.abs(v)/DPM)} mm ${v<0?moins:plus}`;
function texteCal(){
  const d=decal(),t=[d.x&&pousseTxt(d.x,"vers la gauche","vers la droite"),d.y&&pousseTxt(d.y,"vers le haut","vers le bas")].filter(Boolean);
  $("#calTexte").textContent=t.length?`Sur ce rouleau, l'impression est poussée de ${t.join(" et ")}.`:"Aucune correction sur ce rouleau.";
}
function vueCal(){
  const{x,y}=pousse,teste=essai===x+","+y;
  $("#calX").textContent=x?pousseTxt(x,"vers la gauche","vers la droite"):"Longueur : 0 mm";
  $("#calY").textContent=y?pousseTxt(y,"vers le haut","vers le bas"):"Hauteur : 0 mm";
  $("#calZero").hidden=!x&&!y;$("#calTest").classList.toggle("fort",!teste);$("#calOk").classList.toggle("fort",teste);
  const w=W(),h=doc.lar*DPM,e=$("#calDessin"),c=e.getContext("2d"),croix=croixGraduee(w+2*BORD,h+2*BORD,BORD+w/2+x,BORD+h/2+y);
  e.width=croix.width;e.height=croix.height;
  c.drawImage(croix,0,0);c.globalCompositeOperation="source-in";c.fillStyle=getComputedStyle(e).color;c.globalAlpha=.45;c.fillRect(0,0,e.width,e.height);   // hors de l'étiquette : en gris
  c.globalCompositeOperation="source-over";c.globalAlpha=1;
  c.save();c.beginPath();c.roundRect(BORD,BORD,w,h,8);c.clip();c.fillStyle=rouleauDe(doc).couleur;c.fillRect(BORD,BORD,w,h);c.drawImage(croix,0,0);c.restore();
  c.strokeStyle=c.fillStyle=getComputedStyle(e).color;c.globalAlpha=.45;c.lineWidth=2;c.beginPath();c.roundRect(BORD-1,BORD-1,w+2,h+2,9);c.stroke();
}
function pousser(x,y){
  if(imp.occupe)return;const r=(v,m)=>borne(Math.round(v),-m,m);
  pousse={x:r(x,W()/2),y:r(y,TETE/2)};vueCal();
}
$("#calibrer").onclick=async()=>{
  if(imp.occupe||!await rouleauPret(rouleauDe(doc),"On va régler son alignement."))return;
  pousse={...decal()};essai="";$("#calMsg").textContent="";
  $("#calRepere").textContent=`L'écran montre ton décalage, pas le résultat. C'est sur l'étiquette que la croix doit être au milieu, avec ${fr(doc.lon/2)} à chaque bout.`;
  $("#cal").showModal();vueCal();
};
let prise=null;                              // le dessin suit le doigt sans sauter dessous
$("#calEtq").onpointerdown=e=>{$("#calEtq").setPointerCapture(e.pointerId);prise={x:e.clientX,y:e.clientY,o:pousse,k:$("#calDessin").width/$("#calEtq").clientWidth}};
$("#calEtq").onpointermove=e=>{if(!prise)return;const q=v=>Math.round(v*prise.k/PAS_CAL)*PAS_CAL;pousser(prise.o.x+q(e.clientX-prise.x),prise.o.y+q(e.clientY-prise.y))};
$("#calEtq").onpointerup=$("#calEtq").onpointercancel=()=>{prise=null};
const pasCal=(x,y)=>pousser(pousse.x+x*PAS_CAL,pousse.y+y*PAS_CAL);
$("#calEtq").onkeydown=e=>{const m={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(m){e.preventDefault();pasCal(...m)}};
document.querySelectorAll("[data-cal]").forEach(b=>b.onclick=()=>pasCal(...b.dataset.cal.split(",").map(Number)));
$("#calTest").onclick=async()=>{
  const{x,y}=pousse;
  if(await lancer([{d:{x:0,y:0},rendu:()=>mire(x,y)}],t=>$("#calMsg").textContent=t)){
    essai=x+","+y;vueCal();$("#calMsg").textContent="Croix au milieu de l'étiquette ? Enregistre. Sinon, pousse encore un peu et réimprime. Un bord blanc est normal : l'imprimante ne peut pas aller jusque-là."}
};
$("#calZero").onclick=()=>pousser(0,0);
$("#calFermer").onclick=()=>$("#cal").close();
$("#calOk").onclick=()=>{rouleauDe(doc).cal={...pousse};garderReglages();$("#cal").close();texteCal();dessiner()};
