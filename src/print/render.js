"use strict";
// Dessine une étiquette point par point. L'écran et l'imprimante passent tous les deux
// par rendre() : ce qu'on voit est exactement ce qui sort.

function toile(largeur, hauteur) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, largeur);
  canvas.height = Math.max(1, hauteur);
  return canvas;
}

// L'imprimante ne connaît que le noir : les bords lissés du navigateur sont tranchés.
function binaire(canvas) {
  const ctx = canvas.getContext("2d");
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = pixels;
  for (let i = 0; i < data.length; i += 4) {
    data[i] = data[i + 1] = data[i + 2] = 0;
    data[i + 3] = data[i + 3] >= 128 ? 255 : 0;
  }
  ctx.putImageData(pixels, 0, 0);
}

// ---------- Images ----------

const images = new Map();

// Rend tout de suite une entrée, et redessine la page quand l'image est arrivée.
function image(src) {
  if (!images.has(src)) {
    const entree = { ok: false, img: new Image() };
    images.set(src, entree);
    entree.pret = new Promise((resolve) => {
      entree.img.onload = () => {
        entree.ok = true;
        resolve();
        dessiner();
        cartes();
      };
      entree.img.onerror = resolve;
    });
    entree.img.src = src;
  }
  return images.get(src);
}

const imagesChargees = (d) =>
  Promise.all(d.items.filter((i) => i.src).map((i) => image(i.src).pret));

function dessinerImage(it, canvas, ctx) {
  const { ok, img } = image(it.src);
  if (!ok) return;
  const echelleImage = Math.min(it.w / img.width, it.h / img.height);
  const largeur = img.width * echelleImage;
  const hauteur = img.height * echelleImage;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, (it.w - largeur) / 2, (it.h - hauteur) / 2, largeur, hauteur);
  tramer(it, canvas, ctx);
}

// Passe l'image en noir et clair une fois tournée et placée : tramer avant la rotation
// brouillerait les points.
function tramer(it, canvas, ctx) {
  const { width, height } = canvas;
  const pixels = ctx.getImageData(0, 0, width, height);
  const { data } = pixels;
  const VIDE = 1e4;

  const gris = new Float32Array(width * height);
  for (let i = 0; i < gris.length; i++) {
    const p = i * 4;
    const opacite = data[p + 3] / 255;
    const clarte = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
    gris[i] = opacite
      ? ((it.inverse ? 255 - clarte : clarte) + it.lum) * opacite + 255 * (1 - opacite)
      : VIDE;
  }

  // Diffusion d'Atkinson : un huitième de l'erreur à chacun de ces voisins.
  const voisins = [
    [1, 0],
    [2, 0],
    [-1, 1],
    [0, 1],
    [1, 1],
    [0, 2],
  ];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const noir = gris[i] < 128;
      data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = 0;
      data[i * 4 + 3] = noir ? 255 : 0;
      if (!it.photo || gris[i] >= VIDE / 2) continue;

      const erreur = (gris[i] - (noir ? 0 : 255)) / 8;
      for (const [dx, dy] of voisins) {
        if (x + dx >= 0 && x + dx < width && y + dy < height) {
          gris[(y + dy) * width + x + dx] += erreur;
        }
      }
    }
  }
  ctx.putImageData(pixels, 0, 0);
}

// ---------- Texte ----------

// Le gabarit sert à calculer la taille : avec des 8 partout, le texte garde
// la même taille du premier au dernier numéro de la série.
function numeroter(it, d, numero) {
  if (numero == null || !it.texte?.includes("#")) return it;
  const plusLong = Math.max(...valeurs(d).map((v) => v.length));
  return {
    ...it,
    texte: it.texte.replaceAll("#", numero),
    gabarit: it.texte.replaceAll("#", "8".repeat(plusLong)),
  };
}

// Règle la police du contexte et mesure l'encre, pas la hauteur théorique des lignes.
function mesurer(ctx, lignes, police, taille) {
  ctx.font = `${police.graisse} ${taille}px "${police.famille}", sans-serif`;
  const mesures = lignes.map((ligne) => ctx.measureText(ligne || " "));
  const haut = mesures[0].actualBoundingBoxAscent;
  const bas = mesures.at(-1).actualBoundingBoxDescent;
  const largeurs = mesures.map((m) =>
    Math.max(m.width, m.actualBoundingBoxRight + m.actualBoundingBoxLeft),
  );
  return {
    haut,
    largeur: Math.max(...largeurs),
    hauteur: haut + taille * (lignes.length - 1) + bas,
  };
}

