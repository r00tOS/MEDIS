/**
 * Seite des RTM-Trackers.
 */

// Preset mit den Einsatzorten laden
const presetScript = document.createElement("script");
presetScript.src = `../presets/${localStorage.getItem("selectedPresetFile") || "holstein.js"}`;
document.head.appendChild(presetScript);

/**
 * Lädt den gespeicherten Stand und zeichnet die Tabelle neu.
 * @returns {void}
 */
function refreshRTMs() {
  rtms = readList("rtms");
  loadMaxMissionMinutes();
  renderRTMs();
}

window.addEventListener("storage", (event) => {
  const keys = ["rtms", "patients", "trupps", "nextMaxEinsatzTime"];
  if (event.key === null || keys.includes(event.key)) refreshRTMs();
});

refreshRTMs();
setInterval(refreshRTMs, 10000); // Laufende Zeiten aktualisieren
startAssignmentReconciliation(800);

document.getElementById("maxEinsatzTime").addEventListener("change", () => {
  updateMaxMissionMinutes();
  renderRTMs();
});
registerClickActions({ openRTMCreationModal, closeRTMCreationModal, confirmRTMCreation });

document.getElementById("rtmPrefix").addEventListener("change", handlePrefixChange);
document.getElementById("rtmSpecialPart").addEventListener("input", updateRTMPreview);
document.getElementById("rtmSonstigesPart").addEventListener("input", updateRTMPreview);
[1, 2, 3].forEach((field) => {
  const input = document.getElementById(`rtmPart${field}`);
  input.addEventListener("keypress", (event) => {
    if (!isNumberKey(event)) event.preventDefault();
  });
  input.addEventListener("input", () => formatTwoDigit(input));
  input.addEventListener("keydown", (event) => handleRTMTabNavigation(event, field));
});
