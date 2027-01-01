"use strict";
// Onglets, liste des éléments et réglages de l'élément choisi.

const TYPES = ["texte", "qr", "barres", "image", "icone", "cadre", "trait"];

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
  if (it.type === "texte") return it.texte.replace(/\s+/g, " ").trim() || t("layers.emptyText");
  if (it.type === "qr") return t("layers.qr", { text: it.texte });
  if (it.type === "barres") return t("layers.barcode", { text: it.texte });
  if (it.type === "icone") {
    if (it.src) return it.nom || t("layers.myIcon");
    return ICONES[it.icone] ? t(`icon.${it.icone}`).split(",")[0] : t("type.icone");
  }
  if (it.type === "trait" && it.style && it.style !== "plein") {
    return t("layers.line", { style: t(`line.${it.style}`).toLowerCase() });
  }
  return t(`type.${it.type}`);
}

function apercuDe(it) {
  if (it.type !== "icone") return picto(it.type);
  if (it.src) return `<img alt="">`;
  if (!ICONES[it.icone]) return picto("icone");
  return `<svg class="ic plein" viewBox="0 0 24 24"><path d="${ICONES[it.icone]}"/></svg>`;
}

function couches() {
  const liste = $("#couches");
  if (!doc.items.length) {
    liste.innerHTML = `<p class="note">${t("layers.empty")}</p>`;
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
    ${outil("haut", t("layers.front"), "haut", rang === doc.items.length - 1 ? "disabled" : "")}
    ${outil("bas", t("layers.back"), "bas", rang ? "" : "disabled")}
    ${outil("verrou", t("layers.lock"), it.verrou ? "verrou" : "libre", `aria-pressed="${!!it.verrou}"`)}
    ${outil("modif", t("action.edit"), "crayon")}`;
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
    zone.innerHTML = `<h2>${t("action.edit")}</h2>
      <div class="vide">${picto("doigt")}<p>${t("edit.nothing")}</p></div>`;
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
  const type = t(`type.${it.type}`);
  const bouton = (nom, texte) =>
    `<button data-vue="${nom}" aria-pressed="${vue === nom}">${texte}</button>`;
  return `<h2>${type}</h2>
    <div class="tete">
      <div class="segments">${bouton("contenu", type)}${bouton("position", t("edit.position"))}</div>
      <button class="rond" id="pCop" aria-label="${t("action.duplicate")}" title="${t("action.duplicate")}">${picto("copie")}</button>
      <button class="rond" id="pOt" aria-label="${t("action.remove")}" title="${t("action.remove")}">${picto("oter")}</button>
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
  if (resteDroit(it)) {
    return `
      <p class="note intro">${t("edit.codeUpright")}</p>
      <div class="gestes par2">
        <button id="pMil">${picto("milieu")}${t("edit.center")}</button>
        <button id="pPlein">${picto("plein")}${t("edit.fill")}</button>
      </div>`;
  }
  const angle = it.rot || 0;
  const [horizontal, vertical] = axesMiroir(it);
  return `
    <div class="ligne">
      <label for="pAngle">${t("edit.angleDegrees")}</label>
      <span class="pas">
        <button data-tour="-1" aria-label="${t("edit.lessDegree")}">−</button>
        <input id="pAngle" type="number" min="-180" max="180" value="${angle}">
        <button data-tour="1" aria-label="${t("edit.moreDegree")}">+</button>
      </span>
    </div>
    <input type="range" id="pCurseur" min="-180" max="180" value="${angle}" aria-label="${t("edit.angle")}">
    <div class="gestes">
      <button data-tour="-90">${picto("tourner-g")}−90°</button>
      <button data-tour="90">${picto("tourner")}+90°</button>
      <button id="pMh" aria-pressed="${!!it[horizontal]}">${picto("miroirh")}${t("edit.mirrorH")}</button>
      <button id="pMv" aria-pressed="${!!it[vertical]}">${picto("miroirv")}${t("edit.mirrorV")}</button>
    </div>
    <div class="gestes par3">
      <button data-droit>${picto("trait")}${t("edit.straighten")}</button>
      <button id="pMil">${picto("milieu")}${t("edit.center")}</button>
      <button id="pPlein">${picto("plein")}${t("edit.fill")}</button>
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
  if (resteDroit(it)) return;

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
  ["left", "gauche", "edit.alignLeft"],
  ["center", "centre", "edit.alignCenter"],
  ["right", "droite", "edit.alignRight"],
];

const texteTaille = (it) => it.taille || t("edit.sizeAuto");

function htmlContenu(it) {
  switch (it.type) {
    case "texte":
      return htmlTexte(it) + htmlNumerotation();
    case "qr":
    case "barres":
      return `<textarea id="pTexte" aria-label="${t(it.type === "qr" ? "qr.content" : "barcode.content")}"></textarea>
        <p class="note" id="pCode"></p>${htmlNumerotation()}`;
    case "image":
      return (
        htmlBascule("pPhoto", t("edit.dither"), it.photo) +
        htmlBascule("pInv", t("edit.invert"), it.inverse) +
        htmlCurseur("pLum", t("edit.brightness"), it.lum, -110, 110)
      );
    case "icone":
      return `<button id="pIcone">${picto("icone")}${t("edit.changeIcon")}</button>
        ${htmlBascule("pInv", t("edit.lightOnBlack"), it.inverse)}`;
    case "cadre":
      return (
        htmlCurseur("pEp", t("edit.thickness"), it.ep, 1, 14) +
        htmlCurseur("pRond", t("edit.rounding"), it.rond, 0, 46)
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
    ([align, icone, cle]) =>
      `<button data-align="${align}" aria-label="${t(cle)}" aria-pressed="${it.align === align}">${picto(icone)}</button>`,
  );
  return `<textarea id="pTexte" aria-label="${t("type.texte")}"></textarea>
    <div class="champ polices">${polices.join("")}</div>
    <div class="champ segments">${alignements.join("")}</div>
    ${htmlCurseur("pTaille", t("edit.size"), it.taille, 0, 110, texteTaille(it))}
    ${htmlBascule("pInv", t("edit.lightOnBlack"), it.inverse)}`;
}

function htmlNumerotation() {
  const { serie } = doc;
  if (!serie) return `<div class="sec">${htmlBascule("pNum", t("series.toggle"), false)}</div>`;

  const champ = (cle) => {
    const [min, max] = BORNES_SERIE[cle];
    return `<label>${t(`series.${cle}`)}<input type="number" inputmode="numeric" data-serie="${cle}" min="${min}" max="${max}" value="${serie[cle]}"></label>`;
  };
  const numeros = valeurs(doc);
  const bornes = { from: numeros[0], to: numeros.at(-1) };
  let aide = t("series.where");
  if (numeros.length === SERIE_MAX) aide = t("series.helpMax", { n: SERIE_MAX, ...bornes });
  else if (estSerie(doc)) aide = tn("series.help", numeros.length, bornes);
  return `<div class="sec">
      ${htmlBascule("pNum", t("series.toggle"), true)}
      <div class="quatre">${Object.keys(BORNES_SERIE).map(champ).join("")}</div>
      <p class="note">${aide}</p>
    </div>`;
}

function htmlTrait(it) {
  const actuel = it.style || "plein";
  const styles = TRAITS.map(
    (style) =>
      `<button data-trait="${style}" aria-pressed="${style === actuel}">${t(`line.${style}`)}</button>`,
  );
  const curseurs = estOndule(it)
    ? htmlCurseur("pEp", t("edit.thickness"), it.ep, 1, 14) +
      htmlCurseur("pHaut", t("edit.height"), it.h, 8, 60)
    : htmlCurseur("pHaut", t("edit.thickness"), it.h, 1, 24);
  return `<div class="gestes traits">${styles.join("")}</div>${curseurs}`;
}

function brancherContenu(it, zone) {
  if ($("#pTexte")) {
    $("#pTexte").value = it.texte;
    noteCode(it);
  }
  brancherChamp("#pTexte", "oninput", (champ) => {
    it.texte = champ.value;
    noteCode(it);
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

// Dit si le code sera lisible, pour le premier numéro dans le cas d'une série.
function noteCode(element) {
  const note = $("#pCode");
  if (!note) return;
  const it = numeroter(element, doc, valeurs(doc)[0]);
  const estQR = it.type === "qr";
  const coteLisible = estQR ? 3 : 2;
  let etat = "good";
  try {
    const { cote } = estQR ? calculerQR(it) : calculerBarres(it);
    if (cote < 1) etat = "tooBig";
    else if (cote < coteLisible) etat = "fine";
  } catch {
    etat = "impossible";
  }
  note.textContent = t(`${estQR ? "qr" : "barcode"}.${etat}`);
}
