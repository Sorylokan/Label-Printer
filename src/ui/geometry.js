"use strict";
// Placement des éléments. x, y, w, h décrivent la boîte avant rotation ;
// elle tourne ensuite autour de son centre.

// Ramène un angle entre -179 et 180 degrés.
function normaliserAngle(degres) {
  const angle = ((((Math.round(degres) + 180) % 360) + 360) % 360) - 180;
  return angle === -180 ? 180 : angle;
}

function cosSin(it) {
  const radians = ((it.rot || 0) * Math.PI) / 180;
  return [Math.cos(radians), Math.sin(radians)];
}

// Penchés, ces codes ne se lisent plus.
const resteDroit = (it) => it.type === "qr" || it.type === "barres";

const estSurLeCote = (it) => Math.abs(cosSin(it)[1]) > 0.71; // au-delà de 45°

// Moitié de la place occupée une fois l'élément tourné.
function demiEncombrement(it) {
  const [cos, sin] = cosSin(it).map(Math.abs);
  return [(it.w * cos + it.h * sin) / 2, (it.w * sin + it.h * cos) / 2];
}

function placer(it, centreX, centreY) {
  it.x = Math.round(centreX - it.w / 2);
  it.y = Math.round(centreY - it.h / 2);
}

// Un élément peut dépasser, mais il en reste toujours 8 points à attraper.
function retenir(it) {
  const [demiX, demiY] = demiEncombrement(it);
  const visibleX = Math.min(8, 2 * demiX);
  const visibleY = Math.min(8, 2 * demiY);
  placer(
    it,
    borne(it.x + it.w / 2, visibleX - demiX, longueurPoints() - visibleX + demiX),
    borne(it.y + it.h / 2, visibleY - demiY, HAUTEUR_TETE - visibleY + demiY),
  );
}

// Plus grande longueur d'un trait de cette épaisseur qui tient sur l'étiquette à cet angle.
function longueurMaxTrait(it, epaisseur) {
  const [cos, sin] = cosSin(it).map(Math.abs);
  return Math.min(
    cos > 0.01 ? (longueurPoints() - epaisseur * sin) / cos : Infinity,
    sin > 0.01 ? (HAUTEUR_TETE - epaisseur * cos) / sin : Infinity,
  );
}

// Un élément trop grand pour son nouvel angle rétrécit. bw et bh gardent la taille d'avant
// la rotation, pour la retrouver en revenant à l'angle de départ.
function tourner(it, degres) {
  const centreX = it.x + it.w / 2;
  const centreY = it.y + it.h / 2;
  const w = (it.bw ??= it.w);
  const h = (it.bh ??= it.h);
  const longueur = longueurPoints();
  it.rot = normaliserAngle(degres);

  if (it.type === "trait") {
    it.w = Math.max(4, Math.floor(Math.min(w, longueurMaxTrait(it, h))));
    it.h = h;
  } else {
    const [cos, sin] = cosSin(it).map(Math.abs);
    const reduction = Math.min(
      1,
      longueur / (w * cos + h * sin),
      HAUTEUR_TETE / (w * sin + h * cos),
    );
    it.w = Math.max(4, Math.floor(w * reduction));
    it.h = Math.max(4, Math.floor(h * reduction));
  }

  const [demiX, demiY] = demiEncombrement(it);
  placer(
    it,
    demiX * 2 >= longueur ? longueur / 2 : borne(centreX, demiX, longueur - demiX),
    demiY * 2 >= HAUTEUR_TETE ? HAUTEUR_TETE / 2 : borne(centreY, demiY, HAUTEUR_TETE - demiY),
  );
}

function remplir(it) {
  const longueur = longueurPoints();
  delete it.bw;
  delete it.bh;
  if (it.type === "qr") {
    it.w = it.h = Math.min(HAUTEUR_TETE, longueur);
  } else if (it.type === "trait") {
    it.w = Math.floor(longueurMaxTrait(it, it.h));
  } else if (!it.rot || it.rot === 180) {
    it.w = longueur;
    it.h = HAUTEUR_TETE;
  } else if (Math.abs(it.rot) === 90) {
    it.w = HAUTEUR_TETE;
    it.h = longueur;
  } else {
    const [demiX, demiY] = demiEncombrement(it);
    const zoom = Math.min(longueur / 2 / demiX, HAUTEUR_TETE / 2 / demiY);
    it.w = Math.floor(it.w * zoom);
    it.h = Math.floor(it.h * zoom);
  }
  placer(it, longueur / 2, HAUTEUR_TETE / 2);
}
