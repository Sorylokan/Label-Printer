"use strict";
/* ================= Angle : la boîte tourne autour de son centre ================= */
const angle=a=>{a=Math.round(a);a=((a+180)%360+360)%360-180;return a===-180?180:a};
const cs=it=>{const a=(it.rot||0)*Math.PI/180;return[Math.cos(a),Math.sin(a)]};
const demi=it=>{const[c,s]=cs(it).map(Math.abs);return[(it.w*c+it.h*s)/2,(it.w*s+it.h*c)/2]};   // demi-encombrement une fois tournée
const surCote=it=>Math.abs(cs(it)[1])>.71;
function placer(it,x,y){it.x=Math.round(x-it.w/2);it.y=Math.round(y-it.h/2)}
function retenir(it){                        // garde toujours un bout attrapable sur l'étiquette
  const[a,b]=demi(it),m=Math.min(8,2*a),n=Math.min(8,2*b);placer(it,borne(it.x+it.w/2,m-a,W()-m+a),borne(it.y+it.h/2,n-b,TETE-n+b));
}
function tourner(it,a){                      // rétrécit au besoin pour que tout reste sur l'étiquette
  const x=it.x+it.w/2,y=it.y+it.h/2,w=it.bw??=it.w,h=it.bh??=it.h;it.rot=angle(a);
  const[c,s]=cs(it).map(Math.abs),l=W();
  if(it.type==="trait"){it.w=Math.max(4,Math.floor(Math.min(w,c>.01?(l-h*s)/c:w,s>.01?(TETE-h*c)/s:w)));it.h=h}
  else{const k=Math.min(1,l/(w*c+h*s),TETE/(w*s+h*c));it.w=Math.max(4,Math.floor(w*k));it.h=Math.max(4,Math.floor(h*k))}
  const[p,q]=demi(it);placer(it,p*2>=l?l/2:borne(x,p,l-p),q*2>=TETE?TETE/2:borne(y,q,TETE-q));
}
function remplir(it){
  const l=W();delete it.bw;delete it.bh;
  if(it.type==="qr")it.w=it.h=Math.min(TETE,l);
  else if(it.type==="trait"){const[c,s]=cs(it).map(Math.abs);it.w=Math.floor(Math.min(c>.01?(l-it.h*s)/c:1e4,s>.01?(TETE-it.h*c)/s:1e4))}
  else if(!it.rot||it.rot===180){it.w=l;it.h=TETE}
  else if(Math.abs(it.rot)===90){it.w=TETE;it.h=l}
  else{const[a,b]=demi(it),k=Math.min(l/2/a,TETE/2/b);it.w=Math.floor(it.w*k);it.h=Math.floor(it.h*k)}
  placer(it,l/2,TETE/2);
}
