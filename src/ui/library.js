"use strict";
/* ================= Bibliothèque ================= */
function vignette(d){const c=rendre(d);c.className="vignette";c.style.background=rouleauDe(d).couleur;return c}
function cartes(){
  $("#liste").replaceChildren(...biblio.map(d=>{
    const b=document.createElement("button");b.className="carte"+(d.id===doc.id?" ici":"");
    const s=document.createElement("span");s.textContent=d.nom||"Sans nom";b.append(vignette(d),s);b.onclick=()=>ouvrir(d);return b}));
  fileVue();
}
$("#nouvelle").onclick=nouvelle;
$("#nom").oninput=e=>{doc.nom=e.target.value;change(false)};
function nouvelle(){const d=neuve(),r=reglages.rouleaux.find(r=>r.id===reglages.enPlace);d.rouleau=r.id;d.lon=r.lon;d.lar=r.lar;d.items[0].w=d.lon*DPM-16;biblio.unshift(d);ouvrir(d);sel=d.items[0].id;dessiner();panneau();$("#pTexte").select()}
$("#dupliquer").onclick=()=>{valider();const d=JSON.parse(JSON.stringify(doc));d.id=uid();d.nom+=" (copie)";biblio.unshift(d);ouvrir(d)};
$("#supprimer").onclick=()=>{
  valider();const d=doc,i=biblio.indexOf(d);biblio.splice(i,1);if(!biblio.length)biblio.push(neuve());ouvrir(biblio[Math.min(i,biblio.length-1)]);
  avis(`« ${d.nom} » supprimée.`,"Remettre",()=>{biblio.splice(i,0,d);ouvrir(d)});
};
$("#exporter").onclick=()=>{valider();const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify({format:"etiquettes-1",biblio,reglages})],{type:"application/json"}));a.download="mes-etiquettes.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)};
$("#importer").onclick=()=>$("#sauvegarde").click();
const num=(v,a,b,d)=>Number.isFinite(+v)?borne(Math.round(+v),a,b):d;
function assainir(d){                        // un fichier importé ne doit rien casser ; tourné à 90°, un élément peut être aussi haut que l'étiquette est longue (960 points)
  const s=d.serie&&typeof d.serie==="object"?Object.fromEntries(Object.entries(SERIE).map(([k,[a,b]])=>[k,num(d.serie[k],a,b,a)])):null;if(s&&s.a<s.de)s.a=s.de;
  return{id:uid(),nom:String(d.nom||"Sans nom").slice(0,60),lon:num(d.lon,10,120,30),lar:num(d.lar,12,16,14),rouleau:String(d.rouleau||""),serie:s,
    items:d.items.filter(i=>i&&NOMS[i.type]&&(i.type!=="image"||/^data:image\//.test(i.src))&&(i.type!=="icone"||Object.hasOwn(ICONES,i.icone)||/^data:image\//.test(i.src))).map(i=>({id:uid(),type:i.type,x:num(i.x,-960,960,0),y:num(i.y,-960,960,0),w:num(i.w,1,960,80),h:num(i.h,1,960,40),
      texte:String(i.texte??""),police:num(i.police,0,POLICES.length-1,0),taille:num(i.taille,0,110,0),align:["left","center","right"].includes(i.align)?i.align:"center",rot:angle(num(i.rot,-180,180,0)),mh:!!i.mh,mv:!!i.mv,verrou:!!i.verrou,...(i.type!=="icone"?{}:/^data:image\//.test(i.src)?{icone:"",src:i.src,nom:String(i.nom||"").slice(0,40)}:{icone:i.icone}),inverse:!!i.inverse,photo:!!i.photo,lum:num(i.lum,-110,110,0),ep:num(i.ep,1,14,3),rond:num(i.rond,0,46,8),...(i.type==="image"?{src:i.src}:{}),...(i.type==="trait"&&Object.hasOwn(TRAITS,i.style)?{style:i.style}:{})}))};
}
const assainirCal=v=>({x:num(v?.x,-400,400,0),y:num(v?.y,-96,96,0)});
function importerRouleaux(j,etiquettes){      // un rouleau identique déjà présent est réutilisé
  for(const r of Array.isArray(j?.rouleaux)?j.rouleaux:[]){
    if(!r||typeof r.id!=="string")continue;
    const n={id:r.id,nom:String(r.nom||"Rouleau").slice(0,30),lon:num(r.lon,10,120,30),lar:num(r.lar,12,16,14),couleur:/^#[0-9a-f]{6}$/i.test(r.couleur)?r.couleur:PAPIER,cal:assainirCal(r.cal)};
    const deja=reglages.rouleaux.find(o=>o.nom===n.nom&&o.lon===n.lon&&o.lar===n.lar&&o.couleur===n.couleur);
    if(deja){for(const d of etiquettes)if(d.rouleau===n.id)d.rouleau=deja.id;continue}
    if(reglages.rouleaux.some(o=>o.id===n.id)){const ancien=n.id;n.id=uid();for(const d of etiquettes)if(d.rouleau===ancien)d.rouleau=n.id}
    reglages.rouleaux.push(n);
  }
}
$("#sauvegarde").onchange=async e=>{
  const f=e.target.files[0];e.target.value="";if(!f)return;
  try{const j=JSON.parse(await f.text());const n=j.biblio.filter(d=>d&&Array.isArray(d.items)).map(assainir);if(!n.length)throw 0;
    valider();importerRouleaux(j.reglages,n);for(const[k,v]of Object.entries(j.reglages?.cal||{}))if(/^\d+x\d+$/.test(k)&&!reglages.cal[k])reglages.cal[k]=assainirCal(v);n.forEach(rattacher);biblio.unshift(...n);garderReglages();ouvrir(n[0]);avis(`${n.length} étiquette${n.length>1?"s ajoutées":" ajoutée"}.`)}
  catch{avis("Ce fichier n'est pas une sauvegarde d'étiquettes.")}
};
function densite(){document.querySelectorAll("[data-d]").forEach(b=>b.setAttribute("aria-pressed",+b.dataset.d===reglages.densite))}
document.querySelectorAll("[data-d]").forEach(b=>b.onclick=()=>{reglages.densite=+b.dataset.d;garderReglages();densite()});

const barreNavigateur=()=>document.querySelector("meta[name=theme-color]").content=getComputedStyle(document.documentElement).getPropertyValue("--fond").trim();
barreNavigateur();
$("#theme").checked=document.documentElement.dataset.theme==="clair";
$("#theme").onchange=e=>{const t=e.target.checked?"clair":"sombre";document.documentElement.dataset.theme=t;ecrire("etq.theme",t);barreNavigateur()};

let tAvis;
function avis(t,b,f,tenir){const a=$("#avis");a.replaceChildren(document.createTextNode(t));if(b){const n=document.createElement("button");n.textContent=b;n.onclick=()=>{a.hidden=true;f()};a.append(n)}a.hidden=false;clearTimeout(tAvis);if(!tenir)tAvis=setTimeout(()=>a.hidden=true,b?9000:6000)}
