"use strict";
// Liste des étiquettes, sauvegarde et restauration, noirceur, langue, thème et messages.

// ---------- Mes étiquettes ----------

function vignette(d) {
  const canvas = rendre(d);
  canvas.className = "vignette";
  canvas.style.background = rouleauDe(d).couleur;
  return canvas;
}

function cartes() {
  $("#liste").replaceChildren(
    ...biblio.map((d) => {
      const carte = document.createElement("button");
      carte.className = `carte${d.id === doc.id ? " ici" : ""}`;
      const nom = document.createElement("span");
      nom.textContent = d.nom || t("labels.untitled");
      carte.append(vignette(d), nom);
      carte.onclick = () => ouvrir(d);
      return carte;
    }),
  );
  fileVue();
}

$("#nom").oninput = (evenement) => {
  doc.nom = evenement.target.value;
  change(false);
};

$("#nouvelle").onclick = () => {
  const d = neuve();
  const rouleau = reglages.rouleaux.find((r) => r.id === reglages.enPlace);
  const [texte] = d.items;
  Object.assign(d, { rouleau: rouleau.id, lon: rouleau.lon, lar: rouleau.lar });
  texte.w = d.lon * POINTS_PAR_MM - 2 * texte.x;
  biblio.unshift(d);
  ouvrir(d);
  selection = texte.id;
  dessiner();
  panneau();
  $("#pTexte").select();
};

$("#dupliquer").onclick = () => {
  valider();
  const copie = {
    ...structuredClone(doc),
    id: uid(),
    nom: t("labels.copyName", { name: doc.nom }),
  };
  biblio.unshift(copie);
  ouvrir(copie);
};

$("#supprimer").onclick = () => {
  valider();
  const supprimee = doc;
  const rang = biblio.indexOf(supprimee);
  biblio.splice(rang, 1);
  if (!biblio.length) biblio.push(neuve());
  ouvrir(biblio[Math.min(rang, biblio.length - 1)]);
  avis(t("labels.deleted", { name: supprimee.nom }), t("action.bringBack"), () => {
    biblio.splice(rang, 0, supprimee);
    ouvrir(supprimee);
  });
};

// ---------- Sauvegarde ----------

$("#exporter").onclick = () => {
  valider();
  const contenu = JSON.stringify({ format: "etiquettes-1", biblio, reglages });
  const lien = document.createElement("a");
  lien.href = URL.createObjectURL(new Blob([contenu], { type: "application/json" }));
  lien.download = `${t("labels.fileName")}.json`;
  lien.click();
  setTimeout(() => URL.revokeObjectURL(lien.href), 5000);
};

// ---------- Restauration ----------
// Un fichier importé peut être ancien, abîmé ou modifié à la main : tout est vérifié.

const entier = (valeur, min, max, defaut) =>
  Number.isFinite(+valeur) ? borne(Math.round(+valeur), min, max) : defaut;
const estImage = (src) => /^data:image\//.test(src);

// Une boîte couchée peut être aussi haute que la plus longue étiquette (120 mm).
const DEBORD_MAX = 960;

function importable(it) {
  if (!it || !TYPES.includes(it.type)) return false;
  if (it.type === "image") return estImage(it.src);
  if (it.type === "icone") return Object.hasOwn(ICONES, it.icone) || estImage(it.src);
  return true;
}

function assainirElement(it) {
  const propre = {
    id: uid(),
    type: it.type,
    x: entier(it.x, -DEBORD_MAX, DEBORD_MAX, 0),
    y: entier(it.y, -DEBORD_MAX, DEBORD_MAX, 0),
    w: entier(it.w, 1, DEBORD_MAX, 80),
    h: entier(it.h, 1, DEBORD_MAX, 40),
    texte: String(it.texte ?? ""),
    police: entier(it.police, 0, POLICES.length - 1, 0),
    taille: entier(it.taille, 0, 110, 0),
    align: ["left", "center", "right"].includes(it.align) ? it.align : "center",
    rot: normaliserAngle(entier(it.rot, -180, 180, 0)),
    mh: !!it.mh,
    mv: !!it.mv,
    verrou: !!it.verrou,
    inverse: !!it.inverse,
    photo: !!it.photo,
    lum: entier(it.lum, -110, 110, 0),
    ep: entier(it.ep, 1, 14, 3),
    rond: entier(it.rond, 0, 46, 8),
  };
  if (it.type === "image") propre.src = it.src;
  if (it.type === "trait" && TRAITS.includes(it.style)) propre.style = it.style;
  if (it.type === "icone") {
    if (estImage(it.src)) {
      propre.icone = "";
      propre.src = it.src;
      propre.nom = String(it.nom || "").slice(0, 40);
    } else {
      propre.icone = it.icone;
    }
  }
  return propre;
}

function assainirSerie(serie) {
  if (!serie || typeof serie !== "object") return null;
  const propre = {};
  for (const [cle, [min, max]] of Object.entries(BORNES_SERIE)) {
    propre[cle] = entier(serie[cle], min, max, min);
  }
  propre.a = Math.max(propre.a, propre.de);
  return propre;
}

const assainir = (d) => ({
  id: uid(),
  nom: String(d.nom || t("labels.untitled")).slice(0, 60),
  lon: entier(d.lon, 10, 120, 30),
  lar: entier(d.lar, 12, 16, 14),
  rouleau: String(d.rouleau || ""),
  serie: assainirSerie(d.serie),
  items: d.items.filter(importable).map(assainirElement),
});

