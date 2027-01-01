"use strict";
// Liaison Bluetooth avec l'imprimante (AiYin D11s, vendue sous le nom Fichero).
// Protocole documenté par 0xMH : https://github.com/0xMH/fichero-printer
// Les pauses et l'ordre des commandes viennent de là : ne rien changer sans essai réel.

const uuid = (court) => `0000${court}-0000-1000-8000-00805f9b34fb`;
const SERVICE = uuid("18f0");
const NOTIFICATIONS = uuid("2af0");
const ECRITURE = uuid("2af1");
const TAILLE_BLOC = 200;

const COMMANDES = {
  batterie: [0x10, 0xff, 0x50, 0xf1],
  etat: [0x10, 0xff, 0x40],
  noirceur: (niveau) => [0x10, 0xff, 0x10, 0x00, niveau],
  papierEtiquettes: [0x10, 0xff, 0x84, 0x00],
  reveil: new Array(12).fill(0),
  debut: [0x10, 0xff, 0xfe, 0x01],
  image: (lignes) => [0x1d, 0x76, 0x30, 0, OCTETS_PAR_LIGNE, 0, lignes & 255, lignes >> 8],
  etiquetteSuivante: [0x1d, 0x0c],
  fin: [0x10, 0xff, 0xfe, 0x45],
};

const ERREURS = {
  capot: "Le capot de l'imprimante est ouvert.",
  papier: "Il n'y a plus d'étiquettes.",
  chaleur: "L'imprimante a trop chauffé. Laisse-la refroidir un peu.",
  batterie: "La batterie de l'imprimante est trop faible.",
  liaison: "La connexion avec l'imprimante est perdue.",
};

const imprimante = {
  appareil: null,
  ecriture: null,
  batterie: null,
  reponse: [],
  reveiller: null,
  occupe: false,
  stop: false,
};

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const reliee = () => !!(imprimante.appareil?.gatt.connected && imprimante.ecriture);

function afficherEtat(texte) {
  let defaut = imprimante.appareil ? "Reconnecter" : "Connecter";
  if (reliee()) defaut = imprimante.batterie == null ? "Prête" : `${imprimante.batterie} %`;
  const bouton = $("#etat");
  bouton.classList.toggle("ok", reliee());
  bouton.setAttribute(
    "aria-label",
    reliee() ? "Déconnecter l'imprimante" : "Connecter l'imprimante",
  );
  $("#etatTxt").textContent = texte || defaut;
}

function recevoir(evenement) {
  const { buffer, byteOffset, byteLength } = evenement.target.value;
  imprimante.reponse.push(...new Uint8Array(buffer, byteOffset, byteLength));
  imprimante.reveiller?.();
}

// Avec une attente, rend les octets reçus en réponse, ou un tableau vide si rien n'arrive.
async function envoyer(octets, attente = 0) {
  if (!reliee()) throw Error(ERREURS.liaison);
  if (!attente) {
    await imprimante.ecriture.writeValueWithoutResponse(new Uint8Array(octets));
    return [];
  }

  imprimante.reponse = [];
  const reponse = new Promise((resolve) => {
    const delai = setTimeout(resolve, attente);
    imprimante.reveiller = () => {
      clearTimeout(delai);
      resolve();
    };
  });
  await imprimante.ecriture.writeValueWithoutResponse(new Uint8Array(octets));
  await reponse;
  imprimante.reveiller = null;
  await pause(50); // une réponse peut arriver en plusieurs morceaux
  return imprimante.reponse;
}

async function choisirAppareil() {
  try {
    return await navigator.bluetooth.requestDevice({
      filters: [{ namePrefix: "FICHERO" }, { namePrefix: "D11s" }],
      optionalServices: [SERVICE],
    });
  } catch (erreur) {
    if (erreur.name === "NotFoundError") throw Error("Aucune imprimante choisie.");
    throw Error(
      "Le Bluetooth n'est pas accessible. Vérifie qu'il est allumé et autorisé pour cette page.",
    );
  }
}

async function connecter() {
  if (!navigator.bluetooth) {
    throw Error(
      "Ce navigateur ne gère pas le Bluetooth. Ouvre la page dans Chrome ou Edge, sur ordinateur ou Android.",
    );
  }
  if (!imprimante.appareil) {
    imprimante.appareil = await choisirAppareil();
    imprimante.appareil.addEventListener("gattserverdisconnected", () => {
      imprimante.ecriture = null;
      imprimante.reveiller?.();
      afficherEtat();
    });
  }

  afficherEtat("Connexion…");
  try {
    const serveur = await imprimante.appareil.gatt.connect();
    const service = await serveur.getPrimaryService(SERVICE);
    const notifications = await service.getCharacteristic(NOTIFICATIONS);
    await notifications.startNotifications();
    notifications.addEventListener("characteristicvaluechanged", recevoir);
    imprimante.ecriture = await service.getCharacteristic(ECRITURE);
  } catch {
    imprimante.appareil.gatt.disconnect();
    imprimante.appareil = null;
    imprimante.ecriture = null;
    throw Error("L'imprimante ne répond pas. Rallume-la, ferme l'appli Fichero, puis réessaie.");
  }

  const reponse = await envoyer(COMMANDES.batterie, 2000);
  imprimante.batterie = reponse.length >= 2 ? reponse.at(-1) : null;
  afficherEtat();
}

// L'état demandé avant d'imprimer et le compte rendu de fin n'utilisent pas les mêmes bits.
function verifierEtat(octet) {
  if (octet & 0x02) throw Error(ERREURS.capot);
  if (octet & 0x04) throw Error(ERREURS.papier);
  if (octet & 0x50) throw Error(ERREURS.chaleur);
}

