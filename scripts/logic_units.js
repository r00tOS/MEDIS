/**
 * Gemeinsame Logik für Einheiten (Trupps und RTMs): Status, Zeiten und die
 * Zuordnung zu Patienten.
 *
 * Eine Einheit kann mehreren Patienten zugeordnet sein. Die Zuordnung steht an
 * zwei Stellen, die nur über die Funktionen dieser Datei geändert werden:
 *
 *   trupp.patientAssignments = [{ patientId: 7, since: 1748243069642 }]
 *   patient.team             = ["Alpha"]   // bei RTMs: patient.rtm
 *
 * Alle Funktionen, die speichern, lesen vorher den aktuellen Stand aus dem
 * localStorage. Ein veralteter Stand aus dem Arbeitsspeicher eines iframes darf
 * nie zurückgeschrieben werden, sonst gehen Änderungen anderer iframes verloren.
 */

/** Status, in denen eine Einheit einen Patienten betreut. */
const PATIENT_UNIT_STATUSES = [3, 4, 7, 8];
/** Status, in denen die Pausenzeit läuft. */
const BREAK_STATUSES = [1, 2, 61];
/** Status, in denen die Einsatzzeit läuft. */
const MISSION_STATUSES = [0, 3, 4, 7, 8, 11, 12];
/** Status, in denen eine Einheit nicht disponiert werden kann. */
const UNAVAILABLE_STATUSES = [6, 12];
/** Status, mit denen ein Patient abgeschlossen ist. */
const FINAL_PATIENT_STATUSES = ["Entlassen", "Transport in KH"];

/** Reihenfolge der Patientenstatus. Einheiten setzen den Status nur vorwärts. */
const PATIENT_STATUS_ORDER = [
  "gemeldet",
  "disponiert",
  "in Behandlung",
  "verlegt in UHS",
  "Behandlung in UHS",
];

/** Patientenstatus, der sich aus dem Status der zugewiesenen Einheit ergibt. */
const PATIENT_STATUS_BY_UNIT_STATUS = {
  3: "disponiert",
  4: "in Behandlung",
  7: "verlegt in UHS",
  8: "Behandlung in UHS",
};

/** Speicherorte und Historien-Attribute je Einheitentyp. */
const UNIT_TYPES = {
  trupp: {
    storageKey: "trupps",
    patientField: "team",
    assignedEvent: "assignedTeam",
    unassignedEvent: "unassignedTeam",
  },
  rtm: {
    storageKey: "rtms",
    patientField: "rtm",
    assignedEvent: "assignedRTM",
    unassignedEvent: "unassignedRTM",
  },
};

// ---------------------------------------------------------------------------
// Abfragen
// ---------------------------------------------------------------------------

/**
 * Vergleicht zwei IDs unabhängig davon, ob sie als Zahl oder Text vorliegen.
 * @param {number|string} a - Erste ID.
 * @param {number|string} b - Zweite ID.
 * @returns {boolean} true bei gleicher ID.
 */
function isSameId(a, b) {
  return String(a) === String(b);
}

/**
 * Prüft, ob ein Patient entlassen oder transportiert wurde.
 * @param {Object} patient - Patient.
 * @returns {boolean} true, wenn der Patient abgeschlossen ist.
 */
function isFinalPatient(patient) {
  return (
    FINAL_PATIENT_STATUSES.includes(patient.status) ||
    Boolean(patient.transport) ||
    Boolean(patient.discharge)
  );
}

/**
 * Prüft, ob eine Einheit gerade Patienten betreut (Status 3, 4, 7 oder 8).
 * @param {Object} unit - Trupp oder RTM.
 * @returns {boolean} true im Patienteneinsatz.
 */
function isOnPatientMission(unit) {
  return PATIENT_UNIT_STATUSES.includes(unit.status);
}

/**
 * Liefert die Patientenzuordnungen einer Einheit.
 * @param {Object} unit - Trupp oder RTM.
 * @returns {Array<{patientId: (number|string), since: number}>} Zuordnungen in der Reihenfolge der Zuweisung.
 */
function getPatientAssignments(unit) {
  return Array.isArray(unit.patientAssignments) ? unit.patientAssignments : [];
}

/**
 * Liefert die IDs aller Patienten einer Einheit.
 * @param {Object} unit - Trupp oder RTM.
 * @returns {Array<number|string>} Patienten-IDs.
 */
function getAssignedPatientIds(unit) {
  return getPatientAssignments(unit).map((assignment) => assignment.patientId);
}

/**
 * Prüft, ob eine Einheit einem bestimmten Patienten zugeordnet ist.
 * @param {Object} unit - Trupp oder RTM.
 * @param {number|string} patientId - ID des Patienten.
 * @returns {boolean} true, wenn eine Zuordnung besteht.
 */
