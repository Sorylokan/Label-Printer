"use strict";
// L'étiquette à l'écran : affichage, gestes, clavier et ajout d'éléments.

const MARGE_SECURITE = 8; // un simple repère : rien n'empêche de dépasser
const DEPLACEMENT_MIN = 4; // en pixels : en dessous, c'est un appui et pas un glissement
const AIMANT = 5; // en points

let echelle = 3; // pixels à l'écran pour un point imprimé
let guides = [];
let geste = null;

// ---------- Affichage ----------

function dessiner() {
  const longueur = longueurPoints();
  const hauteur = doc.lar * POINTS_PAR_MM;
  const place = $("#scene").clientWidth;
  const echelleMax = Math.min(4.2, (innerHeight * 0.32) / hauteur);
  echelle = borne((place - 52) / longueur, 0.8, echelleMax);

  $("#rouleau").style.setProperty("--papier", rouleauDe(doc).couleur);
  $("#etq").style.width = `${longueur * echelle}px`;
  $("#etq").style.height = `${hauteur * echelle}px`;
  placerBloc($("#zone"), 0, (hauteur - HAUTEUR_TETE) / 2, longueur, HAUTEUR_TETE);

  const largeurVoisine = Math.max(0, (place - longueur * echelle) / 2 - 16);
  $("#vg").style.left = $("#vd").style.right = "0";
  $("#vg").style.width = $("#vd").style.width = `${largeurVoisine}px`;

  compteur();
  const rendu = rendre(doc, valeurs(doc)[rangAffiche]);
  const ecran = $("#rendu");
  ecran.width = rendu.width;
  ecran.height = rendu.height;
  ecran.getContext("2d").drawImage(rendu, 0, 0);

  $("#calque").replaceChildren(
    ...blocsPerdus(),
    blocMarge(),
    ...doc.items.map(blocElement),
    ...guides.map(blocGuide),
  );

  const decalage = correction();
  $("#cote").textContent =
    decalage.x || decalage.y
      ? t("top.hatched")
      : `${nomRouleau(rouleauDe(doc))} ${dimensions(doc)}`;
}

function bloc(classe) {
  const element = document.createElement("div");
  element.className = classe;
  return element;
}

function placerBloc(element, x, y, largeur, hauteur) {
  element.style.left = `${x * echelle}px`;
  element.style.top = `${y * echelle}px`;
  element.style.width = `${largeur * echelle}px`;
  element.style.height = `${hauteur * echelle}px`;
  return element;
}

// Bandes que la correction d'alignement pousse hors de portée de l'imprimante.
function blocsPerdus() {
  const { x, y } = correction();
  const longueur = longueurPoints();
  const blocs = [];
  if (x) {
    const gauche = x > 0 ? longueur - x : 0;
    blocs.push(placerBloc(bloc("perdu"), gauche, 0, Math.abs(x), HAUTEUR_TETE));
  }
  if (y) {
    const haut = y > 0 ? HAUTEUR_TETE - y : 0;
    blocs.push(placerBloc(bloc("perdu"), 0, haut, longueur, Math.abs(y)));
  }
  return blocs;
}

// La marge part du bord des hachures, sinon elles la recouvriraient.
function blocMarge() {
  const { x, y } = correction();
  const longueur = longueurPoints();
  const gauche = MARGE_SECURITE + Math.max(0, -x);
  const droite = MARGE_SECURITE + Math.max(0, x);
  return placerBloc(
    bloc("marge"),
    gauche,
    Math.max(0, -y),
    longueur - gauche - droite,
    HAUTEUR_TETE - Math.abs(y),
  );
}

function blocElement(it) {
  const choisi = it.id === selection;
  const boite = bloc(`boite${choisi ? " sel" : ""}`);
  boite.dataset.id = it.id;
  const rallonge = Math.max(0, (14 / echelle - it.h) / 2); // pour attraper les traits fins
  placerBloc(boite, it.x, it.y - rallonge, it.w, it.h + 2 * rallonge);
  boite.style.transform = `rotate(${it.rot || 0}deg)`;
  if (choisi && !it.verrou) {
    boite.append(bloc("poignee"));
    if (!resteDroit(it)) {
      const rotation = bloc("tourne");
      rotation.innerHTML = picto("tourner");
      boite.append(rotation);
    }
  }
  return boite;
}

function blocGuide({ sens, position }) {
  const guide = bloc(`guide ${sens}`);
  guide.style[sens === "v" ? "left" : "top"] = `${position * echelle}px`;
  return guide;
}

