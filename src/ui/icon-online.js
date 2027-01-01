"use strict";
// Recherche d'icônes en ligne, sur iconify.design. Rien n'est envoyé sans appui sur le bouton.

const ICONIFY = "https://api.iconify.design";
const DELAI_MAX = 10000; // en millisecondes
// Iconify est gratuit et bloque les gros demandeurs : une requête par jeu d'icônes, pas plus.
const JEUX_MAX = 24;
const ICONES_MAX = 120;

// Écarte les licences qui s'étendent à ce qu'on en fait (GPL, SA) ou refusent la vente (NC).
const LICENCES_LIBRES = [
  "MIT",
  "Apache-2.0",
  "ISC",
  "BSD-3-Clause",
  "OFL-1.1",
  "CC0-1.0",
  "Unlicense",
  "CC-BY-3.0",
  "CC-BY-4.0",
];
const DEUX_TONS = /\bduo(-?tone|color)?\b|two-?tone|-bulk\b/;

let demandes = 0; // une réponse en retard ne doit pas toucher à une recherche plus récente

async function demanderIconify(chemin) {
  const reponse = await fetch(`${ICONIFY}/${chemin}`, { signal: AbortSignal.timeout(DELAI_MAX) });
  if (!reponse.ok) throw Error(`Iconify a répondu ${reponse.status}`);
  return reponse.json();
}

// Iconify comprend surtout l'anglais : le nom d'une icône fournie sert de dictionnaire.
function motAnglais(mot) {
  const premierNom = (texte) => texte.split(",")[0];
  const cle = Object.keys(LOCALES.en).find(
    (cle) => cle.startsWith("icon.") && sansAccents(premierNom(t(cle))) === sansAccents(mot),
  );
  return cle ? premierNom(LOCALES.en[cle]) : mot;
}

const utilisable = (jeu) =>
  !jeu.palette &&
  LICENCES_LIBRES.includes(jeu.license?.spdx) &&
  !jeu.tags?.includes("Contains Animations"); // souvent vides au premier instant

const jeuDe = (nom) => nom.split(":")[0];
const nomLisible = (nom) => nom.split(":")[1].replaceAll("-", " ");

function retenirNoms(noms) {
  const jeux = new Set();
  return noms
    .filter((nom) => {
      if (jeux.size < JEUX_MAX) jeux.add(jeuDe(nom));
      return jeux.has(jeuDe(nom));
    })
    .slice(0, ICONES_MAX);
}

// Rend null pour les rares icônes décrites comme le reflet ou la rotation d'une autre.
function adresseSVG(lot, nom) {
  const alias = lot.aliases?.[nom];
  const dessin = lot.icons[alias?.parent ?? nom];
  if (!dessin) return null;
  const reglages = { width: lot.width, height: lot.height, ...dessin, ...alias };
  const { body, left = 0, top = 0, width = 16, height = 16, rotate, hFlip, vFlip } = reglages;
  if (rotate || hFlip || vFlip) return null;
  const zoom = HAUTEUR_TETE / Math.max(width, height);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width * zoom}" height="${height * zoom}" viewBox="${left} ${top} ${width} ${height}">${body}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

async function chargerJeu(cle, noms) {
  const courts = noms.filter((nom) => jeuDe(nom) === cle).map((nom) => nom.split(":")[1]);
  const lot = await demanderIconify(`${cle}.json?icons=${courts.sort().join()}`);
  return courts.map((court) => [`${cle}:${court}`, adresseSVG(lot, court)]);
}

// Rend les jeux d'icônes, et une liste [nom, adresse du dessin], deux tons en premier.
async function trouverIcones(mot) {
  const { icons, collections } = await demanderIconify(
    `search?limit=999&query=${encodeURIComponent(mot)}`,
  );
  const libres = icons.filter((nom) => utilisable(collections[jeuDe(nom)]));
  const noms = retenirNoms([
    ...libres.filter((nom) => DEUX_TONS.test(nom)),
    ...libres.filter((nom) => !DEUX_TONS.test(nom)),
  ]);
  const lots = await Promise.allSettled(
    [...new Set(noms.map(jeuDe))].map((cle) => chargerJeu(cle, noms)),
  );
  const recus = lots.filter((lot) => lot.status === "fulfilled");
  if (noms.length && !recus.length) throw lots[0].reason;
  const dessins = new Map(recus.flatMap((lot) => lot.value));
  return {
    jeux: collections,
    icones: noms.filter((nom) => dessins.get(nom)).map((nom) => [nom, dessins.get(nom)]),
  };
}

// ---------- Affichage, à la suite des icônes fournies ----------

const annoncer = (texte) => ($("#etatEnLigne").textContent = texte);

function proposerEnLigne(mot) {
  const bloc = document.createElement("div");
  bloc.id = "enLigne";
  bloc.innerHTML = `<button id="chercheEnLigne">${t("online.search")}</button>
    <p class="note" id="etatEnLigne" role="status"></p>`;
  $("#icones").append(bloc);
  annoncer(t("online.hint", { word: motAnglais(mot) }));
  $("#chercheEnLigne").onclick = () => chercherEnLigne(motAnglais(mot));
}

// L'icône est copiée dans l'étiquette : elle n'aura plus besoin d'internet.
function boutonEnLigne([nom, src]) {
  const bouton = document.createElement("button");
  const apercu = new Image(34, 34);
  apercu.alt = "";
  apercu.src = src;
  bouton.append(apercu);
  bouton.title = nomLisible(nom);
  bouton.setAttribute("aria-label", nomLisible(nom));
  bouton.onclick = () => {
    $("#choixIcone").close();
    surIcone({ icone: "", src, nom: nomLisible(nom) });
  };
  return bouton;
}

function ajouterGroupe(titre, icones) {
  if (!icones.length) return;
  const entete = document.createElement("h3");
  entete.textContent = titre;
  $("#icones").append(entete, ...icones.map(boutonEnLigne));
}

// Les licences CC BY demandent de nommer l'auteur.
function crediter(jeux, icones) {
  const credits = [...new Set(icones.map(([nom]) => jeuDe(nom)))].map((cle) => {
    const { name, author, license } = jeux[cle];
    return `${name}, ${author.name} (${license.title})`;
  });
  const note = document.createElement("p");
  note.className = "note";
  note.textContent = t("online.credits", { list: credits.join(" · ") });
  $("#icones").append(note);
}

async function chercherEnLigne(mot) {
  const demande = ++demandes;
  const bouton = $("#chercheEnLigne");
  bouton.disabled = true;
  annoncer(t("online.searching"));
  try {
    const { jeux, icones } = await trouverIcones(mot);
    if (demande !== demandes) return;
    bouton.hidden = true;
    annoncer(tn("online.found", icones.length, { word: mot }));
    if (!icones.length) return;
    const deuxTons = icones.filter(([nom]) => DEUX_TONS.test(nom));
    ajouterGroupe(t("online.twoTone"), deuxTons);
    ajouterGroupe(t("online.oneTone"), icones.slice(deuxTons.length));
    crediter(jeux, icones);
    $("#icones h3 + button").focus({ preventScroll: true });
  } catch {
    if (demande !== demandes) return;
    bouton.disabled = false;
    annoncer(t("online.unreachable"));
  }
}