function isAssignedToPatient(unit, patientId) {
  return getAssignedPatientIds(unit).some((id) => isSameId(id, patientId));
}

/**
 * Ermittelt die Trupps, die einem Patienten zugewiesen werden können.
 * Neben freien Trupps sind das auch Trupps, die bereits andere Patienten betreuen.
 * @param {Object[]} trupps - Alle Trupps.
 * @param {number|string} patientId - ID des Patienten.
 * @returns {{free: Object[], busy: Object[]}} Freie Trupps und Trupps im Patienteneinsatz.
 */
function getAssignableTrupps(trupps, patientId) {
  const candidates = trupps.filter(
    (t) => !UNAVAILABLE_STATUSES.includes(t.status) && !isAssignedToPatient(t, patientId)
  );
  return {
    free: candidates.filter((t) => !isOnPatientMission(t)),
    busy: candidates.filter(isOnPatientMission),
  };
}

/**
 * Sucht eine Einheit anhand ihrer ID oder, falls keine vorhanden ist, anhand des Namens.
 * @param {Object[]} units - Alle Trupps oder RTMs.
 * @param {{id?: string, name: string}} reference - Gesuchte Einheit.
 * @returns {Object|undefined} Gefundene Einheit.
 */
function findUnit(units, reference) {
  return (
    (reference.id && units.find((unit) => unit.id === reference.id)) ||
    units.find((unit) => unit.name === reference.name)
  );
}

/**
 * Erzeugt eine eindeutige ID für einen Trupp oder ein RTM.
 * @param {string} type - "trupp" oder "rtm".
 * @returns {string} Neue ID.
 */
function createUnitId(type) {
  return `${type}_${Math.random().toString(36).substring(2, 10)}`;
}

/**
 * Ergänzt einen Namen um eine Nummer, falls er bereits vergeben ist.
 * @param {Object[]} units - Alle Trupps oder RTMs.
 * @param {string} name - Gewünschter Name, z. B. "RTW Extern".
 * @returns {string} Freier Name, z. B. "RTW Extern 2".
 */
function createUniqueUnitName(units, name) {
  const isTaken = (candidate) => units.some((unit) => unit.name === candidate);
  if (!isTaken(name)) return name;
  let number = 2;
  while (isTaken(`${name} ${number}`)) number += 1;
  return `${name} ${number}`;
}

// ---------------------------------------------------------------------------
// Zeiten
// ---------------------------------------------------------------------------

/**
 * Berechnet die Zeit seit dem Beginn einer laufenden Messung.
 * @param {boolean} isRunning - true, wenn die Messung im aktuellen Status läuft.
 * @param {number|null} start - Beginn der Messung in Millisekunden.
 * @param {number} now - Aktueller Zeitpunkt.
 * @returns {number} Vergangene Zeit in Millisekunden.
 */
function getRunningTime(isRunning, start, now) {
  return isRunning && start ? Math.max(0, now - start) : 0;
}

/**
 * Berechnet die aktuelle Einsatzzeit einer Einheit.
 * @param {Object} unit - Trupp oder RTM.
 * @param {number} [now] - Zeitpunkt der Berechnung.
 * @returns {number} Einsatzzeit in Millisekunden.
 */
function getMissionTime(unit, now = Date.now()) {
  const isRunning = MISSION_STATUSES.includes(unit.status);
  return (unit.missionTime || 0) + getRunningTime(isRunning, unit.currentMissionStart, now);
}

/**
 * Berechnet die aktuelle Pausenzeit einer Einheit.
 * @param {Object} unit - Trupp oder RTM.
 * @param {number} [now] - Zeitpunkt der Berechnung.
 * @returns {number} Pausenzeit in Millisekunden.
 */
function getBreakTime(unit, now = Date.now()) {
  const isRunning = BREAK_STATUSES.includes(unit.status);
  return (unit.breakTime || 0) + getRunningTime(isRunning, unit.currentBreakStart, now);
}

/**
 * Berechnet die Summe aller Pausen einer Einheit.
 * @param {Object} unit - Trupp oder RTM.
 * @param {number} [now] - Zeitpunkt der Berechnung.
 * @returns {number} Gesamte Pausenzeit in Millisekunden.
 */
function getTotalBreakTime(unit, now = Date.now()) {
  const isRunning = BREAK_STATUSES.includes(unit.status);
  return (unit.totalBreakTime || 0) + getRunningTime(isRunning, unit.currentBreakStart, now);
}

/**
 * Ermittelt die Ausrückezeiten einer Einheit: von der Übernahme des Einsatzes
 * (Status 3) bis zum Eintreffen beim Patienten (Status 4 oder 8). Abgebrochene
 * Anfahrten zählen nicht.
 * @param {Object} unit - Trupp oder RTM.
 * @returns {Array<{start: number, end: (number|null)}>} Anfahrten, zeitlich sortiert. end ist null, solange die Einheit unterwegs ist.
 */
