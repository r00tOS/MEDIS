/**
 * Darstellung des RTM-Trackers. Der Aufbau der Tabelle steht in render_units.js.
 */

/** Auswahlwerte der Präfixe im RTM-Dialog. */
const RTM_PREFIX_VALUES = {
  "Florian Kiel": "florian",
  "Sama Kiel": "sama",
  "Johannes Kiel": "johannes",
  "Akkon Kiel": "akkon",
  "Rotkreuz Kiel": "rotkreuz",
  "Pelikan Kiel": "pelikan",
  Christoph: "christoph",
  SAR: "sar",
};

/**
 * Zeichnet die RTM-Tabelle neu.
 * @returns {void}
 */
function renderRTMs() {
  renderUnitTable("rtm", rtms);
}

/**
 * Öffnet den RTM-Dialog mit dem aktuellen Namen eines RTMs.
 * @param {Object} rtm - RTM.
 * @returns {void}
 */
function openRTMNameChangeModal(rtm) {
  editedRtmId = rtm.id;

  const [, prefix, ...parts] = rtm.name.match(/^(.*?)\s+(\d{2})-(\d{2})-(\d{2})$/) || [];
  const [, specialPrefix, specialPart] = rtm.name.match(/^(Christoph|SAR)\s+(.+)$/) || [];

  if (RTM_PREFIX_VALUES[prefix]) {
    document.getElementById("rtmPrefix").value = RTM_PREFIX_VALUES[prefix];
    handlePrefixChange();
    parts.forEach((part, i) => {
      document.getElementById(`rtmPart${i + 1}`).value = part;
    });
  } else if (specialPrefix) {
    document.getElementById("rtmPrefix").value = RTM_PREFIX_VALUES[specialPrefix];
    handlePrefixChange();
    document.getElementById("rtmSpecialPart").value = specialPart;
  } else {
    // Freier Name, z. B. "RTW Extern"
    document.getElementById("rtmPrefix").value = "sonstiges";
    handlePrefixChange();
    document.getElementById("rtmSonstigesPart").value = rtm.name;
  }

  updateRTMPreview();
  document.getElementById("rtmCreationModal").style.display = "flex";
}