// ---------- Copies et numéro affiché ----------

const copies = () => borne(Math.round(+$("#copies").value) || 1, 1, 50);

function compteur() {
  const serie = estSerie(doc);
  const nombre = serie ? valeurs(doc).length : copies();
  rangAffiche = serie ? borne(rangAffiche, 0, nombre - 1) : 0;
  $("#pasCopies").hidden = serie;
  $("#pasSerie").hidden = !serie;
  $("#numero").textContent = `${rangAffiche + 1}/${nombre}`;
  $("#combien").textContent = nombre > 1 ? ` ${nombre}` : "";
}

$("#copies").onchange = () => {
  $("#copies").value = copies();
  compteur();
};
for (const bouton of $$("[data-num]")) {
  bouton.onclick = () => {
    rangAffiche += +bouton.dataset.num;
    dessiner();
  };
}

// ---------- Gestes ----------

// Rend les éléments sous le doigt, du dessus vers le dessous. L'intérieur d'un cadre
// ne compte que s'il n'y a rien d'autre : sinon il empêcherait d'attraper son contenu.
function elementsSous(evenement) {
  const zone = $("#zone").getBoundingClientRect();
  const x = (evenement.clientX - zone.left) / echelle;
  const y = (evenement.clientY - zone.top) / echelle;
  const tolerance = 10 / echelle;
  const touches = [];
  const interieurs = [];

  for (const it of [...doc.items].reverse()) {
    if (it.verrou) continue;
    const [cos, sin] = cosSin(it);
    const dx = x - it.x - it.w / 2;
    const dy = y - it.y - it.h / 2;
    const ecartX = Math.abs(dx * cos + dy * sin);
    const ecartY = Math.abs(dy * cos - dx * sin);
    if (ecartX > Math.max(it.w / 2, tolerance) + 2) continue;
    if (ecartY > Math.max(it.h / 2, tolerance) + 2) continue;

    const dansLeCadre =
      it.type === "cadre" &&
      ecartX < it.w / 2 - it.ep - tolerance &&
      ecartY < it.h / 2 - it.ep - tolerance;
    (dansLeCadre ? interieurs : touches).push(it.id);
  }
  return touches.length ? touches : interieurs;
}

const angleVers = (evenement, { centreX, centreY }) =>
  (Math.atan2(evenement.clientY - centreY, evenement.clientX - centreX) * 180) / Math.PI;

function commencerGeste(evenement) {
  const poignee = evenement.target.closest(".poignee,.tourne");
  const selectionAvant = selection;
  const dessous = poignee ? [selection] : elementsSous(evenement);
  const choix = dessous.includes(selection) ? selection : dessous[0];

  if (!choix) {
    if (selection) {
      selection = null;
      dessiner();
      panneau();
    }
    return;
  }
  if (selection === choix) {
    onglet("modifier");
  } else {
    selection = choix;
    panneau();
  }

  const it = elementChoisi();
  const zone = $("#zone").getBoundingClientRect();
  geste = {
    action: deplacer,
    departX: evenement.clientX,
    departY: evenement.clientY,
    centreX: zone.left + (it.x + it.w / 2) * echelle,
    centreY: zone.top + (it.y + it.h / 2) * echelle,
    origine: { ...it },
    poignee: !!poignee,
    dessous,
    selectionAvant,
    bouge: false,
  };
  if (poignee) geste.action = poignee.matches(".tourne") ? pivoter : redimensionner;
  geste.angleDepart = angleVers(evenement, geste);

  $("#scene").setPointerCapture(evenement.pointerId);
  dessiner();
  evenement.preventDefault();
  document.activeElement?.blur?.();
}

function continuerGeste(evenement) {
  if (!geste) return;
  const it = elementChoisi();
  if (!it || it.verrou) return;
  const dx = evenement.clientX - geste.departX;
  const dy = evenement.clientY - geste.departY;
  if (!geste.bouge && Math.hypot(dx, dy) < DEPLACEMENT_MIN) return;

  geste.bouge = true;
  guides = [];
  geste.action(it, geste.origine, dx / echelle, dy / echelle, evenement);
  dessiner();
}

function pivoter(it, origine, _dx, _dy, evenement) {
  let angle = (origine.rot || 0) + angleVers(evenement, geste) - geste.angleDepart;
  const cran = Math.round(angle / 45) * 45;
  if (Math.abs(angle - cran) < 4) angle = cran;
  tourner(it, angle);
  if ($("#pAngle")) $("#pAngle").value = $("#pCurseur").value = it.rot;
}

