// Vérifie la lecture des réponses d'Iconify : node --test
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../src/ui/icon-online.js"), "utf8");
const { adresseSVG, retenirNoms, DEUX_TONS, JEUX_MAX, ICONES_MAX } = vm.runInNewContext(
  `${source};({ adresseSVG, retenirNoms, DEUX_TONS, JEUX_MAX, ICONES_MAX })`,
  { HAUTEUR_TETE: 96 },
);

test("une icône, son alias et ses dimensions", () => {
  const lot = {
    width: 24,
    height: 24,
    icons: { chat: { body: "<path/>" }, large: { body: "<path/>", width: 48 } },
    aliases: { minou: { parent: "chat" }, reflet: { parent: "chat", hFlip: true } },
  };
  const svg = (nom) => decodeURIComponent(adresseSVG(lot, nom));
  assert.match(svg("chat"), /width="96" height="96" viewBox="0 0 24 24"><path\/>/);
  assert.match(svg("large"), /width="96" height="48" viewBox="0 0 48 24"/);
  assert.equal(svg("minou"), svg("chat"));
  assert.equal(adresseSVG(lot, "reflet"), null);
  assert.equal(adresseSVG(lot, "absente"), null);
});

test("le nombre de demandes à Iconify reste plafonné", () => {
  const noms = Array.from({ length: 900 }, (_, i) => `jeu${i % 60}:icone-${i}`);
  const retenus = retenirNoms(noms);
  assert.equal(retenus.length, ICONES_MAX);
  assert.ok(new Set(retenus.map((nom) => nom.split(":")[0])).size <= JEUX_MAX);
});

test("les icônes à deux tons sont reconnues à leur nom", () => {
  for (const nom of ["ph:cat-duotone", "ic:twotone-key", "x:cat-duo", "coolicons:cat-bulk-round"]) {
    assert.match(nom, DEUX_TONS);
  }
  for (const nom of ["simple-icons:duolingo", "mdi:cat"]) assert.doesNotMatch(nom, DEUX_TONS);
});
