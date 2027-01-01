"use strict";
// Choix d'une icône, et lecture des fichiers image ou SVG.

let surIcone = null; // appelée avec l'icône choisie
let famille = 0;

// ---------- Lecture des fichiers ----------

// Un SVG sans dimensions s'affiche à une taille imprévisible : on les fixe avant.
function preparerSVG(source, coteMax) {
  const page = new DOMParser().parseFromString(source, "image/svg+xml");
  const svg = page.documentElement;
  if (svg.localName !== "svg") throw Error("Ce fichier n'est pas un SVG.");

  const [, , largeurVue, hauteurVue] = (svg.getAttribute("viewBox") || "")
    .split(/[\s,]+/)
    .map(Number);
  const largeur = largeurVue || parseFloat(svg.getAttribute("width")) || 24;
  const hauteur = hauteurVue || parseFloat(svg.getAttribute("height")) || 24;
  const zoom = coteMax / Math.max(largeur, hauteur);
  if (!svg.getAttribute("viewBox")) svg.setAttribute("viewBox", `0 0 ${largeur} ${hauteur}`);
  svg.setAttribute("width", largeur * zoom);
  svg.setAttribute("height", hauteur * zoom);
  return new Blob([new XMLSerializer().serializeToString(page)], { type: "image/svg+xml" });
}

async function lireDessin(fichier, coteMax) {
  const estSVG = /svg/.test(fichier.type) || /\.svg$/i.test(fichier.name);
  const source = estSVG ? preparerSVG(await fichier.text(), coteMax) : fichier;
  const url = URL.createObjectURL(source);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const reduction = Math.min(1, coteMax / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = toile(
      Math.round(img.naturalWidth * reduction),
      Math.round(img.naturalHeight * reduction),
    );
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Un logo presque sans gris sort mieux sans tramage ; une photo en a besoin.
function estAuTrait(canvas) {
  const { data } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
  let gris = 0;
  for (let i = 0; i < data.length; i += 4) {
    const opacite = data[i + 3] / 255;
    const clarte = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    const surPapier = clarte * opacite + 255 * (1 - opacite);
    if (surPapier > 70 && surPapier < 200) gris++;
  }
  return gris < (data.length / 4) * 0.08;
}

// ---------- Fenêtre de choix ----------

// « Épée », « epee » et « EPEE » doivent se trouver pareil.
const sansAccents = (texte) =>
  texte
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/œ/g, "oe")
    .replaceAll(",", "");

function boutonFamille([cle], rang, recherche) {
  const bouton = document.createElement("button");
  bouton.textContent = t(`family.${cle}`);
  bouton.setAttribute("aria-pressed", !recherche && rang === famille);
  bouton.onclick = () => {
    famille = rang;
    $("#chercheIcone").value = "";
    const defilement = $("#familles").scrollLeft;
    grilleIcones();
    $("#familles").scrollLeft = defilement;
    $("#icones").scrollTop = 0;
  };
  return bouton;
}

function boutonIcone(nom) {
  const mots = t(`icon.${nom}`);
  return `<button data-ico="${nom}" title="${mots}" aria-label="${mots}">
    <svg viewBox="0 0 24 24"><path d="${ICONES[nom]}"/></svg>
  </button>`;
}

function grilleIcones() {
  demandes++; // abandonne une recherche en ligne encore en cours
  const mot = $("#chercheIcone").value.trim();
  const recherche = sansAccents(mot);
  const noms = recherche
    ? Object.keys(ICONES).filter((nom) =>
        sansAccents(`${t(`icon.${nom}`)} ${nom}`).includes(recherche),
      )
    : FAMILLES[famille][1];
  $("#familles").replaceChildren(
    ...FAMILLES.map((entree, rang) => boutonFamille(entree, rang, recherche)),
  );
  $("#icones").innerHTML =
    noms.map(boutonIcone).join("") || `<p class="note">${t("picker.none")}</p>`;
  if (recherche) proposerEnLigne(mot);
}

function choisirIcone(suite) {
  surIcone = suite;
  $("#chercheIcone").value = "";
  grilleIcones();
  $("#choixIcone").showModal();
  document.activeElement.blur(); // sur téléphone, le clavier cacherait les icônes
}

$("#chercheIcone").oninput = grilleIcones;
$("#fermeIcone").onclick = () => $("#choixIcone").close();
$("#icones").onclick = (evenement) => {
  const bouton = evenement.target.closest("[data-ico]");
  if (!bouton) return;
  $("#choixIcone").close();
  // src et nom viennent d'une icône importée : ils l'emporteraient sur celle-ci.
  surIcone({ icone: bouton.dataset.ico, src: undefined, nom: undefined });
};
