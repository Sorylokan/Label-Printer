"use strict";
// Onglets, liste des éléments et réglages de l'élément choisi.

const NOMS = {
  texte: "Texte",
  qr: "QR code",
  image: "Image",
  icone: "Icône",
  cadre: "Cadre",
  trait: "Trait",
};

let vue = "contenu"; // ou "position"
let dernierPanneau = null; // élément affiché au passage précédent
let resterIci = false; // vrai pendant une action qui ne doit pas changer d'onglet

const picto = (nom) => `<svg class="ic"><use href="#i-${nom}"/></svg>`;

// ---------- Onglets et boutons − / + ----------

function onglet(nom) {
  document.body.dataset.onglet = nom;
  for (const bouton of $$("#onglets button")) {
    bouton.setAttribute("aria-current", bouton.dataset.onglet === nom);
  }
}

for (const bouton of $$("#onglets button")) {
  bouton.onclick = () => onglet(bouton.dataset.onglet);
}

for (const bouton of $$("[data-pas]")) {
  bouton.onclick = () => {
    const [id, pas] = bouton.dataset.pas.split(",");
    const champ = $(`#${id}`);
    champ.value = borne((+champ.value || 0) + +pas, +champ.min, +champ.max);
    champ.dispatchEvent(new Event("change"));
  };
}

// ---------- Liste des éléments ----------

function nomDe(it) {
  if (it.type === "texte") return it.texte.replace(/\s+/g, " ").trim() || "Texte vide";
  if (it.type === "qr") return `QR : ${it.texte}`;
  if (it.type === "icone") {
    if (it.src) return it.nom || "Mon icône";
    return ICONES[it.icone]?.[0].split(" ")[0] || "Icône";
  }
  if (it.type === "trait" && it.style && it.style !== "plein") {
    return `Trait, ${TRAITS[it.style].toLowerCase()}`;
  }
  return NOMS[it.type];
}

function apercuDe(it) {
  if (it.type !== "icone") return picto(it.type);
  if (it.src) return `<img alt="">`;
  if (!ICONES[it.icone]) return picto("icone");
  return `<svg class="ic plein" viewBox="0 0 24 24"><path d="${ICONES[it.icone][1]}"/></svg>`;
}

function couches() {
  const liste = $("#couches");
  if (!doc.items.length) {
    liste.innerHTML = `<p class="note">L'étiquette est vide. Commence par « Ajouter ».</p>`;
    return;
  }
  // Le dernier dessiné est au-dessus : on le montre en haut de la liste.
  liste.replaceChildren(...doc.items.map(ligneCouche).reverse());
}

function ligneCouche(it, rang) {
  const outil = (action, nom, icone, attributs = "") =>
    `<button class="rond" data-c="${action}" aria-label="${nom}" title="${nom}" ${attributs}>${picto(icone)}</button>`;
  const ligne = document.createElement("div");
  ligne.className = `couche${it.id === selection ? " ici" : ""}`;
  ligne.innerHTML = `
    <button class="qui">${apercuDe(it)}<span></span></button>
    ${outil("haut", "Passer devant", "haut", rang === doc.items.length - 1 ? "disabled" : "")}
    ${outil("bas", "Passer derrière", "bas", rang ? "" : "disabled")}
    ${outil("verrou", "Verrouiller", it.verrou ? "verrou" : "libre", `aria-pressed="${!!it.verrou}"`)}
    ${outil("modif", "Modifier", "crayon")}`;
  ligne.querySelector("span").textContent = nomDe(it);
  if (ligne.querySelector("img")) ligne.querySelector("img").src = it.src;

  const choisir = () => {
    resterIci = true;
    selection = it.id;
    dessiner();
    panneau();
    resterIci = false;
  };
  const echangerAvec = (autre) => {
    [doc.items[rang], doc.items[autre]] = [doc.items[autre], doc.items[rang]];
  };
  const modifier = (action) => () => {
    action();
    resterIci = true;
    change();
    resterIci = false;
  };
  const actions = {
    haut: modifier(() => echangerAvec(rang + 1)),
    bas: modifier(() => echangerAvec(rang - 1)),
    verrou: modifier(() => (it.verrou = !it.verrou)),
    modif: () => {
      choisir();
      onglet("modifier");
    },
  };
  ligne.querySelector(".qui").onclick = choisir;
  for (const bouton of ligne.querySelectorAll("[data-c]")) {
    bouton.onclick = actions[bouton.dataset.c];
  }
  return ligne;
}

