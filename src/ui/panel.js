"use strict";
/* ================= Panneau de l'élément choisi ================= */
const NOMS={texte:"Texte",qr:"QR code",image:"Image",icone:"Icône",cadre:"Cadre",trait:"Trait"};
let vue="contenu";
const ic=n=>`<svg class="ic"><use href="#i-${n}"/></svg>`;
function onglet(n){
  document.body.dataset.onglet=n;
  document.querySelectorAll("#onglets button").forEach(b=>b.setAttribute("aria-current",b.dataset.onglet===n));
}
document.querySelectorAll("#onglets button").forEach(b=>b.onclick=()=>onglet(b.dataset.onglet));
document.querySelectorAll("[data-pas]").forEach(b=>b.onclick=()=>{
  const[id,p]=b.dataset.pas.split(","),n=$("#"+id);n.value=borne((+n.value||0)+ +p,+n.min,+n.max);n.dispatchEvent(new Event("change"));
});
let dernierSel=null,resterIci=false;
function nomDe(it){
  if(it.type==="texte")return it.texte.replace(/\s+/g," ").trim()||"Texte vide";
  if(it.type==="qr")return"QR : "+it.texte;
  if(it.type==="icone")return it.src?it.nom||"Mon icône":ICONES[it.icone]?.[0].split(" ")[0]||"Icône";
  return it.type==="trait"&&it.style&&it.style!=="plein"?"Trait, "+TRAITS[it.style].toLowerCase():NOMS[it.type];
}
function couches(){
  const l=$("#couches");
  if(!doc.items.length){l.innerHTML=`<p class="note">L'étiquette est vide. Commence par « Ajouter ».</p>`;return}
  l.replaceChildren(...doc.items.map((it,i)=>{
    const d=document.createElement("div");d.className="couche"+(it.id===sel?" ici":"");
    const perso=it.type==="icone";
    d.innerHTML=`<button class="qui">${perso&&it.src?"<img alt=''>":perso&&ICONES[it.icone]?`<svg class="ic plein" viewBox="0 0 24 24"><path d="${ICONES[it.icone][1]}"/></svg>`:ic(it.type)}<span></span></button>
      <button class="rond" data-c="haut" aria-label="Passer devant" title="Passer devant" ${i===doc.items.length-1?"disabled":""}>${ic("haut")}</button>
      <button class="rond" data-c="bas" aria-label="Passer derrière" title="Passer derrière" ${i?"":"disabled"}>${ic("bas")}</button>
      <button class="rond" data-c="verrou" aria-label="Verrouiller" title="Verrouiller" aria-pressed="${!!it.verrou}">${ic(it.verrou?"verrou":"libre")}</button>
      <button class="rond" data-c="modif" aria-label="Modifier" title="Modifier">${ic("crayon")}</button>`;
    d.querySelector("span").textContent=nomDe(it);if(perso&&it.src)d.querySelector("img").src=it.src;
    const choisir=()=>{resterIci=true;sel=it.id;dessiner();panneau();resterIci=false};
    d.querySelector(".qui").onclick=choisir;
    d.querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>{
      const c=b.dataset.c;
      if(c==="modif"){choisir();onglet("modifier");return}
      if(c==="verrou")it.verrou=!it.verrou;
      else{const j=i+(c==="haut"?1:-1);[doc.items[i],doc.items[j]]=[doc.items[j],doc.items[i]]}
      resterIci=true;change();resterIci=false;
    });
    return d}).reverse());
}
function panneau(){
  const it=item(),p=$("#props");couches();
  if(sel&&sel!==dernierSel){if(!resterIci)onglet("modifier");if(dernierSel)vue="contenu"}      // bascule seulement si la sélection a vraiment changé
  dernierSel=sel;
  if(!it){p.innerHTML=`<h2>Modifier</h2><div class="vide">${ic("doigt")}<p>Touche un élément sur l'étiquette pour le modifier. Glisse-le pour le déplacer, tire son coin pour l'agrandir.</p></div>`;return}
  const cur=(id,l,v,a,b,aff="")=>`<div class="champ"><label class="lib" for="${id}">${l}<b>${aff}</b></label><input type="range" id="${id}" min="${a}" max="${b}" value="${v}"></div>`;
  const coche=(id,l,v)=>`<label class="bascule"><span>${l}</span><input type="checkbox" role="switch" id="${id}" ${v?"checked":""}></label>`;
  const taille=()=>it.taille||"remplit la zone";
  let h=`<h2>${NOMS[it.type]}</h2><div class="tete"><div class="segments"><button data-vue="contenu" aria-pressed="${vue==="contenu"}">${NOMS[it.type]}</button><button data-vue="position" aria-pressed="${vue==="position"}">Position</button></div>
    <button class="rond" id="pCop" aria-label="Dupliquer" title="Dupliquer">${ic("copie")}</button><button class="rond" id="pOt" aria-label="Retirer" title="Retirer">${ic("oter")}</button></div>`;
  if(vue==="position"){
    const cote=surCote(it);
    h+=it.type==="qr"?`<p class="note" style="margin:0 0 6px">Un QR code reste droit : penché ou en miroir, beaucoup de téléphones ne le lisent plus.</p>`:
    `<div class="ligne"><label for="pAngle">Angle (degrés)</label><span class="pas"><button data-tour="-1" aria-label="Un degré de moins">−</button><input id="pAngle" type="number" min="-180" max="180" value="${it.rot||0}"><button data-tour="1" aria-label="Un degré de plus">+</button></span></div>
    <input type="range" id="pCurseur" min="-180" max="180" value="${it.rot||0}" aria-label="Angle">
    <div class="gestes"><button data-tour="-90">${ic("tourner-g")}−90°</button><button data-tour="90">${ic("tourner")}+90°</button><button id="pMh" aria-pressed="${!!(cote?it.mv:it.mh)}">${ic("miroirh")}Miroir H</button><button id="pMv" aria-pressed="${!!(cote?it.mh:it.mv)}">${ic("miroirv")}Miroir V</button></div>`;
    h+=`<div class="gestes" style="margin-top:8px;grid-template-columns:repeat(${it.type==="qr"?2:3},1fr)">${it.type==="qr"?"":`<button data-droit>${ic("trait")}Redresser</button>`}<button id="pMil">${ic("milieu")}Centrer</button><button id="pPlein">${ic("plein")}Remplir</button></div>`;
  }else{
  if(it.type==="texte")h+=`<textarea id="pTexte" aria-label="Texte"></textarea>
    <div class="champ polices">${POLICES.map((f,i)=>`<button data-po="${i}" aria-pressed="${i===it.police}" style="font-family:'${f[0]}';font-weight:${f[1]}">${f[2].split(",")[0]}</button>`).join("")}</div>
    <div class="champ segments">${[["left","gauche","À gauche"],["center","centre","Au centre"],["right","droite","À droite"]].map(a=>`<button data-al="${a[0]}" aria-label="${a[2]}" aria-pressed="${it.align===a[0]}">${ic(a[1])}</button>`).join("")}</div>
    ${cur("pTaille","Taille",it.taille,0,110,taille())}${coche("pInv","Clair sur fond noir",it.inverse)}`;
  if(it.type==="qr")h+=`<textarea id="pTexte" aria-label="Contenu du QR code"></textarea><p class="note" id="pQR"></p>`;
  if(it.type==="texte"||it.type==="qr"){const s=doc.serie,v=valeurs(doc),n=v.length;
    h+=`<div class="sec">${coche("pNum","Numéroter",s)}${s?`<div class="quatre">${[["de","De"],["a","À"],["pas","Pas"],["chiffres","Chiffres"]].map(([k,l])=>`<label>${l}<input type="number" inputmode="numeric" data-serie="${k}" min="${SERIE[k][0]}" max="${SERIE[k][1]}" value="${s[k]}"></label>`).join("")}</div>
      <p class="note">${v[0]==null?"Écris # dans un texte à l'endroit du numéro.":`${n} étiquette${n>1?"s":""}, de ${v[0]} à ${v[n-1]}${n===SERIE_MAX?" (le maximum)":""}. Le signe # est remplacé par le numéro.`}</p>`:""}</div>`}
  if(it.type==="image")h+=coche("pPhoto","Tramer (pour les photos)",it.photo)+coche("pInv","Inverser noir et clair",it.inverse)+cur("pLum","Luminosité",it.lum,-110,110);
  if(it.type==="cadre")h+=cur("pEp","Épaisseur",it.ep,1,14)+cur("pRond","Arrondi",it.rond,0,46);
  if(it.type==="icone")h+=`<button id="pIcone" style="width:100%">${ic("icone")}Changer d'icône</button>`+coche("pInv","Clair sur fond noir",it.inverse);
  if(it.type==="trait")h+=`<div class="gestes traits">${Object.entries(TRAITS).map(([k,l])=>`<button data-trait="${k}" aria-pressed="${k===(it.style||"plein")}">${l}</button>`).join("")}</div>`
    +(ondule(it)?cur("pEp","Épaisseur",it.ep,1,14)+cur("pHaut","Hauteur",it.h,8,60):cur("pHaut","Épaisseur",it.h,1,24));
  }
  p.innerHTML=h;p.scrollTop=0;
  const po=p.querySelector("[data-po][aria-pressed=true]");if(po)po.parentElement.scrollLeft=po.offsetLeft-po.parentElement.offsetLeft-60;   // la police choisie reste visible
  p.querySelectorAll("[data-trait]").forEach(b=>{
    const style=b.dataset.trait,o={style,w:104,h:6,ep:5};if(ondule(o))o.h=24;if(style==="double")o.h=12;
    const c=toile(104,28),x=c.getContext("2d");x.translate(0,14-o.h/2);dTrait(o,x);b.prepend(c);
    b.onclick=()=>{
      const avant=ondule(it),m=it.y+it.h/2;it.style=style;
      if(ondule(it)&&!avant){it.ep=borne(it.h,1,14);it.h=Math.max(16,it.ep*4)}else if(!ondule(it)&&avant)it.h=it.ep;
      if(style==="double")it.h=Math.max(6,it.h);
      delete it.bw;delete it.bh;it.y=Math.round(m-it.h/2);retenir(it);change()}});
  const lie=(id,ev,f)=>{const n=$(id);if(n)n[ev]=()=>{f(n);change(false)}};
  const choix=(a,f)=>p.querySelectorAll(`[data-${a}]`).forEach(b=>b.onclick=()=>{f(b.dataset[a]);p.querySelectorAll(`[data-${a}]`).forEach(o=>o.setAttribute("aria-pressed",o===b));change(false)});
  if($("#pTexte")){$("#pTexte").value=it.texte;lie("#pTexte","oninput",n=>{it.texte=n.value;noteQR(it)});noteQR(it)}
  p.querySelectorAll("[data-vue]").forEach(b=>b.onclick=()=>{vue=b.dataset.vue;panneau()});
  const tour=a=>{tourner(it,a);change()};
  p.querySelectorAll("[data-tour]").forEach(b=>b.onclick=()=>tour((it.rot||0)+ +b.dataset.tour));
  if(p.querySelector("[data-droit]"))p.querySelector("[data-droit]").onclick=()=>tour(0);
  if($("#pAngle")){$("#pAngle").onchange=e=>tour(+e.target.value||0);
    $("#pCurseur").oninput=e=>{let a=+e.target.value;const r=Math.round(a/90)*90;if(Math.abs(a-r)<4)a=r;tourner(it,a);$("#pAngle").value=it.rot;change(false)};$("#pCurseur").onchange=()=>panneau();
    $("#pMh").onclick=()=>{const k=surCote(it)?"mv":"mh";it[k]=!it[k];change()};$("#pMv").onclick=()=>{const k=surCote(it)?"mh":"mv";it[k]=!it[k];change()}}
  if($("#pNum"))$("#pNum").onchange=e=>{
    if(e.target.checked){doc.serie={de:1,a:10,pas:1,chiffres:2};if(!estSerie(doc))it.texte+=it.type==="texte"&&it.texte?" #":"#"}
    else{doc.serie=null;for(const i of doc.items)if(i.texte)i.texte=i.texte.replace(/ ?#/g,"")}
    change();
  };
  p.querySelectorAll("[data-serie]").forEach(n=>n.onchange=()=>{const k=n.dataset.serie,s=doc.serie;s[k]=borne(Math.round(+n.value)||0,...SERIE[k]);if(s.a<s.de)s[k==="a"?"de":"a"]=s[k];change()});
  if($("#pIcone"))$("#pIcone").onclick=()=>choisirIcone(n=>{Object.assign(it,n);change()});
  lie("#pHaut","oninput",n=>{const m=it.y+it.h/2;it.h=+n.value;delete it.bw;delete it.bh;it.y=Math.round(m-it.h/2)});
  choix("po",v=>it.police=+v);choix("al",v=>it.align=v);
  lie("#pTaille","oninput",n=>{it.taille=+n.value<8?0:+n.value;n.previousElementSibling.querySelector("b").textContent=taille()});
  lie("#pInv","onchange",n=>it.inverse=n.checked);lie("#pPhoto","onchange",n=>it.photo=n.checked);
  lie("#pLum","oninput",n=>it.lum=+n.value);lie("#pEp","oninput",n=>it.ep=+n.value);lie("#pRond","oninput",n=>it.rond=+n.value);
  if($("#pMil")){$("#pMil").onclick=()=>{placer(it,W()/2,TETE/2);change(false)};$("#pPlein").onclick=()=>{remplir(it);change(false)}}
  $("#pCop").onclick=copier;$("#pOt").onclick=oter;
}
function noteQR(it){
  const n=$("#pQR");if(!n)return;
  try{const{k}=moduleQR(it);n.textContent=k<1?"Trop de contenu pour cette taille : agrandis le QR code ou raccourcis le texte.":k<3?"Motif très fin : teste-le avec ton téléphone avant d'en imprimer plusieurs.":"Assez gros pour être lu facilement."}
  catch{n.textContent="Trop de contenu pour un QR code."}
}
