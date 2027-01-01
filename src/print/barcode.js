"use strict";
// Codes-barres au format Code 128.

// Largeurs des barres et des blancs, en alternance, pour chaque symbole de la norme.
const SYMBOLES = `
  212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212
  112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131
  311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321
  112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121
  313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111
  314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114
  122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212
  124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113
  114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112
`
  .trim()
  .split(/\s+/);
const VERS_B = 100;
const DEPART_B = 104; // un symbole par caractère
const DEPART_C = 105; // un symbole pour deux chiffres
const ARRET = 106;

const symbolesB = (texte) => [...texte].map((caractere) => caractere.charCodeAt(0) - 32);

// Deux chiffres par symbole : un nombre prend presque moitié moins de place.
function symbolesDe(texte) {
  if (!/^\d{2,}$/.test(texte)) return [DEPART_B, ...symbolesB(texte)];
  const paires = texte.match(/\d\d/g).map(Number);
  const reste = texte.length % 2 ? [VERS_B, ...symbolesB(texte.at(-1))] : [];
  return [DEPART_C, ...paires, ...reste];
}

// Lève une erreur si le texte contient un caractère que le Code 128 n'a pas.
function encoderBarres(texte) {
  if (!/^[ -~]+$/.test(texte)) throw Error("Caractère impossible en Code 128.");
  const symboles = symbolesDe(texte);
  const controle = symboles.reduce((somme, symbole, rang) => somme + symbole * (rang || 1)) % 103;
  const largeurs = [...symboles, controle, ARRET].map((symbole) => SYMBOLES[symbole]).join("");
  return [...largeurs].map(Number);
}

function calculerBarres(it) {
  const largeurs = encoderBarres(it.texte.trim());
  const modules = largeurs.reduce((somme, largeur) => somme + largeur);
  return { largeurs, modules, cote: Math.floor(it.w / modules) };
}

function dessinerBarres(it, ctx) {
  let calcul;
  try {
    calcul = calculerBarres(it);
  } catch {
    return; // le panneau affiche déjà l'explication
  }
  const { largeurs, modules, cote } = calcul;
  let x = Math.floor((it.w - modules * cote) / 2);
  ctx.fillStyle = "#000";
  largeurs.forEach((largeur, rang) => {
    if (rang % 2 === 0) ctx.fillRect(x, 0, largeur * cote, it.h);
    x += largeur * cote;
  });
}