// ---------- Panneau de l'élément choisi ----------

function panneau() {
  const it = elementChoisi();
  const zone = $("#props");
  couches();
  if (selection && selection !== dernierPanneau) {
    if (!resterIci) onglet("modifier");
    if (dernierPanneau) vue = "contenu";
  }
  dernierPanneau = selection;

  if (!it) {
    zone.innerHTML = `<h2>Modifier</h2>
      <div class="vide">${picto("doigt")}<p>Touche un élément sur l'étiquette pour le modifier. Glisse-le pour le déplacer, tire son coin pour l'agrandir.</p></div>`;
    return;
  }

  const position = vue === "position";
  zone.innerHTML = htmlEntete(it) + (position ? htmlPosition(it) : htmlContenu(it));
  zone.scrollTop = 0;
  $("#pCop").onclick = copier;
  $("#pOt").onclick = oter;
  for (const bouton of zone.querySelectorAll("[data-vue]")) {
    bouton.onclick = () => {
      vue = bouton.dataset.vue;
      panneau();
    };
  }
  if (position) brancherPosition(it, zone);
  else brancherContenu(it, zone);
}

function htmlEntete(it) {
  const bouton = (nom, texte) =>
    `<button data-vue="${nom}" aria-pressed="${vue === nom}">${texte}</button>`;
  return `<h2>${NOMS[it.type]}</h2>
    <div class="tete">
      <div class="segments">${bouton("contenu", NOMS[it.type])}${bouton("position", "Position")}</div>
      <button class="rond" id="pCop" aria-label="Dupliquer" title="Dupliquer">${picto("copie")}</button>
      <button class="rond" id="pOt" aria-label="Retirer" title="Retirer">${picto("oter")}</button>
    </div>`;
}

const htmlCurseur = (id, nom, valeur, min, max, affichage = "") => `
  <div class="champ">
    <label class="lib" for="${id}">${nom}<b>${affichage}</b></label>
    <input type="range" id="${id}" min="${min}" max="${max}" value="${valeur}">
  </div>`;

const htmlBascule = (id, nom, active) => `
  <label class="bascule">
    <span>${nom}</span>
    <input type="checkbox" role="switch" id="${id}" ${active ? "checked" : ""}>
  </label>`;

// Applique un réglage pendant que la personne le manipule, sans refaire le panneau.
function brancherChamp(selecteur, evenement, appliquer) {
  const champ = $(selecteur);
  if (!champ) return;
  champ[evenement] = () => {
    appliquer(champ);
    change(false);
  };
}

// ---------- Vue « Position » ----------

