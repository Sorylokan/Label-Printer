"use strict";
/* ================= Alignement ================= */
let cx=0,cy=0;                               // position constatée de la croix, en mm
function texteCal(){const d=decal();$("#calTexte").textContent=d.x||d.y?`Correction pour ce rouleau : ${fr(d.x/DPM)} mm en longueur, ${fr(d.y/DPM)} mm en hauteur`:"Pas encore réglé pour ce rouleau."}
function croix(){
  cx=borne(Math.round(cx*8)/8,0,doc.lon);cy=borne(Math.round(cy*8)/8,0,doc.lar);
  $("#calCroix").style.left=cx/doc.lon*100+"%";$("#calCroix").style.top=cy/doc.lar*100+"%";$("#calX").value=cx;$("#calY").value=cy;
}
const corr=()=>({x:Math.round((doc.lon/2-cx)*DPM),y:Math.round((doc.lar/2-cy)*DPM)});
$("#calibrer").onclick=async()=>{if(!await rouleauPret(rouleauDe(doc),"On va régler son alignement."))return;const d=decal();cx=doc.lon/2-d.x/DPM;cy=doc.lar/2-d.y/DPM;$("#calEtq").style.setProperty("--papier",rouleauDe(doc).couleur);$("#calEtq").style.aspectRatio=doc.lon+"/"+doc.lar;$("#calMsg").textContent="";croix();$("#cal").showModal()};
const viser=e=>{const r=$("#calEtq").getBoundingClientRect();cx=(e.clientX-r.left)/r.width*doc.lon;cy=(e.clientY-r.top)/r.height*doc.lar;croix()};
$("#calEtq").onpointerdown=e=>{$("#calEtq").setPointerCapture(e.pointerId);viser(e)};
$("#calEtq").onpointermove=e=>{if(e.buttons)viser(e)};
$("#calEtq").onkeydown=e=>{const m={ArrowLeft:[-.125,0],ArrowRight:[.125,0],ArrowUp:[0,-.125],ArrowDown:[0,.125]}[e.key];if(m){e.preventDefault();cx+=m[0];cy+=m[1];croix()}};
$("#calX").onchange=e=>{cx=+e.target.value;croix()};$("#calY").onchange=e=>{cy=+e.target.value;croix()};
const direCal=t=>$("#calMsg").textContent=t;
$("#calTest").onclick=()=>lancer([{rendu:mire,d:{x:0,y:0}}],direCal);
$("#calVerif").onclick=()=>lancer([{rendu:mire,d:corr()}],direCal);
$("#calZero").onclick=()=>{cx=doc.lon/2;cy=doc.lar/2;croix()};
$("#calFermer").onclick=()=>$("#cal").close();
$("#calOk").onclick=()=>{rouleauDe(doc).cal=corr();garderReglages();$("#cal").close();texteCal();dessiner()};