function getDispatches(unit) {
  const dispatches = [];
  let start = null;
  getStatusEvents(unit).forEach(({ timestamp, status }) => {
    if (start !== null && [4, 8].includes(Number(status))) dispatches.push({ start, end: timestamp });
    start = Number(status) === 3 ? timestamp : null;
  });
  if (start !== null && unit.status === 3) dispatches.push({ start, end: null });
  return dispatches;
}

// ---------------------------------------------------------------------------
// Änderungen an einzelnen Objekten (ohne Speichern)
// ---------------------------------------------------------------------------

/**
 * Schließt die laufende Streife einer Einheit ab.
 * @param {Object} unit - Trupp oder RTM.
 * @param {number} now - Zeitpunkt des Endes.
 * @returns {void}
 */
function finishPatrol(unit, now) {
  if (!unit.currentLocation || !unit.currentLocationStart) return;
  if (!Array.isArray(unit.locationHistory)) unit.locationHistory = [];
  unit.locationHistory.push({ location: unit.currentLocation, start: unit.currentLocationStart, end: now });
  addHistoryEvent(unit, "patrolEnd", unit.currentLocation);
  unit.currentLocation = null;
  unit.currentLocationStart = null;
}

/**
 * Setzt den Status einer Einheit und führt Zeiten und Historie nach.
 * @param {Object} unit - Trupp oder RTM.
 * @param {number} status - Neuer Statuscode.
 * @param {number} [now] - Zeitpunkt des Wechsels.
 * @returns {boolean} true, wenn sich der Status geändert hat.
 */
function setUnitStatus(unit, status, now = Date.now()) {
  const oldStatus = unit.status;
  if (oldStatus === status) return false;

  finishPatrol(unit, now);

  // Laufende Messungen bis jetzt festschreiben
  const missionTime = getMissionTime(unit, now);
  const breakTime = getBreakTime(unit, now);
  unit.totalBreakTime = getTotalBreakTime(unit, now);

  const wasOnBreak = BREAK_STATUSES.includes(oldStatus);
  const isOnBreak = BREAK_STATUSES.includes(status);
  const wasOnMission = MISSION_STATUSES.includes(oldStatus);
  const isOnMission = MISSION_STATUSES.includes(status);

  // Eine neue Pause setzt beide Zeiten zurück, ein neuer Einsatz die Einsatzzeit
  unit.breakTime = isOnBreak && !wasOnBreak ? 0 : breakTime;
  unit.missionTime = (isOnMission && !wasOnMission) || isOnBreak ? 0 : missionTime;
  unit.currentBreakStart = isOnBreak ? now : null;
  unit.currentMissionStart = isOnMission ? now : null;

  addHistoryEvent(unit, "status", status, oldStatus);
  unit.status = status;
  unit.lastStatusChange = now;
  return true;
}

/**
 * Setzt den Status eines Patienten und ergänzt Historie und Zeitstempel.
 * @param {Object} patient - Patient.
 * @param {string} status - Neuer Patientenstatus.
 * @param {{type: string, name: string}} [unit] - Einheit, die den Wechsel ausgelöst hat.
 * @returns {boolean} true, wenn sich der Status geändert hat.
 */
function setPatientStatus(patient, status, unit) {
  if (patient.status === status) return false;
  addHistoryEvent(patient, "status", status, patient.status, unit ? { unit } : {});
  patient.status = status;
  patient.statusTimestamps = { ...patient.statusTimestamps, [status]: Date.now() };
  return true;
}

/**
 * Überträgt den Status einer Einheit auf einen ihrer Patienten.
 * Der Patientenstatus wird nur vorwärts gesetzt. Trifft eine weitere Einheit
 * ein, bleibt er gleich und die Historie hält fest, welche Einheit es war.
 * @param {Object} patient - Zugeordneter Patient.
 * @param {number} unitStatus - Neuer Status der Einheit.
 * @param {{type: string, name: string}} unit - Einheit, deren Status sich geändert hat.
 * @returns {void}
 */
function applyUnitStatusToPatient(patient, unitStatus, unit) {
  const target = PATIENT_STATUS_BY_UNIT_STATUS[unitStatus];
  if (!target || isFinalPatient(patient)) return;

  const isForward =
    PATIENT_STATUS_ORDER.indexOf(target) > PATIENT_STATUS_ORDER.indexOf(patient.status);
  if (isForward) {
    setPatientStatus(patient, target, unit);
  } else if (unitStatus !== 3) {
    // Status 3 ist bereits durch die Zuweisung dokumentiert
    addHistoryEvent(patient, "unitStatus", unitStatus, undefined, { unit });
  }
}