function tailleQuiRemplit(ctx, lignes, police, largeur, hauteur) {
  let min = 4;
  let max = 300;
  while (max - min > 0.5) {
    const milieu = (min + max) / 2;
    const mesure = mesurer(ctx, lignes, police, milieu);
    if (mesure.largeur <= largeur && mesure.hauteur <= hauteur) min = milieu;
    else max = milieu;
  }
  return Math.floor(min);
}

// Décalage à ajouter pour caler le texte sur son encre, entre les bords gauche et droit.
function recaler(mesure, align, x, gauche, droite) {
  const avant = mesure.actualBoundingBoxLeft;
  const apres = mesure.actualBoundingBoxRight;
  const depasseGauche = gauche - x + avant;
  const depasseDroite = droite - x - apres;
  if (align === "center") return (avant - apres) / 2;
  if (align === "left") return Math.max(Math.min(0, depasseDroite), depasseGauche);
  return Math.min(Math.max(0, depasseGauche), depasseDroite);
}

function dessinerTexte(it, ctx) {
  const police = POLICES[it.police] || POLICES[0];
  const lignes = it.texte.split("\n");
  const marge = it.inverse ? 4 : 0;
  const largeur = it.w - 2 * marge;
  const hauteur = it.h - 2 * marge;
  const taille =
    it.taille ||
    tailleQuiRemplit(ctx, (it.gabarit ?? it.texte).split("\n"), police, largeur, hauteur);
  const mesure = mesurer(ctx, lignes, police, taille);

  ctx.textAlign = it.align;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#000";
  if (it.inverse) {
    ctx.fillRect(0, 0, it.w, it.h);
    ctx.globalCompositeOperation = "destination-out";
  }

  const x = { left: marge, center: it.w / 2, right: it.w - marge }[it.align];
  lignes.forEach((ligne, i) => {
    const dx = police.surEncre
      ? recaler(ctx.measureText(ligne), it.align, x, marge, it.w - marge)
      : 0;
    const y = (it.h - mesure.hauteur) / 2 + mesure.haut + i * taille;
    ctx.fillText(ligne, x + dx, Math.round(y));
  });
  ctx.globalCompositeOperation = "source-over";
}

// ---------- QR code ----------

qrcode.stringToBytes = (texte) => [...new TextEncoder().encode(texte)];

// Lève une erreur si le texte est trop long pour un QR code.
function calculerQR(it) {
  const qr = qrcode(0, "M");
  qr.addData(it.texte || " ");
  qr.make();
  const modules = qr.getModuleCount();
  return { qr, modules, cote: Math.floor(Math.min(it.w, it.h) / modules) };
}

function dessinerQR(it, ctx) {
  let calcul;
  try {
    calcul = calculerQR(it);
  } catch {
    return; // le panneau affiche déjà l'explication
  }
  const { qr, modules, cote } = calcul;
  if (cote < 1) return;
  const gauche = Math.floor((it.w - modules * cote) / 2);
  const haut = Math.floor((it.h - modules * cote) / 2);
  ctx.fillStyle = "#000";
  for (let ligne = 0; ligne < modules; ligne++) {
    for (let colonne = 0; colonne < modules; colonne++) {
      if (qr.isDark(ligne, colonne)) {
        ctx.fillRect(gauche + colonne * cote, haut + ligne * cote, cote, cote);
      }
    }
  }
}

// ---------- Traits et cadres ----------

const TRAITS = ["plein", "tirets", "points", "mixte", "double", "vague", "zigzag", "creneaux"];

// Pour ces styles, h est la hauteur du motif et ep son épaisseur.
// Pour les autres, h est directement l'épaisseur.
const estOndule = (it) => ["vague", "zigzag", "creneaux"].includes(it.style);

// Chaque motif est étiré pour tomber juste : les deux bouts du trait sont pareils.
function dessinerTrait(it, ctx) {
  const { w, h, style } = it;
  ctx.fillStyle = ctx.strokeStyle = "#000";
  if (estOndule(it)) {
    tracerOndulation(it, ctx);
  } else if (style === "double") {
    const epaisseur = Math.max(1, Math.round(h / 3));
    ctx.fillRect(0, 0, w, epaisseur);
    ctx.fillRect(0, h - epaisseur, w, epaisseur);
  } else if (style === "points" && w >= h) {
    tracerPoints(it, ctx);
  } else if (!["tirets", "mixte"].includes(style) || !tracerTirets(it, ctx)) {
    ctx.fillRect(0, 0, w, h);
  }
}

