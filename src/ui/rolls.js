"use strict";
/* ================= Rouleaux ================= */
const mm=r=>`${fr(r.lar)} × ${fr(r.lon)}`;
const TAILLES=[[12,22],[12,30],[12,40],[14,30],[15,30],[15,50]];
const COULEURS=[["Blanc",PAPIER],["Jaune","#e6c564"],["Orange","#dd9a63"],["Rose","#dfa0aa"],["Violet","#b9a3cf"],["Bleu","#93b6c9"],["Vert","#a3bf95"],["Argent","#b9b8b4"]];

function rouleaux(){
  const ici=rouleauDe(doc),plusieurs=reglages.rouleaux.length>1;
  $("#rouleaux").replaceChildren(...reglages.rouleaux.map(r=>{
    const d=document.createElement("div"),choisi=r===ici;d.className="rang"+(choisi?" ici":"");
    d.innerHTML=`<button class="qui" aria-pressed="${choisi}"><i class="pastille"></i><span class="g"><b></b>${plusieurs&&r.id===reglages.enPlace?"<small>dans l'imprimante</small>":""}</span><span class="mesures">${mm(r)} mm</span></button>${choisi?`<button class="rond" aria-label="Modifier ce rouleau" title="Modifier">${ic("crayon")}</button>`:""}`;
    d.querySelector("b").textContent=r.nom;d.querySelector("i").style.background=r.couleur;
    d.querySelector(".qui").onclick=()=>prendre(r);if(choisi)d.querySelector(".rond").onclick=()=>fiche(r);
    return d}));
  texteCal();
}
function adapter(d,lon,lar){                 // change la taille d'une étiquette en gardant sa mise en page
  const avant=doc;doc=d;                     // tourner() travaille sur l'étiquette ouverte
  if(lon!==d.lon){const r=lon/d.lon,l=lon*DPM;for(const i of d.items){
    if(i.rot){const c=(i.x+i.w/2)*r;placer(i,c,i.y+i.h/2);continue}delete i.bw;delete i.bh;
    if(["qr","image","icone"].includes(i.type)){i.x=Math.round(i.x*r);if(i.w>l){i.w=l;if(i.type!=="image")i.h=l}i.x=borne(i.x,0,l-i.w)}
    else{i.x=Math.round(i.x*r);i.w=Math.max(1,Math.round(i.w*r))}}}
  d.lon=lon;d.lar=lar;for(const i of d.items)if(i.rot)tourner(i,i.rot);
  doc=avant;
}
function prendre(r){adapter(doc,r.lon,r.lar);doc.rouleau=r.id;change();rouleaux()}

/* ---------- Fiche d'un rouleau ---------- */
let enFiche=null;
function fiche(r){
  enFiche=r;$("#ficheTitre").textContent=r?"Modifier le rouleau":"Nouveau rouleau";
  const v=r||{nom:"Jaune",lar:14,lon:30,couleur:COULEURS[1][1]};
  $("#rNom").value=v.nom;$("#rLar").value=v.lar;$("#rLon").value=v.lon;$("#rCouleur").value=v.couleur;
  $("#ficheOter").hidden=!r||reglages.rouleaux.length<2;$("#ficheMsg").textContent="";
  marquer();$("#fiche").showModal();
}
function marquer(){
  document.querySelectorAll("#rTailles button").forEach((b,i)=>b.setAttribute("aria-pressed",+$("#rLar").value===TAILLES[i][0]&&+$("#rLon").value===TAILLES[i][1]));
  document.querySelectorAll("#rCouleurs button").forEach((b,i)=>b.setAttribute("aria-pressed",$("#rCouleur").value===COULEURS[i][1]));
}
$("#rTailles").innerHTML=TAILLES.map(([a,b])=>`<button>${a} × ${b}</button>`).join("");
document.querySelectorAll("#rTailles button").forEach((b,i)=>b.onclick=()=>{[$("#rLar").value,$("#rLon").value]=TAILLES[i];marquer()});
$("#rCouleurs").innerHTML=COULEURS.map(([n,c])=>`<button aria-label="${n}" title="${n}" style="background:${c}"></button>`).join("");
document.querySelectorAll("#rCouleurs button").forEach((b,i)=>b.onclick=()=>{
  const n=$("#rNom").value.trim();if(!n||COULEURS.some(c=>c[0]===n))$("#rNom").value=COULEURS[i][0];   // ne remplace pas un nom choisi à la main
  $("#rCouleur").value=COULEURS[i][1];marquer()});
for(const n of["#rLar","#rLon","#rCouleur"])$(n).oninput=marquer;
$("#ajouterRouleau").onclick=()=>fiche(null);
$("#ficheNon").onclick=()=>$("#fiche").close();
$("#ficheOk").onclick=()=>{
  const v={nom:$("#rNom").value.trim()||"Rouleau",lon:num($("#rLon").value,10,120,30),lar:num($("#rLar").value,12,16,14),couleur:$("#rCouleur").value};
  $("#fiche").close();valider();
  if(!enFiche){const r={id:uid(),...v,cal:{x:0,y:0}};reglages.rouleaux.push(r);garderReglages();prendre(r);return}
  Object.assign(enFiche,v);garderReglages();
  for(const d of biblio)if(d.rouleau===enFiche.id)adapter(d,v.lon,v.lar);
  passe=[];futur=[];fige=JSON.stringify(doc);garder();tout();                     // annuler ramènerait l'ancienne taille
};
$("#ficheOter").onclick=()=>{
  const n=biblio.filter(d=>d.rouleau===enFiche.id).length;
  if(n){$("#ficheMsg").textContent=n>1?`${n} étiquettes utilisent ce rouleau. Change-les de rouleau d'abord.`:"Une étiquette utilise ce rouleau. Change-la de rouleau d'abord.";return}
  const r=enFiche,place=reglages.enPlace;reglages.rouleaux=reglages.rouleaux.filter(o=>o!==r);if(reglages.enPlace===enFiche.id)reglages.enPlace=doc.rouleau;
  garderReglages();$("#fiche").close();rouleaux();
  avis(`Rouleau « ${r.nom} » supprimé.`,"Remettre",()=>{reglages.rouleaux.push(r);reglages.enPlace=place;garderReglages();rouleaux()});
};
