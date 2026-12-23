/**
 * Gemeinsame Hilfsfunktionen für alle MEDIS-Seiten.
 * Muss vor allen anderen MEDIS-Skripten geladen werden.
 */

/**
 * Liest eine Liste aus dem localStorage. Fehlende oder defekte Einträge ergeben eine leere Liste.
 * @param {string} key - Schlüssel im localStorage, z. B. "patients", "trupps" oder "rtms".
 * @returns {Array<Object>} Die gespeicherte Liste.
 */
function readList(key) {
  try {
    const list = JSON.parse(localStorage.getItem(key));
    return Array.isArray(list) ? list : [];
  } catch (error) {
    console.error(`localStorage-Eintrag "${key}" ist nicht lesbar (${error.name})`); // Die Meldung selbst enthält Einsatzdaten
    return [];
  }
}

/**
 * Speichert eine oder mehrere Listen und meldet die Änderung im eigenen Fenster.
 * Andere Fenster und iframes erhalten das storage-Event vom Browser.
 * Es werden erst alle Listen geschrieben und dann die Events ausgelöst, damit
 * kein Empfänger einen halb gespeicherten Stand sieht. Unveränderte Listen
 * werden nicht geschrieben.
 * @param {Object<string, Array<Object>>} lists - Listen nach localStorage-Schlüssel.
 * @returns {boolean} true, wenn sich mindestens eine Liste geändert hat.
 */
function writeLists(lists) {
  const changes = [];
  Object.entries(lists).forEach(([key, list]) => {
    const oldValue = localStorage.getItem(key);
    const newValue = JSON.stringify(list);
    if (oldValue === newValue) return;
    localStorage.setItem(key, newValue);
    changes.push({ key, oldValue, newValue });
  });

  changes.forEach((change) => {
    window.dispatchEvent(new StorageEvent("storage", change));
  });
  return changes.length > 0;
}

/**
 * Formatiert einen UNIX-Zeitstempel (Millisekunden) als HH:MM.
 * @param {number} timestamp - Zeitstempel in Millisekunden.
 * @returns {string} Uhrzeit oder "–", wenn kein gültiger Zeitstempel vorliegt.
 */
function formatTime(timestamp) {
  const date = new Date(timestamp);
  if (!timestamp || Number.isNaN(date.getTime())) return "–";
  return date.toLocaleTimeString("de-DE", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Maskiert Text für die Ausgabe in HTML.
 * @param {*} value - Beliebiger Wert.
 * @returns {string} Text ohne aktive HTML-Zeichen.
 */
function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Funktionen der Bedienelemente mit data-action, nach dem Namen der Aktion. */
const clickActions = {};

/**
 * Verbindet Bedienelemente mit ihren Funktionen. Ein Klick auf ein Element mit
 * data-action="name" ruft die Funktion auf. Das ersetzt onclick-Attribute, die
 * die Content Security Policy der Seiten nicht zulässt, und gilt auch für
 * Elemente, die erst später gezeichnet werden.
 * @param {Object<string, function(HTMLElement): void>} actions - Funktionen nach Name. Sie erhalten das Element.
 * @returns {void}
 */
function registerClickActions(actions) {
  Object.assign(clickActions, actions);
}

document.addEventListener("click", (event) => {
  const element = event.target.closest("[data-action]");
  if (element && !element.disabled) clickActions[element.dataset.action]?.(element);
});

// Export für die Tests (Node.js)
if (typeof module !== "undefined" && module.exports) {
  module.exports = { readList, writeLists, formatTime, escapeHtml, registerClickActions };
}