function tracerOndulation({ w, h, ep, style }, ctx) {
  const epaisseur = Math.min(ep || 3, h);
  const longueur = w - epaisseur;
  const periodeVoulue = Math.max(h * 1.4, epaisseur * 3 + 3);
  const periodes = Math.max(1, Math.round(longueur / periodeVoulue));
  const gauche = epaisseur / 2;
  const haut = epaisseur / 2;
  const bas = h - epaisseur / 2;

  ctx.lineWidth = epaisseur;
  ctx.lineJoin = ctx.lineCap = "round";
  ctx.beginPath();
  if (style === "vague") {
    for (let x = 0; x <= longueur; x++) {
      const phase = (2 * Math.PI * periodes * x) / longueur;
      ctx.lineTo(gauche + x, h / 2 + ((bas - haut) / 2) * Math.cos(phase));
    }
  } else if (style === "zigzag") {
    for (let i = 0; i <= 2 * periodes; i++) {
      ctx.lineTo(gauche + (i * longueur) / (2 * periodes), i % 2 ? haut : bas);
    }
  } else {
    ctx.lineJoin = "miter";
    ctx.lineCap = "square";
    const palier = longueur / (2 * periodes + 1);
    for (let i = 0; i <= 2 * periodes; i++) {
      const y = i % 2 ? haut : bas;
      ctx.lineTo(gauche + Math.round(i * palier), y);
      ctx.lineTo(gauche + Math.round((i + 1) * palier), y);
    }
  }
  ctx.stroke();
}

// Un disque de 3 points ou moins ne ressemble plus à rien : on trace un carré.
function poserPoint(ctx, x, diametre) {
  if (diametre <= 3) {
    ctx.fillRect(Math.round(x), 0, diametre, diametre);
    return;
  }
  const rayon = diametre / 2;
  ctx.beginPath();
  ctx.arc(x + rayon, rayon, rayon, 0, 2 * Math.PI);
  ctx.fill();
}

function tracerPoints({ w, h }, ctx) {
  const intervalles = Math.floor((w - h) / (h + Math.max(3, h * 0.8)));
  if (intervalles < 1) {
    poserPoint(ctx, (w - h) / 2, h);
    return;
  }
  for (let i = 0; i <= intervalles; i++) poserPoint(ctx, (i * (w - h)) / intervalles, h);
}

// Commence et finit par un tiret ; en mixte, un point occupe chaque intervalle.
// Rend false si le trait est trop court pour le motif.
function tracerTirets({ w, h, style }, ctx) {
  const mixte = style === "mixte";
  const vide = Math.max(3, Math.round(1.5 * h));
  const intervalle = mixte ? 2 * vide + h : vide;
  const tiretVoulu = mixte ? Math.max(8, 4 * h) : Math.max(6, 3 * h);
  const nombre = Math.max(1, Math.round((w - tiretVoulu) / (tiretVoulu + intervalle)));
  const tiret = (w - nombre * intervalle) / (nombre + 1);
  if (tiret < 2) return false;

  for (let i = 0; i <= nombre; i++) {
    const x = i * (tiret + intervalle);
    const debut = Math.round(x);
    ctx.fillRect(debut, 0, Math.round(x + tiret) - debut, h);
    if (mixte && i < nombre) poserPoint(ctx, x + tiret + vide, h);
  }
  return true;
}

function dessinerCadre({ w, h, ep, rond }, ctx) {
  ctx.lineWidth = ep;
  ctx.beginPath();
  ctx.roundRect(ep / 2, ep / 2, Math.max(1, w - ep), Math.max(1, h - ep), rond);
  ctx.stroke();
}

// ---------- Icônes ----------

const GRILLE_ICONE = 24; // côté des pictogrammes Material Design

