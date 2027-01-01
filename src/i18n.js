"use strict";
// Langues de l'interface. Les textes sont dans locales/<langue>.js.
// Ajouter une langue : son fichier dans locales/, sa ligne <script> dans index.html, et une ligne ici.

const LANGUES = { fr: "Français", en: "English" };
const LANGUE_SECOURS = "en"; // pour un texte manquant ou une langue non proposée
const LOCALES = {}; // rempli par les fichiers de locales/

let langue = langueInitiale();

function langueInitiale() {
  let choisie;
  try {
    choisie = JSON.parse(localStorage.getItem("etq.langue"));
  } catch {}
  const souhaitees = [choisie, ...navigator.languages.map((code) => code.split("-")[0])];
  return souhaitees.find((code) => Object.hasOwn(LANGUES, code)) ?? LANGUE_SECOURS;
}

function t(cle, variables = {}) {
  const texte = LOCALES[langue]?.[cle] ?? LOCALES[LANGUE_SECOURS]?.[cle] ?? cle;
  return texte.replace(/\{(\w+)\}/g, (_, nom) => variables[nom]);
}

// Texte qui change avec le nombre : cle.one, cle.other, et les autres formes de la langue.
function tn(cle, n, variables) {
  const forme = `${cle}.${new Intl.PluralRules(langue).select(n)}`;
  return t(LOCALES[langue]?.[forme] ? forme : `${cle}.other`, { n, ...variables });
}

const nombreLocal = (n) => n.toLocaleString(langue, { maximumFractionDigits: 2 });

// Attributs reconnus dans la page : data-i18n (texte), data-i18n-html (texte avec balises),
// data-i18n-title (bulle et aria-label), data-i18n-aria (aria-label seul), data-i18n-ph (exemple).
function traduirePage() {
  const traduire = (attribut, poser) => {
    for (const element of document.querySelectorAll(`[${attribut}]`)) {
      poser(element, t(element.getAttribute(attribut)));
    }
  };
  document.documentElement.lang = langue;
  traduire("data-i18n", (element, texte) => (element.textContent = texte));
  traduire("data-i18n-html", (element, texte) => (element.innerHTML = texte));
  traduire("data-i18n-title", (element, texte) => {
    element.title = texte;
    element.setAttribute("aria-label", texte);
  });
  traduire("data-i18n-aria", (element, texte) => element.setAttribute("aria-label", texte));
  traduire("data-i18n-ph", (element, texte) => (element.placeholder = texte));
}
