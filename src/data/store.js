"use strict";
const $=s=>document.querySelector(s);
const DPM=8, TETE=96;                       // 8 points par mm, tête de 96 points (12 mm)
// [famille, graisse, nom affiché, calée sur l'encre]. Ajouter à la fin seulement : les étiquettes retiennent le rang.
const POLICES=[["Barlow",700,"Barlow, simple"],["Bebas Neue",400,"Bebas, affiche"],["Fredoka",600,"Fredoka, rond"],["Caveat",700,"Caveat, manuscrit",true],["Zilla Slab",600,"Zilla, empattements"],["Space Mono",700,"Space Mono, machine"],
  ["Pacifico",400,"Pacifico, pinceau rond",true],["Lobster",400,"Lobster, enseigne",true],["Permanent Marker",400,"Marqueur, feutre",true],["Amatic SC",700,"Amatic, fin et étroit",true],
  ["Chewy",400,"Chewy, bonbon",true],["Righteous",400,"Righteous, rétro",true],["Bungee",400,"Bungee, gros panneau",true],["Press Start 2P",400,"Pixel, jeu vidéo",true]];
const borne=(v,a,b)=>Math.min(b,Math.max(a,v));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const fr=n=>String(Math.round(n*100)/100).replace(".",",");
const lire=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v??d}catch{return d}};
const ecrire=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}};

/* ================= Données ================= */
const PAPIER="#e6dcc6";
const SERIE={de:[0,9999],a:[0,9999],pas:[1,100],chiffres:[1,4]}, SERIE_MAX=200;   // bornes de la numérotation
const neuve=()=>({id:uid(),nom:"Nouvelle étiquette",lon:30,lar:14,items:[{id:uid(),type:"texte",texte:"Bonjour",police:0,taille:0,align:"center",inverse:false,x:8,y:8,w:224,h:80}]});
let biblio=lire("etq.biblio",[]).filter(d=>d&&Array.isArray(d.items));
if(!biblio.length)biblio=[neuve()];
let doc=biblio.find(d=>d.id===lire("etq.courante",""))||biblio[0];
let reglages=Object.assign({densite:1,cal:{},rouleaux:[],enPlace:""},lire("etq.reglages",{}));
const garderReglages=()=>ecrire("etq.reglages",reglages);

/* Chaque étiquette appartient à un rouleau (taille, couleur, alignement). */
const rouleauDe=d=>reglages.rouleaux.find(r=>r.id===d.rouleau)||reglages.rouleaux[0];
function rattacher(d){                       // étiquette d'avant les rouleaux, ou dont le rouleau a disparu
  if(reglages.rouleaux.some(r=>r.id===d.rouleau))return;
  let r=reglages.rouleaux.find(r=>r.lon===d.lon&&r.lar===d.lar);
  if(!r){r={id:uid(),nom:"Blanc",lon:d.lon,lar:d.lar,couleur:PAPIER,cal:reglages.cal[d.lon+"x"+d.lar]||{x:0,y:0}};reglages.rouleaux.push(r);garderReglages()}
  d.rouleau=r.id;
}
biblio.forEach(rattacher);
if(!reglages.rouleaux.some(r=>r.id===reglages.enPlace))reglages.enPlace=doc.rouleau;

/* Numérotation : le signe # d'un texte ou d'un QR code devient le numéro. */
const estSerie=d=>!!d.serie&&d.items.some(i=>i.texte?.includes("#"));
function valeurs(d){                         // ["01","02"…], ou [null] sans numérotation
  if(!estSerie(d))return[null];
  const{de,a,pas,chiffres}=d.serie,o=[];for(let n=de;n<=a&&o.length<SERIE_MAX;n+=pas)o.push(String(n).padStart(chiffres,"0"));return o;
}
let apercu=0;                                // rang du numéro affiché à l'écran
let sel=null, passe=[], futur=[], fige=JSON.stringify(doc);
const W=()=>Math.round(doc.lon*DPM);
const decal=()=>rouleauDe(doc).cal;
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
  const d=JSON.parse(fige),i=biblio.findIndex(b=>b.id===doc.id);biblio[i]=doc=d;rattacher(d);
  if(!item())sel=null;garder();tout();
}
function ouvrir(d){valider();rattacher(d);doc=d;sel=null;apercu=0;passe=[];futur=[];fige=JSON.stringify(doc);garder();tout()}
function tout(){$("#nom").value=doc.nom;dessiner();panneau();cartes();rouleaux();boutonsHist()}
