"use strict";
// Étagère de rouleaux : choisir, ajouter, modifier, supprimer.

// Largeur × longueur, en mm.
const TAILLES = [
  [12, 22],
  [12, 30],
  [12, 40],
  [14, 30],
  [15, 30],
  [15, 50],
];
// Chaque couleur a son nom dans locales/, sous la clé color.<nom>.
const COULEURS = [
  ["blanc", PAPIER],
  ["jaune", "#e6c564"],
  ["orange", "#dd9a63"],
  ["rose", "#dfa0aa"],
  ["violet", "#b9a3cf"],
  ["bleu", "#93b6c9"],
  ["vert", "#a3bf95"],
  ["argent", "#b9b8b4"],
];

const dimensions = ({ lar, lon }) => `${nombreLocal(lar)} × ${nombreLocal(lon)}`;

// Un rouleau qui porte un nom de couleur, dans n'importe quelle langue, suit celle de la page.
function nomRouleau({ nom }) {
  const connue = COULEURS.find(([cle]) =>
    Object.values(LOCALES).some((textes) => textes[`color.${cle}`] === nom),
  );
  return connue ? t(`color.${connue[0]}`) : nom;
}

// ---------- Liste ----------

function rouleaux() {
  $("#rouleaux").replaceChildren(...reglages.rouleaux.map(ligneRouleau));
  texteCorrection();
}

function ligneRouleau(rouleau) {
  const choisi = rouleau === rouleauDe(doc);
  const enPlace = reglages.rouleaux.length > 1 && rouleau.id === reglages.enPlace;
  const ligne = document.createElement("div");
  ligne.className = `rang${choisi ? " ici" : ""}`;
  ligne.innerHTML = `
    <button class="qui" aria-pressed="${choisi}">
      <i class="pastille"></i>
      <span class="g"><b></b>${enPlace ? `<small>${t("roll.inPrinter")}</small>` : ""}</span>
      <span class="mesures">${dimensions(rouleau)} mm</span>
    </button>
    ${choisi ? `<button class="rond" aria-label="${t("roll.editThis")}" title="${t("action.edit")}">${picto("crayon")}</button>` : ""}`;
  ligne.querySelector("b").textContent = nomRouleau(rouleau);
  ligne.querySelector("i").style.background = rouleau.couleur;
  ligne.querySelector(".qui").onclick = () => prendre(rouleau);
  if (choisi) ligne.querySelector(".rond").onclick = () => ouvrirFiche(rouleau);
  return ligne;
}

function prendre(rouleau) {
  adapter(doc, rouleau.lon, rouleau.lar);
  doc.rouleau = rouleau.id;
  change();
  rouleaux();
}

// Change la taille d'une étiquette en gardant sa mise en page : tout se déplace en
// proportion, mais QR codes, images et icônes ne sont pas déformés.
function adapter(d, lon, lar) {
  const ouverte = doc;
  doc = d; // tourner() travaille sur l'étiquette ouverte
  if (lon !== d.lon) {
    const rapport = lon / d.lon;
    const longueur = lon * POINTS_PAR_MM;
    for (const it of d.items) adapterElement(it, rapport, longueur);
  }
  d.lon = lon;
  d.lar = lar;
  for (const it of d.items) if (it.rot) tourner(it, it.rot);
  doc = ouverte;
}

function adapterElement(it, rapport, longueur) {
  if (it.rot) {
    placer(it, (it.x + it.w / 2) * rapport, it.y + it.h / 2);
    return;
  }
  delete it.bw;
  delete it.bh;
  it.x = Math.round(it.x * rapport);
  if (!["qr", "image", "icone"].includes(it.type)) {
    it.w = Math.max(1, Math.round(it.w * rapport));
    return;
  }
  if (it.w > longueur) {
    it.w = longueur;
    if (it.type !== "image") it.h = longueur;
  }
  it.x = borne(it.x, 0, longueur - it.w);
}

// ---------- Fiche d'un rouleau ----------

let enFiche = null; // null pour un nouveau rouleau