/**
 * Beendet die Zuordnung einer Einheit zu einem Patienten auf Seite der Einheit.
 * Betreut sie danach niemanden mehr, wechselt sie in Status 0 (Einsatz beendet).
 * @param {Object} unit - Trupp oder RTM.
 * @param {number|string} patientId - ID des Patienten.
 * @param {number} now - Zeitpunkt des Endes.
 * @returns {void}
 */
function finishAssignment(unit, patientId, now) {
  const assignment = getPatientAssignments(unit).find((a) => isSameId(a.patientId, patientId));
  if (assignment) {
    if (!Array.isArray(unit.patientHistory)) unit.patientHistory = [];
    unit.patientHistory.push({ patientId: patientId, start: assignment.since || now, end: now });
    unit.patientAssignments = unit.patientAssignments.filter((a) => a !== assignment);
    addHistoryEvent(unit, "unassignedPatient", patientId);
  }
  if (isOnPatientMission(unit) && getPatientAssignments(unit).length === 0) {
    setUnitStatus(unit, 0, now);
  }
}

/**
 * Entfernt eine Einheit aus der Liste eines Patienten.
 * @param {Object} patient - Patient.
 * @param {string} type - "trupp" oder "rtm".
 * @param {string} unitName - Name der Einheit.
 * @returns {boolean} true, wenn die Einheit eingetragen war.
 */
function removeUnitFromPatient(patient, type, unitName) {
  const { patientField, unassignedEvent } = UNIT_TYPES[type];
  const names = Array.isArray(patient[patientField]) ? patient[patientField] : [];
  if (!names.includes(unitName)) return false;
  patient[patientField] = names.filter((name) => name !== unitName);
  addHistoryEvent(patient, unassignedEvent, unitName);
  return true;
}

/**
 * Setzt einen Patienten ohne Einheiten zurück auf "gemeldet".
 * Patienten in der UHS werden dort weiter betreut und behalten ihren Status.
 * @param {Object} patient - Patient.
 * @returns {void}
 */
function resetUnattendedPatient(patient) {
  const isAttended = Object.values(UNIT_TYPES).some(
    ({ patientField }) => Array.isArray(patient[patientField]) && patient[patientField].length > 0
  );
  if (!isAttended && ["disponiert", "in Behandlung"].includes(patient.status)) {
    setPatientStatus(patient, "gemeldet");
  }
}

/**
 * Aktualisiert die Dispositionssymbole eines Patienten, falls die Seite sie verwendet.
 * @param {Object} patient - Patient.
 * @param {Object[]} trupps - Alle Trupps.
 * @param {Object[]} rtms - Alle RTMs.
 * @returns {void}
 */
function refreshDispositionStatus(patient, trupps, rtms) {
  if (typeof updatePatientDispositionStatus === "function") {
    updatePatientDispositionStatus(patient, trupps, rtms);
  }
}

// ---------------------------------------------------------------------------
// Aktionen (lesen den aktuellen Stand, ändern ihn und speichern)
// ---------------------------------------------------------------------------

/**
 * Lädt Patienten, Trupps und RTMs in ihrem aktuellen Stand.
 * @returns {{patients: Object[], trupps: Object[], rtms: Object[]}} Alle Listen.
 */
function readState() {
  return { patients: readList("patients"), trupps: readList("trupps"), rtms: readList("rtms") };
}

/**
 * Weist eine Einheit einem Patienten zu. Eine freie Einheit wechselt in Status 3.
 * Betreut sie bereits Patienten, behält sie Status und Einsatzzeit und der neue
 * Patient übernimmt den dazu passenden Status.
 * @param {string} type - "trupp" oder "rtm".
 * @param {{id?: string, name: string}} reference - Einheit.
 * @param {number|string} patientId - ID des Patienten.
 * @returns {boolean} true, wenn die Zuweisung gespeichert wurde.
 */
function assignUnitToPatient(type, reference, patientId) {
  const { storageKey, patientField, assignedEvent } = UNIT_TYPES[type];
  const state = readState();
  const unit = findUnit(state[storageKey], reference);
  const patient = state.patients.find((p) => isSameId(p.id, patientId));
  if (!unit || !patient || isFinalPatient(patient) || isAssignedToPatient(unit, patient.id)) {
    return false;
  }
  // Nur Trupps betreuen mehrere Patienten gleichzeitig
  if (type === "rtm" && getPatientAssignments(unit).length > 0) return false;

  const now = Date.now();
  unit.patientAssignments = [...getPatientAssignments(unit), { patientId: patient.id, since: now }];
  addHistoryEvent(unit, "assignedPatient", patient.id);
  if (!isOnPatientMission(unit)) setUnitStatus(unit, 3, now);

  if (!Array.isArray(patient[patientField])) patient[patientField] = [];
  if (!patient[patientField].includes(unit.name)) patient[patientField].push(unit.name);
  addHistoryEvent(patient, assignedEvent, unit.name);
  applyUnitStatusToPatient(patient, unit.status, { type, name: unit.name });

  refreshDispositionStatus(patient, state.trupps, state.rtms);
  writeLists(state);
  return true;
}

