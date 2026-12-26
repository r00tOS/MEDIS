/**
 * Aktionen an Patienten: Einträge ergänzen, Einheiten lösen, Meldung kopieren, löschen.
 */

/**
 * Fragt einen freien Eintrag ab und fügt ihn der Historie des Patienten hinzu.
 * @param {number|string} patientId - ID des Patienten.
 * @returns {void}
 */
function promptAddEntry(patientId) {
  const entry = prompt(
    "Bitte geben Sie einen neuen Eintrag für die Patienten-Historie ein (ohne Namen des Patienten):"
  );
  if (!entry || !entry.trim()) return;

  const patients = readList("patients");
  const patient = patients.find((p) => isSameId(p.id, patientId));
  if (!patient) {
    console.error(`Patient mit ID ${patientId} nicht gefunden!`);
    return;
  }

  addHistoryEvent(patient, "remark", entry.trim());
  writeLists({ patients });
  if (typeof loadPatients === "function") loadPatients(patient.id);
}

/**
 * Übernimmt Änderungen aus dem Bearbeitungsfenster.
 * @param {number|string} patientId - ID des Patienten.
 * @param {Object} changes - Neue Werte, möglich sind age, gender, location, remarks, diagnosis
 *   und suggestedResources.
 * @returns {boolean} false, wenn der Patient nicht mehr existiert.
 */
function applyPatientChanges(patientId, changes) {
  const patients = readList("patients");
  const patient = patients.find((p) => isSameId(p.id, patientId));
  if (!patient) return false;

  ["gender", "age", "location", "remarks", "diagnosis"].forEach((field) => {
    if (!(field in changes) || (patient[field] || "") === changes[field]) return;
    addHistoryEvent(patient, field, changes[field]);
    patient[field] = changes[field];
  });

  if (changes.suggestedResources) {
    patient.suggestedResources = [...changes.suggestedResources];
    patient.dispositionStatus = keepDispositionStatus(patient);
    refreshDispositionStatus(patient, readList("trupps"), readList("rtms"));
  }

  writeLists({ patients });
  if (typeof loadPatients === "function") loadPatients(patient.id);
  return true;
}

/**
 * Behält nach einer neuen Diagnose nur den Dispositionsstatus der weiterhin vorgeschlagenen Ressourcen.
 * @param {Object} patient - Patient mit bereits aktualisierten suggestedResources.
 * @returns {Object} Bereinigter Dispositionsstatus.
 */
function keepDispositionStatus(patient) {
  const current = patient.dispositionStatus || {};
  const kept = {};
  patient.suggestedResources.forEach((resource) => {
    if (current[resource] === "dispatched") kept[resource] = "dispatched";
    if (current[`${resource}_ignored`]) kept[`${resource}_ignored`] = true;
  });
  return kept;
}

/**
 * Entfernt einen Trupp über die Detailansicht eines Patienten.
 * @param {number|string} patientId - ID des Patienten.
 * @param {number} index - Position in patient.team.
 * @returns {void}
 */
function removeTrupp(patientId, index) {
  removeListedUnit("trupp", patientId, index, "Soll dieser Trupp wirklich entfernt werden?");
}

/**
 * Entfernt ein RTM über die Detailansicht eines Patienten.
 * @param {number|string} patientId - ID des Patienten.
 * @param {number} index - Position in patient.rtm.
 * @returns {void}
 */
function removeRtm(patientId, index) {
  removeListedUnit("rtm", patientId, index, "Soll dieses RTM wirklich entfernt werden?");
}

/**
 * Löst die Einheit an einer Listenposition vom Patienten.
 * @param {string} type - "trupp" oder "rtm".
 * @param {number|string} patientId - ID des Patienten.
 * @param {number} index - Position in der Liste des Patienten.
 * @param {string} question - Sicherheitsabfrage.
 * @returns {void}
 */
function removeListedUnit(type, patientId, index, question) {
  const patient = readList("patients").find((p) => isSameId(p.id, patientId));
  const name = patient?.[UNIT_TYPES[type].patientField]?.[index];
  if (!name || !confirm(question)) return;
  releaseUnitFromPatient(type, { name }, patientId);
  if (typeof loadPatients === "function") loadPatients(patientId);
}

/**
 * Entlässt einen Trupp aus dem Einsatz bei einem Patienten.
 * @param {string} truppName - Name des Trupps.
 * @param {number|string} patientId - ID des Patienten.
 * @returns {void}
 */
function releaseTruppFromAssignment(truppName, patientId) {
  if (!confirm(`Soll ${truppName} wirklich vom Patienten ${patientId} gelöst werden?`)) return;
  releaseUnitFromPatient("trupp", { name: truppName }, patientId);
}

/**
 * Entlässt ein RTM aus dem Einsatz bei einem Patienten.
 * @param {string} rtmName - Name des RTMs.
 * @param {number|string} patientId - ID des Patienten.
 * @returns {void}
 */
function releaseRtmFromAssignment(rtmName, patientId) {
  if (!confirm(`Soll ${rtmName} wirklich vom Patienten ${patientId} gelöst werden?`)) return;
  releaseUnitFromPatient("rtm", { name: rtmName }, patientId);
}

/**
 * Löscht einen Patienten nach Rückfrage. Zugewiesene Trupps und RTMs werden frei.
 * @param {number|string} patientId - ID des Patienten.
 * @returns {void}
 */
function deletePatient(patientId) {
  if (!confirm(`Soll Patient ${patientId} wirklich gelöscht werden?`)) return;
  removePatient(patientId);
  if (typeof loadPatients === "function") loadPatients();
}

/**
 * Erstellt die Meldung zu einem Patienten für das Einsatztagebuch.
 * @param {Object} patient - Patient.
 * @returns {string} Mehrzeiliger Text.
 */
function buildPatientReport(patient) {
  const names = (list) => (Array.isArray(list) && list.length > 0 ? list.join(", ") : "–");
  const history = getEntityHistoryHHMM(patient);
  const requests = history.filter((entry) => /nachgefordert/.test(entry));

  return `Patient Nr.: ${patient.id}
Trupp: ${names(patient.team)}
RTM: ${names(patient.rtm)}
Standort: ${patient.location || "–"}
Alter: ${patient.age || "–"}
Geschlecht: ${patient.gender || "–"}
Verdachtsdiagnose: ${patient.diagnosis || "–"}
Nachforderungen:
${requests.join("\n") || "–"}
Bemerkung: ${patient.remarks || "–"}

Patienten-Historie:
${history.join("\n") || "–"}`;
}

/**
 * Kopiert die Meldung eines Patienten in die Zwischenablage.
 * @param {number|string} patientId - ID des Patienten.
 * @returns {void}
 */
function copyPatientData(patientId) {
  copyToClipboard(String(patientId), "patient");
}
