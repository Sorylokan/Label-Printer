"use strict";
/* ================= Imprimante (Bluetooth) ================= */
const U=n=>`0000${n}-0000-1000-8000-00805f9b34fb`,pause=ms=>new Promise(r=>setTimeout(r,ms));
const imp={dev:null,ecr:null,buf:[],reveil:null,occupe:false};
const relie=()=>!!(imp.dev?.gatt.connected&&imp.ecr);
function etat(t){const e=$("#etat");e.classList.toggle("ok",relie());$("#etatTxt").textContent=t||(relie()?(imp.bat!=null?`${imp.bat} %`:"Prête"):imp.dev?"Reconnecter":"Connecter");e.setAttribute("aria-label",relie()?"Déconnecter l'imprimante":"Connecter l'imprimante")}
function recu(e){const v=e.target.value;imp.buf.push(...new Uint8Array(v.buffer,v.byteOffset,v.byteLength));imp.reveil?.()}
async function envoyer(o,attente=0){
  if(!relie())throw Error("La connexion avec l'imprimante est perdue.");
  if(attente)imp.buf=[];
  const rep=attente&&new Promise(r=>{const t=setTimeout(r,attente);imp.reveil=()=>{clearTimeout(t);r()}});
  await imp.ecr.writeValueWithoutResponse(new Uint8Array(o));
  if(attente){await rep;imp.reveil=null;await pause(50)}
  return imp.buf;
}
async function connecter(){
  if(!navigator.bluetooth)throw Error("Ce navigateur ne gère pas le Bluetooth. Ouvre la page dans Chrome ou Edge, sur ordinateur ou Android.");
  if(!imp.dev){
    try{imp.dev=await navigator.bluetooth.requestDevice({filters:[{namePrefix:"FICHERO"},{namePrefix:"D11s"}],optionalServices:[U("18f0")]})}
    catch(e){if(e.name==="NotFoundError")throw Error("Aucune imprimante choisie.");throw Error("Le Bluetooth n'est pas accessible. Vérifie qu'il est allumé et autorisé pour cette page.")}
    imp.dev.addEventListener("gattserverdisconnected",()=>{imp.ecr=null;imp.reveil?.();etat()});
  }
  etat("Connexion…");
  try{
    const s=await(await imp.dev.gatt.connect()).getPrimaryService(U("18f0"));
    const n=await s.getCharacteristic(U("2af0"));await n.startNotifications();n.addEventListener("characteristicvaluechanged",recu);
    imp.ecr=await s.getCharacteristic(U("2af1"));
  }catch{imp.dev.gatt.disconnect();imp.dev=null;imp.ecr=null;throw Error("L'imprimante ne répond pas. Rallume-la, ferme l'appli Fichero, puis réessaie.")}
  const b=await envoyer([16,255,80,241],2000);imp.bat=b.length>=2?b[b.length-1]:null;etat();
}
function verifier(b){
  if(b&2)throw Error("Le capot de l'imprimante est ouvert.");
  if(b&4)throw Error("Il n'y a plus d'étiquettes.");
  if(b&0x50)throw Error("L'imprimante a trop chauffé. Laisse-la refroidir un peu.");
}
/* travaux : [{rendu, d, fini}] ; rendu donne la toile, d la correction d'alignement, fini est appelé quand l'étiquette est sortie.
   Rend true si tout est sorti. faites et total servent au message quand l'impression se fait en plusieurs fois. */
async function lancer(travaux,dire,faites=0,total=travaux.length){
  if(imp.occupe)return false;imp.occupe=true;imp.stop=false;document.body.classList.add("imprime");
  const ou=()=>total>1?` ${faites} sur ${total} imprimée${faites>1?"s":""}.`:"";
  try{
    if(!relie())await connecter();
    const s=await envoyer([16,255,64],2000);if(s.length)verifier(s[s.length-1]);
    await envoyer([16,255,16,0,reglages.densite],2000);await pause(100);
    for(const t of travaux){
      if(imp.stop)throw Error("Impression arrêtée.");
      dire(total>1?`Impression ${faites+1} sur ${total}…`:"Impression…",true);
      const c=await t.rendu(),o=trame(c,t.d.x,t.d.y),n=c.width,img=new Uint8Array(8+o.length);img.set([29,118,48,0,12,0,n&255,n>>8]);img.set(o,8);
      await envoyer([16,255,132,0],2000);await pause(50);      // papier à étiquettes séparées
      await envoyer(new Array(12).fill(0));await pause(50);     // réveil
      await envoyer([16,255,254,1]);await pause(50);            // début
      for(let k=0;k<img.length;k+=200){await envoyer(img.slice(k,k+200));await pause(20)}
      await pause(500);await envoyer([29,12]);await pause(300); // avance à l'étiquette suivante
      const r=await envoyer([16,255,254,69],60000);             // fin
      if(!relie())throw Error("La connexion avec l'imprimante est perdue.");
      if(!r.length)throw Error("L'imprimante n'a pas confirmé la fin de l'impression.");
      if(r[0]===255&&r.length>1){const e=r[1];verifier((e&1?0x40:0)|(e&2?2:0)|(e&4?4:0));if(e&8)throw Error("La batterie de l'imprimante est trop faible.")}
      faites++;t.fini?.();
    }
    dire(total>1?`${faites} étiquettes imprimées.`:"Étiquette imprimée.");return true;
  }catch(e){dire((e.message||"L'impression a échoué.")+ou());return false}
  finally{imp.occupe=false;document.body.classList.remove("imprime");etat()}
}
const direAvis=(t,encours)=>encours?avis(t,"Arrêter",()=>{imp.stop=true;avis("Arrêt après cette étiquette…")},true):avis(t);

/* L'imprimante ne dit pas quel rouleau elle contient : on le demande quand il faut en changer. */
function rouleauPret(r,suite=""){
  if(r.id===reglages.enPlace)return Promise.resolve(true);
  const f=$("#changer");$("#changerTitre").textContent=`Mets le rouleau ${r.nom.toLowerCase()} ${mm(r)}`;
  $("#changerPastille").style.background=r.couleur;$("#changerTexte").textContent=suite||"Cette étiquette est prévue pour lui.";
  f.returnValue="";f.showModal();
  return new Promise(ok=>f.addEventListener("close",()=>{const oui=f.returnValue==="ok";if(oui){reglages.enPlace=r.id;garderReglages();rouleaux()}ok(oui)},{once:true}));
}
$("#changerOk").onclick=()=>$("#changer").close("ok");
$("#changerNon").onclick=()=>$("#changer").close();

$("#etat").onclick=async()=>{if(imp.occupe)return;try{if(relie()){imp.dev.gatt.disconnect();imp.dev=null;etat()}else await connecter()}catch(e){avis(e.message);etat()}};
$("#imprimer").onclick=async()=>{
  valider();if(imp.occupe)return;const d=doc,r=rouleauDe(d),v=estSerie(d)?valeurs(d):Array(copies()).fill(null);
  if(!await rouleauPret(r))return;
  lancer(v.map(n=>({d:r.cal,rendu:async()=>{await chargees(d);return rendre(d,n)}})),direAvis);
};