/**
 * Löst eine Einheit von einem Patienten. Das gelingt auch dann, wenn nur noch
 * eine der beiden Seiten von der Zuordnung weiß.
 * @param {string} type - "trupp" oder "rtm".
 * @param {{id?: string, name: string}} reference - Einheit.
 * @param {number|string} patientId - ID des Patienten.
 * @returns {boolean} true, wenn sich etwas geändert hat.
 */
function releaseUnitFromPatient(type, reference, patientId) {
  const { storageKey } = UNIT_TYPES[type];
  const state = readState();
  // Externe RTMs können gleich heißen, deshalb zuerst nach der Zuordnung suchen
  const unit =
    (reference.id && findUnit(state[storageKey], reference)) ||
    state[storageKey].find((u) => u.name === reference.name && isAssignedToPatient(u, patientId)) ||
    findUnit(state[storageKey], reference);
  const patient = state.patients.find((p) => isSameId(p.id, patientId));

  if (unit) finishAssignment(unit, patientId, Date.now());
  if (patient && removeUnitFromPatient(patient, type, unit ? unit.name : reference.name)) {
    if (!isFinalPatient(patient)) resetUnattendedPatient(patient);
  }
  return writeLists(state);
}

/**
 * Löst alle Trupps und RTMs von einem Patienten.
 * @param {{patients: Object[], trupps: Object[], rtms: Object[]}} state - Geladener Stand, wird verändert.
 * @param {number|string} patientId - ID des Patienten.
 * @returns {void}
 */
function releaseAllUnits(state, patientId) {
  const now = Date.now();
  const patient = state.patients.find((p) => isSameId(p.id, patientId));

  Object.entries(UNIT_TYPES).forEach(([type, { storageKey, patientField }]) => {
    const names = patient && Array.isArray(patient[patientField]) ? patient[patientField] : [];
    state[storageKey]
      .filter((unit) => isAssignedToPatient(unit, patientId) || names.includes(unit.name))
      .forEach((unit) => finishAssignment(unit, patientId, now));
    [...names].forEach((name) => removeUnitFromPatient(patient, type, name));
  });
}

/**
 * Schließt einen Patienten ab und gibt alle zugewiesenen Einheiten frei.
 * @param {number|string} patientId - ID des Patienten.
 * @param {string} status - "Entlassen" oder "Transport in KH".
 * @param {string} target - Entlassungsart bzw. Zielklinik.
 * @returns {boolean} false, wenn der Patient nicht mehr existiert.
 */
function closePatient(patientId, status, target) {
  const state = readState();
  const patient = state.patients.find((p) => isSameId(p.id, patientId));
  if (!patient) return false;

  const field = status === "Entlassen" ? "discharge" : "transport";
  addHistoryEvent(patient, field, target);
  patient[field] = target;
  setPatientStatus(patient, status);
  releaseAllUnits(state, patientId);
  writeLists(state);
  return true;
}

/**
 * Löscht einen Patienten und gibt alle zugewiesenen Einheiten frei.
 * @param {number|string} patientId - ID des Patienten.
 * @returns {boolean} true, wenn der Patient gelöscht wurde.
 */
function removePatient(patientId) {
  const state = readState();
  releaseAllUnits(state, patientId);
  state.patients = state.patients.filter((p) => !isSameId(p.id, patientId));
  return writeLists(state);
}

/**
 * Setzt den Status einer Einheit und überträgt ihn auf alle ihre Patienten.
 * @param {string} type - "trupp" oder "rtm".
 * @param {{id?: string, name: string}} reference - Einheit.
 * @param {number} status - Neuer Statuscode.
 * @returns {boolean} true, wenn sich der Status geändert hat.
 */
function changeUnitStatus(type, reference, status) {
  const { storageKey } = UNIT_TYPES[type];
  const state = readState();
  const unit = findUnit(state[storageKey], reference);
  if (!unit || unit.status === status) return false;

  const patientIds = getAssignedPatientIds(unit);
  setUnitStatus(unit, status);

  patientIds.forEach((patientId) => {
    const patient = state.patients.find((p) => isSameId(p.id, patientId));
    if (PATIENT_UNIT_STATUSES.includes(status)) {
      if (patient) applyUnitStatusToPatient(patient, status, { type, name: unit.name });
      return;
    }
    // Die Einheit steht nicht mehr für Patienten bereit
    finishAssignment(unit, patientId, Date.now());
    if (patient && removeUnitFromPatient(patient, type, unit.name)) resetUnattendedPatient(patient);
  });
  return writeLists(state);
}