function htmlPosition(it) {
  if (it.type === "qr") {
    return `
      <p class="note intro">Un QR code reste droit : penché ou en miroir, beaucoup de téléphones ne le lisent plus.</p>
      <div class="gestes par2">
        <button id="pMil">${picto("milieu")}Centrer</button>
        <button id="pPlein">${picto("plein")}Remplir</button>
      </div>`;
  }
  const angle = it.rot || 0;
  const [horizontal, vertical] = axesMiroir(it);
  return `
    <div class="ligne">
      <label for="pAngle">Angle (degrés)</label>
      <span class="pas">
        <button data-tour="-1" aria-label="Un degré de moins">−</button>
        <input id="pAngle" type="number" min="-180" max="180" value="${angle}">
        <button data-tour="1" aria-label="Un degré de plus">+</button>
      </span>
    </div>
    <input type="range" id="pCurseur" min="-180" max="180" value="${angle}" aria-label="Angle">
    <div class="gestes">
      <button data-tour="-90">${picto("tourner-g")}−90°</button>
      <button data-tour="90">${picto("tourner")}+90°</button>
      <button id="pMh" aria-pressed="${!!it[horizontal]}">${picto("miroirh")}Miroir H</button>
      <button id="pMv" aria-pressed="${!!it[vertical]}">${picto("miroirv")}Miroir V</button>
    </div>
    <div class="gestes par3">
      <button data-droit>${picto("trait")}Redresser</button>
      <button id="pMil">${picto("milieu")}Centrer</button>
      <button id="pPlein">${picto("plein")}Remplir</button>
    </div>`;
}

// Le miroir s'applique avant la rotation : sur un élément couché, les deux axes s'échangent
// pour que « horizontal » reste horizontal à l'écran.
const axesMiroir = (it) => (estSurLeCote(it) ? ["mv", "mh"] : ["mh", "mv"]);

function brancherPosition(it, zone) {
  $("#pMil").onclick = () => {
    placer(it, longueurPoints() / 2, HAUTEUR_TETE / 2);
    change(false);
  };
  $("#pPlein").onclick = () => {
    remplir(it);
    change(false);
  };
  if (it.type === "qr") return;

  const fixerAngle = (degres) => {
    tourner(it, degres);
    change();
  };
  for (const bouton of zone.querySelectorAll("[data-tour]")) {
    bouton.onclick = () => fixerAngle((it.rot || 0) + +bouton.dataset.tour);
  }
  zone.querySelector("[data-droit]").onclick = () => fixerAngle(0);
  $("#pAngle").onchange = (evenement) => fixerAngle(+evenement.target.value || 0);

  $("#pCurseur").oninput = (evenement) => {
    const voulu = +evenement.target.value;
    const angleDroit = Math.round(voulu / 90) * 90;
    tourner(it, Math.abs(voulu - angleDroit) < 4 ? angleDroit : voulu);
    $("#pAngle").value = it.rot;
    change(false);
  };
  $("#pCurseur").onchange = panneau;

  const retourner = (rang) => () => {
    const axe = axesMiroir(it)[rang];
    it[axe] = !it[axe];
    change();
  };
  $("#pMh").onclick = retourner(0);
  $("#pMv").onclick = retourner(1);
}

// ---------- Vue « Contenu » ----------

const ALIGNEMENTS = [
  ["left", "gauche", "À gauche"],
  ["center", "centre", "Au centre"],
  ["right", "droite", "À droite"],
];

const texteTaille = (it) => it.taille || "remplit la zone";

function htmlContenu(it) {
  switch (it.type) {
    case "texte":
      return htmlTexte(it) + htmlNumerotation();
    case "qr":
      return `<textarea id="pTexte" aria-label="Contenu du QR code"></textarea>
        <p class="note" id="pQR"></p>${htmlNumerotation()}`;
    case "image":
      return (
        htmlBascule("pPhoto", "Tramer (pour les photos)", it.photo) +
        htmlBascule("pInv", "Inverser noir et clair", it.inverse) +
        htmlCurseur("pLum", "Luminosité", it.lum, -110, 110)
      );
    case "icone":
      return `<button id="pIcone">${picto("icone")}Changer d'icône</button>
        ${htmlBascule("pInv", "Clair sur fond noir", it.inverse)}`;
    case "cadre":
      return (
        htmlCurseur("pEp", "Épaisseur", it.ep, 1, 14) +
        htmlCurseur("pRond", "Arrondi", it.rond, 0, 46)
      );
    case "trait":
      return htmlTrait(it);
  }
}

