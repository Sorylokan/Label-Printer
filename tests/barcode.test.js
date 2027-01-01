// Vérifie le calcul des codes-barres : node --test
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../src/print/barcode.js"), "utf8");
const { SYMBOLES, encoderBarres } = vm.runInNewContext(`${source};({ SYMBOLES, encoderBarres })`);
const symboles = (texte) => {
  const largeurs = encoderBarres(texte).join("").slice(0, -7); // sans le symbole d'arrêt
  return largeurs.match(/.{6}/g).map((motif) => SYMBOLES.indexOf(motif));
};

test("la table a 107 symboles différents de 11 modules, et 13 pour l'arrêt", () => {
  const somme = (motif) => [...motif].reduce((total, largeur) => total + +largeur, 0);
  assert.equal(new Set(SYMBOLES).size, 107);
  for (const motif of SYMBOLES.slice(0, 106)) assert.equal(somme(motif), 11);
  assert.equal(somme(SYMBOLES[106]), 13);
});

test("texte, nombre pair et nombre impair", () => {
  assert.deepEqual(symboles("PJJ123C"), [104, 48, 42, 42, 17, 18, 19, 35, 55]);
  assert.deepEqual(symboles("1234").slice(0, 3), [105, 12, 34]);
  assert.deepEqual(symboles("123").slice(0, 4), [105, 12, 100, 19]);
});

test("un texte vide ou accentué est refusé", () => {
  for (const texte of ["", "café", "a\nb"]) assert.throws(() => encoderBarres(texte));
});