// Le coin opposé à la poignée reste en place, même quand l'élément est penché.
function redimensionner(it, origine, dx, dy) {
  const [cos, sin] = cosSin(origine);
  const min = it.type === "trait" ? 1 : 10;
  const maxW = origine.rot ? 960 : Math.max(10, longueurPoints() - origine.x);
  const maxH = origine.rot ? 960 : Math.max(10, HAUTEUR_TETE - origine.y);
  delete it.bw;
  delete it.bh;

  let w = borne(Math.round(origine.w + dx * cos + dy * sin), min, maxW);
  let h = borne(Math.round(origine.h - dx * sin + dy * cos), min, maxH);
  if (it.type === "qr" || it.type === "icone") {
    w = h = origine.rot ? Math.max(w, h) : Math.min(Math.max(w, h), maxW, maxH);
  }

  const ajoutW = w - origine.w;
  const ajoutH = h - origine.h;
  it.w = w;
  it.h = h;
  placer(
    it,
    origine.x + origine.w / 2 + (ajoutW * cos - ajoutH * sin) / 2,
    origine.y + origine.h / 2 + (ajoutW * sin + ajoutH * cos) / 2,
  );
}

function deplacer(it, origine, dx, dy) {
  const [demiX, demiY] = demiEncombrement(origine);
  const x = aimanter(origine.x + origine.w / 2 + dx, demiX, longueurPoints(), "v");
  const y = aimanter(origine.y + origine.h / 2 + dy, demiY, HAUTEUR_TETE, "h");
  placer(it, x, y);
  retenir(it);
}

// Attire le centre de l'élément au milieu de l'étiquette, ou ses côtés contre les bords.
function aimanter(centre, demi, taille, sens) {
  const proche = (position) => Math.abs(centre - position) < AIMANT;
  if (proche(taille / 2)) {
    guides.push({ sens, position: taille / 2 });
    return taille / 2;
  }
  if (proche(demi)) return demi;
  if (proche(taille - demi)) return taille - demi;
  return centre;
}

function finirGeste(evenement) {
  if (!geste) return;
  const { bouge, poignee, selectionAvant, dessous } = geste;
  geste = null;
  guides = [];
  if (bouge) {
    change();
    return;
  }
  // Retoucher au même endroit passe à l'élément du dessous.
  const memeElement = selectionAvant === selection;
  if (evenement.type === "pointerup" && !poignee && memeElement && dessous.length > 1) {
    selection = dessous[(dessous.indexOf(selection) + 1) % dessous.length];
    dessiner();
    panneau();
  }
}

$("#scene").addEventListener("pointerdown", commencerGeste);
$("#scene").addEventListener("pointermove", continuerGeste);
$("#scene").addEventListener("pointerup", finirGeste);
$("#scene").addEventListener("pointercancel", finirGeste);
$("#scene").addEventListener("dblclick", () => $("#pTexte")?.select());
addEventListener("resize", dessiner);

// ---------- Clavier ----------

const FLECHES = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

function raccourciCtrl(touche, maj) {
  if (touche === "z") return maj ? retablir : annuler;
  if (touche === "y") return retablir;
  if (touche === "d" && elementChoisi()) return copier;
  return null;
}

addEventListener("keydown", (evenement) => {
  if (document.querySelector("dialog[open]")) return;
  if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;

  if (evenement.ctrlKey || evenement.metaKey) {
    const action = raccourciCtrl(evenement.key.toLowerCase(), evenement.shiftKey);
    if (action) {
      evenement.preventDefault();
      action();
    }
    return;
  }

  const it = elementChoisi();
  if (!it || it.verrou) return;
  if (FLECHES[evenement.key]) {
    evenement.preventDefault();
    const pas = evenement.shiftKey ? 8 : 1;
    const [x, y] = FLECHES[evenement.key];
    it.x += x * pas;
    it.y += y * pas;
    retenir(it);
    change(false);
  } else if (evenement.key === "Delete" || evenement.key === "Backspace") {
    evenement.preventDefault();
    oter();
  } else if (evenement.key === "Escape") {
    selection = null;
    dessiner();
    panneau();
  }
});

// ---------- Ajouter, copier, retirer ----------