/**
 * Setzt den Einsatzort einer Einheit auf Streife oder schickt sie auf Streife.
 * @param {string} type - "trupp" oder "rtm".
 * @param {{id?: string, name: string}} reference - Einheit.
 * @param {string} location - Einsatzort.
 * @param {Object} [options] - Optionen.
 * @param {boolean} [options.start] - true, um die Einheit zugleich in Status 11 zu versetzen.
 * @returns {boolean} false, wenn die Einheit inzwischen anderweitig eingesetzt ist.
 */
function setPatrolLocation(type, reference, location, { start = false } = {}) {
  const { storageKey } = UNIT_TYPES[type];
  const units = readList(storageKey);
  const unit = findUnit(units, reference);
  // Die Einheit kann inzwischen einem Patienten zugeordnet worden sein
  if (!unit || (start ? isOnPatientMission(unit) : unit.status !== 11)) return false;

  const now = Date.now();
  if (start) setUnitStatus(unit, 11, now);
  if (unit.currentLocation === location) return true;
  finishPatrol(unit, now);
  unit.currentLocation = location;
  unit.currentLocationStart = now;
  addHistoryEvent(unit, "patrolStart", location);
  return writeLists({ [storageKey]: units });
}

/**
 * Legt eine neue Einheit im Status 6 (nicht einsatzbereit) an.
 * @param {string} type - "trupp" oder "rtm".
 * @param {string} name - Name der Einheit.
 * @param {Object} [properties] - Weitere Eigenschaften, z. B. { rtmType: 83 }.
 * @returns {Object} Die angelegte Einheit.
 */
function createUnit(type, name, properties = {}) {
  const { storageKey } = UNIT_TYPES[type];
  const units = readList(storageKey);
  const unit = {
    id: createUnitId(type),
    name,
    status: 6,
    lastStatusChange: Date.now(),
    currentBreakStart: null,
    currentMissionStart: null,
    totalBreakTime: 0,
    breakTime: 0,
    missionTime: 0,
    locationHistory: [],
    patientHistory: [],
    patientAssignments: [],
    currentLocation: "",
    currentLocationStart: null,
    history: [],
    ...properties,
  };
  units.push(unit);
  writeLists({ [storageKey]: units });
  return unit;
}

/**
 * Benennt eine Einheit um, auch bei den Patienten, denen sie zugewiesen ist.
 * @param {string} type - "trupp" oder "rtm".
 * @param {{id?: string, name: string}} reference - Einheit.
 * @param {string} newName - Neuer Name.
 * @param {Object} [properties] - Weitere zu ändernde Eigenschaften, z. B. { rtmType: 83 }.
 * @returns {boolean} true, wenn etwas gespeichert wurde.
 */
function renameUnit(type, reference, newName, properties = {}) {
  const { storageKey, patientField } = UNIT_TYPES[type];
  const state = readState();
  const unit = findUnit(state[storageKey], reference);
  if (!unit) return false;

  const oldName = unit.name;
  if (oldName !== newName) {
    addHistoryEvent(unit, "rename", newName, oldName);
    state.patients
      .filter((p) => Array.isArray(p[patientField]) && p[patientField].includes(oldName))
      .forEach((patient) => {
        patient[patientField] = patient[patientField].map((n) => (n === oldName ? newName : n));
        addHistoryEvent(patient, "rename", newName, oldName, { unit: { type } });
      });
    // Die U18-Kennzeichnung hängt am Namen des Trupps
    const u18Names = readList("u18Trupps");
    if (type === "trupp" && u18Names.includes(oldName)) {
      state.u18Trupps = u18Names.map((n) => (n === oldName ? newName : n));
    }
  }
  Object.assign(unit, properties, { name: newName });
  return writeLists(state);
}

/**
 * Löscht eine Einheit und trägt sie bei ihren Patienten aus.
 * @param {string} type - "trupp" oder "rtm".
 * @param {{id?: string, name: string}} reference - Einheit.
 * @returns {boolean} true, wenn die Einheit gelöscht wurde.
 */
function removeUnit(type, reference) {
  const { storageKey } = UNIT_TYPES[type];
  const state = readState();
  const unit = findUnit(state[storageKey], reference);
  if (!unit) return false;

  getAssignedPatientIds(unit).forEach((patientId) => {
    const patient = state.patients.find((p) => isSameId(p.id, patientId));
    if (patient && removeUnitFromPatient(patient, type, unit.name)) resetUnattendedPatient(patient);
  });
  state[storageKey] = state[storageKey].filter((u) => u !== unit);
  return writeLists(state);
}