function dessinerIcone(it, ctx) {
  const perso = it.src && image(it.src);
  const trace = ICONES[it.icone];
  if (perso ? !perso.ok : !trace) return;

  ctx.fillStyle = "#000";
  if (it.inverse) {
    ctx.beginPath();
    ctx.roundRect(0, 0, it.w, it.h, 8);
    ctx.fill();
    ctx.globalCompositeOperation = "destination-out";
  }

  const marge = it.inverse ? 6 : 0;
  const zoom = (Math.min(it.w, it.h) - 2 * marge) / GRILLE_ICONE;
  const milieu = GRILLE_ICONE / 2;
  ctx.save();
  ctx.translate(it.w / 2 - milieu * zoom, it.h / 2 - milieu * zoom);
  ctx.scale(zoom, zoom);
  if (perso) {
    const reduction = GRILLE_ICONE / Math.max(perso.img.width, perso.img.height);
    const largeur = perso.img.width * reduction;
    const hauteur = perso.img.height * reduction;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(perso.img, milieu - largeur / 2, milieu - hauteur / 2, largeur, hauteur);
  } else {
    ctx.fill(new Path2D(trace));
  }
  ctx.restore();
  ctx.globalCompositeOperation = "source-over";
}

// Une partie translucide devient un semis de points, comme un gris de journal.
function semerTeintes(it, canvas, ctx) {
  const { width, height } = canvas;
  const pixels = ctx.getImageData(0, 0, width, height);
  const { data } = pixels;
  const teintes = reperer(data, width);
  const fin = estFin(teintes, data, width, it.inverse);
  teintes.forEach((teinte, i) => {
    if (!teinte) return;
    const noir = pointDeTeinte(i % width, Math.floor(i / width), teinte / 255, fin);
    data[i * 4 + 3] = noir ? 255 : 0;
  });
  ctx.putImageData(pixels, 0, 0);
}

// Rend la teinte de chaque point translucide, et 0 pour les autres.
function reperer(data, width) {
  const opacites = new Uint8Array(data.length / 4);
  for (let i = 0; i < opacites.length; i++) opacites[i] = data[i * 4 + 3];

  // Il faut des voisins de même teinte : sinon c'est un bord lissé, pas une zone translucide.
  const pareils = (i, j) => Math.abs(opacites[i] - opacites[j]) <= 8;
  const interieur = opacites.map((opacite, i) => {
    if (opacite < 13 || opacite > 242) return 0;
    const surLaLigne = pareils(i, i - 1) || pareils(i, i + 1);
    const surLaColonne = pareils(i, i - width) || pareils(i, i + width);
    return surLaLigne && surLaColonne ? opacite : 0;
  });

  // Le bord lissé d'une zone en fait partie : sans lui, un trait fin perdrait un tiers de sa largeur.
  return interieur.map((teinte, i) => {
    if (teinte || !opacites[i]) return teinte;
    const voisine = Math.max(
      interieur[i - 1] || 0,
      interieur[i + 1] || 0,
      interieur[i - width] || 0,
      interieur[i + width] || 0,
    );
    return opacites[i] >= voisine / 2 && opacites[i] <= voisine ? voisine : 0;
  });
}

// Dans un trait de moins de 8 points de large, un semis clair ne laisserait presque rien.
// Seul compte le bord qui touche le fond : une zone cernée par le dessin se lit déjà.
function estFin(teintes, data, width, inverse) {
  const estFond = (i) => !teintes[i] && data[i * 4 + 3] >= 128 === Boolean(inverse);
  let aire = 0;
  let bord = 0;
  teintes.forEach((teinte, i) => {
    if (!teinte) return;
    aire++;
    if (estFond(i - 1) || estFond(i + 1) || estFond(i - width) || estFond(i + width)) bord++;
  });
  return aire < 4 * bord;
}

// Trames choisies sur des étiquettes imprimées : serrés, des points seuls sortent bien.
function pointDeTeinte(x, y, teinte, fin) {
  if (fin) return (Math.floor(x / 2) + Math.floor(y / 2)) % 2 === 0;
  if (teinte < 0.35) return tiretClair(x, y);
  if (teinte <= 0.65) return (x + y) % 2 === 0;
  return !tiretClair(x, y);
}

// Écartés, des points seuls chauffent trop peu et pâlissent : on en met deux à la suite,
// dans le sens où le papier avance.
const tiretClair = (x, y) => y % 2 === 0 && Math.floor(x / 2) % 2 === (y / 2) % 2;

// ---------- Étiquette entière ----------

