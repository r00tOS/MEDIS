const fs = require('fs');
const path = require('path');

/** Gemeinsame Skripte, die jede Seite vor allen anderen lädt. */
const SHARED_SCRIPTS = ['utils.js', 'history.js', 'logic_units.js'];

/**
 * Führt Skripte wie im Browser als klassische Skripte aus. Ihre Funktionen
 * stehen danach global zur Verfügung.
 * @param {...string} names - Dateinamen im Ordner scripts.
 * @returns {void}
 */
function loadScripts(...names) {
  names.forEach((name) => {
    const script = document.createElement('script');
    script.textContent = fs.readFileSync(path.resolve(__dirname, '../../scripts', name), 'utf8');
    document.body.appendChild(script);
  });
}

/**
 * Liest eine Liste aus dem localStorage.
 * @param {string} key - Schlüssel, z. B. "trupps".
 * @returns {Object[]} Gespeicherte Liste.
 */
function stored(key) {
  return JSON.parse(localStorage.getItem(key) || '[]');
}

/**
 * Schreibt Listen in den localStorage.
 * @param {Object<string, Object[]>} lists - Listen nach Schlüssel.
 * @returns {void}
 */
function store(lists) {
  Object.entries(lists).forEach(([key, list]) => localStorage.setItem(key, JSON.stringify(list)));
}

module.exports = { SHARED_SCRIPTS, loadScripts, store, stored };