function htmlTexte(it) {
  const polices = POLICES.map(
    ({ famille, graisse, nom }, rang) =>
      `<button data-police="${rang}" aria-pressed="${rang === it.police}" style="font-family: '${famille}'; font-weight: ${graisse}">${nom}</button>`,
  );
  const alignements = ALIGNEMENTS.map(
    ([align, icone, nom]) =>
      `<button data-align="${align}" aria-label="${nom}" aria-pressed="${it.align === align}">${picto(icone)}</button>`,
  );
  return `<textarea id="pTexte" aria-label="Texte"></textarea>
    <div class="champ polices">${polices.join("")}</div>
    <div class="champ segments">${alignements.join("")}</div>
    ${htmlCurseur("pTaille", "Taille", it.taille, 0, 110, texteTaille(it))}
    ${htmlBascule("pInv", "Clair sur fond noir", it.inverse)}`;
}

function htmlNumerotation() {
  const { serie } = doc;
  if (!serie) return `<div class="sec">${htmlBascule("pNum", "Numéroter", false)}</div>`;

  const champ = (cle, nom) => {
    const [min, max] = BORNES_SERIE[cle];
    return `<label>${nom}<input type="number" inputmode="numeric" data-serie="${cle}" min="${min}" max="${max}" value="${serie[cle]}"></label>`;
  };
  const numeros = valeurs(doc);
  const total = `${numeros.length} étiquette${numeros.length > 1 ? "s" : ""}`;
  const limite = numeros.length === SERIE_MAX ? " (le maximum)" : "";
  const aide = estSerie(doc)
    ? `${total}, de ${numeros[0]} à ${numeros.at(-1)}${limite}. Le signe # est remplacé par le numéro.`
    : "Écris # dans un texte à l'endroit du numéro.";
  return `<div class="sec">
      ${htmlBascule("pNum", "Numéroter", true)}
      <div class="quatre">${champ("de", "De")}${champ("a", "À")}${champ("pas", "Pas")}${champ("chiffres", "Chiffres")}</div>
      <p class="note">${aide}</p>
    </div>`;
}

function htmlTrait(it) {
  const actuel = it.style || "plein";
  const styles = Object.entries(TRAITS).map(
    ([style, nom]) =>
      `<button data-trait="${style}" aria-pressed="${style === actuel}">${nom}</button>`,
  );
  const curseurs = estOndule(it)
    ? htmlCurseur("pEp", "Épaisseur", it.ep, 1, 14) + htmlCurseur("pHaut", "Hauteur", it.h, 8, 60)
    : htmlCurseur("pHaut", "Épaisseur", it.h, 1, 24);
  return `<div class="gestes traits">${styles.join("")}</div>${curseurs}`;
}

function brancherContenu(it, zone) {
  if ($("#pTexte")) {
    $("#pTexte").value = it.texte;
    noteQR(it);
  }
  brancherChamp("#pTexte", "oninput", (champ) => {
    it.texte = champ.value;
    noteQR(it);
  });
  brancherPolicesEtAlignement(it, zone);
  brancherChamp("#pTaille", "oninput", (champ) => {
    it.taille = +champ.value < 8 ? 0 : +champ.value; // tout à gauche : taille automatique
    champ.previousElementSibling.querySelector("b").textContent = texteTaille(it);
  });
  brancherNumerotation(it, zone);

  brancherChamp("#pInv", "onchange", (champ) => (it.inverse = champ.checked));
  brancherChamp("#pPhoto", "onchange", (champ) => (it.photo = champ.checked));
  brancherChamp("#pLum", "oninput", (champ) => (it.lum = +champ.value));
  brancherChamp("#pEp", "oninput", (champ) => (it.ep = +champ.value));
  brancherChamp("#pRond", "oninput", (champ) => (it.rond = +champ.value));
  brancherChamp("#pHaut", "oninput", (champ) => changerHauteur(it, +champ.value));

  for (const bouton of zone.querySelectorAll("[data-trait]")) brancherStyleTrait(it, bouton);
  if ($("#pIcone")) {
    $("#pIcone").onclick = () =>
      choisirIcone((icone) => {
        Object.assign(it, icone);
        change();
      });
  }
}