function verifierFin(reponse) {
  if (!reliee()) throw Error(ERREURS.liaison);
  if (!reponse.length) throw Error("L'imprimante n'a pas confirmé la fin de l'impression.");
  const [code, details] = reponse;
  if (code !== 0xff || reponse.length < 2) return;
  if (details & 0x02) throw Error(ERREURS.capot);
  if (details & 0x04) throw Error(ERREURS.papier);
  if (details & 0x01) throw Error(ERREURS.chaleur);
  if (details & 0x08) throw Error(ERREURS.batterie);
}

async function imprimerUne(canvas, decalage) {
  const points = trame(canvas, decalage.x, decalage.y);
  const donnees = new Uint8Array([...COMMANDES.image(canvas.width), ...points]);

  await envoyer(COMMANDES.papierEtiquettes, 2000);
  await pause(50);
  await envoyer(COMMANDES.reveil);
  await pause(50);
  await envoyer(COMMANDES.debut);
  await pause(50);
  for (let i = 0; i < donnees.length; i += TAILLE_BLOC) {
    await envoyer(donnees.slice(i, i + TAILLE_BLOC));
    await pause(20);
  }
  await pause(500);
  await envoyer(COMMANDES.etiquetteSuivante);
  await pause(300);
  verifierFin(await envoyer(COMMANDES.fin, 60000));
}

/**
 * Imprime une suite d'étiquettes et rend true si tout est sorti.
 * travaux : [{ rendu() → canvas, decalage: {x, y}, fini?() }], fini étant appelé à chaque sortie.
 * dire(texte, enCours) affiche l'avancement.
 * faites et total comptent les étiquettes d'une file imprimée en plusieurs fois.
 */
async function lancer(travaux, dire, faites = 0, total = travaux.length) {
  if (imprimante.occupe) return false;
  imprimante.occupe = true;
  imprimante.stop = false;
  document.body.classList.add("imprime");
  try {
    if (!reliee()) await connecter();
    const etat = await envoyer(COMMANDES.etat, 2000);
    if (etat.length) verifierEtat(etat.at(-1));
    await envoyer(COMMANDES.noirceur(reglages.densite), 2000);
    await pause(100);

    for (const travail of travaux) {
      if (imprimante.stop) throw Error("Impression arrêtée.");
      dire(total > 1 ? `Impression ${faites + 1} sur ${total}…` : "Impression…", true);
      await imprimerUne(await travail.rendu(), travail.decalage);
      faites++;
      travail.fini?.();
    }
    dire(total > 1 ? `${faites} étiquettes imprimées.` : "Étiquette imprimée.");
    return true;
  } catch (erreur) {
    const avancement = total > 1 ? ` ${faites} sur ${total} imprimée${faites > 1 ? "s" : ""}.` : "";
    dire((erreur.message || "L'impression a échoué.") + avancement);
    return false;
  } finally {
    imprimante.occupe = false;
    document.body.classList.remove("imprime");
    afficherEtat();
  }
}

function direAvis(texte, enCours) {
  if (!enCours) {
    avis(texte);
    return;
  }
  const arreter = () => {
    imprimante.stop = true;
    avis("Arrêt après cette étiquette…");
  };
  avis(texte, "Arrêter", arreter, true);
}

// L'imprimante ne sait pas dire quel rouleau elle contient : on demande de le changer
// quand ce n'est pas le dernier confirmé. Rend false si la personne annule.
function rouleauPret(rouleau, precision = "Cette étiquette est prévue pour lui.") {
  if (rouleau.id === reglages.enPlace) return Promise.resolve(true);
  const fenetre = $("#changer");
  $("#changerTitre").textContent =
    `Mets le rouleau ${rouleau.nom.toLowerCase()} ${dimensions(rouleau)}`;
  $("#changerPastille").style.background = rouleau.couleur;
  $("#changerTexte").textContent = precision;
  fenetre.returnValue = "";
  fenetre.showModal();

  return new Promise((resolve) => {
    const fermeture = () => {
      const confirme = fenetre.returnValue === "ok";
      if (confirme) {
        reglages.enPlace = rouleau.id;
        garderReglages();
        rouleaux();
      }
      resolve(confirme);
    };
    fenetre.addEventListener("close", fermeture, { once: true });
  });
}

$("#changerOk").onclick = () => $("#changer").close("ok");
$("#changerNon").onclick = () => $("#changer").close();

$("#etat").onclick = async () => {
  if (imprimante.occupe) return;
  try {
    if (reliee()) {
      imprimante.appareil.gatt.disconnect();
      imprimante.appareil = null;
      afficherEtat();
    } else {
      await connecter();
    }
  } catch (erreur) {
    avis(erreur.message);
    afficherEtat();
  }
};

$("#imprimer").onclick = async () => {
  valider();
  if (imprimante.occupe) return;
  const d = doc; // on peut ouvrir une autre étiquette pendant l'impression
  const rouleau = rouleauDe(d);
  const numeros = estSerie(d) ? valeurs(d) : Array(copies()).fill(null);
  if (!(await rouleauPret(rouleau))) return;
  lancer(
    numeros.map((numero) => travailPour(d, rouleau, numero)),
    direAvis,
  );
};

const travailPour = (d, rouleau, numero, fini) => ({
  decalage: rouleau.cal,
  rendu: async () => {
    await imagesChargees(d);
    return rendre(d, numero);
  },
  fini,
});
