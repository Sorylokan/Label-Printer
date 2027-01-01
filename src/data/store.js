"use strict";
// Constantes, étiquettes enregistrées, rouleaux, numérotation et historique.

const $ = (selecteur) => document.querySelector(selecteur);
const $$ = (selecteur) => document.querySelectorAll(selecteur);

const POINTS_PAR_MM = 8;
const HAUTEUR_TETE = 96; // en points : la tête d'impression couvre 12 mm
const PAPIER = "#e6dcc6";

// Les étiquettes enregistrent le rang de leur police : toujours ajouter à la fin.
// surEncre : la police déborde de la largeur qu'elle annonce, voir recaler().
const POLICES = [
  { famille: "Barlow", graisse: 700, nom: "Barlow" },
  { famille: "Bebas Neue", graisse: 400, nom: "Bebas" },
  { famille: "Fredoka", graisse: 600, nom: "Fredoka" },
  { famille: "Caveat", graisse: 700, nom: "Caveat", surEncre: true },
  { famille: "Zilla Slab", graisse: 600, nom: "Zilla" },
  { famille: "Space Mono", graisse: 700, nom: "Space Mono" },
  { famille: "Pacifico", graisse: 400, nom: "Pacifico", surEncre: true },
  { famille: "Lobster", graisse: 400, nom: "Lobster", surEncre: true },
  { famille: "Permanent Marker", graisse: 400, nom: "Marqueur", surEncre: true },
  { famille: "Amatic SC", graisse: 700, nom: "Amatic", surEncre: true },
  { famille: "Chewy", graisse: 400, nom: "Chewy", surEncre: true },
  { famille: "Righteous", graisse: 400, nom: "Righteous", surEncre: true },
  { famille: "Bungee", graisse: 400, nom: "Bungee", surEncre: true },
  { famille: "Press Start 2P", graisse: 400, nom: "Pixel", surEncre: true },
];

const borne = (valeur, min, max) => Math.min(max, Math.max(min, valeur));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const nombreFr = (n) => String(Math.round(n * 100) / 100).replace(".", ",");

function lire(cle, defaut) {
  try {
    return JSON.parse(localStorage.getItem(cle)) ?? defaut;
  } catch {
    return defaut;
  }
}

function ecrire(cle, valeur) {
  try {
    localStorage.setItem(cle, JSON.stringify(valeur));
    return true;
  } catch {
    return false;
  }
}

// ---------- Étiquettes ----------

// Dimensions de l'étiquette en mm ; positions et tailles des éléments en points.
const neuve = () => ({
  id: uid(),
  nom: "Nouvelle étiquette",
  lon: 30,
  lar: 14,
  items: [
    {
      id: uid(),
      type: "texte",
      texte: "Bonjour",
      police: 0,
      taille: 0,
      align: "center",
      inverse: false,
      x: 8,
      y: 8,
      w: 224,
      h: 80,
    },
  ],
});

let biblio = lire("etq.biblio", []).filter((d) => d && Array.isArray(d.items));
if (!biblio.length) biblio = [neuve()];

let doc = biblio.find((d) => d.id === lire("etq.courante", "")) || biblio[0];
let selection = null;

const longueurPoints = () => Math.round(doc.lon * POINTS_PAR_MM);
const elementChoisi = () => doc.items.find((i) => i.id === selection);

// ---------- Rouleaux ----------

const reglages = {
  densite: 1,
  cal: {},
  rouleaux: [],
  enPlace: "",
  ...lire("etq.reglages", {}),
};
const garderReglages = () => ecrire("etq.reglages", reglages);

const rouleauDe = (d) => reglages.rouleaux.find((r) => r.id === d.rouleau) || reglages.rouleaux[0];
const correction = () => rouleauDe(doc).cal;

