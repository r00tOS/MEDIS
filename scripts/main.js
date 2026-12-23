/**
 * Anlegen neuer Patienten mit fortlaufender Nummer.
 */
(function (global) {
  /**
   * Liest die nächste freie Patientennummer aus dem localStorage.
   * @returns {number} Nächste Patientennummer, mindestens 1.
   */
  function readNextPatientNumber() {
    return parseInt(localStorage.getItem("nextPatientNumber"), 10) || 1;
  }

  global.nextPatientNumber = readNextPatientNumber();
  window.addEventListener("storage", (e) => {
    if (e.key === "nextPatientNumber") {
      global.nextPatientNumber = parseInt(e.newValue, 10) || 1;
    }
  });

  /**
   * Legt einen neuen Patienten im Status "gemeldet" an und speichert ihn.
   * @param {Object} [options] - Startwerte.
   * @param {string|string[]} [options.team] - Name eines oder mehrerer Trupps.
   * @param {string} [options.location] - Standort.
   * @returns {number} Nummer des neuen Patienten.
   */
  global.newPatient = function ({ team = [], location = "" } = {}) {
    // Die nächste Nummer lässt sich in den Einstellungen auf eine vergebene setzen
    const patients = readList("patients");
    let id = readNextPatientNumber();
    while (patients.some((patient) => String(patient.id) === String(id))) id += 1;
    global.nextPatientNumber = id + 1;
    localStorage.setItem("nextPatientNumber", String(id + 1));

    const now = Date.now();
    const patient = {
      id,
      createdAt: now,
      status: "gemeldet",
      statusTimestamps: { gemeldet: now },
      team: Array.isArray(team) ? team : [team],
      location,
    };
    addHistoryEvent(patient, "status", "gemeldet");

    writeLists({ patients: [...patients, patient] });
    return id;
  };
})(window);
