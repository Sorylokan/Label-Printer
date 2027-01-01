"use strict";
/* ================= Rendu en points noirs, exactement comme imprimé ================= */
const toile=(w,h)=>{const c=document.createElement("canvas");c.width=Math.max(1,w);c.height=Math.max(1,h);return c};
const images=new Map();
function image(src){
  if(!images.has(src)){const o={ok:false,img:new Image()};images.set(src,o);
    o.pret=new Promise(r=>{o.img.onload=()=>{o.ok=true;r();dessiner();cartes()};o.img.onerror=r});o.img.src=src}
  return images.get(src);
}
function binaire(c,seuil=128){               // garde seulement du noir franc
  const x=c.getContext("2d"),d=x.getImageData(0,0,c.width,c.height);
  for(let i=0;i<d.data.length;i+=4){const n=d.data[i+3]>=seuil;d.data[i]=d.data[i+1]=d.data[i+2]=0;d.data[i+3]=n?255:0}
  x.putImageData(d,0,0);
}
function mesurer(x,lignes,p,t){
  x.font=`${p[1]} ${t}px "${p[0]}", sans-serif`;
  const m=lignes.map(l=>x.measureText(l||" ")),il=t*(lignes.length>1?1:0);
  const a=m[0].actualBoundingBoxAscent,b=m[m.length-1].actualBoundingBoxDescent;
  return{a,il,w:Math.max(...m.map(o=>Math.max(o.width,o.actualBoundingBoxRight+o.actualBoundingBoxLeft))),h:a+il*(lignes.length-1)+b};
}
function numerote(it,d,num){                  // le gabarit donne la même taille de texte à toute la série
  if(num==null||!it.texte?.includes("#"))return it;
  const large="8".repeat(Math.max(...valeurs(d).map(v=>v.length)));
  return{...it,texte:it.texte.replaceAll("#",num),gabarit:it.texte.replaceAll("#",large)};
}
function recaler(m,align,px,g,d){             // les polices fantaisie débordent de la place qu'elles annoncent : on se cale sur l'encre
  const l=m.actualBoundingBoxLeft,r=m.actualBoundingBoxRight;
  return align==="center"?(l-r)/2:align==="left"?Math.max(Math.min(0,d-px-r),g-px+l):Math.min(Math.max(0,g-px+l),d-px-r);
}
function dTexte(it,x){
  const p=POLICES[it.police]||POLICES[0],l=it.texte.split("\n"),marge=it.inverse?4:0,w=it.w-2*marge,h=it.h-2*marge;
  let t=it.taille;
  if(!t){const g=(it.gabarit??it.texte).split("\n");let a=4,b=300;while(b-a>.5){const m=(a+b)/2,r=mesurer(x,g,p,m);if(r.w<=w&&r.h<=h)a=m;else b=m}t=Math.floor(a)}
  const m=mesurer(x,l,p,t);x.textAlign=it.align;x.textBaseline="alphabetic";x.fillStyle="#000";
  const px=it.align==="left"?marge:it.align==="right"?it.w-marge:it.w/2;
  if(it.inverse){x.fillRect(0,0,it.w,it.h);x.globalCompositeOperation="destination-out"}
  l.forEach((s,i)=>x.fillText(s,px+(p[3]?recaler(x.measureText(s),it.align,px,marge,it.w-marge):0),Math.round((it.h-m.h)/2+m.a+i*m.il)));
  x.globalCompositeOperation="source-over";
}
function moduleQR(it){
  const q=qrcode(0,"M");q.addData(it.texte||" ");q.make();const n=q.getModuleCount();
  return{q,n,k:Math.floor(Math.min(it.w,it.h)/n)};
}
qrcode.stringToBytes=s=>[...new TextEncoder().encode(s)];
function dQR(it,x){
  let r;try{r=moduleQR(it)}catch{return}
  const{q,n,k}=r;if(k<1)return;
  const ox=Math.floor((it.w-n*k)/2),oy=Math.floor((it.h-n*k)/2);x.fillStyle="#000";
  for(let a=0;a<n;a++)for(let b=0;b<n;b++)if(q.isDark(a,b))x.fillRect(ox+b*k,oy+a*k,k,k);
}
const TRAITS={plein:"Plein",tirets:"Tirets",points:"Points",mixte:"Mixte",double:"Double",vague:"Vague",zigzag:"Zigzag",creneaux:"Créneaux"};
const ondule=it=>["vague","zigzag","creneaux"].includes(it.style);   // h est alors la hauteur des vagues, et ep l'épaisseur
function dTrait(it,x){                       // les motifs tombent toujours juste : les deux bouts sont pareils
  const{w,h,style}=it;x.fillStyle=x.strokeStyle="#000";
  if(ondule(it)){
    const e=Math.min(it.ep||3,h),l=w-e,n=Math.max(1,Math.round(l/Math.max(h*1.4,e*3+3))),haut=e/2,bas=h-e/2;
    x.lineWidth=e;x.lineJoin=x.lineCap="round";x.beginPath();
    if(style==="vague")for(let X=0;X<=l;X++)x.lineTo(haut+X,h/2+(bas-haut)/2*Math.cos(2*Math.PI*n*X/l));
    if(style==="zigzag")for(let i=0;i<=2*n;i++)x.lineTo(haut+i*l/(2*n),i%2?haut:bas);
    if(style==="creneaux"){x.lineJoin="miter";x.lineCap="square";const q=l/(2*n+1);for(let i=0;i<=2*n;i++)for(const k of[i,i+1])x.lineTo(haut+Math.round(k*q),i%2?haut:bas)}
    return x.stroke();
  }
  if(style==="double"){const e=Math.max(1,Math.round(h/3));x.fillRect(0,0,w,e);return x.fillRect(0,h-e,w,e)}
  const point=X=>{if(h>3){x.beginPath();x.arc(X+h/2,h/2,h/2,0,7);x.fill()}else x.fillRect(Math.round(X),0,h,h)};
  if(style==="points"&&w>=h){
    const n=Math.floor((w-h)/(h+Math.max(3,h*.8)));if(n<1)return point((w-h)/2);
    for(let i=0;i<=n;i++)point(i*(w-h)/n);return;
  }
  if(style==="tirets"||style==="mixte"){     // n espaces entre n+1 tirets ; en mixte, chaque espace contient un point
    const vide=Math.max(3,Math.round(1.5*h)),trou=style==="mixte"?2*vide+h:vide,long=style==="mixte"?Math.max(8,4*h):Math.max(6,3*h);
    const n=Math.max(1,Math.round((w-long)/(long+trou))),l=(w-n*trou)/(n+1);
    if(l>=2){for(let i=0;i<=n;i++){const X=i*(l+trou),g=Math.round(X);x.fillRect(g,0,Math.round(X+l)-g,h);if(style==="mixte"&&i<n)point(X+l+vide)}return}
  }
  x.fillRect(0,0,w,h);
}
function dIcone(it,x){
  const o=it.src&&image(it.src),f=ICONES[it.icone];if(o?!o.ok:!f)return;const m=it.inverse?6:0,k=(Math.min(it.w,it.h)-2*m)/24;x.fillStyle="#000";
  if(it.inverse){x.beginPath();x.roundRect(0,0,it.w,it.h,8);x.fill();x.globalCompositeOperation="destination-out"}
  x.save();x.translate(it.w/2-12*k,it.h/2-12*k);x.scale(k,k);
  if(o){const g=24/Math.max(o.img.width,o.img.height),w=o.img.width*g,h=o.img.height*g;x.imageSmoothingQuality="high";x.drawImage(o.img,12-w/2,12-h/2,w,h)}else x.fill(new Path2D(f[1]));x.restore();x.globalCompositeOperation="source-over";
}
function dImage(it,c,x){
  const o=image(it.src);if(!o.ok)return;
  const k=Math.min(it.w/o.img.width,it.h/o.img.height),iw=o.img.width*k,ih=o.img.height*k,w=c.width,h=c.height;
  x.imageSmoothingQuality="high";x.drawImage(o.img,(it.w-iw)/2,(it.h-ih)/2,iw,ih);       // déjà tournée, puis tramée
  const d=x.getImageData(0,0,w,h),g=new Float32Array(w*h);
  for(let i=0;i<g.length;i++){const a=d.data[i*4+3]/255;if(!a){g[i]=1e4;continue}const v=.299*d.data[i*4]+.587*d.data[i*4+1]+.114*d.data[i*4+2];g[i]=((it.inverse?255-v:v)+it.lum)*a+255*(1-a)}
  for(let y=0;y<h;y++)for(let X=0;X<w;X++){
    const i=y*w+X,v=g[i],n=v<128;d.data[i*4]=d.data[i*4+1]=d.data[i*4+2]=0;d.data[i*4+3]=n?255:0;
    if(it.photo&&v<5e3){const e=(v-(n?0:255))/8;        // tramage Atkinson
      for(const[a,b]of[[1,0],[2,0],[-1,1],[0,1],[1,1],[0,2]])if(X+a>=0&&X+a<w&&y+b<h)g[(y+b)*w+X+a]+=e}
  }
  x.putImageData(d,0,0);
}
const chargees=d=>Promise.all(d.items.filter(i=>i.src).map(i=>image(i.src).pret));
function rendre(d,num=valeurs(d)[0]){
  const c=toile(Math.round(d.lon*DPM),TETE),x=c.getContext("2d");
  for(const brut of d.items){
    const it=numerote(brut,d,num),t=toile(c.width,TETE),tx=t.getContext("2d",{willReadFrequently:true});
    tx.translate(it.x+it.w/2,it.y+it.h/2);if(it.rot)tx.rotate(it.rot*Math.PI/180);tx.scale(it.mh?-1:1,it.mv?-1:1);tx.translate(-it.w/2,-it.h/2);
    if(it.type==="texte")dTexte(it,tx);
    else if(it.type==="qr")dQR(it,tx);
    else if(it.type==="icone")dIcone(it,tx);
    else if(it.type==="image")dImage(it,t,tx);
    else if(it.type==="trait")dTrait(it,tx);
    else if(it.type==="cadre"){const e=it.ep;tx.lineWidth=e;tx.beginPath();tx.roundRect(e/2,e/2,Math.max(1,it.w-e),Math.max(1,it.h-e),it.rond);tx.stroke()}
    binaire(t);x.drawImage(t,0,0);
  }
  return c;
}
/* Croix graduée en mm, numérotée tous les 5 mm depuis son centre (cx, cy). Elle va toujours jusqu'aux bords, où que soit le centre. */
function croixGraduee(w,h,cx,cy){
  const c=toile(w,h),x=c.getContext("2d");x.fillStyle="#000";x.fillRect(0,cy-1,w,2);x.fillRect(cx-1,0,2,h);x.font="700 14px Barlow,sans-serif";
  for(let n=1;n*DPM<w+h;n++)for(const s of[-1,1]){
    const l=n%5?4:8,X=cx+s*n*DPM,Y=cy+s*n*DPM;x.fillRect(X-1,cy-l,2,2*l);x.fillRect(cx-l,Y-1,2*l,2);
    if(n%5===0){x.textAlign=s>0?"right":"left";x.fillText(n,X-s*3,cy+20);x.textAlign="left";   // côté croix, pour rester lisible au bord
      x.fillText(n,cx+11,Y+5)}
  }
  x.textAlign="right";x.font="700 16px Barlow,sans-serif";x.fillText("haut",cx-12,cy-16);binaire(c);return c;
}
const mire=(dx,dy)=>croixGraduee(W(),TETE,W()/2+dx,TETE/2+dy);
/* Dessin -> lignes de 12 octets. La gauche du dessin sort en premier. */
function trame(c,dx,dy){
  const w=c.width,p=c.getContext("2d").getImageData(0,0,w,TETE).data,o=new Uint8Array(w*12);
  for(let y=0;y<TETE;y++)for(let x=0;x<w;x++)if(p[(y*w+x)*4+3]>127){
    const l=x+dx,col=TETE-1-(y+dy);
    if(l>=0&&l<w&&col>=0&&col<TETE)o[l*12+(col>>3)]|=128>>(col&7);
  }
  return o;
}
