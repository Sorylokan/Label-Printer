"use strict";
// Choix d'une icône, et lecture des fichiers image ou SVG.

let surIcone = null; // appelée avec l'icône choisie
let famille = 0;
const ONGLET_CUSTOM = FAMILLES.length; // après les familles d'icônes fournies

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
  const recherche = sansAccents($("#chercheIcone").value.trim());
  const custom = !recherche && famille === ONGLET_CUSTOM;
  $("#custom").hidden = !custom;
  $("#icones").hidden = custom;
  const noms = recherche
    ? Object.keys(ICONES).filter((nom) =>
        sansAccents(`${t(`icon.${nom}`)} ${nom}`).includes(recherche),
      )
    : (FAMILLES[famille]?.[1] ?? []);
  $("#familles").replaceChildren(
    ...[...FAMILLES, ["custom"]].map((entree, rang) => boutonFamille(entree, rang, recherche)),
  );
  $("#icones").innerHTML =
    noms.map(boutonIcone).join("") || `<p class="note">${t("picker.none")}</p>`;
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

// ---------- Onglet « Custom » : une icône d'Iconify, d'après son nom ----------

// Rend null si Iconify ne connaît pas cette icône.
async function telechargerIcone(jeu, nom) {
  const reponse = await fetch(`https://api.iconify.design/${jeu}/${nom}.svg`, {
    signal: AbortSignal.timeout(10000),
  });
  if (reponse.status === 404) return null;
  if (!reponse.ok) throw Error(`Iconify a répondu ${reponse.status}`);
  const svg = await preparerSVG(await reponse.text(), HAUTEUR_TETE).text();
  // Copiée dans l'étiquette, l'icône n'aura plus besoin d'internet.
  const src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  return { icone: "", src, nom: nom.replaceAll("-", " ") };
}

async function validerCustom(evenement) {
  evenement.preventDefault();
  const suite = surIcone;
  const annoncer = (texte) => ($("#customEtat").textContent = texte);
  // Accepte aussi l'adresse de la page de l'icône, qui finit par jeu/nom/.
  const saisie = $("#customNom").value.trim().toLowerCase();
  const [, jeu, nom] = /([a-z0-9-]+)[:/]([a-z0-9-]+)\/?$/.exec(saisie) ?? [];
  if (!nom) {
    annoncer(t("custom.unknown"));
    return;
  }

  $("#customValider").disabled = true;
  annoncer(t("custom.loading"));
  try {
    const icone = await telechargerIcone(jeu, nom);
    annoncer(icone ? "" : t("custom.unknown"));
    // La fenêtre a pu être fermée, ou rouverte pour une autre icône, pendant l'attente.
    if (!icone || suite !== surIcone || !$("#choixIcone").open) return;
    $("#customNom").value = "";
    $("#choixIcone").close();
    suite(icone);
  } catch {
    annoncer(t("custom.unreachable"));
  } finally {
    $("#customValider").disabled = false;
  }
}

$("#custom").onsubmit = validerCustom;
