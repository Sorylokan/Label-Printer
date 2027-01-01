"use strict";
// Réglage de l'alignement d'un rouleau, avec une croix graduée à imprimer.
//
// La personne pousse l'impression dans le sens voulu. L'écran montre cette poussée et
// ne bouge jamais tout seul, même après un test : le résultat se lit sur l'étiquette.

const PAS_POUSSEE = 2; // un quart de mm
const BORD_VISIBLE = 40; // 5 mm montrés autour de l'étiquette

let pousse = { x: 0, y: 0 }; // en points, positif vers la droite et vers le bas
let dernierTest = null;
let prise = null;

const memePoussee = (a, b) => a?.x === b?.x && a?.y === b?.y;

function textePoussee(points, negatif, positif) {
  return `${nombreFr(Math.abs(points) / POINTS_PAR_MM)} mm ${points < 0 ? negatif : positif}`;
}
const texteLongueur = (x) => textePoussee(x, "vers la gauche", "vers la droite");
const texteHauteur = (y) => textePoussee(y, "vers le haut", "vers le bas");

// Résumé affiché dans les réglages du rouleau.
function texteCorrection() {
  const { x, y } = correction();
  const parties = [];
  if (x) parties.push(texteLongueur(x));
  if (y) parties.push(texteHauteur(y));
  $("#calTexte").textContent = parties.length
    ? `Sur ce rouleau, l'impression est poussée de ${parties.join(" et ")}.`
    : "Aucune correction sur ce rouleau.";
}

function afficherReglage() {
  const { x, y } = pousse;
  const teste = memePoussee(pousse, dernierTest);
  $("#calX").textContent = x ? texteLongueur(x) : "Longueur : 0 mm";
  $("#calY").textContent = y ? texteHauteur(y) : "Hauteur : 0 mm";
  $("#calZero").hidden = !x && !y;
  $("#calTest").classList.toggle("fort", !teste);
  $("#calOk").classList.toggle("fort", teste);
  dessinerReglage();
}

// La croix entière en gris, puis l'étiquette par-dessus avec la croix en noir.
function dessinerReglage() {
  const longueur = longueurPoints();
  const hauteur = doc.lar * POINTS_PAR_MM;
  const croix = croixGraduee(
    longueur + 2 * BORD_VISIBLE,
    hauteur + 2 * BORD_VISIBLE,
    BORD_VISIBLE + longueur / 2 + pousse.x,
    BORD_VISIBLE + hauteur / 2 + pousse.y,
  );
  const ecran = $("#calDessin");
  const ctx = ecran.getContext("2d");
  const encre = getComputedStyle(ecran).color;
  ecran.width = croix.width;
  ecran.height = croix.height;

  ctx.drawImage(croix, 0, 0);
  ctx.globalCompositeOperation = "source-in";
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = encre;
  ctx.fillRect(0, 0, ecran.width, ecran.height);
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(BORD_VISIBLE, BORD_VISIBLE, longueur, hauteur, 8);
  ctx.clip();
  ctx.fillStyle = rouleauDe(doc).couleur;
  ctx.fillRect(BORD_VISIBLE, BORD_VISIBLE, longueur, hauteur);
  ctx.drawImage(croix, 0, 0);
  ctx.restore();

  ctx.globalAlpha = 0.45;
  ctx.strokeStyle = encre;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(BORD_VISIBLE - 1, BORD_VISIBLE - 1, longueur + 2, hauteur + 2, 9);
  ctx.stroke();
}

function pousser(x, y) {
  if (imprimante.occupe) return;
  const limiteX = longueurPoints() / 2;
  const limiteY = HAUTEUR_TETE / 2;
  pousse = {
    x: borne(Math.round(x), -limiteX, limiteX),
    y: borne(Math.round(y), -limiteY, limiteY),
  };
  afficherReglage();
}

const pousserDUnPas = (x, y) => pousser(pousse.x + x * PAS_POUSSEE, pousse.y + y * PAS_POUSSEE);

$("#calibrer").onclick = async () => {
  if (imprimante.occupe) return;
  if (!(await rouleauPret(rouleauDe(doc), "On va régler son alignement."))) return;
  pousse = { ...correction() };
  dernierTest = null;
  $("#calMsg").textContent = "";
  $("#calRepere").textContent =
    `L'écran montre ton décalage, pas le résultat. C'est sur l'étiquette que la croix doit être au milieu, avec ${nombreFr(doc.lon / 2)} à chaque bout.`;
  $("#cal").showModal();
  afficherReglage();
};

// Le dessin suit le doigt depuis l'endroit où on l'a pris, sans sauter dessous.
$("#calEtq").onpointerdown = (evenement) => {
  $("#calEtq").setPointerCapture(evenement.pointerId);
  prise = {
    x: evenement.clientX,
    y: evenement.clientY,
    depart: pousse,
    pointsParPixel: $("#calDessin").width / $("#calEtq").clientWidth,
  };
};
$("#calEtq").onpointermove = (evenement) => {
  if (!prise) return;
  const enPas = (pixels) => Math.round((pixels * prise.pointsParPixel) / PAS_POUSSEE) * PAS_POUSSEE;
  pousser(
    prise.depart.x + enPas(evenement.clientX - prise.x),
    prise.depart.y + enPas(evenement.clientY - prise.y),
  );
};
$("#calEtq").onpointerup = $("#calEtq").onpointercancel = () => {
  prise = null;
};
$("#calEtq").onkeydown = (evenement) => {
  if (!FLECHES[evenement.key]) return;
  evenement.preventDefault();
  pousserDUnPas(...FLECHES[evenement.key]);
};
for (const bouton of $$("[data-cal]")) {
  bouton.onclick = () => pousserDUnPas(...bouton.dataset.cal.split(",").map(Number));
}

$("#calTest").onclick = async () => {
  const testee = pousse;
  const travail = { decalage: { x: 0, y: 0 }, rendu: () => mire(testee.x, testee.y) };
  const sortie = await lancer([travail], (texte) => ($("#calMsg").textContent = texte));
  if (!sortie) return;
  dernierTest = testee;
  afficherReglage();
  $("#calMsg").textContent =
    "Croix au milieu de l'étiquette ? Enregistre. Sinon, pousse encore un peu et réimprime. Un bord blanc est normal : l'imprimante ne peut pas aller jusque-là.";
};
$("#calZero").onclick = () => pousser(0, 0);
$("#calFermer").onclick = () => $("#cal").close();
$("#calOk").onclick = () => {
  rouleauDe(doc).cal = { ...pousse };
  garderReglages();
  $("#cal").close();
  texteCorrection();
  dessiner();
};
