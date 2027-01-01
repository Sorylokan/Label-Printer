"use strict";
/* ================= Scène ================= */
let ech=3;
const MARGE=8;                               // marge de sécurité à gauche et à droite : 1 mm, un simple repère
function dessiner(){
  const lp=doc.lon*DPM,hp=doc.lar*DPM,dispo=$("#scene").clientWidth;
  ech=borne((dispo-52)/lp,.8,Math.min(4.2,innerHeight*.32/hp));
  $("#rouleau").style.setProperty("--papier",rouleauDe(doc).couleur);
  const e=$("#etq"),z=$("#zone");e.style.width=lp*ech+"px";e.style.height=hp*ech+"px";
  z.style.cssText=`left:0;top:${(hp-TETE)/2*ech}px;width:${W()*ech}px;height:${TETE*ech}px`;
  const bord=(dispo-lp*ech)/2-16;for(const[n,c]of[["#vg","left"],["#vd","right"]]){$(n).style[c]="0";$(n).style.width=Math.max(0,bord)+"px"}
  compteur();const r=rendre(doc,valeurs(doc)[apercu]),c=$("#rendu");c.width=r.width;c.height=r.height;const x=c.getContext("2d");x.drawImage(r,0,0);
  const k=$("#calque");k.replaceChildren();
  const d=decal(),perdu=(l,t,w,h)=>{const n=document.createElement("div");n.className="perdu";n.style.cssText=`left:${l*ech}px;top:${t*ech}px;width:${w*ech}px;height:${h*ech}px`;k.append(n)};
  if(d.x>0)perdu(W()-d.x,0,d.x,TETE);if(d.x<0)perdu(0,0,-d.x,TETE);
  if(d.y>0)perdu(0,TETE-d.y,W(),d.y);if(d.y<0)perdu(0,0,W(),-d.y);
  const m=document.createElement("div");m.className="marge";m.style.inset=[Math.max(0,-d.y),MARGE+Math.max(0,d.x),Math.max(0,d.y),MARGE+Math.max(0,-d.x)].map(v=>v*ech+"px").join(" ");k.append(m);   // comptée depuis les hachures
  for(const it of doc.items){
    const b=document.createElement("div");b.className="boite"+(it.id===sel?" sel":"");b.dataset.id=it.id;
    const fin=Math.max(0,(14-it.h*ech)/2);   // les traits fins restent attrapables
    b.style.cssText=`left:${it.x*ech}px;top:${it.y*ech-fin}px;width:${it.w*ech}px;height:${it.h*ech+2*fin}px;transform:rotate(${it.rot||0}deg)`;
    if(it.id===sel&&!it.verrou){const p=document.createElement("div");p.className="poignee";b.append(p);if(it.type!=="qr"){const t=document.createElement("div");t.className="tourne";t.innerHTML=ic("tourner");b.append(t)}}
    k.append(b);
  }
  for(const g of guides){const n=document.createElement("div");n.className="guide "+g[0];n.style[g[0]==="v"?"left":"top"]=g[1]*ech+"px";k.append(n)}
  $("#cote").textContent=d.x||d.y?"Hachures : non imprimé":`${rouleauDe(doc).nom} ${mm(doc)}`;
}
/* Nombre de copies, ou numéro affiché quand l'étiquette est numérotée. */
const copies=()=>borne(Math.round(+$("#copies").value)||1,1,50);
function compteur(){
  const s=estSerie(doc),n=s?valeurs(doc).length:copies();apercu=borne(apercu,0,n-1);if(!s)apercu=0;
  $("#pasCopies").hidden=s;$("#pasSerie").hidden=!s;$("#numero").textContent=`${apercu+1}/${n}`;$("#combien").textContent=n>1?" "+n:"";
}
$("#copies").onchange=()=>{$("#copies").value=copies();compteur()};
document.querySelectorAll("[data-num]").forEach(b=>b.onclick=()=>{apercu+=+b.dataset.num;dessiner()});
let guides=[],geste=null;
function touches(e){                         // du dessus vers le dessous ; l'intérieur d'un cadre compte seulement s'il n'y a rien d'autre
  const z=$("#zone").getBoundingClientRect(),X=(e.clientX-z.left)/ech,Y=(e.clientY-z.top)/ech,net=[],creux=[];
  for(const it of [...doc.items].reverse()){
    if(it.verrou)continue;
    const[c,s]=cs(it),dx=X-it.x-it.w/2,dy=Y-it.y-it.h/2,u=Math.abs(dx*c+dy*s),v=Math.abs(dy*c-dx*s),m=10/ech;
    const p=Math.max(it.w/2,m),q=Math.max(it.h/2,m);if(u>p+2||v>q+2)continue;
    (it.type==="cadre"&&u<it.w/2-it.ep-m&&v<it.h/2-it.ep-m?creux:net).push(it.id);
  }
  return net.length?net:creux;
}
$("#scene").addEventListener("pointerdown",e=>{
  const main=e.target.closest(".poignee,.tourne"),avant=sel,sous=main?[sel]:touches(e);
  const choix=sous.includes(sel)?sel:sous[0];
  if(!choix){if(sel){sel=null;dessiner();panneau()}return}
  if(sel!==choix){sel=choix;panneau()}else onglet("modifier");
  const it=item();
const z=$("#zone").getBoundingClientRect(),gx=z.left+(it.x+it.w/2)*ech,gy=z.top+(it.y+it.h/2)*ech;
  geste={taille:!!e.target.closest(".poignee"),tourne:!!e.target.closest(".tourne"),sx:e.clientX,sy:e.clientY,gx,gy,main:!!main,sous,avant,bouge:false,a0:Math.atan2(e.clientY-gy,e.clientX-gx),o:{...it}};
  $("#scene").setPointerCapture(e.pointerId);dessiner();e.preventDefault();document.activeElement?.blur?.();
});
$("#scene").addEventListener("pointermove",e=>{
  if(!geste)return;const it=item();if(!it||it.verrou)return;if(!geste.bouge&&Math.hypot(e.clientX-geste.sx,e.clientY-geste.sy)<4)return;geste.bouge=true;const o=geste.o,dx=(e.clientX-geste.sx)/ech,dy=(e.clientY-geste.sy)/ech,l=W();guides=[];
  if(geste.tourne){
    let a=(o.rot||0)+(Math.atan2(e.clientY-geste.gy,e.clientX-geste.gx)-geste.a0)*180/Math.PI;
    const r=Math.round(a/45)*45;if(Math.abs(a-r)<4)a=r;                   // s'aimante tous les 45°
    tourner(it,a);const n=$("#pAngle");if(n){n.value=it.rot;$("#pCurseur").value=it.rot}
  }else if(geste.taille){
    const[c,s]=cs(o),t=it.type==="trait",droit=!o.rot;delete it.bw;delete it.bh;
    let w=borne(Math.round(o.w+dx*c+dy*s),t?1:10,droit?Math.max(10,l-o.x):960),h=borne(Math.round(o.h-dx*s+dy*c),t?1:10,droit?Math.max(10,TETE-o.y):960);
    if(it.type==="qr"||it.type==="icone")w=h=droit?Math.min(Math.max(w,h),Math.max(10,l-o.x),Math.max(10,TETE-o.y)):Math.max(w,h);
    const mx=o.x+o.w/2+((w-o.w)*c-(h-o.h)*s)/2,my=o.y+o.h/2+((w-o.w)*s+(h-o.h)*c)/2;   // le coin opposé ne bouge pas
    it.w=w;it.h=h;placer(it,mx,my);
  }else{
    let x=o.x+o.w/2+dx,y=o.y+o.h/2+dy;const a=5,[p,q]=demi(o);
    if(Math.abs(x-l/2)<a){x=l/2;guides.push(["v",l/2])}else if(Math.abs(x-p)<a)x=p;else if(Math.abs(x+p-l)<a)x=l-p;
    if(Math.abs(y-TETE/2)<a){y=TETE/2;guides.push(["h",TETE/2])}else if(Math.abs(y-q)<a)y=q;else if(Math.abs(y+q-TETE)<a)y=TETE-q;
    placer(it,x,y);retenir(it);
  }
  dessiner();
});
const finGeste=e=>{
  if(!geste)return;const g=geste;geste=null;guides=[];
  if(g.bouge)return change();
  // retoucher au même endroit passe à l'élément du dessous
  if(e.type==="pointerup"&&!g.main&&g.avant===sel&&g.sous.length>1){sel=g.sous[(g.sous.indexOf(sel)+1)%g.sous.length];dessiner();panneau()}
};
$("#scene").addEventListener("pointerup",finGeste);$("#scene").addEventListener("pointercancel",finGeste);
$("#scene").addEventListener("dblclick",()=>$("#pTexte")?.select());
addEventListener("resize",dessiner);
addEventListener("keydown",e=>{
  if(document.querySelector("dialog[open]"))return;
  const saisie=/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName),k=e.key.toLowerCase();
  if((e.ctrlKey||e.metaKey)&&!saisie){
    if(k==="z"){e.preventDefault();e.shiftKey?remonter(futur,passe):remonter(passe,futur)}
    if(k==="y"){e.preventDefault();remonter(futur,passe)}
    if(k==="d"&&item()){e.preventDefault();copier()}
    return;
  }
  const it=item();if(saisie||!it||it.verrou)return;const p=e.shiftKey?8:1,m={arrowleft:[-p,0],arrowright:[p,0],arrowup:[0,-p],arrowdown:[0,p]}[k];
  if(m){e.preventDefault();it.x+=m[0];it.y+=m[1];retenir(it);change(false)}
  if(k==="delete"||k==="backspace"){e.preventDefault();oter()}
  if(k==="escape"){sel=null;dessiner();panneau()}
});
function oter(){doc.items=doc.items.filter(i=>i.id!==sel);sel=null;change()}
function copier(){const c={...item(),id:uid()};c.x+=8;c.y+=8;retenir(c);doc.items.push(c);sel=c.id;change()}