// ---------------------------------------------------------------------------
// Abgleich
// ---------------------------------------------------------------------------

/**
 * Gleicht die Zuordnungen einer Einheit mit den Patienten ab.
 * @param {string} type - "trupp" oder "rtm".
 * @param {Object} unit - Trupp oder RTM, wird verändert.
 * @param {Object[]} units - Alle Einheiten dieses Typs.
 * @param {Object[]} patients - Alle Patienten.
 * @param {number} now - Aktueller Zeitpunkt.
 * @returns {void}
 */
function reconcileUnit(type, unit, units, patients, now) {
  const { patientField } = UNIT_TYPES[type];

  // Patient gelöscht, entlassen oder transportiert, oder Einheit nicht mehr im Patienteneinsatz
  getAssignedPatientIds(unit).forEach((patientId) => {
    const patient = patients.find((p) => isSameId(p.id, patientId));
    if (!patient || isFinalPatient(patient) || !isOnPatientMission(unit)) {
      finishAssignment(unit, patientId, now);
    }
  });
  if (!isOnPatientMission(unit) || getPatientAssignments(unit).length > 0) return;

  // Die Zuordnung ist nur noch beim Patienten eingetragen
  unit.patientAssignments = patients
    .filter((p) => !isFinalPatient(p) && Array.isArray(p[patientField]))
    .filter((p) => p[patientField].includes(unit.name))
    .filter((p) => !units.some((u) => u.name === unit.name && isAssignedToPatient(u, p.id)))
    .map((p) => ({ patientId: p.id, since: unit.lastStatusChange || now }));

  // Ohne Patient gibt es aus Status 8 keinen Ausweg, die Einheit muss frei werden
  if (unit.patientAssignments.length === 0) setUnitStatus(unit, 0, now);
}

/**
 * Trägt eine Einheit bei allen ihren Patienten ein, bei denen sie fehlt.
 * @param {string} type - "trupp" oder "rtm".
 * @param {Object} unit - Trupp oder RTM.
 * @param {Object[]} patients - Alle Patienten, werden verändert.
 * @returns {void}
 */
function addMissingUnitNames(type, unit, patients) {
  const { patientField, assignedEvent } = UNIT_TYPES[type];
  patients
    .filter((patient) => isAssignedToPatient(unit, patient.id))
    .forEach((patient) => {
      if (!Array.isArray(patient[patientField])) patient[patientField] = [];
      if (patient[patientField].includes(unit.name)) return;
      patient[patientField].push(unit.name);
      addHistoryEvent(patient, assignedEvent, unit.name);
      applyUnitStatusToPatient(patient, unit.status, { type, name: unit.name });
    });
}

/**
 * Behebt widersprüchliche Zuordnungen zwischen Einheiten und Patienten.
 * Einheiten, deren Patient entlassen, transportiert oder gelöscht wurde, werden
 * frei. Patienten verlieren Einheiten, die ihnen nicht mehr zugeordnet sind, und
 * erhalten die, die nur noch auf Seite der Einheit eingetragen sind.
 * @returns {boolean} true, wenn etwas korrigiert wurde.
 */
function reconcileAssignments() {
  const state = readState();
  const now = Date.now();

  Object.entries(UNIT_TYPES).forEach(([type, { storageKey, patientField }]) => {
    const units = state[storageKey];
    units.forEach((unit) => reconcileUnit(type, unit, units, state.patients, now));
    units.forEach((unit) => addMissingUnitNames(type, unit, state.patients));

    state.patients.forEach((patient) => {
      const names = Array.isArray(patient[patientField]) ? patient[patientField] : [];
      const lost = names.filter(
        (name) => !units.some((u) => u.name === name && isAssignedToPatient(u, patient.id))
      );
      if (lost.length === 0) return;
      lost.forEach((name) => removeUnitFromPatient(patient, type, name));
      if (!isFinalPatient(patient)) resetUnattendedPatient(patient);
    });
  });
  return writeLists(state);
}

/**
 * Hält die Zuordnungen auf der aktuellen Seite dauerhaft in Ordnung.
 * Der Abgleich läuft beim Laden und kurz nach jeder Änderung. Die Verzögerung
 * ist nötig, weil Änderungen anderer iframes (vor allem unter file://) in
 * mehreren Schritten eintreffen.
 * @param {number} [delay] - Wartezeit nach der letzten Änderung in Millisekunden.
 * @returns {void}
 */
function startAssignmentReconciliation(delay = 500) {
  let timer = null;
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(reconcileAssignments, delay);
  };
  window.addEventListener("storage", (e) => {
    if (e.key === null || ["patients", "trupps", "rtms"].includes(e.key)) schedule();
  });
  schedule();
}

// ---------------------------------------------------------------------------
// Daten aus älteren Versionen
// ---------------------------------------------------------------------------