const assainirCorrection = (cal) => ({
  x: entier(cal?.x, -400, 400, 0),
  y: entier(cal?.y, -HAUTEUR_TETE, HAUTEUR_TETE, 0),
});

const assainirRouleau = (r) => ({
  id: r.id,
  nom: String(r.nom || t("roll.defaultName")).slice(0, 30),
  lon: entier(r.lon, 10, 120, 30),
  lar: entier(r.lar, 12, 16, 14),
  couleur: /^#[0-9a-f]{6}$/i.test(r.couleur) ? r.couleur : PAPIER,
  cal: assainirCorrection(r.cal),
});

// Un rouleau identique est réutilisé, avec son alignement actuel. Un autre qui porte
// le même identifiant en reçoit un nouveau. Dans les deux cas les étiquettes suivent.
function importerRouleaux(liste, etiquettes) {
  const rattacherA = (ancien, nouveau) => {
    for (const d of etiquettes) if (d.rouleau === ancien) d.rouleau = nouveau;
  };
  for (const brut of Array.isArray(liste) ? liste : []) {
    if (typeof brut?.id !== "string") continue;
    const rouleau = assainirRouleau(brut);
    const identique = reglages.rouleaux.find(
      (r) =>
        nomRouleau(r) === nomRouleau(rouleau) &&
        ["lon", "lar", "couleur"].every((cle) => r[cle] === rouleau[cle]),
    );
    if (identique) {
      rattacherA(rouleau.id, identique.id);
      continue;
    }
    if (reglages.rouleaux.some((r) => r.id === rouleau.id)) {
      const ancien = rouleau.id;
      rouleau.id = uid();
      rattacherA(ancien, rouleau.id);
    }
    reglages.rouleaux.push(rouleau);
  }
}

// Alignements des sauvegardes d'avant les rouleaux, rangés par format : "30x14".
function importerAnciensAlignements(cal) {
  for (const [format, valeur] of Object.entries(cal || {})) {
    if (/^\d+x\d+$/.test(format) && !reglages.cal[format]) {
      reglages.cal[format] = assainirCorrection(valeur);
    }
  }
}

$("#importer").onclick = () => $("#sauvegarde").click();
$("#sauvegarde").onchange = async (evenement) => {
  const [fichier] = evenement.target.files;
  evenement.target.value = "";
  if (!fichier) return;
  try {
    const contenu = JSON.parse(await fichier.text());
    const nouvelles = contenu.biblio.filter((d) => Array.isArray(d?.items)).map(assainir);
    if (!nouvelles.length) throw Error("fichier sans étiquette");
    valider();
    importerRouleaux(contenu.reglages?.rouleaux, nouvelles);
    importerAnciensAlignements(contenu.reglages?.cal);
    nouvelles.forEach(rattacher);
    biblio.unshift(...nouvelles);
    garderReglages();
    ouvrir(nouvelles[0]);
    avis(tn("labels.imported", nouvelles.length));
  } catch {
    avis(t("labels.badFile"));
  }
};

// ---------- Noirceur, langue et thème ----------

function noirceur() {
  for (const bouton of $$("[data-d]")) {
    bouton.setAttribute("aria-pressed", +bouton.dataset.d === reglages.densite);
  }
}

for (const bouton of $$("[data-d]")) {
  bouton.onclick = () => {
    reglages.densite = +bouton.dataset.d;
    garderReglages();
    noirceur();
  };
}

function marquerLangue() {
  for (const bouton of $$("#langues button")) {
    bouton.setAttribute("aria-pressed", bouton.lang === langue);
  }
}

$("#langues").replaceChildren(
  ...Object.entries(LANGUES).map(([code, nom]) => {
    const bouton = document.createElement("button");
    bouton.lang = code;
    bouton.textContent = code.toUpperCase();
    bouton.title = nom;
    bouton.setAttribute("aria-label", nom);
    bouton.onclick = () => {
      langue = code;
      ecrire("etq.langue", code);
      marquerLangue();
      traduirePage();
      afficherEtat();
      toutAfficher();
    };
    return bouton;
  }),
);
marquerLangue();

// Sur téléphone, la barre du navigateur prend la couleur du fond.
function colorerNavigateur() {
  const fond = getComputedStyle(document.documentElement).getPropertyValue("--fond").trim();
  $("meta[name=theme-color]").content = fond;
}

colorerNavigateur();
$("#theme").checked = document.documentElement.dataset.theme === "clair";
$("#theme").onchange = (evenement) => {
  const theme = evenement.target.checked ? "clair" : "sombre";
  document.documentElement.dataset.theme = theme;
  ecrire("etq.theme", theme);
  colorerNavigateur();
};

// ---------- Messages ----------

let attenteAvis;

// tenir : le message reste affiché jusqu'au suivant.
function avis(texte, bouton, action, tenir) {
  const boite = $("#avis");
  boite.replaceChildren(texte);
  if (bouton) {
    const element = document.createElement("button");
    element.textContent = bouton;
    element.onclick = () => {
      boite.hidden = true;
      action();
    };
    boite.append(element);
  }
  boite.hidden = false;
  clearTimeout(attenteAvis);
  if (!tenir) attenteAvis = setTimeout(() => (boite.hidden = true), bouton ? 9000 : 6000);
}