function oter() {
  doc.items = doc.items.filter((i) => i.id !== selection);
  selection = null;
  change();
}

function copier() {
  const copie = { ...elementChoisi(), id: uid() };
  copie.x += 8;
  copie.y += 8;
  retenir(copie);
  doc.items.push(copie);
  selection = copie.id;
  change();
}

function ajouter(proprietes) {
  const it = { id: uid(), ...proprietes };
  faireDeLaPlace(it);
  doc.items.push(it);
  selection = it.id;
  vue = "contenu";
  change();
  $("#pTexte")?.select();
}

// Une étiquette commence avec un grand texte seul : il se pousse pour le nouvel élément.
function faireDeLaPlace(it) {
  const longueur = longueurPoints();
  const [seul] = doc.items;
  if (doc.items.length !== 1 || seul.type !== "texte") return;
  if (seul.rot || seul.w <= longueur * 0.7) return;
  delete seul.bw;
  delete seul.bh;

  if (["qr", "image", "icone"].includes(it.type) && longueur >= 200) {
    it.x = 4;
    it.y = Math.round((HAUTEUR_TETE - it.h) / 2);
    seul.x = it.w + 12;
    seul.w = longueur - it.w - 20;
  } else if (it.type === "barres") {
    Object.assign(seul, { y: 4, h: 30 });
    Object.assign(it, { y: 40, h: 52 });
  } else if (it.type === "texte") {
    Object.assign(seul, { y: 4, h: 52 });
    Object.assign(it, { x: seul.x, y: 62, w: seul.w, h: 30 });
  }
}

const AJOUTS = {
  texte: (longueur) =>
    ajouter({
      type: "texte",
      texte: t("type.texte"),
      police: 0,
      taille: 0,
      align: "center",
      inverse: false,
      x: 8,
      y: 28,
      w: longueur - 16,
      h: 40,
    }),
  qr: (longueur) => {
    const cote = Math.min(88, longueur);
    const x = Math.round((longueur - cote) / 2);
    ajouter({ type: "qr", texte: "https://", x, y: 4, w: cote, h: cote });
  },
  barres: (longueur) =>
    ajouter({ type: "barres", texte: "12345678", x: 8, y: 18, w: longueur - 16, h: 60 }),
  cadre: (longueur) =>
    ajouter({
      type: "cadre",
      ep: 3,
      rond: 10,
      x: 2,
      y: 2,
      w: longueur - 4,
      h: HAUTEUR_TETE - 4,
    }),
  trait: (longueur) => ajouter({ type: "trait", x: 16, y: 56, w: longueur - 32, h: 3 }),
  image: () => $("#fichier").click(),
  icone: (longueur) => {
    const x = Math.round((longueur - 76) / 2);
    choisirIcone((icone) =>
      ajouter({ type: "icone", ...icone, inverse: false, x, y: 10, w: 76, h: 76 }),
    );
  },
};
for (const bouton of $$("[data-ajout]")) {
  bouton.onclick = () => AJOUTS[bouton.dataset.ajout](longueurPoints());
}

// ---------- Images : bouton, glisser-déposer, coller ----------

async function chargerImage(fichier) {
  try {
    const canvas = await lireDessin(fichier, 480);
    const src = canvas.toDataURL("image/webp", 0.9);
    await image(src).pret;
    const h = 88;
    const w = borne(Math.round((h * canvas.width) / canvas.height), 10, longueurPoints());
    ajouter({
      type: "image",
      src,
      photo: !estAuTrait(canvas),
      inverse: false,
      lum: 0,
      x: Math.round((longueurPoints() - w) / 2),
      y: 4,
      w,
      h,
    });
  } catch {
    avis(t("picker.unreadable"));
  }
}

$("#fichier").onchange = (evenement) => {
  const [fichier] = evenement.target.files;
  evenement.target.value = ""; // sinon rechoisir la même image ne déclenche rien
  if (fichier) chargerImage(fichier);
};
addEventListener("dragover", (evenement) => evenement.preventDefault());
addEventListener("drop", (evenement) => {
  evenement.preventDefault();
  const [fichier] = evenement.dataTransfer.files;
  if (fichier?.type.startsWith("image/")) chargerImage(fichier);
});
addEventListener("paste", (evenement) => {
  const fichiers = [...evenement.clipboardData.files];
  const fichier = fichiers.find((f) => f.type.startsWith("image/"));
  if (fichier) {
    evenement.preventDefault();
    chargerImage(fichier);
  }
});