function brancherPolicesEtAlignement(it, zone) {
  const choixUnique = (attribut, appliquer) => {
    const boutons = zone.querySelectorAll(`[data-${attribut}]`);
    for (const bouton of boutons) {
      bouton.onclick = () => {
        appliquer(bouton.dataset[attribut]);
        for (const autre of boutons) autre.setAttribute("aria-pressed", autre === bouton);
        change(false);
      };
    }
  };
  choixUnique("police", (rang) => (it.police = +rang));
  choixUnique("align", (align) => (it.align = align));

  const choisie = zone.querySelector("[data-police][aria-pressed=true]");
  if (choisie) {
    const liste = choisie.parentElement;
    liste.scrollLeft = choisie.offsetLeft - liste.offsetLeft - 60;
  }
}

function brancherNumerotation(it, zone) {
  if (!$("#pNum")) return;
  $("#pNum").onchange = (evenement) => {
    if (evenement.target.checked) {
      doc.serie = { de: 1, a: 10, pas: 1, chiffres: 2 };
      if (!estSerie(doc)) it.texte += it.type === "texte" && it.texte ? " #" : "#";
    } else {
      doc.serie = null;
      for (const i of doc.items) if (i.texte) i.texte = i.texte.replace(/ ?#/g, "");
    }
    change();
  };
  for (const champ of zone.querySelectorAll("[data-serie]")) {
    champ.onchange = () => {
      const { serie } = doc;
      const cle = champ.dataset.serie;
      serie[cle] = borne(Math.round(+champ.value) || 0, ...BORNES_SERIE[cle]);
      // Le champ qu'on vient de remplir a raison : c'est l'autre borne qui suit.
      if (serie.a < serie.de) serie[cle === "a" ? "de" : "a"] = serie[cle];
      change();
    };
  }
}

function changerHauteur(it, hauteur) {
  const milieu = it.y + it.h / 2;
  it.h = hauteur;
  delete it.bw;
  delete it.bh;
  it.y = Math.round(milieu - hauteur / 2);
}

function brancherStyleTrait(it, bouton) {
  const { trait: style } = bouton.dataset;
  bouton.prepend(echantillonTrait(style));
  bouton.onclick = () => {
    const etaitOndule = estOndule(it);
    it.style = style;
    let hauteur = it.h;
    if (estOndule(it) && !etaitOndule) {
      it.ep = borne(it.h, 1, 14);
      hauteur = Math.max(16, it.ep * 4);
    } else if (!estOndule(it) && etaitOndule) {
      hauteur = it.ep;
    }
    if (style === "double") hauteur = Math.max(6, hauteur);
    changerHauteur(it, hauteur);
    retenir(it);
    change();
  };
}

function echantillonTrait(style) {
  let h = 6;
  if (style === "double") h = 12;
  if (estOndule({ style })) h = 24;
  const canvas = toile(104, 28);
  const ctx = canvas.getContext("2d");
  ctx.translate(0, 14 - h / 2);
  dessinerTrait({ style, w: 104, h, ep: 5 }, ctx);
  return canvas;
}

function noteQR(it) {
  const note = $("#pQR");
  if (!note) return;
  try {
    const { cote } = calculerQR(it);
    if (cote < 1) {
      note.textContent =
        "Trop de contenu pour cette taille : agrandis le QR code ou raccourcis le texte.";
    } else if (cote < 3) {
      note.textContent =
        "Motif très fin : teste-le avec ton téléphone avant d'en imprimer plusieurs.";
    } else {
      note.textContent = "Assez gros pour être lu facilement.";
    }
  } catch {
    note.textContent = "Trop de contenu pour un QR code.";
  }
}