function ouvrirFiche(rouleau) {
  enFiche = rouleau;
  const [cle, couleur] = COULEURS[1];
  const valeursFiche = rouleau || { nom: t(`color.${cle}`), couleur, lar: 14, lon: 30 };
  $("#ficheTitre").textContent = t(rouleau ? "roll.editTitle" : "roll.newTitle");
  $("#rNom").value = nomRouleau(valeursFiche);
  $("#rLar").value = valeursFiche.lar;
  $("#rLon").value = valeursFiche.lon;
  $("#rCouleur").value = valeursFiche.couleur;
  $("#ficheOter").hidden = !rouleau || reglages.rouleaux.length < 2;
  $("#ficheMsg").textContent = "";
  marquerChoix();
  $("#fiche").showModal();
}

function marquerChoix() {
  const lar = +$("#rLar").value;
  const lon = +$("#rLon").value;
  $$("#rTailles button").forEach((bouton, i) => {
    bouton.setAttribute("aria-pressed", lar === TAILLES[i][0] && lon === TAILLES[i][1]);
  });
  $$("#rCouleurs button").forEach((bouton, i) => {
    bouton.setAttribute("aria-pressed", $("#rCouleur").value === COULEURS[i][1]);
  });
}

$("#rTailles").innerHTML = TAILLES.map(([lar, lon]) => `<button>${lar} × ${lon}</button>`).join("");
$$("#rTailles button").forEach((bouton, i) => {
  bouton.onclick = () => {
    [$("#rLar").value, $("#rLon").value] = TAILLES[i];
    marquerChoix();
  };
});

$("#rCouleurs").innerHTML = COULEURS.map(
  ([cle, couleur]) =>
    `<button data-i18n-title="color.${cle}" style="background: ${couleur}"></button>`,
).join("");
$$("#rCouleurs button").forEach((bouton, i) => {
  bouton.onclick = () => {
    // Le nom suit la couleur, sauf s'il a été choisi à la main.
    const nom = $("#rNom").value.trim();
    const [cle, couleur] = COULEURS[i];
    if (!nom || COULEURS.some(([c]) => t(`color.${c}`) === nom))
      $("#rNom").value = t(`color.${cle}`);
    $("#rCouleur").value = couleur;
    marquerChoix();
  };
});

for (const champ of ["#rLar", "#rLon", "#rCouleur"]) $(champ).oninput = marquerChoix;
$("#ajouterRouleau").onclick = () => ouvrirFiche(null);
$("#ficheNon").onclick = () => $("#fiche").close();

$("#ficheOk").onclick = () => {
  const saisie = {
    nom: $("#rNom").value.trim() || t("roll.defaultName"),
    lon: entier($("#rLon").value, 10, 120, 30),
    lar: entier($("#rLar").value, 12, 16, 14),
    couleur: $("#rCouleur").value,
  };
  $("#fiche").close();
  valider();
  if (!enFiche) {
    const rouleau = { id: uid(), ...saisie, cal: { x: 0, y: 0 } };
    reglages.rouleaux.push(rouleau);
    garderReglages();
    prendre(rouleau);
    return;
  }

  Object.assign(enFiche, saisie);
  garderReglages();
  for (const d of biblio) {
    if (d.rouleau === enFiche.id) adapter(d, saisie.lon, saisie.lar);
  }
  oublierHistorique(); // annuler rendrait à l'étiquette la taille de l'ancien rouleau
  garder();
  toutAfficher();
};

$("#ficheOter").onclick = () => {
  const utilisations = biblio.filter((d) => d.rouleau === enFiche.id).length;
  if (utilisations) {
    $("#ficheMsg").textContent = tn("roll.inUse", utilisations);
    return;
  }

  const supprime = enFiche;
  const { enPlace } = reglages;
  reglages.rouleaux = reglages.rouleaux.filter((r) => r !== supprime);
  if (enPlace === supprime.id) reglages.enPlace = doc.rouleau;
  garderReglages();
  $("#fiche").close();
  rouleaux();
  avis(t("roll.deleted", { name: nomRouleau(supprime) }), t("action.bringBack"), () => {
    reglages.rouleaux.push(supprime);
    reglages.enPlace = enPlace;
    garderReglages();
    rouleaux();
  });
};