// Les étiquettes d'avant les rouleaux n'en ont pas, et un rouleau a pu disparaître.
// reglages.cal garde l'alignement de cette époque, rangé par format.
function rattacher(d) {
  if (reglages.rouleaux.some((r) => r.id === d.rouleau)) return;
  let rouleau = reglages.rouleaux.find((r) => r.lon === d.lon && r.lar === d.lar);
  if (!rouleau) {
    rouleau = {
      id: uid(),
      nom: "Blanc",
      lon: d.lon,
      lar: d.lar,
      couleur: PAPIER,
      cal: reglages.cal[`${d.lon}x${d.lar}`] || { x: 0, y: 0 },
    };
    reglages.rouleaux.push(rouleau);
    garderReglages();
  }
  d.rouleau = rouleau.id;
}

biblio.forEach(rattacher);
if (!reglages.rouleaux.some((r) => r.id === reglages.enPlace)) reglages.enPlace = doc.rouleau;

// ---------- Numérotation ----------

const BORNES_SERIE = { de: [0, 9999], a: [0, 9999], pas: [1, 100], chiffres: [1, 4] };
const SERIE_MAX = 200;
let rangAffiche = 0;

const estSerie = (d) => !!d.serie && d.items.some((i) => i.texte?.includes("#"));

// Sans numérotation, rend [null] : une étiquette compte toujours au moins un exemplaire.
function valeurs(d) {
  if (!estSerie(d)) return [null];
  const { de, a, pas, chiffres } = d.serie;
  const numeros = [];
  for (let n = de; n <= a && numeros.length < SERIE_MAX; n += pas) {
    numeros.push(String(n).padStart(chiffres, "0"));
  }
  return numeros;
}

// ---------- Enregistrement et historique ----------

const HISTORIQUE_MAX = 60;
let passe = [];
let futur = [];
let dernierEtat = JSON.stringify(doc);
let attenteHistorique;

function garder() {
  ecrire("etq.courante", doc.id);
  if (!ecrire("etq.biblio", biblio)) {
    avis("Le stockage du navigateur est plein : sauvegarde tes étiquettes puis supprimes-en.");
  }
}

// À appeler après chaque modification. Le délai regroupe une suite de frappes
// en une seule étape d'annulation.
// avecPanneau = false quand le geste vient du panneau : le refaire couperait la saisie.
function change(avecPanneau = true) {
  clearTimeout(attenteHistorique);
  attenteHistorique = setTimeout(valider, 350);
  dessiner();
  if (avecPanneau) panneau();
  else couches();
}

function valider() {
  clearTimeout(attenteHistorique);
  const etat = JSON.stringify(doc);
  if (etat !== dernierEtat) {
    passe.push(dernierEtat);
    if (passe.length > HISTORIQUE_MAX) passe.shift();
    futur = [];
    dernierEtat = etat;
    garder();
    cartes();
  }
  boutonsHistorique();
}

function oublierHistorique() {
  passe = [];
  futur = [];
  dernierEtat = JSON.stringify(doc);
}

function boutonsHistorique() {
  $("#annuler").disabled = !passe.length;
  $("#retablir").disabled = !futur.length;
}

function annuler() {
  valider();
  if (!passe.length) return;
  futur.push(dernierEtat);
  revenirA(passe.pop());
}

function retablir() {
  valider();
  if (!futur.length) return;
  passe.push(dernierEtat);
  revenirA(futur.pop());
}

function revenirA(etat) {
  dernierEtat = etat;
  const rang = biblio.findIndex((d) => d.id === doc.id);
  biblio[rang] = doc = JSON.parse(etat);
  rattacher(doc);
  if (!elementChoisi()) selection = null;
  garder();
  toutAfficher();
}

function ouvrir(d) {
  valider();
  rattacher(d);
  doc = d;
  selection = null;
  rangAffiche = 0;
  oublierHistorique();
  garder();
  toutAfficher();
}

function toutAfficher() {
  $("#nom").value = doc.nom;
  dessiner();
  panneau();
  cartes();
  rouleaux();
  boutonsHistorique();
}