/* ================= Ajout d'éléments ================= */
function ajouter(o){
  const l=W(),it={id:uid(),...o};
  // S'il y a un seul grand texte, il se pousse pour laisser la place au QR ou à l'image
  const seul=doc.items.length===1&&doc.items[0].type==="texte"&&!doc.items[0].rot&&doc.items[0].w>l*.7?doc.items[0]:null;
  if(seul){delete seul.bw;delete seul.bh}
  if(seul&&["qr","image","icone"].includes(it.type)&&l>=200){it.x=4;it.y=Math.round((TETE-it.h)/2);seul.x=it.w+12;seul.w=l-it.w-20}
  else if(seul&&it.type==="texte"){seul.y=4;seul.h=52;it.x=seul.x;it.w=seul.w;it.y=62;it.h=30}
  doc.items.push(it);sel=it.id;vue="contenu";change();if(it.type==="texte"||it.type==="qr")$("#pTexte")?.select();
}
document.querySelectorAll("[data-ajout]").forEach(b=>b.onclick=()=>{
  const l=W(),t=b.dataset.ajout;
  if(t==="texte")ajouter({type:t,texte:"Texte",police:0,taille:0,align:"center",inverse:false,x:8,y:28,w:l-16,h:40});
  if(t==="qr"){const s=Math.min(88,l);ajouter({type:t,texte:"https://",x:Math.round((l-s)/2),y:4,w:s,h:s})}
  if(t==="cadre")ajouter({type:t,ep:3,rond:10,x:2,y:2,w:l-4,h:TETE-4});
  if(t==="trait")ajouter({type:t,x:16,y:56,w:l-32,h:3});
  if(t==="image")$("#fichier").click();
  if(t==="icone")choisirIcone(n=>ajouter({type:t,...n,inverse:false,x:Math.round((l-76)/2),y:10,w:76,h:76}));
});
async function charger(f){
  try{
    const c=await dessinDe(f,480),src=c.toDataURL("image/webp",.9);await image(src).pret;
    const h=88,w=borne(Math.round(h*c.width/c.height),10,W());
    ajouter({type:"image",src,photo:!estDessin(c),inverse:false,lum:0,x:Math.round((W()-w)/2),y:4,w,h});
  }catch{avis("Cette image n'a pas pu être lue. Essaie en SVG, PNG ou JPG.")}
}
$("#fichier").onchange=e=>{const f=e.target.files[0];e.target.value="";if(f)charger(f)};
addEventListener("dragover",e=>e.preventDefault());
addEventListener("drop",e=>{e.preventDefault();const f=e.dataTransfer.files[0];if(f?.type.startsWith("image/"))charger(f)});
addEventListener("paste",e=>{const f=[...e.clipboardData.files].find(f=>f.type.startsWith("image/"));if(f){e.preventDefault();charger(f)}});
