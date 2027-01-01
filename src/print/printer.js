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
async function lancer(c,copies,d,dire){
  if(imp.occupe)return;imp.occupe=true;$("#imprimer").disabled=true;
  try{
    if(!relie())await connecter();
    const o=trame(c,d.x,d.y),n=c.width,img=new Uint8Array(8+o.length);img.set([29,118,48,0,12,0,n&255,n>>8]);img.set(o,8);
    const s=await envoyer([16,255,64],2000);if(s.length)verifier(s[s.length-1]);
    await envoyer([16,255,16,0,reglages.densite],2000);await pause(100);
    for(let i=0;i<copies;i++){
      dire(copies>1?`Impression ${i+1} sur ${copies}…`:"Impression…");
      await envoyer([16,255,132,0],2000);await pause(50);      // papier à étiquettes séparées
      await envoyer(new Array(12).fill(0));await pause(50);     // réveil
      await envoyer([16,255,254,1]);await pause(50);            // début
      for(let k=0;k<img.length;k+=200){await envoyer(img.slice(k,k+200));await pause(20)}
      await pause(500);await envoyer([29,12]);await pause(300); // avance à l'étiquette suivante
      const r=await envoyer([16,255,254,69],60000);             // fin
      if(!relie())throw Error("La connexion avec l'imprimante est perdue.");
      if(!r.length)throw Error("L'imprimante n'a pas confirmé la fin de l'impression.");
      if(r[0]===255&&r.length>1){const e=r[1];verifier((e&1?0x40:0)|(e&2?2:0)|(e&4?4:0));if(e&8)throw Error("La batterie de l'imprimante est trop faible.")}
    }
    dire(copies>1?`${copies} étiquettes imprimées.`:"Étiquette imprimée.");
  }catch(e){dire(e.message||"L'impression a échoué.")}
  finally{imp.occupe=false;$("#imprimer").disabled=false;etat()}
}
$("#etat").onclick=async()=>{if(imp.occupe)return;try{if(relie()){imp.dev.gatt.disconnect();imp.dev=null;etat()}else await connecter()}catch(e){avis(e.message);etat()}};
$("#imprimer").onclick=()=>{valider();const n=borne(Math.round(+$("#copies").value)||1,1,50);$("#copies").value=n;lancer(rendre(doc),n,decal(),avis)};
