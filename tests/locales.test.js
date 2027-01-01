// Vérifie les fichiers de langue : node --test
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const racine = path.join(__dirname, "..");
const lire = (fichier) => fs.readFileSync(path.join(racine, fichier), "utf8");

const contexte = vm.createContext({ LOCALES: {} });
const langues = fs.readdirSync(path.join(racine, "locales")).map((nom) => path.parse(nom).name);
for (const langue of langues) vm.runInContext(lire(`locales/${langue}.js`), contexte);
const { LOCALES } = contexte;
const reference = LOCALES.en;

// Les formes du pluriel varient d'une langue à l'autre : seule .other est obligatoire.
const comparables = (textes) =>
  Object.keys(textes).filter((cle) => !/\.(zero|one|two|few|many)$/.test(cle));
const variables = (texte) => (texte.match(/\{\w+\}/g) ?? []).sort();

test("chaque langue est proposée et chargée par la page", () => {
  for (const langue of langues) {
    assert.match(lire("src/i18n.js"), new RegExp(`LANGUES = \\{.*\\b${langue}: `));
    assert.match(lire("index.html"), new RegExp(`src="locales/${langue}\\.js"`));
  }
});

test("toutes les langues ont les mêmes textes et les mêmes {variables}", () => {
  for (const langue of langues) {
    assert.deepEqual(comparables(LOCALES[langue]).sort(), comparables(reference).sort());
    for (const cle of comparables(reference)) {
      const texte = LOCALES[langue][cle];
      assert.ok(texte.trim(), `${langue} : ${cle} est vide`);
      assert.deepEqual(variables(texte), variables(reference[cle]), `${langue} : ${cle}`);
    }
  }
});

test("les textes demandés par la page existent", () => {
  const scripts = fs
    .readdirSync(path.join(racine, "src"), { recursive: true })
    .filter((nom) => nom.endsWith(".js") && !nom.startsWith("lib"));
  const sources = [lire("index.html"), ...scripts.map((nom) => lire(`src/${nom}`))].join("\n");
  const groupes = new Set(Object.keys(reference).map((cle) => cle.split(".")[0]));
  for (const [, cle, groupe] of sources.matchAll(/"((\w+)\.\w+)"/g)) {
    if (groupes.has(groupe)) assert.ok(reference[cle] ?? reference[`${cle}.other`], cle);
  }
});

test("chaque icône a un nom", () => {
  const { ICONES, FAMILLES } = vm.runInNewContext(
    `${lire("src/data/icons.js")};({ ICONES, FAMILLES })`,
  );
  for (const nom in ICONES) assert.ok(reference[`icon.${nom}`], nom);
  for (const [cle, noms] of FAMILLES) {
    assert.ok(reference[`family.${cle}`], cle);
    for (const nom of noms) assert.ok(ICONES[nom], nom);
  }
});
