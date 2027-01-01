"use strict";
/* ================= File d'impression ================= */
// [{doc, copies, fait}] : fait compte les étiquettes déjà sorties, pour reprendre après un arrêt
const docDe=f=>biblio.find(d=>d.id===f.doc);
let file=lire("etq.file",[]);
file=(Array.isArray(file)?file:[]).filter(f=>f&&docDe(f)).map(f=>({doc:f.doc,copies:num(f.copies,1,50,1),fait:num(f.fait,0,SERIE_MAX,0)}));
const garderFile=()=>{ecrire("etq.file",file);fileVue()};
const prevues=f=>estSerie(docDe(f))?valeurs(docDe(f)).length:f.copies;
const reste=f=>Math.max(0,prevues(f)-f.fait);
const totalFile=()=>file.reduce((s,f)=>s+reste(f),0);

function parRouleau(){                       // le rouleau en place d'abord, puis dans l'ordre de la file
  const g=new Map();for(const f of file){const r=rouleauDe(docDe(f));if(!g.has(r))g.set(r,[]);g.get(r).push(f)}
  return[...g].sort((a,b)=>(b[0].id===reglages.enPlace)-(a[0].id===reglages.enPlace));
}
function fileVue(){
  file=file.filter(docDe);const n=totalFile(),g=parRouleau();
  $("#fileNb").textContent=n?` ${n}`:"";
  $("#fileListe").replaceChildren(...g.flatMap(([r,fs])=>{
    const t=document.createElement("h3");t.textContent=`${r.nom} ${mm(r)}`;
    return[t,...fs.map(f=>{
      const d=docDe(f),v=valeurs(d),l=document.createElement("div");l.className="rang"+(reste(f)?"":" fini");
      l.innerHTML=`<span class="g"><b></b><small></small></span>${estSerie(d)?"":`<span class="pas"><button aria-label="Une copie de moins">−</button><output>${f.copies}</output><button aria-label="Une copie de plus">+</button></span>`}<button class="rond" aria-label="Retirer de la file" title="Retirer">${ic("oter")}</button>`;
      l.prepend(vignette(d));l.querySelector("b").textContent=d.nom||"Sans nom";
      l.querySelector("small").textContent=[estSerie(d)&&`${v[0]} à ${v[v.length-1]}`,f.fait&&`${f.fait} imprimée${f.fait>1?"s":""}`].filter(Boolean).join(", ");
      l.querySelectorAll(".pas button").forEach((b,i)=>b.onclick=()=>{f.copies=borne(f.copies+(i?1:-1),Math.max(1,f.fait),50);garderFile()});
      l.querySelector(":scope>.rond").onclick=()=>{file=file.filter(x=>x!==f);garderFile()};
      return l})]}));
  $("#fileVide").hidden=!!file.length;$("#fileFin").hidden=!file.length;
  $("#fileNote").hidden=g.length<2;$("#fileNote").textContent=`${g.length} rouleaux : pause à chaque changement.`;
  $("#fileOk").textContent=file.some(f=>f.fait)?`Reprendre, ${n} à imprimer`:n>1?`Imprimer les ${n} étiquettes`:"Imprimer l'étiquette";
}
function vueFile(oui){document.body.classList.toggle("file",oui);document.querySelectorAll("[data-liste]").forEach(b=>b.setAttribute("aria-pressed",(b.dataset.liste==="file")===oui))}
document.querySelectorAll("[data-liste]").forEach(b=>b.onclick=()=>vueFile(b.dataset.liste==="file"));

$("#enFile").onclick=()=>{
  valider();const f=file.find(f=>f.doc===doc.id&&reste(f)),voir=()=>{onglet("biblio");vueFile(true)};
  if(f&&estSerie(doc))return avis("Cette série est déjà dans la file.","Voir la file",voir);
  if(f)f.copies=borne(f.copies+copies(),1,50);else file.push({doc:doc.id,copies:copies(),fait:0});
  garderFile();avis("Ajoutée à la file.","Voir la file",voir);
};
$("#fileVider").onclick=()=>{const avant=file;file=[];garderFile();avis("File vidée.","Remettre",()=>{file=avant;garderFile()})};
$("#fileOk").onclick=async()=>{
  valider();if(imp.occupe)return;const total=totalFile(),avant=file.map(f=>({...f,fait:0}));let n=0;
  for(const[r,fs]of parRouleau()){
    const travaux=fs.flatMap(f=>{const d=docDe(f),v=valeurs(d),s=estSerie(d);
      return Array.from({length:reste(f)},(_,i)=>{const k=f.fait+i;return{d:r.cal,rendu:async()=>{await chargees(d);return rendre(d,s?v[k]:null)},fini:()=>{f.fait++;garderFile()}}})});
    if(!travaux.length)continue;
    const fait=n?`${n} étiquette${n>1?"s":""} imprimée${n>1?"s":""}, `:"";
    if(!await rouleauPret(r,fait+(travaux.length>1?`${travaux.length} à imprimer sur celui-ci.`:"1 à imprimer sur celui-ci.")))return;
    if(!await lancer(travaux,direAvis,n,total))return;
    n+=travaux.length;
  }
  file=file.filter(reste);garderFile();                                           // garde ce qui a été ajouté pendant l'impression
  avis(n>1?`File terminée : ${n} étiquettes.`:"File terminée.","Remettre la file",()=>{file=avant;garderFile()});
};
