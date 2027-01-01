"use strict";
// File d'impression : plusieurs étiquettes, copies et séries imprimées d'un coup.

const etiquetteDe = (entree) => biblio.find((d) => d.id === entree.doc);

// fait compte les étiquettes déjà sorties : après un arrêt, on reprend là.
let file = chargerFile();

function chargerFile() {
  const gardee = lire("etq.file", []);
  if (!Array.isArray(gardee)) return [];
  return gardee
    .filter((entree) => entree && etiquetteDe(entree))
    .map((entree) => ({
      doc: entree.doc,
      copies: entier(entree.copies, 1, 50, 1),
      fait: entier(entree.fait, 0, SERIE_MAX, 0),
    }));
}

function garderFile() {
  ecrire("etq.file", file);
  fileVue();
}

function reste(entree) {
  const d = etiquetteDe(entree);
  const prevues = estSerie(d) ? valeurs(d).length : entree.copies;
  return Math.max(0, prevues - entree.fait);
}

const totalFile = () => file.reduce((somme, entree) => somme + reste(entree), 0);
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;

// Rend [[rouleau, entrées]], en commençant par le rouleau déjà dans l'imprimante.
function parRouleau() {
  const groupes = new Map();
  for (const entree of file) {
    const rouleau = rouleauDe(etiquetteDe(entree));
    if (!groupes.has(rouleau)) groupes.set(rouleau, []);
    groupes.get(rouleau).push(entree);
  }
  const enPlace = ([rouleau]) => rouleau.id === reglages.enPlace;
  return [...groupes].sort((a, b) => enPlace(b) - enPlace(a));
}

// ---------- Affichage ----------

function fileVue() {
  file = file.filter(etiquetteDe); // une étiquette supprimée quitte la file
  const total = totalFile();
  const groupes = parRouleau();
  const commencee = file.some((entree) => entree.fait);

  $("#fileNb").textContent = total ? ` ${total}` : "";
  $("#fileListe").replaceChildren(
    ...groupes.flatMap(([rouleau, entrees]) => {
      const titre = document.createElement("h3");
      titre.textContent = `${rouleau.nom} ${dimensions(rouleau)}`;
      return [titre, ...entrees.map(ligneFile)];
    }),
  );
  $("#fileVide").hidden = file.length > 0;
  $("#fileFin").hidden = !file.length;
  $("#fileNote").hidden = groupes.length < 2;
  $("#fileNote").textContent = `${groupes.length} rouleaux : pause à chaque changement.`;
  if (commencee) $("#fileOk").textContent = `Reprendre, ${total} à imprimer`;
  else if (total > 1) $("#fileOk").textContent = `Imprimer les ${total} étiquettes`;
  else $("#fileOk").textContent = "Imprimer l'étiquette";
}

function ligneFile(entree) {
  const d = etiquetteDe(entree);
  const serie = estSerie(d);
  const numeros = valeurs(d);
  const details = [];
  if (serie) details.push(`${numeros[0]} à ${numeros.at(-1)}`);
  if (entree.fait) details.push(pluriel(entree.fait, "imprimée"));

  const compteurCopies = `<span class="pas">
      <button aria-label="Une copie de moins">−</button>
      <output>${entree.copies}</output>
      <button aria-label="Une copie de plus">+</button>
    </span>`;
  const ligne = document.createElement("div");
  ligne.className = `rang${reste(entree) ? "" : " fini"}`;
  ligne.innerHTML = `
    <span class="g"><b></b><small></small></span>
    ${serie ? "" : compteurCopies}
    <button class="rond" aria-label="Retirer de la file" title="Retirer">${picto("oter")}</button>`;
  ligne.prepend(vignette(d));
  ligne.querySelector("b").textContent = d.nom || "Sans nom";
  ligne.querySelector("small").textContent = details.join(", ");

  if (!serie) {
    const [moins, plus] = ligne.querySelectorAll(".pas button");
    const changerCopies = (pas) => () => {
      entree.copies = borne(entree.copies + pas, Math.max(1, entree.fait), 50);
      garderFile();
    };
    moins.onclick = changerCopies(-1);
    plus.onclick = changerCopies(1);
  }
  ligne.querySelector(".rond").onclick = () => {
    file = file.filter((autre) => autre !== entree);
    garderFile();
  };
  return ligne;
}

function montrerFile(oui) {
  document.body.classList.toggle("file", oui);
  for (const bouton of $$("[data-liste]")) {
    bouton.setAttribute("aria-pressed", (bouton.dataset.liste === "file") === oui);
  }
}

for (const bouton of $$("[data-liste]")) {
  bouton.onclick = () => montrerFile(bouton.dataset.liste === "file");
}

// ---------- Remplir et imprimer ----------

$("#enFile").onclick = () => {
  valider();
  const voir = () => {
    onglet("biblio");
    montrerFile(true);
  };
  const presente = file.find((entree) => entree.doc === doc.id && reste(entree));
  if (presente && estSerie(doc)) {
    avis("Cette série est déjà dans la file.", "Voir la file", voir);
    return;
  }
  if (presente) presente.copies = borne(presente.copies + copies(), 1, 50);
  else file.push({ doc: doc.id, copies: copies(), fait: 0 });
  garderFile();
  avis("Ajoutée à la file.", "Voir la file", voir);
};

const proposerRetour = (texte, bouton, avant) =>
  avis(texte, bouton, () => {
    file = avant;
    garderFile();
  });

$("#fileVider").onclick = () => {
  const avant = file;
  file = [];
  garderFile();
  proposerRetour("File vidée.", "Remettre", avant);
};

function travauxPour(entree, rouleau) {
  const d = etiquetteDe(entree);
  const numeros = valeurs(d);
  const serie = estSerie(d);
  const fini = () => {
    entree.fait++;
    garderFile();
  };
  return Array.from({ length: reste(entree) }, (_, i) =>
    travailPour(d, rouleau, serie ? numeros[entree.fait + i] : null, fini),
  );
}

$("#fileOk").onclick = async () => {
  valider();
  if (imprimante.occupe) return;
  const total = totalFile();
  const avant = file.map((entree) => ({ ...entree, fait: 0 }));
  let sorties = 0;

  for (const [rouleau, entrees] of parRouleau()) {
    const travaux = entrees.flatMap((entree) => travauxPour(entree, rouleau));
    if (!travaux.length) continue;
    const bilan = sorties
      ? `${pluriel(sorties, "étiquette")} ${sorties > 1 ? "imprimées" : "imprimée"}, `
      : "";
    const precision = `${bilan}${travaux.length} à imprimer sur celui-ci.`;
    if (!(await rouleauPret(rouleau, precision))) return;
    if (!(await lancer(travaux, direAvis, sorties, total))) return;
    sorties += travaux.length;
  }

  file = file.filter(reste); // garde ce qui a été ajouté pendant l'impression
  garderFile();
  const texte = sorties > 1 ? `File terminée : ${sorties} étiquettes.` : "File terminée.";
  proposerRetour(texte, "Remettre la file", avant);
};
