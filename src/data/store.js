"use strict";
const $=s=>document.querySelector(s);
const DPM=8, TETE=96;                       // 8 points par mm, tête de 96 points (12 mm)
const POLICES=[["Barlow",700,"Barlow, simple"],["Bebas Neue",400,"Bebas, affiche"],["Fredoka",600,"Fredoka, rond"],["Caveat",700,"Caveat, manuscrit"],["Zilla Slab",600,"Zilla, empattements"],["Space Mono",700,"Space Mono, machine"]];
const borne=(v,a,b)=>Math.min(b,Math.max(a,v));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const fr=n=>String(Math.round(n*100)/100).replace(".",",");
const lire=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v??d}catch{return d}};
const ecrire=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}};

/* ================= Données ================= */
const neuve=()=>({id:uid(),nom:"Nouvelle étiquette",lon:30,lar:14,items:[{id:uid(),type:"texte",texte:"Bonjour",police:0,taille:0,align:"center",inverse:false,x:8,y:8,w:224,h:80}]});
let biblio=lire("etq.biblio",[]).filter(d=>d&&Array.isArray(d.items));
if(!biblio.length)biblio=[neuve()];
let doc=biblio.find(d=>d.id===lire("etq.courante",""))||biblio[0];
let reglages=Object.assign({densite:1,cal:{}},lire("etq.reglages",{}));
let sel=null, passe=[], futur=[], fige=JSON.stringify(doc);
const W=()=>Math.round(doc.lon*DPM);
const cle=()=>doc.lon+"x"+doc.lar;
const decal=()=>reglages.cal[cle()]||{x:0,y:0};
const item=()=>doc.items.find(i=>i.id===sel);

function garder(){
  ecrire("etq.courante",doc.id);
  if(!ecrire("etq.biblio",biblio))avis("Le stockage du navigateur est plein : sauvegarde tes étiquettes puis supprimes-en.");
}
let tHist;
function change(tout=true){                 // à appeler après chaque modification
  clearTimeout(tHist);tHist=setTimeout(valider,350);
  dessiner();if(tout)panneau();else couches();
}
function valider(){
  clearTimeout(tHist);const s=JSON.stringify(doc);
  if(s!==fige){passe.push(fige);if(passe.length>60)passe.shift();futur=[];fige=s;garder();cartes()}
  boutonsHist();
}
function boutonsHist(){$("#annuler").disabled=!passe.length;$("#retablir").disabled=!futur.length}
function remonter(de,vers){
  valider();if(!de.length)return;
  vers.push(fige);fige=de.pop();
  const d=JSON.parse(fige),i=biblio.findIndex(b=>b.id===doc.id);biblio[i]=doc=d;
  if(!item())sel=null;garder();tout();
}
function ouvrir(d){valider();doc=d;sel=null;passe=[];futur=[];fige=JSON.stringify(doc);garder();tout()}
function tout(){$("#nom").value=doc.nom;$("#lon").value=doc.lon;$("#lar").value=doc.lar;dessiner();panneau();cartes();boutonsHist();texteCal()}