/** Frühere deutsche Feldnamen der Einheiten und ihre Nachfolger. */
const LEGACY_UNIT_FIELDS = {
  currentEinsatzStart: "currentMissionStart",
  currentPauseStart: "currentBreakStart",
  totalPauseTime: "totalBreakTime",
  pausenzeit: "breakTime",
  einsatzzeit: "missionTime",
  einsatzHistorie: "locationHistory",
  patientHistorie: "patientHistory",
  currentOrt: "currentLocation",
  einsatzStartOrt: "currentLocationStart",
};

/** Frühere Feldnamen in locationHistory und patientHistory. */
const LEGACY_VISIT_FIELDS = { ort: "location", nummer: "patientId", von: "start", bis: "end" };

/**
 * Benennt Felder eines Objekts um. Bereits umbenannte Felder bleiben unverändert.
 * @param {Object} object - Objekt, wird verändert.
 * @param {Object<string, string>} names - Neue Namen nach alten Namen.
 * @returns {void}
 */
function renameFields(object, names) {
  Object.entries(names).forEach(([oldName, newName]) => {
    if (!(oldName in object)) return;
    object[newName] ??= object[oldName];
    delete object[oldName];
  });
}

/**
 * Bringt eine Einheit auf das aktuelle Format: englische Feldnamen und eine Liste
 * von Patienten statt der früheren Einzelzuordnung (patientInput/patientStart).
 * @param {string} type - "trupp" oder "rtm".
 * @param {Object} unit - Trupp oder RTM, wird verändert.
 * @returns {void}
 */
function migrateUnit(type, unit) {
  if (!unit.id) unit.id = createUnitId(type);
  renameFields(unit, LEGACY_UNIT_FIELDS);
  [...(unit.locationHistory || []), ...(unit.patientHistory || [])].forEach((visit) => {
    renameFields(visit, LEGACY_VISIT_FIELDS);
  });
  if ("patientInput" in unit || "patientStart" in unit) {
    const { patientInput, patientStart } = unit;
    if (patientInput && !isAssignedToPatient(unit, patientInput)) {
      const patientId = Number(patientInput) || patientInput;
      const since = patientStart || unit.lastStatusChange || Date.now();
      unit.patientAssignments = [...getPatientAssignments(unit), { patientId, since }];
    }
    delete unit.patientInput;
    delete unit.patientStart;
  }
  if (!Array.isArray(unit.patientAssignments)) unit.patientAssignments = [];
}

/**
 * Gibt Einheiten mit gleichem Namen eigene Namen. Frühere Versionen nannten jeden
 * externen RTW "RTW Extern". Patienten führen ihre Einheiten über den Namen.
 * @param {string} type - "trupp" oder "rtm".
 * @param {Object[]} units - Alle Einheiten dieses Typs, werden verändert.
 * @param {Object[]} patients - Alle Patienten, werden verändert.
 * @returns {void}
 */
function renameDuplicateUnits(type, units, patients) {
  const { patientField } = UNIT_TYPES[type];
  units.forEach((unit, index) => {
    const oldName = unit.name;
    const namesakes = units.filter((other) => other !== unit && other.name === oldName);
    if (!units.slice(0, index).some((other) => namesakes.includes(other))) return;
    unit.name = createUniqueUnitName(units, oldName);

    patients
      .filter((p) => isAssignedToPatient(unit, p.id) && Array.isArray(p[patientField]))
      .forEach((patient) => {
        const names = patient[patientField];
        const isShared = namesakes.some((other) => isAssignedToPatient(other, patient.id));
        const entries = names.filter((name) => name === oldName).length;
        // Teilen sich zwei Einheiten einen Eintrag, ergänzt der Abgleich den zweiten Namen
        if (entries > (isShared ? 1 : 0)) names[names.lastIndexOf(oldName)] = unit.name;
      });
  });
}

/**
 * Bringt gespeicherte Daten älterer Versionen auf das aktuelle Format.
 * Bereits umgewandelte Daten bleiben unverändert.
 * @returns {boolean} true, wenn Daten umgewandelt wurden.
 */
function migrateStoredData() {
  const state = readState();
  Object.entries(UNIT_TYPES).forEach(([type, { storageKey }]) => {
    state[storageKey].forEach((unit) => migrateUnit(type, unit));
    renameDuplicateUnits(type, state[storageKey], state.patients);
  });
  Object.values(state).flat().forEach(migrateHistory);
  return writeLists(state);
}

// Export für die Tests (Node.js)
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    isSameId,
    isFinalPatient,
    isOnPatientMission,
    getPatientAssignments,
    getAssignedPatientIds,
    isAssignedToPatient,
    getDispatches,
    readState,
  };
} else {
  migrateStoredData();
}
