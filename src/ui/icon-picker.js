"use strict";
/* ================= Choix d'une icône ================= */
let surIcone=null,famille=0;
const plat=t=>t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/œ/g,"oe");
async function dessinDe(f,max){              // fichier image ou SVG -> toile
  let u;
  if(/svg/.test(f.type)||/\.svg$/i.test(f.name)){
    const d=new DOMParser().parseFromString(await f.text(),"image/svg+xml"),v=d.documentElement;if(v.localName!=="svg")throw 0;
    const b=(v.getAttribute("viewBox")||"").split(/[\s,]+/).map(Number),w=b[2]||parseFloat(v.getAttribute("width"))||24,h=b[3]||parseFloat(v.getAttribute("height"))||24,k=max/Math.max(w,h);
    if(!v.getAttribute("viewBox"))v.setAttribute("viewBox",`0 0 ${w} ${h}`);v.setAttribute("width",w*k);v.setAttribute("height",h*k);
    u=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(d)],{type:"image/svg+xml"}));
  }else u=URL.createObjectURL(f);
  try{
    const i=new Image();i.src=u;await i.decode();const k=Math.min(1,max/Math.max(i.naturalWidth,i.naturalHeight)),c=toile(Math.round(i.naturalWidth*k),Math.round(i.naturalHeight*k));
    c.getContext("2d").drawImage(i,0,0,c.width,c.height);return c;
  }finally{URL.revokeObjectURL(u)}
}
function estDessin(c){                       // presque que du noir et du clair : pas besoin de tramer
  const p=c.getContext("2d").getImageData(0,0,c.width,c.height).data;let gris=0;
  for(let i=0;i<p.length;i+=4){const a=p[i+3]/255,v=(.299*p[i]+.587*p[i+1]+.114*p[i+2])*a+255*(1-a);if(v>70&&v<200)gris++}
  return gris<p.length/4*.08;
}
function grilleIcones(){
  const m=plat($("#chercheIcone").value.trim()),g=$("#icones"),noms=m?Object.keys(ICONES).filter(n=>plat(ICONES[n][0]+" "+n).includes(m)):FAMILLES[famille][1];
  $("#familles").replaceChildren(...FAMILLES.map(([n],i)=>{const b=document.createElement("button");b.textContent=n;b.setAttribute("aria-pressed",!m&&i===famille);
    b.onclick=()=>{famille=i;$("#chercheIcone").value="";const x=$("#familles").scrollLeft;grilleIcones();$("#familles").scrollLeft=x;g.scrollTop=0};return b}));
  g.innerHTML=noms.map(n=>`<button data-ico="${n}" title="${ICONES[n][0]}" aria-label="${ICONES[n][0]}"><svg viewBox="0 0 24 24"><path d="${ICONES[n][1]}"/></svg></button>`).join("")||`<p class="note">Aucune icône pour ce mot. Essaie un mot plus général, ou ajoute la tienne (SVG, PNG, JPG) avec « Image ».</p>`;
}
function choisirIcone(f){surIcone=f;$("#chercheIcone").value="";grilleIcones();$("#choixIcone").showModal();document.activeElement.blur()}
$("#chercheIcone").oninput=grilleIcones;
$("#fermeIcone").onclick=()=>$("#choixIcone").close();
$("#icones").onclick=e=>{const b=e.target.closest("[data-ico]");if(b){$("#choixIcone").close();surIcone({icone:b.dataset.ico,src:undefined,nom:undefined})}};