function rendre(d, numero = valeurs(d)[0]) {
  const canvas = toile(Math.round(d.lon * POINTS_PAR_MM), HAUTEUR_TETE);
  const ctx = canvas.getContext("2d");
  for (const element of d.items) {
    const it = numeroter(element, d, numero);
    // Un calque par élément : « clair sur fond noir » ne doit pas trouer les autres.
    const calque = toile(canvas.width, HAUTEUR_TETE);
    const ctxCalque = calque.getContext("2d", { willReadFrequently: true });
    ctxCalque.translate(it.x + it.w / 2, it.y + it.h / 2);
    if (it.rot) ctxCalque.rotate((it.rot * Math.PI) / 180);
    ctxCalque.scale(it.mh ? -1 : 1, it.mv ? -1 : 1);
    ctxCalque.translate(-it.w / 2, -it.h / 2);

    if (it.type === "texte") dessinerTexte(it, ctxCalque);
    else if (it.type === "qr") dessinerQR(it, ctxCalque);
    else if (it.type === "barres") dessinerBarres(it, ctxCalque);
    else if (it.type === "icone") dessinerIcone(it, ctxCalque);
    else if (it.type === "image") dessinerImage(it, calque, ctxCalque);
    else if (it.type === "trait") dessinerTrait(it, ctxCalque);
    else if (it.type === "cadre") dessinerCadre(it, ctxCalque);

    // Les icônes importées avant l'onglet « Custom » ne sont pas en SVG : rien ne change pour elles.
    const deuxTons = it.type === "icone" && /^data:image\/svg.*opacity/.test(it.src);
    if (deuxTons) semerTeintes(it, calque, ctxCalque);
    binaire(calque);
    ctx.drawImage(calque, 0, 0);
  }
  return canvas;
}

// ---------- Croix de réglage ----------

// Les graduations vont jusqu'aux bords où que soit le centre : si on pousse du mauvais
// côté, on voit la règle continuer au lieu d'un blanc inexpliqué.
function croixGraduee(largeur, hauteur, cx, cy) {
  const canvas = toile(largeur, hauteur);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#000";
  ctx.fillRect(0, cy - 1, largeur, 2);
  ctx.fillRect(cx - 1, 0, 2, hauteur);

  ctx.font = "700 14px Barlow,sans-serif";
  for (let n = 1; n * POINTS_PAR_MM < largeur + hauteur; n++) {
    for (const sens of [-1, 1]) {
      const x = cx + sens * n * POINTS_PAR_MM;
      const y = cy + sens * n * POINTS_PAR_MM;
      const demiTrait = n % 5 ? 4 : 8;
      ctx.fillRect(x - 1, cy - demiTrait, 2, 2 * demiTrait);
      ctx.fillRect(cx - demiTrait, y - 1, 2 * demiTrait, 2);
      if (n % 5) continue;
      // Le nombre se met du côté de la croix pour rester lisible au bord de l'étiquette.
      ctx.textAlign = sens > 0 ? "right" : "left";
      ctx.fillText(n, x - sens * 3, cy + 20);
      ctx.textAlign = "left";
      ctx.fillText(n, cx + 11, y + 5);
    }
  }

  ctx.textAlign = "right";
  ctx.font = "700 16px Barlow,sans-serif";
  ctx.fillText(t("align.top"), cx - 12, cy - 16);
  binaire(canvas);
  return canvas;
}

const mire = (dx, dy) =>
  croixGraduee(longueurPoints(), HAUTEUR_TETE, longueurPoints() / 2 + dx, HAUTEUR_TETE / 2 + dy);

// ---------- Vers l'imprimante ----------

const OCTETS_PAR_LIGNE = HAUTEUR_TETE / 8;

// L'étiquette sort par la gauche : une ligne envoyée est une colonne du dessin,
// lue de bas en haut, à raison d'un bit par point.
function trame(canvas, dx, dy) {
  const longueur = canvas.width;
  const { data } = canvas.getContext("2d").getImageData(0, 0, longueur, HAUTEUR_TETE);
  const octets = new Uint8Array(longueur * OCTETS_PAR_LIGNE);
  for (let y = 0; y < HAUTEUR_TETE; y++) {
    for (let x = 0; x < longueur; x++) {
      if (data[(y * longueur + x) * 4 + 3] <= 127) continue;
      const ligne = x + dx;
      const bit = HAUTEUR_TETE - 1 - (y + dy);
      if (ligne < 0 || ligne >= longueur || bit < 0 || bit >= HAUTEUR_TETE) continue;
      octets[ligne * OCTETS_PAR_LIGNE + (bit >> 3)] |= 128 >> (bit & 7);
    }
  }
  return octets;
}
