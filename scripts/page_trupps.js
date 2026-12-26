/**
 * Seite des Trupp-Trackers.
 */

// Preset mit den Einsatzorten laden
const presetScript = document.createElement("script");
presetScript.src = `../presets/${localStorage.getItem("selectedPresetFile") || "holstein.js"}`;
document.head.appendChild(presetScript);

/** Angezeigte Trupps. Gespeichert wird immer auf Basis des aktuellen Stands im localStorage. */
let trupps = readList("trupps");

/**
 * Lädt den gespeicherten Stand und zeichnet die Tabelle neu.
 * @returns {void}
 */
function refreshTrupps() {
  trupps = readList("trupps");
  loadMaxMissionMinutes();
  renderTrupps();
}

window.addEventListener("storage", (event) => {
  const keys = ["trupps", "patients", "rtms", "u18Trupps", "nextMaxEinsatzTime"];
  if (event.key === null || keys.includes(event.key)) refreshTrupps();
});

refreshTrupps();
setInterval(refreshTrupps, 10000); // Laufende Zeiten aktualisieren
startAssignmentReconciliation(400);

document.getElementById("maxEinsatzTime").addEventListener("change", () => {
  updateMaxMissionMinutes();
  renderTrupps();
});
registerClickActions({
  addTrupp: () => addTrupp(),
  addTrupps: ({ dataset }) =>
    addTrupps(dataset.prefix, Number(dataset.start), Number(dataset.end), Number(dataset.step) || 1),
});
