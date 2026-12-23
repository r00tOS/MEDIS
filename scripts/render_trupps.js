/**
 * Darstellung des Trupp-Trackers. Der Aufbau der Tabelle steht in render_units.js.
 */

/**
 * Zeichnet die Trupp-Tabelle neu.
 * @returns {void}
 */
function renderTrupps() {
  if (typeof trupps === "undefined") return; // Seite ohne Trupp-Tabelle
  const u18Names = readList("u18Trupps");
  renderUnitTable("trupp", trupps, { isHighlighted: (trupp) => u18Names.includes(trupp.name) });
}

/**
 * Fragt einen neuen Namen für einen Trupp ab.
 * @param {Object} trupp - Trupp.
 * @returns {void}
 */
function openTruppNameChangeModal(trupp) {
  const newName = prompt("Neuen Trupp-Namen eingeben:", trupp.name)?.trim();
  if (!newName || newName === trupp.name) return;
  if (trupps.some((other) => other.name === newName)) {
    alert("Ein Trupp mit diesem Namen existiert bereits.");
    return;
  }
  renameUnit("trupp", trupp, newName);
}
